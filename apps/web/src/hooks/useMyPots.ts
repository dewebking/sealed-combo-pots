import { useEffect, useState } from "react";
import { friendlyError } from "../services/errors";
import { describeMine, type MineView } from "../services/mine";
import type { ViewPot } from "../services/chain";

export interface MineRow extends MineView {
  pot: ViewPot;
}

export function useMyPots(address: string) {
  const [rows, setRows] = useState<MineRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!address) {
      setRows([]);
      setError("");
      return;
    }
    let cancel = false;
    async function load() {
      setLoading(true);
      try {
        const { listPots, loadEntries } = await import("../services/chain");
        const pots = await listPots(80);
        const detailed = await Promise.all(
          pots.map(async (pot) => {
            const entries = await loadEntries(pot.id);
            const entry = entries.find((item) => item.player === address) ?? null;
            if (pot.creator !== address && !entry) return null;
            return { pot, ...describeMine(pot, entry, address) };
          }),
        );
        if (!cancel) {
          setRows(detailed.filter((row): row is MineRow => Boolean(row)));
          setError("");
        }
      } catch (cause) {
        if (!cancel) setError(friendlyError(cause));
      } finally {
        if (!cancel) setLoading(false);
      }
    }
    void load();
    const timer = window.setInterval(() => void load(), 15000);
    return () => {
      cancel = true;
      window.clearInterval(timer);
    };
  }, [address]);

  return { rows, loading, error };
}
