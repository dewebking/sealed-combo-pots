const text = new TextEncoder();

/** Same bytes the Soroban contract hashes. See contracts/sealed-combo-pots/src/commit.rs. */
export function commitmentPreimage(
  potId: bigint,
  player: string,
  picks: boolean[],
  salt: Uint8Array,
): Uint8Array {
  if (!/^[GC][A-Z2-7]{55}$/.test(player)) {
    throw new Error("Player must be a 56-character G or C address");
  }
  if (salt.length !== 32) throw new Error("Salt must be 32 bytes");
  if (picks.length < 1 || picks.length > 4) throw new Error("A combo has 2 to 4 picks");
  const out = new Uint8Array(4 + 8 + 56 + 1 + picks.length + 32);
  const view = new DataView(out.buffer);
  out.set(text.encode("SCP1"), 0);
  view.setBigUint64(4, potId, false);
  out.set(text.encode(player), 12);
  out[68] = picks.length;
  picks.forEach((pick, index) => {
    out[69 + index] = pick ? 1 : 0;
  });
  out.set(salt, 69 + picks.length);
  return out;
}

export async function commitmentHash(
  potId: bigint,
  player: string,
  picks: boolean[],
  salt: Uint8Array,
): Promise<Uint8Array> {
  const preimage = commitmentPreimage(potId, player, picks, salt);
  const digest = await crypto.subtle.digest(
    "SHA-256",
    preimage.buffer.slice(preimage.byteOffset, preimage.byteOffset + preimage.byteLength) as ArrayBuffer,
  );
  return new Uint8Array(digest);
}

export function maskFromPicks(picks: boolean[]): number {
  return picks.reduce((mask, pick, index) => (pick ? mask | (1 << index) : mask), 0);
}

export function picksFromMask(mask: number, count: number): boolean[] {
  return Array.from({ length: count }, (_, index) => ((mask >> index) & 1) === 1);
}

export function randomSalt(): Uint8Array {
  const salt = new Uint8Array(32);
  crypto.getRandomValues(salt);
  return salt;
}

export function bytesToHex(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.startsWith("0x") ? hex.slice(2) : hex;
  if (clean.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(clean)) {
    throw new Error("Expected hex");
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function conditionToBytes(conditionId: string): Uint8Array {
  const bytes = hexToBytes(conditionId);
  if (bytes.length !== 32) throw new Error("Condition id must be 32 bytes");
  return bytes;
}
