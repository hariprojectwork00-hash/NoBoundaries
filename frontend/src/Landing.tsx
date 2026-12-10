import { useMemo } from "react";
import { ArrowRight, Apple, Smartphone, Monitor, Laptop, Terminal, Globe, Zap, QrCode, ShieldCheck, Folder, Layers, FileUp, ScanLine, Link2, Lock } from "lucide-react";
import { BRAND, Footer, Logo } from "./ui";

function QRGrid() {
  const n = 13, cells = useMemo(() => { let s = 7; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    return Array.from({ length: n * n }, (_, k) => { const r = Math.floor(k / n), c = k % n;
      const q = (r < 4 && c < 4) ? [r, c] : (r < 4 && c >= n - 4) ? [r, c - (n - 4)] : (r >= n - 4 && c < 4) ? [r - (n - 4), c] : null;
      return q ? q[0] === 0 || q[0] === 3 || q[1] === 0 || q[1] === 3 : rnd() > 0.5; }); }, []);
  return <div className="qrg">{cells.map((f, k) => <span key={k} className={f ? "on" : ""} />)}</div>;
}
const how = [[FileUp, "1. Select your files", "Drag and drop or choose files."], [ScanLine, "2. Scan QR", "Connect with any device."], [Link2, "3. Transfer", "Instantly and securely."]] as const;
const devs = [[Apple, "iOS / iPadOS"], [Smartphone, "Android"], [Monitor, "Windows"], [Laptop, "macOS"], [Terminal, "Linux"], [Globe, "Browser"]] as const;
const feats = [[Zap, "Direct Transfer", "Peer-to-peer connectivity without cloud storage."], [QrCode, "QR Pairing", "Connect devices in seconds."], [ShieldCheck, "Private Sharing", "Encrypted and temporary sessions."], [Globe, "Worldwide", "Share across any network."], [Folder, "Large Files", "Streamed in chunks. Real limits depend on the receiving browser."], [Layers, "Cross-Platform", "Phones, tablets and computers."]] as const;
const faqs = [["Is there a file size limit?", "We set no limit, but your browser, storage and network do. Chrome and Edge on desktop can stream straight to disk; phones and some browsers hold the received file in memory, so very large files may fail there."], ["Do both devices need the same Wi-Fi?", "No. On the same network the connection is usually direct. Across networks we try a direct path first, then an encrypted relay."], ["Can I transfer files between iPhone and Android?", "Yes. It runs in the browser, so any modern phone, tablet or computer can send and receive."], ["Does it work worldwide?", "Yes, as long as a direct or relayed connection can be made. If neither works, we tell you why instead of uploading your file anywhere."], ["Are files uploaded to a server?", "No. Our servers only introduce the two devices. File data goes device to device, encrypted with a key that never leaves them."]];

export default function Landing() {
  return (<>
    <section className="hero"><header className="wrap nav"><Logo />
      <nav><a href="#how">How it works</a><a href="#features">Features</a><a href="#security">Security</a><a href="#faq">FAQ</a></nav>
      <a className="btn blue sm" href="/send">Start Sharing</a></header>
      <div className="wrap herogrid"><div>
        <h1>Your files.<br />Your devices.<br />No boundaries.</h1>
        <p>Transfer massive files between phones and computers. Instantly connect using QR codes. No cloud storage. No complicated setup.</p>
        <div className="cta"><a className="btn blue" href="/send">Send Files <ArrowRight size={16} /></a><a className="btn line" href="/scan">Receive Files</a></div></div>
        <div className="hv"><div className="laptop"><div className="screen" /></div><div className="qrcard"><QRGrid /></div><div className="phone"><div className="pscreen" /></div></div></div></section>

    <section id="how" className="wrap sec"><div className="howrow"><div><h2>How it works? <span className="pill">3 simple steps</span></h2>
      <div className="steps">{how.map(([I, t, d], i) => <div key={t} className="step"><span className="ic"><I size={20} /></span><b>{t}</b><small>{d}</small>{i < 2 && <ArrowRight className="arr" size={18} />}</div>)}</div></div>
      <div className="direct"><ShieldCheck size={34} color="#16a34a" /><b>Direct connection</b><small>Your files stay between your devices.</small></div></div></section>

    <section className="wrap sec"><h2>Works on all your devices</h2><p className="sub">Send files between any combination of devices.</p>
      <div className="devrow">{devs.map(([I, t]) => <div key={t} className="dv"><I size={22} /><small>{t}</small></div>)}</div></section>

    <section id="features" className="wrap sec"><h2>Powerful. Simple. Secure.</h2><div className="grid3">
      {feats.map(([I, t, d]) => <div className="fc" key={t}><I size={22} color="#2563eb" /><b>{t}</b><small>{d}</small></div>)}</div></section>

    <section className="wrap sec"><div className="banner"><h3>Near or far, share without limits.</h3><p>Whether it's the next desk or across the globe — {BRAND} keeps you connected.</p></div></section>

    <section id="faq" className="wrap sec faqrow"><div><h2>Frequently Asked Questions</h2><p className="sub">Find answers to common questions about {BRAND}.</p>
      {faqs.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
      <div id="security" className="privacy"><Lock size={44} color="#2563eb" /><b>Your privacy. Our priority.</b><small>No permanent storage. Encrypted connections. Temporary sessions.</small><a href="/privacy">Learn more →</a></div></section>

    <section className="wrap"><div className="ready"><div><h3>Ready to share? Get started now.</h3><small>Transfer files in seconds with {BRAND}.</small></div><a className="btn white" href="/send">Start Sharing <ArrowRight size={16} /></a></div></section>
    <Footer /></>);
}

export function Legal({ kind }: { kind: "privacy" | "terms" }) {
  return (<><header className="wrap nav dk"><Logo /><a className="btn blue sm" href="/send">Start Sharing</a></header>
    <main className="wrap narrow sec">{kind === "privacy" ? (<><h1 className="h1s">Privacy Policy</h1>
      <p>{BRAND} moves files directly between devices. File contents are never uploaded to or stored on our servers, and the encryption key never leaves your devices.</p>
      <p>Our servers handle only temporary pairing data: a session ID, connection setup messages and a random device ID, kept for the life of a short session. A relay server, when needed, forwards encrypted packets it cannot read.</p>
      <p>We do not require accounts. <i>Template text: have a lawyer review it before launch.</i></p></>) : (<><h1 className="h1s">Terms of Service</h1>
      <p>Use {BRAND} only for files you have the right to share. Do not use it to send unlawful content or to abuse the service. The service is provided as is, with no guarantee that a connection can be made or that a transfer will complete.</p>
      <p>You are responsible for the files you send and receive. <i>Template text: have a lawyer review it before launch.</i></p></>)}</main><Footer /></>);
}
