// What the game downloads before its start button and after it, by kind, and the town's share (TECH_NOTE 「성능: 받는
// 순서 · 신촌 로터리의 몫」): to see at a round's end whether the loading grew.
//   node tools/loadbudget.mjs                        a fresh `vite build` into a temporary folder, desktop then ?touch
//   node tools/loadbudget.mjs --dist <dir>           an existing build instead
//   options: --only desktop|touch, --mbps 40 --rtt 40 (a throttled line: times only, the bytes are the same),
//            --json <file> (write the result), --prev <file> (an earlier --json: the differences beside each value)
// The build is served by a static server here (gzip as GitHub Pages does, http/1.1) that counts each response's bytes on
// the wire; the page opens in Playwright's Chromium with service workers blocked (one page at a time: ~3 GB each).
// 「before」 is what came till the start button was enabled; 「after」 what came after it till the town
// (__y97.townLoaded) and every campus cell (__y97.campusLoaded) were in and 3 s went by without a request.
// The town's share: its files the loading screen waits for (TOWN_FIRST), the `town` key of campus.json (gzip, and its
// largest keys), campus_town.glb and the textures its meshes show (read off the scene once it is in).
// Needs Playwright's Chromium (`npx playwright install chromium`); PLAYWRIGHT=<dir with node_modules/playwright> if it is
// not installed where Node finds it. Absolute times swing 1 - 3 s with the machine's load: compare bytes, and times only
// in interleaved pairs.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import os from 'os';
import http from 'http';
import zlib from 'zlib';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const MBPS = +opt('mbps', 0), RTT = +opt('rtt', 0);
const ONLY = opt('only', '');
const MB = (b) => (b / 1e6).toFixed(2);

function findPlaywright() {
  const tries = [process.env.PLAYWRIGHT, path.join(here, '../web/'), here + '/'].filter(Boolean);
  const npx = path.join(os.homedir(), '.npm/_npx');
  if (fs.existsSync(npx)) for (const d of fs.readdirSync(npx)) tries.push(path.join(npx, d, 'node_modules/'));
  for (const t of tries) {
    try { return createRequire(t.endsWith('/') ? t : t + '/')('playwright'); } catch { /* next */ }
  }
  throw new Error('playwright not found: npx playwright install chromium, or set PLAYWRIGHT=<dir>');
}

// the build
let dist = opt('dist');
if (!dist) {
  dist = fs.mkdtempSync(path.join(os.tmpdir(), 'y97-budget-'));
  console.log('vite build →', dist);
  const r = spawnSync('npx', ['vite', 'build', '--outDir', dist, '--emptyOutDir', '--logLevel', 'warn'],
    { cwd: path.join(here, '../web'), stdio: 'inherit' });
  if (r.status) process.exit(r.status);
}
dist = path.resolve(dist);

// the server: gzip what Pages gzips, every response logged with its bytes on the wire and its time
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png',
  jpg: 'image/jpeg', webp: 'image/webp', glb: 'model/gltf-binary', bin: 'application/octet-stream', hdr: 'image/vnd.radiance',
  woff2: 'font/woff2', woff: 'font/woff', svg: 'image/svg+xml', mp3: 'audio/mpeg', ogg: 'audio/ogg', wasm: 'application/wasm',
  ico: 'image/x-icon', txt: 'text/plain', webmanifest: 'application/manifest+json' };
