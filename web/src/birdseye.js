// 캠퍼스 둘러보기 (bird's-eye tour), in the manner of sim-office's "Look around town" (office/engine/camera.js tour):
// the camera circles a point you move over the campus, from high above down to street level.
//   ↑↓ / W S  forward and back       ← → / A D  turn            Q E  sideways
//   Z X / wheel  closer and farther   R F  higher and lower (tilt)  Shift  faster
//   Space  slow circling on/off       T  season                  Y  1997 film look        Esc / B  back
//   mouse: drag = look round (turn & tilt), right-drag / Ctrl-drag = slide over the ground, double-click = fly there
//   touch: one finger slides, two fingers pinch-zoom and twist; the bar's buttons do the rest
// Landmark pins float over the buildings; picking one flies there and offers "여기서 걷기" / "추억 보기".
// 안내 비행 (guided flight: the title card's 「날아서 둘러보기」, ./play.html?tour, the bar's 「안내 비행」): the landmarks in
// GUIDE's order, flown to one by one and circled slowly for DWELL seconds under a card with the place's name and the
// first words of its memory. ◀ ▶ step; a drag, a key, the wheel or a bar button holds it there (「계속」 flies back to
// the place it was at); a pin, 「안내 끝」, 「여기서 걷기」 end it.
// Campus frame: x = east, y = north; three.js: (x, h, -y).
import * as THREE from 'three';
import { clamp, wrapAngle } from './util.js';

// where the point the camera circles may go: the whole detailed ground (main.js passes the near grid and its patches:
// 신촌 로터리 to the south), not the walk's limits; the camera itself may hang past it
const BOUNDS = { x0: -800, x1: 800, y0: -800, y1: 800 };
const DIST = [6, 1400], PITCH = [0.04, 1.5];
// the guided flight's way: 정문 up 백양로, round the halls in the middle, up to 상대신관, then east (the landmark ids of
// campus.json; 학생회관 앞 게시판, the game's own board, left out)
const GUIDE = ['gate', 'baekyangro', 'engineering', 'hwalcheon', 'centennial', 'eagle', 'mad_tree', 'yongjae_statue',
  'library', 'science', 'union', 'chapel', 'music_stair', 'music', 'auditorium', 'yongjae', 'oesol', 'amphitheater', 'underwood',
  'underwood_statue', 'humanities', 'yeonhui', 'daewoo', 'muak', 'kli', 'nursing', 'dental', 'alumni', 'medicine'];
