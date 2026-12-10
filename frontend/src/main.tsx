import { createRoot } from "react-dom/client";
import Landing, { Legal } from "./Landing";
import Send from "./Send"; import Scan from "./Scan"; import Receive from "./Receive"; import "./style.css";
function App() {
  const p = location.pathname;
  if (p.startsWith("/send")) return <Send />;
  if (p.startsWith("/r/")) return <Receive />;
  if (p.startsWith("/scan")) return <Scan />;
  if (p.startsWith("/privacy")) return <Legal kind="privacy" />;
  if (p.startsWith("/terms")) return <Legal kind="terms" />;
  return <Landing />;
}
createRoot(document.getElementById("root")!).render(<App />);
