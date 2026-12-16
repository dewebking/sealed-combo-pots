import { Link } from "react-router-dom";
import config from "../config";
import type { ViewPot } from "../services/chain";
import { shortAddress } from "../services/format";

export function PotCard({ pot }: { pot: ViewPot }) {
  return (
    <article>
      <h2>
        <Link to={`/pot/${pot.id}`}>
          {pot.id}. {pot.title}
        </Link>
      </h2>
      <p>
        {pot.phase} · @{pot.handle || "anonymous"} · {pot.stakeLabel} {config.token.code} · {pot.entrants} slips ·{" "}
        {pot.legs.length} legs · resolver {shortAddress(pot.resolver)}
      </p>
    </article>
  );
}
