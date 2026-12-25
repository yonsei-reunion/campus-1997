// Trials the page runs by itself on a real phone and writes on the screen, for a device that can only be looked at
// (BrowserStack Live: .claude/skills/device-test, live.mjs makes the address). Fetched only with &devtest=... in it.
//   &devtest=again:10      the game opened again and again in one tab, each time by another address (so that the page
//                          left stays in the browser's memory for the back button), as soon as it has loaded
//                          again:10,20: twenty seconds on foot in each before the next, as a player would
//   &devtest=via:10        the same with a light page (devtest.html) between two games
//   &devtest=back:3        to the light page and back: the game as it was, or loaded anew; is it drawn
//   &devtest=fps:x,y;x,y   on foot at each spot, the four ways round and the first way (north) once more: frames a second
//                          there, and what one frame draws (a slow first row that is quick at the end was the arriving)
//   &devtest=fill:x,y;x,y  facing north at each spot, at 1.5, 1.0 and 0.5 pixels a point, twice over: what filling the
//                          screen costs apart from what is drawn
//   &devtest=parts:x,y;x,y facing north at each spot at 1.5 pixels a point, twice over: as it is, with the other way of
//                          drawing the scene (post.js: the ambient occlusion, or 4x MSAA with or without a second MSAA
//                          target for the film pass, or neither), and without the ground or the cut-out leaves
//   &devtest=cheap:x,y;x,y the same with cheaper ways: the ambient occlusion with fewer samples, MSAA on a 32-bit target
//                          or with two samples, and the ground's shader without its environment light, baked sun
//                          shadow, haze and cloud shadows, or textures
//   &devtest=jokgu:60      a set of 족구 played by the computers for so many seconds, then the player's by hand
// &run=<any word> tells one trial from the next. What is known so far is kept in localStorage: a page the phone closed
// goes on where it was when it is opened again, and says so.
const KEY = 'y97-devtest';
const Q = new URLSearchParams(location.search);
const PLAN = Q.get('devtest') ?? '', RUN = `${PLAN}/${Q.get('run') ?? ''}`;
const [KIND, ARG = ''] = PLAN.split(/:(.*)/s);
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
const secs = (ms) => (ms / 1000).toFixed(1);

let st = null;
try { st = JSON.parse(localStorage.getItem(KEY)); } catch { /* none, or blocked */ }
if (st?.run !== RUN) st = { run: RUN, i: 0, rows: [], open: false, closed: 0, leaving: false };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* blocked */ } };

const box = document.createElement('pre');
box.id = 'devtest';
box.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:99999;margin:0;padding:4px 6px;font:12px/1.3 monospace;white-space:pre-wrap;color:#fff;background:#000d;pointer-events:none';
const show = (now = '') => { box.textContent = [`시험 ${PLAN}${st.closed ? ` · 닫힘 ${st.closed}번` : ''}`, ...st.rows.slice(-14), now].filter(Boolean).join('\n'); };
const row = (text) => { st.rows.push(text); save(); show(); };
const end = () => { st.end = true; save(); show(`== 끝: 닫힘 ${st.closed}번 ==`); };

const context = () => { const Y = window.__y97; return Y.renderer.getContext().isContextLost() ? '컨텍스트 잃음' : '컨텍스트 살아 있음'; };
async function drawn() {
  const info = window.__y97.renderer.info.render, was = info.frame;
  await nap(1000);
  return info.frame > was ? `화면을 그림` : '그리지 않음';
}

// the frames of `ms`: [the median a second, the slowest twentieth's, the longest gap in ms]
async function frames(ms) {
  const gaps = [], end = performance.now() + ms;
  let last = 0;
  await new Promise((done) => {
    const f = (t) => { if (last) gaps.push(t - last); last = t; if (performance.now() < end) requestAnimationFrame(f); else done(); };
    requestAnimationFrame(f);
  });
  gaps.sort((a, b) => a - b);
  const at = (q) => gaps[Math.min(gaps.length - 1, Math.floor(gaps.length * q))] || Infinity;
  return [1000 / at(0.5), 1000 / at(0.95), at(1)];
}
const said = ([mid, low, gap]) => `${mid.toFixed(0)} (느린 5% ${low.toFixed(0)}, 멈춤 ${gap.toFixed(0)} ms)`;

