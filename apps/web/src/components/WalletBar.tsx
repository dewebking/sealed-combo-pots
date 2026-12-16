import { useEffect, useRef, useState } from "react";
import { NavLink } from "react-router-dom";
import config from "../config";
import type { FundStep, DemoSlot, Session } from "../hooks/useWallet";
import type { Balances } from "../services/chain";
import { shortAddress, trimAmount } from "../services/format";
import { Mark } from "./Mark";

export function WalletBar(props: {
  session: Session | null;
  balances: Balances | null;
  busy: string;
  fundSteps: FundStep[];
  onDemo: (slot: DemoSlot) => void;
  onWallet: () => void;
  onDisconnect: () => void;
  onCopy: () => void;
  onGetFunds: () => void;
}) {
  const { session, balances } = props;
  const [menu, setMenu] = useState(false);
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = bar.current;
    if (!node) return;
    const apply = () => document.documentElement.style.setProperty("--header", `${Math.min(node.offsetHeight, 220)}px`);
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(node);
    return () => observer.disconnect();
  }, [session, menu, props.fundSteps.length]);

  const xlm = balances?.funded ? `${trimAmount(balances.xlm)} XLM` : "0 XLM";
  const usdc = balances?.usdc == null ? `0 ${config.token.code}` : `${trimAmount(balances.usdc)} ${config.token.code}`;

  return (
    <header className="topbar" ref={bar}>
      <div className="wrap topbar-inner">
        <NavLink className="brand" to="/" end>
          <Mark />
          <span>Sealed Combo Pots</span>
          <span className="net-pill">{config.label}</span>
        </NavLink>
        <nav className="nav-links" aria-label="Primary">
          <NavLink to="/" end className={({ isActive }) => (isActive ? "nav-link is-active" : "nav-link")}>
            Pots
          </NavLink>
          <NavLink to="/me" className={({ isActive }) => (isActive ? "nav-link is-active" : "nav-link")}>
            My pots
          </NavLink>
          <NavLink to="/create" className={({ isActive }) => (isActive ? "nav-link is-active" : "nav-link")}>
            New challenge
          </NavLink>
        </nav>
        <div className="wallet-cluster">
          {session ? (
            <div className="account">
              <button type="button" className="account-chip" aria-expanded={menu} onClick={() => setMenu((open) => !open)}>
                <span className="live-dot" aria-hidden="true" />
                <span>{session.mode === "demo" ? `Slip ${session.slot?.toUpperCase()}` : "Wallet"}</span>
                <span className="mono">{shortAddress(session.address)}</span>
                <span>{xlm}</span>
                <span>{usdc}</span>
              </button>
              {menu ? (
                <div className="account-menu" role="menu">
                  <button type="button" className="btn btn-ghost" onClick={props.onCopy}>
                    Copy address
                  </button>
                  {config.isTestnet ? (
                    <button type="button" className="btn btn-mint" data-testid="get-funds" onClick={props.onGetFunds} disabled={Boolean(props.busy)}>
                      {props.busy.startsWith("Getting") ? "Getting test funds…" : "Get test funds"}
                    </button>
                  ) : null}
                  <button type="button" className="btn btn-ghost" data-testid="disconnect" onClick={props.onDisconnect}>
                    Disconnect
                  </button>
                  <details className="try-quiet">
                    <summary>Try without a wallet</summary>
                    <p className="fine">Two separate testnet accounts, stored only in this browser.</p>
                    <div className="action-row">
                      <button type="button" className="btn btn-gold" data-testid="demo-a" onClick={() => props.onDemo("a")} disabled={session.slot === "a"}>
                        Demo slip A
                      </button>
                      <button type="button" className="btn btn-ghost" data-testid="demo-b" onClick={() => props.onDemo("b")} disabled={session.slot === "b"}>
                        Demo slip B
                      </button>
                    </div>
                  </details>
                  {props.fundSteps.length > 0 ? <FundList steps={props.fundSteps} /> : null}
                </div>
              ) : null}
            </div>
          ) : (
            <>
              <button type="button" className="btn btn-gold" data-testid="connect-wallet" onClick={props.onWallet} disabled={Boolean(props.busy)}>
                {props.busy === "Opening wallets" ? "Opening wallets…" : "Connect wallet"}
              </button>
              <details className="try-quiet">
                <summary>Try without a wallet</summary>
                <div className="action-row">
                  <button type="button" className="btn btn-gold" data-testid="demo-a" onClick={() => props.onDemo("a")}>
                    Demo slip A
                  </button>
                  <button type="button" className="btn btn-ghost" data-testid="demo-b" onClick={() => props.onDemo("b")}>
                    Demo slip B
                  </button>
                </div>
              </details>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

function FundList({ steps }: { steps: FundStep[] }) {
  return (
    <ol className="fund-steps" aria-label="Test fund progress">
      {steps.map((step) => (
        <li key={step.id} data-state={step.state}>
          {step.label}
          <span>{step.state === "done" ? "done" : step.state === "run" ? "working" : step.state === "fail" ? "failed" : "waiting"}</span>
        </li>
      ))}
    </ol>
  );
}
