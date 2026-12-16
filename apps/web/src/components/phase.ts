export function phaseLabel(phase: string): string {
  switch (phase) {
    case "Joining":
      return "Join window";
    case "Revealing":
      return "Reveal window";
    case "AwaitingReport":
      return "Awaiting report";
    case "Challenge":
      return "Challenge window";
    case "Ready":
      return "Ready to settle";
    case "Finalized":
      return "Settled";
    case "Voided":
      return "Voided";
    case "Expired":
      return "Timeout refund";
    default:
      return phase || "Unknown";
  }
}

export function potFill(phase: string, entrants: number): number {
  const crowd = Math.min(1, entrants / 8);
  switch (phase) {
    case "Joining":
      return 16 + crowd * 30;
    case "Revealing":
      return 54 + crowd * 8;
    case "AwaitingReport":
      return 70;
    case "Challenge":
      return 78;
    case "Ready":
      return 86;
    case "Finalized":
      return 100;
    case "Voided":
      return 34;
    case "Expired":
      return 28;
    default:
      return 18;
  }
}
