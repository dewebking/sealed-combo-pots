import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Buffer } from "node:buffer";
import {
  Asset,
  BASE_FEE,
  Horizon,
  Keypair,
  Operation,
  TransactionBuilder,
  xdr,
} from "@stellar/stellar-sdk";
import { KeypairSigner } from "@stellar/stellar-sdk/contract";
import { Client, type Outcome } from "@scp/bindings";
import {
  DEMO_MARKETS,
  NETWORKS,
  USDC_ISSUER,
  USDC_SAC,
  parseNetwork,
  agree,
  auditHash,
  commitmentHash,
  conditionToBytes,
  hexToBytes,
  randomSalt,
  type AuditDocument,
} from "@scp/core";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const configDir = resolve(root, ".stellar");
if (parseNetwork(process.env.NETWORK) !== "testnet") {
  throw new Error("scripts/testnet-demo.ts only runs when NETWORK is testnet (the default).");
}
const horizonUrl = NETWORKS.testnet.horizonUrl;
const rpcUrl = NETWORKS.testnet.rpcUrl;
const passphrase = NETWORKS.testnet.passphrase;
const usdc = new Asset("USDC", USDC_ISSUER);
const horizon = new Horizon.Server(horizonUrl);
const fee = { fee: "10000000", timeoutInSeconds: 180 };
const flowOnly = process.argv.includes("--flow-only");

interface Identity {
  name: string;
  publicKey: string;
  secret: string;
  keypair: Keypair;
}

interface Saved {
  network: string;
  rpcUrl: string;
  horizonUrl: string;
  friendbotUrl: string;
  networkPassphrase: string;
  contractId: string;
  wasmHash: string;
  token: { code: string; issuer: string; sac: string; decimals: number };
  platformAdmin: string;
  platformResolver: string;
  creator: string;
  players: Record<string, string>;
  demoPotId: number | null;
  demoMarkets: Array<{ question: string; conditionId: string; endDate: string; alreadyResolved: true }>;
  demoNote: string;
  transactions: Record<string, string>;
}

