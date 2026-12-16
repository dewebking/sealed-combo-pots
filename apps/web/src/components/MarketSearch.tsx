import type { MarketCard } from "../services/polymarket";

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
  return (
    <section>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          props.onSearch();
        }}
      >
        <label>
          Search Polymarket
          <input value={props.query} onChange={(event) => props.onQuery(event.target.value)} />
        </label>
        <label>
          <input
            type="checkbox"
            checked={props.includeResolved}
            onChange={(event) => props.onIncludeResolved(event.target.checked)}
          />
          Include already resolved markets
        </label>
        <button type="submit">Search</button>
      </form>
      <ul>
        {props.markets.map((market) => {
          const selected = props.pickedIds.includes(market.conditionId);
          return (
            <li key={market.conditionId}>
              <button type="button" onClick={() => props.onToggle(market)} aria-pressed={selected}>
                {selected ? "Selected" : "Add"}
              </button>{" "}
              {market.question} ({market.closed ? "resolved" : "open"}, ends {market.endDate?.slice(0, 10) ?? "unknown"},{" "}
              {market.prices.join(" / ") || "no price"})
            </li>
          );
        })}
      </ul>
    </section>
  );
}
