import { Buffer } from "buffer";
import {
  Asset,
  BASE_FEE,
  Horizon,
  Keypair,
  Operation,
  TransactionBuilder,
  xdr,
} from "@stellar/stellar-sdk";
import { KeypairSigner, type SignAuthEntry, type SignTransaction } from "@stellar/stellar-sdk/contract";
import { Client, type Outcome } from "@scp/bindings";
import {
  bytesToHex,
  conditionToBytes,
  formatToken,
  hexToBytes,
} from "@scp/core";
import config from "../config";

export interface SessionSigner {
  address: string;
  keypair?: Keypair;
  signTransaction: SignTransaction;
  signAuthEntry: SignAuthEntry;
}

export interface ViewLeg {
  conditionId: string;
  endTime: number;
  outcome: string;
  reported: boolean;
  challenged: boolean;
  acked: boolean;
  auditHash: string;
}

export interface ViewPot {
  id: number;
  title: string;
  handle: string;
  creator: string;
  resolver: string;
  stake: bigint;
  stakeLabel: string;
  entrants: number;
  status: string;
  settlement: string;
  phase: string;
  share: bigint;
  remainder: bigint;
  winnerCount: number;
  remainderClaimed: boolean;
  joinDeadline: number;
  revealDeadline: number;
  resolveTimeout: number;
  challengeEnd: number;
  legs: ViewLeg[];
}

export interface ViewEntry {
  player: string;
  revealed: boolean;
  picks: number | null;
  claimed: boolean;
  commitment: string;
}

export function tagOf(value: unknown): string {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && "tag" in value) return String((value as { tag: string }).tag);
  return "Unknown";
}

function bound(session?: SessionSigner): Client {
  if (!config.contractId) throw new Error("This build has no contract id yet.");
  return new Client({
    contractId: config.contractId,
    rpcUrl: config.rpcUrl,
    networkPassphrase: config.networkPassphrase,
    publicKey: session?.address,
    signTransaction: session?.signTransaction,
    signAuthEntry: session?.signAuthEntry,
  });
}

export function demoSigner(keypair: Keypair): Pick<SessionSigner, "signTransaction" | "signAuthEntry"> {
  const signer = new KeypairSigner(keypair, config.networkPassphrase);
  return { signTransaction: signer.signTransaction, signAuthEntry: signer.signAuthEntry };
}

async function sentHash(tx: { isReadCall: boolean; signAndSend: () => Promise<{ sendTransactionResponse?: { hash?: string; status?: string }; getTransactionResponse?: { status?: string } }> }): Promise<string> {
  if (tx.isReadCall) throw new Error("That call does not change the pot.");
  const sent = await tx.signAndSend();
  const status = sent.getTransactionResponse?.status;
  const hash = sent.sendTransactionResponse?.hash;
  if (!hash || status !== "SUCCESS") {
    throw new Error(status ? `Transaction ${status}` : "Transaction was not accepted");
  }
  return hash;
}

export async function listPots(limit = 40): Promise<ViewPot[]> {
  const root = bound();
  const info = await root.get_config();
  const count = Number(info.result.pot_count);
  const ids = Array.from({ length: Math.min(count, limit) }, (_, index) => count - index).filter((id) => id > 0);
  const pots: ViewPot[] = [];
  for (let index = 0; index < ids.length; index += 5) {
    pots.push(...(await Promise.all(ids.slice(index, index + 5).map((id) => loadPot(id)))));
  }
  return pots;
}

