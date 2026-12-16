import config from "../config";
import type { Balances } from "../services/chain";
import { shortAddress, trimAmount } from "../services/format";
import type { DemoSlot, Session } from "../hooks/useWallet";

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
  return (
    <header>
      <p>
        <strong>Sealed Combo Pots</strong> · Stellar {config.network}
      </p>
      <p>
        <button type="button" onClick={() => props.onDemo("a")} disabled={session?.slot === "a"}>
          Demo slip A
        </button>
        <button type="button" onClick={() => props.onDemo("b")} disabled={session?.slot === "b"}>
          Demo slip B
        </button>
        <button type="button" onClick={props.onWallet} disabled={session?.mode === "wallet"}>
          Varial and other wallets
        </button>
        {session ? (
          <button type="button" onClick={props.onDisconnect}>
            Disconnect
          </button>
        ) : null}
      </p>
      {session ? (
        <section>
          <p>
            {session.mode === "demo" ? `Demo ${session.slot?.toUpperCase()}` : "Wallet"} {shortAddress(session.address)}
            {" · "}
            {balances?.funded ? `${trimAmount(balances.xlm)} XLM` : "not funded"}
            {" · "}
            {balances?.usdc == null ? `no ${config.token.code} trustline` : `${trimAmount(balances.usdc)} ${config.token.code}`}
          </p>
          <p>
            <button type="button" onClick={props.onFund} disabled={Boolean(props.busy)}>
              Friendbot
            </button>
            <button type="button" onClick={props.onUsdc} disabled={Boolean(props.busy) || !balances?.funded}>
              USDC trustline and swap 8 {config.token.code}
            </button>
          </p>
          {session.mode === "demo" ? (
            <p>Demo keys stay in this browser. They can spend testnet tokens only.</p>
          ) : null}
        </section>
      ) : (
        <p>Use a demo slip if you do not have a Stellar wallet. Slip A and slip B are two separate testnet accounts.</p>
      )}
      {props.busy ? <p>{props.busy}</p> : null}
      {props.error ? <p role="alert">{props.error}</p> : null}
    </header>
  );
}
