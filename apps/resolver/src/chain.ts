import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { Buffer } from "node:buffer";
import { Keypair } from "@stellar/stellar-sdk";
import { KeypairSigner } from "@stellar/stellar-sdk/contract";
import { Client, type Outcome } from "@scp/bindings";
import { bytesToHex, hexToBytes, networkProfile } from "@scp/core";

export interface DeployedConfig {
  network: string;
  contractId: string;
  rpcUrl: string;
  horizonUrl: string;
  explorer: string;
  networkPassphrase: string;
  token: { code: string; issuer: string; sac: string; decimals: number };
  platformResolver: string;
  demoPotId: number | null;
}

export function deployedConfig(): DeployedConfig {
  const profile = networkProfile(process.env.NETWORK ?? process.env.VITE_NETWORK);
  const path =
    profile.name === "testnet"
      ? ["config/testnet.json", resolve(process.cwd(), "config/testnet.json")].find((item) => existsSync(item))
      : undefined;
  const file = path ? (JSON.parse(readFileSync(path, "utf8")) as Partial<DeployedConfig> & { token?: DeployedConfig["token"] }) : {};
  return {
    network: profile.name,
    contractId: process.env.CONTRACT_ID || file.contractId || "",
    rpcUrl: process.env.RPC_URL || profile.rpcUrl,
    horizonUrl: process.env.HORIZON_URL || profile.horizonUrl,
    explorer: profile.explorer,
    networkPassphrase: process.env.NETWORK_PASSPHRASE || profile.passphrase,
    token: {
      code: profile.usdc.code,
      issuer: file.token?.issuer || profile.usdc.issuer,
      sac: file.token?.sac || profile.usdc.sac,
      decimals: profile.usdc.decimals,
    },
    platformResolver: profile.name === "testnet" ? file.platformResolver || "" : "",
    demoPotId: profile.name === "testnet" ? file.demoPotId ?? null : null,
  };
}

function client(publicKey?: string): Client {
  const config = deployedConfig();
  if (!config.contractId) throw new Error("Contract id is not set. Deploy first.");
  return new Client({
    contractId: config.contractId,
    rpcUrl: config.rpcUrl,
    networkPassphrase: config.networkPassphrase,
    publicKey,
  });
}

export function tagOf(value: unknown): string {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && "tag" in value) return String((value as { tag: string }).tag);
  return "Unknown";
}

export async function readPot(potId: bigint) {
  const tx = await client().get_pot({ pot_id: potId });
  return tx.result;
}

export async function readPhase(potId: bigint): Promise<string> {
  const tx = await client().phase({ pot_id: potId });
  return tagOf(tx.result);
}

export async function readConfig() {
  const tx = await client().get_config();
  return tx.result;
}

export function resolverKeypair(): Keypair | null {
  const secret = process.env.RESOLVER_SECRET;
  if (!secret) return null;
  return Keypair.fromSecret(secret);
}

export function outcomeScVal(decision: "yes" | "no" | "void"): Outcome {
  const tag = decision === "yes" ? "Yes" : decision === "no" ? "No" : "Void";
  return { tag, values: undefined as never };
}

export async function submitReport(args: {
  potId: bigint;
  index: number;
  decision: "yes" | "no" | "void";
  auditHashHex: string;
}): Promise<string> {
  const keypair = resolverKeypair();
  if (!keypair) throw new Error("RESOLVER_SECRET is not set");
  const config = deployedConfig();
  const signer = new KeypairSigner(keypair, config.networkPassphrase);
  const bound = new Client({
    contractId: config.contractId,
    rpcUrl: config.rpcUrl,
    networkPassphrase: config.networkPassphrase,
    publicKey: keypair.publicKey(),
    signTransaction: signer,
    signAuthEntry: signer,
  });
  const tx = await bound.report_leg(
    {
      pot_id: args.potId,
      index: args.index,
      outcome: outcomeScVal(args.decision),
      audit_hash: Buffer.from(hexToBytes(args.auditHashHex)),
    },
    { fee: "10000000", timeoutInSeconds: 180 },
  );
  const sent = await tx.signAndSend();
  const hash = sent.sendTransactionResponse?.hash;
  const status = sent.getTransactionResponse?.status;
  if (!hash || status !== "SUCCESS") {
    throw new Error(`Report failed (${status ?? sent.sendTransactionResponse?.status ?? "unknown"})`);
  }
  return hash;
}

export function bytesHex(value: Buffer | Uint8Array | null | undefined): string {
  if (!value) return "";
  return bytesToHex(value instanceof Uint8Array ? value : new Uint8Array(value));
}
