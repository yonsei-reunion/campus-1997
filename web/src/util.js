// Small helpers shared by the game modules.
import * as THREE from 'three';
import { GAME_LIST } from './games.js';
import { diedFrom } from './loaddiag.js';

export const $ = (s) => document.querySelector(s);

// every asset URL carries its file's content hash (vite.config.js assetHashes), so a new deploy never mixes with cached
// old files and a file that did not change keeps its URL (and its place in the browser's cache and public/sw.js's). A
// file the build did not hash carries the build number. A PNG or JPG with a WebP copy (tools/webp_textures.py) comes as that.
export const BUILD = __BUILD__;
const ASSETS = __ASSETS__;
export function versioned(url) {
  if (BUILD === 'dev') return url;
  const q = url.indexOf('?');
  let path = q < 0 ? url : url.slice(0, q);
  const h = ASSETS[path.replace(/^\.\//, '')];
  if (h?.endsWith(':webp')) path = path.slice(0, -4) + '.webp';
  const rest = q < 0 ? '' : url.slice(q + 1) + '&';
  return `${path}?${rest}v=${h ? h.split(':')[0] : BUILD}`;
}

// The service worker (public/sw.js) keeps the versioned files, so a return visit takes from the disk what this deploy
// did not change. Not under vite's dev server, whose files carry no version.
if (BUILD !== 'dev' && 'serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* (private windows, blocked storage) */ });
}

// GitHub Pages caches play.html for 10 minutes, and play.html is what names this deploy's script. So a visit just
// after a deploy (or a cached page) can run the old game. On load, ask the server (no-store) which script the page names;
// if it is not the one running, reload once for it (the sessionStorage mark keeps a stale CDN edge from looping).
// newerDeploy(): that script's URL when it is not the one running (else null). A page left open over a deploy finds its
// lazy parts (실내 · 미니 게임: each imports main-<hash>.js, so every deploy renames them) gone from the server.
const MINE = BUILD !== 'dev' && /^https?:$/.test(location.protocol)
  ? document.querySelector('script[type="module"][src*="main-"]')?.getAttribute('src') ?? null : null;
export async function newerDeploy() {
  if (!MINE) return null;
  try {
    const r = await fetch(`./play.html?fresh=${Date.now()}`, { cache: 'no-store' });
    const now = r.ok ? (await r.text()).match(/src="([^"]*main-[^"]+\.js)"/)?.[1] : null;
    return now && now !== MINE ? now : null;
  } catch { return null; }   // (offline: the page as it is)
}
if (MINE) {
  newerDeploy().then((now) => {
    if (!now) return;
    try { if (sessionStorage.getItem('y97-reload') === now) return; sessionStorage.setItem('y97-reload', now); } catch { return; }
    location.reload();
  });
}

// Phones / tablets: no shadow maps, smaller textures, fewer people, touch controls and touch help texts.
// ?touch in the URL forces it (testing the phone layout on a desktop browser).
export const MOBILE = matchMedia('(pointer: coarse)').matches || /[?&]touch\b/.test(location.search);

// A phone's copy of a big texture (tools/mobile_textures.py), when there is one no larger than `max`, the size the phone
// shrinks that texture to anyway: the phone then downloads only what it uploads.
const PHONE = __PHONE__;
// one download for a file that several parts read (the ground maps: the terrain's textures and the CPU copies that
// grass, falling leaves, footsteps and the map read from them). They asked at the same time and each fetched it whole
// (about 1.6 MB twice). The blob stays 30 s after it came, for a reader that asks a little later.
const blobs = new Map();
export function sharedBlob(url) {
  let p = blobs.get(url);
  if (!p) {
    p = fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.blob(); });
    blobs.set(url, p);
    p.then(() => setTimeout(() => blobs.delete(url), 30000), () => blobs.delete(url));
  }
  return p;
}

