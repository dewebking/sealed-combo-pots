import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { formatToken, type AuditDocument } from "@scp/core";
import {
  bytesHex,
  deployedConfig,
  readConfig,
  readPhase,
  readPot,
  resolverKeypair,
  submitReport,
  tagOf,
} from "./chain.js";
import { marketByCondition, previewCondition, searchMarkets } from "./polymarket.js";
import { renderTicketPng } from "./ticket.js";

const app = new Hono();
app.use("/api/*", cors());

function auditFile(potId: string): string {
  return resolve(process.cwd(), "data/audit", `${potId}.json`);
}

function readStored(potId: string): { legs: Record<string, { audit: AuditDocument; auditHash: string; txHash?: string; at: string }> } {
  const path = auditFile(potId);
  if (!existsSync(path)) return { legs: {} };
  return JSON.parse(readFileSync(path, "utf8"));
}

function writeStored(
  potId: string,
  index: number,
  body: { audit: AuditDocument; auditHash: string; txHash?: string },
) {
  const dir = resolve(process.cwd(), "data/audit");
  mkdirSync(dir, { recursive: true });
  const stored = readStored(potId);
  stored.legs[String(index)] = { ...body, at: new Date().toISOString() };
  writeFileSync(auditFile(potId), JSON.stringify(stored, null, 2));
}

app.get("/api/health", (c) => {
  const config = deployedConfig();
  const key = resolverKeypair();
  return c.json({
    ok: true,
    contractId: config.contractId || null,
    resolverPublic: key?.publicKey() ?? null,
    platformResolver: config.platformResolver || null,
  });
});

app.get("/api/markets", async (c) => {
  const q = c.req.query("q") ?? "";
  const includeResolved = c.req.query("resolved") === "1";
  try {
    const markets = await searchMarkets(q, includeResolved);
    return c.json({ markets });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : "search failed" }, 502);
  }
});

app.get("/api/preview", async (c) => {
  const condition = c.req.query("condition");
  if (!condition) return c.json({ error: "condition is required" }, 400);
  try {
    return c.json(await previewCondition(condition));
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : "preview failed" }, 502);
  }
});

app.get("/api/pots/:id/audit", async (c) => {
  const potId = BigInt(c.req.param("id"));
  try {
    const pot = await readPot(potId);
    const stored = readStored(potId.toString());
    const legs = await Promise.all(
      pot.legs.map(async (leg, index) => {
        const conditionId = `0x${bytesHex(leg.condition_id)}`;
        const market = await marketByCondition(conditionId).catch(() => null);
        const live = await previewCondition(conditionId);
        const onChain = bytesHex(leg.audit_hash);
        return {
          index,
          conditionId,
          question: market?.question ?? null,
          reported: leg.reported,
          challenged: leg.challenged,
          resolverAcked: leg.resolver_acked,
          onChainOutcome: tagOf(leg.outcome),
          onChainAuditHash: onChain,
          live,
          hashMatches: Boolean(onChain && live.auditHash && onChain === live.auditHash),
          stored: stored.legs[String(index)] ?? null,
        };
      }),
    );
    return c.json({ potId: potId.toString(), legs });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : "audit failed" }, 502);
  }
});

async function resolvePot(potId: bigint) {
  const key = resolverKeypair();
  if (!key) return { ok: false, code: "no_resolver_key" };
  const pot = await readPot(potId);
  if (key.publicKey() !== pot.resolver) {
    return {
      ok: false,
      code: "resolver_mismatch",
      potResolver: pot.resolver,
      message: "This pot's resolver is not the server key. The resolver wallet can post the outcome from the app.",
    };
  }
  const phase = await readPhase(potId);
  if (phase !== "AwaitingReport" && phase !== "Challenge") {
    return { ok: false, code: "not_ready", phase };
  }
  const transactions: Array<{ index: number; hash: string; decision: string }> = [];
  for (let index = 0; index < pot.legs.length; index += 1) {
    const leg = pot.legs[index];
    if (leg.reported && leg.resolver_acked) continue;
    const conditionId = `0x${bytesHex(leg.condition_id)}`;
    const preview = await previewCondition(conditionId);
    if (preview.decision === "wait" || !preview.audit || !preview.auditHash) {
      return { ok: false, code: "waiting", index, reason: preview.reason, transactions };
    }
    const hash = await submitReport({
      potId,
      index,
      decision: preview.decision,
      auditHashHex: preview.auditHash,
    });
    writeStored(potId.toString(), index, {
      audit: preview.audit,
      auditHash: preview.auditHash,
      txHash: hash,
    });
    transactions.push({ index, hash, decision: preview.decision });
  }
  return { ok: true, phase, transactions };
}

