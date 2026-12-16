import { MotionConfig } from "framer-motion";
import { DEMO_HANDLE } from "@scp/core";
import { Route, Routes } from "react-router-dom";
import { StatusToasts } from "./components/StatusToasts";
import { WalletBar } from "./components/WalletBar";
import config from "./config";
import { useWallet } from "./hooks/useWallet";
import { CreatePage } from "./pages/Create";
import { HomePage } from "./pages/Home";
import { PotPage } from "./pages/Pot";

export function App() {
  const wallet = useWallet();
  return (
    <MotionConfig reducedMotion="user">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <WalletBar
        session={wallet.session}
        balances={wallet.balances}
        busy={wallet.busy}
        error={wallet.error}
        onDemo={wallet.connectDemo}
        onWallet={() => void wallet.connectWallet()}
        onDisconnect={wallet.disconnect}
        onFund={() => void wallet.fund()}
        onUsdc={() => void wallet.buyUsdc()}
      />
      <StatusToasts pending={wallet.busy} notice={wallet.notice} error={wallet.error} />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/create" element={<CreatePage />} />
        <Route path="/pot/:id" element={<PotPage />} />
      </Routes>
      <footer className="site-foot">
        <div className="wrap">
          <p>
            Testnet only. @{DEMO_HANDLE} is the demo creator. Circle testnet {config.token.code} sits in a Soroban contract, not on
            Polymarket.
          </p>
          {config.contractId ? (
            <p>
              <a href={`https://stellar.expert/explorer/testnet/contract/${config.contractId}`}>Contract on Stellar Expert</a>
            </p>
          ) : null}
        </div>
      </footer>
      <div id="toast-root" className="toast-stack" />
    </MotionConfig>
  );
}
