// 폰과 윈도우에서 게임이 열리지 않거나 닫혔던 까닭(셰이더의 텍스처 수, GPU 에 요청한 메모리, 한꺼번에 하는 컴파일 …)이
// 다시 생기지 않았는지를 실제 기기 없이 센다. 규칙과 한도, 그 까닭은 tools/lib/device_rules.mjs.
//   node tools/device_limits.mjs                       vite build(임시 폴더) → 윈도우 · 안드로이드 · 아이폰(4 GB)의 길로 하나씩
//   node tools/device_limits.mjs --dist <폴더>          이미 만든 빌드로
//   고르기: --only windows,android,iphone · --json <파일>(센 값을 남김) · --asked <파일>(아이폰의 길이 부른 텍스처:
//           KTX2 사본이 없다고 나오면 python tools/lite_textures.py --from <파일>)
// 하나라도 어긋나면 끝 코드 1. 서버는 이 안의 정적 서버이고, 쪽은 한 번에 하나만 연다(tools/lib/game.mjs 의 잠금).
// 기기를 흉내 내는 것은 브라우저가 알려 주는 것(UA, 화면 크기, 손가락 입력, 병렬 컴파일 확장이 있는지)뿐이다. 그
// 기기의 드라이버 · 메모리 한도 · 속도는 그대로가 아니므로, 여기서 통과해도 큰 변경은 실제 기기로 본다(/device-test).
import fs from 'fs';
import os from 'os';
import path from 'path';
import http from 'http';
import { spawnSync } from 'child_process';
import { openGame, ROOT } from './lib/game.mjs';
import { DEVICES, judge } from './lib/device_rules.mjs';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : undefined; };
const only = opt('only')?.split(',') ?? Object.keys(DEVICES);
for (const k of only) if (!DEVICES[k]) { console.error(`모르는 기기: ${k} (${Object.keys(DEVICES).join(' · ')})`); process.exit(2); }

let dist = opt('dist'), made = null;
if (!dist) {
  dist = made = fs.mkdtempSync(path.join(os.homedir(), '.cache', 'y97-limits-'));
  console.log('vite build →', dist);
  const r = spawnSync('npx', ['vite', 'build', '--outDir', dist, '--emptyOutDir', '--logLevel', 'warn'], { cwd: path.join(ROOT, 'web'), stdio: 'inherit' });
  if (r.status) process.exit(r.status);
}
dist = path.resolve(dist);
process.on('exit', () => { if (made) fs.rmSync(made, { recursive: true, force: true }); });

const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png',
  jpg: 'image/jpeg', webp: 'image/webp', wasm: 'application/wasm', woff2: 'font/woff2' };
const server = http.createServer((req, res) => {
  const file = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file).slice(1)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));

// 쪽의 코드보다 먼저: 링크를 프레임마다 세고, 살아 있는 워커를 세고, 병렬 컴파일 확장이 있는 척하거나 없는 척한다
function hooks({ parallel }) {
  const L = window.__limits = { links: 0, frame: 0, perFrame: [], lost: 0, workers: new Map() };
  const G = WebGL2RenderingContext.prototype;
  const main = (gl) => gl.canvas?.id === 'view';
  const link = G.linkProgram;
  G.linkProgram = function (p) { if (main(this)) { L.links++; L.frame++; } return link.call(this, p); };
  const beat = () => { if (L.frame) L.perFrame.push(L.frame); L.frame = 0; requestAnimationFrame(beat); };
  requestAnimationFrame(beat);
  // (three 는 COMPLETION_STATUS_KHR 를 물어 다 되었는지 본다: 흉내에서는 늘 다 된 것으로)
  const DONE = 0x91B1, ext = G.getExtension, names = G.getSupportedExtensions, param = G.getProgramParameter;
  const KHR = 'KHR_parallel_shader_compile';
  G.getExtension = function (n) { return n === KHR ? (parallel ? { COMPLETION_STATUS_KHR: DONE } : null) : ext.call(this, n); };
  G.getSupportedExtensions = function () { const a = names.call(this).filter((n) => n !== KHR); return parallel ? [...a, KHR] : a; };
  G.getProgramParameter = function (p, k) { return k === DONE ? true : param.call(this, p, k); };
  addEventListener('webglcontextlost', () => { L.lost++; }, true);
  const W = window.Worker;
  window.Worker = class extends W {
    constructor(url, o) { super(url, o); L.workers.set(this, String(url)); }
    terminate() { L.workers.delete(this); super.terminate(); }
  };
}

