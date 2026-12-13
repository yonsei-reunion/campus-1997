// 오늘의 책 안 (2026-12-11): the bookshop on 연세로13길, the ground floor's west bay of the granite-clad house 「한성」,
// drawn as a scene of its own (main.js enterIndoor: a dynamic import after 「오늘의 책 안으로 들어가시겠습니까?」, every
// surface drawn here, its pictures on canvases; while the walker is inside nothing of the streets is updated or drawn).
//
// What it is built from (고증 4.10.12 「가게 안」):
// - KBS 뉴스 9 1997-03-04 (1:28 - 1:47, the shop seen from three places inside, at dusk, two months after it opened):
//   white shelves from the floor to the ceiling on every wall, about seven shelves high, the corners cut across by
//   slanting cases; white waist-high tables in the middle, books laid flat on their tops and two rows of spines under
//   them; a white counter by the door; a flat white ceiling with fluorescent lamps let into it; a pot plant on a table;
//   chairs with round backs
// - 이대학보 1999-05-03: 「서가에 의자를 마련」 (chairs among the shelves)
// - the front (blender/lane13.py 'onul', tools/make_textures.py lane13): the glass door at the east end of the shop's
//   opening under a fixed light, a dark jamb, a wide pane, the shutter's steel guides, a narrower pane; the counter's
//   pale blue-grey back to the wide pane, the 「MEMO」 board, notices and a poster on the glass, a small board on the
//   west pane
// - the building register (창천동 78-19, 고증 4.10.12): the shop has 49.5 ㎡ of the ground floor, more than its bay alone
//   (4.6 m x 6.7 m): here it goes on behind the house's own stair hall (east of the bay) to the house's east wall
// The tables' books (books97.js, 고증 4.10.12.2): the books named in the 연세춘추 of 1997 (its reviews, 「새로 나온 책」,
// the books it recommended to freshmen, the two named among those seized here on 1997-10-29), each on a pile's top with
// its name on a plain cover and over it the cover's picture of an edition of 1997 or before where one is found (books97.js c:
// fetched from the bookshops' sites, not kept in the repository); within reach of a table 「평대의 책 보기」 (src/books.js) to look at one and buy it.
// Guessed (고증 4.10.12 「남은 한계」): how many tables and where (the three shots do not join into a plan), the stair
// hall's size and so the back room's, the floor, the chairs, the counter's shape. The stairs down to the basement
// (「지하틈새」) are left out: no source says whether they were in the shop or behind a door of their own (#279).
//
// Coordinates (indoorkit.js Builder): u along the front from the house's east end westwards, v inwards (south) from
// the front's outer face, h over the shop's floor (the stone step's top, 0.12 m over the alley before the door: main.js ONUL_DOOR.z).
import * as THREE from 'three';
import { Colliders } from './player.js';
import { crowdLook, play, STUDENTS } from './characters.js';
import { Builder, FONT, canvas, rnd, tex, tiles } from './indoorkit.js';
import { BOOKS, booksFor, coverUrl, inkOf, namesOf } from './books97.js';

const STEP = 0.12;                   // the floor over the alley (the stone step along the front)
const V_G = 0.08;                    // the glass, set back in the opening
const FRONT = 0.25;                  // the front wall's inner face beside the opening
const O0 = 3.62, O1 = 7.83, O_TOP = 2.63;     // the opening (lane13.py: the bay 3.5 - 7.95 m, its stone reveals 0.12 m)
const D1 = 4.42, DOOR_H = 2.1;       // the glass door's west jamb (a fifth of the opening), the transom under the fixed light
const GUIDES = [[6.34, 6.46], [7.77, 7.83]];  // the shutter's steel channels
const EAST = 3.45;                   // the wall between the bay and the house's stair hall
const WEST = 8.08, BACK = 6.45, E_OUT = 0.25; // the house's west, back and east walls' inner faces (the house 8.31 x 6.7 m)
const HALL_V = 4.05;                 // the stair hall's back wall: the back room behind it
const CEIL = 2.8;
const SD = 0.3;                      // the shelves' depth
const PLINTH = 0.08, ROWS = 7, PITCH = 0.37, BOARD = 0.022;
const TOP_H = PLINTH + ROWS * PITCH;          // the top board; a white fascia over it to the ceiling
const K = 0.6;                       // the slanting cases across the inside corners: their ends this far along each wall
const TABLE_H = 0.86;
const TABLES = [[5.15, 6.35, 1.75, 3.05], [5.15, 6.35, 3.95, 5.25]];        // u0, u1, v0, v1
const COUNTER = [4.5, 5.75, 0.3, 0.9], COUNTER_H = 1.0;
const LAMPS = [[4.6, 1.6], [6.9, 1.6], [4.6, 3.9], [6.9, 3.9], [5.75, 5.6], [1.85, 5.25]];   // the lamps' middles (u, v)
const UV1 = [0, 0, 1, 0, 1, 1, 0, 1];
// the tables' books with their names (books97.js: the books named in the 연세춘추 of 1997): one cell of a 6 x 6 picture
// to a book; which pile of the tables is which book (a fixed shuffle: the kinds mixed over the two tables)
const T_COLS = 6, T_ROWS = 6;
const PILE_BOOK = (() => { const r = rnd(1997), a = BOOKS.map((_, i) => i); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; })();
const TABLE_REACH = 0.9;             // 「평대의 책 보기」 within this of a table

export class Bookshop {
  // door: main.js ONUL_DOOR ({ front: { a, t, n, len }, mx, my, z }); opts: { renderer, camera, player, mobile, cast }
  constructor(door, opts) {
    this.o = opts;
    this.door = door;
    Object.assign(this, { kind: 'bookshop', title: '오늘의 책', hush: 0.3, zone: 5, camLift: 0 });
    const { a, t } = door.front;
    this.f = { x: a[0], y: a[1], z: door.z + STEP, c: t[0], s: t[1] };
    this.scene = new THREE.Scene();
    this.scene.name = 'bookshop';
    this.col = new Colliders();
    this.t = 0;
    this.people = [];
    this.build();
  }

