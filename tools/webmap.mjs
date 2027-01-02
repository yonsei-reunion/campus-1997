// 지도(web/src/mapview.js: 첫 페이지의 「지도」 탭과 게임의 지도)의 자료를 게임의 자료에서 뽑는다. 만들어 둔 파일은 없다: vite.config.js 의
// virtual:web-map 이 빌드 때(개발 서버에서는 탭을 처음 열 때) 이것을 불러 모듈로 준다. 그래서 campus.json 이나 땅 지도를
// 다시 만들면 지도도 저절로 맞는다.
//   - 땅: 게임의 땅 지도(ground_splat.png 과, 무악학사 · 동문 · 서문 밖이 든 ground_splat_town.png)를 한 장으로 이어 갈래
//     (찻길 · 보도와 마당 · 맨땅 · 숲 · 동네)마다 윤곽선으로. 확대해도 선이 또렷하고, 그림보다 작다
//   - 정문 밖: 땅 지도가 성산로 남쪽을 한 갈래로 칠하므로, 길은 걸을 수 있는 땅(walk_open)과 길의 가운데 선(paths · lanes)으로
//   - 건물 외곽선, 철길, 이름을 적을 곳
// 좌표는 캠퍼스 좌표의 0.1 m 정수, 첫 점 다음은 앞 점과의 차이(unpack: web/src/mapview.js).
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { join } from 'node:path';
import { Doors } from '../web/src/doors.js';

// ------------------------------------------------------------------ PNG (8비트 RGB · RGBA · 팔레트, 줄 섞기 없음)
export function readPng(buf) {
  let at = 8, W = 0, H = 0, type = 0, pal = null;
  const idat = [];
  while (at < buf.length) {
    const n = buf.readUInt32BE(at), k = buf.toString('latin1', at + 4, at + 8), d = buf.subarray(at + 8, at + 8 + n);
    if (k === 'IHDR') {
      W = d.readUInt32BE(0); H = d.readUInt32BE(4); type = d[9];
      if (d[8] !== 8 || ![2, 3, 6].includes(type) || d[12]) throw new Error(`webmap: 읽지 못하는 PNG (비트 ${d[8]}, 종류 ${type})`);
    } else if (k === 'PLTE') pal = d;
    else if (k === 'IDAT') idat.push(d);
    at += 12 + n;
  }
  const bpp = { 2: 3, 3: 1, 6: 4 }[type], raw = inflateSync(Buffer.concat(idat)), S = W * bpp, px = new Uint8Array(S * H);
  for (let y = 0; y < H; y++) {
    const f = raw[y * (S + 1)], from = y * (S + 1) + 1, to = y * S;
    for (let i = 0; i < S; i++) {
      const a = i >= bpp ? px[to + i - bpp] : 0, b = y ? px[to + i - S] : 0, c = y && i >= bpp ? px[to + i - S - bpp] : 0;
      let p = 0;
      if (f === 1) p = a; else if (f === 2) p = b; else if (f === 3) p = (a + b) >> 1;
      else if (f === 4) { const q = a + b - c, da = Math.abs(q - a), db = Math.abs(q - b), dc = Math.abs(q - c); p = da <= db && da <= dc ? a : db <= dc ? b : c; }
      px[to + i] = raw[from + i] + p;
    }
  }
  const rgb = type === 3 ? (i) => [pal[px[i] * 3], pal[px[i] * 3 + 1], pal[px[i] * 3 + 2]] : (i) => [px[i * bpp], px[i * bpp + 1], px[i * bpp + 2]];
  return { W, H, rgb };
}

// ------------------------------------------------------------------ 칸 → 윤곽선
// 칸의 바깥 모서리를 따라 도는 고리들(안쪽이 오른쪽, 구멍도 고리 하나: even-odd 로 칠함). 점은 모서리의 가운데라
// 비스듬한 길의 가장자리가 톱니가 되지 않는다. 대각으로만 닿은 칸은 따로
export function outlines(inside, W, H) {
  const at = (i, j) => i >= 0 && j >= 0 && i < W && j < H && inside(i, j);
  const seen = new Uint8Array(W * H), out = [];
  const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];              // 동 · 남 · 서 · 북 (아래가 +y)
  const R = [[0, 0], [-1, 0], [-1, -1], [0, -1]], L = [[0, -1], [0, 0], [-1, 0], [-1, -1]];      // (그 쪽으로 갈 때 앞의 오른쪽 · 왼쪽 칸)
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    if (seen[j * W + i] || !at(i, j) || at(i, j - 1)) continue;
    const loop = [];
    let x = i, y = j, d = 0;
    do {
      if (d === 0) seen[y * W + x] = 1;
      loop.push([x + DX[d] / 2, y + DY[d] / 2]);
      x += DX[d]; y += DY[d];
      if (!at(x + R[d][0], y + R[d][1])) d = (d + 1) % 4;
      else if (at(x + L[d][0], y + L[d][1])) d = (d + 3) % 4;
    } while (x !== i || y !== j || d !== 0);
    out.push(loop);
  }
  return out;
}

