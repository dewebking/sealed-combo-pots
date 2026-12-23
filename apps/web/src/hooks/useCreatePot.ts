import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { DEMO_HANDLE, parseToken } from "@scp/core";
import config from "../config";
import { friendlyError } from "../services/errors";
import { createPot } from "../services/chain";
import { searchMarkets, type MarketCard } from "../services/polymarket";
import { buildSchedule } from "../services/schedule";
import { useWallet } from "./useWallet";

export function useCreatePot() {
  const wallet = useWallet();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [includeResolved, setIncludeResolved] = useState(true);
  const [markets, setMarkets] = useState<MarketCard[]>([]);
  const [picked, setPicked] = useState<MarketCard[]>([]);
  const [title, setTitle] = useState("Friday combo");
  const [handle, setHandle] = useState(DEMO_HANDLE);
  const [stake, setStake] = useState("5");
  const [preset, setPreset] = useState<"quick" | "day">("quick");
  const [resolverMode, setResolverMode] = useState<"platform" | "self">(config.platformResolver ? "platform" : "self");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const schedule = useMemo(() => buildSchedule(picked.map((market) => market.endTime ?? 0), preset), [picked, preset]);
  const resolver = resolverMode === "self" ? wallet.session?.address ?? "" : config.platformResolver;

  function toggle(market: MarketCard) {
    setPicked((current) => {
      if (current.some((item) => item.conditionId === market.conditionId)) {
        return current.filter((item) => item.conditionId !== market.conditionId);
      }
      return current.length >= 4 ? current : [...current, market];
    });
  }

  async function search() {
    setError("");
    try {
      setMarkets(await searchMarkets(query, includeResolved));
    } catch (cause) {
      setError(friendlyError(cause));
    }
  }

  async function submit() {
    if (!wallet.session) {
      setError("Connect a wallet first.");
      return;
    }
    if (!resolver) {
      setError("Choose a resolver.");
      return;
    }
    if (picked.length < 2) {
      setError("Pick 2 to 4 Yes/No markets.");
      return;
    }
    if (schedule.problem) {
      setError(schedule.problem);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const created = await createPot(wallet.session, {
        title,
        handle,
        resolver,
        conditionIds: picked.map((market) => market.conditionId),
        endTimes: picked.map((market) => market.endTime ?? 0),
        stake: parseToken(stake, config.token.decimals),
        joinDeadline: schedule.join,
        revealDeadline: schedule.reveal,
        resolveTimeout: schedule.timeout,
        challengeWindow: schedule.challenge,
      });
      sessionStorage.setItem("scp.flash", `Pot ${created.potId} is live. ${created.hash}`);
      await wallet.refresh().catch(() => undefined);
      navigate(`/pot/${created.potId}`);
    } catch (cause) {
      setError(friendlyError(cause));
    } finally {
      setBusy(false);
    }
  }

  return {
    query,
    setQuery,
    includeResolved,
    setIncludeResolved,
    markets,
    picked,
    toggle,
    title,
    setTitle,
    handle,
    setHandle,
    stake,
    setStake,
    preset,
    setPreset,
    resolverMode,
    setResolverMode,
    resolver,
    schedule,
    error,
    busy,
    search,
    submit,
    selfResolving: Boolean(resolver && resolver === wallet.session?.address),
    resolvedSelected: picked.some((market) => (market.endTime ?? 0) * 1000 < Date.now()),
  };
}
