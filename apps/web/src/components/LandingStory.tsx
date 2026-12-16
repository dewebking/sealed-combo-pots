import { useEffect, useRef, useState } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { PotVessel } from "./PotVessel";
import { SealStage } from "./SealStage";
import { useMediaQuery, usePrefersReducedMotion } from "./useMediaQuery";

interface Step {
  id: string;
  kicker: string;
  title: string;
  body: string;
  caption: string;
  desk?: "seal" | "reveal";
}

const STEPS: Step[] = [
  {
    id: "pick",
    kicker: "01",
    title: "Pick the combo",
    body: "A creator chooses two to four Yes/No Polymarket markets and one stake. Everyone who joins puts in the same amount.",
    caption: "The escrow is still shallow.",
  },
  {
    id: "seal",
    kicker: "02",
    title: "Seal the slip",
    body: "Joining deposits the stake and a SHA-256 of the picks, a 32-byte salt, the player, and the pot id. The contract stores the hash. The public share card never receives the picks.",
    caption: "Stakes drop in. Picks stay inside the envelope.",
    desk: "seal",
  },
  {
    id: "window",
    kicker: "03",
    title: "Leave the window open",
    body: "Other people can still join. A later player cannot copy a winner, because the ticket is only a hash until joins close.",
    caption: "The pot fills while every slip is still sealed.",
  },
  {
    id: "reveal",
    kicker: "04",
    title: "Reveal, or forfeit",
    body: "After the join deadline the envelope opens. Stay silent and the stake is forfeited into the pot. Without that penalty someone could reveal only after they already knew they had won.",
    caption: "Open slips stay in. Silent ones forfeit.",
    desk: "reveal",
  },
  {
    id: "split",
    kicker: "05",
    title: "Challenge, then split",
    body: "The resolver posts Yes, No, or Void only when Polymarket Gamma and the Data API agree. Anyone can challenge a leg once. Silence after a challenge voids that leg. Winners who hit every live leg split the pot. If the oracle misses the timeout, every deposit can be claimed back.",
    caption: "The full pot is ready to split or refund.",
  },
];

function PracticeDesk({ kind }: { kind: "seal" | "reveal" }) {
  const reduced = usePrefersReducedMotion();
  const [mode, setMode] = useState<"idle" | "sealing" | "sealed" | "open">(kind === "reveal" ? "sealed" : "idle");

  useEffect(() => {
    if (mode !== "sealing") return;
    const timer = window.setTimeout(() => setMode("sealed"), reduced ? 0 : 980);
    return () => window.clearTimeout(timer);
  }, [mode, reduced]);

  function play() {
    if (kind === "reveal") {
      setMode((current) => (current === "open" ? "sealed" : "open"));
      return;
    }
    if (reduced) {
      setMode("sealed");
      return;
    }
    setMode("idle");
    window.setTimeout(() => setMode("sealing"), 40);
  }

  const stage = kind === "reveal" ? (mode === "open" ? "open" : "sealed") : mode;
  const label =
    kind === "reveal" ? (mode === "open" ? "Close it again" : "Open the envelope") : mode === "sealed" ? "Stamp it again" : "Stamp the seal";

  return (
    <div className="practice">
      <SealStage mode={stage} picks={[true, false, true]} />
      <button type="button" className="btn btn-wax" onClick={play}>
        {label}
      </button>
      <p className="fine">Practice only. This stamp does not touch the contract.</p>
    </div>
  );
}

function StepCard({ step, index, onEnter }: { step: Step; index: number; onEnter?: (index: number) => void }) {
  const reduced = usePrefersReducedMotion();
  return (
    <motion.article
      className="step-card"
      initial={reduced ? false : { opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: false, amount: 0.35 }}
      onViewportEnter={() => onEnter?.(index)}
      transition={reduced ? { duration: 0 } : { duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
    >
      <p className="kicker">{step.kicker}</p>
      <h2 id={`step-${step.id}`}>{step.title}</h2>
      <p>{step.body}</p>
      {step.desk ? <PracticeDesk kind={step.desk} /> : null}
    </motion.article>
  );
}

function Pinned() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const fillMotion = useTransform(scrollYProgress, [0, 1], ["14%", "100%"]);
  const [active, setActive] = useState(0);
  const step = STEPS[active] ?? STEPS[0];

  return (
    <div className="story-layout wrap" ref={ref} id="how-it-works">
      <div className="story-steps">
        {STEPS.map((item, index) => (
          <section key={item.id} className="step-block" aria-labelledby={`step-${item.id}`}>
            <StepCard step={item} index={index} onEnter={setActive} />
          </section>
        ))}
      </div>
      <aside className="story-pot">
        <div className="story-pot-pin">
          <PotVessel
            size="md"
            fillMotion={fillMotion}
            amount={`${active + 1} / ${STEPS.length}`}
            caption={step.caption}
            label={`Escrow filling through step ${active + 1}: ${step.title}`}
            celebrate={active === STEPS.length - 1}
          />
          <ol className="story-pips" aria-hidden="true">
            {STEPS.map((item, index) => (
              <li key={item.id} className={index === active ? "is-on" : ""} />
            ))}
          </ol>
        </div>
      </aside>
    </div>
  );
}

function Stacked() {
  const [active, setActive] = useState(0);
  const step = STEPS[active] ?? STEPS[0];
  const fill = 16 + (active / (STEPS.length - 1)) * 84;
  return (
    <div className="story-stack wrap" id="how-it-works">
      <PotVessel
        size="md"
        fill={fill}
        amount={`${active + 1} / ${STEPS.length}`}
        caption={step.caption}
        label={`Escrow at step ${active + 1}: ${step.title}`}
        celebrate={active === STEPS.length - 1}
      />
      {STEPS.map((item, index) => (
        <section key={item.id} aria-labelledby={`step-${item.id}`}>
          <StepCard step={item} index={index} onEnter={setActive} />
        </section>
      ))}
    </div>
  );
}

export default function LandingStory() {
  const reduced = usePrefersReducedMotion();
  const narrow = useMediaQuery("(max-width: 860px)");
  if (reduced || narrow) return <Stacked />;
  return <Pinned />;
}