const GZIP = /\.(html|js|css|json|bin|glb|hdr|svg|txt|webmanifest|wasm)$/;
const gz = new Map();
let log = [], clock = 0;
const now = () => performance.now();
async function send(res, body) {
  if (RTT) await new Promise((r) => setTimeout(r, RTT));
  if (!MBPS) { res.end(body); return; }
  for (let o = 0; o < body.length; o += 16384) {                 // (one budget shared by every connection)
    const n = Math.min(16384, body.length - o), t = Math.max(now(), clock);
    clock = t + (n * 8) / (MBPS * 1000);
    if (clock > now()) await new Promise((r) => setTimeout(r, clock - now()));
    if (!res.write(body.subarray(o, o + n))) await new Promise((r) => res.once('drain', r));
  }
  res.end();
}
const server = http.createServer(async (req, res) => {
  const t0 = now();
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.join(dist, p.endsWith('/') ? p + 'index.html' : p);
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  const ext = path.extname(file).slice(1);
  let body = fs.readFileSync(file);
  const raw = body.length;
  const head = { 'content-type': TYPES[ext] || 'application/octet-stream', 'cache-control': 'no-store' };
  if (GZIP.test(file) && /gzip/.test(req.headers['accept-encoding'] || '')) {
    if (!gz.has(file)) gz.set(file, zlib.gzipSync(body, { level: 6 }));
    body = gz.get(file);
    head['content-encoding'] = 'gzip';
  }
  head['content-length'] = body.length;
  res.writeHead(200, head);
  await send(res, body);
  log.push({ path: p.slice(1), bytes: body.length, raw, t0, t1: now() });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const KIND = [['model', /\.(glb|gltf|drc)$/], ['texture', /\.(png|jpe?g|webp|ktx2|hdr|exr)$/], ['data', /\.(json|bin|npy|csv|txt)$/],
  ['code', /\.(js|mjs|css|html|wasm|webmanifest)$/], ['font', /\.(woff2?|ttf|otf)$/], ['audio', /\.(mp3|ogg|wav|m4a)$/]];
const kindOf = (p) => KIND.find(([, re]) => re.test(p))?.[0] ?? 'other';
// the town's files the loading screen waits for (main.js: the ground and terrain south of the gate, the town's atlas)
const TOWN_FIRST = /(^|\/)(town_atlas\.(jpg|webp)|ground_splat_town\.(png|webp)|terrain_south\.bin|campus_town_ground\.glb)$/;
const sum = (rows) => rows.reduce((a, r) => a + r.bytes, 0);
const byKind = (rows) => Object.fromEntries(KIND.map(([k]) => k).concat('other')
  .map((k) => [k, sum(rows.filter((r) => kindOf(r.path) === k))]).filter(([, v]) => v));

// campus.json's town key, gzip: whole and its largest keys
function townJson() {
  const j = JSON.parse(fs.readFileSync(path.join(dist, 'data/campus.json'), 'utf8'));
  const g = (v) => zlib.gzipSync(JSON.stringify(v), { level: 6 }).length;
  const keys = Object.entries(j.town || {}).map(([k, v]) => [k, g(v)]).sort((a, b) => b[1] - a[1]);
  return { campus: g(j), town: j.town ? g(j.town) : 0, keys: Object.fromEntries(keys.slice(0, 8)) };
}

async function run(browser, mode) {
  const touch = mode === 'touch';
  const ctx = await browser.newContext({ viewport: touch ? { width: 960, height: 432 } : { width: 1280, height: 800 },
    serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  log = []; clock = 0;
  // when each file was asked for (the page's and its workers'): a file asked before the start button was enabled is
  // 「before」 even when a busy line serves it later, and the town and the cells main.js asks for in the very task that
  // enables the button are 「after」
  const asked = new Map();
  ctx.on('request', (q) => { const p = new URL(q.url()).pathname.slice(1); if (!asked.has(p)) asked.set(p, now()); });
  let ready = Infinity;
  await ctx.exposeBinding('__budgetReady', () => { if (ready === Infinity) ready = now(); });
  await ctx.addInitScript(() => {
    const d = Object.getOwnPropertyDescriptor(HTMLButtonElement.prototype, 'disabled');
    Object.defineProperty(HTMLButtonElement.prototype, 'disabled', { configurable: true, get: d.get, set(v) {
      if (!v && this.id === 'start') window.__budgetReady();
      d.set.call(this, v);
    } });
  });
  const t0 = now();
  await page.goto(`http://127.0.0.1:${port}/play.html${touch ? '?touch' : ''}`);
  await page.waitForFunction(() => window.__y97 && !document.querySelector('#start')?.disabled, null, { timeout: 300000, polling: 50 });
  await page.waitForFunction(() => window.__y97.townLoaded === true && window.__y97.campusLoaded === true, null, { timeout: 300000, polling: 200 });
  const loaded = now();
  for (let n = log.length; ; n = log.length) {                    // (3 s without a request)
    await page.waitForTimeout(3000);
    if (log.length === n) break;
  }
  // the textures the town's meshes show (materials.js imageTexture keeps each one's url in userData.url)
  const townTex = await page.evaluate(() => {
    const urls = new Set();
    const take = (t) => { if (t?.isTexture && t.userData?.url) urls.add(t.userData.url); };
    for (const o of window.__y97.scene.children) {
      if (!/^town/.test(o.name)) continue;
      o.traverse((m) => {
        for (const mat of [].concat(m.material || [])) {
          for (const v of Object.values(mat)) take(v);
          for (const u of Object.values(mat.uniforms || {})) take(u.value);
          for (const u of Object.values(mat.userData || {})) take(u?.value ?? u);
        }
      });
    }
    return [...urls].map((u) => new URL(u, location.href).pathname.replace(/^\//, ''));
  });
  await ctx.close();
  const at = (r) => asked.get(r.path) ?? r.t0;
  const before = log.filter((r) => at(r) < ready), after = log.filter((r) => at(r) >= ready);
  const base = (p) => p.replace(/\.(png|jpe?g|webp)$/, '');      // (a .png or .jpg is served as its .webp: vite.config.js)
  const texSet = new Set(townTex.map(base));
  const town = {
    first: sum(before.filter((r) => TOWN_FIRST.test(r.path))),
    glb: sum(log.filter((r) => /campus_town\.glb$/.test(r.path))),
    // (asked after the start button: the ones the campus shows too came before it)
    textures: sum(after.filter((r) => kindOf(r.path) === 'texture' && texSet.has(base(r.path)))),
    textureFiles: after.filter((r) => kindOf(r.path) === 'texture' && texSet.has(base(r.path))).length,
    textureList: after.filter((r) => kindOf(r.path) === 'texture' && texSet.has(base(r.path)))
      .map((r) => [r.path, r.bytes]).sort((a, b) => b[1] - a[1]),
  };
  return { mode, ready: (ready - t0) / 1000, loaded: (loaded - t0) / 1000, before: sum(before), beforeKind: byKind(before),
    after: sum(after), afterKind: byKind(after), files: { before: before.length, after: after.length }, town, errs,
    biggest: before.sort((a, b) => b.bytes - a.bytes).slice(0, 12).map((r) => [r.path, r.bytes]),
    list: { before: before.map((r) => [r.path, r.bytes]), after: after.map((r) => [r.path, r.bytes]) } };
}

const { chromium } = findPlaywright();
const browser = await chromium.launch({ args: ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const out = { date: new Date().toISOString().slice(0, 10), mbps: MBPS || null, rtt: RTT || null, townJson: townJson(), runs: {} };
for (const mode of ['desktop', 'touch']) if (!ONLY || ONLY === mode) out.runs[mode] = await run(browser, mode);
await browser.close();
server.close();

// the report
const prev = opt('prev') ? JSON.parse(fs.readFileSync(opt('prev'), 'utf8')) : null;
const d = (v, pv, f = MB) => (pv == null ? '' : ` (${v - pv >= 0 ? '+' : ''}${f(v - pv)})`);
const kb = (b) => (b / 1e3).toFixed(0);
const tj = out.townJson, ptj = prev?.townJson;
console.log(`campus.json gzip ${kb(tj.campus)} KB${d(tj.campus, ptj?.campus, kb)}, town ${kb(tj.town)} KB${d(tj.town, ptj?.town, kb)}:`,
  Object.entries(tj.keys).map(([k, v]) => `${k} ${kb(v)}`).join(', '));
const lines = [];
for (const [mode, r] of Object.entries(out.runs)) {
  const p = prev?.runs?.[mode];
  console.log(`\n${mode}: start button ${r.ready.toFixed(1)} s, all in ${r.loaded.toFixed(1)} s${MBPS ? ` (${MBPS} Mbps, RTT ${RTT} ms)` : ''}`);
  console.log(`  before start ${MB(r.before)} MB${d(r.before, p?.before)} in ${r.files.before} files`);
  for (const [k, v] of Object.entries(r.beforeKind)) console.log(`    ${k.padEnd(8)} ${MB(v).padStart(6)}${d(v, p?.beforeKind?.[k] ?? 0)}`);
  console.log(`  after start ${MB(r.after)} MB${d(r.after, p?.after)} in ${r.files.after} files:`,
    Object.entries(r.afterKind).map(([k, v]) => `${k} ${MB(v)}`).join(', '));
  console.log(`  town: before start ${MB(r.town.first)} MB${d(r.town.first, p?.town?.first)}, campus_town.glb ${MB(r.town.glb)}${d(r.town.glb, p?.town?.glb)},` +
    ` its textures ${MB(r.town.textures)}${d(r.town.textures, p?.town?.textures)} (${r.town.textureFiles} files)`);
  console.log('  largest before start:', r.biggest.map(([f, b]) => `${f.replace(/^.*\//, '')} ${MB(b)}`).join(', '));
  if (r.errs.length) console.log('  page errors:', r.errs.slice(0, 5));
  lines.push(`${mode} ${MB(r.before)} MB before start (${Object.entries(r.beforeKind).map(([k, v]) => `${k} ${MB(v)}`).join(', ')}), ` +
    `${MB(r.after)} after; town ${MB(r.town.first)} + json ${kb(tj.town)} KB, after ${MB(r.town.glb)} + ${MB(r.town.textures)} MB`);
}
console.log('\n' + lines.join('\n'));
if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify(out, null, 1));
