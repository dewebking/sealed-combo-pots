import config from "../config";
import { formatUnix } from "../services/format";
import type { MarketCard } from "../services/polymarket";
import type { Schedule } from "../services/schedule";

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
  return (
    <section>
      <h2>Pot terms</h2>
      <ol>
        {props.picked.map((market) => (
          <li key={market.conditionId}>{market.question}</li>
        ))}
      </ol>
      <label>
        Title
        <input value={props.title} maxLength={80} onChange={(event) => props.onTitle(event.target.value)} />
      </label>
      <label>
        Handle
        <input value={props.handle} maxLength={32} onChange={(event) => props.onHandle(event.target.value.replace(/^@/, ""))} />
      </label>
      <label>
        Stake ({config.token.code})
        <input value={props.stake} inputMode="decimal" onChange={(event) => props.onStake(event.target.value)} />
      </label>
      <p>
        <button type="button" onClick={() => props.onPreset("quick")} disabled={props.preset === "quick"}>
          Quick demo window
        </button>
        <button type="button" onClick={() => props.onPreset("day")} disabled={props.preset === "day"}>
          Longer window
        </button>
      </p>
      <p>
        Join until {formatUnix(props.schedule.join)}. Reveal until {formatUnix(props.schedule.reveal)}. Challenge window{" "}
        {props.schedule.challenge}s. Resolve timeout {formatUnix(props.schedule.timeout)}.
      </p>
      <fieldset>
        <label>
          <input
            type="radio"
            name="resolver"
            checked={props.resolverMode === "platform"}
            disabled={!props.platformResolver}
            onChange={() => props.onResolverMode("platform")}
          />
          Platform resolver
        </label>
        <label>
          <input type="radio" name="resolver" checked={props.resolverMode === "self"} onChange={() => props.onResolverMode("self")} />
          This account resolves
        </label>
      </fieldset>
      {props.resolvedSelected ? <p>A selected market has already ended. Use that only for a labeled demo.</p> : null}
      {props.selfResolving ? <p>The creator and the resolver are the same account. Players should read that before staking.</p> : null}
      {props.schedule.problem ? <p role="alert">{props.schedule.problem}</p> : null}
      {props.error ? <p role="alert">{props.error}</p> : null}
      <button type="button" onClick={props.onSubmit} disabled={props.busy}>
        {props.busy ? "Creating…" : "Create pot"}
      </button>
    </section>
  );
}
