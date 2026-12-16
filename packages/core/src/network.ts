export type NetworkName = "testnet" | "mainnet";

export interface NetworkProfile {
  name: NetworkName;
  label: string;
  passphrase: string;
  rpcUrl: string;
  horizonUrl: string;
  friendbotUrl: string | null;
  explorer: string;
  usdc: { code: string; issuer: string; sac: string; decimals: number };
}

/** One table for the web app, the resolver, and the scripts. Testnet is the default. */
export const NETWORKS: Record<NetworkName, NetworkProfile> = {
  testnet: {
    name: "testnet",
    label: "Testnet",
    passphrase: "Test SDF Network ; September 2015",
    rpcUrl: "https://soroban-testnet.stellar.org",
    horizonUrl: "https://horizon-testnet.stellar.org",
    friendbotUrl: "https://friendbot.stellar.org",
    explorer: "https://stellar.expert/explorer/testnet",
    usdc: {
      code: "USDC",
      issuer: "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
      sac: "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
      decimals: 7,
    },
  },
  mainnet: {
    name: "mainnet",
    label: "Mainnet",
    passphrase: "Public Global Stellar Network ; September 2015",
    rpcUrl: "https://mainnet.sorobanrpc.com",
    horizonUrl: "https://horizon.stellar.org",
    friendbotUrl: null,
    explorer: "https://stellar.expert/explorer/public",
    usdc: {
      code: "USDC",
      issuer: "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN",
      sac: "",
      decimals: 7,
    },
  },
};

export function parseNetwork(value: string | undefined | null): NetworkName {
  return value?.trim().toLowerCase() === "mainnet" ? "mainnet" : "testnet";
}

export function networkProfile(value?: string | null): NetworkProfile {
  return NETWORKS[parseNetwork(value)];
}
