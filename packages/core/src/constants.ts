import { NETWORKS } from "./network.ts";

const testnet = NETWORKS.testnet;

export const NETWORK_PASSPHRASE = testnet.passphrase;
export const RPC_URL = testnet.rpcUrl;
export const HORIZON_URL = testnet.horizonUrl;
export const FRIENDBOT_URL = testnet.friendbotUrl ?? "";
export const USDC_CODE = testnet.usdc.code;
export const USDC_ISSUER = testnet.usdc.issuer;
export const USDC_SAC = testnet.usdc.sac;
export const USDC_DECIMALS = testnet.usdc.decimals;
export const DEMO_HANDLE = "enochthegr8te";

export const DEMO_MARKETS = [
  {
    question: "Will Donald Trump win the 2024 US Presidential Election?",
    conditionId: "0xdd22472e552920b8438158ea7238bfadfa4f736aa4cee91a6b86c39ead110917",
    endDate: "2024-11-05T12:00:00Z",
  },
  {
    question: "Will Kamala Harris win the 2024 US Presidential Election?",
    conditionId: "0xc6485bb7ea46d7bb89beb9c91e7572ecfc72a6273789496f78bc5e989e4d1638",
    endDate: "2024-11-04T12:00:00Z",
  },
] as const;
