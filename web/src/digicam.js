// 디카 (the HUD's 「사진 찍기」, P): the walker stops where they stand and looks through a digital camera. The view
// is the walker's eyes (their body hidden); a drag or the arrow keys look round, the wheel, a pinch, Z / X or the
// ＋ － buttons zoom (28 - 105 mm, as a 35 mm camera's lens), the frame turns upright (R), a rule-of-thirds grid (G)
// and the orange date stamp of the season ('97 5 21, T) come and go. Space, Enter or the shutter button takes the
// frame as it is drawn: the game's own canvas, cut to the viewfinder's frame right after the frame is drawn
// (afterDraw: the canvas keeps no copy of its picture past that task), stamped, made a JPEG. The photos of this visit
// stay in the page (not saved anywhere): the thumbnail opens them one by one to download, share or throw away.
// Esc or P puts the camera away; the walker then faces where the camera last looked.
// Who holds the camera (C, 「찍는 사람」):
//  - 내 눈: the walker's eyes, as above
//  - 셀카: the walker holds it out at arm's length (their right hand) and faces it; a drag swings it round them, so the
//    place behind comes into the photo
//  - 친구가 찍기: a friend (a hero not in the photo) stands a few metres off at their own eye height and aims at the
//    walker; a drag walks them round, Q / E or 「다가가기」 「물러서기」 bring them nearer or farther
// Where the walker comes in the frame (the selfie and the friend): a drag that starts on them (the selfie: on the face)
// moves them there, and Shift with the arrow keys; a double tap on them, back to the middle. The place is kept as a
// part of the frame (this.at), so it stays through a zoom, a turn of the frame and the friend walking round; the
// camera turns to put them there (aimAt). Their face stays inside the frame (a zoom in brings them in as far as it
// needs, a zoom out lets them back). The focus mark sits on their face.
// Friends come to stand in the photo (N, 「친구 ＋」; Shift+N, 「－」: up to four): beside the walker, or, through the
// walker's own eyes, a few metres ahead where they look. Everybody takes the pose (O, 「포즈」): standing as they
// like, a V sign, a wave, both arms up, arms folded (digicampeople.js). With people in it the shutter counts
// 「하나 · 둘 · 셋」 and they smile.

import { clamp, wrapAngle } from './util.js';
import { PhotoPeople, POSES, MAX_FRIENDS } from './digicampeople.js';
import { HERO } from './characters.js';
import './digicam.css';

// the lens per holder (mm: least, most, at first): a camera's zoom; the selfie wide, as near as an arm
const LENS = { eye: [28, 105, 35], selfie: [22, 35, 26], friend: [28, 105, 35] };
const MODES = ['eye', 'selfie', 'friend'];
const MODE_NAME = { eye: '내 눈', selfie: '셀카', friend: '친구가 찍기' };
const ARM = 0.62, ARM_TURN = 0.35;           // the selfie: m from the face to the camera; the walker turned so far (rad) off it
const DIST = [1.5, 12, 4];                   // 친구가 찍기: m from the walker (least, most, at first)
const FRIEND_EYE = 1.5;                      // m: the friend's eyes over the ground
const AIM_Y = 1.1;                           // m: the friend aims at this height of the walker (the frame's middle)
// the walker's place in the frame: as far off the middle sideways (of the half frame), and down and up per holder
// (AT_V), their face inside the frame besides (bounds). The selfie's face no higher than the middle: higher, the
// camera tips down onto its own arm, cut open by the near plane
const AT_MAX = 0.85, AT_V = { selfie: [-AT_MAX, 0.05], friend: [-AT_MAX, AT_MAX] };
const AT_KEY = 0.8;                          // as far, a second of Shift + an arrow key
const FACE = 0.12;                           // m: the face's middle under player.eyeH (markMe)
const TAP2 = 350;                            // ms: two presses on the walker as quick as this put them back in the middle
const COUNT_T = [0.45, 0.9, 1.3];            // s: 「둘」, 「셋」 and the shot after 「하나」 (the smile from the second)
// a name with 이 / 가 after it (민수가, 준혁이)
const iga = (n) => n + ((n.charCodeAt(n.length - 1) - 0xac00) % 28 > 0 ? '이' : '가');
const SIDE_S = 24, SIDE_L = 36;              // mm: the 35 mm frame's short and long sides (the photo is 4:3: cut from it)
const PITCH = 1.35;                          // rad: as far up or down as the camera tips
const TURN = 1.0;                            // rad / s: the arrow keys at 35 mm (slower zoomed in)
const KEEP = 40;                             // photos kept in the page (the oldest go)
const DEG = 180 / Math.PI;

// the season's date stamp ('97 5 21) as a file name's 19970521
const fileDate = (d) => {
  const [y, m, day] = d.replace("'", '').split(/\s+/).map(Number);
  return `${1900 + y}${String(m).padStart(2, '0')}${String(day).padStart(2, '0')}`;
};

// the line of keys under the frame, per holder (PC; a touch screen its own words)
const KEYS_PC = {
  eye: '끌기 · 방향키로 둘러보기 · 휠 · Z X 줌 · <kbd>C</kbd> 찍는 사람 · <kbd>N</kbd> 친구 · <kbd>O</kbd> 포즈 · <kbd>Space</kbd> 찍기 · <kbd>Esc</kbd> 닫기',
  selfie: '끌기 · 방향키로 팔 돌리기 · 얼굴을 끌거나 <kbd>Shift</kbd>+방향키로 사진 속 자리 · 휠 · Z X 줌 · <kbd>Space</kbd> 찍기 · <kbd>Esc</kbd> 닫기',
  friend: '끌기 · 방향키로 둘레 돌기 · 나를 끌거나 <kbd>Shift</kbd>+방향키로 사진 속 자리 · Q E 거리 · <kbd>Space</kbd> 찍기 · <kbd>Esc</kbd> 닫기',
};
const KEYS_TOUCH = {
  eye: '끌어서 둘러보고 두 손가락으로 줌',
  selfie: '얼굴을 끌면 사진 속 자리가 바뀌어요 · 두 번 누르면 가운데로',
  friend: '나를 끌면 사진 속 자리가 바뀌어요 · 두 번 누르면 가운데로',
};

