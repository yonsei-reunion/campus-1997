// HUD, minimap, campus map with teleport, memory cards and the stamp collection.
import { pointInPoly } from './player.js';
import { hallsOf, hallAt, hallDist } from './places.js';
import { $, safeGet, safeSet, versioned, sharedBlob } from './util.js';

const FOOT = new Set(['footway', 'path', 'steps', 'pedestrian']);
// the big map's two sheets (setMapView): the campus, and 정문 밖 down 연세로 to 신촌 로터리 (campus metres, x0 y1 the
// top left, x1 y0 the bottom right); a walker standing south of SOUTH_OF opens the map on the second
const VIEWS = {
  campus: { title: '1997 연세 캠퍼스 지도', x0: -360, y1: 560, x1: 420, y0: -480 },
  town: { title: '1997 신촌 지도', x0: -330, y1: -345, x1: 140, y0: -1060 },
};
const SOUTH_OF = -440;

// trace a campus-frame polyline through the map projection P
function trace(x, pts, P) {
  x.beginPath();
  pts.forEach(([a, b], i) => { const [u, v] = P(a, b); i ? x.lineTo(u, v) : x.moveTo(u, v); });
}

// round marker: filled, and outlined when a stroke colour is given
function dot(x, u, v, r, fill, stroke = null, lineWidth = 0) {
  x.fillStyle = fill;
  x.beginPath(); x.arc(u, v, r, 0, 7); x.fill();
  if (stroke) { x.strokeStyle = stroke; x.lineWidth = lineWidth; x.stroke(); }
}

export class UI {
  constructor(campus, opts) {
    this.c = campus;
    this.opts = opts;           // {onTeleport(x,y), onClose()}
    this.collected = new Set(JSON.parse(safeGet('y97-stamps') || '[]'));
    this.cards = campus.landmarks;
    this.current = null;
    this.spots = campus.landmarks.filter((l) => l.r);          // landmarks with a memory spot on the ground
    // the named footprints, for the place names (places.js hallAt)
    this.halls = hallsOf(campus);
    this.start = null;          // { name, d }: the hall the walk set out from (setStart)
    this.minimap = $('#minimap');
    this.minimapCtx = this.minimap.getContext('2d');
    this.north = [];            // [{ name, pos, x, y, yaw }]: the places of the big map's inset (main.js, places.js NORTH)
    // the same for 신촌's places, pinned on the 신촌 sheet (main.js, places.js AREAS' last); indoor: the picture of one
    // the walker can go into, drawn in its pin
    this.town = [];
    this.indoor = new Map();    // the memory spots the walker can go into: name → { indoor, x, y, yaw } (main.js), as in town
    this.view = 'campus';       // the big map's sheet (VIEWS)
    this.mapCanvas = this._renderMap();
    // 무악학사 · 북문's roads are in no path of campus.json: drawn from the terrain's own map of the north once it is in
    // (a few seconds on, in an idle moment, or when the big map opens first: the whole map drawn again is 20 ms of 2D
    // canvas, 0.15 s when it came in while the GPU still had the first scenes' work; the walk starts far south of it)
    this._north = null;
    if (campus.tsplat?.north) {
      sharedBlob(versioned('assets/textures/ground_splat_town.png')).then((b) => createImageBitmap(b)).then((img) => {
        this._north = () => {
          this._north = null;
          this.mapCanvas = this._renderMap(img); if (this.mapOpen) this._drawBig(...(this._bigAt || []));
        };
        setTimeout(() => (window.requestIdleCallback || setTimeout)(() => this._north?.()), 4000);
      }).catch(() => {});
    }
    this._bindMap();
    $('#memory .close').onclick = () => this.closeMemory();
    $('#mapview .close').onclick = () => this.toggleMap(false);
    document.querySelectorAll('[data-mapview]').forEach((b) => { b.onclick = () => this.setMapView(b.dataset.mapview); });
    this.updateStamps();
  }

