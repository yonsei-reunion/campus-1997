// 게임을 헤드리스 Chromium 으로 여는 공용 모듈. 도구 · 한 번 쓰는 스크립트가 Playwright 찾기, GPU 인자, 다 실릴
// 때까지 기다리기, 걷기 · 하늘 카메라, 계절, 화면 글 숨기기, 콘솔 오류 모으기를 되풀이하지 않게 한다.
//
//   import { openGame } from '../tools/lib/game.mjs';   (저장소 밖 스크립트는 절대 경로로)
//   const g = await openGame({ port: 5300 });            play.html 을 열고 캠퍼스 · 동네가 다 실릴 때까지 기다림
//   await g.walk({ x: 10, y: 20, yaw: 0 });              걷기로 들어가 그 자리에 섬(yaw: 0 = 북쪽을 봄)
//   await g.bird({ x: 0, y: -60, dh: 30, tx: 0, ty: 40 }); 하늘에서 고정 카메라(dh · tdh: 땅 위 높이, h · th: 해발)
//   await g.season('autumn'); await g.ui(false); await g.shot('/tmp/a.png');
//   console.log(await g.eval(() => __y97.player.hf.height(10, 20)));
//   await g.close();
//
// 그 밖의 쪽(people.html 등)은 openGame({ port, path: 'people.html', ready: () => !!window.__people }).
// 이미 열린 브라우저에 쪽을 더 열려면 openGame({ browser }) (닫을 때 브라우저는 그대로 둠).
//
// 한 번에 한 쪽만: 게임 한 쪽이 메모리를 약 3 GB 쓴다. 셋을 함께 띄웠다가 커널이 사용자의 Chrome 을 죽인 일이 있어
// (2026-11-22), 이 기계에서 openGame 으로 연 쪽이 이미 있으면(다른 세션 것도) 닫힐 때까지 기다린다.
// 잠금은 ~/.cache/y97-headless/lock (그 안의 pid 가 죽었으면 버려진 잠금으로 보고 가져감).
// 꼭 함께 띄워야 하면 { lock: false } 나 Y97_HEADLESS_LOCK=0.
import { createRequire } from 'module';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.join(here, '..', '..');

// Chromium 이 이 기계의 GPU(Vulkan)로 그리게 하는 인자 (없으면 SwiftShader 로 떨어져 아주 느림)
export const GPU_ARGS = ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'];

// Playwright 는 저장소에 설치되어 있지 않다: PLAYWRIGHT=<폴더>, web/, tools/, ~/.npm/_npx/* 의 차례로 찾는다
export function findPlaywright() {
  const tries = [process.env.PLAYWRIGHT, path.join(ROOT, 'web/'), path.join(ROOT, 'tools/')].filter(Boolean);
  const npx = path.join(os.homedir(), '.npm/_npx');
  if (fs.existsSync(npx)) for (const d of fs.readdirSync(npx)) tries.push(path.join(npx, d, 'node_modules/'));
  for (const t of tries) {
    try { return createRequire(t.endsWith('/') ? t : t + '/')('playwright'); } catch { /* next */ }
  }
  throw new Error('playwright not found: npx playwright install chromium, or set PLAYWRIGHT=<dir>');
}

// 브라우저의 임시 폴더(프로필, --disable-dev-shm-usage 로 /dev/shm 대신 쓰는 공유 메모리 파일)는 ~/.cache 에 둔다.
// /tmp 는 메모리 위의 tmpfs 이고 사용자 쿼터가 있어, 다른 세션의 큰 스크래치로 차면 Chromium 이 모듈을 받지 못하고
// (net::ERR_INSUFFICIENT_RESOURCES) 게임이 끝내 뜨지 않는다(2026-12-14).
export const CACHE = path.join(os.homedir(), '.cache', 'y97-headless');
const TMP = path.join(CACHE, 'tmp');

export async function launch(opts = {}) {
  const { chromium } = findPlaywright();
  fs.mkdirSync(TMP, { recursive: true });
  const was = process.env.TMPDIR;
  process.env.TMPDIR = TMP;                  // (Playwright 가 프로필을 os.tmpdir() 에 만듦)
  try {
    return await chromium.launch({ ...opts, env: { ...process.env, ...(opts.env || {}), TMPDIR: TMP },
      args: [...GPU_ARGS, ...(opts.args || [])] });
  } finally {
    if (was === undefined) delete process.env.TMPDIR; else process.env.TMPDIR = was;
  }
}

