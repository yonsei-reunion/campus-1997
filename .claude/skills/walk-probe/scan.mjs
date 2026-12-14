// 떨어지는 곳 훑기: 구역 안 격자(0.5 m)의 출발점마다 여덟 방향으로 가상의 사람을 걸려(게임의 걸음 그대로:
// web/src/player.js walkStep, 4 cm 씩), 한 걸음에 1 m 넘게 떨어지는 곳을 찾는다. 길을 손으로 적는 walk.mjs 와 달리
// 둑 · 옹벽 · 데크 · 계단의 열린 가장자리를 빠짐없이 본다.
//   node .claude/skills/walk-probe/scan.mjs <포트> <x0,y0,x1,y1> [--grid 0.5] [--len 1.0] [--drop 1.0] [--json <파일>] [--query ?touch]
//   구역: 캠퍼스 좌표 m (x = 동, y = 북)의 두 모서리
//   --len    방향마다 걷는 거리(m). 그 안에서 떨어지거나 막히면 그 방향을 그친다
//   --drop   떨어짐으로 볼 한 걸음의 내려감(m)
//   --json   떨어진 걸음 모두를 파일로
// 출발점: 그 자리 위에서 아래로 처음 닿는 걷는 면(groundAt(…, 400): 데크 · 계단 · 지형의 맨 위). 건물 안
// (col.insideBuilding)과, 제자리 한 걸음에 5 cm 넘게 밀리는 곳(충돌체 · 벽 속이나 그 곁)은 뺀다(벽 속에서 나서면 거짓
// 떨어짐이 쏟아진다). 데크 밑 · 다리 밑처럼 위에 걷는 면이 겹친 아래층은 출발점이 되지 않는다.
// 내는 것: 떨어진 걸음을 떨어진 자리의 1 m 칸으로 묶어, 칸마다 수 · 가장 큰 낙차 · 보기 하나(출발점, 방향 도: 0 = 동,
// 90 = 북, 전 · 뒤 높이는 해발). 떨어진 곳이 있으면 끝 코드 1.
// 쓸모: 땅 · 계단 · 데크를 고친 뒤 그 둘레를 한 번에(2026-11-22 캡슐 시험, 2026-12-15 연희관 앞 정원 계단에서 쓴 방법).
// 50 x 50 m 가 몇 분 걸린다. 떨어진 곳은 walk.mjs 의 길로 옮겨 그 방향 그대로 다시 걸려 보고, 고칠 수 없는 낭떠러지는
// tools/walkguard97.py(SKILL.md 6).
import fs from 'fs';
import { openGame } from '../../../tools/lib/game.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const grid = +opt('grid', 0.5), len = +opt('len', 1.0), drop = +opt('drop', 1.0);
const jsonOut = opt('json', null), query = opt('query', '');
const [port, box] = args.filter((a) => !a.startsWith('--'));
const B = box?.split(',').map(Number);
if (!port || !B || B.length !== 4 || B.some((v) => !Number.isFinite(v))) {
  console.error('usage: node scan.mjs <port> <x0,y0,x1,y1> [--grid 0.5] [--len 1.0] [--drop 1.0] [--json out.json] [--query ?touch]');
  process.exit(2);
}
const [x0, x1] = [Math.min(B[0], B[2]), Math.max(B[0], B[2])], [y0, y1] = [Math.min(B[1], B[3]), Math.max(B[1], B[3])];

const game = await openGame({ port, query, size: [800, 600], settle: 4000 });
const page = game.page;
await page.waitForFunction(() => window.__y97.player?.walk?.length > 1, null, { timeout: 300000 });
// (the halls round the box in first: their walls and the walk faces under their roofs)
await page.evaluate(async (c) => {
  for (const [x, y] of c) { const w = window.__y97.chunks?.ensure(x, y); if (w) await w; }
}, [[x0, y0], [x1, y0], [x0, y1], [x1, y1], [(x0 + x1) / 2, (y0 + y1) / 2]]);

