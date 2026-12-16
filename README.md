# Sealed Combo Pots

Friends, or a creator and their people, play a combo of Polymarket questions with escrowed USDC. Each player stakes the same amount and submits only a hash of their picks. After the join window they reveal. Everyone who got every live leg right splits the pot on Stellar.

The public deployment is Stellar testnet. One setting, `VITE_NETWORK=testnet|mainnet` (resolver: `NETWORK`), selects the passphrase, RPC, Horizon, USDC issuer, and explorer. Testnet is the default. Mainnet values are placeholders until an audited deploy, so this build is mainnet-ready after an audit. Friendbot and “Get test funds” exist only on testnet. A small Testnet pill in the header is the only network banner.

The demo creator handle is `@enochthegr8te`.

## Who it is for

A creator who wants a shareable challenge, and the people who take it. The stake is fixed, the picks stay sealed while others can still join, and the settlement is a Soroban contract rather than a spreadsheet.

## How a pot works

1. The creator picks 2–4 Yes/No Polymarket markets, a stake, a join deadline, a reveal deadline, a challenge window, and a resolver address.
2. A player joins by depositing the stake and `SHA-256` of their picks, a 32-byte salt, their address, and the pot id. The contract stores the hash, not the picks.
3. After the join deadline, players reveal. **An unrevealed entry forfeits its stake into the pot.** Without that penalty a player can wait until they know the ticket won and reveal only then, which makes the seal a free option.
4. The resolver posts each leg: Yes, No, or Void. A report is accepted only after the reveal deadline and the leg's end time. Reports stay provisional until the challenge window ends.
5. Anyone can challenge a leg once during that window. If the resolver does not reconfirm, finalize voids the leg. A challenge cannot delete a leg by itself.
6. `finalize` pays revealed entries that matched every non-void leg. They split the whole pot equally. The creator receives the indivisible remainder.
7. If nobody wins, revealed players are refunded their stake and forfeits go to the creator.
8. If every leg is void, or the resolver has not reported every leg by `resolve_timeout`, anyone can void the pot (or finalize the all-void game) and every deposit is refundable, including people who never revealed. Funds do not stay locked because the oracle disappeared.
9. `claim` pays the account you name. A second claim reverts. The destination cannot be redirected.

A 50/50 or invalid Polymarket leg is reported as Void when Gamma prices and the Data API agree. A void leg is ignored. Disagreement between the two sources is not reported.

## Recorded testnet demo

This flow is on Stellar testnet. The two legs were **already resolved on Polymarket** before the pot existed. The commit-reveal transactions are real; the answers were public. A live pot should close joins before those markets end.

