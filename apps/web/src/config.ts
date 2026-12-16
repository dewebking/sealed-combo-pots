import { networkProfile, type NetworkName } from "@scp/core";
import raw from "../../../config/testnet.json";

interface TestnetFile {
  contractId?: string;
  platformAdmin?: string;
  platformResolver?: string;
  creator?: string;
  demoPotId?: number | null;
  transactions?: Record<string, string>;
}

const file = raw as TestnetFile;
const selected: NetworkName = import.meta.env.VITE_NETWORK === "mainnet" ? "mainnet" : "testnet";
const profile = networkProfile(selected);
const contractFromEnv = import.meta.env.VITE_CONTRACT_ID?.trim() ?? "";

const config = {
  network: profile.name,
  label: profile.label,
  isTestnet: profile.name === "testnet",
  rpcUrl: profile.rpcUrl,
  horizonUrl: profile.horizonUrl,
  friendbotUrl: profile.friendbotUrl,
  explorer: profile.explorer,
  networkPassphrase: profile.passphrase,
  contractId: contractFromEnv || (profile.name === "testnet" ? file.contractId ?? "" : ""),
  token: profile.usdc,
  platformAdmin: profile.name === "testnet" ? file.platformAdmin ?? "" : "",
  platformResolver: profile.name === "testnet" ? file.platformResolver ?? "" : "",
  creator: profile.name === "testnet" ? file.creator ?? "" : "",
  demoPotId: profile.name === "testnet" ? file.demoPotId ?? null : null,
  transactions: profile.name === "testnet" ? file.transactions : undefined,
  txUrl: (hash: string) => `${profile.explorer}/tx/${hash}`,
  contractUrl: (id: string) => `${profile.explorer}/contract/${id}`,
};

export default config;
export const deployed = Boolean(config.contractId);