// stops that are no memory place of their own (no pin, no card): what the guided flight's card says of them
// (언더우드 동상: campus.json statues.underwood_statue; reference/고증/4.2, 연세춘추 2022-05-08)
const GUIDE_EXTRA = [
  { id: 'underwood_statue', name: '언더우드 동상', pos: [49.8, 198.2], r: 6,
    text: '1955년 4월 22일 언더우드관 앞 정원에 세운 세 번째 언더우드 동상. 1928년의 첫 동상은 1942년 일제가 떼어 갔고, 1948년에 다시 세운 둘째는 한국전쟁 때 부서졌다. 기단은 첫 동상 때부터 그 자리 그대로다.' },
  // the halls (campus.json markers; years from reference/고증/3.1.1, 무악학사 3.21)
  { id: 'science', name: '과학관', pos: [-279.2, 10.5], r: 30,
    text: '1984년 6월 준공한 지하 1층 · 지상 6층의 과학관. 동쪽 날개 지붕 위에 천문대 돔이 있다.' },
  { id: 'humanities', name: '인문관', pos: [-92.8, 264.0], r: 22,
    text: '1981년 5월 착공해 1982년 3월 완공한 지하 1층 · 지상 6층의 인문관.' },
  { id: 'music', name: '음악대학', pos: [200, 0], r: 30,
    text: '1982년 12월의 구관과 1991년 4월의 신관, 둘 다 지하 1층 · 지상 4층인 음악대학.' },
  { id: 'nursing', name: '간호대학', pos: [348.8, -35.0], r: 18,
    text: '1994년 5월 기공한 간호대학. 1996년 11월에도 짓던 중이었고, 1997년 7월 항공사진에는 건물이 서 있다.' },
  { id: 'dental', name: '치과대학', pos: [384.7, -60.7], r: 20,
    text: '1971년 8월에 지은 치과대학. 남서쪽 곁에는 1995년 12월 봉헌한 지하 2층 · 지상 7층의 치과대학병원이 선다.' },
  { id: 'medicine', name: '의과대학', pos: [140.5, -333.8], r: 30,
    text: '1962년 6월 준공한 의과대학 본관과, 성산로를 따라 길게 선 1973년의 신관.' },
  { id: 'muak', name: '무악학사', pos: [135, 1180], r: 40,
    text: '1989년 11월의 1학사와 1993년 8월의 2학사가 있던 기숙사. 1997년 7월에는 남쪽에서 3 · 4학사를 짓고 있었다(1998년 준공).' },
];
// a place's view where its radius alone frames it badly: dist (m), pitch (rad), lift (m: aim above the ground), yaw
// (the side it is seen from: the hall's front, not the way flown, where that way would hang the camera over another
// roof), at (the point circled, where the place's pin stands off the thing: by an entrance, in front of a statue);
// spin (rad/s: the circling while there) and dwell (s) where a place is worth a longer, faster look round, or a slower
// one under the crowns
const GUIDE_VIEW = {
  gate: { dist: 80, pitch: 0.3, yaw: 0.24 },
  // 독수리상: as in the trailer (tools/trailer/intro_segments.js 'eagle'): 14 m out, level with the eagle on its column
  // (10 m up), circled half round
  eagle: { dist: 17.2, pitch: 0.62, lift: 9.8, spin: 0.24, dwell: 13 },
  library: { at: [-80, -32], dist: 80, pitch: 0.4, yaw: -1.2 },        // the arched front, east
  chapel: { at: [90, -74], dist: 60, pitch: 0.45, yaw: 0 },             // the front and its stair, south
  auditorium: { at: [72, 36], dist: 75, pitch: 0.42, yaw: 1.2 },        // the front, west
  yongjae: { at: [88, 118], dist: 65, pitch: 0.42, yaw: 1.57 },         // the tower and the garden, west
  kli: { at: [486, 149], dist: 80, pitch: 0.4, yaw: 0.8 },
  underwood: { dist: 70 },
  alumni: { dist: 70, pitch: 0.5 },
  // statues (campus.json statues): from in front, near the ground
  yongjae_statue: { at: [-38.26, -27.34], dist: 13, pitch: 0.3, yaw: 0.26, lift: 3 },
  // 언더우드 동상 (looks south, 194°): as in the trailer ('statue'), about 9 m out and 5 m up, a quarter round
  underwood_statue: { dist: 10.3, pitch: 0.5, yaw: 0.24, lift: 2, spin: 0.15, dwell: 11 },
  // 과학관: the observatory's dome (its rim 82 m, 31.5 m over the ground there) from the east, 35 m out and 12 m over
  // it, the east wing's end under it
  science: { at: [-224.7, 19.2], dist: 55.4, pitch: 0.888, yaw: -1.3, lift: 36.9 },
  humanities: { at: [-90, 268], dist: 75, pitch: 0.42, yaw: -0.5 },
  music: { dist: 95, pitch: 0.45, yaw: 0 },
  nursing: { dist: 65, pitch: 0.5, yaw: 3.14 },
  dental: { dist: 70, pitch: 0.5, yaw: -0.8 },
  medicine: { at: [140, -334], dist: 90, pitch: 0.55, yaw: 1.9 },     // the long main block, from the west-north-west
  muak: { dist: 95, pitch: 0.45, yaw: 0 },
  oesol: { at: [104, 170], dist: 6.5, pitch: 0.22, yaw: 1.309, lift: -1.1, spin: 0.04 },
  // 음대 계단: from its head, down the flight (campus.json music_stair); under the crowns, so hardly turned
  music_stair: { at: [96, -7], dist: 22, pitch: 0.6, yaw: -1.36, spin: 0.03 },
  mad_tree: { dist: 34, pitch: 0.42, lift: 6 },
};
const DWELL = 9;                    // s at each place
const smoother = (u) => u * u * u * (u * (u * 6 - 15) + 10);
const lerp = (a, b, u) => a + (b - a) * u;

