// Shared by the interiors drawn in code (src/subway.js 신촌역, src/library.js 중앙도서관 열람실): pictures on canvases
// and a builder of faces through a frame. Coordinates: three's (x east, y up, z = -north), drawn through a frame:
// (u, v, h) → the world (Builder.w); a frame { x, y, z, c, s }: its u along (c, s) of the campus plan, v to the left
// of it, h over z.
import * as THREE from 'three';

export const FONT = '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

// ---------------------------------------------------------------- canvas pictures
export function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}
export function tex(c, rx = 1, ry = 1, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// a small random generator (the same pictures every time)
export function rnd(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// tiles: n x n per picture, a grout of g px, the face colour varied a little
export function tiles(n, size, face, grout, g, seed, speck = 0) {
  return canvas(size, size, (x, w) => {
    const r = rnd(seed), s = w / n;
    x.fillStyle = grout; x.fillRect(0, 0, w, w);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const k = (r() - 0.5) * 10;
      x.fillStyle = `rgb(${face[0] + k},${face[1] + k},${face[2] + k})`;
      x.fillRect(i * s + g / 2, j * s + g / 2, s - g, s - g);
    }
    for (let i = 0; i < speck; i++) {             // terrazzo's chips
      const v = 60 + r() * 120;
      x.fillStyle = `rgba(${v},${v},${v * 0.95},0.55)`;
      x.fillRect(r() * w, r() * w, 1 + r() * 2.5, 1 + r() * 2.5);
    }
  });
}

// a sign board: lines [{t, size, color, x?, align?, y}] on a ground colour, an optional band
export function board(w, h, bg, items, band = null) {
  return canvas(w, h, (x) => {
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    if (band) { x.fillStyle = band.color; x.fillRect(band.x ?? 0, band.y ?? 0, band.w ?? w, band.h); }
    for (const it of items) {
      if (it.circle) {
        x.fillStyle = it.circle; x.beginPath(); x.arc(it.x, it.y, it.r, 0, Math.PI * 2); x.fill();
        continue;
      }
      x.fillStyle = it.color ?? '#111';
      x.font = `${it.weight ?? 700} ${it.size}px ${FONT}`;
      x.textAlign = it.align ?? 'center';
      x.textBaseline = 'middle';
      x.fillText(it.t, it.x ?? w / 2, it.y);
    }
  });
}
// ---------------------------------------------------------------- geometry
// One buffer per material, drawn through the frame f (set as the parts go: a part may hold faces of many frames)
export class Builder {
  constructor(frame) {
    this.f = frame;
    this.parts = new Map();
  }
  // frame.k -1: a mirrored frame, v to the right of u (recordshop.js). quad() keeps the order it is given, so of the
  // helpers below only flat(), floor() and ceil() turn their corners for it; walls and boxes are the caller's
  w(u, v, h) {
    const { x, y, z, c, s, k = 1 } = this.f;
    return [x + u * c - v * k * s, z + h, -(y + u * s + v * k * c)];
  }
  part(m) {
    if (!this.parts.has(m)) this.parts.set(m, { p: [], n: [], uv: [], i: [] });
    return this.parts.get(m);
  }
  // a quad of four (u, v, h) corners (counter-clockwise seen from the front), uv in metres along its two sides (or
  // given: uvs, four pairs)
  quad(m, a, b, c, d, su = 1, sv = 1, uv0 = [0, 0], uvs = null) {
    const P = this.part(m), A = this.w(...a), B = this.w(...b), C = this.w(...c), D = this.w(...d);
    const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const l = Math.hypot(...n) || 1; n = n.map((q) => q / l);
    const lu = Math.hypot(...e1), lv = Math.hypot(...e2), k = P.p.length / 3;
    P.p.push(...A, ...B, ...C, ...D);
    for (let q = 0; q < 4; q++) P.n.push(...n);
    if (uvs) P.uv.push(...uvs);
    else {
      const [u0, v0] = uv0;
      P.uv.push(u0, v0, u0 + lu / su, v0, u0 + lu / su, v0 + lv / sv, u0, v0 + lv / sv);
    }
    P.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  // a level quad with its picture laid by the world's (x, y): faces drawn over one another match (floors and
  // ceilings of rooms that overlap); up: facing up (a floor) or down (a ceiling)
  flat(m, pts, h, s, up = true) {
    const W = pts.map(([u, v, hh]) => { const q = this.w(u, v, hh ?? h); return [q[0] / s, -q[2] / s]; });
    const o = up === !(this.f.k < 0) ? [0, 1, 2, 3] : [3, 2, 1, 0];
    const P = o.map((i) => [pts[i][0], pts[i][1], pts[i][2] ?? h]);
    this.quad(m, P[0], P[1], P[2], P[3], 1, 1, null, o.flatMap((i) => W[i]));
  }
  // an axis box in (u, v, h); faces: which to make (default all six)
  box(m, u0, u1, v0, v1, h0, h1, faces = 'xXyYzZ', s = 1) {
    if (faces.includes('Z')) this.quad(m, [u0, v0, h1], [u1, v0, h1], [u1, v1, h1], [u0, v1, h1], s, s);
    if (faces.includes('z')) this.quad(m, [u0, v1, h0], [u1, v1, h0], [u1, v0, h0], [u0, v0, h0], s, s);
    if (faces.includes('X')) this.quad(m, [u1, v0, h0], [u1, v1, h0], [u1, v1, h1], [u1, v0, h1], s, s);
    if (faces.includes('x')) this.quad(m, [u0, v1, h0], [u0, v0, h0], [u0, v0, h1], [u0, v1, h1], s, s);
    if (faces.includes('y')) this.quad(m, [u0, v0, h0], [u1, v0, h0], [u1, v0, h1], [u0, v0, h1], s, s);
    if (faces.includes('Y')) this.quad(m, [u1, v1, h0], [u0, v1, h0], [u0, v1, h1], [u1, v1, h1], s, s);
  }
  // a wall seen from inside a room: the face towards +v (side 1) or -v (side -1) of the line v = v0 from u0 to u1
  wallV(m, u0, u1, v0, h0, h1, side, s = 1) {
    if (side > 0) this.quad(m, [u1, v0, h0], [u0, v0, h0], [u0, v0, h1], [u1, v0, h1], s, s);
    else this.quad(m, [u0, v0, h0], [u1, v0, h0], [u1, v0, h1], [u0, v0, h1], s, s);
  }
  // a wall strip along u at v from ua (heights a0 - a1) to ub (b0 - b1), ua < ub: its face towards side (+1: +v); its
  // picture laid by (u, h), so that the strips of a sloping wall carry one even grid of tiles
  strip(m, ua, ub, v, a0, a1, b0, b1, side, s = 1) {
    if (side > 0) this.quad(m, [ub, v, b0], [ua, v, a0], [ua, v, a1], [ub, v, b1], s, s, null, [-ub / s, b0 / s, -ua / s, a0 / s, -ua / s, a1 / s, -ub / s, b1 / s]);
    else this.quad(m, [ua, v, a0], [ub, v, b0], [ub, v, b1], [ua, v, a1], s, s, null, [ua / s, a0 / s, ub / s, b0 / s, ub / s, b1 / s, ua / s, a1 / s]);
  }
  wallU(m, v0, v1, u0, h0, h1, side, s = 1) {
    if (side > 0) this.quad(m, [u0, v0, h0], [u0, v1, h0], [u0, v1, h1], [u0, v0, h1], s, s);
    else this.quad(m, [u0, v1, h0], [u0, v0, h0], [u0, v0, h1], [u0, v1, h1], s, s);
  }
  // a wall between two points (u, v) of the plan, bottom za / zb, top ta / tb at its ends; its face to the left of
  // the way from a to b (rooms are counter-clockwise: the inside)
  wallAB(m, a, b, za, zb, ta, tb, s = 1) {
    this.quad(m, [b[0], b[1], zb], [a[0], a[1], za], [a[0], a[1], ta], [b[0], b[1], tb], s, s);
  }
  // a ceiling sloping from h0 at u0 to h1 at u1 (its face down)
  slope(m, u0, h0, u1, h1, v0, v1, s = 1) {
    if (u0 > u1) [u0, h0, u1, h1] = [u1, h1, u0, h0];
    this.quad(m, [u0, v1, h0], [u1, v1, h1], [u1, v0, h1], [u0, v0, h0], s, s);
  }
  floor(m, u0, u1, v0, v1, h, s = 1) {
    if (this.f.k < 0) this.quad(m, [u0, v1, h], [u1, v1, h], [u1, v0, h], [u0, v0, h], s, s);
    else this.quad(m, [u0, v0, h], [u1, v0, h], [u1, v1, h], [u0, v1, h], s, s);
  }
  ceil(m, u0, u1, v0, v1, h, s = 1) {
    if (this.f.k < 0) this.quad(m, [u0, v0, h], [u1, v0, h], [u1, v1, h], [u0, v1, h], s, s);
    else this.quad(m, [u0, v1, h], [u1, v1, h], [u1, v0, h], [u0, v0, h], s, s);
  }
  geometry(m) {
    const P = this.parts.get(m);
    if (!P || !P.i.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(P.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(P.uv, 2));
    g.setIndex(P.i);
    return g;
  }
}

