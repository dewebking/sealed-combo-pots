import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { Link } from "react-router-dom";
import { DEMO_HANDLE } from "@scp/core";
import config from "../config";
import { PotVessel } from "./PotVessel";
import { usePrefersReducedMotion } from "./useMediaQuery";

export function Hero() {
  const reduced = usePrefersReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const yCopy = useTransform(scrollYProgress, [0, 1], [0, reduced ? 0 : 56]);
  const yPot = useTransform(scrollYProgress, [0, 1], [0, reduced ? 0 : 120]);
  const yFloat = useTransform(scrollYProgress, [0, 1], [0, reduced ? 0 : 80]);
  const fade = useTransform(scrollYProgress, [0, 0.85], [1, reduced ? 1 : 0.35]);

  return (
    <section className="hero" ref={ref}>
      <div className="wrap hero-grid">
        <motion.div className="hero-copy" style={{ y: yCopy, opacity: fade }}>
          <p className="kicker">Stellar Hacks · Full Orbit</p>
          <h1 className="display">
            Call the combo.
            <br />
            <em>Seal</em> the slip.
          </h1>
          <p className="lede">
            Friends, or @{DEMO_HANDLE}&apos;s people, stake the same testnet {config.token.code} on two to four Polymarket
            questions. The contract keeps a hash until the reveal window. Winners split the pot on Soroban.
          </p>
          <div className="hero-actions">
            <Link className="btn btn-wax" to="/create">
              Start a challenge
            </Link>
            {config.demoPotId ? (
              <Link className="btn btn-ghost" to={`/pot/${config.demoPotId}`}>
                Recorded demo pot
              </Link>
            ) : null}
            <a className="btn btn-ghost" href="#how-it-works">
              How the seal works
            </a>
          </div>
          <ul className="fact-row">
            <li>
              <strong>2–4</strong>
              <span>Yes/No legs</span>
            </li>
            <li>
              <strong>SHA-256</strong>
              <span>picks stay sealed</span>
            </li>
            <li>
              <strong>USDC</strong>
              <span>escrowed on testnet</span>
            </li>
          </ul>
        </motion.div>
        <motion.div className="hero-stage" style={{ y: yPot }}>
          <motion.div className="hero-floats" style={{ y: yFloat }} aria-hidden="true">
            <span className="float-ticket">YES</span>
            <span className="float-ticket alt">NO</span>
            <span className="float-seal">sealed</span>
          </motion.div>
          <PotVessel
            size="lg"
            fill={64}
            amount="the pot"
            caption="Stakes sit here until reveal, challenge, and claim."
            label="A glass pot, about two thirds full, standing in for the escrow."
          />
        </motion.div>
      </div>
    </section>
  );
}
