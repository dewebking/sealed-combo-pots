import type { ViewEntry, ViewPot } from "./chain";

export interface MineView {
  role: "creator" | "entrant" | "both";
  status: string;
  action: string;
  deadline: number | null;
  reminder: string;
}

export function describeMine(pot: ViewPot, entry: ViewEntry | null, address: string): MineView {
  const isCreator = pot.creator === address;
  const role: MineView["role"] = isCreator && entry ? "both" : isCreator ? "creator" : "entrant";
  const phase = pot.phase;

  if (phase === "Voided") {
    return {
      role,
      status: entry && !entry.claimed ? "Refund" : "Refunded",
      action: entry && !entry.claimed ? "Claim refund" : "",
      deadline: null,
      reminder: "",
    };
  }
  if (phase === "Finalized") {
    const claim = Boolean(entry && !entry.claimed);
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
