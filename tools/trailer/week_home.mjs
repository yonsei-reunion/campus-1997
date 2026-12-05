// 주간 새 소식 영상의 첫 장면: 첫 페이지(index.html)를 위에서 「최근 쪽지」까지 내리고, 「새 소식」 탭을 눌러 날짜 목록까지 프레임으로 찍는다.
//   node tools/trailer/week_home.mjs <출력 폴더> [--port 5231] [--every 15] [--week '2026년 11월 30일 ~ 12월 5일']
// <출력 폴더>/w_home/%05d.jpg (1920 × 1080, 30 fps) 와 meta.json 을 쓴다(intro.mjs 의 장면과 같은 꼴: intro_video.py
// CLIPS_WEEK 의 'w_home'). 게임 페이지가 아니라서 intro.mjs 와 따로 돈다(20초쯤 걸린다).
// - 쪽지는 실제 것을 싣지 않는다: DoltHub 의 쪽지 조회를 가로채 아래 NOTES(지어낸 글)를 돌려준다. 새 소식 조회는 그대로 둔다.
// - 자막은 이 파일이 얹는다: 왼쪽에 「새 소식」과 날짜(--week)의 어두운 판, 쪽지 목록 오른쪽 여백에 큰 글씨, 소식 목록 오른쪽에 어두운 판.
//   탭을 누르는 때(T2)에는 탭 둘레에 노란 테를 잠깐 띄우고, 소식 목록이 뜰 때까지 프레임을 멈춘다.
//   첫 페이지는 Do Hyeon 을 받지 않으므로 자막의 글꼴은 web/node_modules/@fontsource 의 파일을 그대로 넣는다.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '../..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const out = path.join(path.resolve(process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : path.join(os.tmpdir(), 'y97-intro')), 'w_home');
const port = arg('port', '5231');
const every = +arg('every', '1');
const WEEK = arg('week', '');
const W = 1920, H = 1080, FPS = 30, DPR = 1.5;
const SECS = 12.4;
const T2 = 6.4;                 // 「새 소식」 탭을 누르는 때(초)

// 화면에 보일 쪽지(지어낸 글). 맨 위가 가장 새 것: [글, 이름, 색, 곳, 몇 시간 전]
const NOTES = [
  ['신촌역 3번 출구에서 만나자던 약속, 삐삐에 8282 찍고 뛰었지', '문과97', 'mint', '신촌역', 2],
  ['오늘의 책 메모판에 쪽지 남기고 기다리던 시절', '생과대97', 'pink', '오늘의 책', 5],
  ['잔디밭에서 짜장면 시켜 먹던 날, 기억나?', '상경97', 'yellow', '독수리상', 9],
  ['도서관 4층 창가 자리는 아직 그대로일까', '이과97', 'blue', '중앙도서관', 14],
  ['농구 한 판 하고 갑니다', '공대97', 'orange', '농구장', 21],
  ['아카라카 때 노천극장에서 목이 다 쉬었지', '사과97', 'pink', '노천극장', 27],
  ['정문 앞에서 기다린다던 그 친구, 잘 지내니?', '', 'yellow', '정문', 33],
  ['학생회관 식당 돈까스 줄이 제일 길었지', '신과97', 'mint', '학생회관', 41],
];

function findPlaywright() {
  const tries = [process.env.PLAYWRIGHT, path.join(root, 'web/'), here + '/'].filter(Boolean);
  const npx = path.join(os.homedir(), '.npm/_npx');
  if (fs.existsSync(npx)) for (const d of fs.readdirSync(npx)) tries.push(path.join(npx, d, 'node_modules/'));
  for (const t of tries) {
    try { return createRequire(t.endsWith('/') ? t : t + '/')('playwright'); } catch { /* next */ }
  }
  throw new Error('playwright not found: npx playwright install chromium, or set PLAYWRIGHT=<dir>');
}

