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

// A page that will not come back gives its WebGL context up as it goes: Safari takes its time over the memory of a page it
// threw away, and ten games opened one straight after another closed the tab at the tenth (iPhone 13). A page that is
// kept (persisted: the back button brings it as it was) keeps its own.
export function letGo(e, renderer) {
  if (e.persisted || !renderer) return false;
  renderer.setAnimationLoop?.(null);
  renderer.getContext().getExtension('WEBGL_lose_context')?.loseContext();
  return true;
}
