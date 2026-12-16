import type { ReactNode } from "react";
import { motion, type MotionValue } from "framer-motion";
import { usePrefersReducedMotion } from "./useMediaQuery";

export function PotVessel({
  fill = 40,
  fillMotion,
  amount,
  caption,
  size = "lg",
  celebrate = false,
  label = "Escrow pot",
}: {
  fill?: number;
  fillMotion?: MotionValue<string>;
  amount?: ReactNode;
  caption?: string;
  size?: "sm" | "md" | "lg";
  celebrate?: boolean;
  label?: string;
}) {
  const reduced = usePrefersReducedMotion();
  const clamped = `${Math.max(8, Math.min(100, fill))}%`;
  return (
    <figure className={`vessel vessel-${size} ${celebrate ? "is-celebrate" : ""}`}>
      <div className="vessel-glass" role="img" aria-label={label}>
        <div className="vessel-rim" />
        {fillMotion && !reduced ? (
          <motion.div className="vessel-liquid" style={{ height: fillMotion }} />
        ) : (
          <motion.div
            className="vessel-liquid"
            initial={false}
            animate={{ height: clamped }}
            transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 70, damping: 18 }}
          />
        )}
        <span className="vessel-shine" />
        <span className="vessel-seal" aria-hidden="true">
          S
        </span>
      </div>
      {amount || caption ? (
        <figcaption className="vessel-readout">
          {amount ? <strong>{amount}</strong> : null}
          {caption ? <span>{caption}</span> : null}
        </figcaption>
      ) : null}
    </figure>
  );
}
