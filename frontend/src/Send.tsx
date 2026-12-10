import { useRef, useState, DragEvent } from "react";
import { QRCodeSVG } from "qrcode.react";
import { UploadCloud, X, QrCode, Lock, Clock, Laptop, Smartphone, ArrowLeftRight, Pause, Play, Check, AlertCircle, FileText } from "lucide-react";
import { keyFrom, newSecret } from "./lib/crypto";
import { api, iceServers, openSignal } from "./lib/signal";
import { Ctrl, newCtrl, sendFiles } from "./lib/transfer";
import { Shell, Progress, fmt, deviceName } from "./ui";
type P = { state: string; pct: number; bps: number; sent: number; total: number; name: string };
const blank: P = { state: "", pct: 0, bps: 0, sent: 0, total: 0, name: "Device" };
const live = (s: string) => /^(sending|paused|resuming|connected)/.test(s);

export default function Send() {
  const [files, setFiles] = useState<File[]>([]); const [url, setUrl] = useState(""); const [left, setLeft] = useState(0); const [drag, setDrag] = useState(false);
  const [pending, setPending] = useState<{ pid: string; rid: string }[]>([]); const [peers, setPeers] = useState<Record<string, P>>({}); const [err, setErr] = useState("");
  const pcs = useRef<Record<string, RTCPeerConnection>>({}), ctrls = useRef<Record<string, Ctrl>>({}), dcs = useRef<Record<string, RTCDataChannel>>({});
  const ridOf = useRef<Record<string, string>>({}), pidOf = useRef<Record<string, string>>({}), known = useRef(new Set<string>()), finished = useRef(new Set<string>());
  const queued = useRef<Record<string, RTCIceCandidateInit[]>>({}), filesOf = useRef<Record<string, File[]>>({}), batchOf = useRef<Record<string, number>>({}), more = useRef<HTMLInputElement>(null), moreRid = useRef("");
  const sig = useRef<any>(null), keyRef = useRef<CryptoKey>(), filesRef = useRef<File[]>([]), timer = useRef<number>(), picker = useRef<HTMLInputElement>(null);
  const upd = (rid: string, v: Partial<P>) => setPeers(p => ({ ...p, [rid]: { ...(p[rid] ?? blank), ...v } }));
  const total = files.reduce((a, f) => a + f.size, 0), expired = url && left <= 0 && !Object.keys(peers).length && !pending.length;
  const add = (l: FileList | null) => l && setFiles(f => [...f, ...Array.from(l)]);
  const onDrop = (e: DragEvent) => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); };

  async function start() {
    try {
      filesRef.current = files; const secret = newSecret(); keyRef.current = await keyFrom(secret);
      const s = await (await fetch(api("/api/sessions"), { method: "POST" })).json();
      setUrl(`${location.origin}/r/${s.id}#${secret}`); setLeft(s.ttl);
      timer.current = window.setInterval(() => setLeft(x => Math.max(0, x - 1)), 1000);
      const sg = openSignal(s.id, `role=s&token=${s.token}`, async m => {
        if (m.type === "joined") { const rid = (m as any).rid || m.from!; if (known.current.has(rid)) approve(m.from!, rid); else setPending(p => [...p, { pid: m.from!, rid }]); }
        if (m.type === "answer") { const pc = pcs.current[m.from!]; await pc?.setRemoteDescription(m.data); for (const c of queued.current[m.from!] || []) await pc?.addIceCandidate(c).catch(() => {}); queued.current[m.from!] = []; }
        if (m.type === "ice") { const pc = pcs.current[m.from!]; if (pc?.remoteDescription) await pc.addIceCandidate(m.data).catch(() => {}); else (queued.current[m.from!] ??= []).push(m.data); }
        if (m.type === "left") { setPending(p => p.filter(x => x.pid !== m.from)); const rid = ridOf.current[m.from!]; if (rid && pidOf.current[rid] === m.from && !finished.current.has(rid)) upd(rid, { state: "Receiver disconnected. Waiting for it to reconnect…" }); }
      });
      sig.current = sg; await sg.ready;
    } catch (e: any) { setErr(e.message); }
  }
  async function approve(pid: string, rid: string) {
    setPending(p => p.filter(x => x.pid !== pid)); known.current.add(rid);
    sig.current.ws.send(JSON.stringify({ type: "paired" }));   // server stops the 10-minute expiry
    const old = ctrls.current[rid]; if (old) { old.superseded = true; old.cancel = true; old.wake?.(); }
    pcs.current[pidOf.current[rid]]?.close();
    ridOf.current[pid] = rid; pidOf.current[rid] = pid; const ctrl = newCtrl(); ctrls.current[rid] = ctrl; upd(rid, { state: "connecting", total });
    filesOf.current[rid] ??= filesRef.current; batchOf.current[rid] ??= 0;
    const forceRelay = new URLSearchParams(location.search).has("relay");   // /send?relay=1 : test that the TURN relay works
    const pc = new RTCPeerConnection({ iceServers: await iceServers(), iceTransportPolicy: forceRelay ? "relay" : "all" }); pcs.current[pid] = pc;
    pc.onicecandidate = e => e.candidate && sig.current.send(pid, "ice", e.candidate);
    const dc = pc.createDataChannel("f"); dcs.current[rid] = dc;
    dc.onopen = () => dc.send(JSON.stringify({ t: "manifest", batch: batchOf.current[rid], files: filesOf.current[rid].map(f => ({ name: f.name, size: f.size })) }));
    dc.onmessage = async e => {
      const m = JSON.parse(e.data);
      if (m.t === "decline") { known.current.delete(rid); return upd(rid, { state: "declined" }); }
      if (m.t === "accept") {
        upd(rid, { state: m.off || m.f ? "resuming" : "sending", name: m.device || "Device" });
        const cc = ctrls.current[rid]; try { await sendFiles(dc, filesOf.current[rid], keyRef.current!, (a, t, bps) => upd(rid, { pct: a / t * 100, bps, sent: a, total: t, state: cc.paused ? "paused" : "sending" }), cc, { f: m.f || 0, off: m.off || 0 }, batchOf.current[rid]); finished.current.add(rid); upd(rid, { state: "done", pct: 100 }); }
        catch (x: any) { if (!cc.superseded) upd(rid, { state: x.message === "Cancelled" ? "cancelled" : x.message + ". Waiting for the receiver to reconnect…" }); }
      }
    };
    pc.onconnectionstatechange = async () => { if (pc.connectionState === "failed" && !finished.current.has(rid)) upd(rid, { state: "Connection failed. These networks may need a relay (TURN) server." }); if (pc.connectionState === "connected" && !finished.current.has(rid)) { const st = await pc.getStats(); st.forEach(r => { if (r.type === "candidate-pair" && r.nominated) { const l: any = st.get(r.localCandidateId); upd(rid, { state: "connected (" + (l?.candidateType === "relay" ? "relayed" : "direct") + ")" }); } }); } };
    await pc.setLocalDescription(await pc.createOffer()); sig.current.send(pid, "offer", pc.localDescription);
  }
  const pause = (rid: string) => { ctrls.current[rid].paused = true; upd(rid, { state: "paused" }); };
  const resume = (rid: string) => { const c = ctrls.current[rid]; c.paused = false; c.wake?.(); upd(rid, { state: "sending" }); };
  const cancel = (rid: string) => { const c = ctrls.current[rid], dc = dcs.current[rid]; c.cancel = true; c.wake?.(); known.current.delete(rid); try { dc.send(JSON.stringify({ t: "cancel" })); } catch {} setTimeout(() => dc.close(), 300); upd(rid, { state: "cancelled" }); };
  function sendMore(list: FileList | null) {
    const rid = moreRid.current, dc = dcs.current[rid]; if (!list || !list.length || !rid) return;
    if (!dc || dc.readyState !== "open") return upd(rid, { state: "done" });
    const nf = Array.from(list); batchOf.current[rid] = (batchOf.current[rid] || 0) + 1; filesOf.current[rid] = nf; ctrls.current[rid] = newCtrl(); finished.current.delete(rid);
    upd(rid, { state: "Waiting for the receiver to accept the new files…", pct: 0, sent: 0, bps: 0, total: nf.reduce((a, f) => a + f.size, 0) });
    dc.send(JSON.stringify({ t: "manifest", batch: batchOf.current[rid], files: nf.map(f => ({ name: f.name, size: f.size })) }));
  }
  const endSession = () => { clearInterval(timer.current); sig.current?.ws.close(); Object.values(pcs.current).forEach(p => p.close()); location.href = "/send"; };

  if (expired) return (<Shell><div className="state"><span className="bubble"><Clock size={30} /></span><h3>Session Expired</h3><p className="s">This QR code has expired. Please generate a new one.</p><a className="btn blue" href="/send">Go Back</a></div></Shell>);
  return (<Shell tab={url ? undefined : "send"}>
    {!url && <>
      <div className={"drop" + (drag ? " over" : "")} onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={onDrop}>
        <UploadCloud size={44} color="#2563eb" /><h3>Drop your files here</h3><p className="s">or choose files from your device</p>
        <button className="blue" onClick={() => picker.current?.click()}>Select Files</button><input ref={picker} type="file" multiple hidden onChange={e => { add(e.target.files); e.target.value = ""; }} />
        <small className="s">Multiple files supported</small></div>
      {files.length > 0 && <><div className="split strong"><span>Selected Files ({files.length})</span><span>{fmt(total)}</span></div>
        <div className="flist">{files.map((f, i) => <div key={i} className="frow"><FileText size={22} color="#2563eb" /><b>{f.name}</b><span>{fmt(f.size)}</span><button className="x" aria-label="Remove" onClick={() => setFiles(a => a.filter((_, j) => j !== i))}><X size={14} /></button></div>)}</div></>}
      <button className="blue wide" disabled={!files.length} onClick={start}><QrCode size={16} /> Generate QR Code</button>
      <p className="ctr s"><Lock size={12} /> Secure · Direct · Private</p>{err && <p className="err">{err}</p>}</>}

    {url && <><input ref={more} type="file" multiple hidden onChange={e => { sendMore(e.target.files); e.target.value = ""; }} /><div className="ctr"><div className="qrwrap"><QRCodeSVG value={url} size={200} /></div>
      <p>Scan this QR code with your device<br />to connect and receive files.</p>
      {!Object.keys(peers).length && <p className="s"><Clock size={14} /> Expires in: <b>{String(Math.floor(left / 60)).padStart(2, "0")}:{String(left % 60).padStart(2, "0")}</b></p>}
      <details className="lnk"><summary>Or copy the link</summary><input readOnly value={url} onFocus={e => e.target.select()} /></details>
      <p className="s">Keep this page open until the transfer finishes.</p><button className="no wide" onClick={endSession}>Cancel Session</button></div>
      {pending.map(p => <div key={p.pid} className="card"><b>A device wants to receive your files.</b><div className="row"><button className="blue" onClick={() => approve(p.pid, p.rid)}>Approve</button><button className="no" onClick={() => setPending(x => x.filter(y => y.pid !== p.pid))}>Reject</button></div></div>)}
      {Object.entries(peers).map(([id, p]) => p.state === "done" ? (
        <div key={id} className="state card"><span className="bubble ok"><Check size={34} /></span><h3>Transfer Completed!</h3><p className="s">Your files were sent to {p.name}.</p><button className="blue" onClick={() => { moreRid.current = id; more.current?.click(); }}>Add more files</button><a className="s" href="/send">Start a new session</a></div>
      ) : (<div key={id} className="card"><div className="split"><b>Transfer</b>{live(p.state) && <span className="badge">Connected</span>}</div>
        <div className="devs"><span><Laptop size={30} />{deviceName()}</span><ArrowLeftRight size={20} /><span><Smartphone size={30} />{p.name}</span></div>
        {live(p.state) && p.total > 0 ? <><Progress pct={p.pct} sent={p.sent} total={p.total} bps={p.bps} />
          <div className="row">{p.state === "paused" ? <button className="blue" onClick={() => resume(id)}><Play size={14} /> Resume</button> : <button className="no" onClick={() => pause(id)}><Pause size={14} /> Pause</button>}<button className="danger" onClick={() => cancel(id)}><X size={14} /> Cancel</button></div></>
          : <p className={/cancel|declin|lost|disconn|failed/i.test(p.state) ? "err" : "s ctr"}>{/cancel|declin|lost|disconn|failed/i.test(p.state) && <AlertCircle size={14} />} {p.state === "connecting" ? "Connecting… please wait while we establish a secure connection." : p.state}</p>}</div>))}</>}
  </Shell>);
}
