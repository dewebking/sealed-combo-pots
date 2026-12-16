const HORIZON_SECONDS = 59 * 24 * 60 * 60;

export interface Schedule {
  join: number;
  reveal: number;
  challenge: number;
  timeout: number;
  problem: string;
}

export function buildSchedule(endTimes: number[], preset: "quick" | "day"): Schedule {
  const now = Math.floor(Date.now() / 1000) + (preset === "quick" ? 20 : 90);
  const latestEnd = Math.max(0, ...endTimes);
  const challenge = preset === "quick" ? 50 : 3600;
  const join = preset === "quick" ? now + 70 : now + 6 * 3600;
  const reveal =
    preset === "quick"
      ? join + 60
      : Math.max(join + 3600, latestEnd > now ? Math.min(latestEnd - 120, now + 20 * 3600) : join + 4 * 3600);
  const timeout =
    preset === "quick"
      ? reveal + challenge + 40
      : Math.max(reveal + challenge + 180, latestEnd + challenge + 180, now + 36 * 3600);
  let problem = "";
  if (endTimes.some((time) => !time)) problem = "Every leg needs an end time.";
  else if (endTimes.some((time) => time > timeout)) problem = "A selected market ends after this pot's timeout. Use the standard window.";
  else if (timeout > now + HORIZON_SECONDS) problem = "A selected market ends too far out for the 60-day pot horizon.";
  else if (!(join < reveal && reveal + challenge < timeout)) problem = "Those deadlines do not leave room to reveal and challenge.";
  return { join, reveal, challenge, timeout, problem };
}
