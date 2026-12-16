import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";

export interface TicketLeg {
  question: string;
}

export interface TicketInput {
  potId: string;
  title: string;
  handle: string;
  stake: string;
  asset: string;
  phase: string;
  entrants: number;
  legs: TicketLeg[];
  joinDeadline: string;
  revealDeadline: string;
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function wrap(value: string, width: number, lines: number): string[] {
  const words = value.replace(/\s+/g, " ").trim().split(" ");
  const out: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > width && current) {
      out.push(current);
      current = word;
      if (out.length === lines) break;
    } else {
      current = next;
    }
  }
  if (out.length < lines && current) out.push(current);
  if (out.length === lines && words.join(" ").length > out.join(" ").length) {
    out[lines - 1] = `${out[lines - 1].slice(0, width - 1)}…`;
  }
  return out;
}

function fontDir(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    join(here, "../fonts"),
    join(process.cwd(), "apps/resolver/fonts"),
    join(process.cwd(), "fonts"),
  ];
  const found = candidates.find((dir) => existsSync(join(dir, "Tinos-Regular.ttf")));
  if (!found) throw new Error("Tinos font files are missing");
  return found;
}

export function renderTicketSvg(input: TicketInput): string {
  const legs = input.legs.slice(0, 4).flatMap((leg, index) => {
    const lines = wrap(leg.question, 62, 2);
    return lines.map((line, lineIndex) => ({
      y: 250 + index * 62 + lineIndex * 26,
      text: lineIndex === 0 ? `${index + 1}   ${line}` : `     ${line}`,
    }));
  });
  const handle = input.handle.replace(/^@/, "");
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#f4efe4"/>
  <rect width="28" height="630" fill="#9d2c2c"/>
  ${Array.from({ length: 14 }, (_, i) => `<circle cx="28" cy="${22 + i * 44}" r="10" fill="#1c140f"/>`).join("")}
  <text x="64" y="78" font-family="Tinos" font-size="22" letter-spacing="6" fill="#9d2c2c">SEALED COMBO POT</text>
  <text x="64" y="132" font-family="Tinos" font-weight="700" font-size="48" fill="#1c140f">${escapeXml(wrap(input.title, 32, 1)[0] ?? "Untitled pot")}</text>
  <text x="64" y="174" font-family="Tinos" font-size="24" fill="#6b5a48">@${escapeXml(handle || "anonymous")} · pot ${escapeXml(input.potId)} · ${escapeXml(input.phase)}</text>
  <line x1="64" y1="204" x2="860" y2="204" stroke="#d9cbb6" stroke-width="2"/>
  ${legs
    .map(
      (line) =>
        `<text x="64" y="${line.y}" font-family="Tinos" font-size="24" fill="#1c140f">${escapeXml(line.text)}</text>`,
    )
    .join("")}
  <text x="64" y="548" font-family="Tinos" font-size="22" fill="#1c140f">Stake ${escapeXml(input.stake)} ${escapeXml(input.asset)} · ${input.entrants} sealed ${input.entrants === 1 ? "slip" : "slips"}</text>
  <text x="64" y="582" font-family="Tinos" font-size="18" fill="#6b5a48">Join ${escapeXml(input.joinDeadline)} · Reveal ${escapeXml(input.revealDeadline)}</text>
  <circle cx="1018" cy="210" r="108" fill="#9d2c2c"/>
  <circle cx="1018" cy="210" r="86" fill="none" stroke="#f4efe4" stroke-width="3"/>
  <text x="1018" y="198" text-anchor="middle" font-family="Tinos" font-size="18" letter-spacing="3" fill="#f4efe4">PICKS</text>
  <text x="1018" y="232" text-anchor="middle" font-family="Tinos" font-weight="700" font-size="28" fill="#f4efe4">SEALED</text>
  <text x="930" y="430" font-family="Tinos" font-size="18" fill="#6b5a48">This card never shows</text>
  <text x="930" y="456" font-family="Tinos" font-size="18" fill="#6b5a48">a player's picks.</text>
</svg>`;
}

export function renderTicketPng(input: TicketInput): Buffer {
  const dir = fontDir();
  const resvg = new Resvg(renderTicketSvg(input), {
    fitTo: { mode: "width", value: 1200 },
    font: {
      fontFiles: [join(dir, "Tinos-Regular.ttf"), join(dir, "Tinos-Bold.ttf")],
      loadSystemFonts: false,
      defaultFontFamily: "Tinos",
    },
  });
  return resvg.render().asPng();
}

export function readFontSmoke(): boolean {
  return existsSync(join(fontDir(), "Tinos-Regular.ttf"));
}
