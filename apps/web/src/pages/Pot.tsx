import { useParams } from "react-router-dom";
import { PotView } from "../components/PotView";
import { usePot } from "../hooks/usePot";

export function PotPage() {
  const params = useParams();
  const potId = Number(params.id);
  const pot = usePot(potId);
  if (!pot.view) return <main>{pot.error || "Loading pot…"}</main>;
  return (
    <main>
      <PotView
        pot={pot.view}
        entries={pot.entries}
        audit={pot.audit}
        picks={pot.picks}
        saltHex={pot.saltHex}
        seal={pot.seal}
        revealedPicks={pot.revealedPicks}
        pending={pot.pending}
        notice={pot.notice}
        error={pot.error}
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
