import raw from "../../../config/testnet.json";

export interface PublicConfig {
  network: string;
  rpcUrl: string;
  horizonUrl: string;
  friendbotUrl: string;
  networkPassphrase: string;
  contractId: string;
  token: { code: string; issuer: string; sac: string; decimals: number };
  platformAdmin: string;
  platformResolver: string;
  creator: string;
  demoPotId: number | null;
  transactions?: Record<string, string>;
}

const config = raw as PublicConfig;
export default config;
export const deployed = Boolean(config.contractId);
