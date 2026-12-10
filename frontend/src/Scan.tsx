import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { Loader2 } from "lucide-react";
import { Shell } from "./ui";
function go(raw: string): string | null {
  try { const u = new URL(raw.trim());
    if (u.origin !== location.origin || !u.pathname.startsWith("/r/") || u.hash.length < 10) return "That link is not a transfer link for this site.";
    location.href = u.href; return null; } catch { return "Paste the full link shown on the sender's screen."; } }
export default function Scan() {
  const v = useRef<HTMLVideoElement>(null); const [err, setErr] = useState(""); const [code, setCode] = useState("");
  useEffect(() => {
    let stop = false, stream: MediaStream | undefined; const c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true })!;
    (async () => { try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }); v.current!.srcObject = stream; await v.current!.play();
      const tick = () => { if (stop) return; const el = v.current!;
        if (el.videoWidth) { c.width = el.videoWidth; c.height = el.videoHeight; x.drawImage(el, 0, 0);
          const d = x.getImageData(0, 0, c.width, c.height), r = jsQR(d.data, c.width, c.height); if (r) { const e = go(r.data); if (e) setErr(e); else return; } }
        requestAnimationFrame(tick); }; tick();
    } catch (e: any) { setErr("Camera unavailable: " + e.message + ". The camera needs HTTPS and your permission."); } })();
    return () => { stop = true; stream?.getTracks().forEach(t => t.stop()); };
  }, []);
  return (<Shell tab="recv"><div className="scanbox"><video ref={v} playsInline muted /><i className="cn tl" /><i className="cn tr" /><i className="cn bl" /><i className="cn br" /></div>
    <h3 className="ctr">Scan a QR Code</h3><p className="ctr s">Use your device camera to connect to a sender.</p>
    <div className="or">or paste the sender's link</div>
    <div className="row"><input placeholder="Paste link…" value={code} onChange={e => setCode(e.target.value)} /><button className="blue" disabled={!code} onClick={() => setErr(go(code) || "")}>Connect</button></div>
    {err ? <p className="err">{err}</p> : <p className="ctr s wait"><Loader2 size={14} className="spin" /> Waiting for connection…</p>}</Shell>);
}