export class DigiCam {
  // canOpen(): the walk is free for it (no game, card or map); place(x, y): the place's name; date(): the season's
  // stamp; onOpen / onClose: the walk stops and goes on; keys(e): a key the camera leaves to the game (seasons, film)
  // scene, cast, shadows, blobs: for the friends; groundAt(x, y): the walked ground's height, inside(x, y): in a
  // building (campus x, y)
  constructor({ player, camera, canvas, sound, toast, canOpen, place, date, onOpen, onClose, keys, scene, cast, shadows, blobs, groundAt, inside }) {
    Object.assign(this, { player, camera, canvas, sound, toast, canOpen, place, date, onOpen, onClose, passKey: keys, groundAt, inside });
    this.people = new PhotoPeople({ scene, cast, player, shadows, blobs, groundAt, inside });
    this.mode = 'eye';
    this.lens = { eye: LENS.eye[2], selfie: LENS.selfie[2], friend: LENS.friend[2] };
    this.dist = DIST[2];
    // where the walker comes in the frame, per holder: u right, v up, -1 - 1 over the half frame (0, 0: the middle)
    this.at = { selfie: { u: 0, v: 0 }, friend: { u: 0, v: 0 } };
    this.lim = { selfie: null, friend: null };      // the place that keeps their face inside the frame (markMe)
    this.hb = null;                  // the walker's box on the screen (client px: x0 y0 x1 y1), for a drag to take
    this.grab = null;                // a drag that moves the walker in the frame: { id, dx, dy } (px from the pointer)
    this.tap = 0;                    // when the walker was last pressed (ms), for the double tap
    this.cd = -1;                    // the count before a shot with people in it (s since 「하나」; -1: none)
    this.camPos = { x: 0, y: 0, z: 0 };
    this.hold = { x: 0, y: 0, z: 0 };
    this.on = false;
    this.photos = [];                // { url, blob, name, w, h }
    this.shown = -1;                 // the photo open in the review (-1: none)
    this.tall = false;
    this.grid = false;
    this.stamp = true;
    this.yaw = 0; this.pitch = 0;
    this.want = false;               // a shot to take after the next frame is drawn
    this.count = 0;
    this.ptrs = new Map();
    this.held = new Set();
    this.rect = { x: 0, y: 0, w: 1, h: 1 };
    addEventListener('keydown', (e) => this.onKey(e));
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('blur', () => this.held.clear());
    addEventListener('resize', () => { if (this.on) this.layout(); });
  }

  get reviewing() { return this.shown >= 0; }
  get f() { return this.lens[this.mode]; }
  set f(v) { this.lens[this.mode] = v; }
  get pitchMax() { return this.mode === 'selfie' ? [-0.8, 0.35] : [-PITCH, PITCH]; }