app.post("/api/pots/:id/resolve", async (c) => {
  try {
    return c.json(await resolvePot(BigInt(c.req.param("id"))));
  } catch (error) {
    return c.json({ ok: false, error: error instanceof Error ? error.message : "resolve failed" }, 500);
  }
});

app.get("/api/cron/resolve", async (c) => {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && c.req.header("authorization") !== `Bearer ${cronSecret}`) {
    return c.json({ error: "unauthorized" }, 401);
  }
  try {
    const config = await readConfig();
    const count = Number(config.pot_count);
    const start = Math.max(1, count - 14);
    const results = [];
    for (let id = start; id <= count; id += 1) {
      const phase = await readPhase(BigInt(id));
      if (phase !== "AwaitingReport" && phase !== "Challenge") continue;
      results.push({ potId: id, ...(await resolvePot(BigInt(id))) });
    }
    return c.json({ scanned: count, results });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : "cron failed" }, 500);
  }
});

app.get("/api/og/:id", async (c) => {
  const id = c.req.param("id").replace(/\.png$/, "");
  try {
    const pot = await readPot(BigInt(id));
    const config = deployedConfig();
    const legs = await Promise.all(
      pot.legs.map(async (leg) => {
        const conditionId = `0x${bytesHex(leg.condition_id)}`;
        const market = await marketByCondition(conditionId).catch(() => null);
        return { question: market?.question ?? conditionId.slice(0, 18) };
      }),
    );
    const png = renderTicketPng({
      potId: id,
      title: pot.title,
      handle: pot.handle,
      stake: formatToken(pot.stake, config.token.decimals),
      asset: config.token.code,
      phase: await readPhase(BigInt(id)),
      entrants: pot.entrant_count,
      legs,
      joinDeadline: stamp(pot.join_deadline),
      revealDeadline: stamp(pot.reveal_deadline),
    });
    return new Response(new Uint8Array(png), {
      headers: { "content-type": "image/png", "cache-control": "public, max-age=60" },
    });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : "image failed" }, 500);
  }
});

app.get("/api/share/:id", async (c) => {
  const id = c.req.param("id");
  const origin = requestOrigin(c.req.header("x-forwarded-proto"), c.req.header("x-forwarded-host") ?? c.req.header("host"), c.req.url);
  let title = `Sealed combo pot ${id}`;
  let detail = "Picks stay sealed until the reveal window.";
  try {
    const pot = await readPot(BigInt(id));
    title = pot.title;
    detail = `@${pot.handle.replace(/^@/, "")} · ${pot.entrant_count} slips · picks sealed`;
  } catch {
    detail = "Pot not found on the configured contract.";
  }
  const image = `${origin}/api/og/${id}.png`;
  const appUrl = `${origin}/pot/${id}`;
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(detail)}"/>
  <meta property="og:title" content="${escapeHtml(title)}"/>
  <meta property="og:description" content="${escapeHtml(detail)} This card does not reveal picks."/>
  <meta property="og:image" content="${image}"/>
  <meta property="og:type" content="website"/>
  <meta name="twitter:card" content="summary_large_image"/>
  <meta name="twitter:title" content="${escapeHtml(title)}"/>
  <meta name="twitter:description" content="${escapeHtml(detail)}"/>
  <meta name="twitter:image" content="${image}"/>
  <meta http-equiv="refresh" content="0; url=${appUrl}"/>
  <link rel="canonical" href="${appUrl}"/>
</head>
<body style="margin:0;background:#1c140f;color:#f4efe4;font-family:Georgia,serif;display:grid;place-items:center;min-height:100vh">
  <main style="max-width:640px;padding:32px">
    <p style="letter-spacing:.2em;color:#d7b56d">SEALED COMBO</p>
    <h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(detail)}</p>
    <p><a style="color:#f4efe4" href="${appUrl}">Open the pot</a></p>
    <img alt="Share card with picks still sealed" src="${image}" style="width:100%;border-radius:12px"/>
  </main>