export async function loadPot(id: number): Promise<ViewPot> {
  const root = bound();
  const [potTx, phaseTx] = await Promise.all([
    root.get_pot({ pot_id: BigInt(id) }),
    root.phase({ pot_id: BigInt(id) }),
  ]);
  const pot = potTx.result;
  return {
    id,
    title: pot.title,
    handle: pot.handle,
    creator: pot.creator,
    resolver: pot.resolver,
    stake: pot.stake,
    stakeLabel: formatToken(pot.stake, config.token.decimals),
    entrants: pot.entrant_count,
    status: tagOf(pot.status),
    settlement: tagOf(pot.settlement),
    phase: tagOf(phaseTx.result),
    share: pot.share,
    remainder: pot.remainder,
    winnerCount: pot.winner_count,
    remainderClaimed: pot.remainder_claimed,
    joinDeadline: Number(pot.join_deadline),
    revealDeadline: Number(pot.reveal_deadline),
    resolveTimeout: Number(pot.resolve_timeout),
    challengeEnd: Number(pot.challenge_end),
    legs: pot.legs.map((leg) => ({
      conditionId: `0x${bytesToHex(leg.condition_id)}`,
      endTime: Number(leg.end_time),
      outcome: tagOf(leg.outcome),
      reported: leg.reported,
      challenged: leg.challenged,
      acked: leg.resolver_acked,
      auditHash: bytesToHex(leg.audit_hash),
    })),
  };
}

export async function loadEntries(id: number): Promise<ViewEntry[]> {
  const tx = await bound().get_entries({ pot_id: BigInt(id) });
  return tx.result.map((entry) => ({
    player: entry.player,
    revealed: entry.revealed,
    picks: entry.picks ?? null,
    claimed: entry.claimed,
    commitment: bytesToHex(entry.commitment),
  }));
}

function outcome(decision: "yes" | "no" | "void"): Outcome {
  const tag = decision === "yes" ? "Yes" : decision === "no" ? "No" : "Void";
  return { tag, values: undefined as never };
}

const fee = { fee: "1000000", timeoutInSeconds: 180 };

export async function createPot(
  session: SessionSigner,
  input: {
    title: string;
    handle: string;
    resolver: string;
    conditionIds: string[];
    endTimes: number[];
    stake: bigint;
    joinDeadline: number;
    revealDeadline: number;
    resolveTimeout: number;
    challengeWindow: number;
  },
): Promise<{ potId: number; hash: string }> {
  const tx = await bound(session).create_pot(
    {
      creator: session.address,
      resolver: input.resolver,
      title: input.title,
      handle: input.handle.replace(/^@/, ""),
      condition_ids: input.conditionIds.map((id) => Buffer.from(conditionToBytes(id))),
      end_times: input.endTimes.map((time) => BigInt(time)),
      stake: input.stake,
      join_deadline: BigInt(input.joinDeadline),
      reveal_deadline: BigInt(input.revealDeadline),
      resolve_timeout: BigInt(input.resolveTimeout),
      challenge_window: BigInt(input.challengeWindow),
    },
    fee,
  );
  const hash = await sentHash(tx);
  return { potId: Number(tx.result), hash };
}

export async function joinPot(session: SessionSigner, potId: number, commitment: Uint8Array): Promise<string> {
  const tx = await bound(session).join(
    { pot_id: BigInt(potId), player: session.address, commitment: Buffer.from(commitment) },
    fee,
  );
  return sentHash(tx);
}

export async function revealPot(
  session: SessionSigner,
  potId: number,
  picks: boolean[],
  salt: Uint8Array,
): Promise<string> {
  const tx = await bound(session).reveal(
    { pot_id: BigInt(potId), player: session.address, picks, salt: Buffer.from(salt) },
    fee,
  );
  return sentHash(tx);
}

export async function reportLeg(
  session: SessionSigner,
  potId: number,
  index: number,
  decision: "yes" | "no" | "void",
  auditHashHex: string,
): Promise<string> {
  const tx = await bound(session).report_leg(
    {
      pot_id: BigInt(potId),
      index,
      outcome: outcome(decision),
      audit_hash: Buffer.from(hexToBytes(auditHashHex)),
    },
    fee,
  );
  return sentHash(tx);
}

export async function challengeLeg(session: SessionSigner, potId: number, index: number): Promise<string> {
  const tx = await bound(session).challenge_leg(
    { pot_id: BigInt(potId), index, challenger: session.address },
    fee,
  );
  return sentHash(tx);
}

export async function finalizePot(session: SessionSigner, potId: number): Promise<string> {
  const tx = await bound(session).finalize({ pot_id: BigInt(potId) }, fee);
  return sentHash(tx);
}

export async function voidPot(session: SessionSigner, potId: number): Promise<string> {
  const tx = await bound(session).void_unresolved({ pot_id: BigInt(potId) }, fee);
  return sentHash(tx);
}

