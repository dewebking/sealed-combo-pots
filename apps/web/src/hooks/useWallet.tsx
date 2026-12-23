import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { SignAuthEntry, SignTransaction } from "@stellar/stellar-sdk/contract";
import config from "../config";
import { friendlyError } from "../services/errors";
import type { Balances, SessionSigner } from "../services/chain";

export type DemoSlot = "a" | "b";

export interface FundStep {
  id: "xlm" | "trust" | "swap";
  label: string;
  state: "wait" | "run" | "done" | "fail";
}

export interface Session extends SessionSigner {
  mode: "demo" | "wallet";
  slot?: DemoSlot;
}

interface WalletContextValue {
  session: Session | null;
  balances: Balances | null;
  busy: string;
  error: string;
  notice: string;
  fundSteps: FundStep[];
  connectDemo: (slot: DemoSlot) => Promise<void>;
  connectWallet: () => Promise<void>;
  disconnect: () => void;
  getTestFunds: () => Promise<void>;
  copyAddress: () => Promise<void>;
  refresh: () => Promise<void>;
}

const WalletContext = createContext<WalletContextValue | null>(null);
const storageKey = (slot: DemoSlot) => `scp.demo.${slot}`;

const fundPlan = (): FundStep[] => [
  { id: "xlm", label: "Friendbot XLM", state: "wait" },
  { id: "trust", label: "USDC trustline", state: "wait" },
  { id: "swap", label: "Swap for test USDC", state: "wait" },
];

const kitTheme = {
  background: "#100e0c",
  "background-secondary": "#1c1814",
  "foreground-strong": "#f6f1e7",
  foreground: "#f6f1e7",
  "foreground-secondary": "#c9bfb0",
  primary: "#ff5c39",
  "primary-foreground": "#100e0c",
  transparent: "transparent",
  lighter: "#2a241e",
  light: "#241910",
  "light-gray": "#3a332c",
  gray: "#8a8175",
  danger: "#ff5c39",
  border: "#3a332c",
  shadow: "0 18px 50px rgba(0,0,0,.45)",
  "border-radius": "16px",
  "font-family": "Outfit, sans-serif",
};

