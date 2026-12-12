// 당구대 하나를 그린다: casual-games 의 billiards/js/scene.js 를 옮겨 실내 장면(src/poolhall.js) 안에 놓이는 묶음(Group)으로
// 바꾼 것. 렌더러 · 조명 · 카메라 고리는 게임(main.js)의 것을 쓰고, 여기서는 대 · 공 · 큐 · 보조선과 공 굴리기만 한다.
//
// 좌표: 당구대 평면 (x, y) 는 묶음 안의 (x, -z) 로, 높이는 y 로 옮긴다(천 윗면이 y = 0). 묶음은 poolhall.js 가 홀 안의 자리에
// 놓고 돌린다. 텍스처는 모두 캔버스로 그린다(파일 없음).
import * as THREE from 'three';
import { CUSHION_WIDTH, RAIL_WIDTH, diamonds } from './table.js';

export const TABLE_HEIGHT = 0.8;      // 바닥에서 천까지
const CUE_TILT = (5 * Math.PI) / 180;  // 큐 뒤쪽을 들어 올린 각도
const STRIKE_TIME = 0.07;              // 큐가 앞으로 나가 공을 치기까지(초)
const DROP_TIME = 0.22;                // 포켓에 빠지는 공이 사라지기까지(초)

// 천의 색: 1997년 신촌 당구장의 천 색은 자료가 없다(고증 4.10.10.1 「남은 한계」). 그 무렵 흔하던 녹색으로
export const FELT_COLORS = { fourball: 0x175a33, threecushion: 0x185636, eightball: 0x165a3a };
const CAROM_COLORS = ['#f4f1e6', '#f4c21c', '#c8102e', '#c8102e'];
const POOL_COLORS = ['#f6f3ea', '#f2c40f', '#1d4fbf', '#d4251c', '#5b2a86', '#f07b16', '#14864a', '#7d1d1d', '#141414'];

