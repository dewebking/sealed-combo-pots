const CONTRACT: Record<string, string> = {
  "4": "Those deadlines do not fit the contract rules.",
  "5": "The stake has to be greater than zero.",
  "7": "The join window has closed.",
  "8": "This account already sealed a slip in this pot.",
  "9": "This pot is full.",
  "10": "This account has no slip in this pot.",
  "11": "The reveal window is not open.",
  "12": "This slip is already revealed.",
  "13": "The salt does not match the sealed slip. Restore it from your backup.",
  "16": "Outcomes cannot be posted in this window.",
  "19": "The challenge window is closed.",
  "20": "The pot is not ready to finalize yet.",
  "21": "There is nothing for this account to claim.",
  "22": "This pot cannot be voided yet. Wait until the resolve timeout.",
  "23": "That market has not reached its end time.",
  "24": "Reporting now would push the challenge window past the timeout.",
  "30": "That leg was already challenged.",
};

export function friendlyError(cause: unknown): string {
  const raw = cause instanceof Error ? cause.message : String(cause ?? "Something failed");
  const text = raw.toLowerCase();
  const code = raw.match(/#(\d+)/)?.[1];
  if (code && CONTRACT[code]) return CONTRACT[code];
  if (/user rejected|rejected the request|declined|user denied|closed the modal/.test(text)) {
    return "The wallet closed the request. Nothing was sent.";
  }
  if (/op_no_trust|no trustline|trustline/.test(text)) {
    return "This account needs a USDC trustline before it can hold the stake. Use Get test funds.";
  }
  if (/op_underfunded|insufficient balance|underfunded|not enough/.test(text)) {
    return "The account does not have enough XLM or USDC for this step.";
  }
  if (/failed to fetch|networkerror|econnrefused|timed out|timeout|503|502|rpc/.test(text)) {
    return "The Stellar RPC did not answer. Wait a moment and retry.";
  }
  if (raw.length > 240) return `${raw.slice(0, 220)}…`;
  return raw || "The transaction failed.";
}
