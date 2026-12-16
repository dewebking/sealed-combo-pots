# Agent notes

Sealed Combo Pots is a Soroban escrow for 2–4 Polymarket legs. Players stake testnet USDC, submit only a hash, reveal later, and split the pot. The contract is the source of truth. The resolver and the web app are clients.

## Layout

- `contracts/sealed-combo-pots` — Rust contract and unit tests. `cargo test -p sealed-combo-pots`.
- `packages/core` — commitment bytes, Polymarket agreement, token formatting. Node tests: `npm test`.
- `packages/bindings` — generated Stellar client (`stellar contract bindings typescript`). Do not hand-edit except the `@ts-nocheck` header.
- `apps/resolver` — Hono service. Polymarket reads, audit JSON, share-card PNG, optional cron.
- `apps/web` — Vite React client. Logic lives in services and hooks. Components only render.
- `scripts/testnet-demo.ts` — funds accounts, deploys, and runs the recorded demo. `scripts/deploy-testnet.sh` calls it.
- `config/testnet.json` — public contract id, accounts, and transaction hashes. No secrets.
- `.env` — `RESOLVER_SECRET` and friends. Gitignored. Copy from `.env.example`.

## Contract rules worth keeping

Unrevealed entries forfeit into the pot. A commit-reveal game without that penalty lets a player reveal only after seeing that they won. If nobody wins, revealed players are refunded and forfeits go to the creator. If the resolver misses `resolve_timeout`, or every leg is void, every deposit is refundable, including unrevealed ones. A challenged leg that the resolver does not reconfirm becomes void at finalize. Winners split the whole pot equally; the creator receives the indivisible remainder. At most 32 entrants. The token is the SEP-41 address passed to the constructor (Circle testnet USDC SAC).

The commitment preimage is documented in `contracts/sealed-combo-pots/src/commit.rs` and locked by `packages/core/src/commitment.test.ts`. Change both together.

`cargo test` writes `contracts/sealed-combo-pots/test_snapshots/`. The SDK asks for those files to be committed so behavior changes show up in review.

Build the wasm with `stellar contract build` (CLI 30.x, target `wasm32v1-none`). Do not `cargo build --target wasm32-unknown-unknown`.

## Web structure

The next design pass should restyle components and `apps/web/src/styles.css` only. Do not put fetches or transaction code in components.

Services (`apps/web/src/services/`):

- `chain.ts` — Soroban reads and writes, Friendbot, USDC trustline, and the XLM-to-USDC path payment.
- `polymarket.ts` — browser calls to the resolver (`/api/markets`, `/api/preview`, `/api/pots/:id/audit`, `/api/pots/:id/resolve`).
- `seals.ts` — the private salt and picks in `localStorage`. The public share card never receives them.
- `schedule.ts` — join, reveal, challenge, and timeout math.
- `format.ts` — address and time display.

Hooks (`apps/web/src/hooks/`):

- `useWallet.tsx` — demo slips A and B, Stellar Wallets Kit (Varial and the other modules), balances, Friendbot, USDC onboarding.
- `usePotList.ts` — recent pots.
- `useCreatePot.ts` — market search and `create_pot`.
- `usePot.ts` — one pot: load, poll, join, reveal, resolve, challenge, finalize, void, claim.

Components (`apps/web/src/components/`) are props in, events out: `WalletBar`, `PotCard`, `VerifyLinks`, `MarketSearch`, `CreatePotForm`, `PotView`. Pages in `apps/web/src/pages/` only connect a hook to those components.

`config.ts` reads `VITE_NETWORK` (`testnet` by default, or `mainnet`) from `packages/core` and, on testnet, the public contract id in `config/testnet.json`. The resolver uses the same table via `NETWORK`. Mainnet USDC SAC and contract id stay empty until an audited deploy. The app is mainnet-ready after that audit.

## Resolver

`npm run demo` starts the resolver on port 8787 and Vite on 5173. Vite proxies `/api` and `/share`.

The resolver reports a leg only when Gamma outcome prices and Data API v2 (`/v2/resolutions?condition=`) agree. 50/50 or invalid on both sources is an on-chain `Void`. Disagreement is a wait, not a guess. The on-chain `audit_hash` is SHA-256 of the canonical subset in `packages/core/src/agreement.ts`, not the entire Gamma document. `GET /api/pots/:id/audit` recomputes that hash from the live APIs. `data/audit/` is a local cache and is gitignored.

`RESOLVER_SECRET` must be the pot's resolver account or the service refuses and the wallet posts the outcome itself. Vercel cron calls `GET /api/cron/resolve` and, when `CRON_SECRET` is set, requires `Authorization: Bearer $CRON_SECRET`.

Share HTML is `/share/:id` (rewritten to `/api/share/:id` on Vercel). The PNG is `/api/og/:id.png`. Neither includes picks.

## Testnet demo

`scripts/deploy-testnet.sh` generates identities under `.stellar/` (gitignored), Friendbot-funds them, buys Circle testnet USDC, deploys, and plays the pot. It rewrites `config/testnet.json` and `.env`. Do not commit `.env` or `.stellar/`.

The recorded pot uses Polymarket markets that were already resolved. Say that wherever the demo is described.

## Design and motion

Restyle `apps/web/src/styles.css` and the components. Do not put fetches or transaction code in them. Pages still only connect a hook to those components.

The visual system is dark and warm: near-black ink, wax orange, marigold, and mint. Fraunces (variable) carries the headlines, Outfit the UI, IBM Plex Mono the hashes. Focus uses `:focus-visible` in mint. Body text stays on the cream and gold tones so it clears the dark background.

Framer Motion drives the landing parallax, the pinned walkthrough, the envelope, and press states. CSS owns the pot liquid, the grain, and the reduced-motion fallback. `prefers-reduced-motion: reduce` stops loops, parallax, and the pinned column. Under 860px the walkthrough stacks for the same reason: a tall sticky scene fights a phone browser.

`LandingStory` and `ConfettiBurst` are loaded with `React.lazy`. The share-card PNG uses `loading="lazy"`. Animations stay on transform and opacity.

What the screens do:

- The landing pot fill follows scroll progress. Wide screens pin it beside the five steps. The stamp and the envelope there are practice only.
- Joining a pot plays the envelope while the hook's `pending` string is `Sealing slip`, then pops the wax when the notice arrives. Reveal opens the same envelope.
- A claim whose notice starts with `Claimed` and whose settlement is `Winners` plays one canvas burst. Reduced motion skips it.
- `StatusToasts` reads `pending`, `notice`, and `error`. Any 64-character hex becomes a link to `https://stellar.expert/explorer/testnet/tx/…`.
- The creator page shows the ticket being built. `SharePreview` is the X card. It names the questions and says the picks are sealed.

`usePot` formats a claim as an amount plus the transaction hash, and says when the resolver posted or had nothing new to post. `useWallet` keeps a `notice` for Friendbot and the USDC swap so those toasts can carry explorer links too. Do not move chain calls into the components to extend that.
