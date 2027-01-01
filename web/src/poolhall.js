// 독수리당구장 안 (2026-12-12): 연세로11길 남쪽 모퉁이 집(tools/yro97.py 의 연세로 서쪽 줄 y -562.4 ~ -574.5, 네 층, 연세로 쪽
// 2층 판 「독수리당구장」)의 2층. 연세로 쪽 앞면 남쪽 끝의 문으로 들어가 좁은 일자 계단을 올라 홀로 간다. 다른 실내처럼
// indoors.js enter 가 「독수리당구장 안으로 들어가시겠습니까?」 뒤에 불러오고(동적 import), 모든 면을 여기서 그린다.
// 대 앞에 서서 「당구 치기」를 누르면 그 대에서 당구 한 경기(src/billiards/match.js: casual-games 의 당구를 옮긴 것)를 친다.
// 미니 게임 목록의 「당구」로 오면 경기 메뉴에서 종목(3쿠션 · 4구 · 포켓볼)을 고르고, 고른 종목의 빈 대로 옮겨 간다(playKind).
//
// 근거와 짐작 (고증 4.10.10.1):
// - 자리 · 이름: 문집 그림 지도(1990 · 1993 · 2019 · 2022)의 「독수리당구장」(연세로11길 모퉁이 집 2층). 집의 크기 · 층 높이
//   · 연세로 쪽 띠창(창턱 0.9 m, 높이 1.4 m)은 게임의 앞면(blender/yrofront.py, yro97 FRONTS (-1, -568.0))과 같다
// - 짐작(「남은 한계」): 계단의 자리(앞면 남쪽 끝) · 모양(일자 19단), 홀 안의 배치(대 다섯: 중대 셋 · 대대 · 포켓),
//   천의 색, 카운터 · 소파 · 큐대 · 점수 주판 · 커피 자판기 · 바닥 · 벽. 이 홀 안을 찍은 1997년 무렵의 자료는 찾지 못했다
//
// 좌표 (indoorkit.js Builder): u 는 앞면 바깥에서 안쪽(서쪽)으로, v 는 북쪽 바깥면(연세로11길 쪽)에서 남쪽으로, h 는 문
// 앞 보도 위(doors.js poolhallDoor.z).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Colliders } from './player.js';
import { crowdLook, play, STUDENTS } from './characters.js';
import { Builder, board, canvas, rnd, tex, tiles } from './indoorkit.js';
import { VARIANTS } from './billiards/variants.js';
import { BilliardTable, TableKit, TABLE_HEIGHT } from './billiards/view.js';
import { Match, Sfx, VARIANT_NAMES, lastVariant } from './billiards/match.js';
import { createRng } from './billiards/util.js';

const FW = 0.25;                     // 앞벽 안쪽 면
const H2 = 3.15;                     // 2층 바닥 (yro97 front_levels: 보도 위 3.15 m, 3층 5.9 m)
const CEIL = H2 + 2.5;               // 홀 천장 (3층 바닥판 0.25 m 아래)
const NW = 0.2;                      // 북쪽 벽(연세로11길 쪽) 안쪽 면
const CW = 1.2;                      // 계단실 폭
const RISE = H2 / 19, TREAD = 0.27;  // 일자 계단 19단
const A1 = 1.35;                     // 보도 높이의 첫 참 끝 (첫 단)
const FL = A1 + 18 * TREAD;          // 마지막 단 = 2층 참의 시작
const LT = FL + 1.4;                 // 2층 참의 끝 (그 뒤는 닫힌 문: 화장실)
const DOOR = [FL + 0.15, FL + 1.15]; // 홀로 드는 문 (칸막이벽)
const WIN = [0.9, 2.3];              // 띠창: 2층 바닥 위 창턱 · 창 머리 (yro97 FRONTS: band 1.4 m, sill 0.9 m)
const DADO = 1.0;                    // 홀 벽 아래 나무판의 높이
const UV1 = [0, 0, 1, 0, 1, 1, 0, 1];
// 대: 종류, 가운데 (u, v), 다른 사람이 치는 중인지. 두 줄로 놓고 문 앞 가운데 남쪽에 카운터
const TABLES = [
  { k: 'fourball', u: 2.9, v: 2.65, busy: true, name: '중대' },
  { k: 'fourball', u: 7.45, v: 2.65, name: '중대' },
  { k: 'threecushion', u: 12.0, v: 2.65, name: '대대' },
  { k: 'fourball', u: 2.9, v: 7.3, busy: true, name: '중대' },
  { k: 'eightball', u: 12.0, v: 7.3, name: '포켓' },
];
const KIND_ORDER = ['threecushion', 'fourball', 'eightball'];      // 메뉴 카드의 「종목」에 늘어서는 순서

export class Poolhall {
  // door: doors.js poolhallDoor ({ frame: { x, y, c, s }, L, W, mx, my, front: { t, n }, z }); opts: { renderer, camera, player, mobile, cast, audio }
  constructor(door, opts) {
    this.o = opts;
    this.door = door;
    Object.assign(this, { kind: 'poolhall', title: '독수리당구장', hush: 0.28, zone: 6, camLift: 0 });
    const { frame, L, W } = door;
    this.f = { x: frame.x, y: frame.y, z: door.z, c: frame.c, s: frame.s };
    this.BW = L - 0.25;              // 뒷벽 안쪽 면
    this.SW = W - 0.2;               // 남쪽 벽(쟈뎅의 집과 맞댄 벽) 안쪽 면
    this.P1 = this.SW - CW;          // 칸막이벽의 계단 쪽 면
    this.P0 = this.P1 - 0.12;        // 칸막이벽의 홀 쪽 면
    this.scene = new THREE.Scene();
    this.scene.name = 'poolhall';
    this.col = new Colliders();
    this.t = 0;
    this.people = [];
    this.tables = [];
    this.build();
  }