</body>
</html>`;
  return c.html(html);
});

app.get("/share/:id", (c) => c.redirect(`/api/share/${c.req.param("id")}`));

function stamp(value: bigint): string {
  return `${new Date(Number(value) * 1000).toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

function requestOrigin(proto: string | undefined, host: string | undefined, url: string): string {
  if (host) return `${proto ?? "https"}://${host}`;
  return new URL(url).origin;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function cardHtml(input: { title: string; detail: string; image: string; appUrl: string }): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <title>${escapeHtml(input.title)}</title>
  <meta name="description" content="${escapeHtml(input.detail)}"/>
  <meta property="og:title" content="${escapeHtml(input.title)}"/>
  <meta property="og:description" content="${escapeHtml(input.detail)} This card does not reveal picks."/>
  <meta property="og:image" content="${input.image}"/>
  <meta property="og:url" content="${input.appUrl}"/>
  <meta property="og:type" content="website"/>
  <meta name="twitter:card" content="summary_large_image"/>
  <meta name="twitter:title" content="${escapeHtml(input.title)}"/>
  <meta name="twitter:description" content="${escapeHtml(input.detail)}"/>
  <meta name="twitter:image" content="${input.image}"/>
  <link rel="canonical" href="${input.appUrl}"/>
</head>
<body style="margin:0;background:#100e0c;color:#f6efe4;font-family:Georgia,serif;display:grid;place-items:center;min-height:100vh">
  <main style="max-width:640px;padding:32px">
    <p style="letter-spacing:.2em;color:#ffc857">SEALED COMBO</p>
    <h1>${escapeHtml(input.title)}</h1>
    <p>${escapeHtml(input.detail)}</p>
    <p><a style="color:#6fffe1" href="${input.appUrl}">Open in the app</a></p>
    <img alt="Share card with picks still sealed" src="${input.image}" style="width:100%;border-radius:12px"/>
  </main>
</body>
</html>`;
}

app.get("/api/meta/pot/:id", async (c) => {
  const id = c.req.param("id");
  const origin = requestOrigin(c.req.header("x-forwarded-proto"), c.req.header("x-forwarded-host") ?? c.req.header("host"), c.req.url);
  let title = `Sealed combo pot ${id}`;
  let detail = "Picks stay sealed until the reveal window.";
  try {
    const pot = await readPot(BigInt(id));
    title = pot.title;
    detail = `@${pot.handle.replace(/^@/, "")} · ${pot.entrant_count} slips · picks sealed`;
  } catch {
    detail = "Pot not found on the configured contract.";
  }
  return c.html(cardHtml({ title, detail, image: `${origin}/api/og/${id}.png`, appUrl: `${origin}/pot/${id}` }));
});

app.get("/api/meta/c/:handle", async (c) => {
  const handle = c.req.param("handle").replace(/^@/, "");
  const origin = requestOrigin(c.req.header("x-forwarded-proto"), c.req.header("x-forwarded-host") ?? c.req.header("host"), c.req.url);
  let detail = `Pots opened by @${handle}.`;
  try {
    const info = await readConfig();
    const count = Number(info.pot_count);
    const titles: string[] = [];
    for (let id = count; id >= 1 && id > count - 40 && titles.length < 4; id -= 1) {
      const pot = await readPot(BigInt(id));
      if (pot.handle.replace(/^@/, "").toLowerCase() === handle.toLowerCase()) titles.push(pot.title);
    }
    if (titles.length > 0) detail = titles.join(" · ");
  } catch {
    detail = "Creator pots could not be read.";
  }
  return c.html(
    cardHtml({
      title: `@${handle}`,
      detail,
      image: `${origin}/api/og/creator/${encodeURIComponent(handle)}`,
      appUrl: `${origin}/c/${encodeURIComponent(handle)}`,
    }),
  );
});

app.get("/api/og/creator/:handle", (c) => {
  const handle = c.req.param("handle").replace(/^@/, "");
  const png = renderTicketPng({
    potId: handle,
    title: `@${handle}`,
    handle,
    stake: "—",
    asset: deployedConfig().token.code,
    phase: "Creator",
    entrants: 0,
    legs: [{ question: "Picks stay sealed on every pot" }],
    joinDeadline: "",
    revealDeadline: "",
  });
  return new Response(new Uint8Array(png), {
    headers: { "content-type": "image/png", "cache-control": "public, max-age=60" },
  });
});

export { app };
