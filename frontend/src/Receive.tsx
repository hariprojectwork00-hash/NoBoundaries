import { useEffect, useRef, useState } from "react";
import { Check, Clock, AlertCircle, X, FileText, Loader2 } from "lucide-react";
import { keyFrom } from "./lib/crypto";
import { iceServers, openSignal } from "./lib/signal";
import { createReceiver } from "./lib/transfer";
import { Shell, Progress, fmt, deviceName } from "./ui";

export default function Receive() {
  const sid = location.pathname.split("/")[2], secret = location.hash.slice(1);
  const [stage, setStage] = useState<0 | 1 | 2>(0);        // 0 joined, 1 offer received, 2 manifest received
  const [fatal, setFatal] = useState<"" | "expired" | "error" | "cancelled">(""); const [msg, setMsg] = useState("");
  const [files, setFiles] = useState<{ name: string; size: number }[] | null>(null);
  const [prog, setProg] = useState({ got: 0, total: 0, bps: 0 }); const [busy, setBusy] = useState(false), [done, setDone] = useState(false), [note, setNote] = useState(""), [pickErr, setPickErr] = useState("");
  const rx = useRef<ReturnType<typeof createReceiver>>(), keyRef = useRef<CryptoKey>(), dcRef = useRef<RTCDataChannel>(), stopped = useRef(false);
  const batchRef = useRef(0), dirRef = useRef<any>(null), iceQ = useRef<RTCIceCandidateInit[]>([]);
  const wsRef = useRef<WebSocket>(), pcRef = useRef<RTCPeerConnection>(), rid = useRef(crypto.randomUUID());

  async function flush() { const pc = pcRef.current; if (!pc || !pc.remoteDescription) return; while (iceQ.current.length) await pc.addIceCandidate(iceQ.current.shift()!).catch(() => {}); }
  function connect() {
    wsRef.current?.close(); pcRef.current?.close(); pcRef.current = undefined; iceQ.current = [];
    const sg = openSignal(sid, `role=r&rid=${rid.current}`, async m => {
      if (m.type === "offer") {
        const pc = new RTCPeerConnection({ iceServers: await iceServers() }); pcRef.current = pc; setStage(s => Math.max(s, 1) as 1 | 2);
        pc.onicecandidate = e => e.candidate && sg.send("sender", "ice", e.candidate);
        pc.onconnectionstatechange = () => { if (pc.connectionState === "failed" && !rx.current) { stopped.current = true; setFatal("error"); setMsg("Could not connect the two devices. Their networks may block direct connections and need a relay (TURN) server."); } };
        pc.ondatachannel = e => {
          const dc = e.channel; dcRef.current = dc;
          dc.onclose = () => { if (!stopped.current && rx.current) { setNote("Connection lost. Reconnecting…"); setTimeout(connect, 2000); } };
          dc.onmessage = async ev => {
            const j = JSON.parse(ev.data); if (j.t !== "manifest") return;
            if (rx.current) { rx.current.attach(dc); const p = await rx.current.pos(); dc.send(JSON.stringify({ t: "accept", device: deviceName(), ...p })); setNote(""); }
            else { setFiles(j.files); batchRef.current = j.batch || 0; setStage(2); }
          };
        };
        await pc.setRemoteDescription(m.data); await flush(); await pc.setLocalDescription(await pc.createAnswer()); sg.send("sender", "answer", pc.localDescription);
      }
      if (m.type === "ice") { iceQ.current.push(m.data); await flush(); }
    });
    wsRef.current = sg.ws;
    sg.ready.catch(() => { if (rx.current && !stopped.current) { setNote("Reconnecting…"); setTimeout(connect, 3000); } else setFatal("expired"); });
  }
  useEffect(() => { (async () => {
    if (!secret) { setFatal("error"); return setMsg("This link is missing its key. Scan the QR code again."); }
    keyRef.current = await keyFrom(secret); connect();
  })(); return () => { stopped.current = true; wsRef.current?.close(); }; }, []);

  async function accept() {
    let dir: any = dirRef.current; setPickErr("");
    if (!dir && (window as any).showDirectoryPicker) { try { dir = await (window as any).showDirectoryPicker({ mode: "readwrite" }); } catch (e: any) { return setPickErr(e?.name === "AbortError" ? "No folder chosen. Click Accept again and pick a folder to save the files." : "Could not use that folder (" + (e?.message || e) + "). Try a different folder, e.g. Documents."); } }
    dirRef.current = dir; setBusy(true);
    rx.current = createReceiver(files!, keyRef.current!, dir, {
      progress: (g, t, b) => setProg({ got: g, total: t, bps: b }),
      done: () => { stopped.current = true; setDone(true); },
      error: e => { stopped.current = true; setFatal("error"); setMsg(e); },
      cancelled: () => { stopped.current = true; setFatal("cancelled"); },
      manifest: m => { rx.current = undefined; stopped.current = false; batchRef.current = m.batch || 0; setFiles(m.files); setProg({ got: 0, total: 0, bps: 0 }); setBusy(false); setDone(false); setStage(2); },
    }, batchRef.current);
    const dc = dcRef.current!; rx.current.attach(dc); dc.send(JSON.stringify({ t: "accept", device: deviceName(), f: 0, off: 0 }));
    if (!dir) setNote("This browser can't save straight to disk, so the file is held in memory and downloaded at the end.");
  }
  const cancel = () => { stopped.current = true; dcRef.current?.close(); setFatal("cancelled"); };
  const total = files?.reduce((a, f) => a + f.size, 0) ?? 0;

  if (fatal === "expired") return (<Shell><div className="state"><span className="bubble"><Clock size={30} /></span><h3>Session Expired</h3><p className="s">This QR code has expired. Please ask the sender to generate a new one.</p><a className="btn blue" href="/scan">Go Back</a></div></Shell>);
  if (fatal) return (<Shell><div className="state"><span className="bubble red"><AlertCircle size={30} /></span><h3>{fatal === "cancelled" ? "Transfer Cancelled" : "Transfer Error"}</h3><p className="s">{fatal === "cancelled" ? "The transfer was cancelled." : msg || "Something went wrong during the transfer. Please try again."}</p><div className="row c"><button className="blue" onClick={() => location.reload()}>Try Again</button><a className="btn no" href="/scan">Go Back</a></div></div></Shell>);
  if (done) return (<Shell><div className="state"><span className="bubble ok"><Check size={34} /></span><h3>Transfer Completed!</h3><p className="s">Your files have been received successfully. Keep this page open if the sender adds more files.</p>
    <div className="frow">{files!.map(f => <span key={f.name}><FileText size={20} color="#2563eb" /> <b>{f.name}</b> <small>{fmt(f.size)}</small></span>)}</div><a className="btn blue wide" href="/send">Share Again</a></div></Shell>);
  if (files && stage === 2) return (<Shell tab="recv"><h3>{busy ? "Receiving…" : "Incoming files"}</h3>
    <div className="flist">{files.map(f => <div key={f.name} className="frow"><FileText size={22} color="#2563eb" /><b>{f.name}</b><span>{fmt(f.size)}</span></div>)}</div>
    {!busy ? <><div className="split strong"><span>Total</span><span>{fmt(total)}</span></div><div className="row"><button className="blue" onClick={accept}>Accept</button><button className="no" onClick={() => { dcRef.current?.send(JSON.stringify({ t: "decline" })); dcRef.current?.close(); setFatal("cancelled"); }}>Decline</button></div>{pickErr && <p className="err">{pickErr}</p>}</>
      : <><Progress pct={prog.total ? prog.got / prog.total * 100 : 0} sent={prog.got} total={prog.total || total} bps={prog.bps} /><button className="danger wide" onClick={cancel}><X size={14} /> Cancel</button></>}
    {note && <p className="s ctr">{note}</p>}</Shell>);
  return (<Shell tab="recv"><div className="state"><span className="bubble"><Loader2 size={30} className="spin" /></span><h3>Connecting…</h3><p className="s">Please wait while we establish a secure connection.<br />The sender needs to approve this device.</p>
    <div className="stepper">{["Scan QR", "Connect", "Ready"].map((t, i) => <span key={t} className={i <= stage ? "dn" : ""}><i>{i < stage || i === 0 ? <Check size={12} /> : null}</i>{t}</span>)}</div></div></Shell>);
}
