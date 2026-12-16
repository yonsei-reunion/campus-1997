#!/usr/bin/env node
// 실제 아이폰(BrowserStack Automate)의 Safari 로 게임을 열고 로딩이 어디까지 가는지 본다. 브라우저 확장 없이
// WebDriver(HTTP)만 쓴다: 세션을 열고, 주소로 가고, 페이지 안의 값을 읽고, 화면을 찍고, 세션을 닫는다.
//
//   set -a; . ./.envrc; set +a          (BROWSERSTACK_USERNAME · BROWSERSTACK_ACCESS_KEY, 밑줄 든 BROWSER_STACK_… 도 받음)
//   node .claude/skills/iphone-test/bs.mjs plan                      남은 병렬 세션 수 · 요금제
//   node .claude/skills/iphone-test/bs.mjs devices [iPhone 13]       쓸 수 있는 아이폰(기기 · iOS)
//   node .claude/skills/iphone-test/bs.mjs run --device "iPhone 13" --os 17 --url "<주소>" [--secs 60] [--walk] [--out <폴더>]
//   node .claude/skills/iphone-test/bs.mjs ladder --device "iPhone 13" --os 17 [--out <폴더>]
//        진단 주소 넷(가장 많이 뺀 것부터)을 기기를 새로 잡아 하나씩 엶: 처음 닫히는 주소가 원인
//
// run 이 적는 것: 로딩 줄(#loadtext) · 퍼센트가 바뀔 때마다, 끝난 뒤 --secs 초 동안의 상태, 죽은 로딩의 안내
// (#loadnote), WebGL 컨텍스트를 잃은 창(#gl-lost), &gpulog 가 있으면 GPU 요청량(window.__gpu.line)과 화면의 진단
// 줄(「닫히기 전」 · 「더미」 · 「지난번」).
// 페이지가 닫히면 Safari 가 저절로 다시 열고, 그 로딩의 안내와 「닫히기 전」 줄에 닫힌 자리가 나온다.
// 2026-12-16: .envrc 의 키로 401 이 나와 실제 세션으로는 아직 돌려 보지 못했다(SKILL.md 「Automate」).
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
    gpu: window.__gpu ? window.__gpu.line : null, walking: !!(q('#intro') && q('#intro').hidden), rec: rec,
    diag: Array.prototype.filter.call(document.querySelectorAll('body > div'), function (d) { return /^(닫히기 전|더미|지난번)/.test(d.textContent); }).map(function (d) { return d.textContent; }).join(' / ') || null,
    title: document.title, href: location.href };`;

async function run({ device, os, url, secs = 45, walk = false, out = null, name = null }) {
  if (!USER || !KEY) throw new Error('BROWSERSTACK_USERNAME / BROWSERSTACK_ACCESS_KEY 가 없음(.envrc)');
  const t0 = Date.now(), T = () => ((Date.now() - t0) / 1000).toFixed(0).padStart(4);
  const caps = { capabilities: { alwaysMatch: { browserName: 'safari', 'bstack:options': {
    deviceName: device, osVersion: String(os), realMobile: 'true', sessionName: name ?? url.replace(/^.*\//, '').slice(0, 80),
    buildName: 'iphone-test', consoleLogs: 'errors', idleTimeout: 120 } } } };
  const s = await call('POST', `${HUB}/session`, caps);
  const id = s.value.sessionId;
  console.log(T(), `세션 ${id} · ${s.value.capabilities?.deviceName ?? device} iOS ${s.value.capabilities?.platformVersion ?? os}`);
  const result = { device, os, url, id, loads: 0, done: false, lost: null, notes: [], gpu: null, walked: false, error: null };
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
        if (st.lost) result.lost = st.lost;
        if (st.done && !doneAt) {
          doneAt = Date.now(); result.done = true;
          console.log(T(), '로딩 끝');
          if (walk) {
            await wd(id, 'POST', '/execute/sync', { script: 'var b = document.querySelector("#start"); if (b && !b.disabled) b.click(); return !!b;', args: [] }).catch(() => {});
            console.log(T(), '「캠퍼스 산책하기」 누름');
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
      if (png) { const f = path.join(out, `${device.replace(/\s+/g, '_')}_${os}_${Date.now()}.png`); fs.writeFileSync(f, Buffer.from(png, 'base64')); console.log(T(), '화면:', f); }
    }
  } catch (e) {
    result.error = e.message;
    console.log(T(), '오류:', e.message.slice(0, 300));
  } finally {
    await wd(id, 'DELETE', '').catch(() => {});
  }
  console.log(T(), `결과: ${result.done ? '로딩 끝' : '로딩 못 끝냄'}${result.loads ? `, 다시 열림 ${result.loads}번` : ''}${result.lost ? ', 컨텍스트 잃음' : ''}${result.walked ? ', 걷기 시작' : ''}${result.gpu ? ` · ${result.gpu}` : ''}`);
  console.log(T(), `녹화 · 콘솔: https://automate.browserstack.com/dashboard/v2/sessions/${id}`);
  return result;
}

const [cmd, ...rest] = process.argv.slice(2);
const a = args(rest);
if (cmd === 'plan') {
  console.log(JSON.stringify(await call('GET', 'https://api.browserstack.com/automate/plan.json'), null, 1));
} else if (cmd === 'devices') {
  const list = await call('GET', 'https://api.browserstack.com/automate/browsers.json');
  const want = a._.join(' ') || 'iPhone';
  const rows = [...new Set(list.filter((b) => b.os === 'ios' && (b.device || '').includes(want)).map((b) => `${b.device}\t iOS ${b.os_version}`))].sort();
  console.log(rows.join('\n'));
} else if (cmd === 'run') {
  if (!a.device || !a.url) throw new Error('run --device "iPhone 13" --os 17 --url <주소>');
  await run({ device: a.device, os: a.os ?? '17', url: a.url, secs: +(a.secs ?? 45), walk: !!a.walk, out: a.out ?? null });
} else if (cmd === 'ladder') {
  if (!a.device) throw new Error('ladder --device "iPhone 13" --os 17');
  const rows = [];
  for (const q of LADDER) {
    console.log(`\n== ${q}`);
    const r = await run({ device: a.device, os: a.os ?? '17', url: SITE + q, secs: +(a.secs ?? 30), walk: true, out: a.out ?? null });
    rows.push([q, r]);
    if (!r.done || r.lost || r.loads) { console.log('여기서 멈춤: 이 주소에서 되돌린 것이 원인 후보'); break; }
  }
  console.log('\n' + rows.map(([q, r]) => `${r.done && !r.lost && !r.loads ? '통과' : '실패'}  ${q}  ${r.gpu ?? ''}`).join('\n'));
} else {
  console.log('bs.mjs plan | devices [이름] | run --device … --os … --url … | ladder --device … --os …');
}
