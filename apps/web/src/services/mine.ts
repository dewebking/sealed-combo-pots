import type { ViewEntry, ViewPot } from "./chain";

export interface MineView {
  role: "creator" | "entrant" | "both";
  status: string;
  action: string;
  deadline: number | null;
  reminder: string;
}

function isWinner(pot: ViewPot, entry: ViewEntry): boolean {
  if (!entry.revealed || entry.picks == null) return false;
  let anyLive = false;
  for (let index = 0; index < pot.legs.length; index += 1) {
    const outcome = pot.legs[index]?.outcome;
    if (outcome === "Void") continue;
    if (outcome !== "Yes" && outcome !== "No") return false;
    const pickedYes = ((entry.picks >> index) & 1) === 1;
    if (pickedYes !== (outcome === "Yes")) return false;
    anyLive = true;
  }
  return anyLive;
}

export function canClaimPot(pot: ViewPot, entry: ViewEntry | null, address: string): boolean {
  if (!address || (pot.phase !== "Finalized" && pot.phase !== "Voided")) return false;
  if (entry && !entry.claimed) {
    if (pot.settlement === "RefundAll") return true;
    if (pot.settlement === "RefundRevealed" && entry.revealed) return true;
    if (pot.settlement === "Winners" && isWinner(pot, entry)) return true;
  }
  return address === pot.creator && pot.remainder > 0n && !pot.remainderClaimed;
}

export function describeMine(pot: ViewPot, entry: ViewEntry | null, address: string): MineView {
  const isCreator = pot.creator === address;
  const role: MineView["role"] = isCreator && entry ? "both" : isCreator ? "creator" : "entrant";
  const phase = pot.phase;

  if (phase === "Voided") {
    const claim = canClaimPot(pot, entry, address);
    return {
      role,
      status: claim ? "Refund" : "Refunded",
      action: claim ? "Claim refund" : "",
      deadline: null,
      reminder: "",
    };
  }
  if (phase === "Finalized") {
    const claim = canClaimPot(pot, entry, address);
    return { role, status: claim ? "Claimable" : "Settled", action: claim ? "Claim" : "", deadline: null, reminder: "" };
  }
  if (phase === "Joining") {
    return {
      role,
      status: entry ? "Sealed" : "Open",
      action: entry ? "" : "Join",
      deadline: pot.joinDeadline,
      reminder: entry ? "Your slip is sealed. Reveal opens after the join window." : "Join before the window closes.",
    };
  }
  if (phase === "Revealing") {
    const due = Boolean(entry && !entry.revealed);
    return {
      role,
      status: due ? "Reveal due" : entry ? "Sealed" : "Joining closed",
      action: due ? "Reveal" : "",
      deadline: pot.revealDeadline,
      reminder: due ? "Reveal before the deadline or the stake is forfeited." : "",
    };
  }
  if (phase === "Expired") {
    return {
      role,
      status: "Refund",
      action: "Refund",
      deadline: pot.resolveTimeout,
      reminder: "The resolver missed the timeout. Void the pot to refund every slip.",
    };
  }
  if (phase === "Challenge") {
    return { role, status: "Challenge window", action: "Challenge", deadline: pot.challengeEnd || null, reminder: "" };
  }
  if (phase === "Ready") {
    return { role, status: "Resolving", action: "Finalize", deadline: pot.challengeEnd || null, reminder: "" };
  }
  return {
    role,
    status: "Resolving",
    action: address === pot.resolver ? "Post outcomes" : "",
    deadline: pot.resolveTimeout,
    reminder: "",
  };
}
