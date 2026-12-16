import { motion } from "framer-motion";
import type { MarketCard } from "../services/polymarket";
import { usePrefersReducedMotion } from "./useMediaQuery";

function priceWidth(value: string | undefined): number {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) return 0;
  const percent = amount <= 1 ? amount * 100 : amount;
  return Math.max(0, Math.min(100, percent));
}

export function MarketSearch(props: {
  query: string;
  includeResolved: boolean;
  markets: MarketCard[];
  pickedIds: string[];
  onQuery: (value: string) => void;
  onIncludeResolved: (value: boolean) => void;
  onSearch: () => void;
  onToggle: (market: MarketCard) => void;
}) {
  const reduced = usePrefersReducedMotion();
  return (
    <section className="panel" aria-labelledby="search-heading">
      <p className="kicker">Polymarket</p>
      <h2 id="search-heading">Choose the legs</h2>
      <form
        className="search-form"
        onSubmit={(event) => {
          event.preventDefault();
          props.onSearch();
        }}
      >
        <label className="field">
          Search Polymarket
          <input data-testid="market-search" value={props.query} onChange={(event) => props.onQuery(event.target.value)} placeholder="Election, rates, Oscars" />
        </label>
        <label className="check">
          <input type="checkbox" checked={props.includeResolved} onChange={(event) => props.onIncludeResolved(event.target.checked)} />
          Include already resolved markets
        </label>
        <button className="btn btn-gold" type="submit">
          Search
        </button>
      </form>
      <div className="market-list">
        {props.markets.length === 0 ? <p className="empty">Search results land here as cards. Pick two to four.</p> : null}
        {props.markets.map((market, index) => {
          const selected = props.pickedIds.includes(market.conditionId);
          const yes = priceWidth(market.prices[0]);
          return (
            <motion.button
              key={market.conditionId}
              type="button"
              className={selected ? "market-card is-picked" : "market-card"}
              onClick={() => props.onToggle(market)}
              aria-pressed={selected}
              initial={reduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reduced ? 0 : Math.min(index, 8) * 0.04, duration: reduced ? 0 : 0.35 }}
              whileTap={reduced ? undefined : { scale: 0.985 }}
            >
              <strong>{selected ? "In the combo" : "Add this leg"}</strong>
              <span>{market.question}</span>
              <small>
                {market.closed ? "Resolved" : "Open"} · ends {market.endDate?.slice(0, 10) ?? "unknown"}
                {market.prices.length ? ` · ${market.prices.join(" / ")}` : ""}
              </small>
              {market.prices.length >= 2 ? (
                <span className="price-bar" aria-hidden="true">
                  <span style={{ width: `${yes}%` }} />
                </span>
              ) : null}
            </motion.button>
          );
        })}
      </div>
    </section>
  );
}