const area = (p) => { let s = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return s / 2; };

// Douglas–Peucker: tol 안에서 점을 줄인다(열린 선)
export function simplify(p, tol) {
  const keep = new Uint8Array(p.length), todo = [[0, p.length - 1]];
  keep[0] = keep[p.length - 1] = 1;
  while (todo.length) {
    const [a, b] = todo.pop(), [ax, ay] = p[a], dx = p[b][0] - ax, dy = p[b][1] - ay, l = dx * dx + dy * dy;
    let far = -1, fd = tol * tol;
    for (let i = a + 1; i < b; i++) {
      const ex = p[i][0] - ax, ey = p[i][1] - ay, t = l ? Math.max(0, Math.min(1, (ex * dx + ey * dy) / l)) : 0;
      const d = (ex - t * dx) ** 2 + (ey - t * dy) ** 2;
      if (d > fd) { fd = d; far = i; }
    }
    if (far > 0) { keep[far] = 1; todo.push([a, far], [far, b]); }
  }
  return p.filter((_, i) => keep[i]);
}
// 닫힌 고리는 첫 점과 거기서 가장 먼 점에서 둘로 나눠서
function simplifyLoop(p, tol) {
  let k = 0, kd = 0;
  p.forEach(([x, y], i) => { const d = Math.hypot(x - p[0][0], y - p[0][1]); if (d > kd) { kd = d; k = i; } });
  return [...simplify(p.slice(0, k + 1), tol), ...simplify([...p.slice(k), p[0]], tol).slice(1, -1)];
}

// ------------------------------------------------------------------ 0.1 m 정수, 앞 점과의 차이
export function pack(pts) {
  const out = [];
  let x = 0, y = 0;
  for (const [a, b] of pts) {
    const u = Math.round(a * 10), v = Math.round(b * 10);
    if (out.length && u === x && v === y) continue;
    out.push(u - x, v - y); x = u; y = v;
  }
  return out;
}

