export interface GammaMarket {
  question?: string | null;
  conditionId?: string;
  slug?: string | null;
  endDate?: string | null;
  outcomes?: unknown;
  outcomePrices?: unknown;
  closed?: boolean | null;
  umaResolutionStatus?: string | null;
  icon?: string | null;
  image?: string | null;
}

export interface ResolutionRow {
  condition_id?: string;
  status?: string | null;
  price?: string | null;
  proposed_price?: string | null;
  was_disputed?: boolean | null;
  transaction_hash?: string | null;
  last_update_timestamp?: string | null;
}

export type Decision = "yes" | "no" | "void" | "wait";

export interface AuditDocument {
  gamma: {
    conditionId: string;
    outcomes: string;
    outcomePrices: string;
    umaResolutionStatus: string | null;
    closed: boolean | null;
  };
  resolution: {
    status: string | null;
    price: string | null;
    was_disputed: boolean | null;
    transaction_hash: string | null;
  };
}

export interface Agreement {
  decision: Decision;
  reason: string;
  audit: AuditDocument | null;
}

const SCALE = 10n ** 18n;

export function parseStringList(value: unknown): string[] | null {
  if (Array.isArray(value)) return value.map((item) => String(item));
  if (typeof value === "string" && value.trim().startsWith("[")) {
    try {
      const parsed = JSON.parse(value) as unknown;
      if (Array.isArray(parsed)) return parsed.map((item) => String(item));
    } catch {
      return null;
    }
  }
  return null;
}

export function binaryQuotes(market: GammaMarket): { yes: number; no: number; labels: string[] } | null {
  const labels = parseStringList(market.outcomes);
  const prices = parseStringList(market.outcomePrices);
  if (!labels || !prices || labels.length !== prices.length) return null;
  const yesIndex = labels.findIndex((label) => label.toLowerCase() === "yes");
  const noIndex = labels.findIndex((label) => label.toLowerCase() === "no");
  if (yesIndex < 0 || noIndex < 0) return null;
  const yes = Number(prices[yesIndex]);
  const no = Number(prices[noIndex]);
  if (!Number.isFinite(yes) || !Number.isFinite(no)) return null;
  return { yes, no, labels };
}

function gammaSide(yes: number, no: number): "yes" | "no" | "split" | "flat" | "other" {
  if (yes >= 0.99 && no <= 0.01) return "yes";
  if (no >= 0.99 && yes <= 0.01) return "no";
  if (yes >= 0.4 && yes <= 0.6 && no >= 0.4 && no <= 0.6) return "split";
  if (yes === 0 && no === 0) return "flat";
  return "other";
}

function umaSide(price: string | null | undefined): "yes" | "no" | "split" | "missing" | "other" {
  if (price == null || price === "") return "missing";
  let value: bigint;
  try {
    value = BigInt(price);
  } catch {
    return "other";
  }
  if (value * 100n >= SCALE * 99n) return "yes";
  if (value * 100n <= SCALE) return "no";
  if (value * 100n >= SCALE * 45n && value * 100n <= SCALE * 55n) return "split";
  return "other";
}

export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

export async function sha256Hex(text: string): Promise<string> {
  const encoded = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest(
    "SHA-256",
    encoded.buffer.slice(encoded.byteOffset, encoded.byteOffset + encoded.byteLength) as ArrayBuffer,
  );
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function asPriceString(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return JSON.stringify(value);
  return "";
}

function asOutcomesString(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return JSON.stringify(value);
  return "";
}

export function chooseResolution(rows: ResolutionRow[]): ResolutionRow | null {
  if (rows.length === 0) return null;
  return rows.find((row) => row.status === "resolved") ?? rows[0];
}

export function agree(market: GammaMarket, rows: ResolutionRow[]): Agreement {
  const quotes = binaryQuotes(market);
  const resolution = chooseResolution(rows);
  if (!quotes) {
    return { decision: "wait", reason: "Gamma market is not a Yes/No binary.", audit: null };
  }
  if (!resolution) {
    return { decision: "wait", reason: "Data API v2 has no resolution row yet.", audit: null };
  }
  const audit: AuditDocument = {
    gamma: {
      conditionId: (market.conditionId ?? "").toLowerCase(),
      outcomes: asOutcomesString(market.outcomes),
      outcomePrices: asPriceString(market.outcomePrices),
      umaResolutionStatus: market.umaResolutionStatus ?? null,
      closed: market.closed ?? null,
    },
    resolution: {
      status: resolution.status ?? null,
      price: resolution.price ?? null,
      was_disputed: resolution.was_disputed ?? null,
      transaction_hash: resolution.transaction_hash ?? null,
    },
  };
  const gamma = gammaSide(quotes.yes, quotes.no);
  const uma = umaSide(resolution.price);
  const status = (resolution.status ?? "").toLowerCase();
  const invalid = ["invalid", "canceled", "cancelled", "void", "abandoned"].includes(status);

  if (status === "resolved" && gamma === "yes" && uma === "yes") {
    return { decision: "yes", reason: "Gamma prices and Data API v2 both resolve Yes.", audit };
  }
  if (status === "resolved" && gamma === "no" && uma === "no") {
    return { decision: "no", reason: "Gamma prices and Data API v2 both resolve No.", audit };
  }
  if (status === "resolved" && gamma === "split" && uma === "split") {
    return {
      decision: "void",
      reason: "Both sources are near 50/50, so the leg is void.",
      audit,
    };
  }
  if ((invalid || gamma === "flat") && gamma !== "yes" && gamma !== "no" && uma !== "yes" && uma !== "no") {
    return {
      decision: "void",
      reason: "The market is invalid or has no decisive price on either source.",
      audit,
    };
  }
  return {
    decision: "wait",
    reason: `Sources do not agree yet (Gamma ${gamma}, Data API ${status || "unknown"}/${uma}). Not reporting.`,
    audit,
  };
}

export async function auditHash(audit: AuditDocument): Promise<string> {
  return sha256Hex(canonicalJson(audit));
}
