export const NETWORK_PASSPHRASE = "Test SDF Network ; September 2015";
export const RPC_URL = "https://soroban-testnet.stellar.org";
export const HORIZON_URL = "https://horizon-testnet.stellar.org";
export const FRIENDBOT_URL = "https://friendbot.stellar.org";
export const USDC_CODE = "USDC";
export const USDC_ISSUER = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";
export const USDC_SAC = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";
export const USDC_DECIMALS = 7;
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
