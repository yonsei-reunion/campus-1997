// What a load that did not end is told by (loading.js): the device as the user agent names it, and whether the last
// load of this tab died under the page. Nothing of the page is read here (test/loaddiag.test.js).

// 「iPhone iOS 17.5 · 카카오톡」: the device, its system's version, the browser (an app's own browser by the app's name)
const BROWSERS = [[/KAKAOTALK/i, '카카오톡'], [/NAVER\(inapp/i, '네이버 앱'], [/Instagram/i, '인스타그램'], [/FBAN|FBAV/, '페이스북'], [/ Line\//, '라인'],
  [/SamsungBrowser\/(\d+)/, '삼성 인터넷'], [/CriOS\/(\d+)/, 'Chrome'], [/FxiOS\/(\d+)/, 'Firefox'], [/EdgiOS\/(\d+)/, 'Edge'], [/Edg\/(\d+)/, 'Edge'],
  [/Firefox\/(\d+)/, 'Firefox'], [/Chrome\/(\d+)/, 'Chrome'], [/Version\/(\d+(?:\.\d+)?).*Safari/, 'Safari']];
export function deviceOf(ua = '') {
  const ios = /(iPhone|iPad|iPod).*? OS (\d+)[_.](\d+)/.exec(ua), android = /Android (\d+(?:\.\d+)?)/.exec(ua);
  const sys = ios ? `${ios[1]} iOS ${ios[2]}.${ios[3]}` : android ? `Android ${android[1]}`
    : /Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '';   // (Mac: an iPad asking for the desktop site too)
  let browser = ios ? '앱 안 브라우저' : '';        // (an iPhone app's own view names no browser)
  for (const [re, name] of BROWSERS) {
    const m = re.exec(ua);
    if (m) { browser = m[1] ? `${name} ${m[1]}` : name; break; }
  }
  return [sys, browser].filter(Boolean).join(' · ');
}

// The record a load keeps while it runs (loading.js, sessionStorage): { t: when it was last written (ms), stage: the
// line under the bar, step: steps done, tex: textures in / asked for, gpu: gpulog.js's line when it counts, n: loads
// of this tab that died in a row }. Found at the start of a load, not
// older than DIED_MS, it says that the load before began and never ended, though the page did not leave by itself:
// the browser closed the page under it and opened it again. → { stage, step, tex, n } of the load that died (n:
// counted with it), or null.
// The game keeps the record on while it is played (live: 1, written every few seconds): the page was closed under the
// game, not under its loading screen. Such a record counts for LIVE_MS only: the browser opens the page again at once.
export const DIED_MS = 10 * 60000, LIVE_MS = 60000;
export function diedFrom(text, now) {
  let r;
  try { r = JSON.parse(text); } catch { return null; }
  if (!r || typeof r.t !== 'number') return null;
  const live = r.live === 1;
  if (now - r.t > (live ? LIVE_MS : DIED_MS) || now < r.t) return null;
  return { stage: String(r.stage ?? ''), step: +r.step || 0, tex: typeof r.tex === 'string' ? r.tex : '',
    gpu: typeof r.gpu === 'string' ? r.gpu : '', n: (+r.n || 0) + 1, live };
}
