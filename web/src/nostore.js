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