  // ---------------------------------------------------------------- base map (1 px = 0.6 m)
  // north: the terrain's map of the north patch (terrain.js uTSplat), or null before it has come
  _renderMap(north = null) {
    // (the splat's rectangle, down to 신촌 로터리 where the town's own map reaches it: tools/sinchon_rotary.py, and up
    // to 무악학사 where the north patch's does: tools/muak.py)
    const TS = this.c.tsplat, S = { ...this.c.splat };
    if (TS) S.y0 = Math.min(S.y0, -1060);
    if (TS?.north) S.y1 = Math.max(S.y1, TS.north[3]);
    if (TS?.east) S.x1 = Math.max(S.x1, TS.east[2]);       // (동문 둘레: tools/dongmun.py)
    if (TS?.west) S.x0 = Math.min(S.x0, TS.west[0]);       // (서문 밖 골목 · 성산로 서쪽: tools/seomunway97.py)
    this.mapRect = S;
    const k = 1 / 0.6;
    const W = Math.round((S.x1 - S.x0) * k), H = Math.round((S.y1 - S.y0) * k);
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const x = cv.getContext('2d');
    const P = (px, py) => [(px - S.x0) * k, (S.y1 - py) * k];
    this.toMap = P;
    this.mapScale = k;
    x.fillStyle = '#b5cf9a'; x.fillRect(0, 0, W, H);
    // the town south of the rails (정문 밖), its houses
    const T = this.c.town;
    if (T) {
      x.fillStyle = '#cfc9bd';
      x.fillRect(0, P(0, -470)[1], W, H);
      x.fillStyle = '#b9b2a6'; x.strokeStyle = '#968e82'; x.lineWidth = 1;
      const lms = T.landmarks || [], lmb = new Set(lms.map((d) => d.block));     // (신촌 로터리's corners: their outlines)
      T.blocks.forEach((b, i) => {
        if (b[6] <= 0 || lmb.has(i)) return;
        const [cx, cy, L, Wd, a] = b, c = Math.cos(a), sn = Math.sin(a);
        trace(x, [[-L / 2, -Wd / 2], [L / 2, -Wd / 2], [L / 2, Wd / 2], [-L / 2, Wd / 2]].map(([u, v]) => [cx + u * c - v * sn, cy + u * sn + v * c]), P);
        x.closePath(); x.fill(); x.stroke();
      });
      for (const d of lms) { trace(x, d.outline, P); x.closePath(); x.fill(); x.stroke(); }
    }
    // the north patch: R asphalt, G paving, B earth (255) or the woods' floor (170), the rest lawn. It lies beside the
    // town's map in the one texture (campus.json tsplat.atlas: its left edge, width and height, as fractions), its
    // top row the north edge
    // (and 동문 둘레's map beside it, tools/dongmun.py: tsplat.east, its fractions atlas[5 .. 7])
    // (and 서문 밖's under that one: tsplat.west, west_at its left and top edges, width and height)
    const patches = north && TS ? [[TS.north, TS.atlas?.slice(2, 5)], [TS.east, TS.atlas?.slice(5, 8)],
      [TS.west, TS.west_at && [TS.west_at[0], TS.west_at[2], TS.west_at[3], TS.west_at[1]]]].filter(([r, a]) => r && a?.length >= 3) : [];
    for (const [[nx0, ny0, nx1, ny1], A] of patches) {
      const w = Math.round((nx1 - nx0) * k), h = Math.round((ny1 - ny0) * k);
      const cv2 = document.createElement('canvas');
      cv2.width = w; cv2.height = h;
      // (read back on the CPU: a GPU canvas's getImageData waits for all the GPU's work, 0.2 – 0.35 s behind the first
      // scenes' shadow passes, where the drawing itself is a few ms)
      const g = cv2.getContext('2d', { willReadFrequently: true });
      g.drawImage(north, A[0] * north.width, (A[3] || 0) * north.height, A[1] * north.width, A[2] * north.height, 0, 0, w, h);
      const im = g.getImageData(0, 0, w, h), d = im.data;
      const put = (i, r, gg, b) => { d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255; };
      for (let i = 0; i < d.length; i += 4) {
        if (d[i] > 127) put(i, 0x8d, 0x90, 0x96);
        else if (d[i + 1] > 127) put(i, 0xef, 0xe6, 0xd4);
        else if (d[i + 2] > 212) put(i, 0xd9, 0xc3, 0x9b);
        else if (d[i + 2] > 85) put(i, 0x9d, 0xbb, 0x84);
        else d[i + 3] = 0;
      }
      g.putImageData(im, 0, 0);
      x.drawImage(cv2, ...P(nx0, ny1));
    }
    // paths & roads
    x.lineCap = 'round'; x.lineJoin = 'round';
    for (const p of this.c.paths) {
      x.strokeStyle = FOOT.has(p.kind) ? '#efe6d4' : '#8d9096';
      x.lineWidth = Math.max(1.2, p.w * k);
      trace(x, p.pts, P);
      x.stroke();
    }
    const R = this.c.baekyangro;
    const eCurb = R.median + R.lane + R.curb, eVerge = eCurb + (R.verge || 0);
    trace(x, R.pts, P);
    x.strokeStyle = '#8fb576'; x.lineWidth = 2 * (eVerge + R.walk + (R.strip || 0)) * k; x.stroke();   // ginkgo strip
    x.strokeStyle = '#e8dccb'; x.lineWidth = 2 * (eVerge + R.walk) * k; x.stroke();                     // sidewalks
    x.strokeStyle = '#7fa868'; x.lineWidth = 2 * eVerge * k; x.stroke();                                // boxwood verges
    x.strokeStyle = '#6f737b'; x.lineWidth = 2 * (R.median + R.lane) * k; x.stroke();                    // carriageway
    // buildings
    for (const b of this.c.buildings) {
      const lm = b.style.startsWith('lm:');
      x.fillStyle = lm ? '#f4a259' : b.style === 'city' ? '#b9b2a6' : '#e9e4da';
      x.strokeStyle = lm ? '#9c4f17' : '#857d70';
      x.lineWidth = 1;
      trace(x, b.footprint, P);
      x.closePath(); x.fill(); x.stroke();
    }
    for (const h of T?.ssnorth97?.houses || []) {             // (성산로 북쪽, 동문회관 동쪽의 집 줄: tools/ssnorth97.py)
      const [cx, cy, L, Wd, a] = h.b, c = Math.cos(a), sn = Math.sin(a);
      x.fillStyle = '#b9b2a6'; x.strokeStyle = '#857d70';
      trace(x, [[-L / 2, -Wd / 2], [L / 2, -Wd / 2], [L / 2, Wd / 2], [-L / 2, Wd / 2]].map(([u, v]) => [cx + u * c - v * sn, cy + u * sn + v * c]), P);
      x.closePath(); x.fill(); x.stroke();
    }
    // amphitheater
    const A = this.c.amphitheater;
    const [ax, ay] = P(A.cx, A.cy);
    x.fillStyle = '#c7a97c';
    x.beginPath(); x.ellipse(ax, ay, (A.arena_rx + A.rows * A.row_d) * k, (A.arena_ry + A.rows * A.row_d) * k, -A.rot, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#d9c39b';
    x.beginPath(); x.ellipse(ax, ay, A.arena_rx * k, A.arena_ry * k, -A.rot, 0, Math.PI * 2); x.fill();
    // trees
    for (const t of this.c.trees) dot(x, ...P(t[1], t[2]), 2.2 * k * t[3], 'rgba(60,110,50,.45)');
    if (T?.island) dot(x, ...P(T.island.c[0], T.island.c[1]), T.island.r * k, '#7fa868');     // 신촌 로터리's island
    // (no names here: the minimap turns with the walker and writes them upright over it, the big map places its own)
    return cv;
  }

  drawMinimap(px, py, yaw) {
    const cv = this.minimap, x = this.minimapCtx, map = this.mapCanvas;
    // (as it was last drawn: the walker standing still, the same map and stamps)
    const was = this._mini ||= {};
    if (was.map === map && was.got === this.collected.size && Math.abs(px - was.x) < 0.03 && Math.abs(py - was.y) < 0.03
      && Math.abs(yaw - was.yaw) < 0.002) return;
    was.map = map; was.got = this.collected.size; was.x = px; was.y = py; was.yaw = yaw;
    const W = cv.width, H = cv.height;
    x.save();
    x.clearRect(0, 0, W, H);
    x.beginPath(); x.arc(W / 2, H / 2, W / 2, 0, 7); x.clip();
    const [u, v] = this.toMap(px, py);
    x.translate(W / 2, H / 2);
    x.rotate(yaw);                         // heading-up
    // only the part of the ~2000 px base map that falls inside the round window (any rotation)
    const R = W / 2 + 2;
    const sx = Math.max(0, Math.floor(u - R)), sy = Math.max(0, Math.floor(v - R));
    const sw = Math.min(map.width, Math.ceil(u + R)) - sx, sh = Math.min(map.height, Math.ceil(v + R)) - sy;
    if (sw > 0 && sh > 0) x.drawImage(map, sx, sy, sw, sh, sx - u, sy - v, sw, sh);
    // landmark markers
    for (const l of this.spots) {
      const [a, b] = this.toMap(l.pos[0], l.pos[1]);
      dot(x, a - u, b - v, 6, this.collected.has(l.id) ? '#f2c230' : '#ffffff', '#143c8c', 2);
    }
    x.restore();
    // their names upright (heading-up turns the map, not the writing), each over its marker where it is in the window
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    x.save();
    x.beginPath(); x.arc(W / 2, H / 2, W / 2, 0, 7); x.clip();
    x.font = 'bold 14px "Noto Sans KR", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    const put = [];
    for (const l of this.spots) {
      const [a, b] = this.toMap(l.pos[0], l.pos[1]), dx = a - u, dy = b - v;
      const X = W / 2 + dx * c - dy * sn, Y = H / 2 + dx * sn + dy * c;
      if (Math.hypot(X - W / 2, Y - H / 2) > W / 2 + 30) continue;
      const w = x.measureText(l.name).width + 10, r = [X - w / 2, Y - 29, X + w / 2, Y - 9];
      if (put.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) continue;     // (one over another: the first)
      put.push(r);
      x.fillStyle = 'rgba(255,255,255,.85)'; x.fillRect(X - w / 2, Y - 29, w, 20);
      x.fillStyle = '#143c8c'; x.fillText(l.name, X, Y - 14);
    }
    x.restore();
    // player arrow (always up)
    x.fillStyle = '#e63946'; x.strokeStyle = '#fff'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(W / 2, H / 2 - 10); x.lineTo(W / 2 + 7, H / 2 + 8); x.lineTo(W / 2, H / 2 + 4); x.lineTo(W / 2 - 7, H / 2 + 8); x.closePath();
    x.fill(); x.stroke();
    // north marker
    x.fillStyle = '#fff'; x.font = 'bold 13px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('N', W / 2 + Math.sin(yaw) * (W / 2 - 12), H / 2 - Math.cos(yaw) * (H / 2 - 12));
  }

  // ---------------------------------------------------------------- big map
  // The sheet fills its box (square on a computer; on a phone the whole screen below the head, upright like the
  // campus). A box much wider than tall (a phone held sideways) opens at twice the size on where the walker stands,
  // since the whole campus fitted to its height would leave a small strip in the middle. Wheel, two fingers or the + − keys zoom it (1 – 4 times), a drag moves it, a press (not a drag) on a
  // place goes there. Names keep their size on the screen, so zooming in makes room for the ones that had none.
  _bindMap() {
    const cv = $('#bigmap');
    const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * cv.width, (e.clientY - r.top) / r.height * cv.height]; };
    const ptrs = new Map();
    let moved = 0, pinch = null;
    cv.addEventListener('wheel', (e) => { e.preventDefault(); this._zoomAt(...at(e), Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0015))); }, { passive: false });
    cv.addEventListener('pointerdown', (e) => {
      ptrs.set(e.pointerId, at(e));
      try { cv.setPointerCapture(e.pointerId); } catch { /* (a synthetic event) */ }
      if (ptrs.size === 1) moved = 0;
      if (ptrs.size === 2) { const [p, q] = [...ptrs.values()]; pinch = Math.hypot(p[0] - q[0], p[1] - q[1]); moved = 99; }
    });
    cv.addEventListener('pointermove', (e) => {
      const was = ptrs.get(e.pointerId);
      if (!was) return;
      const now = at(e);
      ptrs.set(e.pointerId, now);
      if (ptrs.size >= 2) {
        const [p, q] = [...ptrs.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]);
        if (pinch) this._zoomAt((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, d / pinch);
        pinch = d;
        return;
      }
      moved += Math.hypot(now[0] - was[0], now[1] - was[1]);
      if (moved > 8 * (cv.width / cv.getBoundingClientRect().width)) this._panBy(now[0] - was[0], now[1] - was[1]);
    });
    const up = (e) => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('click', (e) => {
      if (moved > 8 * (cv.width / cv.getBoundingClientRect().width)) return;     // (the end of a drag or a pinch)
      const [mx, my] = at(e);
      const { ox, oy, s } = this._bigView;
      const u = (mx - ox) / s, v = (my - oy) / s;
      const S = this.mapRect, k = this.mapScale;
      let px = u / k + S.x0, py = S.y1 - v / k, facing = null;
      const I = this._inset;
      if (I && mx >= I.x && mx <= I.x + I.w && my >= I.y && my <= I.y + I.h) {
        // the inset: its own scale; a place of it within 45 m (the name's spot or where its walker stands) is that
        // place, the walker before it and facing it
        px = I.x0 + (mx - I.x) / I.s; py = I.y1 - (my - I.y) / I.s;
        let near = null, nd = 45;
        for (const p of this.north) {
          const dd = Math.min(Math.hypot(p.pos[0] - px, p.pos[1] - py), Math.hypot(p.x - px, p.y - py));
          if (dd < nd) { nd = dd; near = p; }
        }
        if (near) { px = near.x; py = near.y; facing = near.yaw; }
      } else {
        // snap to a landmark if close (on the screen: closer in metres when zoomed in); a place of 신촌 (pinned on the
        // building, its walker on the walk before it) is its walker's spot, facing it
        const snap = 18 * this._bigFit(cv.width, cv.height, 'campus').s0 / s;
        let near = null, nd = snap;
        for (const p of this.town) {
          const dd = Math.min(Math.hypot(p.pos[0] - px, p.pos[1] - py), Math.hypot(p.x - px, p.y - py));
          if (dd < nd) { nd = dd; near = p; }
        }
        if (near) { px = near.x; py = near.y; facing = near.yaw; }
        else {
          // (a memory spot: the nearest; one with an interior, its door)
          for (const l of this.spots) { const dd = Math.hypot(l.pos[0] - px, l.pos[1] - py); if (dd < nd) { nd = dd; near = l; } }
          const door = near && this.indoor.get(near.name);
          if (door) { px = door.x; py = door.y; facing = door.yaw; }
          else if (near) [px, py] = near.pos;
        }
      }
      for (const b of this.c.buildings) if (pointInPoly(px, py, b.footprint)) return;
      this.toggleMap(false);
      this.opts.onTeleport(px, py, facing);
    });
    addEventListener('keydown', (e) => {
      if (!this.mapOpen) return;
      const f = { Equal: 1.4, NumpadAdd: 1.4, Minus: 1 / 1.4, NumpadSubtract: 1 / 1.4 }[e.code];
      if (f) { e.preventDefault(); this._zoomAt(cv.width / 2, cv.height / 2, f); }
    });
    addEventListener('resize', () => { if (this.mapOpen) { this._sizeBig(...(this._bigAt || [])); this._drawBig(...(this._bigAt || [])); } });
  }
  // the canvas's pixels to its box on the screen (up to 2 per CSS pixel), and the zoom back to the whole sheet, or
  // in a wide box to twice that on (px, py)
  _sizeBig(px, py) {
    const cv = $('#bigmap'), r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    const w = Math.max(200, Math.round(r.width * dpr)), h = Math.max(200, Math.round(r.height * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    this._bigF = dpr * 0.85;               // (canvas pixels per CSS pixel of writing: the names ~13 px on any screen)
    this._bigZ = { z: 1, px: 0, py: 0 };
    if (w < 1.6 * h) return;
    const z = 2, { s0, ox0, oy0 } = this._bigFit(w, h), V = VIEWS[this.view];
    const onSheet = px !== undefined && px > V.x0 && px < V.x1 && py > V.y0 && py < V.y1;
    const [a, b] = onSheet ? this.toMap(px, py) : this.view === 'campus' ? this.toMap(30, 40) : this.toMap((V.x0 + V.x1) / 2, (V.y0 + V.y1) / 2);
    Object.assign(this._bigZ, { z, px: w / 2 - (ox0 + a * s0) * z, py: h / 2 - (oy0 + b * s0) * z });
    this._panBy(0, 0);                     // (kept inside the zoomed sheet)
  }
  // the sheet (VIEWS: the core campus, or 정문 밖 to 신촌 로터리) fitted to a W x H box: canvas pixels per pixel of the
  // base map, and its corner
  _bigFit(W, H, view = this.view) {
    const V = VIEWS[view], [u0, v0] = this.toMap(V.x0, V.y1), [u1, v1] = this.toMap(V.x1, V.y0);
    const s0 = Math.min(W / (u1 - u0), H / (v1 - v0));
    // (centred, but kept on the base map where it covers the box: on a tall box the 신촌 sheet's spare height goes
    // up over the campus, not down past the map's southern end)
    const keep = (o, n, B) => (n * s0 < B ? o : Math.min(0, Math.max(B - n * s0, o)));
    return { s0, ox0: keep(-u0 * s0 + (W - (u1 - u0) * s0) / 2, this.mapCanvas.width, W),
      oy0: keep(-v0 * s0 + (H - (v1 - v0) * s0) / 2, this.mapCanvas.height, H) };
  }
  _zoomAt(mx, my, f) {
    const Z = this._bigZ, cv = $('#bigmap');
    if (!Z) return;
    const z = Math.min(4, Math.max(1, Z.z * f));
    if (z === Z.z) return;
    Z.px = mx - (mx - Z.px) * z / Z.z; Z.py = my - (my - Z.py) * z / Z.z; Z.z = z;
    this._panBy(0, 0, cv);
  }
  _panBy(dx, dy) {
    const Z = this._bigZ, cv = $('#bigmap');
    if (!Z) return;
    Z.px = Math.min(0, Math.max(cv.width - cv.width * Z.z, Z.px + dx));
    Z.py = Math.min(0, Math.max(cv.height - cv.height * Z.z, Z.py + dy));
    cancelAnimationFrame(this._bigRaf);
    this._bigRaf = requestAnimationFrame(() => this._drawBig(...(this._bigAt || [])));
  }
  toggleMap(show, px, py) {
    const el = $('#mapview');
    if (show === undefined) show = el.hidden;
    el.hidden = !show;
    if (show) this._north?.();
    if (show) this.setMapView(py !== undefined && py < SOUTH_OF ? 'town' : 'campus', px, py);
    else this.opts.onClose();
    return show;
  }
  // the sheet the big map shows (VIEWS), back at its whole size (or, in a wide box, twice that on the walker)
  setMapView(view, px = this._bigAt?.[0], py = this._bigAt?.[1]) {
    if (!VIEWS[view]) return;
    this.view = view;
    $('#maptitle').textContent = VIEWS[view].title;
    document.querySelectorAll('[data-mapview]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mapview === view)));
    if (!this.mapOpen) return;
    this._sizeBig(px, py); this._drawBig(px, py);
  }
  _drawBig(px, py) {
    const cv = $('#bigmap'), x = cv.getContext('2d');
    const W = cv.width, H = cv.height, f = this._bigF || 1, Z = this._bigZ || { z: 1, px: 0, py: 0 };
    this._bigAt = [px, py];
    // view: the core campus, fitted to the box, then zoomed and moved
    const { s0, ox0, oy0 } = this._bigFit(W, H);
    const s = s0 * Z.z, ox = Z.px + ox0 * Z.z, oy = Z.py + oy0 * Z.z;
    this._bigView = { ox, oy, s };
    x.fillStyle = '#b5cf9a'; x.fillRect(0, 0, W, H);
    x.drawImage(this.mapCanvas, ox, oy, this.mapCanvas.width * s, this.mapCanvas.height * s);
    x.textAlign = 'center';
    const scr = (pos) => { const [a, b] = this.toMap(pos[0], pos[1]); return [ox + a * s, oy + b * s]; };
    const inView = (X, Y, m = 0) => X > -m && Y > -m && X < W + m && Y < H + m;
    // the names' boxes, so none is written over another: the memory spots first (over their marker, else under, right
    // or left of it; with no room the marker alone until zoomed in), then the other buildings' small grey names
    const taken = [];
    const free = (r) => !taken.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]);
    const inset = Z.z === 1 && this.view === 'campus' && this.north.length ? this._insetBox(W, H, f) : null;
    if (inset) taken.push([inset.x - 5 * f, inset.y - 5 * f, inset.x + inset.w + 5 * f, inset.y + inset.h + 23 * f]);
    const big = `bold ${Math.round(15 * f)}px "Noto Sans KR", sans-serif`, small = `bold ${Math.round(11 * f)}px "Noto Sans KR", sans-serif`;
    x.font = big;
    const lh = 22 * f, pad = 12 * f;
    // (every marker first, so no name covers another place's marker)
    // (신촌's places with them, pinned in the town's grey: no card to collect there)
    const spotTags = [...this.spots.map((l) => ({ ...l, indoor: this.indoor.get(l.name)?.indoor })), ...this.town.map((p) => ({ ...p, town: true }))]
      .sort((a, b) => !!b.indoor - !!a.indoor)               // (where names crowd, those of the places one can go into are placed)
      .map((l) => { const [X, Y] = scr(l.pos); return { l, X, Y, t: null }; }).filter((q) => inView(q.X, q.Y, 20 * f));
    const rad = (l) => (l.indoor ? 13 : 9) * f;        // (a pin with a picture in it is larger)
    for (const { l, X, Y } of spotTags) { const r = rad(l); taken.push([X - r, Y - r, X + r, Y + r]); }
    for (const q of spotTags) {
      const { l, X, Y } = q, w = x.measureText(l.name).width + pad, gap = rad(l) + 3 * f;
      const e = 8 * f;        // (over, under, right, left; then under and over to one side)
      const tries = [[X - w / 2, Y - gap - lh], [X - w / 2, Y + gap], [X + gap, Y - lh / 2], [X - gap - w, Y - lh / 2],
        [X - w + e, Y + gap], [X - e, Y + gap], [X - w + e, Y - gap - lh], [X - e, Y - gap - lh]];
      q.t = tries.map(([a, b]) => [a, b, a + w, b + lh]).find(free) || null;
      if (q.t) taken.push(q.t);
    }
    x.font = small;
    x.lineWidth = 3 * f; x.strokeStyle = 'rgba(255,253,246,.9)'; x.fillStyle = '#4a5260';
    for (const m of this.c.markers || []) {
      const [X, Y] = scr(m.pos);
      if (!inView(X, Y) || this.town.some((p) => p.name === m.name)) continue;
      const w = x.measureText(m.name).width, r = [X - w / 2 - 2 * f, Y - 8 * f, X + w / 2 + 2 * f, Y + 7 * f];
      if (!free(r)) continue;
      taken.push(r);
      x.strokeText(m.name, X, Y + 4 * f); x.fillText(m.name, X, Y + 4 * f);
    }
    // 캠퍼스 쪽지 (memos.js): small sticky notes where they hang
    for (const n of this.memos?.dots() || []) {
      const [X, Y] = scr([n.x, n.y]);
      if (!inView(X, Y)) continue;
      x.fillStyle = n.color; x.strokeStyle = 'rgba(40,40,40,.55)'; x.lineWidth = 1;
      x.fillRect(X - 4 * f, Y - 4 * f, 8 * f, 8 * f); x.strokeRect(X - 4 * f, Y - 4 * f, 8 * f, 8 * f);
    }
    // (the pins with a picture last, over a neighbour's: 신촌역's stairs are at 금강제화's corner)
    for (const { l, X, Y, t } of [...spotTags].sort((a, b) => !!a.l.indoor - !!b.l.indoor)) {
      const ink = l.indoor ? '#b3261e' : l.town ? '#4a5260' : '#143c8c';
      dot(x, X, Y, rad(l), this.collected.has(l.id) ? '#f2c230' : '#fff', ink, 3 * f);
      if (l.indoor) {
        x.font = `${Math.round(14 * f)}px "Noto Sans KR", sans-serif`; x.textBaseline = 'middle'; x.fillStyle = ink;
        x.fillText(l.indoor, X, Y + f);
        x.textBaseline = 'alphabetic';
      }
      if (!t) continue;
      x.font = big;
      x.fillStyle = 'rgba(255,253,246,.92)'; x.fillRect(t[0], t[1], t[2] - t[0], lh);
      x.fillStyle = ink; x.fillText(l.name, (t[0] + t[2]) / 2, t[1] + 16 * f);
    }
    if (px !== undefined) {
      const [X, Y] = scr([px, py]);
      dot(x, X, Y, 8 * f, '#e63946', '#fff', 3 * f);
    }
    this._inset = inset ? this._drawInset(x, inset, f, px, py) : null;
  }
  // 북문 · 무악학사 lie 350 - 600 m past the sheet's top: an inset of their own in the corner the town outside the west
  // wall fills (a smaller scale; a press in it moves there as on the sheet; gone while zoomed in). → its rectangle on
  // the canvas and its projection, for the press
  _insetBox(W, H, f) {
    const R = { x0: -25, x1: 232, y0: 878, y1: 1238 }, s = 0.68 * Math.min(W, H) / 900, m = 12 * f;
    return { x: m, y: m, w: (R.x1 - R.x0) * s, h: (R.y1 - R.y0) * s, s, x0: R.x0, y1: R.y1, R };
  }
  _drawInset(x, I, f, px, py) {
    const { R, s, x: m, w, h } = I, k = this.mapScale;
    const at = (a, b) => [m + (a - R.x0) * s, m + (R.y1 - b) * s];
    const inside = (a, b) => a > R.x0 && a < R.x1 && b > R.y0 && b < R.y1;
    x.fillStyle = '#fffdf6'; x.fillRect(m - 5 * f, m - 5 * f, w + 10 * f, h + 28 * f);
    x.save();
    x.beginPath(); x.rect(m, m, w, h); x.clip();
    x.fillStyle = '#b5cf9a'; x.fillRect(m, m, w, h);
    x.drawImage(this.mapCanvas, ...this.toMap(R.x0, R.y1), (R.x1 - R.x0) * k, (R.y1 - R.y0) * k, m, m, w, h);
    x.textAlign = 'center';
    x.font = `bold ${Math.round(11 * f)}px "Noto Sans KR", sans-serif`;
    x.lineWidth = 3 * f; x.strokeStyle = 'rgba(255,253,246,.9)'; x.fillStyle = '#4a5260';
    for (const mk of this.c.markers || []) {
      if (!inside(...mk.pos) || this.north.some((p) => p.name === mk.name)) continue;
      const [X, Y] = at(...mk.pos);
      x.strokeText(mk.name, X, Y + 4 * f); x.fillText(mk.name, X, Y + 4 * f);
    }
    x.font = `bold ${Math.round(15 * f)}px "Noto Sans KR", sans-serif`;
    for (const p of this.north) {
      const [X, Y] = at(...p.pos);
      dot(x, X, Y, 9 * f, '#fff', '#143c8c', 3 * f);
      const tw = x.measureText(p.name).width + 12 * f;
      x.fillStyle = 'rgba(255,253,246,.92)'; x.fillRect(X - tw / 2, Y - 34 * f, tw, 22 * f);
      x.fillStyle = '#143c8c'; x.fillText(p.name, X, Y - 18 * f);
    }
    if (px !== undefined && inside(px, py)) dot(x, ...at(px, py), 8 * f, '#e63946', '#fff', 3 * f);
    x.restore();
    x.strokeStyle = '#857d70'; x.lineWidth = 1.5 * f; x.strokeRect(m, m, w, h);
    x.textAlign = 'center'; x.font = `bold ${Math.round(12 * f)}px "Noto Sans KR", sans-serif`; x.fillStyle = '#4a5260';
    x.fillText('캠퍼스 북쪽', m + w / 2, m + h + 16 * f);
    return I;
  }

  // ---------------------------------------------------------------- place / prompts
  // The hall the walk set out from (main.js, the title card's 출발할 곳; null: none, or a memory spot): till the walker
  // is 3 m further from its walls than at the start, the HUD names its front and no other memory spot is offered
  // (아펜젤러관's front is inside 언더우드관's memory ground). A place with no hall of that name holds nothing
  setStart(name, x, y) {
    const d = name ? hallDist(this.halls, name, x, y) : Infinity;
    this.start = Number.isFinite(d) ? { name, d: d + 3 } : null;
  }
  fromStart(px, py) {
    const s = this.start;
    if (s && !(hallDist(this.halls, s.name, px, py) <= s.d)) this.start = null;
    return this.start?.name ?? null;
  }
  nearestLandmark(px, py) {
    let best = null, bd = 1e9;
    for (const l of this.spots) {
      const d = Math.hypot(l.pos[0] - px, l.pos[1] - py);
      if (d < l.r && d < bd) { bd = d; best = l; }
    }
    const from = best && this.fromStart(px, py);
    return from && from !== best.name ? null : best;
  }
  placeName(px, py, onRoad) {
    const from = this.fromStart(px, py);
    if (from) return `${from} 앞`;
    const l = this.nearestLandmark(px, py);
    if (l) return l.name;
    if (this.c.walk_open && py < -470) {           // past the gate's crossing: 신촌 (연세로: no name of 1997 found) and 신촌 로터리 (its buildings' fronts)
      let tm = null, td = 35;
      for (const m of this.c.markers || []) {
        if (m.pos[1] > -470) continue;
        const d = Math.hypot(m.pos[0] - px, m.pos[1] - py);
        if (d < td) { td = d; tm = m; }
      }
      if (tm) return tm.name === '신촌 로터리' ? tm.name : `${tm.name} 앞`;
      return py > -925 ? '신촌' : '신촌 로터리';
    }
    if (onRoad) return '백양로';
    const hall = hallAt(this.halls, px, py);
    return hall ? `${hall} 앞` : '신촌 캠퍼스';
  }
  setPlace(name) {
    const el = $('#place b');
    if (el.textContent !== name) el.textContent = name;
  }
  setPrompt(text) {
    const el = $('#prompt');
    if (!text) { el.hidden = true; return; }
    el.hidden = false;
    el.querySelector('span').textContent = text;
  }
  // On a phone the look up (player.js) drops the walker to the foot of the screen, where the prompt button sits. While
  // the button would cover the walker's body it slides off to the walker's side, or fades where there is no room beside
  // it (a phone held upright). box: the walker's body on screen (Player.screenBox)
  clearWalker(box) {
    const b = this.promptEl || (this.promptEl = $('#prompt'));
    let dx = 0, fade = false;
    if (!b.hidden) {
      const text = b.textContent;
      if (text !== this._cwText || innerWidth !== this._cwW || innerHeight !== this._cwH) {
        // where the button sits when it stays (centred by the CSS), and the HUD's side edges
        this._cwText = text; this._cwW = innerWidth; this._cwH = innerHeight;
        const w = b.offsetWidth;
        this._cwHome = [innerWidth / 2 - w / 2, b.offsetTop, innerWidth / 2 + w / 2, b.offsetTop + b.offsetHeight];
        this._cwEdge = [$('#place').getBoundingClientRect().left, $('#minimap').getBoundingClientRect().right];
      }
      const [l, t, r, bt] = this._cwHome, [e0, e1] = this._cwEdge, m = this._cwDx || this._cwFade ? 14 : 4, gap = 12;
      if (box[0] < r + m && box[2] > l - m && box[1] < bt + m && box[3] > t - m) {
        if (box[2] + gap + r - l <= e1) dx = box[2] + gap - l;            // to the walker's right (the stick is left)
        else if (box[0] - gap - (r - l) >= e0) dx = box[0] - gap - r;
        else fade = true;
      }
    }
    if (Math.abs(dx - (this._cwDx || 0)) > (dx && this._cwDx ? 8 : 0)) {
      this._cwDx = dx;
      b.style.setProperty('--dx', `${Math.round(dx)}px`);
    }
    if (fade !== !!this._cwFade) { this._cwFade = fade; b.classList.toggle('faded', fade); }
  }
  toast(text, ms = 2600) {
    const el = $('#toast');
    el.textContent = text; el.hidden = false;
    clearTimeout(this._tt);
    this._tt = setTimeout(() => (el.hidden = true), ms);
  }

  // ---------------------------------------------------------------- memory cards
  openMemory(l) {
    this.current = l;
    const root = $('#memory');
    root.classList.remove('paper');
    const ph = root.querySelector('.photos');
    ph.innerHTML = '';
    for (const src of l.photo || []) {
      const f = document.createElement('figure');
      if (/_pano\./.test(src)) f.classList.add('wide');      // two-page spread joined into one panorama
      const img = document.createElement('img');
      img.src = versioned('assets/' + src);
      img.alt = l.title;
      f.appendChild(img);
      ph.appendChild(f);
    }
    root.querySelector('.year').textContent = l.year;
    root.querySelector('h2').textContent = l.title;
    root.querySelector('p').textContent = l.text;
    const credit = root.querySelector('.credit');
    credit.textContent = l.credit || '사진출처: 연세대학교 기록관 · 연세동문회보 · 연세춘추 · 동문 제공';
    credit.hidden = !(l.photo && l.photo.length);
    const link = root.querySelector('.link');         // the article the card's photograph is from (campus.json link)
    link.hidden = !l.link;
    if (l.link) { link.href = l.link.href; link.textContent = `${l.link.text} ↗`; }
    root.hidden = false;
    if (!this.collected.has(l.id)) {
      this.collected.add(l.id);
      safeSet('y97-stamps', JSON.stringify([...this.collected]));
      this.updateStamps();
      setTimeout(() => this.toast(`추억 스탬프 획득! · ${l.name}`), 300);
    }
  }
  // a paper at the library's 신문열람대 (library.js PAPERS) in the memory card's frame: the cutting whole, no stamp
  openPaper(p) {
    this.current = null;
    const root = $('#memory');
    root.classList.add('paper');
    const ph = root.querySelector('.photos');
    ph.innerHTML = '';
    // (p.pages: several whole pages one under another, the library's book at a seat)
    for (const src of p.pages ?? [p.src]) {
      const f = document.createElement('figure'), img = document.createElement('img');
      if (p.page) f.classList.add('tall');                // (a whole page: full width, the card scrolls)
      img.src = versioned('assets/' + src);
      img.alt = p.title;
      img.onload = () => f.classList.toggle('tall', !!p.page || img.naturalHeight > img.naturalWidth * 2);
      f.appendChild(img);
      ph.appendChild(f);
    }
    root.querySelector('.year').textContent = p.year ?? `연세춘추 제${p.no}호 · ${p.date}`;
    root.querySelector('h2').textContent = p.title;
    root.querySelector('p').textContent = p.text;
    const credit = root.querySelector('.credit');
    if (p.credit) credit.textContent = p.credit;
    else {
      credit.textContent = `자료: 연세춘추 (${p.from ?? '연세대학교 도서관 디지털 컬렉션'}) · `;
      const all = document.createElement('a');
      all.href = 'chunchu1997.html'; all.target = '_blank'; all.rel = 'noopener'; all.textContent = '1997년 연세춘추 기사 목록';
      credit.append(all);
    }
    credit.hidden = false;
    const link = root.querySelector('.link');            // the page in the library's viewer
    link.hidden = !p.lib;
    if (p.lib) { link.href = `https://library.yonsei.ac.kr/search/media/imglist/YCC${p.lib}`; link.textContent = '도서관 원문 보기 ↗'; }
    root.hidden = false;
  }
  closeMemory() {
    $('#memory').hidden = true;
    this.current = null;
    this.opts.onClose();
  }
  get memoryOpen() { return !$('#memory').hidden; }
  get mapOpen() { return !$('#mapview').hidden; }
  updateStamps() {
    const total = this.cards.length;
    $('#stamps b').textContent = `${this.collected.size} / ${total}`;
    if (this.collected.size === total && total) this.toast('1997년의 추억을 모두 모았습니다! 🎓', 5000);
  }
}
