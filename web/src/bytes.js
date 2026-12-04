// 바이트 ↔ 글: base64url(패딩 없음) · 16진수 · SHA-256. 브라우저(rank.js)와 Worker(notes-worker: rank.js · live.js)가
// 함께 읽는다. 가져오는 것이 없다(Web Crypto 와 btoa · atob 만: 브라우저 · Worker · Node 18+ 에 다 있음).
const enc = new TextEncoder();

export const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64url = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
export const b64urlJSON = (o) => b64url(enc.encode(JSON.stringify(o)));
export const hex = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
export const sha256Hex = async (s) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
