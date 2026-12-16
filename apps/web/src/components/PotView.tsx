import config from "../config";
import type { ViewEntry, ViewPot } from "../services/chain";
import { formatUnix, shortAddress } from "../services/format";
import { picksFromMask } from "@scp/core";
import type { AuditLeg } from "../services/polymarket";
import type { Seal } from "../services/seals";

export function PotView(props: {
  pot: ViewPot;
  entries: ViewEntry[];
  audit: AuditLeg[] | null;
  picks: boolean[];
  saltHex: string;
  seal: Seal | null;
  revealedPicks: boolean[] | null;
  pending: string;
  notice: string;
  error: string;
  canJoin: boolean;
  canReveal: boolean;
  canSettle: boolean;
  canChallenge: boolean;
  canFinalize: boolean;
  canVoid: boolean;
  canClaim: boolean;
  isResolver: boolean;
  onPick: (index: number, yes: boolean) => void;
  onSalt: (value: string) => void;
  onJoin: () => void;
  onReveal: () => void;
  onSettle: () => void;
  onChallenge: (index: number) => void;
  onFinalize: () => void;
  onVoid: () => void;
  onClaim: () => void;
}) {
  const { pot } = props;
  const questions = new Map((props.audit ?? []).map((leg) => [leg.conditionId, leg.question]));
  return (
    <article>
      <h1>
        {pot.id}. {pot.title}
      </h1>
      <p>
        {pot.phase} · @{pot.handle || "anonymous"} · stake {pot.stakeLabel} {config.token.code} · {pot.entrants} slips
      </p>
      <p>
        Creator {shortAddress(pot.creator)} · resolver {shortAddress(pot.resolver)}
        {props.isResolver ? " (this account)" : ""}
      </p>
      <p>
        Join {formatUnix(pot.joinDeadline)} · reveal {formatUnix(pot.revealDeadline)} · timeout {formatUnix(pot.resolveTimeout)}
      </p>
      {pot.settlement !== "None" ? (
        <p>
          Settlement {pot.settlement}. Winners {pot.winnerCount}. Share {pot.share.toString()} stroops. Remainder{" "}
          {pot.remainder.toString()} stroops.
        </p>
      ) : null}
      <h2>Legs</h2>
      <ol>
        {pot.legs.map((leg, index) => (
          <li key={leg.conditionId}>
            {questions.get(leg.conditionId) ?? leg.conditionId}
            {" · "}
            {leg.reported ? leg.outcome : "unreported"}
            {leg.challenged ? (leg.acked ? " · challenged and reconfirmed" : " · challenged") : ""}
            {props.canChallenge && leg.reported && !leg.challenged ? (
              <button type="button" onClick={() => props.onChallenge(index)} disabled={Boolean(props.pending)}>
                Challenge
              </button>
            ) : null}
          </li>
        ))}
      </ol>
      <h2>Slips</h2>
      <ul>
        {props.entries.map((entry) => (
          <li key={entry.player}>
            {shortAddress(entry.player)} · {entry.revealed ? `revealed ${picksFromMask(entry.picks ?? 0, pot.legs.length).map((yes) => (yes ? "Yes" : "No")).join("/")}` : `sealed ${entry.commitment.slice(0, 10)}…`}
            {entry.claimed ? " · claimed" : ""}
          </li>
        ))}
      </ul>
      {props.canJoin ? (
        <section>
          <h2>Seal a slip</h2>
          {pot.legs.map((leg, index) => (
            <p key={leg.conditionId}>
              {questions.get(leg.conditionId) ?? `Leg ${index + 1}`}{" "}
              <button type="button" onClick={() => props.onPick(index, true)} disabled={props.picks[index] === true}>
                Yes
              </button>
              <button type="button" onClick={() => props.onPick(index, false)} disabled={props.picks[index] === false}>
                No
              </button>
            </p>
          ))}
          <button type="button" onClick={props.onJoin} disabled={Boolean(props.pending)}>
            Deposit {pot.stakeLabel} {config.token.code} and seal
          </button>
        </section>
      ) : null}
      {props.canReveal ? (
        <section>
          <h2>Reveal</h2>
          {props.seal ? <p>This browser still has the salt for {props.seal.picks.map((yes) => (yes ? "Yes" : "No")).join("/")}. The public card does not.</p> : <p>Paste the salt hex if this browser does not have the seal.</p>}
          <label>
            Salt hex
            <input value={props.saltHex} onChange={(event) => props.onSalt(event.target.value)} />
          </label>
          <button type="button" onClick={props.onReveal} disabled={Boolean(props.pending)}>
            Reveal
          </button>
        </section>
      ) : null}
      {props.revealedPicks ? <p>Your revealed picks: {props.revealedPicks.map((yes) => (yes ? "Yes" : "No")).join("/")}</p> : null}
      <p>
        {props.canSettle ? (
          <button type="button" onClick={props.onSettle} disabled={Boolean(props.pending)}>
            Post Polymarket outcomes
          </button>
        ) : null}
        {props.canFinalize ? (
          <button type="button" onClick={props.onFinalize} disabled={Boolean(props.pending)}>
            Finalize
          </button>
        ) : null}
        {props.canVoid ? (
          <button type="button" onClick={props.onVoid} disabled={Boolean(props.pending)}>
            Void and refund
          </button>
        ) : null}
        {props.canClaim ? (
          <button type="button" onClick={props.onClaim} disabled={Boolean(props.pending)}>
            Claim
          </button>
        ) : null}
      </p>
      <p>
        <a href={`/share/${pot.id}`}>Share page</a>
        {" · "}
        <a href={`/api/og/${pot.id}.png`}>Share card PNG</a>
      </p>
      <h2>Resolution audit</h2>
      {props.audit ? (
        <ul>
          {props.audit.map((leg) => (
            <li key={leg.conditionId}>
              {leg.question ?? leg.conditionId}: on-chain {leg.onChainOutcome}, live {leg.live.decision}. {leg.live.reason} Hash{" "}
              {leg.hashMatches ? "matches" : leg.onChainAuditHash ? "does not match the live sources" : "not posted"}.
            </li>
          ))}
        </ul>
      ) : (
        <p>Audit loads from the resolver. Start it with the demo command if this stays empty.</p>
      )}
      {props.pending ? <p>{props.pending}</p> : null}
      {props.notice ? <p>{props.notice}</p> : null}
      {props.error ? <p role="alert">{props.error}</p> : null}
    </article>
  );
}
