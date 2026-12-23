// The first game page of a Safari that has no service worker yet, loaded once more under it (onepage.js says why).
const MARK = 'y97-unkept', SOON = 4000;     // (later than this the player is already waiting for the game itself: let it be)

export const isWebKit = (ua) => /AppleWebKit/.test(ua) && !/Chrome\//.test(ua);

export async function askAgain({ nav = navigator, loc = location, store = () => sessionStorage, now = () => performance.now() } = {}) {
  const sw = nav.serviceWorker;
  if (!sw || !isWebKit(nav.userAgent) || !/^https?:$/.test(loc.protocol) || sw.controller) return false;
  try {
    if (store().getItem(MARK)) return false;           // (once a tab: a worker that never takes the page must not loop it)
    await sw.register('./sw.js');
    if (!sw.controller) await new Promise((done) => { sw.addEventListener('controllerchange', done, { once: true }); });
    if (now() > SOON) return false;
    store().setItem(MARK, '1');
  } catch { return false; }                            // (a private window, blocked storage)
  loc.reload();
  return true;
}

// A game lets go of what is big as it is left: its WebGL context, its workers and the arrays of its models. The browser throws the
// page away late or in part: Chrome's next game runs in the same process, and a page dropped from the back button's
// memory (onepage.js) still held its 220 MB of arrays there after a forced collection (headless Chromium). Ten games
// opened one straight after another closed the tab at the tenth, on an iPhone 13 and a Galaxy S23. On a computer a page
// that is kept (persisted: the back button brings it as it was) keeps its own; on a phone it goes too, and the page
// loads itself anew if it does come back. Returns whether it did (the bytes given back, if it can say).
export function letGo(e, renderer, { phone = false, scene, mats, workers = [] } = {}) {
  if (!renderer || (e.persisted && !phone)) return false;
  renderer.setAnimationLoop?.(null);
  renderer.getContext().getExtension('WEBGL_lose_context')?.loseContext();
  for (const w of [...workers]) w.terminate();
  return scene ? emptied(scene, mats) || true : true;
}

// (before Chrome 114 and Safari 17.4: into a copy nobody holds, which any collection takes)
const giveUp = (b) => { if (b.transfer) b.transfer(0); else structuredClone(b, { transfer: [b] }); };

// The arrays of everything under `scene` and of the materials `mats` given back at once, without waiting for a collection: a buffer that is
// transferred leaves its old arrays empty. Returns how many bytes.
export function emptied(scene, mats = []) {
  const bufs = new Set(), seen = new Set();
  const take = (a) => { const b = a?.buffer ?? a; if (b instanceof ArrayBuffer) bufs.add(b); };
  const texture = (t) => {
    if (seen.has(t)) return;
    seen.add(t);
    for (const m of t.mipmaps ?? []) take(m?.data);
    take(t.image?.data);
    if (typeof ImageBitmap !== 'undefined' && t.image instanceof ImageBitmap) t.image.close();
    if (typeof HTMLCanvasElement !== 'undefined' && t.image instanceof HTMLCanvasElement) t.image.width = t.image.height = 0;
  };
  const material = (m) => {
    if (!m || seen.has(m)) return;
    seen.add(m);
    for (const v of Object.values(m)) if (v?.isTexture) texture(v);
  };
  scene.traverse((o) => {
    take(o.instanceMatrix?.array); take(o.instanceColor?.array);
    const g = o.geometry;
    if (g && !seen.has(g)) {
      seen.add(g);
      for (const a of [g.index, ...Object.values(g.attributes ?? {}), ...Object.values(g.morphAttributes ?? {}).flat()]) take((a?.data ?? a)?.array);
      for (const r of g.boundsTree?._roots ?? []) take(r);
    }
    for (const m of [o.material].flat()) material(m);
  });
  for (const m of mats) material(m);
  let bytes = 0;
  for (const b of bufs) {
    const n = b.byteLength;
    try { giveUp(b); bytes += n; } catch { /* WebAssembly's own memory */ }
  }
  return bytes;
}
