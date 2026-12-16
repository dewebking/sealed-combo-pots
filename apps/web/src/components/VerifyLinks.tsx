import config from "../config";

export function VerifyLinks() {
  const entries = Object.entries(config.transactions ?? {});
  if (!config.contractId && entries.length === 0) return null;
  return (
    <section>
      <h2>Testnet records</h2>
      {config.contractId ? (
        <p>
          <a href={`https://stellar.expert/explorer/testnet/contract/${config.contractId}`}>{config.contractId}</a>
        </p>
      ) : null}
      <ul>
        {entries.map(([name, hash]) => (
          <li key={name}>
            {name}{" "}
            <a href={`https://stellar.expert/explorer/testnet/tx/${hash}`}>{hash}</a>
          </li>
        ))}
      </ul>
    </section>
  );
}