const { chromium } = findPlaywright();
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: W / DPR, height: H / DPR }, deviceScaleFactor: DPR });
const now = Date.now();
const rows = NOTES.map(([text, name, color, place, h], k) => ({ id: `feed${k}c0ffee`, text, name, color, place,
  created_at: new Date(now - h * 3600e3).toISOString().slice(0, 19).replace('T', ' ') }));
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
await ctx.route(/google-analytics\.com|googletagmanager\.com/, (r) => r.abort());
await ctx.route(/dolthub\.com\/api\/.*yonsei-1997/, async (route) => {
  const q = decodeURIComponent(new URL(route.request().url()).searchParams.get('q') || '');
  if (!/from\s+notes/i.test(q)) return route.continue();
  const body = { query_execution_status: 'Success', query_execution_message: '', rows: /count\(/i.test(q) ? [{ n: String(rows.length) }] : rows };
  return route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(body) });
});
await ctx.route(/y97-notes\.[a-z0-9-]+\.workers\.dev/, (route) => route.fulfill({ status: 200, contentType: 'application/json', headers: cors,
  body: JSON.stringify({ ok: true, rows: [], scores: [] }) }));
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('PAGEERR ' + e.message));
await page.goto(`http://localhost:${port}/index.html`);
await page.waitForSelector('#notes:not([hidden])', { timeout: 30000 });
await page.waitForTimeout(2500);

// 자막 층과 프레임 함수(t 초: 스크롤과 자막)
const face = (family, weight, pkg, file) => `@font-face { font-family: "${family}"; font-weight: ${weight}; font-display: block; src: url(data:font/woff2;base64,${
  fs.readFileSync(path.join(root, 'web/node_modules/@fontsource', pkg, 'files', file)).toString('base64')}) format("woff2"); }\n`;
const faces = face('Do Hyeon', 400, 'do-hyeon', 'do-hyeon-korean-400-normal.woff2')
  + face('Noto Sans KR', 500, 'noto-sans-kr', 'noto-sans-kr-korean-500-normal.woff2') + face('Noto Sans KR', 700, 'noto-sans-kr', 'noto-sans-kr-korean-700-normal.woff2');