export async function claimPot(session: SessionSigner, potId: number): Promise<{ hash: string; amount: bigint }> {
  const tx = await bound(session).claim({ pot_id: BigInt(potId), account: session.address }, fee);
  const hash = await sentHash(tx);
  return { hash, amount: tx.result };
}

const horizon = new Horizon.Server(config.horizonUrl);
const usdc = new Asset(config.token.code, config.token.issuer);

export interface Balances {
  funded: boolean;
  xlm: string;
  usdc: string | null;
}

export async function readBalances(address: string): Promise<Balances> {
  try {
    const account = await horizon.loadAccount(address);
    const native = account.balances.find((item) => item.asset_type === "native");
    const dollar = account.balances.find(
      (item) => item.asset_type !== "native" && "asset_code" in item && item.asset_code === config.token.code && item.asset_issuer === config.token.issuer,
    );
    return {
      funded: true,
      xlm: native && "balance" in native ? native.balance : "0",
      usdc: dollar && "balance" in dollar ? dollar.balance : null,
    };
  } catch {
    return { funded: false, xlm: "0", usdc: null };
  }
}

export async function friendbot(address: string): Promise<string> {
  if (!config.friendbotUrl) throw new Error("Friendbot is only available on Stellar testnet.");
  const response = await fetch(`${config.friendbotUrl}?addr=${encodeURIComponent(address)}`);
  const text = await response.text();
  if (!response.ok) {
    if (!/already|exists/i.test(text)) throw new Error(text.slice(0, 180) || "Friendbot failed");
    return "";
  }
  try {
    const body = JSON.parse(text) as { hash?: string };
    return typeof body.hash === "string" ? body.hash : "";
  } catch {
    return "";
  }
}

async function loadHorizonAccount(address: string) {
  let last: unknown;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    try {
      return await horizon.loadAccount(address);
    } catch (cause) {
      last = cause;
      await new Promise((resolve) => setTimeout(resolve, 700));
    }
  }
  throw last instanceof Error ? last : new Error("Horizon does not see this account yet.");
}

async function submitClassic(session: SessionSigner, operations: xdr.Operation[]): Promise<string> {
  const account = await loadHorizonAccount(session.address);
  const builder = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: config.networkPassphrase,
  }).setTimeout(180);
  operations.forEach((operation) => builder.addOperation(operation));
  const unsigned = builder.build();
  if (session.keypair) {
    unsigned.sign(session.keypair);
    return (await horizon.submitTransaction(unsigned)).hash;
  }
  const signed = await session.signTransaction(unsigned.toXDR(), {
    networkPassphrase: config.networkPassphrase,
    address: session.address,
  });
  const tx = TransactionBuilder.fromXDR(signed.signedTxXdr, config.networkPassphrase);
  return (await horizon.submitTransaction(tx)).hash;
}

export async function getTestFunds(session: SessionSigner, onStep: (id: "xlm" | "trust" | "swap") => void): Promise<string> {
  if (!config.friendbotUrl) throw new Error("Test funds are only available on Stellar testnet.");
  onStep("xlm");
  const friend = await friendbot(session.address);
  onStep("trust");
  const trust = await submitClassic(session, [Operation.changeTrust({ asset: usdc })]);
  onStep("swap");
  const swap = await submitClassic(session, [
    Operation.pathPaymentStrictReceive({
      sendAsset: Asset.native(),
      sendMax: "2500",
      destination: session.address,
      destAsset: usdc,
      destAmount: "25",
    }),
  ]);
  const funded = friend ? `Friendbot ${friend}` : "Friendbot already funded this account";
  return `${funded}. Trustline ${trust}. Swap ${swap}`;
}

export async function openUsdc(session: SessionSigner): Promise<string> {
  const trust = await submitClassic(session, [Operation.changeTrust({ asset: usdc })]);
  const swap = await submitClassic(session, [
    Operation.pathPaymentStrictReceive({
      sendAsset: Asset.native(),
      sendMax: "2500",
      destination: session.address,
      destAsset: usdc,
      destAmount: "25",
    }),
  ]);
  return `USDC trustline ${trust} and swap ${swap}`;
}
