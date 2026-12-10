import { ArrowLeft, Send as Plane, Zap, Clock } from "lucide-react";
export const BRAND = "DropZone";   // change the product name here
export const fmt = (n: number) => n > 1e9 ? (n / 1e9).toFixed(2) + " GB" : n > 1e6 ? (n / 1e6).toFixed(1) + " MB" : n > 1e3 ? (n / 1e3).toFixed(0) + " KB" : n + " B";
export function deviceName() { const u = navigator.userAgent; return /iPhone/.test(u) ? "iPhone" : /iPad/.test(u) ? "iPad" : /Android/.test(u) ? "Android" : /Windows/.test(u) ? "Windows PC" : /Mac/.test(u) ? "Mac" : /Linux/.test(u) ? "Linux PC" : "Device"; }
export const eta = (remaining: number, bps: number) => { if (!(bps > 0)) return "—"; const s = Math.round(remaining / bps); return s >= 3600 ? Math.floor(s / 3600) + " h " + Math.round((s % 3600) / 60) + " min" : s >= 60 ? Math.round(s / 60) + " min" : s + " seconds"; };
export const Logo = () => <a className="logo" href="/"><Plane size={22} strokeWidth={2.4} />{BRAND}</a>;
export function Shell({ tab, children }: { tab?: "send" | "recv"; children: any }) {
  return (<div className="appbg"><div className="appcard">
    <div className="apphead"><Logo /><a className="iconbtn" href="/" aria-label="Home"><ArrowLeft size={16} /></a></div>
    {tab && <div className="tabs"><a className={tab === "send" ? "on" : ""} href="/send">Send Files</a><a className={tab === "recv" ? "on" : ""} href="/scan">Receive Files</a></div>}
    {children}</div></div>);
}
export function Progress({ pct, sent, total, bps, name }: { pct: number; sent: number; total: number; bps: number; name?: string }) {
  return (<>{name && <div className="fileline"><b>{name}</b><span>{fmt(total)}</span></div>}
    <div className="big">{Math.floor(pct)}%</div><div className="bar"><i style={{ width: pct + "%" }} /></div>
    <div className="split"><span>{fmt(sent)} transferred</span><span>{fmt(Math.max(0, total - sent))} remaining</span></div>
    <div className="stats"><div><Zap size={20} /><b>{fmt(bps)}/s</b><small>Transfer speed</small></div><div><Clock size={20} /><b>{eta(total - sent, bps)}</b><small>Estimated time</small></div></div></>);
}
export function Footer() {
  return (<footer><div className="wrap foot"><div><Logo /><small>Your universal file sharing solution.</small></div>
    <div className="fcol"><b>Product</b><a href="/#how">How it works</a><a href="/#features">Features</a><a href="/#faq">FAQ</a></div>
    <div className="fcol"><b>Legal</b><a href="/privacy">Privacy Policy</a><a href="/terms">Terms of Service</a></div>
    <small className="copy">© {new Date().getFullYear()} {BRAND}. Files never touch our servers.</small></div></footer>);
}
