import { lazy, Suspense, useEffect } from "react";
import { Link } from "react-router-dom";
import { Hero } from "../components/Hero";
import { PotCard } from "../components/PotCard";
import { VerifyLinks } from "../components/VerifyLinks";
import config, { deployed } from "../config";
import { usePotList } from "../hooks/usePotList";

const LandingStory = lazy(() => import("../components/LandingStory"));

export function HomePage() {
  const { pots, error, loading } = usePotList();
  useEffect(() => {
    document.title = "Sealed Combo Pots";
  }, []);

  return (
    <main id="main" tabIndex={-1}>
      <Hero />
      <Suspense fallback={<div className="wrap story-fallback" role="status">The walkthrough is loading.</div>}>
        <LandingStory />
      </Suspense>
      <section className="wrap shelf" aria-labelledby="floor-heading">
        <div className="section-head">
          <div>
            <p className="kicker">On this contract</p>
            <h2 id="floor-heading">Open pots</h2>
          </div>
          <Link className="btn btn-wax" to="/create">
            Start a challenge
          </Link>
        </div>
        {!deployed ? (
          <p className="callout callout-bad" role="alert">
            No contract id is configured yet.
          </p>
        ) : null}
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
        <div className="pot-grid">
          {pots.map((pot) => (
            <PotCard key={pot.id} pot={pot} />
          ))}
        </div>
        {!loading && !error && pots.length === 0 ? <p className="empty">No pots on this contract yet.</p> : null}
        {config.demoPotId ? (
          <p className="dim">
            The recorded demo is pot {config.demoPotId}. Its markets were already resolved when the slips were sealed.
          </p>
        ) : null}
      </section>
      <div className="wrap">
        <VerifyLinks />
      </div>
    </main>
  );
}
