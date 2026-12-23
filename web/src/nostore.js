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

// A game gives its WebGL context up as it goes: a browser takes its time over the memory of a page it threw away. Opened
// one straight after another, the tenth game closed the tab on an iPhone 13, and from the sixth on a Galaxy S23 took 15,
// 29, 46 s to load instead of 7. On a computer a page kept for the back button (persisted) keeps its own; on a phone it
// goes too, and the page asks for itself anew if it does come back.
export function letGo(e, renderer, phone = false) {
  if (!renderer || (e.persisted && !phone)) return false;
  renderer.setAnimationLoop?.(null);
  renderer.getContext().getExtension('WEBGL_lose_context')?.loseContext();
  return true;
}