function stellar(args: string[]): string {
  return execFileSync("stellar", ["--config-dir", configDir, ...args], {
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${process.env.HOME}/.local/bin:${process.env.PATH}`,
      STELLAR_NETWORK: "testnet",
    },
  });
}

function lastMatch(text: string, pattern: RegExp): string {
  const found = text.match(pattern);
  if (!found) throw new Error(`Could not parse stellar output:\n${text}`);
  return found.at(-1) ?? found[0];
}

function identity(name: string): Identity {
  try {
    stellar(["keys", "address", name]);
  } catch {
    stellar(["keys", "generate", name]);
  }
  const publicKey = lastMatch(stellar(["keys", "address", name]), /G[A-Z2-7]{55}/g);
  const secret = lastMatch(stellar(["keys", "secret", name]), /S[A-Z2-7]{55}/g);
  return { name, publicKey, secret, keypair: Keypair.fromSecret(secret) };
}

async function friendbot(address: string): Promise<void> {
  const response = await fetch(`${NETWORKS.testnet.friendbotUrl}?addr=${encodeURIComponent(address)}`);
  const text = await response.text();
  if (!response.ok && !/already|exists/i.test(text)) {
    throw new Error(`Friendbot ${address}: ${text.slice(0, 240)}`);
  }
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
}

async function ledgerNow(): Promise<number> {
  const page = await horizon.ledgers().order("desc").limit(1).call();
  return Math.floor(Date.parse(page.records[0].closed_at) / 1000);
}

async function waitUntil(target: number, label: string): Promise<void> {
  for (;;) {
    const now = await ledgerNow();
    console.log(`${label}: ledger ${now}, waiting for ${target}`);
    if (now >= target) return;
    await sleep(Math.min(12_000, Math.max(2_000, (target - now) * 1000)));
  }
}

async function classic(source: Keypair, operations: xdr.Operation[]): Promise<string> {
  const account = await horizon.loadAccount(source.publicKey());
  const builder = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: passphrase }).setTimeout(180);
  operations.forEach((operation) => builder.addOperation(operation));
  const tx = builder.build();
  tx.sign(source);
  try {
    return (await horizon.submitTransaction(tx)).hash;
  } catch (error) {
    const detail = (error as { response?: { data?: unknown } }).response?.data;
    throw new Error(`Horizon rejected tx: ${JSON.stringify(detail ?? error).slice(0, 800)}`);
  }
}

async function usdcBalance(address: string): Promise<number> {
  try {
    const account = await horizon.loadAccount(address);
    const row = account.balances.find(
      (item) => item.asset_type !== "native" && "asset_code" in item && item.asset_code === "USDC" && item.asset_issuer === USDC_ISSUER,
    );
    return row && "balance" in row ? Number(row.balance) : 0;
  } catch {
    return 0;
  }
}

async function recentHashes(address: string): Promise<string[]> {
  const page = await horizon.transactions().forAccount(address).order("desc").limit(6).call();
  return page.records.map((record) => record.hash);
}

function outcome(decision: "yes" | "no" | "void"): Outcome {
  const tag = decision === "yes" ? "Yes" : decision === "no" ? "No" : "Void";
  return { tag, values: undefined as never };
}

function clientFor(contractId: string, signer: Keypair): Client {
  const wrapped = new KeypairSigner(signer, passphrase);
  return new Client({
    contractId,
    rpcUrl,
    networkPassphrase: passphrase,
    publicKey: signer.publicKey(),
    signTransaction: wrapped,
    signAuthEntry: wrapped,
  });
}

async function submit(tx: Awaited<ReturnType<Client["finalize"]>>): Promise<string> {
  if (tx.isReadCall) throw new Error("Expected a state-changing call");
  const sent = await tx.signAndSend();
  const hash = sent.sendTransactionResponse?.hash;
  const status = sent.getTransactionResponse?.status;
  if (!hash || status !== "SUCCESS") {
    throw new Error(
      `Submit failed: ${JSON.stringify({
        sendStatus: sent.sendTransactionResponse?.status,
        hash,
        getStatus: status,
        error: sent.sendTransactionResponse?.errorResult?.toXDR?.("base64"),
      })}`,
    );
  }
  console.log(`  tx ${hash}`);
  return hash;
}

async function decide(conditionId: string): Promise<{ decision: "yes" | "no" | "void"; hash: string; audit: AuditDocument; reason: string }> {
  const gammaResponse = await fetch(
    `https://gamma-api.polymarket.com/markets/keyset?condition_ids=${conditionId}&closed=any&limit=1`,
    { headers: { accept: "application/json", "user-agent": "SealedComboPots/1.0" } },
  );
  const gamma = (await gammaResponse.json()) as { markets?: Array<Record<string, unknown>> };
  const market = gamma.markets?.[0];
  if (!market) throw new Error(`No Gamma market for ${conditionId}`);
  const dataResponse = await fetch(`https://data-api.polymarket.com/v2/resolutions?condition=${conditionId}`, {
    headers: { accept: "application/json", "user-agent": "SealedComboPots/1.0" },
  });
  const data = (await dataResponse.json()) as { data?: Array<Record<string, unknown>> };
  const result = agree(market, data.data ?? []);
  if (result.decision === "wait" || !result.audit) throw new Error(result.reason);
  return { decision: result.decision, hash: await auditHash(result.audit), audit: result.audit, reason: result.reason };
}

function writeConfig(saved: Saved): void {
  writeFileSync(resolve(root, "config/testnet.json"), `${JSON.stringify(saved, null, 2)}\n`);
}

async function main(): Promise<void> {
  const names = ["scp-admin", "scp-resolver", "scp-creator", "scp-alice", "scp-bob", "scp-carol"] as const;
  const keys = Object.fromEntries(names.map((name) => [name, identity(name)])) as Record<(typeof names)[number], Identity>;
  console.log("Identities ready");
  if (!flowOnly) {
    for (const key of Object.values(keys)) {
      console.log(`Funding ${key.name}`);
      await friendbot(key.publicKey);
      await sleep(1200);
    }
    console.log("USDC trustlines");
    for (const key of [keys["scp-admin"], keys["scp-alice"], keys["scp-bob"], keys["scp-carol"]]) {
      if ((await usdcBalance(key.publicKey)) > 0) continue;
      const hash = await classic(key.keypair, [Operation.changeTrust({ asset: usdc })]);
      console.log(`  trustline ${key.name} ${hash}`);
    }
    if ((await usdcBalance(keys["scp-admin"].publicKey)) < 20) {
      const hash = await classic(keys["scp-admin"].keypair, [
        Operation.pathPaymentStrictReceive({
          sendAsset: Asset.native(),
          sendMax: "800",
          destination: keys["scp-admin"].publicKey,
          destAsset: usdc,
          destAmount: "24",
        }),
      ]);
      console.log(`  bought USDC ${hash}`);
    }
    for (const name of ["scp-alice", "scp-bob", "scp-carol"] as const) {
      if ((await usdcBalance(keys[name].publicKey)) >= 5) continue;
      const hash = await classic(keys["scp-admin"].keypair, [
        Operation.payment({ destination: keys[name].publicKey, asset: usdc, amount: "6" }),
      ]);
      console.log(`  paid ${name} ${hash}`);
    }
  }

  const wasm = resolve(root, "target/wasm32v1-none/release/sealed_combo_pots.wasm");
  if (!existsSync(wasm)) {
    execFileSync("stellar", ["contract", "build"], {
      cwd: root,
      stdio: "inherit",
      env: { ...process.env, PATH: `${process.env.HOME}/.local/bin:${process.env.PATH}` },
    });
  }
  const before = new Set(await recentHashes(keys["scp-admin"].publicKey));
  let contractId = "";
  const existing = existsSync(resolve(root, "config/testnet.json"))
    ? (JSON.parse(readFileSync(resolve(root, "config/testnet.json"), "utf8")) as Saved)
    : null;
  if (flowOnly && existing?.contractId) {
    contractId = existing.contractId;
    console.log(`Reusing contract ${contractId}`);
  } else {
    console.log("Deploying contract");
    const deployed = stellar([
      "contract",
      "deploy",
      "--wasm",
      wasm,
      "--source-account",
      "scp-admin",
      "--",
      "--admin",
      keys["scp-admin"].publicKey,
      "--resolver",
      keys["scp-resolver"].publicKey,
      "--token",
      USDC_SAC,
    ]);
    const ids = [...deployed.matchAll(/C[A-Z2-7]{55}/g)].map((match) => match[0]).filter((id) => id !== USDC_SAC);
    contractId = ids.at(-1) ?? "";
    if (!contractId) throw new Error(`Deploy did not return a contract id:\n${deployed}`);
    console.log(`Contract ${contractId}`);
  }
  const after = await recentHashes(keys["scp-admin"].publicKey);
  const deployHashes = after.filter((hash) => !before.has(hash));

  const saved: Saved = {
    network: "testnet",
    rpcUrl,
    horizonUrl,
    friendbotUrl: NETWORKS.testnet.friendbotUrl ?? "",
    networkPassphrase: passphrase,
    contractId,
    wasmHash: existing?.wasmHash ?? "",
    token: { code: "USDC", issuer: USDC_ISSUER, sac: USDC_SAC, decimals: 7 },
    platformAdmin: keys["scp-admin"].publicKey,
    platformResolver: keys["scp-resolver"].publicKey,
    creator: keys["scp-creator"].publicKey,
    players: {
      alice: keys["scp-alice"].publicKey,
      bob: keys["scp-bob"].publicKey,
      carol: keys["scp-carol"].publicKey,
    },
    demoPotId: null,
    demoMarkets: DEMO_MARKETS.map((market) => ({ ...market, alreadyResolved: true as const })),
    demoNote:
      "The two Polymarket legs were already resolved before this pot. The commit-reveal flow still ran on testnet; anyone could have looked up the answers. A live pot should close joins before the markets end.",
    transactions: { ...(existing?.transactions ?? {}) },
  };
  deployHashes.forEach((hash, index) => {
    saved.transactions[`deploy${index + 1}`] = hash;
  });
  if (flowOnly && existing?.transactions?.createPot) {
    saved.transactions.createEmptyPot = existing.transactions.createPot;
  }
  writeConfig(saved);
  writeFileSync(
    resolve(root, ".env"),
    `RESOLVER_SECRET=${keys["scp-resolver"].secret}\nCONTRACT_ID=${contractId}\nRPC_URL=${rpcUrl}\nHORIZON_URL=${horizonUrl}\nPORT=8787\n`,
  );

  const now = await ledgerNow();
  const joinDeadline = now + 150;
  const revealDeadline = now + 260;
  const challengeWindow = 40;
  const resolveTimeout = now + 800;
  const stake = 5n * 10n ** 7n;
  console.log(`Creating pot. Join closes at ${joinDeadline}, reveal at ${revealDeadline}`);
  const createTx = await clientFor(contractId, keys["scp-creator"].keypair).create_pot(
    {
      creator: keys["scp-creator"].publicKey,
      resolver: keys["scp-resolver"].publicKey,
      title: "Trump and Harris, sealed",
      handle: "enochthegr8te",
      condition_ids: DEMO_MARKETS.map((market) => Buffer.from(conditionToBytes(market.conditionId))),
      end_times: DEMO_MARKETS.map((market) => BigInt(Math.floor(Date.parse(market.endDate) / 1000))),
      stake,
      join_deadline: BigInt(joinDeadline),
      reveal_deadline: BigInt(revealDeadline),
      resolve_timeout: BigInt(resolveTimeout),
      challenge_window: BigInt(challengeWindow),
    },
    fee,
  );
  saved.transactions.createPot = await submit(createTx);
  const potId = Number(createTx.result);
  saved.demoPotId = potId;
  writeConfig(saved);
  console.log(`Pot ${potId}`);

  const tickets = [
    { who: keys["scp-alice"], picks: [true, false] },
    { who: keys["scp-bob"], picks: [true, true] },
    { who: keys["scp-carol"], picks: [false, true] },
  ] as const;
  const seals = new Map<string, { salt: Uint8Array; picks: boolean[] }>();
  for (const ticket of tickets) {
    const salt = randomSalt();
    const commitment = await commitmentHash(BigInt(potId), ticket.who.publicKey, [...ticket.picks], salt);
    const tx = await clientFor(contractId, ticket.who.keypair).join(
      { pot_id: BigInt(potId), player: ticket.who.publicKey, commitment: Buffer.from(commitment) },
      fee,
    );
    const label = ticket.who.name.replace("scp-", "");
    saved.transactions[`join${label[0].toUpperCase()}${label.slice(1)}`] = await submit(tx);
    seals.set(ticket.who.name, { salt, picks: [...ticket.picks] });
    writeConfig(saved);
  }

  await waitUntil(joinDeadline, "join deadline");
  for (const name of ["scp-alice", "scp-bob"] as const) {
    const seal = seals.get(name);
    if (!seal) throw new Error(`missing seal ${name}`);
    const tx = await clientFor(contractId, keys[name].keypair).reveal(
      {
        pot_id: BigInt(potId),
        player: keys[name].publicKey,
        picks: seal.picks,
        salt: Buffer.from(seal.salt),
      },
      fee,
    );
    saved.transactions[`reveal${name === "scp-alice" ? "Alice" : "Bob"}`] = await submit(tx);
    writeConfig(saved);
  }

  await waitUntil(revealDeadline + 1, "reveal deadline");
  const audits: Array<{ index: number; decision: string; hash: string; audit: AuditDocument; tx: string }> = [];
  for (let index = 0; index < DEMO_MARKETS.length; index += 1) {
    const market = DEMO_MARKETS[index];
    const decision = await decide(market.conditionId);
    console.log(`Leg ${index} ${decision.decision}: ${decision.reason}`);
    const tx = await clientFor(contractId, keys["scp-resolver"].keypair).report_leg(
      {
        pot_id: BigInt(potId),
        index,
        outcome: outcome(decision.decision),
        audit_hash: Buffer.from(hexToBytes(decision.hash)),
      },
      fee,
    );
    const hash = await submit(tx);
    saved.transactions[`reportLeg${index}`] = hash;
    audits.push({ index, decision: decision.decision, hash: decision.hash, audit: decision.audit, tx: hash });
    writeConfig(saved);
  }

  const challenge = await clientFor(contractId, keys["scp-bob"].keypair).challenge_leg(
    { pot_id: BigInt(potId), index: 0, challenger: keys["scp-bob"].publicKey },
    fee,
  );
  saved.transactions.challengeLeg0 = await submit(challenge);
  const reconfirm = await decide(DEMO_MARKETS[0].conditionId);
  const confirmTx = await clientFor(contractId, keys["scp-resolver"].keypair).report_leg(
    {
      pot_id: BigInt(potId),
      index: 0,
      outcome: outcome(reconfirm.decision),
      audit_hash: Buffer.from(hexToBytes(reconfirm.hash)),
    },
    fee,
  );
  saved.transactions.reconfirmLeg0 = await submit(confirmTx);
  writeConfig(saved);

  const potTx = await clientFor(contractId, keys["scp-admin"].keypair).get_pot({ pot_id: BigInt(potId) });
  await waitUntil(Number(potTx.result.challenge_end), "challenge window");
  const fin = await clientFor(contractId, keys["scp-alice"].keypair).finalize({ pot_id: BigInt(potId) }, fee);
  saved.transactions.finalize = await submit(fin);
  const claim = await clientFor(contractId, keys["scp-alice"].keypair).claim(
    { pot_id: BigInt(potId), account: keys["scp-alice"].publicKey },
    fee,
  );
  saved.transactions.claimAlice = await submit(claim);
  console.log(`Alice claimed ${claim.result.toString()} stroops`);
  writeConfig(saved);
  writeFileSync(
    resolve(root, "config/demo-audit.json"),
    `${JSON.stringify({ potId, note: saved.demoNote, legs: audits }, null, 2)}\n`,
  );
  console.log(`Demo pot ${potId} on ${contractId}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
