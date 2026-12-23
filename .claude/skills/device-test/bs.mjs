#!/usr/bin/env node
// 실제 기기(BrowserStack Automate)의 브라우저로 게임을 열고 로딩이 어디까지 가는지, 얼마나 쓰는지 본다:
// 아이폰 · 아이패드(Safari), 안드로이드 폰(Chrome), 윈도우 데스크톱(Chrome · Edge · Firefox). 브라우저 확장 없이
// WebDriver(HTTP)만 쓴다: 세션을 열고, 주소로 가고, 페이지 안의 값을 읽고, 화면을 찍고, 세션을 닫는다.
//
//   set -a; . ./.envrc; set +a          (BROWSERSTACK_USERNAME · BROWSERSTACK_ACCESS_KEY, 밑줄 든 BROWSER_STACK_… 도 받음)
//   node .claude/skills/device-test/bs.mjs plan                      요금제 · 남은 병렬 세션 수
//   node .claude/skills/device-test/bs.mjs devices [ios|android|windows] [이름]     쓸 수 있는 기기 · 브라우저
//   node .claude/skills/device-test/bs.mjs run --device "iPhone 13" --os 17 --url "<주소>" [--secs 60] [--walk] [--out <폴더>]
//   node .claude/skills/device-test/bs.mjs run --device "Samsung Galaxy S23" --os 13.0 --url "<주소>" …
//   node .claude/skills/device-test/bs.mjs run --windows 11 [--browser chrome|edge|firefox] [--size 1920x1080] --url "<주소>" …
//   node .claude/skills/device-test/bs.mjs ladder --device "iPhone 13" --os 17 [--out <폴더>]
//        진단 주소 넷(가장 많이 뺀 것부터)을 기기를 새로 잡아 하나씩 엶: 처음 닫히는 주소가 원인
//
//   node .claude/skills/device-test/bs.mjs again --device "Samsung Galaxy S23" --os 13.0 --url "<주소>" [--url2 "<주소>"] [--times 10] [--rest 0] [--walk] [--via js] [--back "<다른 주소>"]
//        한 탭에서 같은 주소를 잇따라 엶(로딩이 끝나면 --rest 초 뒤 다음): 몇 번째에 닫히는지
//        (--url2 이면 둘을 번갈아: 앞 페이지가 방문 기록에 남음. 같은 주소는 기록을 새로 만들지 않음)
//        --via js: 둘째부터 WebDriver 대신 페이지 안에서 location 을 바꿔 감(링크를 누른 것과 같음)
//        --js "<코드>": 새 페이지가 보이자마자 한 번 돌림(배포하기 전에 고칠 방법을 실제 기기에서 시험)
//        --back 이면 둘째부터는 여는 대신 그 주소로 갔다가 뒤로 가기로 돌아와, 게임의 화면이 나오는지(컨텍스트가 살아 있는지) 봄
//
// 기기 이름이 iPhone · iPad 로 시작하면 Safari, 그 밖의 --device 는 안드로이드의 Chrome, --windows 는 데스크톱이다.
// --walk 는 로딩이 끝나면 시작 단추를 누른다(?memo=<쪽지 id> 주소면 그 쪽지 자리에서 걷기 시작: 한 곳의 측정에 씀).
// run 이 적는 것: 로딩 줄(#loadtext) · 퍼센트가 바뀔 때마다, 끝난 뒤 --secs 초 동안의 상태, 죽은 로딩의 안내
// (#loadnote), WebGL 컨텍스트를 잃은 창(#gl-lost), &gpulog 가 있으면 GPU 요청량(window.__gpu.line)과 화면의 진단
// 줄(「닫히기 전」 · 「더미」 · 「지난번」), 끝에 브라우저가 알려 준 그래픽 카드 이름 · 폰의 길인지 · 작은 텍스처
// 모드인지, GPU 요청량의 최대 · 마지막 로딩 표시의 시각 · 걷는 동안 마지막 20초의 초당 프레임 수.
// 그 아래 로딩 단계마다 시작된 시각(초).
// 페이지가 닫히면 폰의 브라우저가 저절로 다시 열고, 그 로딩의 안내와 「닫히기 전」 줄에 닫힌 자리가 나온다.
import fs from 'fs';
import path from 'path';

