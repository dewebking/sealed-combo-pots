import config from "../config";

function label(name: string): string {
  return name
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/(\d+)/g, " $1")
    .replaceAll("_", " ");
}

export function VerifyLinks() {
  const entries = Object.entries(config.transactions ?? {});
  if (!config.contractId && entries.length === 0) return null;
  return (
    <section className="ledger" aria-labelledby="ledger-heading">
      <h2 id="ledger-heading">Testnet records</h2>
      <p className="dim">Every hash below is on Stellar testnet. The recorded markets were already resolved when the demo pot was played.</p>
      <div className="ledger-grid">
        {config.contractId ? (
          <a href={`https://stellar.expert/explorer/testnet/contract/${config.contractId}`}>
            <strong>Contract</strong>
            <span>
              {config.contractId.slice(0, 6)}…{config.contractId.slice(-6)}
            </span>
          </a>
        ) : null}
        {entries.map(([name, hash]) => (
          <a key={name} href={`https://stellar.expert/explorer/testnet/tx/${hash}`}>
            <strong>{label(name)}</strong>
            <span>
              {hash.slice(0, 8)}…{hash.slice(-4)}
            </span>
          </a>
        ))}
      </div>
    </section>
  );
}
