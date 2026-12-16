import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { PotView } from "../components/PotView";
import { StatusToasts } from "../components/StatusToasts";
import { usePot } from "../hooks/usePot";

export function PotPage() {
  const params = useParams();
  const potId = Number(params.id);
  const pot = usePot(potId);
  const [flash, setFlash] = useState("");

  useEffect(() => {
    const value = sessionStorage.getItem("scp.flash");
    if (!value) return;
    sessionStorage.removeItem("scp.flash");
    setFlash(value);
  }, [potId]);

  useEffect(() => {
    document.title = pot.view ? `${pot.view.title} · Sealed Combo Pots` : "Pot · Sealed Combo Pots";
  }, [pot.view]);

  if (!Number.isFinite(potId) || potId <= 0) {
    return (
      <main id="main" tabIndex={-1} className="wrap creator">
        <p className="callout callout-bad" role="alert">
          That pot id is not a number.
        </p>
      </main>
    );
  }

  if (!pot.view) {
    return (
      <main id="main" tabIndex={-1} className="wrap creator">
        <p className="display pot-title">{pot.error ? "This pot did not load." : "Opening the pot"}</p>
        <p role="status">{pot.error || "Reading the contract…"}</p>
        <StatusToasts error={pot.error} />
      </main>
    );
  }

  return (
    <main id="main" tabIndex={-1} className="wrap">
      <PotView
        pot={pot.view}
        entries={pot.entries}
        audit={pot.audit}
        picks={pot.picks}
        saltHex={pot.saltHex}
        seal={pot.seal}
        revealedPicks={pot.revealedPicks}
        pending={pot.pending}
        notice={pot.notice || flash}
        error={pot.error}
        tx={pot.tx}
        onRetry={pot.retry}
        canJoin={pot.canJoin}
        canReveal={pot.canReveal}
        canSettle={pot.canSettle}
        canChallenge={pot.canChallenge}
        canFinalize={pot.canFinalize}
        canVoid={pot.canVoid}
        canClaim={pot.canClaim}
        isResolver={pot.isResolver}
        onPick={pot.setPick}
        onSalt={pot.setSaltHex}
        onJoin={() => void pot.join()}
        onReveal={() => void pot.reveal()}
        onSettle={() => void pot.settle()}
        onChallenge={(index) => void pot.challenge(index)}
        onFinalize={() => void pot.finalize()}
        onVoid={() => void pot.voidUnresolved()}
        onClaim={() => void pot.claim()}
      />
    </main>
  );
}
