import { useState } from "react";
import { exportSeals, importSeals, listSeals } from "../services/seals";

export function SaltBackup() {
  const [seals, setSeals] = useState(() => listSeals());
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  function download() {
    const blob = new Blob([exportSeals()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "sealed-combo-salts.json";
    link.click();
    URL.revokeObjectURL(url);
    setNote("Backup downloaded. Keep it private. Anyone with a salt can reveal that slip.");
    setError("");
  }

  async function restore(file: File | undefined) {
    if (!file) return;
    setError("");
    setNote("");
    try {
      const count = importSeals(await file.text());
      setSeals(listSeals());
      setNote(`Restored ${count} seal${count === 1 ? "" : "s"}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not read that backup.");
    }
  }

  return (
    <section className="panel" aria-labelledby="salt-heading">
      <h2 id="salt-heading">Seal backup</h2>
      <p className="callout callout-warn">
        Salts live in this browser. Clearing site data, or switching devices, loses them. An unrevealed slip forfeits its stake. Download a backup before that happens, and do not share it.
      </p>
      <div className="action-row">
        <button type="button" className="btn btn-gold" onClick={download} disabled={seals.length === 0}>
          Download backup
        </button>
        <label className="btn btn-ghost">
          Restore backup
          <input className="sr-only" type="file" accept="application/json" onChange={(event) => void restore(event.target.files?.[0])} />
        </label>
      </div>
      {note ? <p role="status">{note}</p> : null}
      {error ? <p className="callout callout-bad" role="alert">{error}</p> : null}
      {seals.length === 0 ? <p className="empty">No seals stored in this browser yet.</p> : null}
      <ul className="salt-list">
        {seals.map((seal) => (
          <li key={`${seal.potId}-${seal.player}`}>
            Pot {seal.potId} · {seal.player.slice(0, 4)}…{seal.player.slice(-4)} · {seal.picks.map((yes) => (yes ? "Yes" : "No")).join(" / ")}
          </li>
        ))}
      </ul>
    </section>
  );
}
