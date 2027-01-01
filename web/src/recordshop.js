// 태림레코드 안 (2026-12-12): 신촌 거리(연세로) 동쪽 줄, 연세로4길 북쪽 모퉁이의 5층 집(회색 돌판 벽 위에 흰 판의
// 기운 벽: blender/taerim97.py, 고증 4.10.8.7) 1층의 음반 가게. 따로 그린 장면(indoors.js enter: 「태림레코드 안으로 들어가시겠습니까?」 뒤에
// 불러옴; 안에 있는 동안 거리는 그리지 않음).
//
// 고증 4.10.8.6: 가게 안을 찍은 자료는 없다. 1996년 사진(서울연구원 52006 · 52106)은 집의 남쪽 면만 보인다.
// 그래서 안은 그 무렵 음반 가게의 흔한 꾸밈으로 지어 넣었다: 벽을 두른 테이프 진열장(꽂힌 테이프의 옆면), 가운데
// 허리 높이의 진열대 둘, 문 옆 계산대와 그 뒤의 오디오, 진열장 위의 갈래 이름 판(가요 · POP · 클래식 · OST).
// 뒷벽 가운데의 「가요 신보」 칸에만 실제 앨범의 속지(앨범 표지: src/tapes.js, 표지를 못 받으면 가수 · 앨범 이름의
// 글자)를 세워 둔다.
// 그 칸 앞(또는 진열대 · 진열장 앞)에서 「테이프 고르기」로 가요 · 팝 테이프를 고르고 산다(src/tapes.js TapeShop).
//
// Coordinates (indoorkit.js Builder, a mirrored frame: k -1): u inwards from the front's outer face (eastwards), v
// along the front from the house's north corner southwards (the shop from the stair hall's wall, a third of the way
// along, to the corner of 연세로4길), h over the shop's floor (a step over the walk before the door: doors.js
// recordshopDoor.z). The house: campus.json town.blocks (15.35 m deep, 9.35 m along the front). The stair up to the floors
// over the shop is at the front's north end (the roadview of 2009-03: 고증 4.10.8.7), so the shop is the two bays
// by the corner.
import * as THREE from 'three';
import { Colliders } from './player.js';
import { crowdLook, play, STUDENTS } from './characters.js';
import { Builder, FONT, board, canvas, rnd, tex, tiles } from './indoorkit.js';
import { coverUrl } from './tapes.js';

const STEP = 0.1;
const V_G = 0.08;                    // the glass, set back in the opening
const FRONT = 0.25;                  // the front wall's inner face beside the opening
const CEIL = 2.85;
const BACK = 8.4;                    // the back wall (a store room behind it, its door shut)
const SD = 0.24;                     // the racks' depth
const RACK_H = 2.05, PLINTH = 0.1, ROWS = 14, PITCH = (RACK_H - PLINTH - 0.05) / ROWS;
const ISLE_H = 0.95;
const STOOL_H = 0.62;                // the shopkeeper's stool: its seat's top
const UV1 = [0, 0, 1, 0, 1, 1, 0, 1];

export class Recordshop {
  // door: doors.js recordshopDoor ({ front: { a, t, n, len }, mx, my, z, W }); opts: { renderer, camera, player, mobile, cast,
  // tapes: the tapes of tapes.json, openShop(): the rack's choice (main.js) }
  constructor(door, opts) {
    this.o = opts;
    this.door = door;
    Object.assign(this, { kind: 'recordshop', title: '태림레코드', hush: 0.3, zone: 7, camLift: 0 });
    const { a, t, n } = door.front;
    this.W = door.W;
    const W = this.W;
    // (u: inwards, -n; v: from the north corner southwards, to the right of u: k -1, a mirrored frame)
    this.f = { x: a[0] + t[0] * W, y: a[1] + t[1] * W, z: door.z + STEP, c: -n[0], s: -n[1], k: -1 };
    // The front as the town has it (blender/taerim97.py: three bays of 3.13 m): the stair up to the floors over the
    // shop in the north bay (walled off here), the glass double door in the middle of the middle one, a show window
    // in the one by the corner
    const BAY = W / 3;
    this.HW = BAY + 0.12; this.CW = W - 0.25;             // the side walls' inner faces: the stair hall's, the corner's (연세로4길)
    this.O0 = this.HW + 0.05; this.O1 = W - 0.35;          // the opening in the front
    this.D0 = BAY * 1.5 - 0.7; this.D1 = BAY * 1.5 + 0.7;  // the glass double door
    this.O_TOP = 2.55;
    const MID = (this.HW + this.CW) / 2;
    this.COUNTER = [0.95, 2.75, this.CW - 1.75, this.CW - 1.15];
    this.SEAT = [1.85, this.CW - 0.75];
    this.ISLES = [[3.4, 6.4, MID - 0.6, MID + 0.6]];
    this.NEW = [this.HW + 1.35, this.HW + 4.15];           // 「가요 신보」 on the back wall
    this.STORE = [this.HW + 0.1, this.HW + 1.0];           // the store room's door in the back wall (shut)
    this.scene = new THREE.Scene();
    this.scene.name = 'recordshop';
    this.col = new Colliders();
    this.t = 0;
    this.people = [];
    this.build();
  }