// ---- 한 번에 한 쪽 ----------------------------------------------------------------------------------------------
const LOCK = path.join(CACHE, 'lock');
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
// (잠금은 ~/.cache 에 있어 재부팅 뒤에도 남는다: 다른 부팅의 잠금은 pid 가 다시 쓰였어도 버려진 것으로 봄)
const BOOT = (() => { try { return fs.readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim(); } catch { return ''; } })();
let held = 0;                     // (이 프로세스 안에서 연 쪽 수: 한 프로세스가 쪽을 여럿 여는 것은 막지 않음)

function memAvailableGB() {
  try { return +/MemAvailable:\s+(\d+)/.exec(fs.readFileSync('/proc/meminfo', 'utf8'))[1] / 1048576; } catch { return null; }
}

async function takeLock(timeoutMs) {
  if (held++ > 0) return;
  const t0 = Date.now();
  let told = false;
  for (;;) {
    try {
      fs.mkdirSync(CACHE, { recursive: true }); fs.mkdirSync(LOCK);
      fs.writeFileSync(path.join(LOCK, 'pid'), `${process.pid}\n${process.argv.slice(1).join(' ')}\n${BOOT}\n`);
      break;
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      let pid = 0, who = '', boot = '';
      try { [pid, who, boot] = fs.readFileSync(path.join(LOCK, 'pid'), 'utf8').split('\n'); pid = +pid; } catch { /* being written */ }
      if (pid && (!alive(pid) || (boot && BOOT && boot !== BOOT))) { fs.rmSync(LOCK, { recursive: true, force: true }); continue; }
      if (!pid && Date.now() - fs.statSync(LOCK).mtimeMs > 10000) { fs.rmSync(LOCK, { recursive: true, force: true }); continue; }
      if (Date.now() - t0 > timeoutMs) throw new Error(`헤드리스 쪽이 이미 열려 있음 (pid ${pid}: ${who}). ${Math.round(timeoutMs / 1000)} s 기다림`);
      if (!told) { console.error(`[game] 다른 헤드리스 쪽이 닫히기를 기다림 (pid ${pid}: ${who.slice(0, 120)})`); told = true; }
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  const free = memAvailableGB();
  if (free !== null && free < 5) console.error(`[game] 남은 메모리 ${free.toFixed(1)} GB: 게임 한 쪽이 약 3 GB 를 씀`);
}

function dropLock() {
  if (held === 0 || --held > 0) return;
  try { if (+fs.readFileSync(path.join(LOCK, 'pid'), 'utf8').split('\n')[0] === process.pid) fs.rmSync(LOCK, { recursive: true, force: true }); } catch { /* gone */ }
}
process.on('exit', () => { if (held) { held = 1; dropLock(); } });
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(130));

// ---- 게임 쪽 ----------------------------------------------------------------------------------------------------
const GAME_READY = () => window.__y97 && window.__y97.bird && !document.querySelector('#start')?.disabled
  && window.__y97.townLoaded !== false && window.__y97.campusLoaded !== false;

// opts: port(5197) · host(localhost) · path('play.html') · query('' 또는 '?touch') · url(통째로) · size([1280, 800])
//       ready(기다릴 조건 함수, play.html 은 기본값) · polling(500 ms) · settle(다 실린 뒤 더 기다릴 ms, 5000)
//       timeout(300000) · context(newPage 에 더 줄 것: deviceScaleFactor · serviceWorkers · locale …)
//       before(async (page) => …: 쪽을 열기 전에, addInitScript · exposeBinding · 요청 세기)
//       browser(이미 연 브라우저) · launch(launch() 에 줄 것: args …) · lock(true) · lockTimeout(30분)
export async function openGame(opts = {}) {
  const port = opts.port ?? process.env.Y97_PORT ?? 5197;
  const p = opts.path ?? 'play.html';
  const url = opts.url ?? `http://${opts.host ?? 'localhost'}:${port}/${p}${opts.query ?? ''}`;
  const size = opts.size ?? [1280, 800];
  const useLock = opts.lock ?? process.env.Y97_HEADLESS_LOCK !== '0';
  if (useLock) await takeLock(opts.lockTimeout ?? 30 * 60_000);
  let browser = opts.browser, own = false;
  try {
    if (!browser) { browser = await launch(opts.launch); own = true; }
    const page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, ...(opts.context || {}) });
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().replace(/\0/g, '').slice(0, 300)); });
    page.on('pageerror', (e) => errors.push('PAGEERR ' + e.message));
    page.on('requestfailed', (r) => errors.push(`FAILED ${r.url().slice(0, 160)} ${r.failure()?.errorText ?? ''}`));
    if (opts.before) await opts.before(page);
    await page.goto(url);
    // (ready: null 이면 기다리지 않음. 주지 않으면 play.html 만 게임이 다 실릴 때까지)
    const ready = opts.ready !== undefined ? opts.ready : /\/play\.html/.test(url) ? GAME_READY : null;
    if (ready) {
      await page.waitForFunction(ready, null, { timeout: opts.timeout ?? 300_000, polling: opts.polling ?? 500 }).catch((e) => {
        const seen = errors.filter((x) => !/403|font/i.test(x));
        throw new Error(`${url} 가 준비되지 않음 (${e.message.split('\n')[0]})`
          + (seen.length ? '\n' + seen.slice(0, 8).join('\n') : ''));
      });
    }
    await page.waitForTimeout(opts.settle ?? (ready === GAME_READY ? 5000 : 1000));
    return new Game(page, browser, own, errors, useLock);
  } catch (e) {
    if (own && browser) await browser.close().catch(() => {});
    if (useLock) dropLock();
    throw e;
  }
}

