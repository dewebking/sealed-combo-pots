import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Countdown } from "../components/Countdown";
import { SaltBackup } from "../components/SaltBackup";
import { useMyPots } from "../hooks/useMyPots";
import { useWallet } from "../hooks/useWallet";

export function MinePage() {
  const wallet = useWallet();
  const address = wallet.session?.address ?? "";
  const { rows, loading, error } = useMyPots(address);

  useEffect(() => {
    document.title = "My pots · Sealed Combo Pots";
  }, []);

  return (
    <main id="main" tabIndex={-1} className="wrap creator">
      <p className="kicker">Your slips</p>
      <h1 className="display">My pots</h1>
      {!address ? (
        <p className="empty">Connect a wallet to see pots you created or joined. Statuses, countdowns, and the next button live here.</p>
      ) : null}
      {loading ? (
        <div className="mine-grid" role="status" aria-label="Loading your pots">
          <div className="skeleton" />
          <div className="skeleton" />
        </div>
      ) : null}
      {error ? (
        <p className="callout callout-bad" role="alert">
          {error}
        </p>
      ) : null}
      {!loading && address && rows.length === 0 && !error ? <p className="empty">You have not created or joined a pot with this account yet.</p> : null}
      <div className="mine-grid">
        {rows.map((row) => (
          <article key={row.pot.id} className="panel mine-card">
            <p className="kicker">
              {row.status} · {row.role}
            </p>
            <h2>
              <Link to={`/pot/${row.pot.id}`}>{row.pot.title}</Link>
            </h2>
            <p className="dim">
              Pot {row.pot.id} · @{row.pot.handle || "anonymous"} · {row.pot.stakeLabel} {row.pot.legs.length} legs
            </p>
            {row.deadline ? (
              <p>
                Next window <Countdown to={row.deadline} />
              </p>
            ) : null}
            {row.reminder ? <p className="callout callout-warn">{row.reminder}</p> : null}
            {row.action ? (
              <Link className="btn btn-wax" to={`/pot/${row.pot.id}`}>
                {row.action}
              </Link>
            ) : (
              <Link className="btn btn-ghost" to={`/pot/${row.pot.id}`}>
                Open pot
              </Link>
            )}
          </article>
        ))}
      </div>
      <SaltBackup />
    </main>
  );
}