  // campus (x, y) of a point (u, v) of the shop, and back
  cxy(u, v) { const f = this.f; return [f.x + u * f.c - v * f.s, f.y + u * f.s + v * f.c]; }
  uv(x, y) { const f = this.f, dx = x - f.x, dy = y - f.y; return [dx * f.c + dy * f.s, -dx * f.s + dy * f.c]; }
  // the walker's yaw (player.teleport) facing along the shop's (du, dv)
  yawFor(du, dv) { const dx = du * this.f.c - dv * this.f.s, dy = du * this.f.s + dv * this.f.c; return Math.atan2(dx, -dy) - Math.PI; }
  // three's direction of the shop's (du, dv, dh)
  dir(du, dv, dh) { const f = this.f; return [du * f.c - dv * f.s, dh, -(du * f.s + dv * f.c)]; }
  // a quad of four (u, v, h) corners facing the shop's way `want` (du, dv, dh): turned round when its corners go the
  // other way. uvs: four pairs for the corners as given
  face(m, P, want, uvs = null, su = 1, sv = 1) {
    const W = P.map((p) => this.b.w(...p));
    const e1 = [W[1][0] - W[0][0], W[1][1] - W[0][1], W[1][2] - W[0][2]], e2 = [W[3][0] - W[0][0], W[3][1] - W[0][1], W[3][2] - W[0][2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], d = this.dir(...want);
    if (n[0] * d[0] + n[1] * d[1] + n[2] * d[2] < 0) {
      P = [P[0], P[3], P[2], P[1]];
      if (uvs) uvs = [uvs[0], uvs[1], uvs[6], uvs[7], uvs[4], uvs[5], uvs[2], uvs[3]];
    }
    this.b.quad(m, P[0], P[1], P[2], P[3], su, sv, [0, 0], uvs);
  }
  // a box along a run (r: { o: [u, v], d: [du, dv] along, n: [nu, nv] out of the wall }): s along, e out, h up; faces
  // of 'tbfkse' (top, bottom, front (e1), back (e0), start (s0), end (s1))
  rbox(m, r, s0, s1, e0, e1, h0, h1, faces = 'tbfkse') {
    const P = (s, e, h) => [r.o[0] + s * r.d[0] + e * r.n[0], r.o[1] + s * r.d[1] + e * r.n[1], h];
    const { d, n } = r;
    if (faces.includes('t')) this.face(m, [P(s0, e0, h1), P(s1, e0, h1), P(s1, e1, h1), P(s0, e1, h1)], [0, 0, 1]);
    if (faces.includes('b')) this.face(m, [P(s0, e0, h0), P(s1, e0, h0), P(s1, e1, h0), P(s0, e1, h0)], [0, 0, -1]);
    if (faces.includes('f')) this.face(m, [P(s0, e1, h0), P(s1, e1, h0), P(s1, e1, h1), P(s0, e1, h1)], [n[0], n[1], 0]);
    if (faces.includes('k')) this.face(m, [P(s0, e0, h0), P(s1, e0, h0), P(s1, e0, h1), P(s0, e0, h1)], [-n[0], -n[1], 0]);
    if (faces.includes('s')) this.face(m, [P(s0, e0, h0), P(s0, e1, h0), P(s0, e1, h1), P(s0, e0, h1)], [-d[0], -d[1], 0]);
    if (faces.includes('e')) this.face(m, [P(s1, e0, h0), P(s1, e1, h0), P(s1, e1, h1), P(s1, e0, h1)], [d[0], d[1], 0]);
  }
  // an axis box of the shop (u, v, h)
  ubox(m, u0, u1, v0, v1, h0, h1, faces = 'tbfkse') { this.rbox(m, { o: [0, 0], d: [1, 0], n: [0, 1] }, u0, u1, v0, v1, h0, h1, faces); }
  // a wall to the walker: a polygon of shop points
  block(pts) { this.col.addPolygon(pts.map(([u, v]) => this.cxy(u, v)), true); }

  // ---------------------------------------------------------------- pictures
  materials() {
    const M = {}, std = (o) => new THREE.MeshStandardMaterial(o);
    const mob = this.o.mobile, sz = mob ? 256 : 512;
    M.wall = std({ color: 0xeeede6, roughness: 0.92 });               // white paint
    M.ceil = std({ color: 0xf2f2ec, roughness: 0.95, emissive: 0x3a3a38 });     // (lit by the lamps beside it)
    M.shelf = std({ color: 0xf1f1ec, roughness: 0.55 });              // white cases (KBS 1997-03)
    M.shelfEdge = std({ color: 0xe2e2dc, roughness: 0.6 });           // the cases' sides and boards, a shade off the fronts
    // the floor: grey-beige vinyl tiles of 30 cm (not seen in any source)
    M.floor = std({ map: tex(tiles(4, sz, [192, 188, 176], '#9f9a8c', 2, 1220, 900), 1, 1), roughness: 0.55 });
    M.counter = std({ color: 0xaab7c5, roughness: 0.7 });              // the counter's pale blue-grey (the front)
    M.steel = std({ color: 0xc4c8cc, roughness: 0.35, metalness: 0.6 });
    M.jamb = std({ color: 0x2c2e32, roughness: 0.6 });
    M.glass = new THREE.MeshBasicMaterial({ color: 0x2c3840 });       // (backdrop(): the alley seen through it)
    M.paper = std({ color: 0xe4e4dc, roughness: 0.95 });              // the notices' backs on the glass
    M.cork = std({ color: 0x86643f, roughness: 0.95 });               // the 「MEMO」 board's back
    M.slip = std({ color: 0xe6d47a, roughness: 0.95 });               // yellow slips
    M.wood = std({ color: 0x5c3a22, roughness: 0.55 });
    M.chrome = std({ color: 0xb8bcc0, roughness: 0.3, metalness: 0.8 });
    M.pot = std({ color: 0xa65a3a, roughness: 0.8 });
    M.soil = std({ color: 0x3a2c22, roughness: 1 });
    M.register = std({ color: 0xd9d3c2, roughness: 0.6 });
    M.keys = std({ color: 0x3a3a3c, roughness: 0.6 });
    // the lamps let into the ceiling: two tubes behind a white louvre
    M.lamp = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 1, emissiveIntensity: 1.5, emissive: 0xffffff, emissiveMap: tex(canvas(128, 256, (x, w, h) => {
      x.fillStyle = '#bfc0bc'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#fbfcf8'; x.fillRect(8, 8, w - 16, h - 16);
      x.fillStyle = '#ffffff';
      for (let i = 0; i < 2; i++) x.fillRect(w * (0.3 + 0.4 * i) - 9, 12, 18, h - 24);
      x.strokeStyle = 'rgba(150,150,146,0.7)'; x.lineWidth = 2;
      for (let y = 16; y < h - 8; y += 18) { x.beginPath(); x.moveTo(8, y); x.lineTo(w - 8, y); x.stroke(); }
      x.beginPath(); x.moveTo(w / 2, 8); x.lineTo(w / 2, h - 8); x.stroke();
    })) });
    // books standing on the shelves: eight rows of spines, 2 m of shelf to a row; the case's back above them in shade
    const BW = mob ? 1024 : 2048, BH = BW / 2;
    const PAL = [[226, 220, 200], [238, 234, 222], [214, 204, 178], [42, 54, 92], [150, 40, 36], [36, 70, 58], [24, 24, 28], [196, 160, 80],
      [120, 40, 60], [80, 104, 140], [230, 226, 214], [184, 88, 52], [96, 110, 84], [208, 196, 168], [60, 60, 70], [236, 236, 230]];
    M.books = std({ roughness: 0.75, map: tex(canvas(BW, BH, (x, w, h) => {
      const r = rnd(19970304), rh = h / 8, pxm = w / 2.0;
      for (let row = 0; row < 8; row++) {
        const y0 = row * rh, g = x.createLinearGradient(0, y0, 0, y0 + rh);
        g.addColorStop(0, '#5e5e5a'); g.addColorStop(0.45, '#8c8c86'); g.addColorStop(1, '#a8a8a2');
        x.fillStyle = g; x.fillRect(0, y0, w, rh);
        let at = 0;
        while (at < w) {
          const bw = (0.011 + r() * r() * 0.032) * pxm;
          if (r() < 0.015) { at += bw * (2 + r() * 3); continue; }       // (a gap where a few were sold)
          // heights of a shelf of 0.35 m: most the common 22 cm, some smaller, a few big ones
          const t = r(), bh = rh * (t < 0.6 ? 0.64 + r() * 0.06 : t < 0.85 ? 0.56 + r() * 0.06 : 0.74 + r() * 0.12);
          const c = r() < 0.55 ? PAL[[0, 1, 2, 10, 13, 15][Math.floor(r() * 6)]] : PAL[Math.floor(r() * PAL.length)], k = 0.88 + r() * 0.18;
          const col = (q) => `rgb(${Math.min(255, q[0] * k) | 0},${Math.min(255, q[1] * k) | 0},${Math.min(255, q[2] * k) | 0})`;
          const yb = y0 + rh, yt = yb - bh;
          x.fillStyle = col(c); x.fillRect(at, yt, bw - 1, bh);
          // the spine's print (no letters to read): a band of colour on some, the title's characters stacked down it,
          // the author's smaller under them, the publisher's mark at the foot
          const light = c[0] + c[1] + c[2] > 420, ink = light ? 'rgba(46,44,52,0.55)' : 'rgba(238,232,214,0.6)';
          if (r() < 0.45) { const q = PAL[3 + Math.floor(r() * 9)]; x.fillStyle = `rgb(${q[0]},${q[1]},${q[2]})`; x.fillRect(at, yt + bh * (0.04 + r() * 0.1), bw - 1, bh * (0.08 + r() * 0.1)); }
          x.fillStyle = ink;
          const cw = Math.max(2, bw * 0.4), cx = at + (bw - cw) / 2, n = 3 + Math.floor(r() * 6);
          let y = yt + bh * 0.24;
          for (let i = 0; i < n && y < yb - bh * 0.3; i++) { x.fillRect(cx, y, cw, cw * 0.7); y += cw * 0.95; }
          y += cw * 0.8;
          for (let i = 0; i < 3 && y < yb - bh * 0.18; i++) { x.fillRect(cx + cw * 0.15, y, cw * 0.7, cw * 0.5); y += cw * 0.7; }
          x.fillRect(at + bw * 0.25, yb - bh * 0.09, bw * 0.5, bh * 0.04);
          x.fillStyle = 'rgba(0,0,0,0.2)'; x.fillRect(at + bw - 2, yt, 1, bh);
          x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(at, yt, 1, bh);
          at += bw;
        }
        const s = x.createLinearGradient(0, y0, 0, y0 + rh * 0.3);       // (the shade under the board over the row)
        s.addColorStop(0, 'rgba(0,0,0,0.42)'); s.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = s; x.fillRect(0, y0, w, rh * 0.3);
      }
    })), color: 0xffffff });
    // the tops of books laid flat: 4 x 4 covers
    M.covers = std({ roughness: 0.6, map: tex(canvas(sz, sz, (x, w) => {
      const r = rnd(1996), c = w / 4;
      for (let i = 0; i < 16; i++) {
        const x0 = (i % 4) * c, y0 = Math.floor(i / 4) * c, q = PAL[Math.floor(r() * PAL.length)];
        x.fillStyle = `rgb(${q[0]},${q[1]},${q[2]})`; x.fillRect(x0, y0, c, c);
        const light = q[0] + q[1] + q[2] > 420;
        x.fillStyle = light ? 'rgba(40,40,50,0.8)' : 'rgba(240,236,224,0.85)';
        const k = Math.floor(r() * 3);
        if (k === 0) { x.fillRect(x0 + c * 0.15, y0 + c * 0.14, c * 0.7, c * 0.14); x.fillRect(x0 + c * 0.15, y0 + c * 0.34, c * 0.45, c * 0.06); }
        else if (k === 1) { x.fillRect(x0 + c * 0.12, y0 + c * 0.6, c * 0.76, c * 0.12); x.fillStyle = `rgba(${PAL[i][0]},${PAL[i][1]},${PAL[i][2]},0.9)`; x.fillRect(x0 + c * 0.12, y0 + c * 0.12, c * 0.76, c * 0.4); }
        else { x.fillRect(x0 + c * 0.42, y0 + c * 0.1, c * 0.12, c * 0.6); x.fillRect(x0 + c * 0.6, y0 + c * 0.1, c * 0.08, c * 0.4); }
        x.fillRect(x0 + c * 0.38, y0 + c * 0.86, c * 0.24, c * 0.04);
        x.strokeStyle = 'rgba(0,0,0,0.25)'; x.strokeRect(x0 + 0.5, y0 + 0.5, c - 1, c - 1);
      }
    })) });
    // the tops of the piles that are books of books97.js: the name, who wrote it, the publisher on a plain cover of
    // the book's colour, and the cover's picture over it as it comes in (drawCovers); a book not yet out in the game's
    // season: a cover without words (setSeason)
    this.titleCv = canvas(T_COLS * (mob ? 96 : 192), T_ROWS * (mob ? 128 : 256), () => {});
    M.titles = std({ roughness: 0.6, map: tex(this.titleCv) });
    this.drawTitles();
    // a pile's sides: cream page edges, a thin cover between each two books (2.5 cm a book)
    M.pages = std({ roughness: 0.85, map: tex(canvas(16, 64, (x, w, h) => {
      x.fillStyle = '#ece6d4'; x.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 16) { x.fillStyle = '#8a8478'; x.fillRect(0, y, w, 2); }
    })) });
    // leaves of the pot plant, cut out of their picture
    M.leaf = std({ side: THREE.DoubleSide, alphaTest: 0.5, roughness: 0.7, map: tex(canvas(128, 128, (x, w) => {
      x.clearRect(0, 0, w, w);
      const r = rnd(5);
      for (let i = 0; i < 26; i++) {
        const a = -Math.PI / 2 + (r() - 0.5) * 2.6, l = 30 + r() * 30, cx = w / 2 + Math.cos(a) * l * 0.5, cy = w - 6 + Math.sin(a) * l;
        x.fillStyle = `rgb(${40 + r() * 30},${90 + r() * 50},${40 + r() * 30})`;
        x.save(); x.translate(cx, cy); x.rotate(a + Math.PI / 2);
        x.beginPath(); x.ellipse(0, 0, 6 + r() * 4, l * 0.42, 0, 0, Math.PI * 2); x.fill(); x.restore();
      }
    })) });
    this.M = M;
    return M;
  }

  drawTitles() {
    const cv = this.titleCv, x = cv.getContext('2d'), cw = cv.width / T_COLS, ch = cv.height / T_ROWS, out = new Set(booksFor(this.o.season).map((b) => b.id));
    const lines = (text, maxW) => {
      const o = []; let l = '';
      for (const c of [...text]) { if (x.measureText(l + c).width > maxW && l) { o.push(l.trimEnd()); l = c === ' ' ? '' : c; } else l += c; }
      if (l) o.push(l);
      return o;
    };
    BOOKS.forEach((b, i) => {
      const x0 = (i % T_COLS) * cw, y0 = Math.floor(i / T_COLS) * ch, [bg, fg] = inkOf(b.id), pad = cw * 0.1;
      x.fillStyle = bg; x.fillRect(x0, y0, cw, ch);
      x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(x0, y0, cw * 0.035, ch);                // (the spine's side)
      x.fillStyle = fg;
      if (!out.has(b.id)) { x.fillRect(x0 + pad, y0 + ch * 0.16, cw * 0.6, ch * 0.07); x.fillRect(x0 + pad, y0 + ch * 0.28, cw * 0.4, ch * 0.03); x.fillRect(x0 + pad, y0 + ch * 0.86, cw * 0.25, ch * 0.02); return; }
      x.textAlign = 'left'; x.textBaseline = 'top';
      let size = ch * 0.105, L = [];
      for (; size > ch * 0.06; size *= 0.92) { x.font = `700 ${Math.round(size)}px ${FONT}`; L = lines(b.t, cw - pad * 2); if (L.length <= 4) break; }
      L.slice(0, 5).forEach((l, k) => x.fillText(l, x0 + pad, y0 + ch * 0.1 + k * size * 1.2));
      const y1 = y0 + ch * 0.1 + Math.min(5, L.length) * size * 1.2 + ch * 0.04;
      x.font = `500 ${Math.round(ch * 0.055)}px ${FONT}`;
      lines(namesOf(b), cw - pad * 2).slice(0, 2).forEach((l, k) => { if (y1 + (k + 1) * ch * 0.07 < y0 + ch * 0.84) x.fillText(l, x0 + pad, y1 + k * ch * 0.07); });
      x.fillRect(x0 + pad, y0 + ch * 0.87, cw - pad * 2, Math.max(1, ch * 0.006));
      if (b.pub) { x.font = `500 ${Math.round(ch * 0.048)}px ${FONT}`; x.fillText(b.pub, x0 + pad, y0 + ch * 0.895); }
      if (this.art?.[b.id]) this.drawArt(i, this.art[b.id]);
    });
    if (this.M?.titles) this.M.titles.map.needsUpdate = true;
    this.drawCovers();
  }
  // the covers' pictures (books97.js coverUrl: 알라딘 · 예스24, served with CORS) over the plain covers, each as it comes
  // in; a picture that does not come leaves the plain cover
  drawCovers() {
    const cw = this.titleCv.width / T_COLS;
    this.art ??= {};
    this.asked ??= new Set();
    for (const b of BOOKS) {
      const url = coverUrl(b, cw);
      if (!url || this.asked.has(b.id)) continue;
      this.asked.add(b.id);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'no-referrer';
      img.onload = () => {
        if (this.gone) return;
        this.art[b.id] = img;
        if (!booksFor(this.o.season).includes(b)) return;            // (not out yet: drawn when its season comes)
        this.drawArt(BOOKS.indexOf(b), img);
        if (this.M?.titles) this.M.titles.map.needsUpdate = true;
      };
      img.src = url;
    }
  }
  // one picture into its book's cell, cut to the cell's shape (not stretched), the spine's side shaded as on the plain cover
  drawArt(i, img) {
    const cv = this.titleCv, x = cv.getContext('2d'), cw = cv.width / T_COLS, ch = cv.height / T_ROWS;
    const x0 = (i % T_COLS) * cw, y0 = Math.floor(i / T_COLS) * ch, iw = img.naturalWidth, ih = img.naturalHeight;
    if (!iw || !ih) return;
    const k = Math.min(iw / cw, ih / ch), sw = cw * k, sh = ch * k;
    x.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x0, y0, cw, ch);
    x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(x0, y0, cw * 0.035, ch);
  }
  // the game's season changed: the books out by that day (books97.js booksFor)
  setSeason(v) {
    if (v === this.o.season) return;
    this.o.season = v;
    this.drawTitles();
  }

  // ---------------------------------------------------------------- the whole
  build() {
    const M = this.materials();
    this.b = new Builder(this.f);
    this.wb = new Builder(this.f);
    this.room();
    this.front();
    this.cases();
    this.tables();
    this.counter();
    this.chairs();
    this.walkMesh = new THREE.Mesh(this.wb.geometry('w'), new THREE.MeshBasicMaterial({ visible: false }));
    this.walkMesh.geometry.computeBoundsTree?.();
    // (what the camera behind the walker stays in front of, and a note sticks to)
    const SOLID = new Set(['wall', 'ceil', 'floor', 'shelf', 'shelfEdge', 'books', 'glass', 'counter']);
    this.camMeshes = [];
    for (const [m, mat] of Object.entries(M)) {
      const g = this.b.geometry(m);
      if (!g) continue;
      const mesh = new THREE.Mesh(g, mat);
      mesh.matrixAutoUpdate = false;
      mesh.name = 'bookshop_' + m;
      this.scene.add(mesh);
      if (SOLID.has(m)) { g.computeBoundsTree?.(); this.camMeshes.push(mesh); }
    }
    this.scene.add(this.walkMesh);
    this.plant();
    // light: the lamps' even light from above (no shadow maps), a little of the alley's through the glass
    this.scene.add(new THREE.HemisphereLight(0xfbfbf4, 0xbab5a9, 1.35));
    const [sx, sy] = this.cxy(5.7, -4), [tx, ty] = this.cxy(5.7, 4);
    const day = new THREE.DirectionalLight(0xe8eef4, 0.35);
    day.position.set(sx, this.f.z + 3, -sy);
    day.target.position.set(tx, this.f.z, -ty);
    this.scene.add(day, day.target);
    this.camRay = new THREE.Raycaster();
    this.camRay.firstHitOnly = true;
  }

  // ---------------------------------------------------------------- the room: floor, ceiling, walls, lamps
  room() {
    const { b, wb } = this;
    const rooms = [[EAST, WEST, V_G, BACK], [E_OUT, EAST, HALL_V, BACK]];
    for (const [u0, u1, v0, v1] of rooms) {
      b.flat('floor', [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], 0, 1.2);
      b.flat('ceil', [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], CEIL, 2, false);
      wb.floor('w', u0, u1, v0, v1, 0);
    }
    // the walls (behind the cases, seen over their tops and where none stands)
    const wall = (p, q, want) => this.face('wall', [[p[0], p[1], 0], [q[0], q[1], 0], [q[0], q[1], CEIL], [p[0], p[1], CEIL]], want, null, 2, 2);
    wall([WEST, FRONT], [WEST, BACK], [-1, 0, 0]);
    wall([E_OUT, BACK], [WEST, BACK], [0, -1, 0]);
    wall([E_OUT, HALL_V], [E_OUT, BACK], [1, 0, 0]);
    wall([E_OUT, HALL_V], [EAST, HALL_V], [0, 1, 0]);
    wall([EAST, FRONT], [EAST, HALL_V], [1, 0, 0]);
    // the front: wall beside the opening, over it to the ceiling; the opening's reveals from the glass to the wall
    this.face('wall', [[EAST, FRONT, 0], [O0, FRONT, 0], [O0, FRONT, CEIL], [EAST, FRONT, CEIL]], [0, 1, 0]);
    this.face('wall', [[O1, FRONT, 0], [WEST, FRONT, 0], [WEST, FRONT, CEIL], [O1, FRONT, CEIL]], [0, 1, 0]);
    this.face('wall', [[O0, FRONT, O_TOP], [O1, FRONT, O_TOP], [O1, FRONT, CEIL], [O0, FRONT, CEIL]], [0, 1, 0]);
    this.face('wall', [[O0, V_G, 0], [O0, FRONT, 0], [O0, FRONT, O_TOP], [O0, V_G, O_TOP]], [1, 0, 0]);
    this.face('wall', [[O1, V_G, 0], [O1, FRONT, 0], [O1, FRONT, O_TOP], [O1, V_G, O_TOP]], [-1, 0, 0]);
    this.face('wall', [[O0, V_G, O_TOP], [O1, V_G, O_TOP], [O1, FRONT, O_TOP], [O0, FRONT, O_TOP]], [0, 0, -1]);
    // a cork board of notices on the wall by the door (KBS: the walls are shelves; this short piece by the door has none)
    this.ubox('cork', EAST, EAST + 0.02, 0.45, 1.15, 1.1, 1.75, 'tbfke');
    const r = rnd(41);
    for (let i = 0; i < 9; i++) {
      const w = 0.1 + r() * 0.1, hh = 0.1 + r() * 0.14, v = 0.47 + r() * (0.66 - w), h = 1.12 + r() * (0.61 - hh), k = EAST + 0.02 + i * 0.001;
      this.ubox(i % 4 === 3 ? 'slip' : 'paper', k, k + 0.004, v, v + w, h, h + hh, 'e');
    }
    // the lamps let into the ceiling (0.6 x 1.2 m), long way along v
    for (const [u, v] of LAMPS) this.face('lamp', [[u - 0.3, v - 0.6, CEIL - 0.005], [u + 0.3, v - 0.6, CEIL - 0.005], [u + 0.3, v + 0.6, CEIL - 0.005], [u - 0.3, v + 0.6, CEIL - 0.005]], [0, 0, -1], UV1);
    // the walker's walls: the room's outline (the glass door shut: out by walking up to it, update)
    const W = [[E_OUT, HALL_V], [EAST, HALL_V], [EAST, V_G], [WEST, V_G], [WEST, BACK], [E_OUT, BACK]];
    for (let i = 0; i < W.length; i++) {
      const [u0, v0] = W[i], [u1, v1] = W[(i + 1) % W.length], du = u1 - u0, dv = v1 - v0, l = Math.hypot(du, dv), nu = -dv / l * 0.1, nv = du / l * 0.1;
      this.block([[u0 - nu, v0 - nv], [u1 - nu, v1 - nv], [u1 + nu, v1 + nv], [u0 + nu, v0 + nv]]);
    }
  }

  // ---------------------------------------------------------------- the front from inside: the door, the glass, the guides, the notices' backs
  front() {
    const g = (u0, u1, h0, h1) => this.face('glass', [[u0, V_G, h0], [u1, V_G, h0], [u1, V_G, h1], [u0, V_G, h1]], [0, 1, 0]);
    const sill = 0.05;
    g(O0, D1, 0, DOOR_H);                              // the door's leaf
    g(O0, D1, DOOR_H + 0.05, O_TOP);                   // the fixed light over it
    g(D1 + 0.06, GUIDES[0][0], sill, O_TOP);           // the wide pane
    g(GUIDES[0][1], GUIDES[1][0], sill, O_TOP);        // the narrower one
    this.ubox('jamb', O0, D1, V_G, V_G + 0.05, DOOR_H, DOOR_H + 0.05, 'fb');
    this.ubox('jamb', D1, D1 + 0.06, V_G, V_G + 0.06, 0, O_TOP, 'fse');
    this.ubox('wall', D1 + 0.06, O1, V_G, V_G + 0.1, 0, sill, 'tf');             // (the low sill)
    for (const [a, e] of GUIDES) this.ubox('steel', a, e, V_G, V_G + 0.04, 0, O_TOP, 'fse');
    // the door's patch fittings and its steel pull by the jamb
    for (const h of [0.04, DOOR_H - 0.14]) for (const u of [O0 + 0.02, D1 - 0.1]) this.ubox('steel', u, u + 0.08, V_G, V_G + 0.02, h, h + 0.1, 'fse');
    this.ubox('steel', D1 - 0.16, D1 - 0.14, V_G + 0.02, V_G + 0.07, 0.85, 1.25, 'fse');
    for (const h of [0.85, 1.23]) this.ubox('steel', D1 - 0.16, D1 - 0.14, V_G, V_G + 0.07, h, h + 0.02, 'tfse');
    // on the glass (seen from inside: their backs): the 「MEMO」 board, notices, the poster, a sheet; the small board on
    // the west pane (where the front's picture has them: its x and y as fractions of the opening)
    const at = (fx0, fx1, fy0, fy1, m, d = 0.012) => {
      const u0 = O0 + fx0 * (O1 - O0), u1 = O0 + fx1 * (O1 - O0), h1 = O_TOP * (1 - fy0), h0 = O_TOP * (1 - fy1);
      this.ubox(m, u0, u1, V_G + 0.004, V_G + 0.004 + d, h0, h1, 'ftbse');
    };
    at(0.225, 0.365, 0.335, 0.55, 'cork', 0.02);
    at(0.215, 0.265, 0.225, 0.325, 'paper', 0.002);
    at(0.27, 0.32, 0.225, 0.325, 'paper', 0.002);
    at(0.375, 0.445, 0.31, 0.54, 'paper', 0.002);
    at(0.452, 0.525, 0.31, 0.52, 'paper', 0.002);
    at(0.70, 0.752, 0.36, 0.52, 'cork', 0.015);
  }

  // ---------------------------------------------------------------- the cases: white, floor to ceiling, round the walls
  // A run of cases along a wall: o its start on the wall's face, d along it, n out of it into the room, len long. Bays
  // of about 0.9 m between white sides, seven rows of books on boards, a plinth, a fascia over the top board
  run(o, d, n, len, ends = 'se') {
    const r = { o, d, n };
    const bays = Math.max(1, Math.round(len / 0.9)), bw = len / bays;
    this.rbox('shelf', r, 0, len, 0, SD, 0, PLINTH, 'tf');
    this.rbox('shelf', r, 0, len, 0, SD, TOP_H - BOARD / 2, CEIL, 'fb');
    for (let k = 0; k <= bays; k++) {                              // the sides
      const s = k * bw, s0 = Math.max(0, s - 0.012), s1 = Math.min(len, s + 0.012);
      this.rbox('shelfEdge', r, s0, s1, 0, SD, PLINTH, TOP_H, (k ? 's' : '') + (k < bays ? 'e' : '') + 'f');
    }
    if (ends.includes('s')) this.rbox('shelf', r, -0.001, 0.0, 0, SD, 0, CEIL, 's');
    if (ends.includes('e')) this.rbox('shelf', r, len, len + 0.001, 0, SD, 0, CEIL, 'e');
    const rr = this.rr;
    for (let k = 0; k < bays; k++) {
      const s0 = k * bw + 0.012, s1 = (k + 1) * bw - 0.012;
      for (let row = 0; row < ROWS; row++) {
        const h0 = PLINTH + row * PITCH + (row ? BOARD / 2 : 0), h1 = PLINTH + (row + 1) * PITCH - BOARD / 2;
        if (row) this.rbox('shelfEdge', r, s0, s1, 0, SD, h0 - BOARD, h0, 'tbf');
        // the books: a quad set back from the boards' fronts, its picture from a row and place of the atlas
        const tr = Math.floor(rr() * 8), off = rr() * 0.9, e = SD - 0.05, w = (s1 - s0) / 2.0;
        const P = (s, h) => [o[0] + s * d[0] + e * n[0], o[1] + s * d[1] + e * n[1], h];
        const v0 = 1 - (tr + 1) / 8, v1 = 1 - tr / 8;
        this.face('books', [P(s0, h0), P(s1, h0), P(s1, h1), P(s0, h1)], [n[0], n[1], 0], [off, v0, off + w, v0, off + w, v1, off, v1]);
      }
    }
    // the walker's wall: the run's footprint
    const Q = (s, e) => [o[0] + s * d[0] + e * n[0], o[1] + s * d[1] + e * n[1]];
    this.block([Q(0, -0.05), Q(len, -0.05), Q(len, SD + 0.02), Q(0, SD + 0.02)]);
  }
  cases() {
    this.rr = rnd(1220);
    const q = Math.SQRT1_2, D = K * Math.SQRT2;
    // along the walls (inside corners cut across by slanting cases)
    this.run([WEST, FRONT], [0, 1], [-1, 0], BACK - K - FRONT, 's');                    // the west wall, from the glass back
    this.run([WEST - K, BACK], [-1, 0], [0, -1], WEST - E_OUT - 2 * K, '');              // the back wall
    this.run([E_OUT, BACK - K], [0, -1], [1, 0], BACK - HALL_V - 2 * K, '');             // the house's east wall (the back room)
    this.run([E_OUT + K, HALL_V], [1, 0], [0, 1], EAST + SD - E_OUT - K, 'e');           // the stair hall's back wall, round its corner
    this.run([EAST, HALL_V], [0, -1], [1, 0], HALL_V - 1.3, 'e');                        // the bay's east wall, up to the door's corner
    // the slanting cases across the three inside corners
    this.run([WEST, BACK - K], [-q, q], [-q, -q], D, '');
    this.run([E_OUT + K, BACK], [-q, -q], [q, -q], D, '');
    this.run([E_OUT, HALL_V + K], [q, -q], [q, q], D, '');
    // where a slanting case meets a straight run: the white strip between their fronts
    const fill = (p, n1, n2) => {
      const a = [p[0] + SD * n1[0], p[1] + SD * n1[1]], c = [p[0] + SD * n2[0], p[1] + SD * n2[1]];
      this.face('shelf', [[a[0], a[1], 0], [c[0], c[1], 0], [c[0], c[1], CEIL], [a[0], a[1], CEIL]], [n1[0] + n2[0], n1[1] + n2[1], 0]);
    };
    fill([WEST, BACK - K], [-1, 0], [-q, -q]);
    fill([WEST - K, BACK], [0, -1], [-q, -q]);
    fill([E_OUT + K, BACK], [0, -1], [q, -q]);
    fill([E_OUT, BACK - K], [1, 0], [q, -q]);
    fill([E_OUT, HALL_V + K], [1, 0], [q, q]);
    fill([E_OUT + K, HALL_V], [0, 1], [q, q]);
  }

  // ---------------------------------------------------------------- the tables: white, waist-high, books laid flat on them, two rows of spines under
  tables() {
    const r = rnd(97);
    TABLES.forEach(([u0, u1, v0, v1], ti) => {
      this.ubox('shelf', u0, u1, v0, v1, TABLE_H - 0.03, TABLE_H, 'tbfkse');
      this.ubox('shelf', u0 + 0.03, u1 - 0.03, v0 + 0.03, v1 - 0.03, 0, 0.08, 'fkse');
      // the long sides (along v) open: a board between two rows of spines, the ends closed
      for (const [uu, side] of [[u0, -1], [u1, 1]]) {
        const ue = uu, ui = uu - side * 0.26;
        for (const [h0, h1] of [[0.08, 0.44], [0.47, TABLE_H - 0.03]]) {
          const tr = Math.floor(r() * 8), off = r(), w = (v1 - v0 - 0.06) / 2.0;
          this.face('books', [[ui, v0 + 0.03, h0], [ui, v1 - 0.03, h0], [ui, v1 - 0.03, h1], [ui, v0 + 0.03, h1]], [side, 0, 0], [off, 1 - (tr + 1) / 8, off + w, 1 - (tr + 1) / 8, off + w, 1 - tr / 8, off, 1 - tr / 8]);
        }
        this.ubox('shelfEdge', Math.min(ue, ui), Math.max(ue, ui), v0 + 0.03, v1 - 0.03, 0.44, 0.47, 'tb' + (side > 0 ? 'e' : 's'));
      }
      this.ubox('shelf', u0, u1, v0, v0 + 0.03, 0, TABLE_H - 0.03, 'fkse');          // (the ends, closed)
      this.ubox('shelf', u0, u1, v1 - 0.03, v1, 0, TABLE_H - 0.03, 'fkse');
      // the top: piles of one title each, 2 - 6 books of 2.5 cm, in a grid
      const nu = Math.floor((u1 - u0 - 0.06) / 0.25), nv = Math.floor((v1 - v0 - 0.06) / 0.29);
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
        const cu = u0 + 0.04 + (i + 0.5) * ((u1 - u0 - 0.08) / nu) + (r() - 0.5) * 0.02, cv = v0 + 0.04 + (j + 0.5) * ((v1 - v0 - 0.08) / nv) + (r() - 0.5) * 0.02;
        if (ti === 0 && i === 1 && j === 1) { this.plantAt = [cu, cv]; continue; }        // (the pot plant's place)
        if (r() < 0.08) continue;
        const wu = 0.16 + r() * 0.04, wv = 0.22 + r() * 0.04, n = 2 + Math.floor(r() * 5), h1 = TABLE_H + n * 0.025;
        const c = Math.floor(r() * 16), cx = (c % 4) / 4, cy = 1 - Math.floor(c / 4) / 4;
        const top = [[cu - wu / 2, cv - wv / 2, h1], [cu + wu / 2, cv - wv / 2, h1], [cu + wu / 2, cv + wv / 2, h1], [cu - wu / 2, cv + wv / 2, h1]];
        // a book of books97.js while there are any left (its name read from the door's side), else a cover without words
        const bk = PILE_BOOK[this.piles = (this.piles ?? -1) + 1];
        if (bk === undefined) this.face('covers', top, [0, 0, 1], [cx, cy - 0.25, cx + 0.25, cy - 0.25, cx + 0.25, cy, cx, cy]);
        else {
          const tx = (bk % T_COLS) / T_COLS, ty = 1 - Math.floor(bk / T_COLS) / T_ROWS, dx = 1 / T_COLS, dy = 1 / T_ROWS;
          this.face('titles', top, [0, 0, 1], [tx, ty - dy, tx + dx, ty - dy, tx + dx, ty, tx, ty]);
        }
        const pv = n * 0.25;            // (the pages' picture: four books to its height)
        const side = (a, e, want) => this.face('pages', [[a[0], a[1], TABLE_H], [e[0], e[1], TABLE_H], [e[0], e[1], h1], [a[0], a[1], h1]], want, [0, 0, 1, 0, 1, pv, 0, pv]);
        side([cu - wu / 2, cv - wv / 2], [cu + wu / 2, cv - wv / 2], [0, -1, 0]);
        side([cu + wu / 2, cv + wv / 2], [cu - wu / 2, cv + wv / 2], [0, 1, 0]);
        side([cu - wu / 2, cv + wv / 2], [cu - wu / 2, cv - wv / 2], [-1, 0, 0]);
        side([cu + wu / 2, cv - wv / 2], [cu + wu / 2, cv + wv / 2], [1, 0, 0]);
      }
      this.block([[u0 - 0.03, v0 - 0.03], [u1 + 0.03, v0 - 0.03], [u1 + 0.03, v1 + 0.03], [u0 - 0.03, v1 + 0.03]]);
    });
  }

  // ---------------------------------------------------------------- the counter by the door, its back to the wide pane
  counter() {
    const [u0, u1, v0, v1] = COUNTER;
    this.ubox('counter', u0, u1, v0, v1, 0.06, COUNTER_H - 0.03, 'kse');
    this.ubox('counter', u0, u1, v1 - 0.02, v1, 0.06, COUNTER_H - 0.03, 'f');
    this.ubox('jamb', u0 + 0.02, u1 - 0.02, v0 + 0.02, v1 - 0.02, 0, 0.06, 'fkse');
    this.ubox('shelf', u0 - 0.02, u1 + 0.02, v0 - 0.02, v1 + 0.04, COUNTER_H - 0.03, COUNTER_H, 'tbfkse');
    // the handbills taped on its back (seen from the alley; from inside only their edges)
    // the till and a stack of paper bags on the top
    const t = COUNTER_H, cu = u0 + 0.45;
    this.ubox('register', cu - 0.2, cu + 0.2, v0 + 0.12, v0 + 0.5, t, t + 0.1, 'tfkse');
    this.face('keys', [[cu - 0.17, v0 + 0.42, t + 0.1], [cu + 0.17, v0 + 0.42, t + 0.1], [cu + 0.17, v0 + 0.5, t + 0.16], [cu - 0.17, v0 + 0.5, t + 0.16]], [0, 0.6, 1]);
    this.face('register', [[cu - 0.2, v0 + 0.12, t + 0.1], [cu + 0.2, v0 + 0.12, t + 0.1], [cu + 0.2, v0 + 0.12, t + 0.22], [cu - 0.2, v0 + 0.12, t + 0.22]], [0, -1, 0]);
    this.ubox('register', cu - 0.2, cu + 0.2, v0 + 0.12, v0 + 0.2, t + 0.1, t + 0.22, 'tfse');
    this.ubox('paper', u1 - 0.4, u1 - 0.12, v0 + 0.15, v0 + 0.45, t, t + 0.06, 'tfkse');
    this.block([[u0 - 0.02, v0 - 0.05], [u1 + 0.02, v0 - 0.05], [u1 + 0.02, v1 + 0.04], [u0 - 0.02, v1 + 0.04]]);
  }

  // ---------------------------------------------------------------- chairs with round backs (KBS; 이대학보 1999 「서가에 의자를 마련」)
  // one behind the counter, two among the shelves of the back room
  chairs() {
    this.seat = { u: COUNTER[0] + 0.62, v: COUNTER[3] + 0.42 };
    for (const [u, v, du, dv] of [[this.seat.u, this.seat.v, 0, -1], [1.25, 5.55, 0.6, -0.8], [2.55, 5.75, -0.3, -1]]) this.chair(u, v, du, dv);
  }
  chair(u, v, du, dv) {
    const l = Math.hypot(du, dv);
    du /= l; dv /= l;
    const r = { o: [u, v], d: [-dv, du], n: [du, dv] };          // (n: the way the sitter faces)
    const sh = 0.45, half = 0.2;
    this.rbox('wood', r, -half, half, -half, half, sh - 0.04, sh, 'tbfkse');
    for (const [s, e] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) this.rbox('chrome', r, s - 0.012, s + 0.012, e - 0.012, e + 0.012, 0, sh - 0.04, 'fkse');
    // the back: a bent band on two posts, a half round seen from above
    const N = 8;
    for (let i = 0; i < N; i++) {
      const a0 = Math.PI * i / N, a1 = Math.PI * (i + 1) / N;
      const p = (a, rad) => [u + (Math.cos(a) * r.d[0] - Math.sin(a) * r.n[0]) * rad, v + (Math.cos(a) * r.d[1] - Math.sin(a) * r.n[1]) * rad];
      const A = p(a0, half), B = p(a1, half), am = (a0 + a1) / 2, out = [Math.cos(am) * r.d[0] - Math.sin(am) * r.n[0], Math.cos(am) * r.d[1] - Math.sin(am) * r.n[1]];
      for (const [want, k] of [[[out[0], out[1], 0], 1], [[-out[0], -out[1], 0], -1]]) {
        const A2 = [A[0] - out[0] * 0.01 * k, A[1] - out[1] * 0.01 * k], B2 = [B[0] - out[0] * 0.01 * k, B[1] - out[1] * 0.01 * k];
        this.face('wood', [[A2[0], A2[1], 0.68], [B2[0], B2[1], 0.68], [B2[0], B2[1], 0.8], [A2[0], A2[1], 0.8]], want);
      }
    }
    for (const s of [-1, 1]) this.rbox('chrome', r, s * half - 0.012 - s * 0.01, s * half + 0.012 - s * 0.01, -0.012, 0.012, sh, 0.68, 'fkse');
    this.col.addCircle(...this.cxy(u, v), 0.26);
  }

  // ---------------------------------------------------------------- the pot plant on the front table (KBS)
  plant() {
    const at = this.plantAt ?? [5.75, 2.4], [x, y] = this.cxy(at[0], at[1]), z = this.f.z + TABLE_H;
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.075, 0.17, 14), this.M.pot);
    pot.position.set(x, z + 0.085, -y);
    const soil = new THREE.Mesh(new THREE.CircleGeometry(0.092, 14), this.M.soil);
    soil.rotation.x = -Math.PI / 2;
    soil.position.set(x, z + 0.16, -y);
    const g = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const q = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), this.M.leaf);
      q.rotation.y = i * Math.PI / 4;
      q.position.y = 0.21;
      g.add(q);
    }
    g.position.set(x, z + 0.14, -y);
    for (const m of [pot, soil, g]) { m.name = 'bookshop_plant'; this.scene.add(m); }
  }

  // ---------------------------------------------------------------- the alley through the glass
  // What is outside (the alley, the low houses against the rail bank across it) drawn into a cube from the alley before
  // the shop at eye height and read through the glass by the line of sight (main.js enterIndoor: library.js backdrop).
  // Drawn again when more of the streets have come in since (the town's model comes after the title card)
  backdrop(mainScene) {
    if (!this.o.renderer) return;
    this.main = mainScene;
    const size = this.o.mobile ? 256 : 512;
    this.backRT = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false });
    this.backCam = new THREE.CubeCamera(0.3, 2000, this.backRT);
    const [x, y] = this.cxy(5.7, -1.4);
    this.backCam.position.set(x, this.door.z + 1.6, -y);
    this.renderBack();
    const mat = new THREE.ShaderMaterial({
      uniforms: { uCube: { value: this.backRT.texture } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      // (clamped: the sun's disc is past a half float's range, and one Inf in TAA's history stays black for good; the
      // glass a little dark and blue, the room's lamps a faint sheen on it)
      fragmentShader: 'uniform samplerCube uCube; varying vec3 vW; void main(){ vec3 c = textureCube(uCube, normalize(vW - cameraPosition)).rgb;'
        + ' c = any(isnan(c)) ? vec3(0.0) : clamp(c, 0.0, 40.0) * vec3(0.66, 0.74, 0.78) + vec3(0.025, 0.028, 0.03); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}',
    });
    const mesh = this.scene.getObjectByName('bookshop_glass');
    if (mesh) { this.M.glassView = mat; mesh.material = mat; }
  }
  renderBack() {
    const { renderer, player } = this.o;
    if (!this.backCam || !this.main) return;
    const tm = renderer.toneMapping, me = player?.actor.holder, shown = me?.visible;
    renderer.toneMapping = THREE.NoToneMapping;                 // (the scene's own linear light: tone-mapped once, by post)
    if (me) me.visible = false;
    this.backCam.update(renderer, this.main);
    if (me) me.visible = shown;
    renderer.toneMapping = tm;
    this.backN = this.mainCount();
  }
  mainCount() { let n = 0; for (const c of this.main.children) n += 1 + c.children.length; return n; }

  // ---------------------------------------------------------------- people
  // The one at the counter sits behind it, facing the door; a few stand at the shelves reading. Clothes: the game's
  // season (the students' own looks)
  async populate() {
    const { cast } = this.o;
    if (!cast) return;
    const r = rnd(1220), mob = this.o.mobile;
    const stands = [[7.38, 2.6, 1, 0], [4.1, 3.1, -1, 0], [1.9, 5.75, 0, 1], [7.38, 4.7, 1, 0]].slice(0, mob ? 2 : 4);
    const list = [{ sit: true, u: this.seat.u, v: this.seat.v, du: 0, dv: -1 }, ...stands.map(([u, v, du, dv]) => ({ u, v, du, dv }))];
    for (let k = 0; k < list.length; k++) {
      const q = list[k], id = STUDENTS[(k * 7 + 4) % STUDENTS.length];
      const a = cast.make(id, null, crowdLook(id, 1220 + k));
      const [x, y] = this.cxy(q.u, q.v);
      play(a, q.sit ? 'sit' : 'idle', { fade: 0 });
      a.mixer.update(r() * 3);
      a.holder.position.set(x, this.f.z, -y);
      a.holder.rotation.y = this.yawFor(q.du, q.dv) + Math.PI;
      if (q.sit) this.seatDown(a);
      else this.col.addCircle(x, y, 0.28);
      this.scene.add(a.holder);
      this.people.push({ a });
      await new Promise((res) => requestAnimationFrame(res));
    }
  }
  // a seated person's hips onto the chair (by where the sit clip has their thighs)
  seatDown(a) {
    a.holder.updateMatrixWorld(true);
    const legs = ['UpperLegL', 'UpperLegR'].map((q) => a.root.getObjectByName(q)).filter(Boolean);
    let hy = 0.29 * a.tall;
    if (legs.length) hy = legs.reduce((s, q) => s + q.getWorldPosition(new THREE.Vector3()).y, 0) / legs.length - a.holder.position.y;
    a.holder.position.y = this.f.z + 0.45 + 0.085 - hy;
  }

  // ---------------------------------------------------------------- each frame
  update(dt, player) {
    this.t += dt;
    const [u, v] = this.uv(player.pos.x, -player.pos.z);
    // the camera behind the walker: under the low ceiling and between the cases kept low and near
    player.camTop = 2.2;
    player.camDistMax = 2.2;
    // out by the glass door, once the walker has been further in
    if (v > 1.9) this.outArmed = true;
    if (this.outArmed && v < 0.62 && u > O0 - 0.2 && u < D1 + 0.15) { this.outArmed = false; this.onLeave?.(); return; }
    for (const p of this.people) p.a.mixer.update(dt);
    // the alley drawn again when more of the streets have come in (the town's model after the title card)
    if (this.main && (this._chk = (this._chk ?? 0) + dt) > 1) {
      this._chk = 0;
      if (this.mainCount() !== this.backN) this.renderBack();
    }
  }
  placeAt() { return '오늘의 책'; }
  // within reach of a table: 「평대의 책 보기」 (main.js openBookTable: the books of books97.js, src/books.js)
  tableNear(player) {
    const [u, v] = this.uv(player.pos.x, -player.pos.z);
    return TABLES.some(([u0, u1, v0, v1]) => Math.max(0, u0 - u, u - u1) ** 2 + Math.max(0, v0 - v, v - v1) ** 2 < TABLE_REACH ** 2);
  }
  prompt(player, mobile) {
    if (!this.tableNear(player)) return null;
    return mobile ? '눌러서 평대의 책 보기' : `평대의 책 보기 · 연세춘추에 나온 책 ${booksFor(this.o.season).length}권`;     // (a phone's line is short)
  }
  action(player) {
    if (!this.tableNear(player)) return false;
    this.o.openShop?.();
    return true;
  }
  // the camera behind the walker (player.js camClip): in front of the walls, cases and ceiling between it and the
  // head; pulled in at once, let out again slowly
  camClip(head, cam) {
    const d = this._cd || (this._cd = new THREE.Vector3());
    d.subVectors(cam, head);
    const len = d.length();
    if (len < 0.05) return;
    d.divideScalar(len);
    this.camRay.set(head, d);
    this.camRay.far = len + 0.3;
    const hit = this.camRay.intersectObjects(this.camMeshes, false)[0];
    const want = hit ? Math.max(0.15, hit.distance - 0.25) : len, now = performance.now();
    const dt = Math.min(0.1, (now - (this._clipT ?? now)) / 1000);
    this._clipT = now;
    this._clipL = want < (this._clipL ?? len) ? want : this._clipL + (want - this._clipL) * (1 - Math.exp(-dt * 3));
    if (this._clipL < len - 0.005) cam.copy(head).addScaledVector(d, this._clipL);
  }
  // where the walker is set down for a note (main.js arriveIn): the nearest clear spot of the floor
  arrive(at) {
    for (let r = 0; r <= 3; r += 0.15) {
      const n = r ? Math.ceil(r * 14) : 1;
      for (let k = 0; k < n; k++) {
        const x = at.x + r * Math.cos(k / n * Math.PI * 2), y = at.y + r * Math.sin(k / n * Math.PI * 2), [u, v] = this.uv(x, y);
        const inside = (u > EAST + 0.3 && u < WEST - 0.3 && v > V_G + 0.3 && v < BACK - 0.3) || (u > E_OUT + 0.3 && u < WEST - 0.3 && v > HALL_V + 0.3 && v < BACK - 0.3);
        if (inside && this.col.clear(x, y, 0.32)) return { ...at, x, y, z: this.f.z + 0.4 };
      }
    }
    return { ...this.start(), z: this.f.z };
  }

  // ---------------------------------------------------------------- the walker in and out
  // in: inside the glass door, facing into the shop
  start() {
    const [x, y] = this.cxy(4.0, 1.05);
    return { x, y, z: this.f.z, yaw: this.yawFor(0.45, 1) };
  }
  // out: in the alley before the door, the shop behind
  out() {
    const { mx, my, front: { n } } = this.door;
    return { x: mx + n[0] * 1.1, y: my + n[1] * 1.1, yaw: Math.atan2(n[0], -n[1]) - Math.PI };
  }

  dispose() {
    this.gone = true;
    const p = this.o.player;
    if (p) { p.camTop = null; p.camDistMax = null; }
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material && o.name.startsWith('bookshop_') && o.name !== 'bookshop_plant') { for (const k of ['map', 'emissiveMap']) o.material[k]?.dispose(); o.material.dispose(); }
    });
    for (const k of ['pot', 'soil', 'leaf']) { this.M[k].map?.dispose(); this.M[k].dispose(); }
    this.backRT?.dispose();
    for (const q of this.people) q.a.holder.parent?.remove(q.a.holder);
  }
}
