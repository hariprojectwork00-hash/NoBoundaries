const API = (import.meta.env.VITE_API_BASE as string | undefined) ?? "";   // e.g. https://your-api.onrender.com
const WS = (import.meta.env.VITE_WS_BASE as string | undefined) ?? `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`;
export const api = (path: string) => API + path;
export type Msg = { type: string; from?: string; data?: any };
export async function iceServers(): Promise<RTCIceServer[]> { return (await (await fetch(api("/api/ice"))).json()).iceServers; }
export function openSignal(sid: string, q: string, onMsg: (m: Msg) => void) {
  const ws = new WebSocket(`${WS}/ws/s/${sid}/?${q}`);
  ws.onmessage = e => onMsg(JSON.parse(e.data));
  const ready = new Promise<void>((res, rej) => { ws.onopen = () => res(); ws.onclose = () => rej(new Error("Session invalid or expired")); });
  return { ws, ready, send: (to: string, type: string, data?: any) => ws.send(JSON.stringify({ to, type, data })) };
}