// ------------------------------------------------------------------ 땅
const RES = 0.5, TOL = 0.45, SMALL = 4;       // m/칸, 윤곽선을 줄이는 폭(m), 이보다 작은 조각은 뺌(m²)
const THICK = 14;
const WOOD = 1, EARTH = 2, CITY = 3, PAVE = 4, ROAD = 5;
function ground(campus, tex) {
  const S = campus.splat, T = campus.tsplat, main = readPng(readFileSync(join(tex, 'ground_splat.png'))), town = readPng(readFileSync(join(tex, 'ground_splat_town.png')));
  // 이어 붙일 조각: 자리와, 그림 안의 왼쪽 위 칸 (campus.json tsplat: src/ui.js _renderMap 과 같은 읽기)
  const px = (f, n) => Math.round(f * n), A = T.atlas;
  const parts = [[main, [S.x0, S.y0, S.x1, S.y1], 0, 0]];
  if (T.north) parts.push([town, T.north, px(A[2], town.W), 0]);
  if (T.east) parts.push([town, T.east, px(A[5], town.W), 0]);
  if (T.west) parts.push([town, T.west, px(T.west_at[0], town.W), px(T.west_at[1], town.H)]);
  const x0 = Math.min(...parts.map((p) => p[1][0])), y0 = Math.min(...parts.map((p) => p[1][1]));
  const x1 = Math.max(...parts.map((p) => p[1][2])), y1 = Math.max(...parts.map((p) => p[1][3]));
  const W = Math.round((x1 - x0) / RES), H = Math.round((y1 - y0) / RES), c = new Uint8Array(W * H);
  // 성산로 북쪽 연석(town.limit)보다 남쪽: 찻길 · 보도 갈래를 쓰지 않음(머리말)
  const lim = new Float32Array(W).fill(-1e9), L = campus.town?.limit ?? [];
  for (let k = 1; k < L.length; k++) {
    const [[ax, ay], [bx, by]] = L[k - 1][0] < L[k][0] ? [L[k - 1], L[k]] : [L[k], L[k - 1]];
    for (let i = Math.max(0, Math.ceil((ax - x0) / RES - 0.5)); i < W && x0 + (i + 0.5) * RES <= bx; i++) lim[i] = Math.max(lim[i], ay + (by - ay) * (x0 + (i + 0.5) * RES - ax) / ((bx - ax) || 1));
  }
  for (let i = 0; i < W && L.length; i++) if (x0 + i * RES > L.at(-1)[0]) lim[i] = L.at(-1)[1];        // (선의 동쪽 끝 밖)
  for (const [im, r, u, v] of parts) {
    const i0 = Math.round((r[0] - x0) / RES), j0 = Math.round((y1 - r[3]) / RES), w = Math.round((r[2] - r[0]) / RES), h = Math.round((r[3] - r[1]) / RES);
    for (let j = 0; j < h && v + j < im.H; j++) {
      const y = y1 - (j0 + j + 0.5) * RES;
      for (let i = 0; i < w && u + i < im.W; i++) {
        const [R, G, B] = im.rgb((v + j) * im.W + u + i), south = y < lim[i0 + i];
        c[(j0 + j) * W + i0 + i] = R > 230 ? (south ? 0 : ROAD) : R > 127 ? (south ? 0 : CITY) : G > 127 ? (south ? 0 : PAVE) : B > 212 ? EARTH : B > 85 ? WOOD : 0;
      }
    }
  }
  // 동문 밖의 동네도 땅 지도에서는 찻길과 같은 갈래: 동문 조각에서 반폭 THICK 칸보다 넓은 찻길은 동네로
  if (T.east) {
    const i0 = Math.round((T.east[0] - x0) / RES), j0 = Math.round((y1 - T.east[3]) / RES), w = Math.round((T.east[2] - T.east[0]) / RES), h = Math.round((T.east[3] - T.east[1]) / RES);
    const road = (i, j) => i < 0 || j < 0 || i >= w || j >= h || c[(j0 + j) * W + i0 + i] === ROAD, disc = [], wide = [];
    for (let v = -THICK; v <= THICK; v++) for (let u = -THICK; u <= THICK; u++) if (u * u + v * v <= THICK * THICK) disc.push([u, v]);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (disc.every(([u, v]) => road(i + u, j + v))) wide.push([i, j]);
    for (const [i, j] of wide) for (const [u, v] of disc) { const a = i + u, b = j + v; if (a >= 0 && b >= 0 && a < w && b < h) c[(j0 + b) * W + i0 + a] = CITY; }
  }
  const rings = (inside) => outlines((i, j) => inside(c[j * W + i]), W, H)
    .map((p) => p.map(([i, j]) => [x0 + i * RES, y1 - j * RES])).filter((p) => Math.abs(area(p)) > SMALL).map((p) => simplifyLoop(p, TOL)).filter((p) => p.length > 2);
  // (보도의 윤곽은 찻길까지 합쳐서: 둘이 맞닿은 데에 틈이 보이지 않게, 찻길을 그 위에 그림)
  return { wood: rings((k) => k === WOOD), earth: rings((k) => k === EARTH), city: rings((k) => k === CITY), pave: rings((k) => k >= PAVE), road: rings((k) => k === ROAD) };
}

// ------------------------------------------------------------------ 지도에 적는 것
const box = ([cx, cy, L, W, a]) => {
  const c = Math.cos(a), s = Math.sin(a);
  return [[-L / 2, -W / 2], [L / 2, -W / 2], [L / 2, W / 2], [-L / 2, W / 2]].map(([u, v]) => [cx + u * c - v * s, cy + u * s + v * c]);
};
const r1 = (v) => Math.round(v * 10) / 10;
const MEDICAL = /의과|의료원|의학|병원|진료소|병동|간호|치과|제중관|심장/;
// 출발할 곳의 목록(src/places.js)에 없지만 지도에 이름을 적는 곳: town.sites 의 kind → 갈래
const SITES = { dok97: 'cafe', champ97: 'game', annex97: 'shop', manhwa97: 'book' };