const rows = [];
for (let y = y0; y <= y1 + 1e-9; y += grid) rows.push(+y.toFixed(3));
const falls = [];
const tally = { starts: 0, skipped: 0, walks: 0 };
const t0 = Date.now();
for (let i = 0; i < rows.length; i += 4) {
  const r = await page.evaluate(({ ys, x0, x1, grid, len, drop }) => {
    const P = window.__y97.player, r2 = (v) => +v.toFixed(2);
    const out = { falls: [], starts: 0, skipped: 0, walks: 0 };
    const DIRS = 8, STEP = 0.04, n = Math.ceil(len / STEP);
    for (const sy of ys) for (let sx = x0; sx <= x1 + 1e-9; sx += grid) {
      if (P.col.insideBuilding(sx, sy)) continue;
      const h0 = P.groundAt(sx, -sy, 400);
      if (h0 === null) continue;
      out.starts++;
      const s0 = P.walkStep(sx, h0, -sy, sx, -sy);
      if (s0.edge || Math.hypot(s0.x - sx, -s0.z - sy) > 0.05) { out.skipped++; continue; }
      for (let k = 0; k < DIRS; k++) {
        const a = 2 * Math.PI * k / DIRS, ux = Math.cos(a), uy = Math.sin(a);
        let x = sx, y = sy, h = h0, stuck = 0;
        out.walks++;
        for (let j = 0; j < n; j++) {
          const st = P.walkStep(x, h, -y, x + ux * STEP, -(y + uy * STEP));
          if (st.edge) break;
          const nx = st.x, ny = -st.z, dz = st.g - h;
          if (dz < -drop) { out.falls.push([r2(sx), r2(sy), k * 360 / DIRS, r2(nx), r2(ny), r2(h), r2(st.g)]); break; }
          if (dz > 0.45) break;
          if ((nx - x) * ux + (ny - y) * uy < 0.005) { if (++stuck > 10) break; } else stuck = 0;
          x = nx; y = ny; h = st.g;
        }
      }
    }
    return out;
  }, { ys: rows.slice(i, i + 4), x0, x1, grid, len, drop });
  falls.push(...r.falls);
  tally.starts += r.starts; tally.skipped += r.skipped; tally.walks += r.walks;
  process.stderr.write(`\r[scan] y ${rows[Math.min(rows.length - 1, i + 3)]} / ${y1} · 떨어짐 ${falls.length} · ${Math.round((Date.now() - t0) / 1000)} s`);
}
process.stderr.write('\n');

// by the 1 m cell where it fell
const cells = new Map();
for (const f of falls) {
  const key = `${Math.floor(f[3])},${Math.floor(f[4])}`;
  const c = cells.get(key) || { cell: key.split(',').map(Number), n: 0, maxDrop: 0, eg: null };
  c.n++;
  if (f[5] - f[6] > c.maxDrop) { c.maxDrop = +(f[5] - f[6]).toFixed(2); c.eg = f; }
  cells.set(key, c);
}
const list = [...cells.values()].sort((a, b) => b.n - a.n || b.maxDrop - a.maxDrop);
console.log(`구역 x ${x0} ~ ${x1}, y ${y0} ~ ${y1} · 격자 ${grid} m · 출발점 ${tally.starts}(뺀 것 ${tally.skipped}) · 걸음 ${tally.walks} · `
  + `떨어짐 ${falls.length}(칸 ${list.length})`);
for (const c of list.slice(0, 40)) {
  const [sx, sy, dir, , , h, g] = c.eg;
  console.log(`  칸 (${c.cell[0]}, ${c.cell[1]}): ${c.n}번, 가장 큰 낙차 ${c.maxDrop} m · 보기: (${sx}, ${sy})에서 ${dir}°, ${h} → ${g}`);
}
if (list.length > 40) console.log(`  … 칸 ${list.length - 40}개 더 (--json)`);
const walls = await page.evaluate(() => window.__y97.player.walls.length);
console.log(`wall meshes ${walls}`);
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ box: [x0, y0, x1, y1], grid, len, drop, ...tally, falls }, null, 1));
const shown = game.errors.filter((e) => !/font|403|Failed to load resource/i.test(e));
if (shown.length) console.log('console errors:\n' + shown.slice(0, 5).join('\n'));
await game.close();
process.exit(falls.length ? 1 : 0);
