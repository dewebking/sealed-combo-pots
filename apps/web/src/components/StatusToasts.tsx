import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import config from "../config";

function linkHashes(text: string) {
  const parts = text.split(/([a-f0-9]{64})/gi);
  return parts.map((part, index) =>
    /^[a-f0-9]{64}$/i.test(part) ? (
      <a key={index} href={config.txUrl(part)} target="_blank" rel="noreferrer">
        {part.slice(0, 8)}…{part.slice(-4)}
        <span className="sr-only"> on Stellar Expert</span>
      </a>
    ) : (
      <span key={index}>{part}</span>
    ),
  );
}

function lastHash(text: string): string | null {
  return text.match(/[a-f0-9]{64}/gi)?.at(-1) ?? null;
}

export function StatusToasts({
  pending = "",
  notice = "",
  error = "",
}: {
  pending?: string;
  notice?: string;
  error?: string;
}) {
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const [hiddenNotice, setHiddenNotice] = useState("");
  const [hiddenError, setHiddenError] = useState("");

  useEffect(() => {
    setRoot(document.getElementById("toast-root"));
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setHiddenNotice(notice), 8000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  if (!root) return null;
  const showNotice = Boolean(notice) && notice !== hiddenNotice;
  const showError = Boolean(error) && error !== hiddenError;
  if (!pending && !showNotice && !showError) return null;

  const hash = lastHash(`${notice} ${error}`);

  return createPortal(
    <>
      {pending ? (
        <div className="toast toast-pending" role="status">
          <span className="spin" aria-hidden="true" />
          <p>{pending}</p>
        </div>
      ) : null}
      {showNotice ? (
        <div className="toast toast-ok" role="status">
          <span className="toast-mark" aria-hidden="true">
            ✶
          </span>
          <p>{linkHashes(notice)}</p>
          <button type="button" className="toast-x" onClick={() => setHiddenNotice(notice)}>
            Dismiss
          </button>
        </div>
      ) : null}
      {showError ? (
        <div className="toast toast-err" role="alert">
          <span className="toast-mark" aria-hidden="true">
            !
          </span>
          <p>{linkHashes(error)}</p>
          <button type="button" className="toast-x" onClick={() => setHiddenError(error)}>
            Dismiss
          </button>
        </div>
      ) : null}
      {hash && (showNotice || showError) ? (
        <a className="toast-explorer" href={`https://stellar.expert/explorer/testnet/tx/${hash}`} target="_blank" rel="noreferrer">
          View on Stellar Expert
        </a>
      ) : null}
    </>,
    root,
  );
}
