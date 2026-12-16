import { formatToken, picksFromMask } from "@scp/core";
import { lazy, Suspense, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import config from "../config";
import type { TxState } from "../hooks/usePot";
import type { ViewEntry, ViewLeg, ViewPot } from "../services/chain";
import { formatUnix, shortAddress } from "../services/format";
import type { AuditLeg } from "../services/polymarket";
import type { Seal } from "../services/seals";
import { CountUp } from "./CountUp";
import { phaseLabel, potFill } from "./phase";
import { PotVessel } from "./PotVessel";
import { SealStage } from "./SealStage";
import { SharePreview } from "./SharePreview";
import { StatusToasts } from "./StatusToasts";

const ConfettiBurst = lazy(() => import("./ConfettiBurst"));

const FLOW = ["Joining", "Revealing", "AwaitingReport", "Challenge", "Ready", "Finalized"] as const;

function useMoment(pending: string, notice: string, error: string, label: string) {
  const [phase, setPhase] = useState<"idle" | "run" | "done">("idle");
  useEffect(() => {
    if (pending === label) setPhase("run");
  }, [label, pending]);
  useEffect(() => {
    if (phase !== "run" || pending) return;
    if (error) {
      setPhase("idle");
      return;
    }
    if (!notice) return;
    setPhase("done");
    const timer = window.setTimeout(() => setPhase("idle"), 2200);
    return () => window.clearTimeout(timer);
  }, [error, notice, pending, phase]);
  return phase;
}

function ticketWins(picks: boolean[], legs: ViewLeg[]): boolean {
  let live = 0;
  for (let index = 0; index < legs.length; index += 1) {
    const outcome = legs[index]?.outcome;
    if (outcome === "Void") continue;
    if (outcome !== "Yes" && outcome !== "No") return false;
    live += 1;
    if (picks[index] !== (outcome === "Yes")) return false;
  }
  return live > 0;
}

function settlementCopy(pot: ViewPot): string | null {
  if (pot.settlement === "Winners") {
    const remainder =
      pot.remainder === 0n
        ? "Nothing is left over for the creator."
        : `The creator receives the ${formatToken(pot.remainder, config.token.decimals)} ${config.token.code} remainder.`;
    return `${pot.winnerCount} winning ${pot.winnerCount === 1 ? "slip" : "slips"} split the pot. Each share is ${formatToken(pot.share, config.token.decimals)} ${config.token.code}. ${remainder}`;
  }
  if (pot.settlement === "RefundRevealed") {
    return "Nobody matched. Revealed slips can take their stake back. Forfeits go to the creator.";
  }
  if (pot.settlement === "RefundAll") {
    return "Every deposit can be claimed back, including slips that never revealed.";
  }
  return null;
}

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
  tx: TxState;
  onRetry: () => void;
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
  const sealMoment = useMoment(props.pending, props.notice, props.error, "Sealing slip");
  const revealMoment = useMoment(props.pending, props.notice, props.error, "Revealing");
  const [burstKey, setBurstKey] = useState("");
  const personalWin = props.revealedPicks ? ticketWins(props.revealedPicks, pot.legs) && pot.settlement === "Winners" : false;
  const total = (Number(pot.stakeLabel) || 0) * pot.entrants;
  const flowIndex = FLOW.indexOf(pot.phase as (typeof FLOW)[number]);
  const settled = settlementCopy(pot);

  useEffect(() => {
    if (props.notice.startsWith("Claimed") && pot.settlement === "Winners") setBurstKey(props.notice);
  }, [pot.settlement, props.notice]);

  const revealPicks = props.seal?.picks ?? props.revealedPicks ?? props.picks;

  return (
    <article className="pot-page">
      <header className="pot-hero">
        <div>
          <p className="kicker">Pot {pot.id}</p>
          <h1 className="display pot-title">{pot.title}</h1>
          <div className="meta-row">
            <span className={`phase-pill phase-${pot.phase.toLowerCase()}`}>{phaseLabel(pot.phase)}</span>
            {pot.handle ? (
              <Link className="chip-stat" to={`/c/${pot.handle}`}>
                @{pot.handle}
              </Link>
            ) : (
              <span className="chip-stat">@anonymous</span>
            )}
            <span className="chip-stat">
              {pot.stakeLabel} {config.token.code} stake
            </span>
            <span className="chip-stat">
              {pot.entrants} {pot.entrants === 1 ? "slip" : "slips"}
            </span>
          </div>
          <p className="dim">
            Creator {shortAddress(pot.creator)} · resolver {shortAddress(pot.resolver)}
            {props.isResolver ? " (this account)" : ""}
          </p>
          {settled ? <p className={personalWin ? "callout callout-warn" : "callout"}>{personalWin ? `Your slip hit every live leg. ${settled}` : settled}</p> : null}
        </div>
        <PotVessel
          size="md"
          fill={potFill(pot.phase, pot.entrants)}
          celebrate={pot.settlement === "Winners"}
          amount={
            <>
              <CountUp value={total} /> {config.token.code}
            </>
          }
          caption={pot.entrants ? "Escrowed from equal stakes." : "Waiting for the first slip."}
          label={`${phaseLabel(pot.phase)}. Pot holds about ${total.toFixed(2)} ${config.token.code}.`}
        />
      </header>

      <ol className="phase-rail" aria-label="Pot timeline">
        {pot.phase === "Voided" || pot.phase === "Expired" ? (
          <li className="is-now">{phaseLabel(pot.phase)}</li>
        ) : (
          FLOW.map((phase, index) => {
            const state = flowIndex === index ? "is-now" : flowIndex > index ? "is-done" : "";
            return (
              <li key={phase} className={state}>
                {phaseLabel(phase)}
              </li>
            );
          })
        )}
      </ol>

      <div className="pot-layout">
        <section className="panel" aria-labelledby="legs-heading">
          <h2 id="legs-heading">Legs</h2>
          <div className="leg-list">
            {pot.legs.map((leg, index) => {
              const question = questions.get(leg.conditionId) ?? leg.conditionId;
              const note = !leg.reported ? "Unreported" : leg.outcome;
              const challenge = leg.challenged ? (leg.acked ? "Challenged and reconfirmed" : "Challenged") : "";
              return (
                <article key={leg.conditionId} className="leg-card">
                  <h3>
                    {index + 1}. {question}
                  </h3>
                  <p className="dim">
                    {note}
                    {challenge ? ` · ${challenge}` : ""}
                  </p>
                  {props.canChallenge && leg.reported && !leg.challenged ? (
                    <button type="button" className="btn btn-ghost" data-testid="challenge" onClick={() => props.onChallenge(index)} disabled={Boolean(props.pending)}>
                      Challenge this leg
                    </button>
                  ) : null}
                </article>
              );
            })}
          </div>
        </section>
        <section className="panel">
          <h2>Deadlines</h2>
          <p>Join {formatUnix(pot.joinDeadline)}</p>
          <p>Reveal {formatUnix(pot.revealDeadline)}</p>
          <p>Timeout {formatUnix(pot.resolveTimeout)}</p>
          <p className="fine">An unrevealed slip forfeits its stake into the pot. That is what keeps the seal from being a free option.</p>
        </section>
      </div>

      <section className="panel" aria-labelledby="slips-heading">
        <h2 id="slips-heading">Slips</h2>
        {props.entries.length === 0 ? <p className="empty">No one has sealed a slip yet.</p> : null}
        <div className="slip-list">
          {props.entries.map((entry) => (
            <div key={entry.player} className="slip">
              <strong>{shortAddress(entry.player)}</strong>
              <span>
                {entry.revealed
                  ? picksFromMask(entry.picks ?? 0, pot.legs.length)
                      .map((yes) => (yes ? "Yes" : "No"))
                      .join(" / ")
                  : `Sealed ${entry.commitment.slice(0, 10)}…`}
                {entry.claimed ? " · claimed" : ""}
              </span>
            </div>
          ))}
        </div>
      </section>

      {props.tx.phase !== "idle" ? (
        <p className={`tx-banner is-${props.tx.phase}`} role="status">
          <strong>{props.tx.phase === "pending" ? "Pending" : props.tx.phase === "confirmed" ? "Confirmed" : "Failed"}</strong> {props.tx.label}
          {props.tx.detail ? ` · ${props.tx.detail}` : ""}
          {props.tx.phase === "failed" ? (
            <button type="button" className="btn btn-ghost" onClick={props.onRetry}>
              Retry
            </button>
          ) : null}
        </p>
      ) : null}

      {props.canJoin ? (
        <section className="panel" aria-labelledby="join-heading">
          <h2 id="join-heading">Seal a slip</h2>
          <p className="dim">Pick Yes or No on every leg. The deposit and the hash go on-chain. The picks stay in this browser.</p>
          <div className="leg-picker">
            {pot.legs.map((leg, index) => {
              const yes = props.picks[index] === true;
              const no = props.picks[index] === false;
              return (
                <fieldset key={leg.conditionId} className="leg-card">
                  <legend>{questions.get(leg.conditionId) ?? `Leg ${index + 1}`}</legend>
                  <div className="yn">
                    <button type="button" className={yes ? "is-yes" : ""} aria-pressed={yes} disabled={yes} onClick={() => props.onPick(index, true)}>
                      Yes
                    </button>
                    <button type="button" className={no ? "is-no" : ""} aria-pressed={no} disabled={no} onClick={() => props.onPick(index, false)}>
                      No
                    </button>
                  </div>
                </fieldset>
              );
            })}
          </div>
          <div className="action-row">
            <button type="button" className="btn btn-wax" data-testid="join" onClick={props.onJoin} disabled={Boolean(props.pending)}>
              Deposit {pot.stakeLabel} {config.token.code} and seal
            </button>
          </div>
        </section>
      ) : null}

      {props.canReveal ? (
        <section className="panel" aria-labelledby="reveal-heading">
          <h2 id="reveal-heading">Open the envelope</h2>
          {props.seal ? (
            <p>This browser still has the salt for {props.seal.picks.map((yes) => (yes ? "Yes" : "No")).join(" / ")}. The public card does not.</p>
          ) : (
            <p>Paste the salt hex if this browser does not have the seal.</p>
          )}
          <label className="field">
            Salt hex
            <input className="mono-input" value={props.saltHex} spellCheck={false} autoComplete="off" onChange={(event) => props.onSalt(event.target.value)} />
          </label>
          <button type="button" className="btn btn-mint" data-testid="reveal" onClick={props.onReveal} disabled={Boolean(props.pending)}>
            Reveal
          </button>
        </section>
      ) : null}

      {props.revealedPicks ? (
        <p className="callout">Your revealed picks: {props.revealedPicks.map((yes) => (yes ? "Yes" : "No")).join(" / ")}</p>
      ) : null}

      {props.canSettle || props.canFinalize || props.canVoid || props.canClaim ? (
        <section className="panel" aria-label="Settlement actions">
          <h2>Your move</h2>
          <div className="action-row">
            {props.canSettle ? (
              <button type="button" className="btn btn-gold" data-testid="post-outcomes" onClick={props.onSettle} disabled={Boolean(props.pending)}>
                Post Polymarket outcomes
              </button>
            ) : null}
            {props.canFinalize ? (
              <button type="button" className="btn btn-wax" data-testid="finalize" onClick={props.onFinalize} disabled={Boolean(props.pending)}>
                Finalize
              </button>
            ) : null}
            {props.canVoid ? (
              <button type="button" className="btn btn-ghost" data-testid="void" onClick={props.onVoid} disabled={Boolean(props.pending)}>
                Void and refund
              </button>
            ) : null}
            {props.canClaim ? (
              <button type="button" className="btn btn-mint" data-testid="claim" onClick={props.onClaim} disabled={Boolean(props.pending)}>
                Claim
              </button>
            ) : null}
          </div>
        </section>
      ) : null}

      <SharePreview
        potId={pot.id}
        title={pot.title}
        handle={pot.handle}
        stakeLabel={pot.stakeLabel}
        asset={config.token.code}
        entrants={pot.entrants}
        phase={pot.phase}
        legs={pot.legs.map((leg) => ({ conditionId: leg.conditionId, question: questions.get(leg.conditionId) }))}
      />

      <section className="panel audit" aria-labelledby="audit-heading">
        <h2 id="audit-heading">Resolution audit</h2>
        {props.audit ? (
          props.audit.map((leg) => (
            <details key={leg.conditionId} open={leg.index === 0}>
              <summary>{leg.question ?? leg.conditionId}</summary>
              <p>
                On-chain {leg.onChainOutcome}. Live {leg.live.decision}. {leg.live.reason} Hash{" "}
                {leg.hashMatches ? "matches the two sources." : leg.onChainAuditHash ? "does not match the live sources." : "is not posted yet."}
              </p>
            </details>
          ))
        ) : (
          <p>Audit loads from the resolver. Start it with the demo command if this stays empty.</p>
        )}
      </section>

      {sealMoment !== "idle" ? (
        <div className="ceremony-dock" role="status">
          <SealStage mode={sealMoment === "run" ? "sealing" : "sealed"} picks={props.picks} />
          <p>{sealMoment === "run" ? "Folding the slip. Soroban is keeping the hash." : "Sealed. Only the hash is on-chain."}</p>
        </div>
      ) : null}
      {revealMoment !== "idle" ? (
        <div className="ceremony-dock" role="status">
          <SealStage mode={revealMoment === "done" ? "open" : "sealed"} picks={revealPicks} />
          <p>{revealMoment === "done" ? "The ticket is public now." : "Breaking the wax."}</p>
        </div>
      ) : null}
      {burstKey ? (
        <Suspense fallback={null}>
          <ConfettiBurst key={burstKey} />
        </Suspense>
      ) : null}
      <StatusToasts pending={props.pending} notice={props.notice} error={props.error} />
    </article>
  );
}
