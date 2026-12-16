import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { PotCard } from "../components/PotCard";
import { usePotList } from "../hooks/usePotList";

export function CreatorPage() {
  const params = useParams();
  const handle = (params.handle ?? "").replace(/^@/, "");
  const { pots, loading, error } = usePotList();
  const mine = pots.filter((pot) => pot.handle.replace(/^@/, "").toLowerCase() === handle.toLowerCase());

  useEffect(() => {
    document.title = handle ? `@${handle} · Sealed Combo Pots` : "Creator · Sealed Combo Pots";
  }, [handle]);

  return (
    <main id="main" tabIndex={-1} className="wrap creator">
      <p className="kicker">Creator</p>
      <h1 className="display">@{handle || "unknown"}</h1>
      <p className="dim">Pots opened under this handle. Picks stay off the public card.</p>
      {loading ? (
        <div className="pot-grid" role="status" aria-label="Loading pots">
          <div className="skeleton" />
          <div className="skeleton" />
        </div>
      ) : null}
      {error ? (
        <p className="callout callout-bad" role="alert">
          {error}
        </p>
      ) : null}
      {!loading && !error && mine.length === 0 ? <p className="empty">No pots under this handle on the configured contract.</p> : null}
      <div className="pot-grid">
        {mine.map((pot) => (
          <PotCard key={pot.id} pot={pot} />
        ))}
      </div>
      <p>
        <Link to="/create">Start a challenge</Link>
      </p>
    </main>
  );
}
