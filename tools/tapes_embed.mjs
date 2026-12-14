// 테이프의 곡마다 퍼 간 YouTube 플레이어(IFrame API)에서 재생되는지 본다(tools/tapes.py 머리말).
// 음반사가 「YouTube 에서만 재생」으로 막아 둔 곡은 오류 101 · 150 이 난다.
//
//   node tools/tapes_embed.mjs              # .cache/tapes_raw.json 의 모든 곡과 tapes.py ALT 의 영상 → .cache/tapes_check.json
//   node tools/tapes_embed.mjs --new        # 그 가운데 .cache/tapes_check.json 에 없는 영상만 보고 그 파일에 더함
//   node tools/tapes_embed.mjs <id> <id>…   # 그 영상만(결과는 화면에만)
//
// 헤드리스 Chromium 한 페이지(소리 끔)에 플레이어 하나를 띄우고 곡을 차례로 불러, 재생이 시작되면 ok, 오류면 그 번호.
// 페이지는 게임 사이트의 주소로 연다(아래 SITE: file:// · 127.0.0.1 에서는 플레이어가 출처를 몰라 거절하거나 막음).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const require = createRequire('/home/benelog/.npm/_npx/e41f203b7505f1fb/node_modules/');
const { chromium } = require('playwright');

const CHECK = path.join(ROOT, '.cache/tapes_check.json');
const fresh = process.argv[2] === '--new';
let ids = fresh ? [] : process.argv.slice(2);
const all = !ids.length;
const before = fresh && fs.existsSync(CHECK) ? JSON.parse(fs.readFileSync(CHECK, 'utf8')) : [];
if (all) {
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, '.cache/tapes_raw.json'), 'utf8'));
  ids = raw.flatMap((a) => a.tracks.map((t) => t.v));
  const alt = JSON.parse(execFileSync('python3', ['-I', '-c', 'import json,sys; sys.path.insert(0, "tools"); import tapes; print(json.dumps(list(tapes.ALT.values())))'], { cwd: ROOT, encoding: 'utf8' }));
  ids.push(...alt);
  if (fresh) { const seen = new Set(before.map((r) => r.v)); ids = [...new Set(ids)].filter((v) => !seen.has(v)); }
}

const PAGE = `<!doctype html><meta charset="utf-8"><div id="p"></div><script>
window.results = []; window.done = false;
const ids = ${JSON.stringify(ids)};
let i = 0, player, timer, cur;
function next() {
  clearTimeout(timer);
  if (i >= ids.length) { window.done = true; return; }
  cur = ids[i++];
  player.loadVideoById(cur);
  timer = setTimeout(() => { results.push({ v: cur, ok: false, why: 'timeout' }); next(); }, 12000);
}
window.onYouTubeIframeAPIReady = () => {
  player = new YT.Player('p', { width: 320, height: 180, playerVars: { autoplay: 1, mute: 1, playsinline: 1 },
    events: {
      onReady: () => { player.mute(); next(); },
      onStateChange: (e) => { if (e.data === 1) { results.push({ v: cur, ok: true, s: Math.round(player.getDuration()) }); next(); } },
      onError: (e) => { results.push({ v: cur, ok: false, why: e.data }); next(); },
    } });
};
</script><script src="https://www.youtube.com/iframe_api"></script>`;

// 페이지는 게임 사이트의 주소로 연다(그 요청만 이 도구가 가로채 위의 페이지를 줌). 해외 음반사 영상 · 「- Topic」 음원 몇은
// 퍼 간 페이지의 출처를 보고 막아서, 127.0.0.1 에서는 게임 사이트에서 재생되는 곡도 150 이 났다(2026-12-15, 사용자의 Chrome
// 에서 게임 사이트로 확인)
const SITE = 'https://yonsei-1997.benelog.net/__tapes_embed';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage();
await p.route(SITE, (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: PAGE }));
await p.goto(SITE);
let res = [];
for (let k = 0; k < ids.length * 6 + 20; k++) {
  await p.waitForTimeout(2000);
  const r = await p.evaluate(() => ({ done: window.done, results: window.results }));
  res = r.results;
  if (r.done) break;
}
await b.close();
const bad = res.filter((r) => !r.ok);
console.log(`${res.length} 곡: 재생 ${res.length - bad.length} · 안 됨 ${bad.length}`);
for (const r of bad) console.log('  안 됨', r.v, r.why);
if (all) fs.writeFileSync(CHECK, JSON.stringify([...before, ...res]));
else for (const r of res) if (r.ok) console.log('  재생', r.v, r.s);
