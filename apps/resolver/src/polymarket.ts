import {
  agree,
  auditHash,
  type Agreement,
  type GammaMarket,
  type ResolutionRow,
} from "@scp/core";

const GAMMA = "https://gamma-api.polymarket.com";
const DATA = "https://data-api.polymarket.com";

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: {
      accept: "application/json",
      "user-agent": "SealedComboPots/1.0 (Stellar hackathon demo)",
    },
  });
  if (!response.ok) {
    throw new Error(`Polymarket ${response.status} for ${url}`);
  }
  return (await response.json()) as T;
}

export interface MarketCard {
  question: string;
  conditionId: string;
  slug: string | null;
  endDate: string | null;
  endTime: number | null;
  outcomes: string[];
  prices: string[];
  closed: boolean;
  binary: boolean;
  icon: string | null;
}

function stringList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value !== "string") return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function asMarket(raw: GammaMarket): MarketCard | null {
  const conditionId = raw.conditionId;
  const question = raw.question?.trim();
  if (!conditionId || !question) return null;
  const outcomes = stringList(raw.outcomes);
  const prices = stringList(raw.outcomePrices);
  const endTime = raw.endDate ? Math.floor(Date.parse(raw.endDate) / 1000) : null;
  const labels = outcomes.map((label) => label.toLowerCase());
  return {
    question,
    conditionId,
    slug: raw.slug ?? null,
    endDate: raw.endDate ?? null,
    endTime: Number.isFinite(endTime) ? endTime : null,
    outcomes,
    prices,
    closed: Boolean(raw.closed),
    binary: labels.includes("yes") && labels.includes("no"),
    icon: raw.icon ?? raw.image ?? null,
  };
}

export async function searchMarkets(query: string, includeResolved: boolean): Promise<MarketCard[]> {
  const trimmed = query.trim();
  if (trimmed) {
    const payload = await getJson<{ events?: Array<{ markets?: GammaMarket[] }> }>(
      `${GAMMA}/public-search?q=${encodeURIComponent(trimmed)}&limit_per_type=8`,
    );
    const cards: MarketCard[] = [];
    for (const event of payload.events ?? []) {
      for (const market of event.markets ?? []) {
        const card = asMarket(market);
        if (!card?.binary) continue;
        if (!includeResolved && card.closed) continue;
        cards.push(card);
        if (cards.length >= 24) return dedupe(cards);
      }
    }
    return dedupe(cards);
  }
  const payload = await getJson<{ markets?: GammaMarket[] }>(
    `${GAMMA}/markets/keyset?closed=${includeResolved ? "true" : "false"}&limit=30&order=volume_num&ascending=false`,
  );
  return dedupe(
    (payload.markets ?? [])
      .map(asMarket)
      .filter((market): market is MarketCard => Boolean(market?.binary))
      .filter((market) => includeResolved || !market.closed)
      .slice(0, 24),
  );
}

function dedupe(markets: MarketCard[]): MarketCard[] {
  const seen = new Set<string>();
  return markets.filter((market) => {
    const key = market.conditionId.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export async function marketByCondition(conditionId: string): Promise<GammaMarket | null> {
  const payload = await getJson<{ markets?: GammaMarket[] }>(
    `${GAMMA}/markets/keyset?condition_ids=${encodeURIComponent(conditionId)}&closed=any&limit=1`,
  );
  return payload.markets?.[0] ?? null;
}

export async function resolutions(conditionId: string): Promise<ResolutionRow[]> {
  const payload = await getJson<{ data?: ResolutionRow[] }>(
    `${DATA}/v2/resolutions?condition=${encodeURIComponent(conditionId)}`,
  );
  return payload.data ?? [];
}

export async function previewCondition(conditionId: string): Promise<Agreement & { auditHash: string | null }> {
  const [market, rows] = await Promise.all([marketByCondition(conditionId), resolutions(conditionId)]);
  if (!market) {
    return { decision: "wait", reason: "Gamma has no market for that condition id.", audit: null, auditHash: null };
  }
  const result = agree(market, rows);
  return {
    ...result,
    auditHash: result.audit ? await auditHash(result.audit) : null,
  };
}