export class Game {
  constructor(page, browser, own, errors, locked) {
    Object.assign(this, { page, browser, own, errors, locked, mode: null });
  }

  // page.evaluate 그대로: g.eval(() => __y97.player.pos) · g.eval((a) => ..., arg)
  eval(fn, arg) { return this.page.evaluate(fn, arg); }
  wait(ms) { return this.page.waitForTimeout(ms); }

  // 걷기: { x, y, yaw(0 = 북쪽을 봄, π/2 = 서쪽, 없으면 지금 방향), fpv, dist(5.4), lift(0), orbit(0) } · 기다림 ms(3000)
  async walk(w = {}, ms = 3000) {
    if (this.mode !== 'walk') {
      await this.eval(() => { const Y = window.__y97; if (Y.bird.active) Y.leaveBird(); else Y.startWalk(); });
      this.mode = 'walk'; await this.wait(2000);
    }
    if (w.x !== undefined) {
      await this.eval((w) => {
        const p = window.__y97.player;
        p.setFpv(!!w.fpv);
        p.teleport(w.x, w.y, w.yaw ?? null);
        p.cam.dist = w.dist ?? 5.4; p.cam.lift = w.lift ?? 0; p.cam.orbit = w.orbit ?? 0; p.cam.ready = false;
      }, w);
    }
    await this.wait(ms);
  }

  // 하늘의 고정 카메라: { x, y, h | dh(땅 위, 1.7), tx, ty, th | tdh(땅 위, 5), fov(50) } (snapshots.json 의 cam 과 같음)
  async bird(c, ms = 3000) {
    if (this.mode !== 'bird') { await this.eval(() => { const Y = window.__y97; Y.enterBird(); Y.bird.auto = false; }); this.mode = 'bird'; await this.wait(2000); }
    await this.eval((c) => {
      const Y = window.__y97, B = Y.bird, hf = Y.player.hf;
      const h = c.h ?? hf.height(c.x, c.y) + (c.dh ?? 1.7);
      const th = c.th ?? hf.height(c.tx, c.ty) + (c.tdh ?? 5);
      B.fixed = { x: c.x, y: c.y, h, tx: c.tx, ty: c.ty, th };
      const fov = c.fov || 50; B.fovGoal = fov; Y.camera.fov = fov; Y.camera.updateProjectionMatrix();
    }, c);
    await this.wait(ms);
  }

  // 'spring' | 'summer' | 'september' | 'autumn' (바뀐 땅 · 잎이 실리도록 2.5 s)
  async season(s, ms = 2500) { await this.eval((s) => window.__y97.setSeason(s), s); await this.wait(ms); }

  // 화면 글 숨기기 · 다시 보이기: 그리는 캔버스와 그 조상만 남긴다(지도도 캔버스라 '캔버스가 아닌 것'으로 거르면 남음)
  async ui(show) {
    await this.eval((show) => {
      const keep = new Set();
      for (let n = window.__y97?.renderer?.domElement ?? document.querySelector('canvas'); n; n = n.parentElement) keep.add(n);
      document.querySelectorAll('body *').forEach((e) => { if (!keep.has(e)) e.style.visibility = show ? '' : 'hidden'; });
    }, show);
  }

  async size(w, h) { await this.page.setViewportSize({ width: w, height: h }); }

  async shot(file, opts = {}) {
    if (file) fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
    return this.page.screenshot({ path: file, ...opts });
  }

  // 링크하지 못한 셰이더 수(0 이어야 함)
  failedShaders() { return this.eval(() => window.__y97.renderer.info.programs.filter((p) => p.diagnostics).length); }

  // 모은 콘솔 오류 가운데 볼 만한 것(worktree 의 node_modules 링크에서 나는 글꼴 403, 그만둔 요청은 뺌)
  shownErrors() { return this.errors.filter((e) => !/403|font|ERR_ABORTED/i.test(e)); }

  async close() {
    try { await this.page.close(); if (this.own) await this.browser.close(); } finally { if (this.locked) dropLock(); this.locked = false; }
  }
}
