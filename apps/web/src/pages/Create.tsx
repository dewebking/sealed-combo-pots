import { useEffect } from "react";
import { CreatePotForm } from "../components/CreatePotForm";
import { MarketSearch } from "../components/MarketSearch";
import { StatusToasts } from "../components/StatusToasts";
import config, { deployed } from "../config";
import { useCreatePot } from "../hooks/useCreatePot";

export function CreatePage() {
  const form = useCreatePot();
  useEffect(() => {
    document.title = "New challenge · Sealed Combo Pots";
  }, []);

  return (
    <main id="main" tabIndex={-1} className="wrap creator">
      <header className="creator-intro">
        <p className="kicker">Creator challenge</p>
        <h1 className="display">
          Set the table.
          <br />
          <em>Seal</em> the room.
        </h1>
        <p className="lede">
          Pick two to four Polymarket questions. @{form.handle || "you"} names the combo, everyone stakes the same testnet {config.token.code}, and
          the picks stay hashed until reveal.
        </p>
      </header>
      {!deployed ? (
        <p className="callout callout-bad" role="alert">
          Deploy the contract before creating a pot.
        </p>
      ) : null}
      <div className="creator-grid">
        <MarketSearch
          query={form.query}
          includeResolved={form.includeResolved}
          markets={form.markets}
          pickedIds={form.picked.map((market) => market.conditionId)}
          onQuery={form.setQuery}
          onIncludeResolved={form.setIncludeResolved}
          onSearch={() => void form.search()}
          onToggle={form.toggle}
        />
        <CreatePotForm
          picked={form.picked}
          title={form.title}
          handle={form.handle}
          stake={form.stake}
          preset={form.preset}
          resolverMode={form.resolverMode}
          platformResolver={config.platformResolver}
          schedule={form.schedule}
          selfResolving={form.selfResolving}
          resolvedSelected={form.resolvedSelected}
          error={form.error}
          busy={form.busy}
          onTitle={form.setTitle}
          onHandle={form.setHandle}
          onStake={form.setStake}
          onPreset={form.setPreset}
          onResolverMode={form.setResolverMode}
          onSubmit={() => void form.submit()}
        />
      </div>
      <StatusToasts pending={form.busy ? "Creating the pot on Soroban" : ""} error={form.error} />
    </main>
  );
}