// what one frame draws, all its passes (the renderer sets its count back at each pass), and at how many pixels a point
async function drawing() {
  const R = window.__y97.renderer, tick = () => new Promise(requestAnimationFrame);
  await tick();
  R.info.autoReset = false; R.info.reset();
  await tick();
  const { calls, triangles } = R.info.render;
  R.info.autoReset = true;
  return `${calls}번 ${(triangles / 1e6).toFixed(2)}M ×${R.getPixelRatio().toFixed(2)}`;
}

const LIGHT = 'devtest.html';
function address(i) { const q = new URLSearchParams(Q); q.set('n', i); return `play.html?${q}`; }
function leave(url) { st.leaving = true; save(); location.href = url; }

async function loaded() {
  while (!document.querySelector('#loadblock')?.classList.contains('done')) await nap(200);
  return performance.now();
}

// everything in, or 40 s: the frames while the late cells and textures come are another matter
async function settled() {
  for (const t0 = performance.now(); !window.__y97.campusLoaded && performance.now() - t0 < 40e3;) { show('나머지가 실리기를 기다리는 중'); await nap(500); }
  await nap(2000);
}

const TRIALS = {
  async again(t, via = false) {
    const [n = 10, rest = 0] = ARG.split(',').map(Number).filter(Boolean);
    st.i++;
    row(`${st.i}번째 ${secs(t)}초 · ${context()}${st.freed > 1 ? ` · 앞의 것 ${(st.freed / 1e6).toFixed(0)} MB 비움` : ''}`);
    await nap(500);
    if (rest) { document.querySelector('#start').click(); await nap(rest * 1000); }
    if (st.i >= n) return end();
    const url = address(st.i);
    leave(via ? `${LIGHT}?go=${encodeURIComponent(url.slice(url.indexOf('?')))}` : url);
  },
  via(t) { return TRIALS.again(t, true); },
  async back(t, kept = false) {
    const n = +ARG || 3;
    if (st.i++) row(`돌아옴 ${st.i - 1}: ${kept ? '그대로 되살아남' : `새로 불러옴 ${secs(t)}초`} · ${context()} · ${await drawn()}`);
    else await nap(6000);                       // (the late textures in: a page still fetching is not kept)
    if (st.i > n) return end();
    leave(`${LIGHT}?back`);
  },
  async fps() {
    const Y = window.__y97, spots = ARG.split(';').map((s) => s.split(',').map(Number)).filter((s) => s.length >= 2 && s.every(Number.isFinite));
    Y.autoScale.done = true;                    // (the scale stays: a step down in one run and not in the next hid what a change gained)
    document.querySelector('#start').click();
    await nap(3000);
    await settled();
    for (; st.i < spots.length; st.i++) {
      const [x, y] = spots[st.i], got = [];
      Y.player.teleport(x, y, 0);
      show(`${x}, ${y}: 실리기를 기다리는 중`);
      await nap(6000);
      for (let k = 0; k < 5; k++) {
        Y.player.teleport(x, y, k * Math.PI / 2);
        await nap(800);
        got.push(`${said(await frames(3500))} · ${await drawing()}`);
      }
      row(`${x}, ${y}: ${got.map((s, k) => `${'북서남동북'[k]} ${s}`).join('\n   ')}`);
    }
    end();
  },
  async fill() {
    const Y = window.__y97, spots = ARG.split(';').map((s) => s.split(',').map(Number)).filter((s) => s.length >= 2 && s.every(Number.isFinite));
    const was = Y.renderer.getPixelRatio(), at = (r) => Y.autoScale.apply(r);
    Y.autoScale.done = true;
    document.querySelector('#start').click();
    await nap(3000);
    await settled();
    for (; st.i < spots.length; st.i++) {
      const [x, y] = spots[st.i], got = [];
      Y.player.teleport(x, y, 0);
      show(`${x}, ${y}: 실리기를 기다리는 중`);
      await nap(6000);
      for (const k of [1.5, 1, 0.5, 1.5, 1, 0.5]) {
        at(k);
        await nap(800);
        got.push(`${said(await frames(3000))} · ${await drawing()}`);
      }
      at(was);
      row(`${x}, ${y} 북: ${got.join('\n   ')}`);
    }
    end();
  },
  async parts(t, cheap = false) {
    const Y = window.__y97, P = Y.post, c = P.composer, rts = [c.renderTarget1, c.renderTarget2];
    const spots = ARG.split(';').map((s) => s.split(',').map(Number)).filter((s) => s.length >= 2 && s.every(Number.isFinite));
    const hq = P.hq, was = rts.map((t) => t.samples), hidden = [];
    const way = (on, one, two) => {
      P.setHQ(on);
      c.readBuffer = rts[0]; c.writeBuffer = rts[1];
      [one, two].forEach((n, i) => { if (rts[i].samples !== n) { rts[i].samples = n; rts[i].dispose(); } });
    };
    const hide = (test) => Y.scene.traverse((o) => { if (o.isMesh && o.layers.mask && [o.material].flat().some((m) => test(o, m))) { hidden.push([o, o.layers.mask]); o.layers.mask = 0; } });
    const format = rts[0].texture.format, ao = P.ao.configuration, mode = [ao.aoSamples, ao.denoiseSamples, ao.denoiseIterations];
    const back = () => {
      for (const [o, m] of hidden) o.layers.mask = m;
      hidden.length = 0;
      if (rts[0].texture.internalFormat) { rts[0].texture.internalFormat = null; rts[0].texture.format = format; rts[0].dispose(); }
      [ao.aoSamples, ao.denoiseSamples, ao.denoiseIterations] = mode;
      if (ground && ground.onBeforeCompile !== own[0]) { [ground.onBeforeCompile, ground.customProgramCacheKey] = own; ground.needsUpdate = true; }
      way(hq, ...was);
    };
    let ground = null;
    Y.scene.traverse((o) => { if (o.isMesh && /^terrain_south/.test(o.name)) ground ??= o.material; });
    const own = ground && [ground.onBeforeCompile, ground.customProgramCacheKey];
    // the ground's shader with a piece of it taken out: its text edited after every edit of the game's own
    const without = (key, edit) => {
      if (!ground) return;
      ground.onBeforeCompile = (sh, r) => { own[0].call(ground, sh, r); const was = sh.fragmentShader; sh.fragmentShader = edit(was); if (sh.fragmentShader === was) row(`!! ${key}: 바뀐 것이 없음`); };
      ground.customProgramCacheKey = () => `${own[1].call(ground)}|devtest-${key}`;
      ground.needsUpdate = true;
    };
    const WAYS = cheap ? [
      ['지금', () => {}],
      ['AO 적게', () => { ao.aoSamples = 8; ao.denoiseSamples = 4; ao.denoiseIterations = 1; }],
      ['MSAA 32비트', () => { way(false, 4, 0); rts[0].texture.internalFormat = 'R11F_G11F_B10F'; rts[0].texture.format = 1022; rts[0].dispose(); }],      // (RGB)
      ['MSAA 2배', () => way(false, 2, 0)],
      ['둘 다 없음', () => way(false, 0, 0)],
      ['땅 환경광 없이', () => without('env', (f) => f.replace('#include <lights_fragment_maps>', ''))],
      ['땅 해 그림자 없이', () => without('sun', (f) => f.replace('bakedSun = sunBaked();', 'bakedSun = 1.0;'))],
      ['땅 안개 · 구름 없이', () => without('fog', (f) => f.replace('y97CloudPx = y97Cloud(vY97World);', 'y97CloudPx = 1.0;').replace(/gl_FragColor\.rgb = mix\(gl_FragColor\.rgb, y97FogColor[^;]*;/, ''))],
      ['땅 텍스처 없이', () => without('tex', (f) => f.replace('#include <common>', '#include <common>\n#define textureGrad(a, b, c, d) vec4(0.5)'))],
    ] : [
      ['지금', () => {}], ['AO', () => way(true, 0, 0)], ['MSAA 둘', () => way(false, 4, 4)], ['MSAA 하나', () => way(false, 4, 0)], ['둘 다 없음', () => way(false, 0, 0)],
      ['땅 없이', () => hide((o) => /^terrain_(near|south|north)/.test(o.name))], ['잎 없이', () => hide((o, m) => m.alphaTest > 0)],
    ];
    Y.autoScale.done = true;
    document.querySelector('#start').click();
    await nap(3000);
    await settled();
    for (; st.i < spots.length; st.i++) {
      const [x, y] = spots[st.i], got = WAYS.map(() => []);
      Y.player.teleport(x, y, 0);
      show(`${x}, ${y}: 실리기를 기다리는 중`);
      await nap(6000);
      let draws = '';
      for (let n = 0; n < 2; n++) for (const [k, [name, set]] of WAYS.entries()) {
        show(`${x}, ${y}: ${name}`);
        set();
        await nap(cheap ? 1500 : 800);           // (a shader to link)
        got[k].push((await frames(3000)).slice(0, 2).map((v) => v.toFixed(0)).join('/'));
        if (!k) draws = await drawing();
        back();
      }
      if (cheap && !Y.renderer.getContext().getExtension('EXT_color_buffer_float')) row('32비트 대상에 그릴 수 없는 기기: 「MSAA 32비트」는 무시할 것');
      row(`${x}, ${y} 북(중앙값/느린 5%) ${draws}\n   ${WAYS.map(([name], k) => `${name} ${got[k].join(' · ')}`).join('\n   ')}`);
    }
    end();
  },
  cheap(t) { return TRIALS.parts(t, true); },
  async jokgu() {
    const Y = window.__y97;
    document.querySelector('#start').click();
    await nap(1500);
    await settled();
    const g = await Y.loadJokgu();
    await g.start({ level: 'normal' });
    g.auto = true;
    await nap(3000);
    for (let k = 0, n = Math.ceil((+ARG || 60) / 10); k < n; k++) row(`족구 ${k * 10} ~ ${k * 10 + 10}초: ${said(await frames(10000))}`);
    g.auto = false;
    end();
    await nap(6000);
    box.style.opacity = '0.55';
    box.textContent = '이제 손으로: 스틱 · 버튼';
  },
};

if (TRIALS[KIND] && !st.end) {
  (document.body ?? document.documentElement).append(box);
  // (a load that began and neither ended nor left: the browser closed the page under it)
  if (st.open && !st.leaving) { st.closed++; st.rows.push(`!! ${st.i + 1}번째에서 페이지가 닫혔다 다시 열림`); }
  st.open = true; st.leaving = false;
  save(); show('불러오는 중');
  // (gone by the page's own doing, a reload for a newer deploy or under the service worker: a page the phone closes says nothing)
  addEventListener('pagehide', () => { if (!st.end) { st.leaving = true; st.freed = +window.__letgo || 0; save(); } });      // (onepage.js: heard before this)
  addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    st = JSON.parse(localStorage.getItem(KEY)) ?? st;
    st.leaving = false; save();
    if (KIND === 'back' && !window.__y97.renderer.getContext().isContextLost()) TRIALS.back(0, true);      // (lost: onepage.js loads it anew)
  });
  loaded().then((t) => TRIALS[KIND](t)).catch((e) => row(`오류: ${e.message}`));
} else if (TRIALS[KIND]) {
  document.body.append(box);
  end();
}
