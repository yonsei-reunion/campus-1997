// 전체 순위에서 브라우저(rank.js)와 Worker(notes-worker/src/rank.js)가 주고받는 형식. 두 쪽이 이 파일 하나를 읽어,
// 한쪽만 고쳐져 모든 판이 「올릴 수 없는 판」이 되는 일이 없게 한다. 형식을 바꾸면 이미 열린 판(열쇠 3시간)이
// 깨지므로 바꿀 때는 AAD 의 판 번호(v1)를 올린다.
//
//   판 열쇠   base64url(JSON { v, sid, b, t0, seed }) + '.' + 서명(Worker 의 HMAC). 브라우저는 몸만 읽는다
//   해시 사슬 h₀ = sha256(sid), hₖ = sha256(`${hₖ₋₁}|${JSON.stringify(그 박동까지 새로 쌓인 줄)}`)
//   봉투      브라우저의 일회용 ECDH(P-256) 키 × 서버 키 → HKDF-SHA256(salt: 일회용 공개 키, info: AAD)
//             → AES-GCM(additionalData: AAD). { e: 일회용 공개 키, iv, c } 모두 base64url
import { b64url, unb64url, sha256Hex } from './bytes.js';
import { sqlString } from './dolt.js';
import { TOP } from './rankrules.js';

export const AAD = new TextEncoder().encode('y97-rank-v1');
const ECDH = { name: 'ECDH', namedCurve: 'P-256' };
const enc = new TextEncoder(), dec = new TextDecoder();

// ---------------------------------------------------------------- the ticket's body (unsigned: the Worker checks the signature)
export function ticketBody(ticket) {
  try { return JSON.parse(dec.decode(unb64url(String(ticket).split('.')[0]))); } catch { return null; }
}

// ---------------------------------------------------------------- the hash chain over the log
export const chainStart = (sid) => sha256Hex(sid);
export const chainNext = (h, lines) => sha256Hex(`${h}|${JSON.stringify(lines)}`);

// ---------------------------------------------------------------- the envelope
// the AES key both sides reach from the ECDH bits and the one-off public key
async function envelopeKey(bits, epub, usage) {
  const hk = await crypto.subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: epub, info: AAD }, hk, { name: 'AES-GCM', length: 256 }, false, [usage]);
}

// (browser) obj sealed for the server's public key pub (raw, base64url)
export async function seal(obj, pub) {
  const theirs = await crypto.subtle.importKey('raw', unb64url(pub), ECDH, false, []);
  const mine = await crypto.subtle.generateKey(ECDH, true, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'ECDH', public: theirs }, mine.privateKey, 256);
  const epub = new Uint8Array(await crypto.subtle.exportKey('raw', mine.publicKey));
  const key = await envelopeKey(bits, epub, 'encrypt');
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: AAD }, key, enc.encode(JSON.stringify(obj)));
  return { e: b64url(epub), iv: b64url(iv), c: b64url(c) };
}

// (Worker) the envelope opened with the server's private ECDH key; throws when it is not one
export async function unseal(priv, { e, iv, c } = {}, maxLength = 1_500_000) {
  if (typeof e !== 'string' || typeof iv !== 'string' || typeof c !== 'string' || c.length > maxLength) throw new Error('봉투 형식');
  const epub = unb64url(e);
  const theirs = await crypto.subtle.importKey('raw', epub, ECDH, false, []);
  const bits = await crypto.subtle.deriveBits({ name: 'ECDH', public: theirs }, priv, 256);
  const key = await envelopeKey(bits, epub, 'decrypt');
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64url(iv), additionalData: AAD }, key, unb64url(c));
  return JSON.parse(dec.decode(plain));
}

// ---------------------------------------------------------------- the board's TOP rows in DoltHub (table scores)
// ties: the earlier first. The browser reads it to show a board, the Worker to place a new round
export const topQuery = (board) => `SELECT sid, name, sort, value, detail, hero, created_at FROM scores WHERE board = ${sqlString(board)} ORDER BY sort, created_at LIMIT ${TOP}`;