  // ---------------------------------------------------------------- the camera's page parts (made on first use)
  build() {
    if (this.root) return;
    const root = this.root = document.createElement('div');
    root.id = 'digicam';
    root.hidden = true;
    root.innerHTML = `
      <i class="dc-safe"></i>
      <div class="dc-frame">
        <div class="dc-grid"></div>
        <i class="dc-c tl"></i><i class="dc-c tr"></i><i class="dc-c bl"></i><i class="dc-c br"></i>
        <div class="dc-focus"></div>
        <div class="dc-top"><span class="dc-rec">● 디카</span><span class="dc-place"></span><span class="dc-count"></span></div>
        <div class="dc-zoom"><b></b><span class="dc-bar"><i></i></span></div>
        <div class="dc-stamp"></div>
        <div class="dc-cd" hidden></div>
        <div class="dc-flash"></div>
      </div>
      <div class="dc-ppl">
        <button type="button" data-act="mode" class="dc-big" title="누가 찍을까요: 내 눈 · 셀카 · 친구가 찍기 (C)"><small>찍는 사람</small><b class="dc-mode"></b></button>
        <div class="dc-pair">
          <button type="button" data-act="fadd" title="친구를 불러 세우기 (N)">친구 ＋</button>
          <button type="button" data-act="fdel" title="친구 보내기 (Shift+N)" aria-label="친구 보내기">－</button>
        </div>
        <button type="button" data-act="pose" class="dc-big" title="포즈 바꾸기 (O)"><small>포즈</small><b class="dc-pose"></b></button>
        <div class="dc-pair dc-dist">
          <button type="button" data-hold="near" title="찍는 친구가 다가오기 (Q)">다가가기</button>
          <button type="button" data-hold="far" title="찍는 친구가 물러서기 (E)">물러서기</button>
        </div>
      </div>
      <div class="dc-ctl">
        <button type="button" class="dc-shutter" title="찍기 (Space · Enter)" aria-label="찍기"><span></span></button>
        <button type="button" class="dc-thumb" title="찍은 사진 보기 · 내려받기" aria-label="찍은 사진 보기" hidden><img alt="" /><b></b></button>
        <div class="dc-zoombtns">
          <button type="button" data-hold="in" title="당겨 찍기 (X · 휠)" aria-label="당겨 찍기">＋</button>
          <button type="button" data-hold="out" title="넓게 찍기 (Z · 휠)" aria-label="넓게 찍기">－</button>
        </div>
        <button type="button" data-act="tall" title="가로 · 세로 사진 (R)">세로</button>
        <button type="button" data-act="grid" title="삼분할 격자 (G)">격자</button>
        <button type="button" data-act="stamp" title="날짜 찍기 (T)">날짜</button>
        <button type="button" data-act="close" class="dc-close" title="카메라 넣기 (Esc · P)">닫기</button>
      </div>
      <p class="dc-keys"><span class="pc-only"></span><span class="touch-only"></span></p>
      <div class="dc-review" hidden>
        <figure><img alt="찍은 사진" /><figcaption></figcaption></figure>
        <div class="dc-rbtns">
          <button type="button" data-act="prev" aria-label="이전 사진">◀</button>
          <a class="dc-down" download>내려받기</a>
          <button type="button" data-act="share" hidden>보내기</button>
          <button type="button" data-act="del">지우기</button>
          <button type="button" data-act="next" aria-label="다음 사진">▶</button>
          <button type="button" data-act="back" class="dc-back">계속 찍기</button>
        </div>
        <p class="dc-note">찍은 사진은 이 페이지에만 있어요 · 내려받지 않으면 페이지를 닫을 때 사라져요</p>
      </div>`;
    document.body.appendChild(root);
    const $ = (s) => root.querySelector(s);
    this.el = {
      safe: $('.dc-safe'), frame: $('.dc-frame'), place: $('.dc-place'), count: $('.dc-count'), zoom: $('.dc-zoom b'), bar: $('.dc-bar i'),
      stamp: $('.dc-stamp'), flash: $('.dc-flash'), thumb: $('.dc-thumb'), thumbImg: $('.dc-thumb img'), thumbN: $('.dc-thumb b'),
      review: $('.dc-review'), rimg: $('.dc-review img'), rcap: $('.dc-review figcaption'), down: $('.dc-down'),
      share: $('[data-act=share]'), tall: $('[data-act=tall]'), grid: $('[data-act=grid]'), stampBtn: $('[data-act=stamp]'),
      mode: $('.dc-mode'), pose: $('.dc-pose'), fadd: $('[data-act=fadd]'), fdel: $('[data-act=fdel]'), dist: $('.dc-dist'), cd: $('.dc-cd'),
      focus: $('.dc-focus'), keysPc: $('.dc-keys .pc-only'), keysTouch: $('.dc-keys .touch-only'),
    };
    // buttons
    root.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      e.stopPropagation();
      b.blur();
      if (b.classList.contains('dc-shutter')) this.shoot();
      else if (b.classList.contains('dc-thumb')) this.review(this.photos.length - 1);
      else this.act(b.dataset.act);
    });
    // the zoom and the friend's steps go on while their button is held
    this.btnHold = null;
    for (const b of root.querySelectorAll('[data-hold]')) {
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        this.btnHold = b.dataset.hold;
        if (this.btnHold === 'in') this.zoomBy(1.06); else if (this.btnHold === 'out') this.zoomBy(1 / 1.06);
      });
      for (const t of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(t, () => { this.btnHold = null; });
    }
    // looking round: a drag anywhere but the buttons; two fingers zoom
    // (a drag that starts on the walker, the selfie and the friend: moves them in the frame)
    root.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, a, .dc-review')) return;
      e.preventDefault();
      this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.pinch = this.ptrs.size === 2 ? this.spread() : 0;
      this.grab = null;
      if (this.ptrs.size === 1 && this.overMe(e.clientX, e.clientY)) {
        const now = performance.now(), at = this.at[this.mode];
        if (now - this.tap < TAP2) { at.u = 0; at.v = 0; this.tap = 0; }
        else {
          const [x, y] = this.framePx(...this.placed(this.mode));
          this.grab = { id: e.pointerId, dx: x - e.clientX, dy: y - e.clientY };
          this.tap = now;
        }
      }
      root.classList.toggle('dc-moving', !!this.grab);
      try { root.setPointerCapture(e.pointerId); } catch { /* gone already */ }
    });
    root.addEventListener('pointermove', (e) => {
      const p = this.ptrs.get(e.pointerId);
      if (!p) { if (e.pointerType === 'mouse') root.classList.toggle('dc-over', this.overMe(e.clientX, e.clientY)); return; }
      if (this.ptrs.size === 2) {
        this.grab = null;
        root.classList.remove('dc-moving');
        p.x = e.clientX; p.y = e.clientY;
        const s = this.spread();
        if (this.pinch > 10 && s > 10) this.zoomBy(s / this.pinch);
        this.pinch = s;
        return;
      }
      if (this.grab?.id === e.pointerId) {
        // (a few px of a press is still a tap)
        if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 6) this.tap = 0;
        this.putAt(e.clientX + this.grab.dx, e.clientY + this.grab.dy);
        return;
      }
      // (the finer the narrower the lens: the frame's picture moves with the finger at any zoom)
      // (the selfie and the friend go round the walker: a little faster than the picture moves)
      const k = this.radPerPx() * (this.mode === 'eye' ? 1 : 1.6);
      this.yaw -= (e.clientX - p.x) * k;
      this.tilt(-(e.clientY - p.y) * k);
      p.x = e.clientX; p.y = e.clientY;
    });
    const up = (e) => {
      if (this.ptrs.delete(e.pointerId)) this.pinch = 0;
      if (this.grab?.id === e.pointerId) { this.grab = null; root.classList.remove('dc-moving'); }
    };
    root.addEventListener('pointerup', up);
    root.addEventListener('pointercancel', up);
    root.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (this.reviewing) return;
      this.zoomBy(e.deltaY < 0 ? 1.08 : 1 / 1.08);
    }, { passive: false });
    if (!navigator.canShare) this.el.share.remove();
  }

  // tip the view up (a > 0) or down: the eyes and the selfie their way of looking, the friend their aim (the walker
  // goes down in the frame as far as the view goes up)
  tilt(a) {
    if (this.mode === 'friend') {
      const at = this.at.friend, b = this.bounds('friend'), half = Math.atan(Math.tan(this.camera.fov / DEG / 2) * this.rect.h / innerHeight);
      at.v = clamp(clamp(at.v, b[2], b[3]) - a / half, b[2], b[3]);
      return;
    }
    const [lo, hi] = this.pitchMax;
    this.pitch = clamp(this.pitch + a, lo, hi);
  }

  // ---------------------------------------------------------------- the walker's place in the frame
  // the frame's (u, v) as a client point (px)
  framePx(u, v) { const r = this.rect; return [r.x + (r.w / 2) * (1 + u), r.y + (r.h / 2) * (1 - v)]; }

  // the walker to this client point (px), as far as the frame lets them
  putAt(x, y) {
    const r = this.rect, at = this.at[this.mode];
    if (!at) return;
    const b = this.bounds(this.mode);
    at.u = clamp((x - r.x) / (r.w / 2) - 1, b[0], b[1]);
    at.v = clamp(1 - (y - r.y) / (r.h / 2), b[2], b[3]);
  }

  // how far the walker may go in the frame now [u least, most, v least, most]: AT_MAX and AT_V, and their face inside
  // the frame (this.lim, from the last frame drawn). A face too big for the frame: as near the middle as it can be
  bounds(mode) {
    const [v0, v1] = AT_V[mode], l = this.lim[mode], b = [-AT_MAX, AT_MAX, v0, v1];
    if (!l) return b;
    const o = [Math.max(b[0], l[0]), Math.min(b[1], l[1]), Math.max(b[2], l[2]), Math.min(b[3], l[3])];
    for (const i of [0, 2]) if (o[i] > o[i + 1]) o[i] = o[i + 1] = clamp((l[i] + l[i + 1]) / 2, b[i], b[i + 1]);
    return o;
  }

  // where the walker is drawn in the frame: where they were put, inside the bounds as they are now (a zoom in brings
  // them in, a zoom out back where they were)
  placed(mode) {
    const at = this.at[mode], b = this.bounds(mode);
    return [clamp(at.u, b[0], b[1]), clamp(at.v, b[2], b[3])];
  }

  // the client point on the walker (their box on the screen, the selfie their face)?
  overMe(x, y) {
    const b = this.hb;
    return this.mode !== 'eye' && !this.reviewing && !!b && x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
  }

  // the way to look from C [yaw, pitch] that brings the point A to the client point (x, y): the ray through (x, y),
  // in the camera's own terms, turned onto the line from C to A
  aimAt(C, A, x, y) {
    const cam = this.camera, t = Math.tan(cam.fov / DEG / 2);
    const rx = ((x / innerWidth) * 2 - 1) * t * cam.aspect, ry = (1 - (y / innerHeight) * 2) * t;
    const dx = A.x - C.x, dy = A.y - C.y, dz = A.z - C.z, d = Math.hypot(dx, dy, dz) || 1;
    // (the ray's height over the ground's plane: ry cos p + sin p = |ray| dy / d)
    const s = clamp((Math.hypot(rx, ry, 1) * dy) / d / Math.hypot(1, ry), -1, 1);
    const pitch = clamp(Math.asin(s) - Math.atan(ry), -1.4, 1.4);
    // (the camera's right is its yaw less a quarter turn)
    const yaw = Math.atan2(dx, dz) + Math.atan2(rx, Math.cos(pitch) - ry * Math.sin(pitch));
    return [yaw, pitch];
  }

  // a world point seen from C looking (yaw, pitch), as a client point (px); null behind the camera
  toPx(C, yaw, pitch, X, Y, Z) {
    const cam = this.camera, t = Math.tan(cam.fov / DEG / 2);
    const cp = Math.cos(pitch), sp = Math.sin(pitch), sy = Math.sin(yaw), cy = Math.cos(yaw);
    const vx = X - C.x, vy = Y - C.y, vz = Z - C.z;
    const z = vx * sy * cp + vy * sp + vz * cy * cp;
    if (z < 0.05) return null;
    const x = -vx * cy + vz * sy, y = -vx * sy * sp + vy * cp - vz * cy * sp;
    return [((x / z / (t * cam.aspect) + 1) / 2) * innerWidth, ((1 - y / z / t) / 2) * innerHeight];
  }

  // the walker's box on the screen (a drag on it moves them) and the focus mark on their face: the selfie the head
  // alone (the body fills the frame's foot), the friend the whole walker from the feet to the crown. (ax, ay): the
  // point aimed at, where it is drawn (px): this.lim, the place for it that keeps the face inside the frame
  // (the face's middle: the nose, FACE under player.eyeH, which stands over the model's eyes)
  markMe(C, yaw, pitch, ax, ay) {
    const p = this.player.pos, mid = p.y + this.player.eyeH - FACE, r = this.rect, H = innerHeight;
    const t = Math.tan(this.camera.fov / DEG / 2), pxAt = (m, d) => ((m / Math.max(d, 0.1)) / t) * (H / 2);
    const face = this.toPx(C, yaw, pitch, p.x, mid, p.z), f = this.el.focus;
    if (!face) { this.hb = null; this.lim[this.mode] = null; f.style.cssText = ''; return; }
    const d = Math.hypot(p.x - C.x, mid - C.y, p.z - C.z), m = (k) => pxAt(k, d);
    if (this.mode === 'selfie') this.hb = { x0: face[0] - m(0.14), x1: face[0] + m(0.14), y0: face[1] - m(0.22), y1: face[1] + m(0.12) };
    else {
      const top = this.toPx(C, yaw, pitch, p.x, mid + 0.25, p.z) ?? face, foot = this.toPx(C, yaw, pitch, p.x, p.y, p.z) ?? face;
      const w = Math.max(30, m(0.32) + 10), x = (top[0] + foot[0]) / 2;
      this.hb = { x0: x - w, x1: x + w, y0: top[1] - 12, y1: Math.max(foot[1] + 12, top[1] + 60) };
    }
    // the face's box (brows to chin, a little over) from the point aimed at: how far that may go each way
    const fw = m(0.17) / 2 + 6, fh = m(0.21) / 2 + 6, hw = r.w / 2, hh = r.h / 2;
    const L = face[0] - fw - ax, R = face[0] + fw - ax, T = face[1] - fh - ay, B = face[1] + fh - ay;
    this.lim[this.mode] = [-1 - L / hw, 1 - R / hw, -1 + B / hh, 1 + T / hh];
    // (the mark as big as the face, inside the frame)
    const w = clamp(m(0.17), 30, 210), h = clamp(m(0.21), 34, 260);
    const x = clamp(face[0] - r.x, w / 2, r.w - w / 2), y = clamp(face[1] - r.y, h / 2, r.h - h / 2);
    Object.assign(f.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
  }

  spread() {
    const [a, b] = [...this.ptrs.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  // ---------------------------------------------------------------- open / close
  toggle() { if (this.on) this.close(); else this.open(); }

  open() {
    if (this.on) return;
    if (!this.canOpen()) return;
    this.build();
    const pl = this.player, cam = this.camera;
    this.on = true;
    this.onOpen?.();
    pl.speed = 0;
    // the camera starts the way the view looked, level
    const d = cam.getWorldDirection(cam.position.clone());
    this.yaw = Math.atan2(d.x, d.z);
    this.pitch = 0;
    for (const at of Object.values(this.at)) { at.u = 0; at.v = 0; }
    this.lim = { selfie: null, friend: null };
    this.fov0 = cam.fov;
    this.fpT0 = pl.cam.fpT;
    this.root.hidden = false;
    this.setMode(this.mode, true);
    document.body.classList.add('digicam');
    this.el.place.textContent = this.place(pl.x, pl.y);
    this.el.stamp.textContent = this.date();
    this.sync();
    this.layout();
    this.update(0);
  }

  close() {
    if (!this.on) return;
    if (this.reviewing) this.closeReview();
    const pl = this.player, cam = this.camera;
    this.on = false;
    this.want = false;
    this.ptrs.clear();
    this.held.clear();
    this.btnHold = null;
    this.grab = null;
    this.hb = null;
    this.root.classList.remove('dc-moving', 'dc-over');
    this.cd = -1;
    this.el.cd.hidden = true;
    this.people.clear();
    this.people.holderId = null;
    this.root.hidden = true;
    document.body.classList.remove('digicam');
    cam.fov = this.fov0;
    cam.updateProjectionMatrix();
    // the walker turns to where the camera looked; the view goes on from the eyes (first person) or comes back out
    // behind them
    // (in the photo themselves: they stay facing where they faced the camera)
    pl.camOverride = null;
    pl.hideBody = false;
    if (this.mode === 'eye') { pl.heading = this.yaw; pl.actor.holder.rotation.y = this.yaw; }
    pl.cam.orbit = 0;
    pl.cam.lift = 0;
    pl.cam.eyeY = null;
    if (pl.fpv) pl.cam.fp = 1;
    pl.cam.fpT = this.fpT0;
    this.onClose?.();
  }

  // ---------------------------------------------------------------- the viewfinder
  // the frame: the largest 4:3 (or 3:4) box beside the buttons (a column on the right; a row under it on a tall screen)
  layout() {
    const W = innerWidth, H = innerHeight, upright = H > W * 1.05;
    // (the safe area's insets: a probe padded by them, since the custom properties hold env() unresolved)
    const cs = getComputedStyle(this.el.safe), px = (v) => parseFloat(v) || 0;
    const st = px(cs.paddingTop), sb = px(cs.paddingBottom), sl = px(cs.paddingLeft), sr = px(cs.paddingRight);
    this.root.classList.toggle('upright', upright);
    const a = this.tall ? 3 / 4 : 4 / 3, m = 14;
    let x0 = sl + m, y0 = st + m, x1 = W - sr - m, y1 = H - sb - m;
    // (the buttons: the camera's on the right and the people's on the left; on a tall screen rows under and over)
    if (upright) { y1 -= 132; y0 += 58; } else { x1 -= 96; x0 += 104; }
    const aw = x1 - x0, ah = y1 - y0;
    const w = Math.min(aw, ah * a), h = w / a;
    const r = this.rect = { x: x0 + (aw - w) / 2, y: y0 + (ah - h) / 2, w, h };
    Object.assign(this.el.frame.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${w}px`, height: `${h}px` });
    this.el.frame.style.setProperty('--fs', `${Math.max(14, Math.round(Math.min(w, h) * 0.05))}px`);
  }

  // the camera's vertical field for the lens f: the frame's upright side (24 mm, upright 36) seen through f mm,
  // spread over the whole screen (the frame is a part of it)
  fov() {
    const side = this.tall ? SIDE_L : SIDE_S;
    const t = (side / 2) / this.f / (this.rect.h / innerHeight);
    return 2 * Math.atan(t) * DEG;
  }
  radPerPx() { return (Math.tan(this.camera.fov / DEG / 2) * 2 / innerHeight) * 1.1; }

  zoomBy(k) { const [lo, hi] = LENS[this.mode]; this.f = clamp(this.f * k, lo, hi); this.sync(); }

  // who holds the camera. The view keeps the way it looked: the selfie and the friend turn the walker to it, so what
  // was before the eyes is behind them in the photo
  setMode(mode, quiet = false) {
    const pl = this.player, was = this.mode;
    this.mode = mode;
    pl.hideBody = mode === 'eye';
    if (mode === 'selfie') this.pitch = -0.22;
    else if (mode === 'eye' && was !== 'eye') this.pitch = 0;
    if (mode === 'friend') this.people.holderId = this.people.photographer(); else this.people.holderId = null;
    if (mode === 'eye') { this.hb = null; this.el.focus.style.cssText = ''; this.root.classList.remove('dc-over'); }
    if (mode === 'eye') this.people.anchor = null;      // (the row comes before the eyes again)
    this.people.setHero(mode !== 'eye');
    this.el.place.textContent = this.place(pl.x, pl.y) + (mode === 'friend' && this.people.holderId ? ` · ${iga(HERO[this.people.holderId].name)} 찍는 중` : mode === 'selfie' ? ' · 셀카' : '');
    this.sync();
    if (quiet) return;
    if (mode === 'friend') this.toast(`${this.people.holderId ? HERO[this.people.holderId].name : '친구'}에게 카메라를 맡겼어요 · 끌면 친구가 둘레를 돌고, 나를 끌면 사진 속 내 자리가 바뀌어요`, 3800);
    else if (mode === 'selfie') this.toast('셀카 · 끌면 카메라를 든 팔이 돌아가며 뒤 배경이 바뀌고, 얼굴을 끌면 사진 속 얼굴 자리가 바뀌어요', 3800);
    else this.toast('내 눈으로 찍어요', 1800);
  }

  addFriend() {
    if (this.people.count >= MAX_FRIENDS) { this.toast(`친구는 ${MAX_FRIENDS}명까지 함께 찍을 수 있어요`); return; }
    if (this.mode === 'eye') this.people.placeAhead(this.camPos, this.yaw);      // (the row: where the eyes look now)
    const name = this.people.add();
    if (!name) return;
    this.toast(this.mode === 'eye' ? `${iga(name)} 보는 쪽 앞에 섰어요` : `${iga(name)} 옆에 섰어요`, 2200);
    this.sync();
  }

  delFriend() { const name = this.people.remove(); if (name) this.toast(`${iga(name)} 갔어요`, 1600); this.sync(); }

  sync() {
    const e = this.el;
    e.zoom.textContent = `${Math.round(this.f)} mm`;
    e.frame.classList.toggle('grid', this.grid);
    e.frame.classList.toggle('stamped', this.stamp);
    e.tall.textContent = this.tall ? '가로' : '세로';
    e.grid.classList.toggle('on', this.grid);
    e.stampBtn.classList.toggle('on', this.stamp);
    e.mode.textContent = MODE_NAME[this.mode];
    e.pose.textContent = POSES.find((q) => q.id === this.people.pose).name;
    e.fadd.textContent = this.people.count ? `친구 ＋ (${this.people.count})` : '친구 ＋';
    e.fadd.disabled = this.people.count >= MAX_FRIENDS;
    e.fdel.disabled = !this.people.count;
    e.dist.hidden = this.mode !== 'friend';
    if (this.keysMode !== this.mode) {
      this.keysMode = this.mode;
      e.keysPc.innerHTML = KEYS_PC[this.mode];
      e.keysTouch.textContent = KEYS_TOUCH[this.mode];
    }
    const [lo, hi] = LENS[this.mode];
    e.bar.style.width = `${(100 * Math.log(this.f / lo)) / Math.log(hi / lo)}%`;
    const n = this.photos.length;
    e.count.textContent = n ? `${n}장` : '';
    e.thumb.hidden = !n;
    if (n) { e.thumbImg.src = this.photos[n - 1].url; e.thumbN.textContent = n; }
  }

  act(what) {
    switch (what) {
      case 'mode': this.setMode(MODES[(MODES.indexOf(this.mode) + 1) % MODES.length]); break;
      case 'fadd': this.addFriend(); break;
      case 'fdel': this.delFriend(); break;
      case 'pose': this.people.nextPose(); this.sync(); break;
      case 'tall': this.tall = !this.tall; this.layout(); this.sync(); break;
      case 'grid': this.grid = !this.grid; this.sync(); break;
      case 'stamp': this.stamp = !this.stamp; this.sync(); break;
      case 'close': this.close(); break;
      case 'prev': this.review(this.shown - 1); break;
      case 'next': this.review(this.shown + 1); break;
      case 'del': this.remove(); break;
      case 'share': this.share(); break;
      case 'back': this.closeReview(); break;
      default:
    }
  }

  // (the camera's listener comes before main.js's: a key it takes goes no further, so the Esc that puts it away does
  // not also open the menu)
  onKey(e) {
    if (e.code === 'KeyP' && !e.repeat && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) {
      if (this.on) { e.preventDefault(); e.stopImmediatePropagation(); this.close(); return; }
      if (this.canOpen()) { e.preventDefault(); e.stopImmediatePropagation(); this.open(); }
      return;
    }
    if (!this.on) return;
    e.stopImmediatePropagation();
    if (/Arrow|Space|Page(Up|Down)/.test(e.code)) e.preventDefault();
    if (this.reviewing) {
      if (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space') this.closeReview();
      else if (e.code === 'ArrowLeft') this.review(this.shown - 1);
      else if (e.code === 'ArrowRight') this.review(this.shown + 1);
      else if (e.code === 'Delete' || e.code === 'Backspace') this.remove();
      return;
    }
    this.held.add(e.code);
    if (e.repeat) return;
    if (e.code === 'Space' || e.code === 'Enter') this.shoot();
    else if (e.code === 'Escape') this.close();
    else if (e.code === 'KeyR') this.act('tall');
    else if (e.code === 'KeyG') this.act('grid');
    else if (e.code === 'KeyT') this.act('stamp');
    else if (e.code === 'KeyC') this.act('mode');
    else if (e.code === 'KeyN') { if (e.shiftKey) this.delFriend(); else this.addFriend(); }
    else if (e.code === 'KeyO') this.act('pose');
    else this.passKey?.(e);
  }

  // every frame, before the walker's update: where the camera is and the way it looks, and the walker turned to it
  update(dt) {
    if (!this.on) return;
    const pl = this.player, cam = this.camera, k = this.held, mode = this.mode;
    if (!this.reviewing && dt) {
      const turn = TURN * (this.camera.fov / 66) * dt * (mode === 'eye' ? 1 : 1.6);
      const l = k.has('ArrowLeft') || k.has('KeyA'), r = k.has('ArrowRight') || k.has('KeyD');
      const u = k.has('ArrowUp') || k.has('KeyW') || k.has('PageUp'), d = k.has('ArrowDown') || k.has('KeyS') || k.has('PageDown');
      const at = this.at[mode];
      if (at && (k.has('ShiftLeft') || k.has('ShiftRight'))) {
        // (Shift: the walker moves in the frame instead)
        const b = this.bounds(mode), [u0, v0] = this.placed(mode);
        at.u = clamp(u0 + (r - l) * AT_KEY * dt, b[0], b[1]);
        at.v = clamp(v0 + (u - d) * AT_KEY * dt, b[2], b[3]);
      } else {
        this.yaw += (l - r) * turn;
        if (u !== d) this.tilt((u - d) * turn);
      }
      const b = this.btnHold;
      const z = (k.has('KeyX') || k.has('Equal') || k.has('NumpadAdd') || b === 'in' ? 1 : 0) - (k.has('KeyZ') || k.has('Minus') || k.has('NumpadSubtract') || b === 'out' ? 1 : 0);
      if (z) this.zoomBy(Math.exp(z * 0.9 * dt));
      const s = (k.has('KeyE') || b === 'far' ? 1 : 0) - (k.has('KeyQ') || b === 'near' ? 1 : 0);
      if (s && mode === 'friend') this.dist = clamp(this.dist * Math.exp(s * 0.7 * dt), DIST[0], DIST[1]);
    }
    this.yaw = wrapAngle(this.yaw);
    const date = this.date();          // (the season changed with 1 - 4: the stamp shown goes with it)
    if (this.el.stamp.textContent !== date) this.el.stamp.textContent = date;
    pl.speed = 0;
    const p = pl.pos, C = this.camPos, o = pl.camOverride ||= { pos: cam.position.clone(), look: cam.position.clone(), k: 1 };
    const fov = this.fov();
    if (Math.abs(cam.fov - fov) > 1e-3) { cam.fov = fov; cam.updateProjectionMatrix(); }
    let pitch = this.pitch, yaw = this.yaw;
    if (mode === 'eye') {
      // (a hand's width ahead of the eyes: the hair and the face's front out of the near plane)
      const cp = Math.cos(pitch);
      C.x = p.x + Math.sin(this.yaw) * cp * 0.12; C.y = p.y + pl.eyeH; C.z = p.z + Math.cos(this.yaw) * cp * 0.12;
    } else if (mode === 'selfie') {
      // held out at arm's length before the face (a little farther with friends in it), looking back at it
      const cp = Math.cos(pitch), R = ARM + 0.08 * Math.min(3, this.people.count);
      const fx = p.x, fy = p.y + pl.eyeH - 0.04, fz = p.z;
      C.x = fx - Math.sin(this.yaw) * cp * R; C.y = fy - Math.sin(pitch) * R; C.z = fz - Math.cos(this.yaw) * cp * R;
      // the right hand just behind the camera (out of the photo), the walker turned so that it is held to their right
      const H = this.hold;
      H.x = C.x - Math.sin(this.yaw) * cp * 0.07; H.y = C.y - Math.sin(pitch) * 0.07; H.z = C.z - Math.cos(this.yaw) * cp * 0.07;
      pl.heading = Math.atan2(C.x - p.x, C.z - p.z) + ARM_TURN;
      // the camera turned in the hand so that the face comes where it was put in the frame
      [yaw, pitch] = this.aimAt(C, { x: fx, y: fy, z: fz }, ...this.framePx(...this.placed('selfie')));
    } else {
      // a friend this far off, at their eye height over the ground there (nearer where a wall is in the way), aiming
      // at the walker
      const sx = Math.sin(this.yaw), sz = Math.cos(this.yaw);
      let D = this.dist;
      while (D > 1.2 && this.inside(p.x - sx * D, -(p.z - sz * D))) D -= 0.25;
      C.x = p.x - sx * D; C.z = p.z - sz * D;
      C.y = this.groundAt(C.x, -C.z) + FRIEND_EYE;
      pl.heading = Math.atan2(C.x - p.x, C.z - p.z);
      // aimed so that the walker (AIM_Y up) comes where they were put in the frame
      [yaw, pitch] = this.aimAt(C, { x: p.x, y: p.y + AIM_Y, z: p.z }, ...this.framePx(...this.placed('friend')));
    }
    const cp = Math.cos(pitch);
    o.pos.set(C.x, C.y, C.z);
    o.look.set(C.x + Math.sin(yaw) * cp * 10, C.y + Math.sin(pitch) * 10, C.z + Math.cos(yaw) * cp * 10);
    o.k = 1;
    if (mode !== 'eye') this.markMe(C, yaw, pitch, ...this.framePx(...this.placed(mode)));
    // the count before a shot with people in it
    if (this.cd >= 0 && dt) {
      const t0 = this.cd, t = this.cd += dt, e = this.el.cd;
      if (t0 < COUNT_T[0] && t >= COUNT_T[0]) { e.textContent = '둘'; this.sound?.cue('beep'); }
      if (t0 < COUNT_T[1] && t >= COUNT_T[1]) { e.textContent = '셋!'; this.sound?.cue('beep'); }
      if (t0 < COUNT_T[0] && t >= COUNT_T[0] - 0.1) this.people.smile(this.mode !== 'eye');
      if (t >= COUNT_T[2]) { this.cd = -1; e.hidden = true; this.snap(); }
    }
  }

  // after the walker's update (their clip has run): the friends where they stand, everybody's pose
  afterUpdate(dt) {
    if (this.on) this.people.update(dt, this.mode, this.camPos, this.hold);
  }

  // ---------------------------------------------------------------- the shot
  // with people in the photo: 「하나 · 둘 · 셋!」 first (they smile from 「둘」); else at once
  shoot() {
    if (!this.on || this.reviewing || this.want || this.cd >= 0) return;
    if (this.mode !== 'eye' || this.people.count) {
      this.cd = 0;
      const e = this.el.cd;
      e.textContent = '하나';
      e.hidden = false;
      this.sound?.cue('beep');
      return;
    }
    this.snap();
  }

  snap() {
    this.want = true;
    this.sound?.shutter();
    const f = this.el.flash;
    f.classList.remove('go');
    void f.offsetWidth;
    f.classList.add('go');
  }

  // right after the frame is drawn (main.js frame): the canvas's picture inside the viewfinder, to a JPEG
  afterDraw() {
    if (!this.want) return;
    this.want = false;
    const c = this.canvas, b = c.getBoundingClientRect(), r = this.rect;
    const sx = c.width / b.width, sy = c.height / b.height;
    const x = Math.max(0, Math.round((r.x - b.left) * sx)), y = Math.max(0, Math.round((r.y - b.top) * sy));
    const w = Math.min(c.width - x, Math.round(r.w * sx)), h = Math.min(c.height - y, Math.round(r.h * sy));
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    const g = out.getContext('2d');
    g.drawImage(c, x, y, w, h, 0, 0, w, h);
    if (this.stamp) drawStamp(g, w, h, this.date());
    const place = this.place(this.player.x, this.player.y), date = this.date();
    const n = ++this.count;
    const name = `신촌1997_${fileDate(date)}_${place.replace(/[\s·/\\:*?"<>|]+/g, '')}_${String(n).padStart(2, '0')}.jpg`;
    out.toBlob((blob) => {
      if (!blob) { this.toast('사진을 만들지 못했어요'); return; }
      this.photos.push({ url: URL.createObjectURL(blob), blob, name, w, h, place, date, f: Math.round(this.f) });
      while (this.photos.length > KEEP) URL.revokeObjectURL(this.photos.shift().url);
      this.sync();
      const t = this.el.thumb;
      t.classList.remove('pop');
      void t.offsetWidth;
      t.classList.add('pop');
    }, 'image/jpeg', 0.92);
  }

  // ---------------------------------------------------------------- the photos taken
  review(i) {
    const n = this.photos.length;
    if (!n) { this.closeReview(); return; }
    i = (i + n) % n;
    this.shown = i;
    const p = this.photos[i], e = this.el;
    e.review.hidden = false;
    this.root.classList.add('reviewing');
    e.rimg.src = p.url;
    e.rcap.textContent = `${i + 1} / ${n} · ${p.place} · ${p.f} mm · ${p.w} × ${p.h}`;
    e.down.href = p.url;
    e.down.download = p.name;
    for (const s of ['[data-act=prev]', '[data-act=next]']) this.root.querySelector(s).disabled = n < 2;
  }

  closeReview() {
    this.shown = -1;
    if (!this.el) return;
    this.el.review.hidden = true;
    this.root.classList.remove('reviewing');
  }

  remove() {
    if (!this.reviewing) return;
    const [p] = this.photos.splice(this.shown, 1);
    URL.revokeObjectURL(p.url);
    this.sync();
    if (this.photos.length) this.review(Math.min(this.shown, this.photos.length - 1));
    else this.closeReview();
  }

  async share() {
    const p = this.photos[this.shown];
    if (!p) return;
    const file = new File([p.blob], p.name, { type: 'image/jpeg' });
    if (!navigator.canShare?.({ files: [file] })) { this.toast('이 브라우저에서는 보낼 수 없어요 · 내려받기를 눌러요'); return; }
    try { await navigator.share({ files: [file], title: '신촌 캠퍼스 1997' }); } catch { /* cancelled */ }
  }
}

// the date in the corner, as the cameras of the day printed it: orange seven-segment-like figures with a glow
function drawStamp(g, w, h, text) {
  const s = Math.max(14, Math.round(Math.min(w, h) * 0.05));
  g.save();
  g.font = `700 ${s}px "DSEG7 Classic", "Courier New", ui-monospace, monospace`;
  g.textAlign = 'right';
  g.textBaseline = 'alphabetic';
  const x = w - s * 1.1, y = h - s * 0.9;
  g.shadowColor = 'rgba(255, 120, 20, .85)';
  g.shadowBlur = s * 0.35;
  g.fillStyle = '#ffa12e';
  g.fillText(text, x, y);
  g.shadowBlur = 0;
  g.fillStyle = '#ffb44f';
  g.fillText(text, x, y);
  g.restore();
}
