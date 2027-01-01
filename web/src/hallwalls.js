// 건물과 걷는 사람 사이의 벽: campus.json 의 외곽선이 모델의 벽과 다른 건물의 벽, 계단 위에 놓인 관목 치우기.
// three 를 읽지 않는다(npm test: test/doors.test.js)

// the walker's wall round a building: its own where its outline is not the model's (collider: build_campus.py)
export const wallOf = (b) => b.collider ?? (b.style === 'lm:hanok' ? hanokWalls(b.footprint) : RECT_HALLS.has(b.style) ? minAreaRect(b.footprint) : b.footprint);

// The halls with a pitched roof and the gym stand on the smallest rectangle round their OSM outline (blender/generic.py
// build_generic, common.py min_area_rect): their walls are that rectangle's, so is the walker's. (On the outline, the
// corner an L or a T leaves out was open ground inside the walls: 연합신학대학원's 626 m², 한경관's 400 m², 논지당's
// 80 m²; put down there, the walker could not get out.)
const RECT_HALLS = new Set(['stone', 'house', 'stone_pale', 'gym']);
export function minAreaRect(fp) {
  let best = null;
  for (let i = 0; i < fp.length; i++) {
    const [ax, ay] = fp[i], [bx, by] = fp[(i + 1) % fp.length];
    if (Math.hypot(bx - ax, by - ay) < 1e-3) continue;
    const ang = Math.atan2(by - ay, bx - ax), c = Math.cos(ang), s = Math.sin(ang);
    const us = fp.map(([x, y]) => x * c + y * s), vs = fp.map(([x, y]) => -x * s + y * c);
    const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
    if (!best || (u1 - u0) * (v1 - v0) < best.area) best = { area: (u1 - u0) * (v1 - v0), c, s, u0, u1, v0, v1 };
  }
  const { c, s, u0, u1, v0, v1 } = best;
  return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => [u * c - v * s, u * s + v * c]);
}

// 광혜원's OSM outline takes in its whole stone platform (기단) and more; the walker collides with the hall's walls
// (15 x 8.4 m, blender/landmarks/aud_cent.py hanok) instead, so the steps up onto the platform can be climbed
export function hanokWalls(fp) {
  const [a, b, c] = fp;
  const e1 = [b[0] - a[0], b[1] - a[1]], e2 = [c[0] - b[0], c[1] - b[1]];
  const l1 = Math.hypot(...e1), l2 = Math.hypot(...e2);
  const [u, lu, v, lv] = l1 >= l2 ? [e1, l1, e2, l2] : [e2, l2, e1, l1];
  const cx = (a[0] + c[0]) / 2, cy = (a[1] + c[1]) / 2;
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [cx + u[0] / lu * i * 7.6 + v[0] / lv * j * 4.3, cy + u[1] / lu * i * 7.6 + v[1] / lv * j * 4.3]);
}

// The clipped shrubs round the building aprons are scattered on a ring (tools/build_campus.py), and some landed on the
// entrance steps (a round bush in the middle of the top of the 언더우드관 flight, right before the door).  Every flight's
// zone comes from blender/build.py (data/entrances.json: origin at the door, u along the facade, v out along the
// flight); a shrub on one steps aside along the facade, clear of the flight and its side walls, a hedge piece goes.
export function clearEntrances(shrubs, zones) {
  const inZone = (z, x, y, r) => {
    const dx = x - z.o[0], dy = y - z.o[1];
    const u = dx * z.u[0] + dy * z.u[1], v = dx * z.v[0] + dy * z.v[1];
    return v >= -r && v <= z.len + r && Math.abs(u) <= z.hw + r ? u : null;
  };
  for (let i = shrubs.length - 1; i >= 0; i--) {
    const s = shrubs[i];
    if (s[5]) continue;                     // planted in a planter beside the flight (build_campus.py DW_ANNEX_BEDS)
    const r = 0.72 * s[3];
    for (const z of zones) {
      if (s[0] === 'hedge_low') {           // the three circles of its collider (main.js)
        const c = Math.cos(s[4]) * 0.55 * s[3], sn = Math.sin(s[4]) * 0.55 * s[3];
        if ([0, 1, -1].some((k) => inZone(z, s[1] + k * c, s[2] + k * sn, 0.42 * s[3]) !== null)) { shrubs.splice(i, 1); break; }
        continue;
      }
      const u = inZone(z, s[1], s[2], r);
      if (u === null) continue;
      const to = (u < 0 ? -1 : 1) * (z.hw + r + 0.25);
      s[1] = +(s[1] + (to - u) * z.u[0]).toFixed(2);
      s[2] = +(s[2] + (to - u) * z.u[1]).toFixed(2);
      break;
    }
  }
}
