import { seal, unseal } from "./crypto";
export const CHUNK = 64 * 1024;           // larger messages = less per-chunk overhead (16 KB was the most conservative)
const HIGH = 8 * 1024 * 1024, LOW = 2 * 1024 * 1024;
export type Ctrl = { paused: boolean; cancel: boolean; superseded: boolean; wake?: () => void };
export const newCtrl = (): Ctrl => ({ paused: false, cancel: false, superseded: false });

export async function sendFiles(dc: RTCDataChannel, files: File[], key: CryptoKey, onProgress: (sent: number, total: number, bps: number) => void, ctrl: Ctrl, from = { f: 0, off: 0 }, batch = 0) {
  const total = files.reduce((a, f) => a + f.size, 0); let sent = from.off;
  for (let k = 0; k < from.f; k++) sent += files[k].size;
  const base = sent, t0 = performance.now(); let lastUi = 0; dc.bufferedAmountLowThreshold = LOW;
  for (let f = from.f; f < files.length; f++) {
    const file = files[f];
    for (let off = f === from.f ? from.off : 0, i = off / CHUNK; off < file.size; off += CHUNK, i++) {
      while (ctrl.paused && !ctrl.cancel) await new Promise<void>(r => { ctrl.wake = r; });
      if (dc.bufferedAmount > HIGH) await new Promise<void>(r => { dc.onbufferedamountlow = () => { dc.onbufferedamountlow = null; r(); }; dc.addEventListener("close", () => r(), { once: true }); });
      if (ctrl.cancel) throw new Error("Cancelled");
      if (dc.readyState !== "open") throw new Error("Connection lost");
      const buf = await file.slice(off, off + CHUNK).arrayBuffer();   // one chunk in memory at a time
      dc.send(await seal(key, batch, f, i, buf));
      sent += buf.byteLength; const now = performance.now();
      if (now - lastUi > 150 || sent >= total) { lastUi = now; onProgress(sent, total, (sent - base) / ((now - t0) / 1000 || 1)); }   // throttle UI updates
    }
    dc.send(JSON.stringify({ t: "eof", f }));
  }
  dc.send(JSON.stringify({ t: "done" }));
}

type Meta = { name: string; size: number };
type CB = { progress: (got: number, total: number, bps: number) => void; done: () => void; error: (e: string) => void; cancelled: () => void; manifest: (m: any) => void };
/** Receiver state survives reconnects: attach() a new channel and continue from pos(). */
export function createReceiver(files: Meta[], key: CryptoKey, dir: any | null, cb: CB, batch = 0) {
  const total = files.reduce((a, f) => a + f.size, 0), t0 = performance.now();
  const st = { cur: 0, idx: 0, written: 0, got: 0, writer: null as any, parts: [] as BlobPart[] };
  let chain = Promise.resolve(), lastUi = 0;
  const close = async () => {
    if (st.writer) { await st.writer.close(); st.writer = null; }
    else { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(st.parts)); a.download = files[st.cur].name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
  };
  const handle = async (d: any) => {
    if (typeof d === "string") {
      const m = JSON.parse(d);
      if (m.t === "eof") { if (st.written !== files[st.cur].size) throw new Error("Size mismatch"); await close(); st.cur++; st.idx = 0; st.written = 0; st.parts = []; }
      if (m.t === "done") cb.done();
      if (m.t === "cancel") cb.cancelled();
      if (m.t === "manifest") cb.manifest(m);       // sender added more files
      return;
    }
    if (dir && !st.writer) st.writer = await (await dir.getFileHandle(files[st.cur].name, { create: true })).createWritable();
    const plain = await unseal(key, batch, st.cur, st.idx++, d);             // throws if tampered/out of order
    st.written += plain.byteLength; st.got += plain.byteLength;
    if (st.writer) await st.writer.write(plain); else st.parts.push(plain);
    const now = performance.now();
    if (now - lastUi > 150 || st.got >= total) { lastUi = now; cb.progress(st.got, total, st.got / ((now - t0) / 1000 || 1)); }
  };
  return {
    attach(dc: RTCDataChannel) { dc.binaryType = "arraybuffer"; dc.onmessage = e => { chain = chain.then(() => handle(e.data)).catch(err => cb.error(String(err.message || err))); }; },
    async pos() { await chain; st.idx = st.written / CHUNK; return { f: st.cur, off: st.written }; },
  };
}