export class BirdsEye {
  // onGuideTo(x, y): a promise while the halls there are still coming (chunks.ensure), or null; held(): true while
  // something else is open over the view (the memory card): the guided flight waits
  constructor({ camera, dom, landmarks, markers = [], heightAt, groundAt = heightAt, surfaceAt, pickGround, bounds = BOUNDS, onWalkHere, onMemory, onAction, onGuideTo, held }) {
    Object.assign(this, { camera, dom, heightAt, groundAt, surfaceAt, pickGround, bounds, onWalkHere, onMemory, onAction, onGuideTo, isHeld: held });
    this.stops = GUIDE.map((id) => landmarks.find((l) => l.id === id) || GUIDE_EXTRA.find((l) => l.id === id)).filter(Boolean);
    this.guide = null;              // the guided flight under way: { i, phase: 'fly' | 'stay', t, T, from, to, arc, ready, hold }
    this.card = document.getElementById('guidecard');
    this.active = false;
    this.cur = { x: 0, y: -60, dist: 600, yaw: 0, pitch: 0.9, lift: 0 };    // lift: aim above the ground (statues)
    this.goal = { ...this.cur };
    this.auto = true;
    this.baseFov = camera.fov;                 // the preset views below narrow it; everything else goes back to this
    this.fovGoal = camera.fov;
    this.keys = new Set();
    this.focus = new THREE.Vector3();          // ground point at the view centre (tree LOD / shadows / crowd)
    this.selected = null;
    this.player = null;                        // {x, y} of the walker, or null on the title screen
    this._v = new THREE.Vector3();

    // ---------------------------------------------------------------- DOM: pins, selected place, tour bar
    this.layer = document.getElementById('birdpins');
    this.bar = document.getElementById('birdbar');
    this.tourbar = document.getElementById('tourbar');
    const pin = (l, cls) => {
      const el = document.createElement('button');
      el.className = cls;
      el.innerHTML = `<span>${l.name}</span>`;
      el.addEventListener('click', (e) => { e.stopPropagation(); this.select(l); });
      this.layer.appendChild(el);
      return el;
    };
    this.pins = [
      ...landmarks.map((l, i) => ({ l, el: pin(l, 'pin'), h: null, prio: l.id === 'events' ? 99 : i })),
      // smaller name tags over the other buildings (campus.markers), placed after the landmarks so they give way
      ...markers.map((l, i) => ({ l, el: pin(l, 'pin bld'), h: l.top + 3, prio: 100 + i, bld: true })),
    ];
    this.me = document.createElement('div');
    this.me.className = 'pin me';
    this.me.innerHTML = '<span>나</span>';
    this.layer.appendChild(this.me);
    this.bar.querySelector('.walk').addEventListener('click', () => {
      if (this.selected) this.onWalkHere(this.selected.pos[0], this.selected.pos[1], this.selected);
    });
    this.bar.querySelector('.memory').addEventListener('click', () => { if (this.selected) this.onMemory(this.selected); });
    this.bar.querySelector('.close').addEventListener('click', () => this.select(null));
    this.card?.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-guide]');
      if (!b) return;
      this.guideDo(b.dataset.guide);
      b.blur();
    });
    // bar buttons: tap = one step; held (tilt / zoom on touch screens) = keep going
    this.held = null;
    this.tourbar.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-tour]');
      if (!b) return;
      this.do(b.dataset.tour);
      b.blur();
    });
    this.tourbar.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('button[data-hold]');
      if (b) this.held = b.dataset.hold;
    });
    addEventListener('pointerup', () => { this.held = null; });
    addEventListener('pointercancel', () => { this.held = null; });

    // ---------------------------------------------------------------- pointer input
    this.pointers = new Map();
    dom.addEventListener('pointerdown', (e) => {
      if (!this.active || e.target !== dom) return;
      const slide = e.pointerType === 'touch' || e.button === 2 || e.ctrlKey;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, slide });
      dom.setPointerCapture(e.pointerId);
      dom.classList.add('grabbing');
    });
    dom.addEventListener('pointermove', (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!this.active || !p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (this.pointers.size === 2) {
        // pinch zoom + twist with two fingers
        const [a, b] = [...this.pointers.values()];
        const before = Math.hypot(a.x - b.x, a.y - b.y), angB = Math.atan2(b.y - a.y, b.x - a.x);
        p.x = e.clientX; p.y = e.clientY;
        const after = Math.hypot(a.x - b.x, a.y - b.y), angA = Math.atan2(b.y - a.y, b.x - a.x);
        if (before > 10 && after > 10) {
          this.goal.dist = clamp(this.goal.dist * before / after, ...DIST);
          this.goal.yaw -= wrapAngle(angA - angB);
        }
      } else if (p.slide) {
        this.slide(-dx, dy);
        p.x = e.clientX; p.y = e.clientY;
      } else {
        // look round: turn and tilt (sim-office's drag)
        this.goal.yaw -= dx * 0.006;
        this.goal.pitch = clamp(this.goal.pitch + dy * 0.004, ...PITCH);
        p.x = e.clientX; p.y = e.clientY;
      }
      if (Math.abs(dx) + Math.abs(dy) > 0) this.stopAuto();
    });
    const up = (e) => { this.pointers.delete(e.pointerId); if (!this.pointers.size) dom.classList.remove('grabbing'); };
    dom.addEventListener('pointerup', up);
    dom.addEventListener('pointercancel', up);
    dom.addEventListener('contextmenu', (e) => { if (this.active) e.preventDefault(); });
    dom.addEventListener('wheel', (e) => {
      if (!this.active) return;
      e.preventDefault();
      this.goal.dist = clamp(this.goal.dist * (e.deltaY > 0 ? 1.12 : 0.89), ...DIST);
      this.stopAuto();
    }, { passive: false });
    dom.addEventListener('dblclick', (e) => {
      if (!this.active) return;
      const r = dom.getBoundingClientRect();
      const hit = this.pickGround(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      if (hit) { this.goal.x = hit[0]; this.goal.y = hit[1]; this.goal.dist = Math.min(this.goal.dist, 200); }
      this.stopAuto();
    });

    // ---------------------------------------------------------------- keys
    addEventListener('keydown', (e) => {
      if (!this.active || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      this.keys.add(e.code);
      if (/Arrow|Space|PageUp|PageDown/.test(e.code)) e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'Space') this.do(this.guide ? 'guide-hold' : 'auto');
      else if (e.code === 'KeyT') this.do('season');
      else if (e.code === 'KeyY') this.do('film');
      else if (/^(Arrow|Key[WASDQEZXRF]$)/.test(e.code)) this.stopAuto();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
  }

  // screen-space slide (pixels) -> campus offset, scaled by the zoom
  slide(px, py) {
    const k = this.goal.dist * 0.0018;
    const s = Math.sin(this.goal.yaw), c = Math.cos(this.goal.yaw);
    // screen right = (cos yaw, -sin yaw), screen up = forward (sin yaw, cos yaw)
    this.goal.x += (px * c + py * s) * k;
    this.goal.y += (-px * s + py * c) * k;
  }

  // leave the fixed photo view: carry on from the same spot as an ordinary orbit view
  release() {
    const k = this.fixed;
    if (!k) return;
    this.fixed = null;
    const dx = k.tx - k.x, dy = k.ty - k.y, hor = Math.hypot(dx, dy);
    const v = { x: k.tx, y: k.ty, dist: clamp(Math.hypot(hor, k.h - k.th), ...DIST), yaw: Math.atan2(dx, dy), pitch: clamp(Math.atan2(k.h - k.th, hor), ...PITCH), lift: 0 };
    Object.assign(this.cur, v);
    Object.assign(this.goal, v);
    this.fovGoal = this.baseFov;
  }

  stopAuto() {
    this.release();
    if (this.guide && !this.guide.hold) { this.guide.hold = true; this.guideCard(); }
    if (this.auto) { this.auto = false; this.labels(); }
  }

  // ---------------------------------------------------------------- 안내 비행 (guided flight)
  // from place i (default: the nearest to the view's centre, or 정문 from far off)
  startGuide(i = null) {
    if (!this.stops.length) return;
    this.release();
    this.select(null);
    this.auto = false;
    if (i === null) {
      const d = this.stops.map((l) => Math.hypot(l.pos[0] - this.goal.x, l.pos[1] - this.goal.y));
      i = Math.min(...d) < 120 ? d.indexOf(Math.min(...d)) : 0;
    }
    this.guide = { i, hold: false };
    this.leg(i);
    this.labels();
  }

  endGuide() {
    if (!this.guide) return;
    this.guide = null;
    this.selected = null;
    this._order = null;
    for (const p of this.pins) p.el.classList.remove('on');
    if (this.card) this.card.hidden = true;
    this.labels();
  }

  guideDo(what) {
    const g = this.guide;
    if (!g) return;
    const l = this.stops[g.i];
    if (what === 'prev') this.leg(Math.max(0, g.i - 1));
    else if (what === 'next') { if (g.i + 1 < this.stops.length) this.leg(g.i + 1); else this.finishGuide(); }
    else if (what === 'hold') { if (g.hold) this.leg(g.i); else { g.hold = true; this.guideCard(); } }
    else if (what === 'memory') { g.hold = true; this.guideCard(); this.onMemory(l); }
    else if (what === 'walk') { this.endGuide(); this.onWalkHere(l.pos[0], l.pos[1], l); }
    else if (what === 'end') { this.endGuide(); this.auto = true; this.labels(); }
  }

  // the view of a place, coming from `from` (the way flown sets the side it is seen from)
  guideView(l, from) {
    const o = GUIDE_VIEW[l.id] || {}, r = l.r || 20, small = r < 10;
    const d = Math.hypot(l.pos[0] - from.x, l.pos[1] - from.y);
    const yaw = o.yaw ?? (d > 30 ? Math.atan2(l.pos[0] - from.x, l.pos[1] - from.y) : from.yaw);
    // (close: a hall about three times its radius off, a small place 30 m; the aim a little below the place, so that it
    // stands in the upper half of the view, clear of the card)
    const dist = o.dist ?? (small ? 30 : clamp(r * 3, 32, 95));
    const [x, y] = o.at || l.pos;
    return { x, y, dist, pitch: o.pitch ?? (small ? 0.5 : 0.45),
      yaw: from.yaw + wrapAngle(yaw - from.yaw), lift: (o.lift ?? 0) - dist * 0.12 };
  }

  // fly to place i: eased, up and over on a long way (the halls there asked for first: onGuideTo)
  leg(i) {
    const g = this.guide, l = this.stops[i];
    const from = { ...this.goal, lift: this.goal.lift || 0 };
    const d = Math.hypot(l.pos[0] - from.x, l.pos[1] - from.y);
    Object.assign(g, { i, phase: 'fly', t: 0, T: clamp(2.5 + d / 45, 3, 11), from, to: this.guideView(l, from), arc: Math.min(260, d * 0.4), hold: false, ready: true });
    const wait = this.onGuideTo?.(l.pos[0], l.pos[1]);
    if (wait) { g.ready = false; const me = g.T; wait.then(() => { if (this.guide === g && g.i === i && g.T === me) g.ready = true; }); }
    this.release();
    this.selected = l;
    this._order = null;
    this.bar.hidden = true;
    for (const p of this.pins) p.el.classList.toggle('on', p.l === l);
    this.guideCard();
  }

  // the last place done: out to the whole campus, circling slowly
  finishGuide() {
    this.endGuide();
    this.do('overview');
    this.auto = true;
    this.labels();
  }

  guideCard() {
    const g = this.guide, c = this.card;
    if (!c) return;
    c.hidden = !g;
    if (!g) return;
    const l = this.stops[g.i];
    c.querySelector('.g-step').textContent = `안내 비행 · ${g.i + 1} / ${this.stops.length}`;
    c.querySelector('.g-name').textContent = l.name;
    // the memory's first sentence (the card has the rest and the photo)
    const t = (l.text || '').match(/^.*?다\.(?=\s|$)/)?.[0] ?? l.text ?? '';
    c.querySelector('.g-text').textContent = t;
    c.querySelector('[data-guide="memory"]').hidden = !l.photo;
    c.querySelector('[data-guide="hold"]').textContent = g.hold ? '계속' : '멈춤';
    c.querySelector('[data-guide="prev"]').disabled = g.i === 0;
    // (clear of the tour bar, however many rows it wraps to on a narrow screen)
    const top = this.tourbar.firstElementChild.getBoundingClientRect().top;
    if (top > 0) c.style.bottom = `${Math.round(innerHeight - top + 10)}px`;
  }

  // one frame of the guided flight: the goal moved along the leg, then circled at the place
  guideStep(dt) {
    const g = this.guide;
    if (!g || g.hold || this.isHeld?.()) return;
    g.t += dt;
    const goal = this.goal;
    if (g.phase === 'fly') {
      const u = Math.min(1, g.t / g.T), e = smoother(u), up = Math.sin(Math.PI * u);
      const { from: a, to: b } = g;
      goal.x = lerp(a.x, b.x, e);
      goal.y = lerp(a.y, b.y, e);
      goal.dist = clamp(lerp(a.dist, b.dist, e) + g.arc * up, ...DIST);
      goal.pitch = clamp(lerp(a.pitch, b.pitch, e) + (g.arc > 60 ? 0.25 * up : 0), ...PITCH);
      goal.yaw = lerp(a.yaw, b.yaw, e);
      goal.lift = lerp(a.lift, b.lift, e);
      if (u >= 1 && g.ready) { g.phase = 'stay'; g.t = 0; }
    } else {
      const o = GUIDE_VIEW[this.stops[g.i].id] || {};
      goal.yaw += dt * (o.spin ?? 0.1);
      if (g.t > (o.dwell ?? DWELL)) {
        if (g.i + 1 < this.stops.length) this.leg(g.i + 1);
        else this.finishGuide();
      }
    }
  }

  // bar buttons and their keys
  do(what) {
    const g = this.goal;
    // (out of the tour: back to the walk or the title card, the 1-minute game, the title card: main.js)
    if (what === 'back' || what === 'shoot') { this.onAction(what); return; }
    // the bar's own folds: 설정 (season · film · auto turn, folded on a phone) and the computer's key help
    if (what === 'more' || what === 'keys') { this.tourbar.classList.toggle(`tb-${what}`); clearTimeout(this._keysT); return; }
    if (what !== 'photo') this.release();
    if (what === 'guide') { if (this.guide) this.endGuide(); else this.startGuide(); return; }
    if (what === 'guide-hold') { this.guideDo('hold'); return; }
    if (what === 'auto') this.auto = !this.auto;
    else if (what === 'season' || what === 'film') this.onAction(what);
    else if (what === 'in') { g.dist = clamp(g.dist * 0.7, ...DIST); this.stopAuto(); }
    else if (what === 'out') { g.dist = clamp(g.dist * 1.4, ...DIST); this.stopAuto(); }
    else if (what === 'up') { g.pitch = clamp(g.pitch + 0.18, ...PITCH); this.stopAuto(); }
    else if (what === 'down') { g.pitch = clamp(g.pitch - 0.18, ...PITCH); this.stopAuto(); }
    else if (what === 'street') {        // drop to eye level over the view centre, looking ahead
      Object.assign(g, { dist: 14, pitch: 0.08, lift: 0 });
      this.fovGoal = this.baseFov;
      this.stopAuto();
    } else if (what === 'overview') {    // the whole campus from high above: 정문 at the foot, 북문 and 무악학사 at the top
      if (this.guide && !this.guide.hold) { this.guide.hold = true; this.guideCard(); }
      Object.assign(g, { x: -20, y: 50, dist: 1000, pitch: 0.87, lift: 0 });
      this.fovGoal = this.baseFov;
    } else if (what === 'photo') {       // the aerial photo of spring 1999 (reference/1997_백양로_항공사진.jpg; reference/고증/2.4-2.7 「찍은 때」): taken ~19 m over the gate with a
      this.stopAuto();                   // normal lens, up 백양로 to 언더우드관 and 대우관 (any other control returns to the orbit view).
      // Camera fitted by least squares to the unchanged halls and to 백양로's carriageway and the eagle where the 1997
      // vertical aerial photos have them (halls within 5 px, the ground within 7 px; issues #82, #83, #162:
      // tools/build_campus.py PHOTO_A)
      this.fixed = { x: -106.87, y: -396.83, h: 44.69, tx: 54.38, ty: 181.1, th: 2.17 };
      this.fovGoal = 33.06;
      this.camera.fov = 33.06;
      this.camera.updateProjectionMatrix();
    }
    this.labels();
  }

  // texts on the bar that show the state (season & film come from the game)
  labels(extra = {}) {
    Object.assign(this, extra);
    const set = (k, t) => { const b = this.tourbar.querySelector(`[data-tour="${k}"]`); if (b) b.textContent = t; };
    set('auto', this.auto ? '자동 회전: 켬' : '자동 회전: 끔');
    set('guide', this.guide ? '안내 끝' : '안내 비행');
    if (this.seasonLabel) set('season', `계절: ${this.seasonLabel}`);
    if (this.filmOn !== undefined) set('film', this.filmOn ? '필름: 켬' : '필름: 끔');
    set('back', this.player ? '걷기로 돌아가기' : '처음 화면으로');
  }

  enter({ x, y, yaw, player, guide = false }) {
    this.active = true;
    this._lift = 0;
    this.player = player;
    this.keys.clear();
    this.pointers.clear();
    this.auto = true;
    this.fixed = null;
    this.fovGoal = this.baseFov;
    if (player) {
      // start just above the walker and climb out
      Object.assign(this.cur, { x, y, dist: 20, yaw, pitch: 0.5, lift: 0 });
      Object.assign(this.goal, { x: x * 0.6 - 20 * 0.4, y: y * 0.6 - 60 * 0.4, dist: 520, yaw, pitch: 0.92, lift: 0 });
    } else {
      // from the title card: over the gate, looking up 백양로 like the 1997 aerial photo, then out
      Object.assign(this.cur, { x: -90, y: -330, dist: 140, yaw: 0.24, pitch: 0.32, lift: 0 });
      Object.assign(this.goal, { x: -45, y: -150, dist: 560, yaw: 0.24, pitch: 0.75, lift: 0 });
    }
    this.layer.hidden = false;
    this.tourbar.hidden = false;
    // the key help shown for the first seconds, then folded under its 「조작법」 button
    this.tourbar.classList.remove('tb-more');
    this.tourbar.classList.add('tb-keys');
    clearTimeout(this._keysT);
    this._keysT = setTimeout(() => this.tourbar.classList.remove('tb-keys'), 8000);
    document.body.classList.add('birds');
    this.select(null);
    this.guide = null;
    if (guide) this.startGuide(player ? null : 0);
    else if (this.card) this.card.hidden = true;
    this.labels();
  }

  exit() {
    this.endGuide();
    this.active = false;
    this.fixed = null;
    this.camera.fov = this.fovGoal = this.baseFov;
    this.camera.near = 0.1;
    this.camera.updateProjectionMatrix();
    this.layer.hidden = true;
    this.bar.hidden = true;
    this.tourbar.hidden = true;
    this.dom.classList.remove('grabbing');
    document.body.classList.remove('birds');
  }

  select(l) {
    if (l) this.endGuide();
    this.selected = l;
    this._order = null;
    this.bar.hidden = !l;
    for (const p of this.pins) p.el.classList.toggle('on', p.l === l);
    if (!l) return;
    this.bar.querySelector('b').textContent = l.name;
    this.bar.querySelector('.memory').hidden = !l.photo;
    this.bar.querySelector('.walk').textContent = this.player ? '여기서 걷기' : '여기서 걷기 시작';
    // (clear of the tour bar, however many rows it wraps to on a narrow screen)
    const top = this.tourbar.firstElementChild.getBoundingClientRect().top;
    if (top > 0) this.bar.style.bottom = `${Math.round(innerHeight - top + 10)}px`;
    this.goal.x = l.pos[0];
    this.goal.y = l.pos[1];
    this.goal.dist = clamp(this.goal.dist, 90, 210);
    this.goal.pitch = clamp(this.goal.pitch, 0.45, 1.0);
    this.goal.lift = 0;
    this.stopAuto();
  }

  update(dt, player) {
    if (this.fixed) {
      if (this.keys.size || this.held) this.release();
      else {
        const f = this.fixed, c = this.camera;
        c.position.set(f.x, f.h, -f.y);
        c.lookAt(f.tx, f.th, -f.ty);
        if (Math.abs(c.fov - this.fovGoal) > 0.01) { c.fov = this.fovGoal; }
        if (c.near !== 1) c.near = 1;
        c.updateProjectionMatrix();
        c.updateMatrixWorld();
        this.focus.set((f.x + f.tx) / 2, 40, -(f.y + f.ty) / 2);
        if (this.player) { this.player.x = player.x; this.player.y = player.y; }
        this._pins();
        return;
      }
    }
    const g = this.goal, k = this.keys, h = this.held;
    const on = (...codes) => codes.some((c) => k.has(c));
    const fwd = (on('KeyW', 'ArrowUp') ? 1 : 0) - (on('KeyS', 'ArrowDown') ? 1 : 0);
    const turn = (on('KeyA', 'ArrowLeft') ? 1 : 0) - (on('KeyD', 'ArrowRight') ? 1 : 0);
    const side = (on('KeyE') ? 1 : 0) - (on('KeyQ') ? 1 : 0);
    const zoom = (on('KeyX', 'Minus', 'NumpadSubtract', 'PageDown') || h === 'out' ? 1 : 0) - (on('KeyZ', 'Equal', 'NumpadAdd', 'PageUp') || h === 'in' ? 1 : 0);
    const tilt = (on('KeyR') || h === 'up' ? 1 : 0) - (on('KeyF') || h === 'down' ? 1 : 0);
    const fast = on('ShiftLeft', 'ShiftRight') ? 2.4 : 1;
    this.guideStep(dt);
    if (this.auto) g.yaw += dt * 0.06;
    g.yaw += turn * 1.3 * dt;
    // forward = away from the camera, over the ground
    const move = (6 + g.dist * 0.45) * fast * dt;
    const fx = Math.sin(g.yaw), fy = Math.cos(g.yaw);
    g.x += (fx * fwd + fy * side) * move;
    g.y += (fy * fwd - fx * side) * move;
    g.dist = clamp(g.dist * (1 + zoom * 1.2 * dt), ...DIST);
    g.pitch = clamp(g.pitch + tilt * 0.7 * dt, ...PITCH);
    g.x = clamp(g.x, this.bounds.x0, this.bounds.x1);
    g.y = clamp(g.y, this.bounds.y0, this.bounds.y1);

    // smooth follow
    const c = this.cur, f = 1 - Math.exp(-dt * 3.2), fa = 1 - Math.exp(-dt * 6);
    c.x += (g.x - c.x) * f;
    c.y += (g.y - c.y) * f;
    c.dist += (g.dist - c.dist) * f;
    c.pitch += (g.pitch - c.pitch) * fa;
    c.yaw += wrapAngle(g.yaw - c.yaw) * fa;
    c.lift += ((g.lift || 0) - (c.lift || 0)) * f;
    if (Math.abs(this.camera.fov - this.fovGoal) > 0.01) {
      this.camera.fov += (this.fovGoal - this.camera.fov) * f;
      this.camera.updateProjectionMatrix();
    }

    const gh = this.heightAt(c.x, c.y);
    const hor = Math.cos(c.pitch) * c.dist;
    const cx = c.x - Math.sin(c.yaw) * hor, cy = c.y - Math.cos(c.yaw) * hor;
    // free flight: nothing the walker bumps into stops or lifts the tour camera. It stays above the walked surface below
    // it (the ground, a terrace, a stair) and glides over a roof or a wall top it already flies over, but low down it
    // passes through a wall, a fence or a hall instead of being thrown up onto the roof (walls, landmarks: surfaceAt)
    // (eased, so crossing a roof's edge lifts the camera over a moment instead of in one jump)
    const want = gh + Math.sin(c.pitch) * c.dist;
    const top = this.surfaceAt(cx, cy);
    const lift = want > top - 1.5 ? Math.max(0, top + 1.7 - want) : 0;
    this._lift = (this._lift || 0) + (lift - (this._lift || 0)) * (1 - Math.exp(-dt * 8));
    const ch = Math.max(want + this._lift, this.groundAt(cx, cy) + 1.2);
    // look a little above the ground near street level so the view runs along the street, not into it
    const lookUp = clamp(14 - c.dist, 0, 8) * 0.18;
    this.camera.position.set(cx, ch, -cy);
    this.camera.lookAt(c.x, gh + 1.2 + lookUp + (c.lift || 0), -c.y);
    const near = c.dist < 60 ? 0.15 : 1.0;
    if (this.camera.near !== near) { this.camera.near = near; this.camera.updateProjectionMatrix(); }
    this.camera.updateMatrixWorld();
    this.focus.set(c.x, gh, -c.y);
    if (this.player) { this.player.x = player.x; this.player.y = player.y; }
    this._pins();
  }

  // heading-up minimap angle (ui.drawMinimap's convention)
  get mapYaw() { return -this.cur.yaw; }

  _pins() {
    const W = innerWidth, H = innerHeight, v = this._v;
    const place = (el, x, y, hgt) => {
      v.set(x, hgt, -y).project(this.camera);
      if (v.z > 1 || v.z < -1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) { el.style.display = 'none'; return; }
      el.style.display = '';
      el.style.transform = `translate(${((v.x + 1) / 2) * W}px, ${((1 - v.y) / 2) * H}px)`;
    };
    const scale = clamp(380 / this.cur.dist, 0.75, 1.15);
    this.layer.style.setProperty('--pin-scale', String(scale));
    const cam = this.camera.position;
    // place pins in priority order (selected first, then the list order) and hide any that would overlap
    const order = (this._order ||= [...this.pins].sort((a, b) => (b.l === this.selected) - (a.l === this.selected) || a.prio - b.prio));
    const boxes = this._boxes ||= [];
    boxes.length = 0;
    for (const p of order) {
      if (p.h === null) p.h = this.heightAt(p.l.pos[0], p.l.pos[1]) + 24;
      // at street level only nearby places get a pin
      const far = Math.hypot(p.l.pos[0] - cam.x, p.l.pos[1] + cam.z) > (p.bld ? Math.max(170, this.cur.dist * 1.8) : Math.max(260, this.cur.dist * 3));
      if (far && p.l !== this.selected) { p.el.style.display = 'none'; continue; }
      place(p.el, p.l.pos[0], p.l.pos[1], p.h);
      if (p.el.style.display === 'none') continue;
      const sx = ((v.x + 1) / 2) * W, sy = ((1 - v.y) / 2) * H;
      const w = (p.l.name.length * (p.bld ? 12 : 15) + 22) * scale, h = (p.bld ? 24 : 30) * scale;
      const box = [sx - w / 2, sy - 10 - h, sx + w / 2, sy - 10];
      if (boxes.some((q) => box[0] < q[2] + 4 && box[2] > q[0] - 4 && box[1] < q[3] + 2 && box[3] > q[1] - 2)) {
        p.el.style.display = 'none';
        continue;
      }
      boxes.push(box);
    }
    if (this.player) place(this.me, this.player.x, this.player.y, this.heightAt(this.player.x, this.player.y) + 6);
    else this.me.style.display = 'none';
  }
}
