#!/usr/bin/env node
// BrowserStack Live(사람이 보는 실제 기기 화면)로 시험하기: Live 의 주소와 Chrome 확장에 그대로 넣을 순서를 만든다.
// 시험은 폰의 페이지가 스스로 돌리고 결과를 화면 위에 글로 남긴다(web/src/devtest.js, &devtest=…). 그래서 Live 에서는
// 주소를 열고, 기다리고, 화면을 읽기만 한다. Automate(bs.mjs)의 체험분이 떨어졌을 때 쓴다.
//
//   node .claude/skills/device-test/live.mjs s23 via:10                      주소 한 줄과 browser_batch 의 actions(JSON)
//   node .claude/skills/device-test/live.mjs iphone13 back:3 --tab 123        탭 번호를 채워 넣음
//   node .claude/skills/device-test/live.mjs s23 lanes                        이름 붙은 시험(아래 NAMED)
//   node .claude/skills/device-test/live.mjs s23 fps:-95,-700 --site https://…   다른 주소의 게임
//   node .claude/skills/device-test/live.mjs iphone13 lanes --query 'gpulog&skip=squares'   진단 스위치를 붙여서
//   node .claude/skills/device-test/live.mjs local via:3 --port 5300          Live 에 가기 전에 이 기계의 헤드리스로(bfcache 를 켬)
//
// 시험: kept(떠난 페이지가 메모리에 남는지: 아이폰에서 none 은 남고 nostore 는 남지 않아야 함) ·
//       fill:x,y;x,y · parts:x,y;x,y · cheap:x,y;x,y ·
//       again:N · again:N,초(사이에 걷기) · via:N · back:N · fps:x,y;x,y · jokgu:초 (뜻은 web/src/devtest.js 머리말)
export const DEVICES = {
  s23: { os: 'android', os_version: '13.0', device: 'Samsung Galaxy S23', device_browser: 'chrome' },
  iphone13: { os: 'iOS', os_version: '17.0', device: 'iPhone 13', device_browser: 'safari' },
  iphone15: { os: 'iOS', os_version: '17.0', device: 'iPhone 15', device_browser: 'safari' },
};
export const NAMED = {
  // 연세로의 옆길(고증 4.10.14): 연세로에서 북쪽, 7길과 7안길의 네거리, 9길 네거리, 4길 어귀
  lanes: 'fps:-95,-700;-149,-708;-147,-606;-88,-775',
};
const SITE = 'https://yonsei-1997.benelog.net/play.html';

export function gameAddress(plan, { site = SITE, query = 'gpulog', run = Date.now().toString(36) } = {}) {
  if (plan === 'kept') return `${site.replace(/play\.html$/, '')}devtest.html?bf=0`;      // (게임 없이 간단한 쪽 둘로)
  return `${site}?${[`devtest=${NAMED[plan] ?? plan}`, `run=${run}`, query].filter(Boolean).join('&')}`;
}
export function liveAddress(device, url) {
  const d = DEVICES[device];
  if (!d) throw new Error(`기기: ${Object.keys(DEVICES).join(' | ')} | local`);
  const hash = new URLSearchParams({ ...d, zoom_to_fit: 'true', full_screen: 'true', url, speed: '1', start: 'true' });
  return `https://live.browserstack.com/dashboard?r=${Date.now() % 1e7}#${hash}`;
}
// 끝날 때까지의 어림(초): 기기 켜기 25 + 시험
export function seconds(plan) {
  const [kind, arg = ''] = (NAMED[plan] ?? plan).split(/:(.*)/s), [n = 10, rest = 0] = arg.split(',').map(Number);
  return 25 + ({ again: (12 + rest) * (n || 10), via: 14 * (+arg || 10), back: 25 + 8 * (+arg || 3), fps: 45 + 26 * arg.split(';').length, fill: 60 + 35 * arg.split(';').length, cheap: 60 + 100 * arg.split(';').length, parts: 60 + 65 * arg.split(';').length, jokgu: 65 + (+arg || 60), kept: 20 }[kind] ?? 60);
}

async function local(plan, port) {
  const { findPlaywright, GPU_ARGS, CACHE } = await import('../../../tools/lib/game.mjs');
  process.env.TMPDIR = `${CACHE}/tmp`;
  const b = await findPlaywright().chromium.launch({ channel: 'chromium', args: [...GPU_ARGS, '--enable-features=BackForwardCache'], ignoreDefaultArgs: ['--disable-back-forward-cache'] });
  try {
    const p = await b.newPage({ viewport: { width: 400, height: 760 }, hasTouch: true, isMobile: true });
    p.on('pageerror', (e) => console.log('오류:', e.message));
    await p.goto(gameAddress(plan, { site: `http://localhost:${port}/play.html`, query: 'touch' }));
    let last = '';
    for (const t0 = Date.now(); Date.now() - t0 < (seconds(plan) + 30) * 1000;) {
      await new Promise((r) => setTimeout(r, 1000));
      const t = await p.evaluate(() => document.querySelector('#devtest, #out')?.textContent ?? '').catch(() => '');
      if (t && t !== last) { last = t; if (/== 끝/.test(t)) break; }
    }
    console.log(last);
  } finally { await b.close(); }
}

const [device, plan, ...rest] = process.argv.slice(2);
const opt = (k, d) => { const i = rest.indexOf(`--${k}`); return i < 0 ? d : rest[i + 1]; };
if (!device || !plan) {
  console.log(`live.mjs <${Object.keys(DEVICES).join('|')}|local> <kept|again:N|via:N|back:N|fps:x,y;x,y|jokgu:초|${Object.keys(NAMED).join('|')}> [--tab N] [--site 주소] [--port N]`);
} else if (device === 'local') {
  await local(plan, opt('port', '5300'));
} else {
  const tabId = +opt('tab', 0), url = liveAddress(device, gameAddress(plan, { site: opt('site', SITE), query: opt('query', 'gpulog') })), s = seconds(plan);
  console.log(url);
  console.log(`어림 ${s}초. 한 번의 browser_batch 는 80초까지: 아래를 넣고, 화면의 「== 끝」이 보일 때까지 wait · screenshot 을 되풀이`);
  const wait = (n) => Array.from({ length: Math.ceil(n / 10) }, () => ({ name: 'computer', input: { action: 'wait', duration: 10, tabId } }));
  console.log(JSON.stringify([{ name: 'navigate', input: { url, tabId } }, ...wait(Math.min(70, s)), { name: 'computer', input: { action: 'screenshot', tabId } }]));
}