| | |
| --- | --- |
| Contract | [`CA2UKO4EIMYRZ4YUMGK5QKNBOCF45HQUFVBTIGFQHS5LOS77CJIYJ5AY`](https://stellar.expert/explorer/testnet/contract/CA2UKO4EIMYRZ4YUMGK5QKNBOCF45HQUFVBTIGFQHS5LOS77CJIYJ5AY) |
| Token | Circle testnet USDC SAC `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA` (`USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`) |
| Demo pot | **3**, “Trump and Harris, sealed”, creator handle `enochthegr8te` |
| Result | Alice called Yes/No, revealed, and was the only winner. Bob revealed a wrong ticket. Carol never revealed and forfeited. Alice claimed **15 USDC** (three 5 USDC stakes). Remainder 0. Leg 0 was challenged and reconfirmed Yes. |

Pots 1 and 2 on the same contract are empty setup pots from bringing the script up. They have no entrants.

| Step | Transaction |
| --- | --- |
| Wasm upload | [`ec8db99c48498be49d1e2c728393b7f6f19f1a753d74c3fddfa9c9e3ddf77a12`](https://stellar.expert/explorer/testnet/tx/ec8db99c48498be49d1e2c728393b7f6f19f1a753d74c3fddfa9c9e3ddf77a12) |
| Deploy | [`b0f7f077bd4a314850269fef120980e16cac70de262d12c0bf00b98e07ad4c5a`](https://stellar.expert/explorer/testnet/tx/b0f7f077bd4a314850269fef120980e16cac70de262d12c0bf00b98e07ad4c5a) |
| Create pot 3 | [`393f350dda7226c6df4a50706813d4dd6240f050993e043754b5004c25fe3947`](https://stellar.expert/explorer/testnet/tx/393f350dda7226c6df4a50706813d4dd6240f050993e043754b5004c25fe3947) |
| Alice joins | [`a76ca41cb0092dd96c7da9af87278802a0d71cf9f3014ab24fcc0a3600452ad3`](https://stellar.expert/explorer/testnet/tx/a76ca41cb0092dd96c7da9af87278802a0d71cf9f3014ab24fcc0a3600452ad3) |
| Bob joins | [`75eae7b067c14117463fcd0c084d70ee96973779a54dc311946bf3f79a91632d`](https://stellar.expert/explorer/testnet/tx/75eae7b067c14117463fcd0c084d70ee96973779a54dc311946bf3f79a91632d) |
| Carol joins | [`71b7af8151475e5fb2f22baedae538ad1525de77ab0a9712a6beb0ae2b3d7b69`](https://stellar.expert/explorer/testnet/tx/71b7af8151475e5fb2f22baedae538ad1525de77ab0a9712a6beb0ae2b3d7b69) |
| Alice reveals | [`63045c53dc1c7c19120416b19960cd694634814e5623d2bf57cab3cc64bff692`](https://stellar.expert/explorer/testnet/tx/63045c53dc1c7c19120416b19960cd694634814e5623d2bf57cab3cc64bff692) |
| Bob reveals | [`a7a1e3c02200261fda7920fb8f22be7a42bdacc19c7bbfe3d02454bb6df42114`](https://stellar.expert/explorer/testnet/tx/a7a1e3c02200261fda7920fb8f22be7a42bdacc19c7bbfe3d02454bb6df42114) |
| Report Trump Yes | [`cebfe82d3bb93d4ad166bda4faaf8f77aaa0ad53ecbcfa151cca5bc9abafcf13`](https://stellar.expert/explorer/testnet/tx/cebfe82d3bb93d4ad166bda4faaf8f77aaa0ad53ecbcfa151cca5bc9abafcf13) |
| Report Harris No | [`4417655dcfba3726c91203f318a43e94571ead44622c0db638e9f95d9383fa1c`](https://stellar.expert/explorer/testnet/tx/4417655dcfba3726c91203f318a43e94571ead44622c0db638e9f95d9383fa1c) |
| Bob challenges leg 0 | [`471dcbc95895153b8e02362a6a38a7ce44eba794a363dfcf274bf21e9d959502`](https://stellar.expert/explorer/testnet/tx/471dcbc95895153b8e02362a6a38a7ce44eba794a363dfcf274bf21e9d959502) |
| Resolver reconfirms Yes | [`56b16d6af017bbfb4a2e674e835d55789f734d8ea1531e6564d11cf59e3c5018`](https://stellar.expert/explorer/testnet/tx/56b16d6af017bbfb4a2e674e835d55789f734d8ea1531e6564d11cf59e3c5018) |
| Finalize | [`4e1270dd6e7b75f5ea9b01ec9b03c63ab199dbfc418544e83c72689699fcd766`](https://stellar.expert/explorer/testnet/tx/4e1270dd6e7b75f5ea9b01ec9b03c63ab199dbfc418544e83c72689699fcd766) |
| Alice claims 15 USDC | [`01933221a2f026e611e90aa3b14f8b98328ee3d139c0cae4ddd5168b476adcfe`](https://stellar.expert/explorer/testnet/tx/01933221a2f026e611e90aa3b14f8b98328ee3d139c0cae4ddd5168b476adcfe) |

Public keys, the wasm hash, and these transactions are in [`config/testnet.json`](config/testnet.json). The source snapshots hashed on-chain are in [`config/demo-audit.json`](config/demo-audit.json).

## Browser sprint on testnet

Pots 4 and 5 were played in the browser against the same contract, using the Testnet sprint window. Both legs were already resolved on Polymarket (Trump 2024 Yes, Harris 2024 No). Slip A picked Yes/No and won. Slip B picked No/Yes. A second pot was joined and left unreported until `resolve_timeout`, then voided and refunded.

| Step | Transaction |
| --- | --- |
| Slip A Friendbot | [`de4fdf011dc287b82ae81d241c32dbcebed5d6922355e3d4dd66bd7939d4cf48`](https://stellar.expert/explorer/testnet/tx/de4fdf011dc287b82ae81d241c32dbcebed5d6922355e3d4dd66bd7939d4cf48) |
| Slip A USDC trustline | [`af8f823a5d19e0b480f63e2ee13f07351eb933655a3ccd7b04a38d2f2718f07b`](https://stellar.expert/explorer/testnet/tx/af8f823a5d19e0b480f63e2ee13f07351eb933655a3ccd7b04a38d2f2718f07b) |
| Slip A USDC swap | [`65a27e843c5459879c61cbd2f91dbfe7b4900155aae2e276cebd72cad6b007fc`](https://stellar.expert/explorer/testnet/tx/65a27e843c5459879c61cbd2f91dbfe7b4900155aae2e276cebd72cad6b007fc) |
| Slip B Friendbot | [`298e43177409b8827f70734cea4a64d9e1bc99633b685bf0212145d6033fc3ba`](https://stellar.expert/explorer/testnet/tx/298e43177409b8827f70734cea4a64d9e1bc99633b685bf0212145d6033fc3ba) |
| Slip B USDC trustline | [`963bf75dc690f6ab62474ec00f356c9e2ec70f127a4054a87618ffc3beef5dc8`](https://stellar.expert/explorer/testnet/tx/963bf75dc690f6ab62474ec00f356c9e2ec70f127a4054a87618ffc3beef5dc8) |
| Slip B USDC swap | [`c2d2209d54620872079238afcbb4a2f7e82a315b52d3e6fb5aeb73a9d934883f`](https://stellar.expert/explorer/testnet/tx/c2d2209d54620872079238afcbb4a2f7e82a315b52d3e6fb5aeb73a9d934883f) |
| Pot 4 create (timeout path) | [`ac103746a7a297a6adbd46b372331289cd9d9a452c66b1d0515f070b45b89984`](https://stellar.expert/explorer/testnet/tx/ac103746a7a297a6adbd46b372331289cd9d9a452c66b1d0515f070b45b89984) |
| Pot 4 join | [`5f47859dc5dead3f06a4db790550caf0ad69ce699b12a51b862a8f63c8648688`](https://stellar.expert/explorer/testnet/tx/5f47859dc5dead3f06a4db790550caf0ad69ce699b12a51b862a8f63c8648688) |
| Pot 5 create | [`366e3336f65dec7b3e13ea1556773cfabe0cf098bf262da4b254020db6b502ec`](https://stellar.expert/explorer/testnet/tx/366e3336f65dec7b3e13ea1556773cfabe0cf098bf262da4b254020db6b502ec) |
| Pot 5 join A (Yes/No) | [`fbabe39646843bdf4c2d4d6464f7913b7d6ed1bcf61a9fb9093a52bdde27dcc8`](https://stellar.expert/explorer/testnet/tx/fbabe39646843bdf4c2d4d6464f7913b7d6ed1bcf61a9fb9093a52bdde27dcc8) |
| Pot 5 join B (No/Yes) | [`db362933e4525605b2322862455d2245e1e44b7f3f11a7c0618583decb2abf36`](https://stellar.expert/explorer/testnet/tx/db362933e4525605b2322862455d2245e1e44b7f3f11a7c0618583decb2abf36) |
| Pot 5 reveal B | [`267266bf445bc4c8d26a5fee255d544a591c0afb64d011b227c043f4e7dc5e6a`](https://stellar.expert/explorer/testnet/tx/267266bf445bc4c8d26a5fee255d544a591c0afb64d011b227c043f4e7dc5e6a) |
| Pot 5 reveal A | [`c4f74f3650ffc70ca6c69587a169cd18af4024b149a6f7c9a7c76d415bdcc222`](https://stellar.expert/explorer/testnet/tx/c4f74f3650ffc70ca6c69587a169cd18af4024b149a6f7c9a7c76d415bdcc222) |
| Report leg | [`182e8ab1320541b57f1176cd5b8451ca26d5ab61afe6b960de88663e8e603022`](https://stellar.expert/explorer/testnet/tx/182e8ab1320541b57f1176cd5b8451ca26d5ab61afe6b960de88663e8e603022) |
| Report other leg | [`179c7d7eb4d18b27aa6215557aca307e13b80d445b157b524f12a8c62c1c86c7`](https://stellar.expert/explorer/testnet/tx/179c7d7eb4d18b27aa6215557aca307e13b80d445b157b524f12a8c62c1c86c7) |
| Challenge | [`44010d8562052729822c8199278f7083e6989511fd819189fd6ed0ea0cd5d49f`](https://stellar.expert/explorer/testnet/tx/44010d8562052729822c8199278f7083e6989511fd819189fd6ed0ea0cd5d49f) |
| Reconfirm | [`041dcd3ae47353f2304d71f06d4f53c17790c213c2ad2c537dd11c9d57077292`](https://stellar.expert/explorer/testnet/tx/041dcd3ae47353f2304d71f06d4f53c17790c213c2ad2c537dd11c9d57077292) |
| Finalize | [`c2be61165925af14220d4e17db2a95d10bf6e6424d886365dbf014541c8b80bc`](https://stellar.expert/explorer/testnet/tx/c2be61165925af14220d4e17db2a95d10bf6e6424d886365dbf014541c8b80bc) |
| Claim 4 USDC | [`73bb84cae1a8006b81fc0a860b60073885a3e1eddd4b437f05fb229cbea00447`](https://stellar.expert/explorer/testnet/tx/73bb84cae1a8006b81fc0a860b60073885a3e1eddd4b437f05fb229cbea00447) |
| Pot 4 void | [`179941a623a38a136e81b09e14a3ffbe98003de2901d53a0252cf4bd170f3b26`](https://stellar.expert/explorer/testnet/tx/179941a623a38a136e81b09e14a3ffbe98003de2901d53a0252cf4bd170f3b26) |
| Pot 4 refund 2 USDC | [`460a1e2a759fe692b52245dd3188347b0f57d0f5b0c4eac45154d0176ab958c0`](https://stellar.expert/explorer/testnet/tx/460a1e2a759fe692b52245dd3188347b0f57d0f5b0c4eac45154d0176ab958c0) |

## How to run

Requirements: Node 22, npm. No API keys. The contract is already on testnet.

```bash
npm install
npm run demo
```

Open http://localhost:5173. That one command starts the resolver on port 8787 and the web app on port 5173. The app proxies `/api` and `/share` to the resolver.

## The interface

The app is dark and warm: ink, wax orange, marigold, and mint, with Fraunces headlines. The landing page scrolls through the five beats of a sealed combo. On a wide screen the escrow pot stays pinned and fills as the steps change. On a phone, and whenever the visitor prefers reduced motion, those steps stack instead of pinning.

![Landing hero](docs/design/landing.png)

![Pinned walkthrough](docs/design/story.png)

![Practice seal](docs/design/seal.png)

Stamp the seal on that page is a practice animation. It does not send a transaction. A real join plays the same envelope, then a toast links the Soroban transaction on Stellar Expert. A winning claim throws a short burst. The creator page keeps a live ticket next to the market search, and each pot has an X card preview that lists the questions and never the picks.

![Creator challenge](docs/design/create.png)

![Settled pot](docs/design/pot.png)

![Phone](docs/design/phone.png)

![Phone pot](docs/design/pot-phone.png)

Use **Demo slip A** and **Demo slip B** if you do not have a wallet. Each is a testnet key kept in this browser. **Friendbot** funds XLM. **USDC trustline and swap** opens a trustline to Circle's testnet issuer and buys about 8 USDC with XLM on the testnet DEX. You can also connect Varial (formerly Freighter) and the other wallets in Stellar Wallets Kit.

The recorded pot is linked from the home page. To play a new one, search Polymarket, pick two to four Yes/No markets, and use the quick window. If the resolver of that pot is your connected account, **Post Polymarket outcomes** signs the reports in the browser. The server key in `.env` only posts for pots whose resolver is that key.

Copy `.env.example` to `.env` only if you want the resolver process to sign. Do not commit `.env`.

Contract tests:

```bash
cargo test -p sealed-combo-pots
npm test
```

Rebuild and redeploy (writes `config/testnet.json` and `.env`, uses a gitignored `.stellar` identity directory):

```bash
./scripts/deploy-testnet.sh
```

Stellar CLI 30.x must be on `PATH`. `stellar contract build` produces the wasm.

## Architecture

```mermaid
flowchart LR
  player[Player wallet]
  web[Web app]
  resolver[Resolver]
  gamma[Polymarket Gamma]
  data[Polymarket Data API]
  contract[Soroban contract]
  usdc[USDC SAC]

  player --> web
  web -->|seal, reveal, claim| contract
  web -->|search, audit, share card| resolver
  resolver --> gamma
  resolver --> data
  resolver -->|report when both sources agree| contract
  contract --> usdc
```

The contract emits `pot_created`, `joined`, `revealed`, `leg_reported`, `leg_challenged`, `finalized`, `claimed`, and `pot_voided`.

## Trust model

The resolver address stored on the pot is an oracle. The contract cannot read Polymarket. It will accept whatever Yes, No, or Void that address signs, after the deadlines.

What the challenge window actually does: it forces a second signature. If the resolver never answers, the leg becomes void and that leg is ignored (or the whole game refunds if nothing live remains). If the resolver reconfirms a false outcome, the false outcome stands. Players should read the resolver address before they stake. A pot whose creator is also the resolver is labeled in the app.

The service posts a leg only when Gamma outcome prices and Data API v2 agree. The transaction stores SHA-256 of a small canonical subset of those responses (condition id, outcome labels, prices, UMA status, closed flag, resolution status, price, dispute flag, resolution transaction). The audit view recomputes that hash from the live APIs. Gamma documents also contain fields that change after resolution, so the hash does not cover the whole payload. `data/audit/` is a local cache and is not required to check the hash.

If that resolver key is lost or silent through `resolve_timeout`, anyone can void the pot and every deposit can be claimed back.

## How this differs from existing projects

Polymarket is the source of the questions. It is not a sealed combo, and the stake here sits in a Stellar contract rather than in Polymarket's exchange.

[Polaris](https://github.com/PolarisQ-xyz/polaris-contracts) is a Stellar prediction market built like a conditional-token AMM: positions are public, tradable, and fully collateralized, and it settles from price oracles. It is explicitly not a parimutuel, and multi-outcome markets are out of its current scope. This pot is a parimutuel combo: one stake, no secondary market, and a ticket that has to hit every live leg.

[Moros](https://github.com/HoomanBuilds/moros), [Molfi](https://dorahacks.io/build/46439), and [Prism](https://github.com/NotAditya01/Prism) hide a single bet with zero-knowledge commitments. That is a different privacy goal. A combo has to be scored against every leg, so this design reveals the ticket after the join window and charges a forfeit for staying silent. The hash is ordinary SHA-256, which a browser can build without a proving step, and the share card is a public object that is not allowed to contain picks.

## Limitations

- Testnet only. USDC is Circle's testnet asset bought on the testnet DEX, not a mainnet balance. Friendbot XLM pays fees.
- The recorded markets were already resolved. The seal still ran; it does not prove that players were ignorant of the outcome.
- At most 32 entrants. Pots must finish within 60 days. Muxed addresses are rejected.
- Losing the salt, or the browser that stored it, forfeits the stake. Download is not built into the minimal UI; the salt is in `localStorage` under `scp.seal.<pot>.<address>`.
- The platform resolver is one key. A dishonest resolver who answers challenges can settle a lie. Silence is what the contract can punish.
- Pots 1 and 2 on the deployed contract are empty.
- Presentation lives in `apps/web/src/components` and `styles.css`. Hooks and services still own wallet, contract, and Polymarket calls. See the design notes in [AGENTS.md](AGENTS.md).
- Share-card PNGs are rendered by the resolver. They list the questions and say the picks are sealed. They never include picks or salts.

## Deploy on Vercel

The repo root `vercel.json` builds `apps/web` and routes `/api/*` plus `/share/:id` to the Hono app. `middleware.ts` sends crawler requests for `/pot/:id` and `/c/:handle` to the meta HTML so X can read a title and image without running JavaScript. Humans stay on the SPA. Do not put secrets in `VITE_` variables. The browser reads `VITE_NETWORK` (default `testnet`) and, on testnet, the public contract id from `config/testnet.json`.

1. Import this repository in Vercel. The project root is the repository root.
2. Set environment variables on the server: `RESOLVER_SECRET` (the testnet resolver secret, from the operator who ran the demo, never from git), `CONTRACT_ID=CA2UKO4EIMYRZ4YUMGK5QKNBOCF45HQUFVBTIGFQHS5LOS77CJIYJ5AY`, `RPC_URL=https://soroban-testnet.stellar.org`, `HORIZON_URL=https://horizon-testnet.stellar.org`, and `CRON_SECRET` (any long random string).
3. Deploy. Vercel Cron calls `GET /api/cron/resolve` every 10 minutes. That route checks `Authorization: Bearer $CRON_SECRET` when the secret is set, then reports pots whose on-chain resolver is `RESOLVER_SECRET`.
4. Open the deployment URL. Demo slips, Friendbot, and the USDC swap work in the browser against testnet without the server key. Pots that use the platform resolver get their reports from the cron or from `POST /api/pots/:id/resolve`.

This repository was not deployed to Vercel from the build environment.
