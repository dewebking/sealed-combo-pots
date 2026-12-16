import { useEffect, useRef, useState } from "react";
import { NavLink } from "react-router-dom";
import config from "../config";
import type { Balances } from "../services/chain";
import { shortAddress, trimAmount } from "../services/format";
import type { DemoSlot, Session } from "../hooks/useWallet";
import { Mark } from "./Mark";

export function WalletBar(props: {
  session: Session | null;
  balances: Balances | null;
  busy: string;
  error: string;
  onDemo: (slot: DemoSlot) => void;
  onWallet: () => void;
  onDisconnect: () => void;
  onFund: () => void;
  onUsdc: () => void;
}) {
  const { session, balances } = props;
  const [open, setOpen] = useState(false);
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = bar.current;
    if (!node) return;
    const apply = () => document.documentElement.style.setProperty("--header", `${node.offsetHeight}px`);
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const funded = balances?.funded ? `${trimAmount(balances.xlm)} XLM` : "XLM not funded";
  const usdc = balances?.usdc == null ? `No ${config.token.code} trustline` : `${trimAmount(balances.usdc)} ${config.token.code}`;

  return (
    <header className="topbar" ref={bar}>
      <div className="wrap topbar-inner">
        <NavLink className="brand" to="/" end>
          <Mark />
          <span>
            Sealed Combo Pots
            <small>Stellar {config.network}</small>
          </span>
        </NavLink>
        <nav className="nav-links" aria-label="Primary">
          <NavLink to="/" end className={({ isActive }) => (isActive ? "nav-link is-active" : "nav-link")}>
            Pots
          </NavLink>
          <NavLink to="/create" className={({ isActive }) => (isActive ? "nav-link is-active" : "nav-link")}>
            New challenge
          </NavLink>
        </nav>
        <div className="wallet-cluster">
          <button type="button" className="btn btn-gold" onClick={() => props.onDemo("a")} disabled={session?.slot === "a"} aria-pressed={session?.slot === "a"}>
            Demo slip A
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => props.onDemo("b")} disabled={session?.slot === "b"} aria-pressed={session?.slot === "b"}>
            Demo slip B
          </button>
          {session ? null : (
            <button type="button" className="btn btn-ghost" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
              {open ? "Hide wallets" : "Other wallets"}
            </button>
          )}
        </div>
        {session ? (
          <div className="balance-strip">
            <p>
              {session.mode === "demo" ? `Demo ${session.slot?.toUpperCase()}` : "Wallet"} {shortAddress(session.address)} · {funded} · {usdc}
            </p>
            <button type="button" className="btn btn-ghost" onClick={props.onWallet} disabled={session.mode === "wallet" || Boolean(props.busy)}>
              Varial and other wallets
            </button>
            <button type="button" className="btn btn-ghost" onClick={props.onFund} disabled={Boolean(props.busy)}>
              Friendbot
            </button>
            <button type="button" className="btn btn-mint" onClick={props.onUsdc} disabled={Boolean(props.busy) || !balances?.funded}>
              USDC trustline and swap
            </button>
            <button type="button" className="btn btn-ghost" onClick={props.onDisconnect}>
              Disconnect
            </button>
            {session.mode === "demo" ? <p className="fine">Demo keys stay in this browser. They can spend testnet tokens only.</p> : null}
          </div>
        ) : open ? (
          <div className="balance-strip">
            <p>Slip A and slip B are two separate testnet accounts, kept in this browser. Or connect a wallet you already use.</p>
            <button type="button" className="btn btn-ghost" onClick={props.onWallet} disabled={Boolean(props.busy)}>
              Varial and other wallets
            </button>
          </div>
        ) : null}
      </div>
    </header>
  );
}
