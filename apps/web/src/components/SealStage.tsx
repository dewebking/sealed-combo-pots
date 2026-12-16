import { motion } from "framer-motion";
import { usePrefersReducedMotion } from "./useMediaQuery";

export function SealStage({
  mode,
  picks = [],
}: {
  mode: "idle" | "sealing" | "sealed" | "open";
  picks?: boolean[];
}) {
  const reduced = usePrefersReducedMotion();
  const closed = mode === "sealing" || mode === "sealed";
  const showWax = mode === "sealed" || (reduced && mode === "sealing");
  const revealed = mode === "open";
  const duration = reduced ? 0 : 0.55;
  const chips = picks.length ? picks : [true, false];

  return (
    <div className={`seal-stage is-${mode}`} aria-hidden="true">
      <div className="envelope">
        <motion.div
          className="flap"
          initial={false}
          animate={{ rotateX: revealed || !closed ? -62 : 0 }}
          transition={{ duration, ease: [0.22, 1, 0.36, 1] }}
        />
        <div className="pocket">
          <motion.div
            className="slip-paper"
            initial={false}
            animate={{ y: revealed ? -18 : closed ? 10 : 0, opacity: closed && !revealed ? 0 : 1 }}
            transition={{ duration, ease: [0.22, 1, 0.36, 1] }}
          >
            {chips.map((yes, index) => (
              <span key={index} className={yes ? "chip yes" : "chip no"}>
                {yes ? "Yes" : "No"}
              </span>
            ))}
          </motion.div>
        </div>
        <motion.div
          className="wax"
          initial={false}
          animate={{ scale: showWax ? 1 : 0.2, opacity: showWax ? 1 : 0, rotate: showWax ? -14 : -36 }}
          transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 460, damping: 16 }}
        >
          <span>S</span>
        </motion.div>
      </div>
    </div>
  );
}
