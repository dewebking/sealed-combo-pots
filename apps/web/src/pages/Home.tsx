import { Link } from "react-router-dom";
import { PotCard } from "../components/PotCard";
import { VerifyLinks } from "../components/VerifyLinks";
import config, { deployed } from "../config";
import { usePotList } from "../hooks/usePotList";

export function HomePage() {
  const { pots, error, loading } = usePotList();
  return (
    <main>
      <h1>Call the combo. Seal the slip. Split the pot.</h1>
      <p>
        Friends, or a creator and their people, stake the same testnet {config.token.code} on two to four Polymarket
        questions. Picks are a hash until the reveal window. Winners split the pot on Soroban.
      </p>
      <p>
        <Link to="/create">Create a pot</Link>
        {config.demoPotId ? (
          <>
            {" · "}
            <Link to={`/pot/${config.demoPotId}`}>Recorded demo pot</Link>
          </>
        ) : null}
      </p>
      {!deployed ? <p role="alert">No contract id is configured yet.</p> : null}
      {loading ? <p>Loading pots…</p> : null}
      {error ? <p role="alert">{error}</p> : null}
      {pots.map((pot) => (
        <PotCard key={pot.id} pot={pot} />
      ))}
      <VerifyLinks />
    </main>
  );
}
