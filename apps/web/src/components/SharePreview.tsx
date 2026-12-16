import { useState } from "react";
import { motion } from "framer-motion";
import { phaseLabel } from "./phase";
import { usePrefersReducedMotion } from "./useMediaQuery";

export function SharePreview({
  potId,
  title,
  handle,
  stakeLabel,
  asset,
  entrants,
  phase,
  legs,
}: {
  potId: number;
  title: string;
  handle: string;
  stakeLabel: string;
  asset: string;
  entrants: number;
  phase: string;
  legs: { question?: string | null; conditionId: string }[];
}) {
  const reduced = usePrefersReducedMotion();
  const [copied, setCopied] = useState(false);
  const [png, setPng] = useState(true);
  const cleanHandle = handle.replace(/^@/, "") || "anonymous";
  const sharePath = `/share/${potId}`;
  const text = `@${cleanHandle} sealed a combo: ${title}. Picks stay sealed.`;
  const intent = `https://x.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(
    typeof window === "undefined" ? sharePath : `${window.location.origin}${sharePath}`,
  )}`;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${sharePath}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="share-block" aria-labelledby="share-heading">
      <div className="share-copy">
        <p className="kicker">Share card</p>
        <h2 id="share-heading">A public card with the picks still inside.</h2>
        <p>
          This is the preview for X. It names the questions and says the slips are sealed. It never includes picks or salts.
        </p>
        <div className="hero-actions">
          <a className="btn btn-gold" href={intent} target="_blank" rel="noreferrer">
            Share on X
          </a>
          <button type="button" className="btn btn-ghost" onClick={() => void copyLink()}>
            {copied ? "Link copied" : "Copy share link"}
          </button>
          <a className="btn btn-ghost" href={sharePath}>
            Open share page
          </a>
        </div>
      </div>
      <motion.article
        className="x-card"
        initial={false}
        whileHover={reduced ? undefined : { y: -6, rotate: -0.6 }}
        transition={{ type: "spring", stiffness: 260, damping: 20 }}
      >
        <header className="x-head">
          <span className="x-avatar" aria-hidden="true">
            S
          </span>
          <div>
            <strong>{title}</strong>
            <span>@{cleanHandle}</span>
          </div>
          <span className="x-pill">{phaseLabel(phase)}</span>
        </header>
        <p className="x-text">
          {entrants} sealed {entrants === 1 ? "slip" : "slips"} · {stakeLabel} {asset} each. The combo is public. The picks are not.
        </p>
        <ul className="x-legs">
          {legs.map((leg, index) => (
            <motion.li
              key={leg.conditionId}
              initial={reduced ? false : { opacity: 0, x: 12 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: reduced ? 0 : index * 0.08, duration: reduced ? 0 : 0.4 }}
            >
              <span className="lock" aria-hidden="true">
                ⌁
              </span>
              <span>{leg.question || `Leg ${index + 1}`}</span>
            </motion.li>
          ))}
        </ul>
        <p className="x-stamp">Picks sealed</p>
        {png ? (
          <img
            className="x-png"
            alt="Rendered share card. The image lists the questions and says the picks are sealed."
            src={`/api/og/${potId}.png`}
            loading="lazy"
            decoding="async"
            onError={() => setPng(false)}
          />
        ) : (
          <p className="fine">The live PNG appears when the resolver is running. This preview does not wait on it.</p>
        )}
      </motion.article>
    </section>
  );
}
