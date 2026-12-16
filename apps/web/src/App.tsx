import { MotionConfig } from "framer-motion";
import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { StatusToasts } from "./components/StatusToasts";
import { WalletBar } from "./components/WalletBar";
import config from "./config";
import { useWallet } from "./hooks/useWallet";

const HomePage = lazy(() => import("./pages/Home").then((mod) => ({ default: mod.HomePage })));
const CreatePage = lazy(() => import("./pages/Create").then((mod) => ({ default: mod.CreatePage })));
const PotPage = lazy(() => import("./pages/Pot").then((mod) => ({ default: mod.PotPage })));
const MinePage = lazy(() => import("./pages/Mine").then((mod) => ({ default: mod.MinePage })));
const CreatorPage = lazy(() => import("./pages/Creator").then((mod) => ({ default: mod.CreatorPage })));

function PageFallback() {
  return (
    <main id="main" tabIndex={-1} className="wrap creator">
      <div className="skeleton" role="status">
        Loading
      </div>
    </main>
  );
}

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
        fundSteps={wallet.fundSteps}
        onDemo={(slot) => void wallet.connectDemo(slot)}
        onWallet={() => void wallet.connectWallet()}
        onDisconnect={wallet.disconnect}
        onCopy={() => void wallet.copyAddress()}
        onGetFunds={() => void wallet.getTestFunds()}
      />
      <StatusToasts pending={wallet.busy} notice={wallet.notice} error={wallet.error} />
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/create" element={<CreatePage />} />
          <Route path="/pot/:id" element={<PotPage />} />
          <Route path="/me" element={<MinePage />} />
          <Route path="/c/:handle" element={<CreatorPage />} />
        </Routes>
      </Suspense>
      <footer className="site-foot">
        <div className="wrap">
          <p>
            {config.isTestnet
              ? "Running on Stellar testnet. Mainnet-ready after an audit and a mainnet contract id."
              : "Stellar mainnet. Confirm the contract id before you stake."}
          </p>
          {config.contractId ? (
            <p>
              <a href={config.contractUrl(config.contractId)}>Contract on Stellar Expert</a>
            </p>
          ) : (
            <p>No contract is configured for this network yet.</p>
          )}
        </div>
      </footer>
      <div id="toast-root" className="toast-stack" />
    </MotionConfig>
  );
}
