import { useEffect, useState } from "react";
import { deployed } from "../config";
import { friendlyError } from "../services/errors";
import { listPots, type ViewPot } from "../services/chain";

export function usePotList() {
  const [pots, setPots] = useState<ViewPot[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(deployed);

  useEffect(() => {
    if (!deployed) return;
    listPots(80)
      .then(setPots)
      .catch((cause: unknown) => setError(friendlyError(cause)))
      .finally(() => setLoading(false));
  }, []);

  return { pots, error, loading };
}