const USER = process.env.BROWSERSTACK_USERNAME || process.env.BROWSER_STACK_USERNAME;
const KEY = process.env.BROWSERSTACK_ACCESS_KEY || process.env.BROWSER_STACK_ACCESS_KEY;
const AUTH = 'Basic ' + Buffer.from(`${USER}:${KEY}`).toString('base64');
const HUB = 'https://hub-cloud.browserstack.com/wd/hub';
const SITE = 'https://yonsei-1997.benelog.net/play.html';
export const LADDER = ['?gpulog&skip=portraits,post,stream', '?gpulog&skip=portraits,post', '?gpulog&skip=portraits', '?gpulog'];

async function call(method, url, body) {
  const r = await fetch(url, { method, headers: { Authorization: AUTH, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const text = await r.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not JSON */ }
  if (!r.ok) throw new Error(`${method} ${url.replace(/^https:\/\/[^/]+/, '')}: ${r.status} ${(json?.value?.message ?? text).slice(0, 300)}`);
  return json;
}
const wd = (id, method, p, body) => call(method, `${HUB}/session/${id}${p}`, body).then((j) => j?.value);

function args(list) {
  const o = { _: [] };
  for (let i = 0; i < list.length; i++) {
    if (list[i].startsWith('--')) { const k = list[i].slice(2); o[k] = list[i + 1] && !list[i + 1].startsWith('--') ? list[++i] : true; } else o._.push(list[i]);
  }
  return o;
}

// 페이지 안에서 읽는 것(문자열로 보냄: WebDriver 의 execute/sync)
const STATE = `
  const q = (s) => document.querySelector(s), vis = (e) => !!e && !e.hidden;
  let rec = null; try { rec = sessionStorage.getItem('y97-load'); } catch (e) {}
  return { text: q('#loadtext') && q('#loadtext').textContent, pct: q('#loadpct') && q('#loadpct').textContent,
    done: !!(q('#loadblock') && q('#loadblock').classList.contains('done')), failed: !!(q('#loadbar') && q('#loadbar').classList.contains('failed')),
    note: vis(q('#loadnote')) ? q('#loadnote').innerText.replace(/\\s+/g, ' ') : null,
    lost: q('#gl-lost') ? q('#gl-lost').innerText.replace(/\\s+/g, ' ') : null,
    gpu: window.__gpu ? window.__gpu.line : null, peak: window.__gpu ? window.__gpu.peak : null,
    fps: window.__gpu ? window.__gpu.hist.slice(-20).map(function (h) { return h[8]; }).join(',') : null,
    mark: window.__y97 && window.__y97.loading && window.__y97.loading.state.marks.length ? window.__y97.loading.state.marks[window.__y97.loading.state.marks.length - 1][0] : null,
    marks: window.__y97 && window.__y97.loading ? window.__y97.loading.state.marks : null,
    walking: !!(q('#intro') && q('#intro').hidden), rec: rec,
    diag: Array.prototype.filter.call(document.querySelectorAll('body > div'), function (d) { return /^(닫히기 전|더미|지난번)/.test(d.textContent); }).map(function (d) { return d.textContent; }).join(' / ') || null,
    title: document.title, href: location.href };`;
// 한 번만 읽는 것: 브라우저 · 그래픽 카드(게임의 캔버스에서: 새 컨텍스트를 만들지 않음) · 게임이 고른 길
const ABOUT = `
  var c = document.querySelector('canvas'), gl = null, r = null;
  try { gl = c && (c.getContext('webgl2') || c.getContext('webgl')); var e = gl && gl.getExtension('WEBGL_debug_renderer_info'); r = gl && gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER); } catch (x) {}
  return { ua: navigator.userAgent, gpu: r, screen: screen.width + ' x ' + screen.height + ' @' + devicePixelRatio, mem: navigator.deviceMemory || null,
    touch: matchMedia('(pointer: coarse)').matches, lite: window.__y97 && typeof window.__y97.lite === 'boolean' ? window.__y97.lite : null };`;

// 세션의 capabilities: 아이폰 · 아이패드 = Safari, 그 밖의 기기 = 안드로이드의 Chrome, windows = 데스크톱
export function capsFor({ device, os, windows, browser, size, name }) {
  const common = { sessionName: name, buildName: 'device-test', consoleLogs: 'errors', idleTimeout: 120 };
  if (windows) {
    const b = { chrome: 'Chrome', edge: 'Edge', firefox: 'Firefox' }[String(browser ?? 'chrome').toLowerCase()];
    if (!b) throw new Error('--browser chrome | edge | firefox');
    return { label: `Windows ${windows} ${b}`, caps: { browserName: b, browserVersion: 'latest', 'bstack:options': { ...common, os: 'Windows', osVersion: String(windows), resolution: size ?? '1920x1080' } } };
  }
  const apple = /^(iPhone|iPad)/.test(device);
  return { label: `${device} ${apple ? 'iOS' : 'Android'} ${os}`, caps: { browserName: apple ? 'safari' : 'chrome', 'bstack:options': { ...common, deviceName: device, osVersion: String(os), realMobile: 'true' } } };
}

async function run({ device, os, windows = null, browser = null, size = null, url, secs = 45, walk = false, out = null, name = null }) {
  if (!USER || !KEY) throw new Error('BROWSERSTACK_USERNAME / BROWSERSTACK_ACCESS_KEY 가 없음(.envrc)');
  const t0 = Date.now(), T = () => ((Date.now() - t0) / 1000).toFixed(0).padStart(4);
  const want = capsFor({ device, os, windows, browser, size, name: name ?? url.replace(/^.*\//, '').slice(0, 80) });
  const caps = { capabilities: { alwaysMatch: want.caps } };
  const s = await call('POST', `${HUB}/session`, caps);
  const id = s.value.sessionId;
  console.log(T(), `세션 ${id} · ${want.label}`);
  const result = { device: want.label, os, url, id, about: null, loads: 0, done: false, lost: null, notes: [], gpu: null, walked: false, error: null };
  try {
    await wd(id, 'POST', '/url', { url });
    let last = '', doneAt = 0, lastPct = null;
    for (;;) {
      await new Promise((r) => setTimeout(r, 2000));
      let st;
      try { st = await wd(id, 'POST', '/execute/sync', { script: STATE, args: [] }); } catch (e) { console.log(T(), '읽기 실패:', e.message.slice(0, 160)); st = null; }
      if (st) {
        const line = `${st.pct ?? ''} ${st.text ?? ''}${st.gpu ? ' · ' + st.gpu : ''}${st.lost ? ' · [컨텍스트 잃음] ' + st.lost : ''}${st.note ? ' · [안내] ' + st.note : ''}${st.diag ? ' · [진단] ' + st.diag : ''}${/repeatedly|문제가 반복/.test(st.title + (st.text ?? '')) ? ' · [Safari 오류 쪽]' : ''}`;
        if (line !== last) { console.log(T(), line.slice(0, 400)); last = line; }
        // (퍼센트가 뒤로 갔으면 페이지가 닫혔다 다시 열린 것)
        const pct = parseInt(st.pct) || 0;
        if (lastPct !== null && pct < lastPct - 20 && !st.done) { result.loads++; console.log(T(), '로딩이 처음부터 다시 시작됨'); }
        lastPct = st.done ? 100 : pct;
        if (st.note && !result.notes.includes(st.note)) result.notes.push(st.note);
        if (st.diag && /닫히기 전|지난번/.test(st.diag) && !result.loads) result.loads = 1;     // (이 탭이 한 번 닫혔다 다시 열린 것)
        if (st.gpu) result.gpu = st.gpu;
        if (st.mark) result.mark = st.mark;
        if (st.marks && st.marks.length) result.marks = st.marks;
        if (st.peak) result.peak = st.peak;
        if (st.fps && st.walking) result.fps = st.fps;
        if (st.lost) result.lost = st.lost;
        if (st.done && !doneAt) {
          doneAt = Date.now(); result.done = true;
          console.log(T(), '로딩 끝');
          if (!result.about) {
            result.about = await wd(id, 'POST', '/execute/sync', { script: ABOUT, args: [] }).catch(() => null);
            if (result.about) console.log(T(), `그래픽 카드: ${result.about.gpu ?? '모름'} · 화면 ${result.about.screen}${result.about.mem ? ` · 램 ${result.about.mem} GB(브라우저가 알려 준 값)` : ''} · ${result.about.touch ? '폰의 길' : '데스크톱의 길'}${result.about.lite === null ? '' : result.about.lite ? ' · 작은 텍스처 모드' : ' · 보통 모드'}`);
          }
          if (walk) {
            // (?memo= · ?card= 주소면 카드의 「그 자리로 가기」, 아니면 「캠퍼스 산책하기」)
            await wd(id, 'POST', '/execute/sync', { script: 'var q = document.querySelector("#quick-go"), b = q && q.offsetParent ? q : document.querySelector("#start"); if (b && !b.disabled) b.click(); return !!b;', args: [] }).catch(() => {});
            console.log(T(), '시작 단추 누름');
          }
        }
        if (st.walking) result.walked = true;
        if (st.done === false && doneAt && !st.lost) { doneAt = 0; result.done = false; }      // (다시 열림)
      }
      if (doneAt && Date.now() - doneAt > secs * 1000) break;
      if (Date.now() - t0 > (secs + 150) * 1000) { console.log(T(), '시간 넘김'); break; }
    }
    if (out) {
      fs.mkdirSync(out, { recursive: true });
      const png = await wd(id, 'GET', '/screenshot').catch(() => null);
      if (png) { const f = path.join(out, `${want.label.replace(/\s+/g, '_')}_${Date.now()}.png`); fs.writeFileSync(f, Buffer.from(png, 'base64')); console.log(T(), '화면:', f); }
    }
  } catch (e) {
    result.error = e.message;
    console.log(T(), '오류:', e.message.slice(0, 300));
  } finally {
    await wd(id, 'DELETE', '').catch(() => {});
  }
  console.log(T(), `결과: ${result.done ? '로딩 끝' : '로딩 못 끝냄'}${result.loads ? `, 다시 열림 ${result.loads}번` : ''}${result.lost ? ', 컨텍스트 잃음' : ''}${result.walked ? ', 걷기 시작' : ''}${result.gpu ? ` · ${result.gpu}` : ''}${result.peak ? ` · 최대 ${result.peak} MB` : ''}${result.mark ? ` · 마지막 로딩 표시 ${(result.mark / 1000).toFixed(1)}초` : ''}${result.fps ? ` · 마지막 20초의 초당 프레임 ${result.fps}` : ''}`);
  if (result.marks) {              // (같은 글이 이어지면 처음 나온 때)
    const at = new Map();
    for (const [t, k] of result.marks) if (k && !at.has(k)) at.set(k, t);
    console.log(T(), '단계가 시작된 시각:', [...at].map(([k, t]) => `${k} ${(t / 1000).toFixed(1)}`).join(' · '));
  }
  console.log(T(), `녹화 · 콘솔: https://automate.browserstack.com/dashboard/v2/sessions/${id}`);
  return result;
}

// 한 탭에서 되풀이해 열기. 접속마다 한 줄: 로딩이 끝난 시각(페이지 시계), GPU 요청량, 그 접속이 앞 페이지와 다른
// 페이지인지(performance.timeOrigin), 되살아난 페이지인지, 캔버스의 컨텍스트가 살아 있는지. 탭이 닫혔으면 드라이버의 오류나
// 로딩 카드의 「닫고 다시 열었어요」로 안다.
const LIVE = `
  var c = document.querySelector('canvas'), gl = null; try { gl = c && (c.getContext('webgl2') || c.getContext('webgl')); } catch (x) {}
  var n = performance.getEntriesByType('navigation')[0];
  return { why: n && n.notRestoredReasons ? JSON.stringify((n.notRestoredReasons.reasons || []).map(function (r) { return r.reason; })) : null, born: Math.round(performance.timeOrigin), now: Math.round(performance.now()), nav: n && n.type, alive: !!gl && !gl.isContextLost(), hidden: document.hidden };`;
async function again({ device, os, url, url2 = null, times = 10, rest = 0, walk = false, back = null, via = null, code = null, out = null }) {
  if (!USER || !KEY) throw new Error('BROWSERSTACK_USERNAME / BROWSERSTACK_ACCESS_KEY 가 없음(.envrc)');
  const t0 = Date.now(), T = () => ((Date.now() - t0) / 1000).toFixed(0).padStart(4), nap = (ms) => new Promise((r) => setTimeout(r, ms));
  const want = capsFor({ device, os, name: `again ${url.replace(/^.*\//, '').slice(0, 70)}` });
  const id = (await call('POST', `${HUB}/session`, { capabilities: { alwaysMatch: want.caps } })).value.sessionId;
  const js = (script) => wd(id, 'POST', '/execute/sync', { script, args: [] });
  console.log(T(), `세션 ${id} · ${want.label}`);
  let ok = 0, why = null;
  // (로딩이 끝날 때까지: 끝난 상태를 돌려줌. 닫힌 자국이 있으면 던짐)
  let ran = 0;
  const loaded = async (bornBefore) => {
    let said = Date.now();
    for (const start = Date.now(); Date.now() - start < 120e3; await nap(1000)) {
      const live = await js(LIVE);
      if (Date.now() - said > 15e3) { said = Date.now(); console.log(T(), '기다리는 중:', JSON.stringify({ ...live, before: bornBefore }), ((await js(STATE)).text ?? '').slice(0, 60)); }
      if (live.born === bornBefore) continue;                 // (아직 앞 페이지)
      if (code && ran !== live.born) { ran = live.born; await js(code); }
      const st = await js(STATE);
      if (/닫고 다시 열었어요/.test(st.note ?? '') || /닫히기 전/.test(st.diag ?? '')) throw new Error(`닫힘: ${st.note ?? st.diag}`);
      if (st.lost) throw new Error(`컨텍스트 잃음: ${st.lost}`);
      if (st.done) return { ...st, ...live };
    }
    throw new Error('120초 안에 로딩이 끝나지 않음');
  };
  try {
    let born = 0, was = 0;
    for (let i = 1; i <= times; i++) {
      if (via === 'js' && !back && i > 1) await js(`setTimeout(function () { location.href = ${JSON.stringify(url2 && i % 2 === 0 ? url2 : url)}; }, 50); return 1;`);
      else if (!back || i === 1) await wd(id, 'POST', '/url', { url: url2 && i % 2 === 0 ? url2 : url });
      else {
        await wd(id, 'POST', '/url', { url: back });
        await nap(3000);
        await wd(id, 'POST', '/back', {});
        await nap(2000);
        born = 0;
      }
      const st = await loaded(born);
      const same = was === st.born; born = was = st.born;
      ok = i;
      console.log(T(), `${i}번째: ${((st.marks?.at(-1)?.[0] ?? 0) / 1000).toFixed(1)}초 · ${st.nav}${same ? ' · 같은 페이지' : ''}${st.why ? ` · 되살리지 못한 까닭 ${st.why}` : ''} · 페이지 나이 ${(st.now / 1000).toFixed(0)}초 · 컨텍스트 ${st.alive ? '살아 있음' : '없음'} · ${st.gpu ?? ''}`);
      if (walk) await js('var b = document.querySelector("#start"); if (b && !b.disabled) b.click(); return 1;');
      if (rest) await nap(rest * 1000);
      if (out && back) {
        fs.mkdirSync(out, { recursive: true });
        const png = await wd(id, 'GET', '/screenshot').catch(() => null);
        if (png) { const f = path.join(out, `again_${want.label.replace(/\s+/g, '_')}_${i}.png`); fs.writeFileSync(f, Buffer.from(png, 'base64')); console.log(T(), '화면:', f); }
      }
    }
  } catch (e) { why = e.message.slice(0, 300); } finally { await wd(id, 'DELETE', '').catch(() => {}); }
  console.log(T(), `결과: ${ok}/${times}번 열림${why ? ` · ${ok + 1}번째에 ${why}` : ''}`);
  return { ok, why };
}

const [cmd, ...rest] = process.argv.slice(2);
const a = args(rest);
if (cmd === 'plan') {
  console.log(JSON.stringify(await call('GET', 'https://api.browserstack.com/automate/plan.json'), null, 1));
} else if (cmd === 'devices') {
  const list = await call('GET', 'https://api.browserstack.com/automate/browsers.json');
  const kinds = ['ios', 'android', 'windows'], kind = kinds.includes((a._[0] ?? '').toLowerCase()) ? a._.shift().toLowerCase() : null;
  const want = a._.join(' ').toLowerCase();
  const rows = new Set();
  for (const b of list) {
    const os = String(b.os).toLowerCase();
    if (!kinds.includes(os) || (kind && os !== kind)) continue;
    if (os === 'windows') {
      // (데스크톱은 브라우저마다 가장 새 판만: run 이 latest 로 엶)
      if (!['chrome', 'edge', 'firefox'].includes(b.browser)) continue;
      const row = `Windows ${b.os_version}\t ${b.browser}`;
      if (!want || row.toLowerCase().includes(want)) rows.add(row);
    } else if (b.real_mobile !== false && (b.device || '').toLowerCase().includes(want)) rows.add(`${b.device}\t ${os === 'ios' ? 'iOS' : 'Android'} ${b.os_version}`);
  }
  console.log([...rows].sort().join('\n'));
} else if (cmd === 'run') {
  if ((!a.device && !a.windows) || !a.url) throw new Error('run --device "iPhone 13" --os 17 --url <주소>   |   run --device "Samsung Galaxy S23" --os 13.0 --url <주소>   |   run --windows 11 --browser chrome --url <주소>');
  if (a.device && !a.os) throw new Error('--os <버전> (devices 로 확인)');
  await run({ device: a.device, os: a.os, windows: a.windows === true ? '11' : a.windows ?? null, browser: a.browser ?? null, size: a.size ?? null, url: a.url, secs: +(a.secs ?? 45), walk: !!a.walk, out: a.out ?? null });
} else if (cmd === 'again') {
  if (!a.device || !a.os || !a.url) throw new Error('again --device "Samsung Galaxy S23" --os 13.0 --url <주소> [--times 10] [--rest 0] [--walk] [--back <주소>]');
  const r = await again({ device: a.device, os: a.os, url: a.url, url2: a.url2 ?? null, times: +(a.times ?? 10), rest: +(a.rest ?? 0), walk: !!a.walk, back: a.back ?? null, via: a.via ?? null, code: a.js ?? null, out: a.out ?? null });
  process.exitCode = r.why ? 1 : 0;
} else if (cmd === 'ladder') {
  if (!a.device || !a.os) throw new Error('ladder --device "iPhone 13" --os 17');
  const rows = [];
  for (const q of LADDER) {
    console.log(`\n== ${q}`);
    const r = await run({ device: a.device, os: a.os, url: SITE + q, secs: +(a.secs ?? 30), walk: true, out: a.out ?? null });
    rows.push([q, r]);
    if (!r.done || r.lost || r.loads) { console.log('여기서 멈춤: 이 주소에서 되돌린 것이 원인 후보'); break; }
  }
  console.log('\n' + rows.map(([q, r]) => `${r.done && !r.lost && !r.loads ? '통과' : '실패'}  ${q}  ${r.gpu ?? ''}`).join('\n'));
} else {
  console.log('bs.mjs plan | devices [ios|android|windows] [이름] | run --device … --os … --url … | run --windows 11 --browser chrome --url … | ladder --device … --os …');
}
