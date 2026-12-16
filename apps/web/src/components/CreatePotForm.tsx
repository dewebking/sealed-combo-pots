import { AnimatePresence, motion } from "framer-motion";
import config from "../config";
import { formatUnix, shortAddress } from "../services/format";
import type { MarketCard } from "../services/polymarket";
import type { Schedule } from "../services/schedule";
import { usePrefersReducedMotion } from "./useMediaQuery";

export function CreatePotForm(props: {
  picked: MarketCard[];
  title: string;
  handle: string;
  stake: string;
  preset: "quick" | "day";
  resolverMode: "platform" | "self";
  platformResolver: string;
  schedule: Schedule;
  selfResolving: boolean;
  resolvedSelected: boolean;
  error: string;
  busy: boolean;
  onTitle: (value: string) => void;
  onHandle: (value: string) => void;
  onStake: (value: string) => void;
  onPreset: (value: "quick" | "day") => void;
  onResolverMode: (value: "platform" | "self") => void;
  onSubmit: () => void;
}) {
  const reduced = usePrefersReducedMotion();
  return (
    <section className="panel" aria-labelledby="terms-heading">
      <article className="draft-ticket" aria-label="Challenge preview">
        <p className="kicker">The card your people will see</p>
        <h2>{props.title || "Untitled combo"}</h2>
        <p>@{props.handle || "anonymous"}</p>
        <p>
          <strong>
            {props.stake || "0"} {config.token.code}
          </strong>{" "}
          each · {props.picked.length} of 4 legs
        </p>
        <ol>
          <AnimatePresence initial={false}>
            {props.picked.length === 0 ? <li key="empty">Add two to four Yes/No markets.</li> : null}
            {props.picked.map((market) => (
              <motion.li
                key={market.conditionId}
                initial={reduced ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? undefined : { opacity: 0, y: -6 }}
              >
                {market.question}
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>
      </article>
      <h2 id="terms-heading">Pot terms</h2>
      <div className="terms">
        <label className="field">
          Title
          <input value={props.title} maxLength={80} onChange={(event) => props.onTitle(event.target.value)} />
        </label>
        <label className="field">
          Handle
          <span className="affix">
            <span aria-hidden="true">@</span>
            <input value={props.handle} maxLength={32} onChange={(event) => props.onHandle(event.target.value.replace(/^@/, ""))} />
          </span>
        </label>
        <label className="field">
          Stake ({config.token.code})
          <input value={props.stake} inputMode="decimal" onChange={(event) => props.onStake(event.target.value)} />
        </label>
        <div className="segmented" role="group" aria-label="Window length">
          <button type="button" className="btn btn-ghost" onClick={() => props.onPreset("quick")} aria-pressed={props.preset === "quick"}>
            Testnet sprint
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => props.onPreset("day")} aria-pressed={props.preset === "day"}>
            Standard window
          </button>
        </div>
        <p className="dim">
          Join until {formatUnix(props.schedule.join)}. Reveal until {formatUnix(props.schedule.reveal)}. Challenge window{" "}
          {props.schedule.challenge}s. Resolve timeout {formatUnix(props.schedule.timeout)}.
        </p>
        <fieldset className="search-form">
          <legend className="kicker">Who reports the legs</legend>
          <label className="choice">
            <input
              type="radio"
              name="resolver"
              checked={props.resolverMode === "platform"}
              disabled={!props.platformResolver}
              onChange={() => props.onResolverMode("platform")}
            />
            <span>
              Platform resolver
              {props.platformResolver ? <small className="fine"> {shortAddress(props.platformResolver)}</small> : null}
            </span>
          </label>
          <label className="choice">
            <input type="radio" name="resolver" checked={props.resolverMode === "self"} onChange={() => props.onResolverMode("self")} />
            <span>This account resolves</span>
          </label>
        </fieldset>
        {props.resolvedSelected ? (
          <p className="callout callout-warn">A selected market has already ended. Use that only for a labeled demo.</p>
        ) : null}
        {props.selfResolving ? (
          <p className="callout callout-warn">The creator and the resolver are the same account. Players should read that before staking.</p>
        ) : null}
        {props.schedule.problem ? <p className="callout callout-bad">{props.schedule.problem}</p> : null}
        {props.error ? <p className="callout callout-bad">{props.error}</p> : null}
        <button type="button" className="btn btn-wax" data-testid="create-pot" onClick={props.onSubmit} disabled={props.busy}>
          {props.busy ? "Creating…" : "Create pot"}
        </button>
      </div>
    </section>
  );
}
