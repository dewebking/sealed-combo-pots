import { Link, Route, Routes } from "react-router-dom";
import { WalletBar } from "./components/WalletBar";
import { useWallet } from "./hooks/useWallet";
import { CreatePage } from "./pages/Create";
import { HomePage } from "./pages/Home";
import { PotPage } from "./pages/Pot";

export function App() {
  const wallet = useWallet();
  return (
    <>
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
      <nav>
        <Link to="/">Pots</Link> · <Link to="/create">Create</Link>
      </nav>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/create" element={<CreatePage />} />
        <Route path="/pot/:id" element={<PotPage />} />
      </Routes>
    </>
  );
}