/** 공 표면 그림 (정방형 원통 도법). 숫자 원은 적도의 앞뒤 두 곳에, 회전이 보이도록 캐롬 공에는 작은 점을 찍는다 */
function ballCanvas(kind, id) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const g = canvas.getContext('2d');
  const dot = (color, r = 9) => {
    g.fillStyle = color;
    for (const x of [0, 128, 256, 384, 512]) {
      g.beginPath();
      g.arc(x, 128, r, 0, Math.PI * 2);
      g.fill();
    }
    g.fillRect(0, 0, 512, r * 0.9);
    g.fillRect(0, 256 - r * 0.9, 512, r * 0.9);
  };
  if (kind === 'carom') {
    g.fillStyle = CAROM_COLORS[id];
    g.fillRect(0, 0, 512, 256);
    if (id < 2) dot('#b3122a');
    else dot('rgba(80, 0, 10, 0.45)', 7);
    return canvas;
  }
  if (id === 0) {
    g.fillStyle = POOL_COLORS[0];
    g.fillRect(0, 0, 512, 256);
    dot('#c0262d', 7);
    return canvas;
  }
  const color = POOL_COLORS[id > 8 ? id - 8 : id];
  if (id > 8) {
    g.fillStyle = POOL_COLORS[0];
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = color;
    g.fillRect(0, 74, 512, 108);
  } else {
    g.fillStyle = color;
    g.fillRect(0, 0, 512, 256);
  }
  for (const x of [128, 384]) {
    g.fillStyle = '#f8f5ec';
    g.beginPath();
    g.arc(x, 128, 38, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#151515';
    g.font = `bold ${id > 9 ? 40 : 46}px Arial, Helvetica, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(id), x, 131);
    if (id === 6 || id === 9) g.fillRect(x - 12, 152, 24, 4); // 6 과 9 를 구별하는 밑줄
  }
  return canvas;
}

/**
 * 가운데가 원점이고 반폭 a, b 인 직사각형의 테두리를 원들로 깎거나(difference) 넓힌(union) 다각형.
 * 원은 테두리를 두 번 가로질러야 한다. 포켓 구멍이 난 천과 레일 안쪽 선을 만든다.
 */
function bitten(a, b, circles, union) {
  const poly = [[-a, 0], [-a, -b], [a, -b], [a, b], [-a, b], [-a, 0]];
  const cuts = [];
  for (const c of circles) {
    const hits = [];
    for (let i = 0; i < 5; i++) {
      const [ax, ay] = poly[i];
      const [bx, by] = poly[i + 1];
      const dx = bx - ax, dy = by - ay, fx = ax - c.x, fy = ay - c.y;
      const A = dx * dx + dy * dy, B = 2 * (fx * dx + fy * dy), C = fx * fx + fy * fy - c.r * c.r;
      const disc = B * B - 4 * A * C;
      if (disc < 0) continue;
      for (const sign of [-1, 1]) {
        const t = (-B + sign * Math.sqrt(disc)) / (2 * A);
        if (t >= 0 && t <= 1) hits.push({ s: i + t, x: ax + dx * t, y: ay + dy * t });
      }
    }
    hits.sort((p, q) => p.s - q.s);
    if (hits.length >= 2) cuts.push({ c, from: hits[0], to: hits[hits.length - 1] });
  }
  cuts.sort((p, q) => p.from.s - q.from.s);
  const out = [poly[0]];
  let cursor = 0;
  for (const { c, from, to } of cuts) {
    for (let k = Math.floor(cursor) + 1; k < from.s; k++) out.push(poly[k]);
    const t1 = Math.atan2(from.y - c.y, from.x - c.x);
    let t2 = Math.atan2(to.y - c.y, to.x - c.x);
    if (union) while (t2 < t1) t2 += Math.PI * 2;
    else while (t2 > t1) t2 -= Math.PI * 2;
    const n = 18;
    for (let i = 0; i <= n; i++) {
      const t = t1 + ((t2 - t1) * i) / n;
      out.push([c.x + Math.cos(t) * c.r, c.y + Math.sin(t) * c.r]);
    }
    cursor = to.s;
  }
  for (let k = Math.floor(cursor) + 1; k < 5; k++) out.push(poly[k]);
  return out;
}

const toShape = (points) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
const toPath = (points) => new THREE.Path(points.map(([x, y]) => new THREE.Vector2(x, y)));

/** 둥근 직사각형 꼭짓점 */
function roundedRect(a, b, r, n = 6) {
  const out = [];
  for (const [cx, cy, start] of [[a - r, -b + r, -Math.PI / 2], [a - r, b - r, 0], [-a + r, b - r, Math.PI / 2], [-a + r, -b + r, Math.PI]]) {
    for (let i = 0; i <= n; i++) {
      const t = start + (Math.PI / 2) * (i / n);
      out.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]);
    }
  }
  return out;
}

/** 바닥에 눕혀 위로 height 만큼 세운 도형 (shape 의 y 가 묶음의 -z) */
function slab(shape, height, bevel = 0) {
  return new THREE.ExtrudeGeometry(shape, {
    depth: height, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 12,
  }).rotateX(-Math.PI / 2);
}

/** 쿠션 사슬을 바깥으로 width 만큼 밀어 만든 다각형 (쿠션 코가 사슬 위에 온다) */
function cushionPolygon(chain, width) {
  const normals = [];
  for (let i = 0; i + 1 < chain.length; i++) {
    const dx = chain[i + 1][0] - chain[i][0], dy = chain[i + 1][1] - chain[i][1], l = Math.hypot(dx, dy);
    normals.push([dy / l, -dx / l]);
  }
  const outer = chain.map((p, i) => {
    const a = normals[Math.max(0, i - 1)], b = normals[Math.min(normals.length - 1, i)];
    const k = width / (1 + a[0] * b[0] + a[1] * b[1]);
    return [p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k];
  });
  return [...chain, ...outer.reverse()];
}

/** 꺾은선을 천 위에 눕힌 띠로 */
function ribbon(points, width, y) {
  const pos = [], half = width / 2;
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, az] = points[i], [bx, bz] = points[i + 1], l = Math.hypot(bx - ax, bz - az);
    if (l < 1e-6) continue;
    const nx = (-(bz - az) / l) * half, nz = ((bx - ax) / l) * half;
    pos.push(ax + nx, y, az + nz, ax - nx, y, az - nz, bx + nx, y, bz + nz);
    pos.push(bx + nx, y, bz + nz, ax - nx, y, az - nz, bx - nx, y, bz - nz);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return geometry;
}

function canvasTex(w, h, draw, srgb = true, repeat = 1) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 여러 대가 같이 쓰는 재질 · 공 그림 (poolhall.js 가 하나 만들어 모든 대에 넘긴다). env: 공 · 레일의 비침(PMREM 텍스처)
export class TableKit {
  constructor({ mobile = false, env = null } = {}) {
    this.mobile = mobile;
    this.env = env;
    let s = 7;
    const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    // 천의 결: 흰 바탕에 아주 옅은 얼룩 (색은 재질의 color)
    this.feltMap = canvasTex(128, 128, (g, w, h) => {
      const img = g.createImageData(w, h);
      for (let i = 0; i < w * h; i++) {
        const v = 236 + r() * 19;
        img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
        img.data[i * 4 + 3] = 255;
      }
      g.putImageData(img, 0, 0);
    }, true, 10);
    // 레일의 나뭇결: 짙은 마호가니
    this.woodMap = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#3c1e12';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        const y = r() * h, a = 0.05 + r() * 0.12, dark = r() < 0.6;
        g.strokeStyle = dark ? `rgba(18, 8, 4, ${a})` : `rgba(110, 60, 36, ${a})`;
        g.lineWidth = 0.6 + r() * 2.4;
        g.beginPath();
        g.moveTo(0, y);
        for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * 0.03 + i) * 2.5);
        g.stroke();
      }
    }, true, 2);
    this.felts = {};
    const Std = THREE.MeshStandardMaterial, Phys = mobile ? THREE.MeshStandardMaterial : THREE.MeshPhysicalMaterial;
    this.wood = new Phys({ map: this.woodMap, color: 0xb89a8a, roughness: 0.42, envMap: env, envMapIntensity: 0.35, ...(mobile ? {} : { clearcoat: 0.6, clearcoatRoughness: 0.18 }) });
    this.leather = new Std({ color: 0x3b2a20, roughness: 0.6 });
    this.dark = new Std({ color: 0x050505, roughness: 0.9, side: THREE.DoubleSide });
    this.pocketWall = new Std({ color: 0x080706, roughness: 0.9, side: THREE.BackSide });
    this.pearl = new Std({ color: 0xf4efe2, roughness: 0.25, metalness: 0.15 });
    this.legs = new Std({ map: this.woodMap, color: 0x8a7468, roughness: 0.5 });
    // 공 밑의 그림자 (그림자 지도를 쓰지 않는 실내라 공마다 둥근 얼룩 하나)
    this.blobMap = canvasTex(64, 64, (g, w) => {
      const grd = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      grd.addColorStop(0, 'rgba(0,0,0,0.62)');
      grd.addColorStop(0.45, 'rgba(0,0,0,0.38)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, w, w);
    }, false);
    this.blob = new THREE.MeshBasicMaterial({ map: this.blobMap, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    this.ballMats = new Map();
  }
  felt(id) {
    if (!this.felts[id]) {
      const color = new THREE.Color(FELT_COLORS[id]);
      const felt = new THREE.MeshStandardMaterial({ color, map: this.feltMap, roughness: 1 });
      const cushion = felt.clone();
      cushion.color = color.clone().multiplyScalar(0.84);
      this.felts[id] = { felt, cushion };
    }
    return this.felts[id];
  }
  ball(kind, id) {
    const key = `${kind}${id}`;
    if (!this.ballMats.has(key)) {
      const texture = new THREE.CanvasTexture(ballCanvas(kind, id));
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      const Phys = this.mobile ? THREE.MeshStandardMaterial : THREE.MeshPhysicalMaterial;
      this.ballMats.set(key, new Phys({ map: texture, roughness: 0.14, envMap: this.env, envMapIntensity: 1.0, ...(this.mobile ? {} : { clearcoat: 1, clearcoatRoughness: 0.04 }) }));
    }
    return this.ballMats.get(key);
  }
  dispose() {
    for (const t of [this.feltMap, this.woodMap, this.blobMap]) t.dispose();
    for (const { felt, cushion } of Object.values(this.felts)) { felt.dispose(); cushion.dispose(); }
    for (const m of this.ballMats.values()) { m.map?.dispose(); m.dispose(); }
    for (const m of [this.wood, this.leather, this.dark, this.pocketWall, this.pearl, this.legs, this.blob]) m.dispose();
  }
}

// 당구대 하나. group 을 홀 안의 천 높이 · 자리에 놓는다(poolhall.js)
export class BilliardTable {
  constructor(variant, kit) {
    this.variant = variant;
    this.table = variant.table;
    this.kit = kit;
    this.group = new THREE.Group();
    this.group.name = 'billiards_table';
    this.balls = [];
    this.blobs = [];
    this.cueBall = 0;
    this.aim = { angle: 0, power: 0, side: 0, vert: 0, visible: false };
    this.strikeT = -1;
    this.sim = null;
    this.pending = null;
    this.speed = 1;
    this.drops = [];
    this.onEvents = null;   // (events) => void, 시뮬레이션에서 새로 생긴 사건
    this.onShotEnd = null;  // (sim) => void, 공이 모두 멈췄을 때
    this.raycaster = new THREE.Raycaster();
    this.own = [];          // (이 대만의 geometry: dispose)
    this.buildTable();
    this.buildBalls();
  }

  add(geometry, material, parent = this.group) {
    const mesh = new THREE.Mesh(geometry, material);
    parent.add(mesh);
    this.own.push(geometry);
    return mesh;
  }

  buildTable() {
    const t = this.table, K = this.kit;
    const X = t.length / 2, Y = t.width / 2, R = t.ballRadius;
    const top = R * 1.45; // 레일 윗면 높이
    const { felt, cushion } = K.felt(this.variant.id);
    const ca = X + CUSHION_WIDTH, cb = Y + CUSHION_WIDTH, ra = ca + RAIL_WIDTH, rb = cb + RAIL_WIDTH;
    const pocketCircles = t.pockets.map((p) => ({ x: p.cx, y: p.cy, r: p.r }));

    // 천: 쿠션 밑까지 깔고 포켓 자리는 뚫는다
    const bedPoints = pocketCircles.length ? bitten(ca, cb, pocketCircles, false) : roundedRect(ca, cb, 0.001, 1);
    const bed = this.add(slab(toShape(bedPoints), 0.02), felt);
    bed.position.y = -0.02;
    this.cloth = bed;
    // 쿠션 고무 (천을 씌운 색)
    if (t.closed) {
      const shape = toShape(roundedRect(ca, cb, 0.001, 1));
      shape.holes.push(toPath(roundedRect(X, Y, 0.001, 1)));
      this.add(slab(shape, top, 0), cushion);
    } else for (const chain of t.chains) this.add(slab(toShape(cushionPolygon(chain, CUSHION_WIDTH)), top, 0), cushion);
    // 나무 레일
    const rail = toShape(roundedRect(ra, rb, 0.05));
    rail.holes.push(toPath(pocketCircles.length ? bitten(ca, cb, pocketCircles, true) : roundedRect(ca, cb, 0.001, 1)));
    const railMesh = this.add(slab(rail, top + 0.16, 0.006), K.wood);
    railMesh.position.y = -0.16;
    // 다이아몬드
    const dg = new THREE.CircleGeometry(0.0075, 12).rotateX(-Math.PI / 2);
    for (const d of diamonds(t)) {
      const mesh = this.add(dg.clone(), K.pearl);
      const off = CUSHION_WIDTH + RAIL_WIDTH * 0.5;
      const x = d.side === 'long' ? d.x : d.x + Math.sign(d.x) * off;
      const y = d.side === 'long' ? d.y + Math.sign(d.y) * off : d.y;
      mesh.position.set(x, top + 0.0075, -y);
    }
    dg.dispose();
    // 포켓: 가죽 테와 어두운 구멍
    for (const p of t.pockets) {
      const hole = this.add(new THREE.CylinderGeometry(p.r, p.r * 0.92, 0.16, 24, 1, true), K.pocketWall);
      hole.position.set(p.cx, top - 0.08 + 0.004, -p.cy);
      const bottom = this.add(new THREE.CircleGeometry(p.r, 20).rotateX(-Math.PI / 2), K.dark);
      bottom.position.set(p.cx, top - 0.15, -p.cy);
      const rim = this.add(new THREE.RingGeometry(p.r, p.r + 0.016, 28).rotateX(-Math.PI / 2), K.leather);
      rim.position.set(p.cx, top + 0.0045, -p.cy);
    }
    // 몸통과 다리 (1990년대 국산 대: 굵은 네모 다리, 대대 · 포켓은 가운데에도)
    const apron = this.add(slab(toShape(roundedRect(ra - 0.03, rb - 0.03, 0.04)), 0.2), K.wood);
    apron.position.y = -0.36;
    const legH = TABLE_HEIGHT - 0.36;
    for (const sx of [-1, 0, 1]) {
      if (sx === 0 && t.length < 2.6) continue;
      for (const sy of [-1, 1]) {
        const leg = this.add(new THREE.BoxGeometry(0.14, legH, 0.14), K.legs);
        leg.position.set(sx * (ra - 0.2), -0.36 - legH / 2, sy * (rb - 0.18));
      }
    }
    this.railTop = top;
    this.extent = { x: ra, y: rb };
  }

  buildBalls() {
    const v = this.variant, R = this.table.ballRadius;
    const geometry = new THREE.SphereGeometry(R, this.kit.mobile ? 24 : 36, this.kit.mobile ? 14 : 22);
    const blobG = new THREE.PlaneGeometry(R * 3.2, R * 3.2).rotateX(-Math.PI / 2);
    this.own.push(geometry, blobG);
    for (let id = 0; id < v.balls; id++) {
      const mesh = new THREE.Mesh(geometry, this.kit.ball(v.kind, id));
      mesh.rotation.set(Math.PI / 2, 0, Math.random() * 0.6 - 0.3);       // (숫자가 위를 보도록)
      this.group.add(mesh);
      this.balls.push(mesh);
      const blob = new THREE.Mesh(blobG, this.kit.blob);
      blob.renderOrder = 1;
      this.group.add(blob);
      this.blobs.push(blob);
    }
  }

  /** 게임의 공 배치를 그대로 놓는다 */
  setBalls(balls) {
    const R = this.table.ballRadius;
    this.drops = [];
    balls.forEach((b, i) => {
      const mesh = this.balls[i];
      if (!mesh) return;
      mesh.visible = this.blobs[i].visible = b.on;
      mesh.position.set(b.x, R, -b.y);
      this.blobs[i].position.set(b.x, 0.0015, -b.y);
    });
  }

  // ---------------------------------------------------------------- 큐 · 보조선 (치는 대에만: makeCue)
  makeCue() {
    if (this.cueStick) return;
    const M = THREE.MeshStandardMaterial;
    const shaft = new M({ color: 0xead2a6, roughness: 0.42 });
    const parts = [
      // [길이, 앞쪽 반지름, 뒤쪽 반지름, 재질]
      [0.012, 0.0061, 0.0062, new M({ color: 0x2f6db5, roughness: 0.9 })],
      [0.024, 0.0062, 0.0063, new M({ color: 0xf3efe4, roughness: 0.35 })],
      [0.7, 0.0063, 0.0098, shaft],
      [0.018, 0.0098, 0.01, new M({ color: 0xc9b27a, metalness: 0.8, roughness: 0.3 })],
      [0.5, 0.01, 0.0135, new M({ map: this.kit.woodMap, color: 0xb07a52, roughness: 0.35 })],
      [0.17, 0.0135, 0.0145, new M({ color: 0x1a1412, roughness: 0.7 })],
      [0.026, 0.0145, 0.0145, new M({ color: 0x0b0b0b, roughness: 0.5 })],
    ];
    const cue = new THREE.Group();
    let x = 0;
    for (const [length, front, back, material] of parts) {
      const mesh = this.add(new THREE.CylinderGeometry(front, back, length, 16).rotateZ(-Math.PI / 2), material, cue);
      mesh.position.x = x - length / 2;
      x -= length;
    }
    this.cueMats = parts.map((p) => p[3]);
    this.cueStick = new THREE.Group();
    this.cuePitch = new THREE.Group();
    this.cuePitch.rotation.z = -CUE_TILT;
    this.cuePitch.add(cue);
    this.cueStick.add(this.cuePitch);
    this.cueStick.visible = false;
    this.group.add(this.cueStick);
    this.guideGroup = new THREE.Group();
    this.group.add(this.guideGroup);
    const B = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
    this.guideMats = { cue: B(0xffffff, 0.7), deflect: B(0xffffff, 0.35), object: B(0xffd65a, 0.8), ghost: B(0xffffff, 0.75) };
    this.placeRing = this.add(new THREE.RingGeometry(1, 1.25, 40).rotateX(-Math.PI / 2), B(0x8fe0b0, 0.85));
    this.placeRing.visible = false;
    this.ghostG = new THREE.RingGeometry(this.table.ballRadius * 0.9, this.table.ballRadius, 40).rotateX(-Math.PI / 2);
    this.own.push(this.ghostG);
  }
  dropCue() {
    if (!this.cueStick) return;
    this.setGuide(null);
    this.group.remove(this.cueStick, this.guideGroup, this.placeRing);
    for (const m of [...this.cueMats, ...Object.values(this.guideMats), this.placeRing.material]) m.dispose();
    this.cueStick = this.guideGroup = this.placeRing = null;
    this.aim.visible = false;
  }

  /** 큐를 수구 뒤에 놓는다. power(0~1) 만큼 뒤로 당기고, side·vert 는 큐 끝이 닿는 자리 */
  setAim({ cue = this.cueBall, angle, power = 0, side = 0, vert = 0, visible = true }) {
    this.cueBall = cue;
    this.aim = { angle, power, side, vert, visible };
    if (visible) this.strikeT = -1;
  }

  /** 보조선 { lines: [{ kind, points }], ghost } 또는 null */
  setGuide(guide) {
    const G = this.guideGroup;
    if (!G) return;
    for (const child of [...G.children]) {
      if (child.geometry !== this.ghostG) child.geometry.dispose();
      G.remove(child);
    }
    if (!guide) return;
    const R = this.table.ballRadius;
    const widths = { cue: R * 0.18, deflect: R * 0.14, object: R * 0.18 };
    for (const line of guide.lines) {
      if (line.points.length < 2) continue;
      const mesh = new THREE.Mesh(ribbon(line.points.map(([x, y]) => [x, -y]), widths[line.kind] ?? R * 0.15, 0.0025), this.guideMats[line.kind]);
      mesh.renderOrder = 2;
      G.add(mesh);
    }
    if (guide.ghost) {
      const ring = new THREE.Mesh(this.ghostG, this.guideMats.ghost);
      ring.position.set(guide.ghost.x, 0.003, -guide.ghost.y);
      ring.renderOrder = 2;
      G.add(ring);
    }
  }

  /** 볼 인 핸드: 수구 밑에 고리를 띄운다. valid 가 거짓이면 붉게 */
  setPlacement(place) {
    if (!this.placeRing) return;
    this.placeRing.visible = !!place;
    if (!place) return;
    const R = this.table.ballRadius;
    this.placeRing.scale.setScalar(R * 1.25);
    this.placeRing.position.set(place.x, 0.004, -place.y);
    this.placeRing.material.color.set(place.valid ? 0x8fe0b0 : 0xff6b5a);
  }

  // ---------------------------------------------------------------- 치기
  /** 큐가 앞으로 나가 공을 친 뒤 sim 을 실시간으로 돌린다. 공이 모두 멈추면 onShotEnd(sim) 을 부른다 */
  shoot(sim) {
    this.pending = sim;
    this.strikeT = 0;
    this.speed = 1;
    this.setGuide(null);
    this.setPlacement(null);
  }
  /** 구르는 중인 샷을 바로 끝까지 돌리고 onShotEnd 를 부른다 */
  finishNow() {
    if (this.pending) { this.sim = this.pending; this.pending = null; }
    if (!this.sim) return;
    const sim = this.sim;
    sim.run();
    this.sim = null;
    this.drops = [];
    this.strikeT = -1;
    this.aim.visible = false;
    this.setBalls(sim.snapshot());
    this.onShotEnd?.(sim);
  }
  /** 구르던 것을 그 자리에서 버린다 (경기를 그만둘 때) */
  abandon() {
    this.sim = this.pending = null;
    this.drops = [];
    this.strikeT = -1;
  }
  get rolling() { return !!this.sim || !!this.pending; }

  // ---------------------------------------------------------------- 화면 좌표
  /** 화면의 한 점(ndc)이 가리키는 당구대 위 점 (공 중심 높이). 대 밖 허공이면 null */
  toTable(ndc, camera) {
    this.raycaster.setFromCamera(ndc, camera);
    this.group.updateMatrixWorld();
    const inv = new THREE.Matrix4().copy(this.group.matrixWorld).invert();
    const ray = this.raycaster.ray.clone().applyMatrix4(inv);
    const hit = ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.table.ballRadius), new THREE.Vector3());
    return hit ? { x: hit.x, y: -hit.z } : null;
  }
  /** 당구대 위 점의 화면 좌표(px) */
  toScreen(x, y, camera, w, h) {
    this.group.updateMatrixWorld();
    const v = new THREE.Vector3(x, this.table.ballRadius, -y).applyMatrix4(this.group.matrixWorld).project(camera);
    return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
  }
  ballPixels(camera, w, h) {
    const a = this.toScreen(0, 0, camera, w, h), b = this.toScreen(this.table.ballRadius, 0, camera, w, h);
    return Math.hypot(b.x - a.x, b.y - a.y);
  }

  // ---------------------------------------------------------------- 카메라
  /**
   * mode 에서 카메라가 있어야 할 자리 { pos, look, up, fov } (묶음 안의 좌표). w, h: 화면, insets: HUD 가 가린 가장자리(px),
   * maxH: 천 위로 카메라가 올라갈 수 있는 높이(천장 밑)
   */
  cameraGoal(mode, w, h, insets, maxH = 1.6) {
    const { top, bottom, left, right } = insets;
    const availW = Math.max(80, w - left - right), availH = Math.max(80, h - top - bottom);
    const portrait = availH > availW * 1.05;
    const cueMesh = this.balls[this.cueBall];
    const ball = cueMesh ? cueMesh.position : new THREE.Vector3();
    const dir = new THREE.Vector3(Math.cos(this.aim.angle), 0, -Math.sin(this.aim.angle));
    if (mode === 'cue' && !this.rolling) {
      // 큐 뒤에서 수구 너머를 본다
      const back = portrait ? 0.85 : 0.68;
      const pos = ball.clone().addScaledVector(dir, -back).add(new THREE.Vector3(0, portrait ? 0.58 : 0.3, 0));
      const look = ball.clone().addScaledVector(dir, portrait ? 0.55 : 0.6);
      look.y = 0;
      return { pos, look, up: new THREE.Vector3(0, 1, 0), fov: portrait ? 60 : 46 };
    }
    if (mode === 'cue') {
      // 공이 구르는 동안: 친 방향 뒤쪽에서 수구를 따라간다 (대 위 등갓 밑: 천 위 0.85 m 아래)
      const look = ball.clone().lerp(new THREE.Vector3(), 0.45);
      look.y = 0;
      const pos = look.clone().addScaledVector(dir, portrait ? -1.25 : -1.45).add(new THREE.Vector3(0, Math.min(maxH, 0.8), 0));
      return { pos, look, up: new THREE.Vector3(0, 1, 0), fov: portrait ? 66 : 56 };
    }
    // 위에서 내려다본다. 세로 화면이면 긴 쪽이 세로가 되게 돌리고, 브레이크 쪽(-x)이 아래로 온다. 천장이 낮아 높이가
    // 모자라면 화각을 넓힌다. HUD 가 가린 만큼 당구대가 가운데에 오게 카메라를 옆으로 민다
    const ex = this.extent;
    const along = portrait ? ex.y * 2 : ex.x * 2, across = portrait ? ex.x * 2 : ex.y * 2;
    const worldH = Math.max((across * h) / availH, (along * h) / availW) * 1.03;
    let fov = 34, height = worldH / (2 * Math.tan(((fov / 2) * Math.PI) / 180));
    if (height > maxH) { height = maxH; fov = (2 * Math.atan(worldH / 2 / height) * 180) / Math.PI; }
    const mpp = worldH / h;                                   // (천 위에서 화면 1 px 이 몇 m)
    const sx = ((left - right) / 2) * mpp, sy = ((top - bottom) / 2) * mpp;      // (화면 오른쪽 · 아래로 밀 만큼)
    const up = portrait ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, -1);
    const rightV = portrait ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
    const shift = rightV.multiplyScalar(-sx).addScaledVector(up, sy);
    return { pos: new THREE.Vector3(shift.x, height, shift.z + 0.0001), look: new THREE.Vector3(shift.x, 0, shift.z), up, fov };
  }

  // ---------------------------------------------------------------- 프레임
  /** 공 굴리기 · 큐. 움직였으면 true */
  frame(dt) {
    let lively = false;
    if (this.strikeT >= 0) {
      this.strikeT += dt;
      lively = true;
      if (this.strikeT >= STRIKE_TIME && this.pending) { this.sim = this.pending; this.pending = null; }
    }
    if (this.sim) {
      const events = this.sim.advance(dt * this.speed);
      this.syncBalls(dt * this.speed);
      if (events.length) this.handleEvents(events);
      lively = true;
      if (this.sim.done && !this.drops.length) {
        const sim = this.sim;
        this.sim = null;
        this.onShotEnd?.(sim);
      }
    }
    if (this.drops.length) { this.animateDrops(dt); lively = true; }
    if (this.updateCue()) lively = true;
    return lively;
  }

  syncBalls(simDt) {
    const R = this.table.ballRadius, q = new THREE.Quaternion(), axis = new THREE.Vector3();
    for (const b of this.sim.balls) {
      const mesh = this.balls[b.id];
      if (!mesh || !b.on) continue;
      mesh.position.set(b.x, R, -b.y);
      this.blobs[b.id].position.set(b.x, 0.0015, -b.y);
      axis.set(b.wx, b.wz, -b.wy);
      const w = axis.length();
      if (w > 1e-6) {
        q.setFromAxisAngle(axis.divideScalar(w), w * simDt);
        mesh.quaternion.premultiply(q);
      }
    }
  }

  handleEvents(events) {
    for (const e of events) {
      if (e.type !== 'pocket') continue;
      const mesh = this.balls[e.ball], p = this.table.pockets[e.pocket];
      this.blobs[e.ball].visible = false;
      this.drops.push({ mesh, from: mesh.position.clone(), to: new THREE.Vector3(p.cx, -0.05, -p.cy), t: 0 });
    }
    this.onEvents?.(events);
  }

  animateDrops(dt) {
    this.drops = this.drops.filter((d) => {
      d.t += dt;
      const k = Math.min(1, d.t / DROP_TIME);
      d.mesh.position.lerpVectors(d.from, d.to, k);
      d.mesh.position.y = d.from.y + (d.to.y - d.from.y) * k * k;
      if (k >= 1) { d.mesh.visible = false; return false; }
      return true;
    });
  }

  updateCue() {
    const stick = this.cueStick;
    if (!stick) return false;
    if (!this.aim.visible && this.strikeT < 0) {
      if (!stick.visible) return false;
      stick.visible = false;
      return true;
    }
    const mesh = this.balls[this.cueBall];
    if (!mesh) return false;
    const R = this.table.ballRadius;
    const { angle, power, side, vert } = this.aim;
    let gap = 0.012 + power * 0.22;
    if (this.strikeT >= 0) {
      // 앞으로 밀고 나갔다가 공이 떠나면 사라진다
      const k = Math.min(1, this.strikeT / STRIKE_TIME);
      gap = gap * (1 - k) - 0.03 * k * k;
      if (this.strikeT > STRIKE_TIME + 0.35) {
        this.strikeT = -1;
        this.aim.visible = false;
        stick.visible = false;
        return true;
      }
    }
    const dir = new THREE.Vector3(Math.cos(angle), 0, -Math.sin(angle));
    const right = new THREE.Vector3(-dir.z, 0, dir.x);
    const offset = 0.5 * R; // MAX_TIP
    const tip = mesh.position.clone()
      .addScaledVector(dir, -(R * Math.cos(Math.asin(Math.min(0.9, Math.hypot(side, vert) * 0.5))) + gap))
      .addScaledVector(right, side * offset)
      .add(new THREE.Vector3(0, vert * offset, 0));
    const moved = !stick.visible || stick.position.distanceToSquared(tip) > 1e-10 || stick.rotation.y !== angle;
    stick.position.copy(tip);
    stick.rotation.set(0, angle, 0);
    stick.visible = true;
    return moved;
  }

  dispose() {
    this.dropCue();
    this.group.parent?.remove(this.group);
    for (const g of this.own) g.dispose();
  }
}
