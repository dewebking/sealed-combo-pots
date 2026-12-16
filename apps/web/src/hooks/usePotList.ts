import { useEffect, useState } from "react";
import { deployed } from "../config";
import { listPots, type ViewPot } from "../services/chain";

export function usePotList() {
  const [pots, setPots] = useState<ViewPot[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(deployed);

  useEffect(() => {
    if (!deployed) return;
    listPots()
      .then(setPots)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Could not read pots"))
      .finally(() => setLoading(false));
  }, []);

  return { pots, error, loading };
}