// campus: web/public/data/campus.json, full: data/campus.json(철길은 여기에만), tex: 땅 지도가 든 폴더
export function webMap(campus, full, tex) {
  const G = ground(campus, tex), T = campus.town, many = (list) => list.map(pack);
  // 성산로의 가운데 선: 여덟 차로의 평균(서 → 동)
  const lanes = T.lanes.filter((l) => l.ss && !l.turn), n = Math.max(...lanes.map((l) => l.pts.length));
  const same = lanes.filter((l) => l.pts.length === n).map((l) => (l.pts[0][0] < l.pts[n - 1][0] ? l.pts : [...l.pts].reverse()));
  const ssr = Array.from({ length: n }, (_, i) => [0, 1].map((k) => same.reduce((s, p) => s + p[i][k], 0) / same.length));
  const big = { primary: 1, secondary: 1, tertiary: 0 };
  const roads = [{ w: T.road.half * 2, main: 1, pts: pack(simplify(ssr, 0.1)) },
    ...campus.paths.filter((p) => p.kind in big && p.pts.every((q) => q[1] < -440)).map((p) => ({ w: r1(p.w), main: big[p.kind], pts: pack(p.pts) }))];
  // 2호선: 로터리를 지나는 가장 넓은 두 길(양화로 · 신촌로) 밑으로. 서쪽 것부터
  const arms = campus.paths.filter((p) => p.kind === 'primary' && p.w === 28 && p.pts.every((q) => q[1] < -440)).sort((a, b) => a.pts.at(-1)[0] - b.pts.at(-1)[0]);
  const lmb = new Set((T.landmarks ?? []).map((d) => d.block));
  const doors = new Doors(campus, () => 0), door = (k) => { const m = doors.main(k); return m && { name: m.name, pos: [r1(m.mx), r1(m.my)], stand: [r1(m.mx + m.front.n[0] * 4), r1(m.my + m.front.n[1] * 4)], indoor: k }; };
  const mid = (p) => [0, 1].map((k) => r1((Math.min(...p.map((q) => q[k])) + Math.max(...p.map((q) => q[k]))) / 2));
  const S = campus.statues, rail = full.town.rail;
  const extra = [
    { ...door('bookshop'), kind: 'book' }, { ...door('poolhall'), kind: 'game' }, { ...door('recordshop'), kind: 'music' },
    ...T.sites.filter((s) => SITES[s.kind]).map((s) => ({ name: s.name, pos: mid(s.outline), kind: SITES[s.kind] })),
    { name: '창천교회', pos: T.church.slice(0, 2), kind: 'church' },
    { name: '신촌역 (경의선)', pos: T.station97.at.map(r1), kind: 'rail' },
    { name: '언더우드 동상', pos: S.underwood_statue.pos, kind: 'star' },
    { name: '연세한글탑', pos: full.hangeul_tower.pos, kind: 'star' },
  ].filter((e) => e.name);
  return {
    ground: Object.fromEntries(Object.entries(G).map(([k, v]) => [k, many(v)])),
    // (걸을 수 있는 땅은 게임의 값 그대로: 0.1 m 로 줄이면 좁은 모퉁이에서 고르는 자리가 게임과 달라짐)
    limit: T.limit, open: campus.walk_open, holes: campus.walk_holes,
    terrain: Object.fromEntries(['near', 'south', 'north'].filter((k) => campus.terrain[k]).map((k) => { const { half, x0, y0, nx, ny, step } = campus.terrain[k]; return [k, { half, x0, y0, nx, ny, step }]; })),
    spawn: campus.spawn,
    roads, axis: pack(campus.baekyangro.pts), subway: pack([...arms[0].pts].reverse().concat(arms[1].pts.slice(1))),
    zebra: many(full.town.zebra), rail: [pack(rail.n), pack(rail.s)],
    steps: campus.paths.filter((p) => p.kind === 'steps').map((p) => ({ w: r1(p.w), pts: pack(p.pts) })),
    pitch: many(S.pitch.lines),
    theatre: [campus.amphitheater].map((a) => [a.cx, a.cy, a.arena_rx, a.arena_ry, r1(a.rows * a.row_d), a.seat_end])[0],      // (객석: 동쪽에서 양쪽으로 seat_end 도까지)
    stream: pack(campus.stream.pts), pond: pack(campus.stream.pond.poly), fountain: [...S.fountain.pos, S.fountain.r], island: [...T.island.c, T.island.r],
    // 이름 있는 건물 [이름, 병원인가, 외곽선], 그 밖의 집
    halls: campus.buildings.filter((b) => b.name).map((b) => [b.name, MEDICAL.test(b.name) ? 1 : 0, pack(b.footprint)]),
    houses: many([...campus.buildings.filter((b) => !b.name).map((b) => b.footprint),
      ...T.blocks.filter((b, i) => b[6] > 0 && !lmb.has(i)).map(box), ...T.sites.map((s) => s.outline), ...(T.ssnorth97?.houses ?? []).map((h) => box(h.b))]),
    stores: (T.landmarks ?? []).map((d) => pack(d.outline)),
    church: pack(box(T.church)),
    spots: campus.landmarks.map((l) => ({ id: l.id, name: l.name, pos: l.pos, r: l.r })),
    markers: campus.markers.map((m) => ({ name: m.name, pos: m.pos })),
    extra,
  };
}