// 지금 장면의 값: 프로그램마다의 텍스처 · 속성 자리, GPU 요청량, 텍스처의 크기
function read() {
  const Y = window.__y97, R = Y.renderer, gl = R.getContext(), U = window.__gpu, L = window.__limits;
  const SAMPLERS = new Set(['SAMPLER_2D', 'SAMPLER_3D', 'SAMPLER_CUBE', 'SAMPLER_2D_SHADOW', 'SAMPLER_2D_ARRAY', 'SAMPLER_2D_ARRAY_SHADOW',
    'SAMPLER_CUBE_SHADOW', 'INT_SAMPLER_2D', 'INT_SAMPLER_3D', 'INT_SAMPLER_CUBE', 'INT_SAMPLER_2D_ARRAY', 'UNSIGNED_INT_SAMPLER_2D',
    'UNSIGNED_INT_SAMPLER_3D', 'UNSIGNED_INT_SAMPLER_CUBE', 'UNSIGNED_INT_SAMPLER_2D_ARRAY'].map((k) => gl[k]));
  const COLS = { [gl.FLOAT_MAT2]: 2, [gl.FLOAT_MAT3]: 3, [gl.FLOAT_MAT4]: 4 };
  const names = new Map();                        // 프로그램 → 그것을 쓰는 재질의 이름
  Y.scene.traverse((o) => {
    for (const m of [o.material].flat()) {
      const ps = m && R.properties.get(m).programs;
      if (ps) for (const p of ps.values()) { if (!names.has(p)) names.set(p, new Set()); names.get(p).add(m.name || o.name || m.type); }
    }
  });
  const programs = R.info.programs.map((p) => {
    let units = 0, attribs = 0;
    for (let i = 0, k = gl.getProgramParameter(p.program, gl.ACTIVE_UNIFORMS); i < k; i++) {
      const u = gl.getActiveUniform(p.program, i);
      if (SAMPLERS.has(u.type)) units += u.size;
    }
    for (let i = 0, k = gl.getProgramParameter(p.program, gl.ACTIVE_ATTRIBUTES); i < k; i++) {
      const a = gl.getActiveAttrib(p.program, i);
      if (!a.name.startsWith('gl_')) attribs += (COLS[a.type] ?? 1) * a.size;
    }
    const nm = [...(names.get(p) ?? [p.name])].sort((a, b) => a.startsWith('#') - b.startsWith('#'));
    return { name: nm.slice(0, 3).join(', '), units, attribs, linked: gl.getProgramParameter(p.program, gl.LINK_STATUS) };
  });
  const errors = [];
  for (let e; errors.length < 5 && (e = gl.getError());) errors.push('0x' + e.toString(16));
  const sizes = U.textures.map(([, bytes, dims]) => {
    const [, w, h, f] = /^(\d+)×(\d+) (\w+)/.exec(dims) ?? [];
    return { w: +w || 0, h: +h || 0, format: f ?? '', mb: bytes / 1048576 };
  });
  const post = Math.max(innerWidth, innerHeight) * R.getPixelRatio();
  return { programs, errors, post, side: Math.max(...sizes.map((t) => Math.max(t.w, t.h))),
    gpu: { tex: U.tex, buf: U.buf, rb: U.rb, peak: U.peak }, workers: [...L.workers.values()].filter((u) => u.startsWith('blob:')).length,
    lost: L.lost, links: L.links, perFrame: Math.max(0, ...L.perFrame), mobile: Y.mobile, lite: Y.lite, shadowMap: R.shadowMap.enabled };
}

// 걸어 다닐 자리: 정문 안 · 백양로 가운데 · 언더우드관 앞 · 북쪽 끝 · 연세로 · 신촌 로터리(칸과 동네가 들어오고 치워짐)
const ROUTE = [[-108, -380, 0], [-35, -133, 0], [10, 250, 0], [-60, 480, 3.14], [-93, -700, 3.14], [-97, -925, 0], [-108, -380, 0]];
const SEASONS = ['spring', 'summer', 'autumn', 'september'];

// 새로 받아 올리는 것이 멎을 때까지: GPU 요청량이 1.2초 동안 그대로이거나 8초가 지나면
const still = (g) => g.eval(async () => {
  const t0 = performance.now();
  for (let was = -1, since = t0; performance.now() - t0 < 8000;) {
    const U = window.__gpu, n = U.tex + U.buf + U.n[0] + U.n[1];
    if (n !== was) { was = n; since = performance.now(); } else if (performance.now() - since > 1200) return;
    await new Promise((r) => setTimeout(r, 200));
  }
});

async function run(name) {
  const D = DEVICES[name], asks = [];
  const g = await openGame({
    url: `http://127.0.0.1:${server.address().port}/play.html?gpulog`, size: D.size,
    context: { ...D.context, serviceWorkers: 'block' },
    before: async (page) => {
      page.on('request', (q) => asks.push(new URL(q.url()).pathname.slice(1)));
      await page.addInitScript(hooks, { parallel: D.parallel });
    },
    // (작은 텍스처 모드는 먼 칸과 동네를 받지 않으므로 campusLoaded 를 기다리지 않는다)
    ready: () => window.__y97?.bird && !document.querySelector('#start')?.disabled,
    settle: 1000,
  });
  try {
    await still(g);
    const atStart = await g.eval(read);
    for (const [x, y, yaw] of ROUTE) { await g.walk({ x, y, yaw }, 500); await still(g); }
    for (const s of SEASONS) { await g.season(s, 500); await still(g); }
    // (일을 마친 디코더 워커는 3초 뒤 끝난다)
    await g.wait(4000);
    const end = await g.eval(read);
    const asked = await g.eval(() => window.__texAsked ?? []);
    // (계절을 바꾼 뒤에도 그리는가: three 가 오류를 내면 그리기가 멈춘다)
    const drawn = await g.eval(async () => {
      const f = () => window.__y97.renderer.info.render.frame, a = f();
      await new Promise((r) => setTimeout(r, 1500));
      return f() - a;
    });
    return { device: name, atStart, end, drawn, asked, asks: [...new Set(asks)], errors: g.shownErrors() };
  } finally { await g.close(); }
}

const lite = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/lite_sources.json'), 'utf8'));
const seen = {};
let bad = 0;
for (const name of only) {
  const m = seen[name] = await run(name);
  if (name === 'iphone' && opt('asked')) fs.writeFileSync(opt('asked'), JSON.stringify(m.asked));
  console.log(`\n${DEVICES[name].title}`);
  for (const r of judge(name, m, { lite })) {
    if (!r.ok) bad++;
    console.log(`  ${r.ok ? '통과' : '실패'}  ${r.rule}: ${r.value}${r.limit !== undefined ? ` (한도 ${r.limit})` : ''}${r.ok ? '' : `\n        ${r.why}`}`);
  }
}
server.close();
if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify(seen, null, 1));
console.log(bad ? `\n어긋난 것 ${bad}개` : '\n모두 통과');
process.exit(bad ? 1 : 0);
