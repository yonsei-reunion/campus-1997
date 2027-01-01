// 걷는 사람을 내려놓을 수 있는 땅: 지도 · 하늘 시점 · 출발할 곳 · 쪽지가 준 자리를 걸을 수 있는 자리로 옮긴다.
// three 를 읽지 않는다(npm test: test/doors.test.js).
import { pointInPoly } from './plane.js';

const EDGE_IN = 3;       // m: how far inside the walked ground's edge a spot past it is set

export class WalkArea {
  // 정문 밖: past the line of 성산로's north kerb (tools/gate_town.py town.limit, the walker's barrier's north edge) the
  // walk goes on only where campus.json walk_open has it: 성산로's carriageway and south walk, 연세로's and 신촌 로터리's
  // walks and carriageways (tools/sinchon_rotary.py, walled round by colliders). The map, the bird's eye view and the
  // start list set no walker down past the line but there (a list of polygons: other gates may add theirs; walk_holes:
  // the rings cut out of them, 연세로's carriageway between two crossings)
  // walkOut(x, y): the nearest spot a walker gets out of (player.js Colliders.walkOut)
  constructor(campus, walkOut) {
    this.limit = campus.town?.limit ?? [];
    this.open = campus.walk_open ?? [];
    this.holes = campus.walk_holes ?? [];
    this.spawn = campus.spawn;
    this.walkOut = walkOut;
    // the walked terrains' rectangles (near grid, 신촌 로터리's patch, 무악학사 · 북문's): beyond them only the far
    // terrain is drawn and nothing is walked. A spot put down out there (the bird's eye view let one land past the north
    // patch's corner on 안산) is pulled EDGE_IN m inside the nearest of them; under it the walker stood in the void at
    // the near grid's clamped edge, 44 m under the hill drawn
    const T = campus.terrain, h = T.near.half;
    this.rects = [[-h, -h, h, h], ...[T.south, T.north].filter(Boolean).map((p) => [p.x0, p.y0, p.x0 + (p.nx - 1) * p.step, p.y0 + (p.ny - 1) * p.step])];
  }

  inOpen(x, y) { return this.open.some((p) => pointInPoly(x, y, p)) && !this.holes.some((p) => pointInPoly(x, y, p)); }

  beyondGate(x, y) {
    if (this.inOpen(x, y)) return false;
    const L = this.limit;
    for (let k = 1; k < L.length; k++) {
      const [ax, ay] = L[k - 1], [bx, by] = L[k];
      if (x >= Math.min(ax, bx) && x <= Math.max(ax, bx)) return y < ay + (by - ay) * (x - ax) / ((bx - ax) || 1e-6);
    }
    return false;
  }

  // the nearest point of walk_open within r m (1 m in from its edge), or null
  nearestOpen(x, y, r = 60) {
    let best = null, bd = r;
    for (const p of this.open.concat(this.holes)) {
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
        const [ax, ay] = p[j], [bx, by] = p[i], dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)), qx = ax + t * dx, qy = ay + t * dy;
        const d = Math.hypot(x - qx, y - qy);
        if (d >= bd) continue;
        const L = Math.sqrt(l), nx = -dy / L, ny = dx / L;
        for (const s of [1, -1]) if (this.inOpen(qx + nx * s, qy + ny * s)) { best = [qx + nx * s, qy + ny * s]; bd = d; break; }
      }
    }
    return best;
  }

  ontoWalked(x, y) {
    if (this.rects.some(([x0, y0, x1, y1]) => x > x0 && x < x1 && y > y0 && y < y1)) return [x, y];
    let best = [x, y], bd = Infinity;
    for (const [x0, y0, x1, y1] of this.rects) {
      const qx = Math.min(Math.max(x, x0 + EDGE_IN), x1 - EDGE_IN), qy = Math.min(Math.max(y, y0 + EDGE_IN), y1 - EDGE_IN);
      const d = Math.hypot(qx - x, qy - y);
      if (d < bd) { bd = d; best = [qx, qy]; }
    }
    return best;
  }

  // where a walker put down at (x0, y0) stands: [x, y, yaw], yaw null to keep the caller's. Past the gate where no walk
  // is near: back at the gate, and refused() is told
  landAt(x0, y0, refused) {
    const [x, y] = this.ontoWalked(x0, y0);
    if (!this.beyondGate(x, y)) return [...this.walkOut(x, y), null];
    const q = this.nearestOpen(x, y);                       // (on 연세로 or the junction: the nearest walk open to the walker)
    if (q) return [...this.walkOut(q[0], q[1]), null];
    refused?.();
    return [this.spawn.pos[0], this.spawn.pos[1], this.spawn.yaw];
  }
}