export function WalletProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [balances, setBalances] = useState<Balances | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [fundSteps, setFundSteps] = useState<FundStep[]>([]);

  const refresh = useCallback(async () => {
    if (!session) {
      setBalances(null);
      return;
    }
    const { readBalances } = await import("../services/chain");
    setBalances(await readBalances(session.address));
  }, [session]);

  useEffect(() => {
    void refresh().catch((cause: unknown) => setError(friendlyError(cause)));
  }, [refresh]);

  const connectDemo = useCallback(async (slot: DemoSlot, quiet = false) => {
    setError("");
    if (!quiet) setNotice("");
    setBusy("Opening demo slip");
    try {
      const [{ Keypair }, { demoSigner }] = await Promise.all([
        import("@stellar/stellar-sdk"),
        import("../services/chain"),
      ]);
      const existing = localStorage.getItem(storageKey(slot));
      const keypair = existing ? Keypair.fromSecret(existing) : Keypair.random();
      if (!existing) localStorage.setItem(storageKey(slot), keypair.secret());
      sessionStorage.setItem("scp.demo.slot", slot);
      setSession({ mode: "demo", slot, address: keypair.publicKey(), keypair, ...demoSigner(keypair) });
      if (!quiet) setNotice(`Demo slip ${slot.toUpperCase()} is ready. It can spend testnet tokens only.`);
    } catch (cause) {
      setError(friendlyError(cause));
    } finally {
      setBusy("");
    }
  }, []);

  useEffect(() => {
    const slot = sessionStorage.getItem("scp.demo.slot");
    if (slot === "a" || slot === "b") void connectDemo(slot, true);
  }, [connectDemo]);

  const connectWallet = useCallback(async () => {
    setError("");
    setNotice("");
    setBusy("Opening wallets");
    try {
      const [{ StellarWalletsKit }, { defaultModules }, { Networks }] = await Promise.all([
        import("@creit.tech/stellar-wallets-kit/sdk"),
        import("@creit.tech/stellar-wallets-kit/modules/utils"),
        import("@creit.tech/stellar-wallets-kit/types"),
      ]);
      StellarWalletsKit.init({
        network: config.isTestnet ? Networks.TESTNET : Networks.PUBLIC,
        modules: defaultModules(),
        theme: kitTheme,
      });
      const { address } = await StellarWalletsKit.authModal();
      const signTransaction: SignTransaction = async (xdr, opts) => {
        const signed = await StellarWalletsKit.signTransaction(xdr, {
          networkPassphrase: opts?.networkPassphrase ?? config.networkPassphrase,
          address: opts?.address ?? address,
        });
        return { signedTxXdr: signed.signedTxXdr, signerAddress: signed.signerAddress };
      };
      const signAuthEntry: SignAuthEntry = async (entry, opts) => {
        const signed = await StellarWalletsKit.signAuthEntry(entry, {
          networkPassphrase: opts?.networkPassphrase ?? config.networkPassphrase,
          address: opts?.address ?? address,
        });
        return { signedAuthEntry: signed.signedAuthEntry, signerAddress: signed.signerAddress };
      };
      sessionStorage.removeItem("scp.demo.slot");
      setSession({ mode: "wallet", address, signTransaction, signAuthEntry });
      setNotice("Wallet connected.");
    } catch (cause) {
      setError(friendlyError(cause));
    } finally {
      setBusy("");
    }
  }, []);

  const disconnect = useCallback(() => {
    const mode = session?.mode;
    sessionStorage.removeItem("scp.demo.slot");
    setSession(null);
    setBalances(null);
    setNotice("Disconnected.");
    setError("");
    setFundSteps([]);
    if (mode === "wallet") {
      void import("@creit.tech/stellar-wallets-kit/sdk")
        .then(({ StellarWalletsKit }) => StellarWalletsKit.disconnect())
        .catch(() => undefined);
    }
  }, [session]);

  const getTestFunds = useCallback(async () => {
    if (!session) {
      setError("Connect a wallet first.");
      return;
    }
    if (!config.isTestnet) {
      setError("Test funds are only on Stellar testnet.");
      return;
    }
    setFundSteps(fundPlan());
    setError("");
    setNotice("");
    setBusy("Getting test funds");
    try {
      const { getTestFunds: run } = await import("../services/chain");
      const note = await run(session, (id) => {
        setFundSteps((current) =>
          current.map((step) => {
            if (step.id === id) return { ...step, state: "run" };
            if (step.state === "run") return { ...step, state: "done" };
            return step;
          }),
        );
      });
      setFundSteps((current) => current.map((step) => ({ ...step, state: "done" })));
      setNotice(note);
      await refresh();
    } catch (cause) {
      setFundSteps((current) => current.map((step) => (step.state === "run" || step.state === "wait" ? { ...step, state: step.state === "run" ? "fail" : step.state } : step)));
      setError(friendlyError(cause));
    } finally {
      setBusy("");
    }
  }, [refresh, session]);

  const copyAddress = useCallback(async () => {
    if (!session) return;
    try {
      await navigator.clipboard.writeText(session.address);
      setNotice("Address copied.");
      setError("");
    } catch {
      setError("Could not copy the address.");
    }
  }, [session]);

  const value = useMemo<WalletContextValue>(
    () => ({
      session,
      balances,
      busy,
      error,
      notice,
      fundSteps,
      connectDemo,
      connectWallet,
      disconnect,
      getTestFunds,
      copyAddress,
      refresh,
    }),
    [balances, busy, connectDemo, connectWallet, copyAddress, disconnect, error, fundSteps, getTestFunds, notice, refresh, session],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): WalletContextValue {
  const value = useContext(WalletContext);
  if (!value) throw new Error("useWallet must be used inside WalletProvider");
  return value;
}