  cxy(u, v) { const f = this.f; return [f.x + u * f.c - v * f.s, f.y + u * f.s + v * f.c]; }
  uv(x, y) { const f = this.f, dx = x - f.x, dy = y - f.y; return [dx * f.c + dy * f.s, -dx * f.s + dy * f.c]; }
  yawFor(du, dv) { const dx = du * this.f.c - dv * this.f.s, dy = du * this.f.s + dv * this.f.c; return Math.atan2(dx, -dy) - Math.PI; }
  dir(du, dv, dh) { const f = this.f; return [du * f.c - dv * f.s, dh, -(du * f.s + dv * f.c)]; }
  w3(u, v, h) { const [x, y] = this.cxy(u, v); return new THREE.Vector3(x, this.f.z + h, -y); }
  // a quad of four (u, v, h) corners facing the hall's way `want` (bookshop.js face)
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
  // an axis box of (u, v, h); faces of 'tbfkse' (top, bottom, +v, -v, -u, +u)
  ubox(m, u0, u1, v0, v1, h0, h1, faces = 'tbfkse', s = 1) {
    const P = (u, v, h) => [u, v, h];
    if (faces.includes('t')) this.face(m, [P(u0, v0, h1), P(u1, v0, h1), P(u1, v1, h1), P(u0, v1, h1)], [0, 0, 1], null, s, s);
    if (faces.includes('b')) this.face(m, [P(u0, v0, h0), P(u1, v0, h0), P(u1, v1, h0), P(u0, v1, h0)], [0, 0, -1], null, s, s);
    if (faces.includes('f')) this.face(m, [P(u0, v1, h0), P(u1, v1, h0), P(u1, v1, h1), P(u0, v1, h1)], [0, 1, 0], null, s, s);
    if (faces.includes('k')) this.face(m, [P(u0, v0, h0), P(u1, v0, h0), P(u1, v0, h1), P(u0, v0, h1)], [0, -1, 0], null, s, s);
    if (faces.includes('s')) this.face(m, [P(u0, v0, h0), P(u0, v1, h0), P(u0, v1, h1), P(u0, v0, h1)], [-1, 0, 0], null, s, s);
    if (faces.includes('e')) this.face(m, [P(u1, v0, h0), P(u1, v1, h0), P(u1, v1, h1), P(u1, v0, h1)], [1, 0, 0], null, s, s);
  }
  // a wall to the walker: a strip 0.2 m thick along (u0, v0) - (u1, v1)
  block(pts) { this.col.addPolygon(pts.map(([u, v]) => this.cxy(u, v)), true); }
  line(u0, v0, u1, v1, t = 0.1) {
    const du = u1 - u0, dv = v1 - v0, l = Math.hypot(du, dv), nu = (-dv / l) * t, nv = (du / l) * t;
    this.block([[u0 - nu, v0 - nv], [u1 - nu, v1 - nv], [u1 + nu, v1 + nv], [u0 + nu, v0 + nv]]);
  }
  rect(u0, u1, v0, v1) { this.block([[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); }

  // ---------------------------------------------------------------- pictures
  materials() {
    const M = {}, std = (o) => new THREE.MeshStandardMaterial(o), mob = this.o.mobile, sz = mob ? 256 : 512;
    // 홀: 짙은 녹회색 비닐 바닥(30 cm 타일), 아래 나무판 · 위 벽지, 흰 텍스 천장
    M.floor = std({ map: tex(tiles(4, sz, [92, 104, 96], '#4a524c', 2, 4101, 300), 1, 1), roughness: 0.5 });
    M.panel = std({ roughness: 0.6, map: tex(canvas(256, 256, (x, w, h) => {
      const r = rnd(77);
      x.fillStyle = '#7a4a2a'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) { x.strokeStyle = `rgba(40,20,8,${0.05 + r() * 0.1})`; x.lineWidth = 1 + r() * 2; const xx = r() * w; x.beginPath(); x.moveTo(xx, 0); x.lineTo(xx + (r() - 0.5) * 6, h); x.stroke(); }
      x.fillStyle = 'rgba(20,10,4,0.55)';
      for (let k = 0; k < 4; k++) x.fillRect(k * w / 4, 0, 2, h);          // (홈: 판 사이 25 cm)
    })) });
    M.paper = std({ roughness: 0.9, map: tex(canvas(128, 128, (x, w) => {
      const r = rnd(12);
      x.fillStyle = '#e6dcc4'; x.fillRect(0, 0, w, w);
      for (let i = 0; i < 400; i++) { const v = 200 + r() * 40; x.fillStyle = `rgba(${v},${v - 10},${v - 30},0.4)`; x.fillRect(r() * w, r() * w, 1.5, 1.5); }
      x.strokeStyle = 'rgba(170,150,110,0.25)';
      for (let k = 0; k < 4; k++) { x.beginPath(); x.moveTo(k * w / 4 + 16, 0); x.lineTo(k * w / 4 + 16, w); x.stroke(); }
    })) });
    M.ceil = std({ roughness: 0.95, emissive: 0x5c5a52, map: tex(canvas(128, 128, (x, w) => {
      const r = rnd(33);
      x.fillStyle = '#efeee6'; x.fillRect(0, 0, w, w);
      x.fillStyle = 'rgba(90,90,80,0.35)';
      for (let i = 0; i < 260; i++) x.fillRect(r() * w, r() * w, 1.2, 1.2);
      x.fillStyle = '#b8b6ac'; x.fillRect(0, 0, w, 2); x.fillRect(0, 0, 2, w);      // (판 사이 줄: 30 cm)
    })) });
    M.trim = std({ color: 0x3a2418, roughness: 0.55 });                     // 걸레받이 · 나무판 위 띠
    // 계단실: 아래 짙은 녹색 칠 · 위 흰 칠, 인조석 갈기 디딤판
    M.stairLow = std({ color: 0x3d5a48, roughness: 0.55 });
    M.stairHigh = std({ color: 0xe8e6de, roughness: 0.9 });
    M.terrazzo = std({ map: tex(tiles(1, sz, [150, 148, 140], '#8a8a84', 0, 4102, 1400), 1, 1), roughness: 0.6 });
    M.nosing = std({ color: 0x6e5a2e, roughness: 0.4, metalness: 0.6 });
    M.steel = std({ color: 0x9aa0a4, roughness: 0.35, metalness: 0.7 });
    M.door = std({ color: 0x6a4630, roughness: 0.55 });
    M.frame = std({ color: 0x2a2a2c, roughness: 0.5, metalness: 0.4 });
    M.glass = new THREE.MeshBasicMaterial({ color: 0x3a4450 });             // (backdrop(): 바깥이 비침)
    M.formica = std({ color: 0xcfc3a4, roughness: 0.45 });
    M.counterFront = std({ color: 0x5a3a24, roughness: 0.55 });
    M.vinyl = std({ color: 0x6e1c20, roughness: 0.45 });                    // 소파 · 긴 의자의 붉은 인조 가죽
    M.dark = std({ color: 0x1c1c1e, roughness: 0.6 });
    M.screen = std({ color: 0x0c1014, roughness: 0.2, emissive: 0x1a2a30 });
    M.white = std({ color: 0xf0eee6, roughness: 0.6 });
    M.chalk = std({ color: 0x2e62b8, roughness: 0.8 });
    M.beadRed = std({ color: 0xb02a24, roughness: 0.4 });
    M.beadWhite = std({ color: 0xeeeae0, roughness: 0.4 });
    M.wire = std({ color: 0x404040, roughness: 0.5, metalness: 0.6 });
    M.hood = std({ color: 0x1d4a34, roughness: 0.45, metalness: 0.35 });   // 대 위 등갓: 녹색 칠한 쇠
    M.hoodIn = std({ color: 0xf2f2ee, roughness: 0.8, emissive: 0x605e58 });
    M.tube = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xfffbf0, emissiveIntensity: 2.2 });
    M.cueWood = std({ color: 0xc89a62, roughness: 0.45 });
    M.cueButt = std({ color: 0x2a1a12, roughness: 0.5 });
    M.ashtray = std({ color: 0xa8acae, roughness: 0.3, metalness: 0.7 });
    // 커피 자판기의 앞면: 컵 그림과 단추 (글 없음)
    M.vend = std({ roughness: 0.5, map: tex(canvas(128, 320, (x, w, h) => {
      x.fillStyle = '#c4362e'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#efe8d8'; x.fillRect(10, 18, w - 20, 120);
      for (let i = 0; i < 3; i++) {
        const cx = 30 + i * 34;
        x.fillStyle = ['#7a4a2a', '#d8b48a', '#3a2a1a'][i];
        x.beginPath(); x.moveTo(cx - 11, 50); x.lineTo(cx + 11, 50); x.lineTo(cx + 8, 82); x.lineTo(cx - 8, 82); x.closePath(); x.fill();
        x.fillStyle = '#ffd23a'; x.fillRect(cx - 9, 100, 18, 12);
      }
      x.fillStyle = '#1c1c1e'; x.fillRect(w / 2 - 20, 200, 40, 50);
      x.fillStyle = '#333'; x.fillRect(w - 30, 160, 12, 26);
    })) });
    // 벽시계
    M.clock = std({ roughness: 0.4, map: tex(canvas(128, 128, (x, w) => {
      x.fillStyle = '#1c1c1e'; x.beginPath(); x.arc(64, 64, 63, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#f6f2e6'; x.beginPath(); x.arc(64, 64, 56, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#222';
      for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; x.fillRect(64 + Math.sin(a) * 47 - 2, 64 - Math.cos(a) * 47 - 2, 4, 4); }
      x.strokeStyle = '#111'; x.lineWidth = 4;
      x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + 24, 64 - 12); x.stroke();
      x.lineWidth = 3; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 - 8, 64 - 40); x.stroke();
    })) });
    // 계단 아래의 판: 이름과 층, 위로 가는 화살표 (이름은 문집 지도의 것)
    M.sign = std({ roughness: 0.5, map: tex(board(512, 256, '#1f5a3a', [
      { t: '독수리당구장', size: 74, color: '#fff8e8', y: 100 }, { t: '2F ↑', size: 64, color: '#ffd23a', y: 196 }]), 1, 1) });
    this.M = M;
    return M;
  }

  // ---------------------------------------------------------------- the whole
  build() {
    const M = this.materials();
    this.b = new Builder(this.f);
    this.wb = new Builder(this.f);
    this.stairs();
    this.hall();
    this.windows();
    this.furniture();
    this.walkMesh = new THREE.Mesh(this.wb.geometry('w'), new THREE.MeshBasicMaterial({ visible: false }));
    this.walkMesh.geometry.computeBoundsTree?.();
    const SOLID = new Set(['floor', 'panel', 'paper', 'ceil', 'trim', 'stairLow', 'stairHigh', 'terrazzo', 'door', 'glass', 'formica', 'counterFront', 'vend']);
    this.camMeshes = [];
    for (const [m, mat] of Object.entries(M)) {
      const g = this.b.geometry(m);
      if (!g) continue;
      const mesh = new THREE.Mesh(g, mat);
      mesh.matrixAutoUpdate = false;
      mesh.name = 'poolhall_' + m;
      this.scene.add(mesh);
      if (SOLID.has(m)) { g.computeBoundsTree?.(); this.camMeshes.push(mesh); }
    }
    this.scene.add(this.walkMesh);
    this.lights();
    this.makeTables();
    this.camRay = new THREE.Raycaster();
    this.camRay.firstHitOnly = true;
  }

  // the light: a dim warm room (no shadow maps), a lamp over each table; the balls and rails catch a small room's
  // reflections (RoomEnvironment, theirs only)
  lights() {
    this.scene.add(new THREE.HemisphereLight(0xfff2de, 0x403a30, 0.95));
    const day = new THREE.DirectionalLight(0xe6eef6, 0.35);
    day.position.copy(this.w3(-4, 2, H2 + 3));
    day.target.position.copy(this.w3(6, 5, H2));
    this.scene.add(day, day.target);
    const { renderer } = this.o;
    if (renderer) {
      const pm = new THREE.PMREMGenerator(renderer);
      const room = new RoomEnvironment();
      this.envRT = pm.fromScene(room, 0.04);
      room.traverse((o) => { o.geometry?.dispose(); if (o.material) o.material.dispose(); });
      pm.dispose();
    }
  }

  // ---------------------------------------------------------------- the stairs: the street door, a flight of 19 up the party wall, the landing
  stairs() {
    const { b, wb, SW, P1 } = this;
    const mid = (P1 + SW) / 2;
    // floors: the first landing at the street, the treads, the landing on the second floor
    b.floor('terrazzo', FW, A1, P1, SW, 0, 0.6);
    wb.floor('w', FW - 0.1, A1, P1, SW, 0);
    for (let i = 0; i < 19; i++) {
      const u = A1 + i * TREAD, h = i * RISE;
      this.face('terrazzo', [[u, P1, h], [u, SW, h], [u, SW, h + RISE], [u, P1, h + RISE]], [-1, 0, 0]);           // the riser
      const u1 = i < 18 ? u + TREAD : LT;
      this.face('terrazzo', [[u, P1, h + RISE], [u1, P1, h + RISE], [u1, SW, h + RISE], [u, SW, h + RISE]], [0, 0, 1]);
      if (i < 18) this.ubox('nosing', u, u + 0.04, P1 + 0.08, SW - 0.08, h + RISE, h + RISE + 0.004, 't');       // (a brass strip on each)
    }
    wb.quad('w', [A1, P1, RISE / 2], [FL, P1, H2 - RISE / 2], [FL, SW, H2 - RISE / 2], [A1, SW, RISE / 2]);      // (through the treads' middles; facing up)
    wb.floor('w', FL, LT, P1, SW, H2);
    // walls: green paint up to 1.2 m over the treads, white over it to the ceiling
    const two = (v, side) => {
      const want = [0, side, 0];
      const seg = (ua, ub, ha, hb) => {
        this.face('stairLow', [[ua, v, ha - 0.35], [ub, v, hb - 0.35], [ub, v, hb + 1.2], [ua, v, ha + 1.2]], want, null, 1, 1);
        this.face('stairHigh', [[ua, v, ha + 1.2], [ub, v, hb + 1.2], [ub, v, CEIL], [ua, v, CEIL]], want, null, 2, 2);
      };
      seg(FW, A1, 0, 0);
      seg(A1, FL, 0, H2);
      seg(FL, LT, H2, H2);
    };
    two(SW, -1);
    // the partition: the hall's door on the landing
    const wallP = (ua, ub, ha, hb, h1 = CEIL) => this.face('stairHigh', [[ua, P1, ha], [ub, P1, hb], [ub, P1, h1], [ua, P1, h1]], [0, 1, 0], null, 2, 2);
    const lowP = (ua, ub, ha, hb) => this.face('stairLow', [[ua, P1, ha - 0.35], [ub, P1, hb - 0.35], [ub, P1, hb + 1.2], [ua, P1, ha + 1.2]], [0, 1, 0]);
    lowP(FW, A1, 0, 0); wallP(FW, A1, 1.2, 1.2);
    lowP(A1, FL, 0, H2); wallP(A1, FL, 1.2, H2 + 1.2);
    lowP(FL, DOOR[0], H2, H2); wallP(FL, DOOR[0], H2 + 1.2, H2 + 1.2);
    lowP(DOOR[1], LT, H2, H2); wallP(DOOR[1], LT, H2 + 1.2, H2 + 1.2);
    wallP(DOOR[0], DOOR[1], H2 + 2.1, H2 + 2.1);
    // the doorway's reveals through the partition, its frame
    for (const u of DOOR) this.face('frame', [[u, this.P0, H2], [u, P1, H2], [u, P1, H2 + 2.1], [u, this.P0, H2 + 2.1]], [u === DOOR[0] ? 1 : -1, 0, 0]);
    this.face('frame', [[DOOR[0], this.P0, H2 + 2.1], [DOOR[1], this.P0, H2 + 2.1], [DOOR[1], P1, H2 + 2.1], [DOOR[0], P1, H2 + 2.1]], [0, 0, -1]);
    // its door leaf stands open against the partition on the stair side (a dark frame, a glass pane)
    this.ubox('frame', DOOR[1] + 0.02, DOOR[1] + 0.97, P1 + 0.02, P1 + 0.06, H2, H2 + 2.05, 'fse');
    this.ubox('glass', DOOR[1] + 0.12, DOOR[1] + 0.87, P1 + 0.061, P1 + 0.062, H2 + 0.9, H2 + 1.95, 'f');
    // the end: the closed door (the toilet), the front: the street door (from inside: its leaf shut, out by walking to it)
    this.face('stairHigh', [[LT, P1, H2], [LT, SW, H2], [LT, SW, CEIL], [LT, P1, CEIL]], [-1, 0, 0], null, 2, 2);
    this.ubox('door', LT - 0.04, LT, mid - 0.4, mid + 0.4, H2, H2 + 2.0, 's');
    this.ubox('steel', LT - 0.08, LT - 0.04, mid + 0.25, mid + 0.32, H2 + 0.95, H2 + 1.0, 'tskf');
    this.ubox('frame', FW, FW + 0.03, P1, SW, 0, 2.15, 'e');
    this.ubox('glass', FW + 0.03, FW + 0.031, P1 + 0.12, SW - 0.12, 0.9, 2.0, 'e');
    this.ubox('steel', FW + 0.03, FW + 0.06, P1 + 0.2, P1 + 0.24, 0.85, 1.25, 'esfk');
    // the ceiling over the well
    this.face('stairHigh', [[FW, P1, CEIL], [LT, P1, CEIL], [LT, SW, CEIL], [FW, SW, CEIL]], [0, 0, -1], null, 2, 2);
    // a fluorescent tube over the landing and one over the flight's top
    for (const u of [0.8, FL + 0.6]) this.ubox('tube', u - 0.6, u + 0.6, mid - 0.03, mid + 0.03, CEIL - 0.06, CEIL - 0.02, 'b');
    // the handrail along the partition: a steel pipe on brackets, along the flight
    const hr = (u) => (u < A1 ? 0.9 : u > FL ? H2 + 0.9 : 0.9 + ((u - A1) / (FL - A1)) * H2);
    for (let k = 0; k < 6; k++) {
      const u = A1 + 0.2 + k * (FL - A1 - 0.4) / 5;
      this.ubox('steel', u - 0.015, u + 0.015, P1, P1 + 0.06, hr(u) - 0.08, hr(u), 'fse');
    }
    this.face('steel', [[A1, P1 + 0.06, hr(A1)], [FL, P1 + 0.06, hr(FL)], [FL, P1 + 0.06, hr(FL) + 0.04], [A1, P1 + 0.06, hr(A1) + 0.04]], [0, 1, 0]);
    this.face('steel', [[A1, P1 + 0.06, hr(A1) + 0.04], [FL, P1 + 0.06, hr(FL) + 0.04], [FL, P1 + 0.02, hr(FL) + 0.04], [A1, P1 + 0.02, hr(A1) + 0.04]], [0, 0, 1]);
    // the name board at the foot, on the party wall facing the way up
    this.face('sign', [[A1 + 0.9, SW - 0.01, 1.45], [A1 + 1.9, SW - 0.01, 1.45], [A1 + 1.9, SW - 0.01, 1.95], [A1 + 0.9, SW - 0.01, 1.95]], [0, -1, 0], UV1);
    // to the walker: the stair hall's walls, shut at the street door and at the toilet's; the hall's door on the landing
    this.line(FW, SW, LT, SW);
    this.line(LT, P1, LT, SW);
    this.line(FW, P1, FW, SW);
    this.line(FW, P1 - 0.06, DOOR[0], P1 - 0.06, 0.12);
    this.line(DOOR[1], P1 - 0.06, this.BW, P1 - 0.06, 0.12);
  }

  // ---------------------------------------------------------------- the hall: floor, ceiling, walls (wood below, paper over), the lamps' room light
  hall() {
    const { b, wb, BW, P0 } = this;
    b.flat('floor', [[FW, NW], [BW, NW], [BW, P0], [FW, P0]], H2, 1.2);
    b.flat('ceil', [[FW, NW], [BW, NW], [BW, P0], [FW, P0]], CEIL, 1.2, false);
    wb.floor('w', FW, BW, NW, P0, H2);
    wb.floor('w', DOOR[0], DOOR[1], P0, this.P1 + 0.05, H2);
    // walls: the north and front walls are cut by the windows (windows()); the back and the partition here
    const dado = (pts, want, top = CEIL) => {
      const [a, e] = pts;
      this.face('panel', [[a[0], a[1], H2], [e[0], e[1], H2], [e[0], e[1], H2 + DADO], [a[0], a[1], H2 + DADO]], want, null, 1, 1);
      this.face('trim', [[a[0], a[1], H2 + DADO], [e[0], e[1], H2 + DADO], [e[0], e[1], H2 + DADO + 0.05], [a[0], a[1], H2 + DADO + 0.05]], want);
      this.face('paper', [[a[0], a[1], H2 + DADO + 0.05], [e[0], e[1], H2 + DADO + 0.05], [e[0], e[1], top], [a[0], a[1], top]], want, null, 1, 1);
    };
    this.dado = dado;
    dado([[BW, NW], [BW, P0]], [-1, 0, 0]);
    dado([[FW, P0], [DOOR[0], P0]], [0, -1, 0]);
    dado([[DOOR[1], P0], [BW, P0]], [0, -1, 0]);
    this.face('paper', [[DOOR[0], P0, H2 + 2.1], [DOOR[1], P0, H2 + 2.1], [DOOR[1], P0, CEIL], [DOOR[0], P0, CEIL]], [0, -1, 0]);
    // to the walker: the hall's outline
    this.line(FW, NW - 0.06, BW, NW - 0.06, 0.12);
    this.line(BW + 0.06, NW, BW + 0.06, P0, 0.12);
    this.line(FW - 0.06, NW, FW - 0.06, P0, 0.12);
  }

  // ---------------------------------------------------------------- the windows: a band across the front (연세로) and the north wall (연세로11길)
  windows() {
    const { P0, P1, SW, BW } = this, [s0, s1] = WIN.map((h) => H2 + h);
    // the front: the hall's part and the stair well's
    const want = [1, 0, 0], m0 = 0.5;
    const front = (v0, v1, m) => {
      const a = Math.max(v0, m0), e = Math.min(v1, this.door.W - m0);
      if (a > v0) this.face(m, [[FW, v0, s0], [FW, a, s0], [FW, a, s1], [FW, v0, s1]], want);
      if (e < v1) this.face(m, [[FW, e, s0], [FW, v1, s0], [FW, v1, s1], [FW, e, s1]], want);
      this.face(m, [[FW, v0, s1], [FW, v1, s1], [FW, v1, CEIL], [FW, v0, CEIL]], want, null, 2, 2);
      this.glassBand([[FW, a], [FW, e]], s0, s1, want);
    };
    this.dado([[FW, NW], [FW, P0]], want, s0);
    front(NW, P0, 'paper');
    // (the stair well's front over the street door: white paint round its piece of the band)
    this.face('stairHigh', [[FW, P1, 2.15], [FW, SW, 2.15], [FW, SW, s0], [FW, P1, s0]], want, null, 2, 2);
    front(P1, SW, 'stairHigh');
    // the north wall: the band from 0.6 m in to 0.4 m short of the back
    const n0 = FW + 0.45, n1 = BW - 0.4, wn = [0, 1, 0];
    this.dado([[FW, NW], [BW, NW]], wn, s0);
    this.face('paper', [[FW, NW, s1], [BW, NW, s1], [BW, NW, CEIL], [FW, NW, CEIL]], wn);
    this.face('paper', [[FW, NW, s0], [n0, NW, s0], [n0, NW, s1], [FW, NW, s1]], wn);
    this.face('paper', [[n1, NW, s0], [BW, NW, s0], [BW, NW, s1], [n1, NW, s1]], wn);
    this.glassBand([[n0, NW], [n1, NW]], s0, s1, wn);
  }
  // a band of glass in a wall from p to q (the wall's inner face), sills and dark frames, panes about 1.1 m wide
  glassBand([p, q], s0, s1, want) {
    const along = q[0] === p[0] ? 1 : 0, L = along ? q[1] - p[1] : q[0] - p[0], n = Math.max(1, Math.round(L / 1.1));
    const at = (s, d, h) => (along ? [p[0] + d * want[0], p[1] + s, h] : [p[0] + s, p[1] + d * want[1], h]);
    this.face('glass', [at(0, -0.12, s0), at(L, -0.12, s0), at(L, -0.12, s1), at(0, -0.12, s1)], want);
    // reveals (the wall 0.12 m deep to the glass), sill, head
    this.face('stairHigh', [at(0, -0.12, s0), at(L, -0.12, s0), at(L, 0.02, s0), at(0, 0.02, s0)], [0, 0, 1]);
    this.face('white', [at(0, -0.12, s1), at(L, -0.12, s1), at(L, 0, s1), at(0, 0, s1)], [0, 0, -1]);
    for (const s of [0, L]) this.face('white', [at(s, -0.12, s0), at(s, 0, s0), at(s, 0, s1), at(s, -0.12, s1)], along ? [0, s ? -1 : 1, 0] : [s ? -1 : 1, 0, 0]);
    // the frames: a mullion between panes, the rails
    for (let k = 0; k <= n; k++) {
      const s = (L * k) / n;
      const P = [at(s - 0.025, -0.11, s0), at(s + 0.025, -0.11, s0), at(s + 0.025, -0.11, s1), at(s - 0.025, -0.11, s1)];
      this.face('frame', P.map((x) => x), want);
    }
    for (const h of [s0, s1 - 0.05, (s0 + s1) / 2 + 0.15]) this.face('frame', [at(0, -0.11, h), at(L, -0.11, h), at(L, -0.11, h + 0.05), at(0, -0.11, h + 0.05)], want);
  }

  // ---------------------------------------------------------------- the tables: five, a lamp over each, a string of score beads
  makeTables() {
    const kit = this.kit = new TableKit({ mobile: this.o.mobile, env: this.envRT?.texture ?? null });
    const rng = createRng(1997);
    TABLES.forEach((d, i) => {
      const variant = VARIANTS[d.k], view = new BilliardTable(variant, kit);
      const [x, y] = this.cxy(d.u, d.v);
      view.group.position.set(x, this.f.z + H2 + TABLE_HEIGHT, -y);
      view.group.rotation.y = Math.atan2(this.f.s, this.f.c);
      this.scene.add(view.group);
      const t = { ...d, i, view, variant, ex: view.extent };
      // the balls: a game under way on the busy ones, none on the free ones (they come from the counter)
      if (d.busy) view.setBalls(this.layout(variant, rng));
      else view.setBalls(Array.from({ length: variant.balls }, (_, id) => ({ id, x: 0, y: 0, on: false })));
      this.fixtures(t);
      // to the walker: the table's outline
      this.rect(d.u - t.ex.x - 0.04, d.u + t.ex.x + 0.04, d.v - t.ex.y - 0.04, d.v + t.ex.y + 0.04);
      this.tables.push(t);
    });
  }
  // a game under way: the balls apart, anywhere on the cloth
  layout(variant, rng) {
    const T = variant.table, R = T.ballRadius, out = [];
    for (let id = 0; id < variant.balls; id++) {
      let x, y, k = 0;
      do { x = (rng() - 0.5) * (T.length - 4 * R); y = (rng() - 0.5) * (T.width - 4 * R); k++; } while (k < 50 && out.some((b) => Math.hypot(b.x - x, b.y - y) < 3 * R));
      out.push({ id, x, y, on: true });
    }
    return out;
  }
  // over a table: its lamp (a long green shade on two rods, two tubes under it) and the beads to count the score on a
  // wire across the room; a cue left on the rail of a busy one. In the table's own frame (view.js: y up, the cloth at 0)
  fixtures(t) {
    const g = new THREE.Group(), M = this.M, len = Math.min(2.4, t.ex.x * 2 - 0.4), lift = 0.95, ceil = CEIL - H2 - TABLE_HEIGHT;
    const box = (w, h, d, m, x, y, z, parent = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); parent.add(o); return o; };
    const hood = new THREE.Group();
    box(len, 0.12, 0.46, M.hood, 0, lift + 0.06, 0, hood);
    box(len - 0.04, 0.005, 0.42, M.hoodIn, 0, lift - 0.0025, 0, hood);
    for (const z of [-0.1, 0.1]) box(len - 0.12, 0.03, 0.03, M.tube, 0, lift - 0.02, z, hood);
    for (const x of [-len / 2 + 0.3, len / 2 - 0.3]) box(0.012, ceil - lift - 0.12, 0.012, M.wire, x, (ceil + lift + 0.12) / 2, 0, hood);
    g.add(hood);
    // the score beads: a wire along the table's long side, 30 beads, some pushed to either end
    const wz = -(t.ex.y + 0.25), wy = ceil - 0.55, wl = t.ex.x * 2 + 0.6;
    const beads = new THREE.Group();
    box(wl, 0.006, 0.006, M.wire, 0, wy, wz, beads);
    const r = rnd(t.i * 31 + 5), left = t.busy ? 2 + Math.floor(r() * 9) : 0, right = t.busy ? 1 + Math.floor(r() * 8) : 0;
    for (let k = 0; k < 30; k++) {
      const atL = k < left, atR = k >= 30 - right, x = atL ? -wl / 2 + 0.05 + k * 0.045 : atR ? wl / 2 - 0.05 - (29 - k) * 0.045 : -0.45 + (k - left) * 0.045;
      box(0.04, 0.04, 0.04, k % 5 === 4 ? M.beadRed : M.beadWhite, x, wy, wz, beads);
    }
    g.add(beads);
    if (t.busy) {                                  // (a cue laid across the rail at the foot)
      const cue = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.014, 1.42, 8).rotateZ(Math.PI / 2), M.cueWood);
      cue.position.set(t.ex.x - 0.75, t.view.railTop + 0.012, t.ex.y - 0.06);
      cue.rotation.y = 0.06;
      g.add(cue);
    }
    t.view.group.add(g);
    t.hood = hood;
    t.beads = beads;
    // the light under the shade (a spot down onto the cloth)
    if (!this.o.mobile || !t.busy) {
      // (wide and slowly falling off: the shade's tubes light the whole cloth nearly evenly)
      const L = new THREE.SpotLight(0xfff4e2, this.o.mobile ? 8 : 10, 0, 1.3, 0.9, 1);
      L.position.set(0, lift - 0.05, 0);
      L.target.position.set(0, -0.2, 0);
      t.view.group.add(L, L.target);
    }
  }

  // ---------------------------------------------------------------- the counter, the sofa, benches, cue racks, the coffee machine
  furniture() {
    const { P0, BW } = this;
    // the counter by the hall's door: a formica top over a dark front, the till, chalk and ball trays; a chair behind it
    const C = [DOOR[1] + 0.6, DOOR[1] + 2.4, P0 - 1.5, P0 - 0.95], ch = H2 + 1.0;
    this.ubox('counterFront', C[0], C[1], C[2], C[3], H2, ch - 0.04, 'fkse');
    this.ubox('formica', C[0] - 0.03, C[1] + 0.03, C[2] - 0.04, C[3] + 0.03, ch - 0.04, ch, 'tbfkse');
    this.ubox('dark', C[0] + 0.15, C[0] + 0.5, C[2] + 0.1, C[2] + 0.4, ch, ch + 0.12, 'tfkse');
    for (let k = 0; k < 4; k++) this.ubox('chalk', C[0] + 0.7 + k * 0.05, C[0] + 0.74 + k * 0.05, C[2] + 0.1, C[2] + 0.14, ch, ch + 0.03, 'tfkse');
    this.ubox('dark', C[1] - 0.6, C[1] - 0.1, C[2] + 0.08, C[2] + 0.36, ch, ch + 0.05, 'tfkse');
    this.rect(C[0] - 0.05, C[1] + 0.05, C[2] - 0.06, C[3] + 0.05);
    this.seat = { u: (C[0] + C[1]) / 2, v: C[3] + 0.42 };
    this.ubox('dark', this.seat.u - 0.2, this.seat.u + 0.2, this.seat.v - 0.2, this.seat.v + 0.2, H2 + 0.42, H2 + 0.47, 'tfkse');
    this.rect(this.seat.u - 0.25, this.seat.u + 0.25, this.seat.v - 0.25, this.seat.v + 0.25);
    // on the partition behind: a shelf with the ball sets, the clock, a small TV on a bracket
    this.ubox('trim', C[0], C[1], P0 - 0.3, P0, H2 + 1.55, H2 + 1.58, 'tbf');
    for (let k = 0; k < 4; k++) {
      const u = C[0] + 0.15 + k * 0.42;
      this.ubox('dark', u, u + 0.32, P0 - 0.26, P0 - 0.04, H2 + 1.58, H2 + 1.64, 'tfkse');
      for (let j = 0; j < 4; j++) this.ubox(j < 2 ? 'beadRed' : j === 2 ? 'beadWhite' : 'formica', u + 0.03 + j * 0.07, u + 0.09 + j * 0.07, P0 - 0.18, P0 - 0.12, H2 + 1.64, H2 + 1.7, 'tfk');
    }
    this.face('clock', [[C[0] + 0.6, P0 - 0.01, H2 + 1.85], [C[0] + 0.9, P0 - 0.01, H2 + 1.85], [C[0] + 0.9, P0 - 0.01, H2 + 2.15], [C[0] + 0.6, P0 - 0.01, H2 + 2.15]], [0, -1, 0], UV1);
    this.ubox('dark', C[1] - 0.55, C[1] - 0.05, P0 - 0.45, P0 - 0.05, H2 + 1.9, H2 + 2.3, 'tbfkse');
    this.face('screen', [[C[1] - 0.5, P0 - 0.451, H2 + 1.94], [C[1] - 0.1, P0 - 0.451, H2 + 1.94], [C[1] - 0.1, P0 - 0.451, H2 + 2.26], [C[1] - 0.5, P0 - 0.451, H2 + 2.26]], [0, -1, 0]);
    // the sofa west of the door, against the partition (red vinyl)
    const S = [FW + 2.0, DOOR[0] - 0.3];
    this.ubox('vinyl', S[0], S[1], P0 - 0.62, P0 - 0.12, H2 + 0.1, H2 + 0.44, 'tfse');
    this.ubox('vinyl', S[0], S[1], P0 - 0.2, P0, H2 + 0.1, H2 + 0.86, 'tfse');
    for (const u of [S[0], S[1] - 0.12]) this.ubox('vinyl', u, u + 0.12, P0 - 0.62, P0 - 0.2, H2 + 0.44, H2 + 0.62, 'tfkse');
    this.ubox('dark', S[0], S[1], P0 - 0.6, P0, H2, H2 + 0.1, 'fse');
    this.rect(S[0] - 0.02, S[1] + 0.02, P0 - 0.66, P0);
    this.sofa = { u: (S[0] + S[1]) / 2, v: P0 - 0.42 };
    // benches against the north wall between the tables, an ashtray on a stool between
    this.benches = [];
    for (const [a, e] of [[4.55, 5.8], [9.1, 10.35]]) {
      this.ubox('vinyl', a, e, NW, NW + 0.45, H2 + 0.38, H2 + 0.44, 'tfse');
      this.ubox('dark', a + 0.05, e - 0.05, NW + 0.05, NW + 0.4, H2, H2 + 0.38, 'fse');
      this.rect(a - 0.02, e + 0.02, NW, NW + 0.5);
      this.benches.push({ u: (a + e) / 2, v: NW + 0.3 });
    }
    this.ubox('ashtray', 7.38, 7.52, NW + 0.15, NW + 0.29, H2 + 0.0, H2 + 0.04, 'tfkse');
    // the cue racks: on the back wall and on the partition by the front, twelve cues each standing in a board
    const rack = (u0, v0, du, dv, want) => {
      const n = 12, L = 2.0;
      const P = (s, d, h) => [u0 + du * s + want[0] * d, v0 + dv * s + want[1] * d, h];
      this.face('trim', [P(0, 0.02, H2 + 0.25), P(L, 0.02, H2 + 0.25), P(L, 0.02, H2 + 0.4), P(0, 0.02, H2 + 0.4)], want);
      this.face('trim', [P(0, 0.02, H2 + 1.25), P(L, 0.02, H2 + 1.25), P(L, 0.02, H2 + 1.4), P(0, 0.02, H2 + 1.4)], want);
      for (let k = 0; k < n; k++) {
        const s = 0.12 + (k * (L - 0.24)) / (n - 1);
        for (const [m, h0, h1, w] of [['cueButt', H2 + 0.08, H2 + 0.62, 0.016], ['cueWood', H2 + 0.62, H2 + 1.52, 0.011]]) {
          const a = P(s - w, 0.06, h0), e = P(s + w, 0.06, h1);
          this.face(m, [a, [e[0], e[1], h0], e, [a[0], a[1], h1]], want);
        }
      }
    };
    rack(BW, 4.0, 0, 1, [-1, 0, 0]);
    rack(FW + 0.25, P0, 1, 0, [0, -1, 0]);
    // the coffee machine east of the back table's corner
    const V = [DOOR[1] + 3.0, DOOR[1] + 3.66];
    this.ubox('vend', V[0], V[1], P0 - 0.62, P0 - 0.02, H2, H2 + 1.75, 's');
    this.ubox('dark', V[0], V[1], P0 - 0.62, P0 - 0.02, H2, H2 + 1.75, 'tfke');
    this.rect(V[0] - 0.02, V[1] + 0.02, P0 - 0.66, P0);
    // a skirting along the hall's walls
    for (const [a, e, want] of [[[FW, NW], [BW, NW], [0, 1, 0]], [[BW, NW], [BW, P0], [-1, 0, 0]], [[FW, P0], [DOOR[0], P0], [0, -1, 0]], [[DOOR[1], P0], [BW, P0], [0, -1, 0]], [[FW, NW], [FW, P0], [1, 0, 0]]]) {
      const o = 0.012;
      this.face('trim', [[a[0] + want[0] * o, a[1] + want[1] * o, H2], [e[0] + want[0] * o, e[1] + want[1] * o, H2], [e[0] + want[0] * o, e[1] + want[1] * o, H2 + 0.08], [a[0] + want[0] * o, a[1] + want[1] * o, H2 + 0.08]], want);
    }
    // the hall's fluorescent lamps on the ceiling over the aisles (between the lamps of the tables)
    for (const [u, v] of [[5.2, 5.0], [9.7, 5.0], [7.4, 9.0], [1.2, 5.0], [13.8, 5.0]]) this.ubox('tube', u - 0.6, u + 0.6, v - 0.03, v + 0.03, CEIL - 0.05, CEIL - 0.01, 'b');
  }

  // ---------------------------------------------------------------- the street through the glass (bookshop.js backdrop: a cube from outside)
  backdrop(mainScene) {
    if (!this.o.renderer) return;
    this.main = mainScene;
    const size = this.o.mobile ? 256 : 512;
    this.backRT = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false });
    this.backCam = new THREE.CubeCamera(0.3, 2000, this.backRT);
    this.backCam.position.copy(this.w3(-6, this.door.W * 0.45, H2 + 1.5));
    this.renderBack();
    const mat = new THREE.ShaderMaterial({
      uniforms: { uCube: { value: this.backRT.texture } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform samplerCube uCube; varying vec3 vW; void main(){ vec3 c = textureCube(uCube, normalize(vW - cameraPosition)).rgb;'
        + ' c = any(isnan(c)) ? vec3(0.0) : clamp(c, 0.0, 40.0) * vec3(0.7, 0.74, 0.76) + vec3(0.02); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}',
    });
    const mesh = this.scene.getObjectByName('poolhall_glass');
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

  // ---------------------------------------------------------------- people: the one at the counter, players round the busy tables, one on a bench
  async populate() {
    const { cast } = this.o;
    if (!cast) return;
    const r = rnd(1997), mob = this.o.mobile, T = this.tables;
    const at = (t, du, dv) => [t.u + du, t.v + dv];
    const near = [
      { p: at(T[0], 1.2, T[0].ex.y + 0.55), face: [0, -1], clip: 'idle-fold' },
      { p: at(T[0], -0.3, -T[0].ex.y - 0.6), face: [0.3, 1], clip: 'idle-look' },
      { p: at(T[3], 0.6, -T[3].ex.y - 0.55), face: [0, 1], clip: 'idle-shift' },
      { p: at(T[3], -T[3].ex.x - 0.55, 0.3), face: [1, 0], clip: 'idle' },
      { p: [this.benches[0].u, this.benches[0].v], face: [0, 1], sit: true, clip: 'sit-talk' },
    ].slice(0, mob ? 2 : 5);
    const list = [{ p: [this.seat.u, this.seat.v], face: [0, -1], sit: true, clip: 'sit' }, ...near];
    for (let k = 0; k < list.length; k++) {
      const q = list[k], id = STUDENTS[(k * 5 + 3) % STUDENTS.length];
      const a = cast.make(id, null, crowdLook(id, 1997 + k));
      const [x, y] = this.cxy(q.p[0], q.p[1]);
      play(a, q.clip, { fade: 0 });
      a.mixer.update(r() * 3);
      a.holder.position.set(x, this.f.z + H2, -y);
      a.holder.rotation.y = this.yawFor(q.face[0], q.face[1]) + Math.PI;
      if (q.sit) this.seatDown(a, q.sit === true ? 0.44 : q.sit);
      else this.col.addCircle(x, y, 0.28);
      this.scene.add(a.holder);
      this.people.push({ a });
      await new Promise((res) => requestAnimationFrame(res));
    }
  }
  seatDown(a, seatH) {
    a.holder.updateMatrixWorld(true);
    const legs = ['UpperLegL', 'UpperLegR'].map((q) => a.root.getObjectByName(q)).filter(Boolean);
    let hy = 0.29 * a.tall;
    if (legs.length) hy = legs.reduce((s, q) => s + q.getWorldPosition(new THREE.Vector3()).y, 0) / legs.length - a.holder.position.y;
    a.holder.position.y = this.f.z + H2 + seatH + 0.085 - hy;
  }

  // ---------------------------------------------------------------- each frame
  update(dt, player) {
    this.t += dt;
    for (const p of this.people) p.a.mixer.update(dt);
    this.ambient(dt);
    if (this.playing) {
      const m = this.playing.match;
      player.enabled = false;
      m.update(dt);
      m.placeCamera(dt, this.playing.snap);
      this.playing.snap = false;
      this.playing.t.hood.visible = this.playing.t.beads.visible = !m.topView;
      return;
    }
    const [u, v] = this.uv(player.pos.x, -player.pos.z), h = player.pos.y - this.f.z;
    // the camera behind the walker: under the ceiling, near in the narrow stair hall
    const inStair = v > this.P0 - 0.05;
    player.camTop = inStair ? 2.0 : 2.15;
    player.camDistMax = inStair ? 1.8 : 2.6;
    // out by the street door, once the walker has been up the stairs a little
    if (u > A1 + 0.6 || h > 0.5) this.outArmed = true;
    if (this.outArmed && h < 0.3 && u < FW + 0.5 && v > this.P1) { this.outArmed = false; this.onLeave?.(); return; }
    if (this.main && (this._chk = (this._chk ?? 0) + dt) > 1) {
      this._chk = 0;
      if (this.mainCount() !== this.backN) this.renderBack();
    }
  }
  // the clicks of the other tables' games now and then
  ambient(dt) {
    if (!this.sfx) this.sfx = new Sfx(this.o.audio, this.hush);
    this.amb = (this.amb ?? 2) - dt;
    if (this.amb > 0) return;
    this.amb = 1.5 + Math.random() * 4.5;
    const busy = this.tables.filter((t) => t.busy && t !== this.playing?.t);
    const t = busy[Math.floor(Math.random() * busy.length)];
    if (!t) return;
    const cam = this.o.camera, p = this.w3(t.u, t.v, H2 + 0.8), d = cam.position.distanceTo(p);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), pan = Math.max(-1, Math.min(1, right.dot(p.clone().sub(cam.position).normalize()))) * 0.7;
    const k = 0.5 / (1 + d / 3), n = 1 + Math.floor(Math.random() * 3);
    this.sfx.impact('strike', 2 + Math.random() * 2, pan);
    let at = 0.15 + Math.random() * 0.2;
    for (let i = 0; i < n; i++) {
      const what = Math.random() < 0.6 ? 'hit' : 'cushion';
      setTimeout(() => this.sfx?.impact(what, (1 + Math.random() * 2) * k * 2, pan), at * 1000);
      at += 0.2 + Math.random() * 0.5;
    }
  }
  placeAt(x, y, z) {
    if (z != null && z - this.f.z < H2 - 0.6) return '독수리당구장 계단';
    return '독수리당구장';
  }
  // the table before the walker (within reach of its rail, on the second floor)
  tableNear(player) {
    if (player.pos.y - this.f.z < H2 - 0.3) return null;
    const [u, v] = this.uv(player.pos.x, -player.pos.z);
    let best = null, bd = 1.3;
    for (const t of this.tables) {
      const du = Math.max(0, Math.abs(u - t.u) - t.ex.x), dv = Math.max(0, Math.abs(v - t.v) - t.ex.y), d = Math.hypot(du, dv);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }
  prompt(player, mobile) {
    if (this.playing) return null;
    const t = this.tableNear(player);
    if (!t) return null;
    if (t.busy) return `${t.name} · 다른 사람들이 치는 중이에요`;
    return `${mobile ? '눌러서 ' : ''}당구 치기 · ${t.name} ${VARIANT_NAMES[t.k]}`;
  }
  action(player) {
    if (this.playing) return true;
    const t = this.tableNear(player);
    if (!t) return false;
    if (t.busy) { this.say?.('이 대는 다른 사람들이 치는 중이에요. 빈 대로 가 보세요', 2500); return true; }
    this.play(t);
    return true;
  }
  // main.js 의 키보다 먼저 (치는 중에만)
  keys(e) { return !!this.playing && this.playing.match.key(e); }

  // ---------------------------------------------------------------- a game at a table
  // pick: 메뉴 카드에서 종목을 고를 수 있다(미니 게임 목록에서 왔을 때: 종목마다 빈 대 하나)
  play(t, pick = false) {
    const { player: p, camera, renderer, audio, mobile } = this.o;
    if (this.playing || !p || !camera) return;
    p.goal = null;
    p.keys?.clear();
    p.speed = 0;
    p.scripted = true;
    p.hideBody = true;
    p.enabled = false;
    // (the walker set at the table's near side: where it stands again after)
    const [u, v] = this.uv(p.pos.x, -p.pos.z);
    this.playing = { t, back: { u, v, yaw: p.heading }, snap: true };
    const kinds = pick ? KIND_ORDER.map((k) => this.freeTable(k)).filter(Boolean).map((q) => [q.k, q.name]) : null;
    this.playing.match = new Match({
      view: t.view, camera, dom: renderer.domElement, sound: audio, hush: this.hush, mobile, label: `${t.name} · `,
      maxH: CEIL - H2 - TABLE_HEIGHT - 0.12, onQuit: () => this.stopPlay(), kinds, onKind: (k) => this.playKind(k),
    });
  }
  freeTable(k) { return this.tables.find((q) => !q.busy && q.k === k) ?? null; }
  // the walker set at a table's street-side end, facing along it (where it stands again after the game)
  standAt(t) {
    const p = this.o.player, [x, y] = this.cxy(t.u - t.ex.x - 0.5, t.v);
    p.teleport(x, y, this.yawFor(1, 0));
    p.pos.y = this.f.z + H2;
  }
  // 메뉴 카드의 「종목」에서 다른 종목을 골랐을 때: 지금 대의 경기를 접고 그 종목의 빈 대에서 메뉴를 다시 연다
  playKind(k) {
    const P = this.playing, t = this.freeTable(k);
    if (!P || !t || t === P.t) return;
    this.playing = null;
    P.match.close();
    P.t.hood.visible = P.t.beads.visible = true;
    this.standAt(t);
    this.play(t, true);
  }
  stopPlay() {
    const P = this.playing, p = this.o.player;
    if (!P) return;
    this.playing = null;
    P.match.close();
    P.t.hood.visible = P.t.beads.visible = true;
    // the balls stay as the game left them
    if (p) {
      p.scripted = false;
      p.hideBody = false;
      const [x, y] = this.cxy(P.back.u, P.back.v);
      p.teleport(x, y, P.back.yaw);
      p.pos.y = this.f.z + H2;
      p.cam.orbit = 0;
      p.cam.ready = false;
      p.keys?.clear();
      p.enabled = true;
    }
  }
  // minigames.js 의 미니 게임 목록(?game=billiards)에서: 마지막에 친 종목(처음은 4구)의 빈 대 앞에 서서 바로 경기 메뉴를 열고,
  // 그 메뉴에서 종목을 고른다
  playFirstFree() {
    const t = this.freeTable(lastVariant()) ?? this.freeTable('fourball') ?? this.tables.find((q) => !q.busy);
    if (!t || !this.o.player) return;
    this.standAt(t);
    this.play(t, true);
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
  // where the walker is set down for a note (indoors.js _arrive): the nearest clear spot of the hall or the stairs
  arrive(at) {
    for (let r = 0; r <= 4; r += 0.15) {
      const n = r ? Math.ceil(r * 14) : 1;
      for (let k = 0; k < n; k++) {
        const x = at.x + r * Math.cos((k / n) * Math.PI * 2), y = at.y + r * Math.sin((k / n) * Math.PI * 2), [u, v] = this.uv(x, y);
        const hall = u > FW + 0.3 && u < this.BW - 0.3 && v > NW + 0.3 && v < this.P0 - 0.3;
        if (hall && this.col.clear(x, y, 0.32)) return { ...at, x, y, z: this.f.z + H2 + 0.4 };
      }
    }
    return { ...this.start(), z: this.f.z };
  }
  // in: inside the street door, facing up the stairs
  start() {
    const [x, y] = this.cxy(0.95, (this.P1 + this.SW) / 2);
    return { x, y, z: this.f.z, yaw: this.yawFor(1, 0) };
  }
  // out: on the walk before the door, the house behind
  out() {
    const { mx, my, front: { n } } = this.door;
    return { x: mx + n[0] * 1.1, y: my + n[1] * 1.1, yaw: Math.atan2(n[0], -n[1]) - Math.PI };
  }

  dispose() {
    if (this.playing) this.stopPlay();
    const p = this.o.player;
    if (p) { p.camTop = null; p.camDistMax = null; }
    for (const t of this.tables) t.view.dispose();
    this.kit?.dispose();
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
    for (const m of Object.values(this.M)) { for (const k of ['map', 'emissiveMap']) m[k]?.dispose(); m.dispose(); }
    this.envRT?.dispose();
    this.backRT?.dispose();
    for (const q of this.people) q.a.holder.parent?.remove(q.a.holder);
    this.sfx = null;
  }
}

