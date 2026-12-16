export interface Seal {
  potId: number;
  player: string;
  saltHex: string;
  picks: boolean[];
}

function key(potId: number, player: string): string {
  return `scp.seal.${potId}.${player}`;
}

export function saveSeal(seal: Seal): void {
  localStorage.setItem(key(seal.potId, seal.player), JSON.stringify(seal));
}

export function loadSeal(potId: number, player: string): Seal | null {
  const raw = localStorage.getItem(key(potId, player));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Seal;
  } catch {
    return null;
  }
}

export function listSeals(): Seal[] {
  const seals: Seal[] = [];
  for (let index = 0; index < localStorage.length; index += 1) {
    const name = localStorage.key(index);
    if (!name?.startsWith("scp.seal.")) continue;
    try {
      const parsed = JSON.parse(localStorage.getItem(name) ?? "") as Seal;
      if (typeof parsed.potId === "number" && typeof parsed.saltHex === "string") seals.push(parsed);
    } catch {
      /* skip a damaged row */
    }
  }
  return seals.sort((a, b) => b.potId - a.potId);
}

export function exportSeals(): string {
  return JSON.stringify(listSeals(), null, 2);
}

export function importSeals(raw: string): number {
  const parsed = JSON.parse(raw) as unknown;
  if (!Array.isArray(parsed)) throw new Error("That file is not a seal backup.");
  let count = 0;
  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const seal = item as Seal;
    if (typeof seal.potId !== "number" || typeof seal.player !== "string" || typeof seal.saltHex !== "string" || !Array.isArray(seal.picks)) continue;
    saveSeal(seal);
    count += 1;
  }
  if (count === 0) throw new Error("No seals were in that file.");
  return count;
}
