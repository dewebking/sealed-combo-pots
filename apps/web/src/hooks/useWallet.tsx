import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Keypair, Networks } from "@stellar/stellar-sdk";
import type { SignAuthEntry, SignTransaction } from "@stellar/stellar-sdk/contract";
import { demoSigner, friendbot, openUsdc, readBalances, type Balances, type SessionSigner } from "../services/chain";

export type DemoSlot = "a" | "b";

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
  connectDemo: (slot: DemoSlot) => void;
  connectWallet: () => Promise<void>;
  disconnect: () => void;
  fund: () => Promise<void>;
  buyUsdc: () => Promise<void>;
  refresh: () => Promise<void>;
}

const WalletContext = createContext<WalletContextValue | null>(null);
const storageKey = (slot: DemoSlot) => `scp.demo.${slot}`;

function loadDemo(slot: DemoSlot): Keypair {
  const existing = localStorage.getItem(storageKey(slot));
  if (existing) return Keypair.fromSecret(existing);
  const created = Keypair.random();
  localStorage.setItem(storageKey(slot), created.secret());
  return created;
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [balances, setBalances] = useState<Balances | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    if (!session) {
      setBalances(null);
      return;
    }
    setBalances(await readBalances(session.address));
  }, [session]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const connectDemo = useCallback((slot: DemoSlot) => {
    setError("");
    setNotice("");
    const keypair = loadDemo(slot);
    setSession({ mode: "demo", slot, address: keypair.publicKey(), keypair, ...demoSigner(keypair) });
  }, []);

  const connectWallet = useCallback(async () => {
    setError("");
    setNotice("");
    setBusy("Opening wallets");
    try {
      const { StellarWalletsKit } = await import("@creit.tech/stellar-wallets-kit/sdk");
      const { defaultModules } = await import("@creit.tech/stellar-wallets-kit/modules/utils");
      StellarWalletsKit.init({ modules: defaultModules() });
      const { address } = await StellarWalletsKit.authModal();
      const signTransaction: SignTransaction = async (xdr, opts) => {
        const signed = await StellarWalletsKit.signTransaction(xdr, {
          networkPassphrase: opts?.networkPassphrase ?? Networks.TESTNET,
          address: opts?.address ?? address,
        });
        return { signedTxXdr: signed.signedTxXdr, signerAddress: signed.signerAddress };
      };
      const signAuthEntry: SignAuthEntry = async (entry, opts) => {
        const signed = await StellarWalletsKit.signAuthEntry(entry, {
          networkPassphrase: opts?.networkPassphrase ?? Networks.TESTNET,
          address: opts?.address ?? address,
        });
        return { signedAuthEntry: signed.signedAuthEntry, signerAddress: signed.signerAddress };
      };
      setSession({ mode: "wallet", address, signTransaction, signAuthEntry });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Wallet connection failed");
    } finally {
      setBusy("");
    }
  }, []);

  const fund = useCallback(async () => {
    if (!session) return;
    setBusy("Asking Friendbot");
    setError("");
    setNotice("");
    try {
      const hash = await friendbot(session.address);
      setNotice(hash ? `Friendbot funded this account. ${hash}` : "This account can already pay testnet fees.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Friendbot failed");
    } finally {
      setBusy("");
    }
  }, [refresh, session]);

  const buyUsdc = useCallback(async () => {
    if (!session) return;
    setBusy("USDC trustline and swap");
    setError("");
    setNotice("");
    try {
      setNotice(await openUsdc(session));
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "USDC swap failed");
    } finally {
      setBusy("");
    }
  }, [refresh, session]);

  const value = useMemo<WalletContextValue>(
    () => ({
      session,
      balances,
      busy,
      error,
      notice,
      connectDemo,
      connectWallet,
      disconnect: () => {
        setSession(null);
        setBalances(null);
        setNotice("");
        setError("");
      },
      fund,
      buyUsdc,
      refresh,
    }),
    [balances, busy, buyUsdc, connectDemo, connectWallet, error, fund, notice, refresh, session],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): WalletContextValue {
  const value = useContext(WalletContext);
  if (!value) throw new Error("useWallet must be used inside WalletProvider");
  return value;
}
