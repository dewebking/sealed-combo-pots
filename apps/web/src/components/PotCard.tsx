import { Link } from "react-router-dom";
import config from "../config";
import type { ViewPot } from "../services/chain";
import { shortAddress } from "../services/format";
import { phaseLabel } from "./phase";

export function PotCard({ pot }: { pot: ViewPot }) {
  const tone = pot.phase.toLowerCase();
  return (
    <Link className="pot-card" to={`/pot/${pot.id}`}>
      <span className={`phase-pill phase-${tone}`}>{phaseLabel(pot.phase)}</span>
      <h2>
        {pot.id}. {pot.title}
      </h2>
      <p>
        @{pot.handle || "anonymous"} · {pot.stakeLabel} {config.token.code} · {pot.entrants} {pot.entrants === 1 ? "slip" : "slips"} ·{" "}
        {pot.legs.length} legs
      </p>
      <p>Resolver {shortAddress(pot.resolver)}</p>
    </Link>
  );
}
