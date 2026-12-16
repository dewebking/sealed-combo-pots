import { CreatePotForm } from "../components/CreatePotForm";
import { MarketSearch } from "../components/MarketSearch";
import config, { deployed } from "../config";
import { useCreatePot } from "../hooks/useCreatePot";

export function CreatePage() {
  const form = useCreatePot();
  return (
    <main>
      <h1>New pot</h1>
      {!deployed ? <p role="alert">Deploy the contract before creating a pot.</p> : null}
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
    </main>
  );
}
