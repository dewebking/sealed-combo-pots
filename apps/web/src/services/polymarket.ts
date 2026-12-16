export interface MarketCard {
  question: string;
  conditionId: string;
  endDate: string | null;
  endTime: number | null;
  prices: string[];
  closed: boolean;
}

export interface AuditLeg {
  index: number;
  conditionId: string;
  question: string | null;
  reported: boolean;
  challenged: boolean;
  resolverAcked: boolean;
  onChainOutcome: string;
  onChainAuditHash: string;
  hashMatches: boolean;
  live: { decision: string; reason: string; auditHash: string | null; audit: unknown };
}

export interface Preview {
  decision: "yes" | "no" | "void" | "wait";
  reason: string;
  auditHash: string | null;
}

async function readJson<T>(response: Response): Promise<T> {
  const body = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(body.error ?? `Request failed (${response.status})`);
  return body;
}

export async function searchMarkets(query: string, includeResolved: boolean): Promise<MarketCard[]> {
  const response = await fetch(`/api/markets?q=${encodeURIComponent(query)}&resolved=${includeResolved ? "1" : "0"}`);
  const body = await readJson<{ markets: MarketCard[] }>(response);
  return body.markets ?? [];
}

export async function fetchAudit(potId: number): Promise<AuditLeg[]> {
  const response = await fetch(`/api/pots/${potId}/audit`);
  const body = await readJson<{ legs: AuditLeg[] }>(response);
  return body.legs ?? [];
}

export async function fetchPreview(conditionId: string): Promise<Preview> {
  const response = await fetch(`/api/preview?condition=${encodeURIComponent(conditionId)}`);
  return readJson<Preview>(response);
}

export async function askResolver(potId: number): Promise<{
  ok: boolean;
  code?: string;
  message?: string;
  reason?: string;
  error?: string;
}> {
  const response = await fetch(`/api/pots/${potId}/resolve`, { method: "POST" });
  return (await response.json()) as {
    ok: boolean;
    code?: string;
    message?: string;
    reason?: string;
    error?: string;
  };
}
