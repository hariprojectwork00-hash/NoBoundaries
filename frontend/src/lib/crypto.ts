export const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
export const newSecret = () => b64u(crypto.getRandomValues(new Uint8Array(32)));
export async function keyFrom(secret: string) {
  const base = await crypto.subtle.importKey("raw", unb64u(secret), "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(), info: new TextEncoder().encode("beam-v1") },
    base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
const nonce = (b: number, f: number, i: number) => { const n = new Uint8Array(12), v = new DataView(n.buffer); v.setUint16(0, b); v.setUint16(2, f); v.setBigUint64(4, BigInt(i)); return n; };  // batch, file, chunk: never reused
export const seal = (k: CryptoKey, b: number, f: number, i: number, d: ArrayBuffer) => crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce(b, f, i) }, k, d);
export const unseal = (k: CryptoKey, b: number, f: number, i: number, d: ArrayBuffer) => crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce(b, f, i) }, k, d);
