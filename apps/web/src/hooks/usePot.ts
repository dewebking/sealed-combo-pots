import { useCallback, useEffect, useRef, useState } from "react";
import { bytesToHex, commitmentHash, formatToken, hexToBytes, picksFromMask, randomSalt } from "@scp/core";
import {
  challengeLeg,
  claimPot,
  finalizePot,
  joinPot,
  loadEntries,
  loadPot,
  reportLeg,
  revealPot,
  voidPot,
  type ViewEntry,
  type ViewPot,
} from "../services/chain";
import { askResolver, fetchAudit, fetchPreview, type AuditLeg } from "../services/polymarket";
import config from "../config";
import { friendlyError } from "../services/errors";
import { loadSeal, saveSeal } from "../services/seals";
import { canClaimPot } from "../services/mine";
import { useWallet } from "./useWallet";

export interface TxState {
  phase: "idle" | "pending" | "confirmed" | "failed";
  label: string;
  detail: string;
}

const idleTx: TxState = { phase: "idle", label: "", detail: "" };

function describeTx(result: string): string {
  if (/^[a-f0-9]{64}$/i.test(result)) return `Confirmed ${result}`;
  if (result === "resolver") return "The resolver posted the Polymarket outcomes.";
  if (result === "no-change") return "Those legs were already posted.";
  return result || "Done";
}

export function usePot(potId: number) {
  const wallet = useWallet();
  const [view, setView] = useState<ViewPot | null>(null);
  const [entries, setEntries] = useState<ViewEntry[]>([]);
  const [audit, setAudit] = useState<AuditLeg[] | null>(null);
  const [picks, setPicks] = useState<boolean[]>([true, false]);
  const [saltHex, setSaltHex] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState("");
  const [tx, setTx] = useState<TxState>(idleTx);
  const retryRef = useRef<(() => Promise<void>) | null>(null);

  const reload = useCallback(async () => {
    const [nextPot, nextEntries] = await Promise.all([loadPot(potId), loadEntries(potId)]);
    setView(nextPot);
    setEntries(nextEntries);
    setPicks((current) => (current.length === nextPot.legs.length ? current : nextPot.legs.map(() => true)));
    try {
      setAudit(await fetchAudit(potId));
    } catch {
      setAudit(null);
    }
  }, [potId]);

  useEffect(() => {
    if (!Number.isFinite(potId) || potId <= 0) return;
    reload().catch((cause: unknown) => setError(friendlyError(cause)));
    const timer = window.setInterval(() => {
      reload().catch(() => undefined);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [potId, reload]);

  const address = wallet.session?.address ?? "";
  const mine = entries.find((entry) => entry.player === address) ?? null;
  const seal = address ? loadSeal(potId, address) : null;
  const phase = view?.phase ?? "";

  function setPick(index: number, yes: boolean) {
    setPicks((current) => current.map((pick, pickIndex) => (pickIndex === index ? yes : pick)));
  }

  async function run(label: string, action: () => Promise<string>) {
    const again = () => run(label, action);
    retryRef.current = again;
    if (!wallet.session) {
      const message = "Connect a wallet first.";
      setError(message);
      setTx({ phase: "failed", label, detail: message });
      return;
    }
    setPending(label);
    setError("");
    setNotice("");
    setTx({ phase: "pending", label, detail: "Waiting for the network." });
    try {
      const hash = await action();
      const detail = describeTx(hash);
      setNotice(detail);
      setTx({ phase: "confirmed", label, detail });
      await reload();
      await wallet.refresh().catch(() => undefined);
    } catch (cause) {
      const message = friendlyError(cause);
      setError(message);
      setTx({ phase: "failed", label, detail: message });
    } finally {
      setPending("");
    }
  }

  return {
    view,
    entries,
    audit,
    picks,
    setPick,
    saltHex,
    setSaltHex,
    error,
    notice,
    pending,
    tx,
    retry: () => void retryRef.current?.(),
    mine,
    seal,
    isResolver: Boolean(view && address && view.resolver === address),
    canJoin: phase === "Joining" && !mine,
    canReveal: phase === "Revealing" && Boolean(mine && !mine.revealed),
    canSettle: (phase === "AwaitingReport" || phase === "Challenge") && Boolean(view && address === view.resolver),
    canChallenge: phase === "Challenge" && Boolean(address),
    canFinalize: phase === "Ready" && Boolean(address),
    canVoid: phase === "Expired" && Boolean(address),
    canClaim: Boolean(view && canClaimPot(view, mine, address)),
    revealedPicks: mine?.revealed && view ? picksFromMask(mine.picks ?? 0, view.legs.length) : null,
    reload,
    join: () =>
      run("Sealing slip", async () => {
        if (!wallet.session || !view) throw new Error("Missing session");
        const salt = randomSalt();
        const commitment = await commitmentHash(BigInt(view.id), wallet.session.address, picks, salt);
        const hash = await joinPot(wallet.session, view.id, commitment);
        saveSeal({ potId: view.id, player: wallet.session.address, saltHex: bytesToHex(salt), picks: [...picks] });
        return hash;
      }),
    reveal: () =>
      run("Revealing", async () => {
        if (!wallet.session || !view) throw new Error("Missing session");
        const stored = loadSeal(view.id, wallet.session.address);
        const salt = stored ? hexToBytes(stored.saltHex) : hexToBytes(saltHex.trim());
        const ticket = stored?.picks ?? picks;
        return revealPot(wallet.session, view.id, ticket, salt);
      }),
    settle: () =>
      run("Posting outcomes", async () => {
        if (!wallet.session || !view) throw new Error("Missing session");
        const server = await askResolver(view.id);
        if (server.ok) return "resolver";
        if (server.code !== "resolver_mismatch" && server.code !== "no_resolver_key") {
          throw new Error(server.message || server.reason || server.error || "Resolver did not post");
        }
        if (wallet.session.address !== view.resolver) {
          throw new Error(server.message || "Only this pot's resolver can post outcomes.");
        }
        const hashes: string[] = [];
        for (let index = 0; index < view.legs.length; index += 1) {
          const leg = view.legs[index];
          if (leg.reported && leg.acked) continue;
          const preview = await fetchPreview(leg.conditionId);
          if (preview.decision === "wait" || !preview.auditHash) throw new Error(preview.reason);
          hashes.push(await reportLeg(wallet.session, view.id, index, preview.decision, preview.auditHash));
        }
        return hashes.join(" ") || "no-change";
      }),
    challenge: (index: number) => run("Challenging", () => challengeLeg(wallet.session!, view!.id, index)),
    finalize: () => run("Finalizing", () => finalizePot(wallet.session!, view!.id)),
    voidUnresolved: () => run("Voiding", () => voidPot(wallet.session!, view!.id)),
    claim: () =>
      run("Claiming", async () => {
        const claimed = await claimPot(wallet.session!, view!.id);
        return `Claimed ${formatToken(claimed.amount, config.token.decimals)} ${config.token.code} in ${claimed.hash}`;
      }),
  };
}