const info = await page.evaluate(async ([week, dpr, faces, T2]) => {
  const css = document.createElement('style');
  css.textContent = faces + `
  html { scroll-behavior: auto !important; }
  #iv { position: fixed; left: 0; top: 0; width: 1920px; height: 1080px; transform: scale(${1 / dpr}); transform-origin: 0 0; z-index: 2147483000;
    pointer-events: none; color: #fff; }
  #iv > * { position: absolute; opacity: 0; }
  #iv .tag { left: 44px; top: 300px; width: 400px; box-sizing: border-box; padding: 30px 32px 34px; border-radius: 22px; background: rgba(12,20,44,.84);
    box-shadow: 0 12px 34px rgba(0,0,0,.35); }
  #iv .tag em { display: inline-block; padding: 8px 24px 6px; border-radius: 999px; background: #ffe45c; color: #1b2236; font: 400 44px/1.2 "Do Hyeon", sans-serif; }
  #iv .tag p { margin: 18px 0 0; font: 700 31px/1.4 "Noto Sans KR", sans-serif; }
  #iv .tag b { display: block; margin-top: 22px; padding-top: 22px; border-top: 2px solid rgba(255,255,255,.3); font: 400 62px/1.15 "Do Hyeon", sans-serif; }
  #iv .tag span { display: block; margin-top: 10px; font: 500 30px/1.4 "Noto Sans KR", sans-serif; opacity: .9; }
  #iv .side { left: 1476px; top: 330px; width: 410px; color: #16233f; }
  #iv .side b { display: block; font: 400 80px/1.15 "Do Hyeon", sans-serif; }
  #iv .side span { display: block; margin-top: 20px; font: 500 34px/1.5 "Noto Sans KR", sans-serif; }
  #iv .side i { font-style: normal; background: linear-gradient(transparent 58%, #ffe45c 58%); }
  #iv .news { left: 1452px; top: 300px; width: 424px; box-sizing: border-box; padding: 30px 32px 34px; border-radius: 22px; background: rgba(12,20,44,.88);
    box-shadow: 0 12px 34px rgba(0,0,0,.35); }
  #iv .news em { display: inline-block; padding: 8px 24px 6px; border-radius: 999px; background: #ffe45c; color: #1b2236; font: 400 44px/1.2 "Do Hyeon", sans-serif; }
  #iv .news b { display: block; margin-top: 20px; font: 400 62px/1.15 "Do Hyeon", sans-serif; }
  #iv .news span { display: block; margin-top: 12px; font: 500 30px/1.45 "Noto Sans KR", sans-serif; opacity: .92; }
  #iv .ring { box-sizing: border-box; border: 7px solid #ffe45c; border-radius: 999px; box-shadow: 0 0 0 5px rgba(27,34,54,.55), 0 6px 22px rgba(0,0,0,.3); }
  `;
  document.head.appendChild(css);
  await Promise.all([document.fonts.load('40px "Do Hyeon"', '가A'), document.fonts.load('500 40px "Noto Sans KR"', '가A'), document.fonts.load('700 40px "Noto Sans KR"', '가A')]);
  const iv = document.createElement('div');
  iv.id = 'iv';
  iv.innerHTML = `<div class="tag"><em>새 소식</em><p>${week.replace(/^(\d+년) /, '$1<br>')}</p><b>새 첫 페이지</b><span>게임 페이지에 접속하면<br>바로 보이는 화면</span></div>
    <div class="side c2"><b>첫 페이지에<br>최근 쪽지</b><span>캠퍼스 곳곳에 붙은 쪽지를<br><i>게임을 열기 전에</i> 읽기</span></div>
    <div class="news"><em>새 소식 탭</em><b>날짜별<br>변경 이력</b><span>요약으로 읽고<br>날짜를 눌러<br>화면 캡처까지 확인</span></div>
    <div class="ring"></div>`;
  document.documentElement.appendChild(iv);
  const $ = (q) => iv.querySelector(q);
  const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const on = (el, t, a, b, f = 0.35) => { el.style.opacity = (smooth((t - a) / f) * (1 - smooth((t - b + f) / f))).toFixed(3); };
  const head = document.querySelector('#notes h2') || document.querySelector('#notes');
  const y1 = Math.max(0, head.getBoundingClientRect().top + scrollY - 92);
  const T0 = 2.2, T1 = 3.5;
  // 「새 소식」 탭: 누르기 전 0.8초 동안 탭 둘레에 테, 누른 뒤에는 그 탭의 목록을 천천히 내림
  const tab = document.querySelector('#tab-news');
  let y2 = null;
  window.__toNews = async () => {
    tab.click();
    for (let k = 0; k < 150 && !document.querySelector('#news-list li:not(.status)'); k++) await new Promise((r) => setTimeout(r, 100));
    await new Promise((r) => setTimeout(r, 600));
    const h2 = document.querySelector('#news h2') || document.querySelector('#news');
    y2 = Math.max(0, h2.getBoundingClientRect().top + scrollY - 92);
    return { y2, items: document.querySelectorAll('#news-list li:not(.status)').length };
  };
  window.__frame = (t) => {
    const y = y2 === null ? y1 * smooth((t - T0) / (T1 - T0)) + Math.max(0, t - T1) * 40 : y2 + Math.max(0, t - T2 - 0.9) * 46;
    scrollTo(0, y);
    on($('.tag'), t, 0.15, T2 - 0.1, 0.3);              // (소식 목록의 날짜 칸을 가리므로 탭을 누르기 전에 걷음)
    on($('.c2'), t, T1 - 0.3, T2 - 0.1);
    on($('.news'), t, T2 + 0.2, 1e9);
    const ring = $('.ring'), r = tab.getBoundingClientRect();
    ring.style.left = ((r.left - 7) * dpr) + 'px'; ring.style.top = ((r.top - 5) * dpr) + 'px';
    ring.style.width = ((r.width + 14) * dpr) + 'px'; ring.style.height = ((r.height + 10) * dpr) + 'px';
    on(ring, t, T2 - 0.8, T2 + 0.45, 0.2);
  };
  return { y1, fonts: [...document.fonts].filter((f) => f.status === 'loaded' && /Do Hyeon|Noto Sans KR/.test(f.family)).length, notes: document.querySelectorAll('#notes article, #notes li').length };
}, [WEEK, DPR, faces, T2]);
console.log('home:', JSON.stringify(info));

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const n = Math.round(SECS * FPS);
let saved = 0;
const iNews = Math.round(T2 * FPS);
for (let i = 0; i < n; i++) {
  if (i === iNews) console.log('news tab:', JSON.stringify(await page.evaluate(() => window.__toNews())));
  await page.evaluate((t) => window.__frame(t), i / FPS);
  if (i % every === 0) { await page.screenshot({ path: path.join(out, String(every === 1 ? i : saved).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 93 }); saved++; }
}
fs.writeFileSync(path.join(out, 'meta.json'), JSON.stringify({ fps: FPS, frames: n, every, marks: [] }, null, 1));
console.log(`w_home: ${n} frames (${saved} saved) -> ${out}`);
await browser.close();