  cxy(u, v) { const f = this.f, w = v * f.k; return [f.x + u * f.c - w * f.s, f.y + u * f.s + w * f.c]; }
  uv(x, y) { const f = this.f, dx = x - f.x, dy = y - f.y; return [dx * f.c + dy * f.s, (-dx * f.s + dy * f.c) * f.k]; }
  yawFor(du, dv) { const f = this.f, w = dv * f.k, dx = du * f.c - w * f.s, dy = du * f.s + w * f.c; return Math.atan2(dx, -dy) - Math.PI; }
  dir(du, dv, dh) { const f = this.f, w = dv * f.k; return [du * f.c - w * f.s, dh, -(du * f.s + w * f.c)]; }
  // a quad of four (u, v, h) corners facing the shop's way `want` (bookshop.js face)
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
  // a picture to read (a board, the cards): four corners bottom-left, bottom-right, top-right, top-left as given; when
  // they go the other way round seen from `want`, taken right to left, so that the letters read the right way
  label(m, P, want) {
    const W = P.map((p) => this.b.w(...p));
    const e1 = [W[1][0] - W[0][0], W[1][1] - W[0][1], W[1][2] - W[0][2]], e2 = [W[3][0] - W[0][0], W[3][1] - W[0][1], W[3][2] - W[0][2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], d = this.dir(...want);
    if (n[0] * d[0] + n[1] * d[1] + n[2] * d[2] < 0) P = [P[1], P[0], P[3], P[2]];
    this.b.quad(m, P[0], P[1], P[2], P[3], 1, 1, [0, 0], UV1);
  }
  // a box along a run (bookshop.js rbox): s along, e out, h up; faces of 'tbfkse'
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
  ubox(m, u0, u1, v0, v1, h0, h1, faces = 'tbfkse') { this.rbox(m, { o: [0, 0], d: [1, 0], n: [0, 1] }, u0, u1, v0, v1, h0, h1, faces); }
  block(pts) { this.col.addPolygon(pts.map(([u, v]) => this.cxy(u, v)), true); }

  // ---------------------------------------------------------------- pictures
  materials() {
    const M = {}, std = (o) => new THREE.MeshStandardMaterial(o);
    const mob = this.o.mobile, sz = mob ? 256 : 512;
    M.wall = std({ color: 0xece9e0, roughness: 0.92 });
    M.ceil = std({ color: 0xf0efe8, roughness: 0.95, emissive: 0x3a3a38 });
    M.rack = std({ color: 0x3b3430, roughness: 0.6 });                 // dark wood-grain laminate (guessed)
    M.rackEdge = std({ color: 0x2c2724, roughness: 0.55 });
    // the floor: a speckled terrazzo of 40 cm tiles (guessed)
    M.floor = std({ map: tex(tiles(4, sz, [178, 172, 160], '#8f897c', 2, 1997, 1400), 1, 1), roughness: 0.45 });
    M.counter = std({ color: 0x8a2e2a, roughness: 0.6 });
    M.top = std({ color: 0xd8d2c4, roughness: 0.5 });
    M.black = std({ color: 0x1b1b1e, roughness: 0.45 });
    M.silver = std({ color: 0xb9bcc2, roughness: 0.35, metalness: 0.6 });
    M.cone = std({ color: 0x2a2a2c, roughness: 0.9 });
    M.jamb = std({ color: 0x2c2e32, roughness: 0.6 });
    M.steel = std({ color: 0xc4c8cc, roughness: 0.35, metalness: 0.6 });
    M.glass = new THREE.MeshBasicMaterial({ color: 0x2c3840 });       // (backdrop(): the street seen through it)
    M.register = std({ color: 0xd9d3c2, roughness: 0.6 });
    M.keys = std({ color: 0x3a3a3c, roughness: 0.6 });
    M.vinyl = std({ color: 0x2b2224, roughness: 0.5 });              // the stool's seat (guessed)
    M.lamp = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 1, emissiveIntensity: 1.5, emissive: 0xffffff, emissiveMap: tex(canvas(64, 256, (x, w, h) => {
      x.fillStyle = '#c4c4bf'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#ffffff'; x.fillRect(w * 0.3, 6, w * 0.4, h - 12);
    })) });
    // tapes standing spine out: eight rows of cases 1.7 cm thick, 2 m of rack to a row; the case's clear edge, a
    // coloured spine with a band of print (no letters to read)
    const AW = mob ? 1024 : 2048, AH = AW / 2;
    const PAL = [[230, 226, 214], [24, 24, 28], [196, 46, 40], [36, 64, 120], [238, 196, 60], [42, 110, 84], [120, 40, 90], [214, 120, 40],
      [90, 150, 200], [240, 240, 236], [160, 160, 156], [70, 50, 40], [200, 80, 120], [20, 90, 110]];
    M.spines = std({ roughness: 0.4, map: tex(canvas(AW, AH, (x, w, h) => {
      const r = rnd(1997), rh = h / 8, pxm = w / 2.0;
      for (let row = 0; row < 8; row++) {
        const y0 = row * rh;
        x.fillStyle = '#18161a'; x.fillRect(0, y0, w, rh);
        let at = 0;
        while (at < w) {
          const bw = 0.0172 * pxm * (r() < 0.06 ? 1.8 : 1);       // (a double album now and then)
          if (r() < 0.02) { at += bw * (1 + Math.floor(r() * 3)); continue; }
          const c = PAL[Math.floor(r() * PAL.length)], k = 0.85 + r() * 0.2;
          const col = (q, f = 1) => `rgb(${Math.min(255, q[0] * k * f) | 0},${Math.min(255, q[1] * k * f) | 0},${Math.min(255, q[2] * k * f) | 0})`;
          const yt = y0 + rh * 0.12, yb = y0 + rh * 0.96;
          x.fillStyle = col(c); x.fillRect(at + 1, yt, bw - 2, yb - yt);
          const light = c[0] + c[1] + c[2] > 420;
          x.fillStyle = light ? 'rgba(30,30,40,0.6)' : 'rgba(245,240,225,0.7)';
          const cw = Math.max(2, bw * 0.36), cx = at + (bw - cw) / 2;
          let y = yt + (yb - yt) * 0.08;
          const n = 4 + Math.floor(r() * 7);
          for (let i = 0; i < n; i++) { x.fillRect(cx, y, cw, cw * 0.8); y += cw * 1.1; }
          y += cw * 1.2;
          for (let i = 0; i < 4 + Math.floor(r() * 5) && y < yb - cw * 3; i++) { x.fillRect(cx + cw * 0.15, y, cw * 0.7, cw * 0.6); y += cw * 0.85; }
          if (r() < 0.5) { const q = PAL[Math.floor(r() * PAL.length)]; x.fillStyle = col(q); x.fillRect(at + 1, yb - (yb - yt) * 0.14, bw - 2, (yb - yt) * 0.1); }
          x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(at, yt, 1, yb - yt);      // (the clear case's edge)
          x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(at + bw - 1, yt, 1, yb - yt);
          at += bw;
        }
        const s = x.createLinearGradient(0, y0, 0, y0 + rh * 0.35);
        s.addColorStop(0, 'rgba(0,0,0,0.5)'); s.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = s; x.fillRect(0, y0, w, rh * 0.35);
      }
    })), color: 0xffffff });
    // 「가요 신보」: the twenty tapes of tapes.json face out, their fronts as the game's cards (tapes.js jcard: the
    // artist and the album in letters, then the album's cover over them as each comes in), five across, four high
    const newC = canvas(mob ? 1024 : 2048, mob ? 512 : 1024, (x, w, h) => this.drawNew(x, w, h));
    M.newTapes = std({ roughness: 0.35, map: tex(newC, 1, 1) });
    this.drawCovers(newC, M.newTapes.map);
    // the boards over the racks: the kinds of music
    const sign = (t, bg = '#1f1d22', fg = '#f6e7b0') => std({ roughness: 0.7, map: tex(board(512, 128, bg, [{ t, size: 72, color: fg, y: 66 }]), 1, 1) });
    M.signK = sign('가요 TAPE');
    M.signP = sign('POP');
    M.signC = sign('클래식 · 재즈');
    M.signO = sign('영화음악 OST');
    M.signNew = sign('가요 신보', '#b8322c', '#ffffff');
    this.M = M;
    return M;
  }
  // the 가요 tapes (not 팝: t.g) on the 「가요 신보」 board, and its grid: 5 x 4 up to twenty, then five rows
  newTapes() { return (this.o.tapes ?? []).filter((t) => !t.g); }
  newGrid() { const n = this.newTapes().length, rows = n > 20 ? 5 : 4; return [Math.max(5, Math.ceil(n / rows)), rows]; }
  // the k-th card of the 「가요 신보」 picture (w x h px): [x0, y0, width, height] in px, square on the board (2.8 m
  // along, 0.98 m up its slant: the picture's px are not square there)
  newCard(k, w, h) {
    const [cols, rows] = this.newGrid(), cw = w / cols, ch = h / rows, i = k % cols, j = Math.floor(k / cols);
    const ph = ch * 0.86, pw = ph * (w / (this.NEW[1] - this.NEW[0])) / (h / Math.hypot(0.16, 0.97));
    return [i * cw + (cw - pw) / 2, j * ch + ch * 0.07, pw, ph];
  }
  // the 「가요 신보」 picture: the cards (tapes.js INKS by the same hash)
  drawNew(x, w, h) {
    const tapes = this.newTapes();
    x.fillStyle = '#18161a'; x.fillRect(0, 0, w, h);
    const [cols, rows] = this.newGrid();
    const INKS = [['#1f3b63', '#f4efe2'], ['#8c2f2b', '#f8eedc'], ['#2f5a46', '#f1ecd8'], ['#efe3c4', '#2a2a2e'], ['#3a3340', '#e9d9a8'],
      ['#c9a347', '#25222a'], ['#5d7896', '#fbf7ec'], ['#20232a', '#e4c48a'], ['#d8d2c4', '#7a2a2a'], ['#6a3f5f', '#f3e8f0'],
      ['#b85a32', '#fff4e4'], ['#264d5c', '#d9efe9']];
    const ink = (id) => { let q = 0; for (const c of id) q = (q * 31 + c.charCodeAt(0)) >>> 0; return INKS[q % INKS.length]; };
    const fit = (t, max, size, weight) => { let s = size; x.font = `${weight} ${s}px ${FONT}`; while (x.measureText(t).width > max && s > 8) { s -= 1; x.font = `${weight} ${s}px ${FONT}`; } };
    for (let k = 0; k < rows * cols; k++) {
      const t = tapes[k], [x0, y0, pw, ph] = this.newCard(k, w, h);
      if (!t) continue;
      const [bg, fg] = ink(t.id);
      x.fillStyle = bg; x.fillRect(x0, y0, pw, ph);
      x.fillStyle = fg; x.textAlign = 'left'; x.textBaseline = 'top';
      const pad = pw * 0.08;
      fit(`${t.no} · ${t.released.slice(0, 4)}`, pw - 2 * pad, Math.round(ph * 0.07), 500);
      x.globalAlpha = 0.8; x.fillText(`${t.no} · ${t.released.slice(0, 4)}`, x0 + pad, y0 + pad); x.globalAlpha = 1;
      fit(t.artist, pw - 2 * pad, Math.round(ph * 0.14), 700);
      x.fillText(t.artist, x0 + pad, y0 + ph * 0.2);
      const words = t.album.split(' '), lines = [];
      let line = '';
      fit('가나다라마바', pw - 2 * pad, Math.round(ph * 0.09), 500);
      for (const wd of words) { const tt = line ? `${line} ${wd}` : wd; if (x.measureText(tt).width > pw - 2 * pad && line) { lines.push(line); line = wd; } else line = tt; }
      if (line) lines.push(line);
      lines.slice(0, 3).forEach((l, q) => x.fillText(l, x0 + pad, y0 + ph * (0.42 + q * 0.11)));
      x.fillRect(x0, y0 + ph * 0.86, pw, ph * 0.015);
      x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(x0, y0, pw, ph * 0.04);        // (the case's shine)
      x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 2; x.strokeRect(x0 + 1, y0 + 1, pw - 2, ph - 2);
    }
  }

  // the covers (tapes.js coverUrl: YouTube Music's picture, served with CORS) over the cards, each as it comes in;
  // a cover that does not come leaves its card's letters
  drawCovers(c, map) {
    const tapes = this.newTapes(), x = c.getContext('2d'), w = c.width, h = c.height;
    tapes.forEach((t, k) => {
      const [x0, y0, pw, ph] = this.newCard(k, w, h), url = coverUrl(t, Math.ceil(ph / 16) * 16);
      if (!url) return;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'no-referrer';
      img.onload = () => {
        if (this.gone) return;
        x.drawImage(img, x0, y0, pw, ph);
        x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(x0, y0, pw, ph * 0.04);        // (the case's shine)
        x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 2; x.strokeRect(x0 + 1, y0 + 1, pw - 2, ph - 2);
        map.needsUpdate = true;
      };
      img.src = url;
    });
  }

  // ---------------------------------------------------------------- the whole
  build() {
    const M = this.materials();
    this.b = new Builder(this.f);
    this.wb = new Builder(this.f);
    this.room();
    this.front();
    this.racks();
    this.isles();
    this.counter();
    this.walkMesh = new THREE.Mesh(this.wb.geometry('w'), new THREE.MeshBasicMaterial({ visible: false }));
    this.walkMesh.geometry.computeBoundsTree?.();
    const SOLID = new Set(['wall', 'ceil', 'floor', 'rack', 'rackEdge', 'spines', 'glass', 'counter', 'newTapes']);
    this.camMeshes = [];
    for (const [m, mat] of Object.entries(M)) {
      const g = this.b.geometry(m);
      if (!g) continue;
      const mesh = new THREE.Mesh(g, mat);
      mesh.matrixAutoUpdate = false;
      mesh.name = 'recordshop_' + m;
      this.scene.add(mesh);
      if (SOLID.has(m)) { g.computeBoundsTree?.(); this.camMeshes.push(mesh); }
    }
    this.scene.add(this.walkMesh);
    this.scene.add(new THREE.HemisphereLight(0xfbfbf4, 0xb0aa9e, 1.3));
    const [sx, sy] = this.cxy(-4, (this.D0 + this.D1) / 2), [tx, ty] = this.cxy(4, (this.D0 + this.D1) / 2);
    const day = new THREE.DirectionalLight(0xe8eef4, 0.35);
    day.position.set(sx, this.f.z + 3, -sy);
    day.target.position.set(tx, this.f.z, -ty);
    this.scene.add(day, day.target);
    this.camRay = new THREE.Raycaster();
    this.camRay.firstHitOnly = true;
  }

  // ---------------------------------------------------------------- the room
  room() {
    const { b, wb, HW, CW } = this;
    b.flat('floor', [[V_G, HW], [BACK, HW], [BACK, CW], [V_G, CW]], 0, 1.6);
    b.flat('ceil', [[V_G, HW], [BACK, HW], [BACK, CW], [V_G, CW]], CEIL, 2, false);
    wb.floor('w', V_G, BACK, HW, CW, 0);
    const wall = (p, q, want) => this.face('wall', [[p[0], p[1], 0], [q[0], q[1], 0], [q[0], q[1], CEIL], [p[0], p[1], CEIL]], want, null, 2, 2);
    wall([FRONT, HW], [BACK, HW], [0, 1, 0]);
    wall([FRONT, CW], [BACK, CW], [0, -1, 0]);
    wall([BACK, HW], [BACK, CW], [-1, 0, 0]);
    // the front: beside the opening, over it; the reveals from the glass to the wall
    const { O0, O1, O_TOP } = this;
    this.face('wall', [[FRONT, HW, 0], [FRONT, O0, 0], [FRONT, O0, CEIL], [FRONT, HW, CEIL]], [1, 0, 0]);
    this.face('wall', [[FRONT, O1, 0], [FRONT, CW, 0], [FRONT, CW, CEIL], [FRONT, O1, CEIL]], [1, 0, 0]);
    this.face('wall', [[FRONT, O0, O_TOP], [FRONT, O1, O_TOP], [FRONT, O1, CEIL], [FRONT, O0, CEIL]], [1, 0, 0]);
    this.face('wall', [[V_G, O0, 0], [FRONT, O0, 0], [FRONT, O0, O_TOP], [V_G, O0, O_TOP]], [0, 1, 0]);
    this.face('wall', [[V_G, O1, 0], [FRONT, O1, 0], [FRONT, O1, O_TOP], [V_G, O1, O_TOP]], [0, -1, 0]);
    this.face('wall', [[V_G, O0, O_TOP], [V_G, O1, O_TOP], [FRONT, O1, O_TOP], [FRONT, O0, O_TOP]], [0, 0, -1]);
    // the store room's door in the back wall, by the stair hall's wall (shut)
    const [s0, s1] = this.STORE;
    this.ubox('jamb', BACK - 0.04, BACK, s0, s1, 0, 2.05, 'sfk');
    this.ubox('steel', BACK - 0.1, BACK - 0.04, s1 - 0.15, s1 - 0.05, 0.98, 1.02, 'sfkt');
    // the lamps: bare tubes in two rows across the shop
    for (let u = 1.6; u < BACK - 0.5; u += 1.7) {
      for (const v of [HW + (CW - HW) * 0.28, HW + (CW - HW) * 0.72]) this.face('lamp', [[u - 0.06, v - 0.62, CEIL - 0.01], [u + 0.06, v - 0.62, CEIL - 0.01], [u + 0.06, v + 0.62, CEIL - 0.01], [u - 0.06, v + 0.62, CEIL - 0.01]], [0, 0, -1], UV1);
    }
    // the walker's walls: the room's outline (the glass door shut: out by walking up to it, update)
    const Wl = [[V_G, HW], [BACK, HW], [BACK, CW], [V_G, CW]];
    for (let i = 0; i < Wl.length; i++) {
      const [u0, v0] = Wl[i], [u1, v1] = Wl[(i + 1) % Wl.length], du = u1 - u0, dv = v1 - v0, l = Math.hypot(du, dv), nu = -dv / l * 0.1, nv = du / l * 0.1;
      this.block([[u0 - nu, v0 - nv], [u1 - nu, v1 - nv], [u1 + nu, v1 + nv], [u0 + nu, v0 + nv]]);
    }
  }

  // ---------------------------------------------------------------- the front from inside: the glass door, the panes
  front() {
    const { O0, O1, O_TOP, D0, D1 } = this;
    const g = (v0, v1, h0, h1) => this.face('glass', [[V_G, v0, h0], [V_G, v1, h0], [V_G, v1, h1], [V_G, v0, h1]], [1, 0, 0]);
    const DH = 2.1, sill = 0.35;
    g(D0, D1, 0, DH);
    g(D0, D1, DH + 0.05, O_TOP);
    g(O0, D0 - 0.05, sill, O_TOP);
    g(D1 + 0.05, O1, sill, O_TOP);
    this.ubox('jamb', V_G, V_G + 0.06, D0 - 0.05, D0, 0, O_TOP, 'efk');
    this.ubox('jamb', V_G, V_G + 0.06, D1, D1 + 0.05, 0, O_TOP, 'efk');
    this.ubox('jamb', V_G, V_G + 0.06, D0, D1, DH, DH + 0.05, 'eb');
    this.ubox('wall', V_G, FRONT, O0, D0 - 0.05, 0, sill, 'te');            // (the low wall under the panes)
    this.ubox('wall', V_G, FRONT, D1 + 0.05, O1, 0, sill, 'te');
    for (let v = D1 + 1.6; v < O1 - 0.3; v += 1.6) this.ubox('jamb', V_G, V_G + 0.05, v - 0.025, v + 0.025, sill, O_TOP, 'efk');
    this.ubox('steel', V_G + 0.06, V_G + 0.11, D1 - 0.16, D1 - 0.14, 0.85, 1.25, 'efk');
  }

  // ---------------------------------------------------------------- the racks round the walls
  // A run along a wall: o its start on the wall's face, d along, n into the room, len long. Bays of about 1 m, fourteen
  // rows of tapes standing spine out, a plinth, a board over the top with the kind of music
  run(o, d, n, len, sign = null) {
    const r = { o, d, n };
    const bays = Math.max(1, Math.round(len / 1.0)), bw = len / bays;
    this.rbox('rack', r, 0, len, 0, SD, 0, PLINTH, 'tf');
    this.rbox('rack', r, 0, len, 0, SD, RACK_H - 0.03, RACK_H, 'tbf');
    for (let k = 0; k <= bays; k++) {
      const s = k * bw, s0 = Math.max(0, s - 0.015), s1 = Math.min(len, s + 0.015);
      this.rbox('rackEdge', r, s0, s1, 0, SD, PLINTH, RACK_H, 'fse');
    }
    const rr = this.rr;
    for (let k = 0; k < bays; k++) {
      const s0 = k * bw + 0.015, s1 = (k + 1) * bw - 0.015;
      for (let row = 0; row < ROWS; row++) {
        const h0 = PLINTH + row * PITCH, h1 = h0 + PITCH - 0.012;
        this.rbox('rackEdge', r, s0, s1, 0, SD, h0 - 0.012, h0, 'tf');
        const tr = Math.floor(rr() * 8), off = rr() * 0.9, e = SD - 0.02, w = (s1 - s0) / 2.0;
        const P = (s, h) => [o[0] + s * d[0] + e * n[0], o[1] + s * d[1] + e * n[1], h];
        const v0 = 1 - (tr + 1) / 8, v1 = 1 - tr / 8;
        this.face('spines', [P(s0, h0), P(s1, h0), P(s1, h1), P(s0, h1)], [n[0], n[1], 0], [off, v0, off + w, v0, off + w, v1, off, v1]);
      }
    }
    if (sign) {
      const m = (len - 1.6) / 2, P = (s, h) => [o[0] + s * d[0] + (SD + 0.01) * n[0], o[1] + s * d[1] + (SD + 0.01) * n[1], h];
      this.label(sign, [P(m, RACK_H + 0.1), P(m + 1.6, RACK_H + 0.1), P(m + 1.6, RACK_H + 0.5), P(m, RACK_H + 0.5)], [n[0], n[1], 0]);
    }
    const Q = (s, e) => [o[0] + s * d[0] + e * n[0], o[1] + s * d[1] + e * n[1]];
    this.block([Q(0, -0.05), Q(len, -0.05), Q(len, SD + 0.03), Q(0, SD + 0.03)]);
    this.runs.push({ o, d, n, len });
  }
  racks() {
    this.rr = rnd(1997);
    this.runs = [];
    const { HW, CW, NEW } = this;
    this.run([3.1, CW], [1, 0], [0, -1], BACK - 0.05 - SD - 3.1, 'signP');            // the corner's wall (연세로4길), behind the counter's end
    this.run([1.7, HW], [1, 0], [0, 1], BACK - 0.05 - SD - 1.7, 'signC');             // the stair hall's wall
    this.run([BACK, NEW[1] + 0.05], [0, 1], [-1, 0], CW - SD - 0.05 - NEW[1] - 0.05, 'signK'); // the back wall, from 「가요 신보」 to the corner's wall
    // 「가요 신보」: a slanting board of the twenty tapes face out at eye height, the rack's dark sides, the board over it
    const [v0, v1] = NEW, u = BACK - 0.02;
    this.ubox('rack', u - 0.3, u, v0, v1, 0, 0.95, 'tsfk');
    this.ubox('rackEdge', u - 0.3, u, v0 - 0.04, v0, 0, RACK_H, 'tsfk');
    this.ubox('rackEdge', u - 0.3, u, v1, v1 + 0.04, 0, RACK_H, 'tsfk');
    this.label('newTapes', [[u - 0.22, v0, 0.98], [u - 0.22, v1, 0.98], [u - 0.06, v1, 1.95], [u - 0.06, v0, 1.95]], [-1, 0, 0.18]);
    this.face('rack', [[u, v0, 0.95], [u, v1, 0.95], [u, v1, RACK_H], [u, v0, RACK_H]], [-1, 0, 0]);
    this.label('signNew', [[u - 0.05, v0 + 0.6, RACK_H + 0.08], [u - 0.05, v1 - 0.6, RACK_H + 0.08], [u - 0.05, v1 - 0.6, RACK_H + 0.5], [u - 0.05, v0 + 0.6, RACK_H + 0.5]], [-1, 0, 0]);
    this.block([[u - 0.32, v0 - 0.04], [u + 0.1, v0 - 0.04], [u + 0.1, v1 + 0.04], [u - 0.32, v1 + 0.04]]);
  }

  // ---------------------------------------------------------------- the middle: two waist-high bins, tapes in rows on their sloping tops
  isles() {
    const r = rnd(7);
    for (const [u0, u1, v0, v1] of this.ISLES) {
      this.ubox('rack', u0, u1, v0, v1, 0, ISLE_H - 0.18, 'fkse');
      // two sloping tops, down to each long side, tapes in rows on them (the spines' picture)
      const um = (u0 + u1) / 2;
      for (const [ue, side] of [[u0, -1], [u1, 1]]) {
        const tr = Math.floor(r() * 8), off = r() * 0.5, w = (v1 - v0) / 2.0;
        this.face('spines', [[ue, v0, ISLE_H - 0.18], [ue, v1, ISLE_H - 0.18], [um, v1, ISLE_H], [um, v0, ISLE_H]], [side, 0, 1.6],
          [off, 1 - (tr + 1) / 8, off + w, 1 - (tr + 1) / 8, off + w, 1 - tr / 8, off, 1 - tr / 8]);
      }
      for (const v of [v0, v1]) this.face('rackEdge', [[u0, v, ISLE_H - 0.18], [u1, v, ISLE_H - 0.18], [um, v, ISLE_H], [um, v, ISLE_H]], [0, v === v0 ? -1 : 1, 0]);
      this.block([[u0 - 0.03, v0 - 0.03], [u1 + 0.03, v0 - 0.03], [u1 + 0.03, v1 + 0.03], [u0 - 0.03, v1 + 0.03]]);
    }
  }

  // ---------------------------------------------------------------- the counter by the corner's wall, the stereo behind it
  counter() {
    const [u0, u1, v0, v1] = this.COUNTER, H = 1.0, CW = this.CW;
    this.ubox('counter', u0, u1, v0, v1, 0.06, H - 0.03, 'kse');
    this.ubox('jamb', u0 + 0.02, u1 - 0.02, v0 + 0.02, v1 - 0.02, 0, 0.06, 'kse');
    this.ubox('top', u0 - 0.03, u1 + 0.03, v0 - 0.04, v1 + 0.02, H - 0.03, H, 'tbfkse');
    const t = H, cu = u0 + 0.5;
    this.ubox('register', cu - 0.2, cu + 0.2, v0 + 0.1, v0 + 0.48, t, t + 0.1, 'tfkse');
    this.face('keys', [[cu - 0.17, v0 + 0.12, t + 0.1], [cu + 0.17, v0 + 0.12, t + 0.1], [cu + 0.17, v0 + 0.2, t + 0.16], [cu - 0.17, v0 + 0.2, t + 0.16]], [0, -0.6, 1]);
    // the stereo on a shelf on the corner's wall behind the counter: amplifier, a double cassette deck, a CD player;
    // two speakers on brackets high up
    const sv = CW - 0.4;
    this.ubox('top', 1.0, 2.6, sv, CW, 1.1, 1.13, 'tbk');
    let h = 1.13;
    for (const [hh, m] of [[0.12, 'black'], [0.13, 'silver'], [0.1, 'black']]) {
      this.ubox(m, 1.25, 1.95, sv + 0.02, CW - 0.02, h, h + hh - 0.005, 'tkse');
      h += hh;
    }
    for (const u of [0.55, 2.75]) {
      this.ubox('black', u - 0.16, u + 0.16, CW - 0.28, CW, 2.1, 2.55, 'tbkse');
      this.face('cone', [[u - 0.11, CW - 0.285, 2.18], [u + 0.11, CW - 0.285, 2.18], [u + 0.11, CW - 0.285, 2.4], [u - 0.11, CW - 0.285, 2.4]], [0, -1, 0]);
    }
    this.block([[u0 - 0.04, v0 - 0.06], [u1 + 0.04, v0 - 0.06], [u1 + 0.04, v1 + 0.03], [u0 - 0.04, v1 + 0.03]]);
    this.block([[1.0, sv - 0.02], [2.6, sv - 0.02], [2.6, CW], [1.0, CW]]);
    this.block([[0.95, v1], [u1 + 0.04, v1], [u1 + 0.04, CW], [0.95, CW]]);      // (behind the counter: the shopkeeper's)
    this.stool(...this.SEAT);
  }
  // the shopkeeper's tall stool (seatDown: its top at STOOL_H): a round cushion on a steel frame of four legs and a
  // ring of bars for the feet
  stool(u, v) {
    const R = 0.18, N = 12, h1 = STOOL_H, h0 = h1 - 0.06, L = 0.15, t = 0.012;
    const P = (i, r, h) => [u + Math.cos(2 * Math.PI * i / N) * r, v + Math.sin(2 * Math.PI * i / N) * r, h];
    for (let i = 0; i < N; i++) {
      const am = 2 * Math.PI * (i + 0.5) / N, out = [Math.cos(am), Math.sin(am), 0];
      this.face('vinyl', [P(i, R, h0), P(i + 1, R, h0), P(i + 1, R, h1), P(i, R, h1)], out);
      this.face('vinyl', [[u, v, h1 + 0.01], P(i, R - 0.03, h1 + 0.01), P(i + 1, R - 0.03, h1 + 0.01), [u, v, h1 + 0.01]], [0, 0, 1]);
      this.face('vinyl', [P(i, R, h1), P(i + 1, R, h1), P(i + 1, R - 0.03, h1 + 0.01), P(i, R - 0.03, h1 + 0.01)], [out[0], out[1], 1]);
      this.face('black', [[u, v, h0], P(i, R, h0), P(i + 1, R, h0), [u, v, h0]], [0, 0, -1]);
    }
    for (const [su, sv] of [[-L, -L], [L, -L], [L, L], [-L, L]]) this.ubox('steel', u + su - t, u + su + t, v + sv - t, v + sv + t, 0, h0, 'fkse');
    const fh = 0.26;
    for (const s of [-L, L]) {
      this.ubox('steel', u - L, u + L, v + s - t * 0.8, v + s + t * 0.8, fh - t, fh + t, 'tbfk');
      this.ubox('steel', u + s - t * 0.8, u + s + t * 0.8, v - L, v + L, fh - t, fh + t, 'tbse');
    }
  }

  // ---------------------------------------------------------------- the street through the glass (bookshop.js backdrop)
  backdrop(mainScene) {
    if (!this.o.renderer) return;
    this.main = mainScene;
    const size = this.o.mobile ? 256 : 512;
    this.backRT = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false });
    this.backCam = new THREE.CubeCamera(0.3, 2000, this.backRT);
    const [x, y] = this.cxy(-1.4, (this.D0 + this.D1) / 2);
    this.backCam.position.set(x, this.door.z + 1.6, -y);
    this.renderBack();
    const mat = new THREE.ShaderMaterial({
      uniforms: { uCube: { value: this.backRT.texture } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform samplerCube uCube; varying vec3 vW; void main(){ vec3 c = textureCube(uCube, normalize(vW - cameraPosition)).rgb;'
        + ' c = any(isnan(c)) ? vec3(0.0) : clamp(c, 0.0, 40.0) * vec3(0.66, 0.74, 0.78) + vec3(0.025, 0.028, 0.03); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}',
    });
    const mesh = this.scene.getObjectByName('recordshop_glass');
    if (mesh) { this.M.glassView = mat; mesh.material = mat; }
  }
  renderBack() {
    const { renderer, player } = this.o;
    if (!this.backCam || !this.main) return;
    const tm = renderer.toneMapping, me = player?.actor.holder, shown = me?.visible;
    renderer.toneMapping = THREE.NoToneMapping;
    if (me) me.visible = false;
    this.backCam.update(renderer, this.main);
    if (me) me.visible = shown;
    renderer.toneMapping = tm;
    this.backN = this.mainCount();
  }
  mainCount() { let n = 0; for (const c of this.main.children) n += 1 + c.children.length; return n; }

  // ---------------------------------------------------------------- people: the shopkeeper behind the counter, a few at the racks
  async populate() {
    const { cast } = this.o;
    if (!cast) return;
    const r = rnd(1997), mob = this.o.mobile, { HW, CW, NEW } = this;
    const stands = [[BACK - 1.0, (NEW[0] + NEW[1]) / 2 + 0.6, 1, 0], [5.0, CW - 0.75, 0, 1], [4.4, (HW + CW) / 2 - 1.05, 0, 1], [6.6, HW + 0.75, 0, -1]].slice(0, mob ? 2 : 4);
    const list = [{ sit: true, u: this.SEAT[0], v: this.SEAT[1], du: 0, dv: -1 }, ...stands.map(([u, v, du, dv]) => ({ u, v, du, dv }))];
    for (let k = 0; k < list.length; k++) {
      const q = list[k], id = STUDENTS[(k * 5 + 3) % STUDENTS.length];
      const a = cast.make(id, null, crowdLook(id, 1997 + k));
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
  seatDown(a) {
    a.holder.updateMatrixWorld(true);
    const legs = ['UpperLegL', 'UpperLegR'].map((q) => a.root.getObjectByName(q)).filter(Boolean);
    let hy = 0.29 * a.tall;
    if (legs.length) hy = legs.reduce((s, q) => s + q.getWorldPosition(new THREE.Vector3()).y, 0) / legs.length - a.holder.position.y;
    a.holder.position.y = this.f.z + STOOL_H + 0.085 - hy;       // (the tall stool behind the counter: stool())
  }

  // ---------------------------------------------------------------- each frame
  update(dt, player) {
    this.t += dt;
    const [u, v] = this.uv(player.pos.x, -player.pos.z);
    player.camTop = 2.25;
    player.camDistMax = 2.4;
    if (u > 1.9) this.outArmed = true;
    if (this.outArmed && u < 0.62 && v > this.D0 - 0.2 && v < this.D1 + 0.15) { this.outArmed = false; this.onLeave?.(); return; }
    for (const p of this.people) p.a.mixer.update(dt);
    if (this.main && (this._chk = (this._chk ?? 0) + dt) > 1) {
      this._chk = 0;
      if (this.mainCount() !== this.backN) this.renderBack();
    }
  }
  placeAt() { return '태림레코드'; }
  // within reach of the racks, the bins or 「가요 신보」
  rackNear(player) {
    const [u, v] = this.uv(player.pos.x, -player.pos.z), { NEW, ISLES } = this;
    if (u > BACK - 1.4 && v > NEW[0] - 0.3 && v < NEW[1] + 0.3) return true;
    for (const [u0, u1, v0, v1] of ISLES) if (Math.max(0, u0 - u, u - u1) ** 2 + Math.max(0, v0 - v, v - v1) ** 2 < 0.9 ** 2) return true;
    for (const r of this.runs) {
      const du = u - r.o[0], dv = v - r.o[1], s = du * r.d[0] + dv * r.d[1], e = du * r.n[0] + dv * r.n[1];
      if (s > -0.2 && s < r.len + 0.2 && e > 0 && e < SD + 0.9) return true;
    }
    return false;
  }
  prompt(player, mobile) {
    return this.rackNear(player) ? `${mobile ? '눌러서 ' : ''}테이프 고르기 · 가요 · 팝 테이프` : null;
  }
  action(player) {
    if (!this.rackNear(player)) return false;
    this.o.openShop?.();
    return true;
  }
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
  arrive(at) {
    for (let r = 0; r <= 3; r += 0.15) {
      const n = r ? Math.ceil(r * 14) : 1;
      for (let k = 0; k < n; k++) {
        const x = at.x + r * Math.cos(k / n * Math.PI * 2), y = at.y + r * Math.sin(k / n * Math.PI * 2), [u, v] = this.uv(x, y);
        const inside = u > FRONT + 0.4 && u < BACK - 0.3 && v > this.HW + 0.3 && v < this.CW - 0.3;
        if (inside && this.col.clear(x, y, 0.32)) return { ...at, x, y, z: this.f.z + 0.4 };
      }
    }
    return { ...this.start(), z: this.f.z };
  }
  // in: inside the glass door, facing into the shop
  start() {
    const [x, y] = this.cxy(1.05, (this.D0 + this.D1) / 2);
    return { x, y, z: this.f.z, yaw: this.yawFor(1, 0.35) };
  }
  // out: on the walk before the door, the shop behind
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
    });
    for (const m of Object.values(this.M)) { for (const k of ['map', 'emissiveMap']) m[k]?.dispose(); m.dispose(); }
    this.backRT?.dispose();
    for (const q of this.people) q.a.holder.parent?.remove(q.a.holder);
  }
}