// a phone takes the smallest copy there is (the normal and roughness maps have one at 512 besides the 1024 one)
export function phoneCopy(url, max) {
  const c = MOBILE && PHONE[url.replace(/^\.\//, '')]?.at(-1);
  return c && c[1] <= max ? c[0] : url;
}
// what a desktop shows first while the full image still comes (null: the full image straight away): the largest copy
// of a colour map or the sky (a source with only a 512 copy: none); of a normal or roughness map its smallest copy, as
// a phone's (512: 3.3 MB less for the loading screen, 2026-12-04; the title card's view is too far off to tell).
// Which of them the full image then replaces: materials.js lastUrl
const RELIEF = /\/(nor|rough)\.jpg$/;
export function smallCopy(url) {
  const cs = PHONE[url.replace(/^\.\//, '')];
  if (!cs) return null;
  if (RELIEF.test(url)) return cs.at(-1)[0];
  return cs[0][1] >= 1024 ? cs[0][0] : null;
}
document.documentElement.classList.toggle('touch', MOBILE);

// A phone short of memory gets the game with smaller textures (materials.js liteMax), the halls' cells round the view
// alone and the town once the walk is under way (main.js LITE_REACH, LITE_TOWN). An iPhone with 4 GB had its page
// closed by the browser at 「그림자를 드리우는 중」, twice, and then 「A problem repeatedly occurred」 (iPhone 13 on iOS 15
// and 18, real devices, 2026-12-16; one with 6 GB loads). With all of this, and its shaders compiled a few at a time
// (SERIAL below), an iPhone 13 loads and walks; with the full game it loads too, and its page is closed some 40 s
// later, once every hall is in (TECH_NOTE.md 「4 GB 아이폰」).
// A browser does not say how much memory an iPhone has, so:
//   - a load of this tab that died under the page, or the game itself once it was all in (loading.js keeps the
//     record; the browser opens the page again by itself, and this is that load): on from now, and at later visits
//     (localStorage y97-lite)
//   - an iPhone whose screen is 320, 375, 390 or 414 points wide: every model of the other three widths has 4 GB or
//     less, and of those 390 wide the iPhone 12 · 13 have (the 6 GB 12 Pro · 13 Pro · 14 and the 16e are that wide
//     too, and get this with them: the full game closed the 13's page on its first visit, which costs more than
//     textures at 512 on a screen that narrow)
//   - ?lite in the URL, ?lite=0 for the full game whatever the rules say
// (what the address asks for, after ? or after #: a device testing service may drop one of them)
const ASKED = `&${location.search.slice(1)}&${location.hash.slice(1)}&`;
function liteMode() {
  if (!MOBILE) return false;
  const asked = /&lite(?:=([^&]*))?&/.exec(ASKED);
  if (asked) return asked[1] !== '0';
  let rec = null;
  try { rec = sessionStorage.getItem('y97-load'); } catch { /* blocked */ }
  if (diedFrom(rec, Date.now())) safeSet('y97-lite', '1');
  if (safeGet('y97-lite') === '1') return true;
  return /iPhone|iPod/.test(navigator.userAgent) && [320, 375, 390, 414].includes(Math.min(screen.width, screen.height));
}
export const LITE = liteMode();
// For finding on a real phone what its memory goes to (TECH_NOTE.md 「4 GB 아이폰」), not for playing: ?lite&skip=a,b
// leaves out   portraits  the title card's pictures of the heroes (their own WebGL context, characters.js portraits)
//              post       the full-screen passes (the scene drawn straight to the screen)
//              bitmaps    a texture's image once it is on the GPU (materials.js upload; those a pack is drawn from stay)
//              stream     the halls' cells that come after the loading screen (and with them the late textures)
//              late       the late textures alone (materials.js upgradeTextures)
//              parallel   the shaders all compiled at once in the background (KHR_parallel_shader_compile): a few
//                         at a time instead, each waited for (warmup.js compileInSlices)
//              ktx        the GPU-compressed copies of the textures (materials.js ktxCopy): the images as before
//              far        the cells' stand-ins made already (chunks.js liteFar): no hall past the cells' reach
//              first      the small copies the loading screen takes first (FIRST_COPIES): the big files as before
//              lean       a phone's one full-screen pass (post.js LEAN): the ambient occlusion and the passes as before
//              envsh      the light of the sky on a phone's ground as nine numbers (env.js readEnv): read from its map as before
//              cover      what 신촌's houses hide of the campus left out (towncover.js): all drawn as before
export const SKIP = new Set((/&skip=([^&]*)&/.exec(ASKED)?.[1] ?? '').split(',').filter(Boolean));
// What the loading screen downloads in place of the baked sun map and the environment light (tools/first_textures.py;
// bakedshadow.js, env.js)
export const FIRST_COPIES = SKIP.has('first') ? {} : __FIRST_COPIES__;
// The shaders a few at a time, each waited for (warmup.js compileInSlices), where the browser could compile them all
// at once in the background (three's compileAsync on KHR_parallel_shader_compile): on an iPhone and an iPad. An
// iPhone 13 (4 GB, iOS 17.5, a real device, 2026-12-16) lost its WebGL context within seconds of every such compile
// (the loading screen's at 80 %, a late cell's at the first step of a walk) with 90 to 330 MB asked of the GPU, five
// runs of five, and its page was closed after; a few at a time it loaded and walked, three of three, with nothing
// else changed. &parallel in the address asks for the old way there.
const APPLE_TOUCH = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
export const SERIAL = SKIP.has('parallel') || (APPLE_TOUCH && !/&parallel&/.test(ASKED));
// ... and &gpulog counts what the game's WebGL context asks the GPU for (gpulog.js): on the note of a load that died
// and on the card of a lost context (loading.js, warmup.js), and window.__gpu
export const GPULOG = /&gpulog&/.test(ASKED);
// ... and &devtest=<trial> has the page try itself and write what came of it on the screen (devtest.js)
export const DEVTEST = /&devtest=/.test(ASKED);
// ... and &hog=gpu | buf | cpu takes more memory step by step, to find where a phone gives up (gpulog.js hog)
export const HOG = GPULOG ? /&hog=([^&]*)&/.exec(ASKED)?.[1] ?? '' : '';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// localStorage can throw (private mode, blocked site data)
export function safeGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
export function safeSet(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } }

// the mini games' own addresses (./?game=<key>, main.js), for sharing: the page opens on that game's start card (who,
// which view, which season, and go). While one is under way the address bar says it (src/nav.js)
export const GAMES = Object.fromEntries(GAME_LIST.map(([k, name]) => [k, name]));   // (key → 이름: src/games.js)
export const gameUrl = (key = 'shoot') => `${location.origin}${location.pathname}?game=${key}`;
// put text on the clipboard: the Clipboard API, or (plain http, an old browser) a hidden field's selection. True when
// it worked
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* not allowed here */ }
  const t = document.createElement('textarea');
  t.value = text; t.setAttribute('readonly', '');
  t.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
  document.body.appendChild(t);
  t.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  t.remove();
  return ok;
}
// a copy button: copies what text() gives and says so on the button for a moment (or that it could not)
export function copyButton(btn, text, fail = '복사하지 못했어요 · 주소를 길게 눌러 복사하세요') {
  const label = btn.textContent;
  btn.addEventListener('click', async (e) => {
    e.stopPropagation();
    const ok = await copyText(text());
    btn.textContent = ok ? '복사했어요!' : fail;
    btn.classList.toggle('done', ok);
    clearTimeout(btn._t);
    btn._t = setTimeout(() => { btn.textContent = label; btn.classList.remove('done'); }, ok ? 1600 : 4000);
  });
}

// seeded PRNG: the same campus every visit (src/prng.js)
export { mulberry32 as mulberry } from './prng.js';

// {key: number of items} for a list, keyed by keyFn
export function countBy(list, keyFn) {
  const out = {};
  list.forEach((v, i) => { const k = keyFn(v, i); out[k] = (out[k] || 0) + 1; });
  return out;
}

export function polylineLength(pts) {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return L;
}

// closest point to (x, y) on the segment a-b: [qx, qy, distance]
export function closestOnSegment(x, y, ax, ay, bx, by) {
  const ex = bx - ax, ey = by - ay;
  const t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1), 0, 1);
  const qx = ax + ex * t, qy = ay + ey * t;
  return [qx, qy, Math.hypot(x - qx, y - qy)];
}

// instance matrix for an object standing at campus (x, y) on height h, turned by rot about the vertical
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
export function placeMatrix(out, x, h, y, rot = 0, scale = 1) {
  _p.set(x, h, -y);
  _q.setFromAxisAngle(UP, rot);
  if (typeof scale === 'number') _s.setScalar(scale); else _s.copy(scale);
  return out.compose(_p, _q, _s);
}
