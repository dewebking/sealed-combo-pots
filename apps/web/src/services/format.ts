export function shortAddress(value: string): string {
  return value.length < 12 ? value : `${value.slice(0, 4)}…${value.slice(-4)}`;
}

export function formatUnix(unix: number): string {
  if (!unix) return "—";
  return new Date(unix * 1000).toLocaleString();
}

export function trimAmount(value: string): string {
  const [whole, fraction = ""] = value.split(".");
  return fraction ? `${whole}.${fraction.slice(0, 2)}` : whole;
}
