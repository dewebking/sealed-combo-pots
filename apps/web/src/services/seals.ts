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
