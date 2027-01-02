// One game in the browser's memory at a time. A page left for another address is kept whole for the back button
// (bfcache): its heap and its WebGL context, 440 MB asked of the GPU alone. On a Galaxy S23 four of them were kept and
// the fifth load closed the tab (docs/tech/성능.md 「잇따라 열 때 닫히는 탭」). A kept page that is sent a message on a channel it
// listens to is thrown away by Chrome, so a game that starts says so: the games left behind go, and until then one
// step back still brings the last of them as it was. A game open in another tab hears it too and does nothing.
// Letting the context alone go at pagehide was not enough (the sixth load closed the tab); the thrown away page still held
// its arrays, so a phone's game empties them itself as it goes (nostore.js letGo).
//
// Safari does not heed the channel (iPhone 13, iOS 17: nor a frame, WebRTC or an open database transaction; the second
// game in a tab was closed while it loaded). It does not keep a page whose own answer said no-store, and GitHub Pages
// cannot say so: the service worker does (public/sw.js). The very first game on a phone was asked for before there was a
// worker, so on Safari it is asked for once more as soon as the worker has the page, a moment after it opened.
import { askAgain, letGo } from './nostore.js';

if (typeof BroadcastChannel === 'function') {
  const line = new BroadcastChannel('y97-game');
  line.onmessage = () => {};           // (a listener: without one the message is not delivered, and the page stays)
  line.postMessage('start');
  window.__onepage = line;             // (held: a channel nobody holds may be collected)
}

if (__BUILD__ !== 'dev') askAgain();
// (the page's workers, the decoders' WebAssembly memory in them: known here because this module is the first to run)
const workers = new Set();
if (typeof Worker === 'function') {
  window.Worker = class extends Worker {
    constructor(...a) { super(...a); workers.add(this); }
    terminate() { workers.delete(this); super.terminate(); }
  };
}
let gone = false;
addEventListener('pagehide', (e) => {
  const Y = window.__y97;
  gone = window.__letgo = letGo(e, Y?.renderer, { phone: Y?.mobile, scene: Y?.scene, mats: Y?.lib?.mats?.values(), workers });
});
addEventListener('pageshow', (e) => { if (e.persisted && gone) location.reload(); });
