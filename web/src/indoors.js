// 실내 드나들기: 문(src/doors.js) 앞에서 묻고, 그 실내의 코드를 받아(동적 import: 그 전에는 아무것도 받지 않음) 만들고,
// 걷는 사람을 그 안에 세우고, 나오면 바깥을 그대로 되돌린다. 안에서는 main.js frame() 이 그 실내의 장면만 그리고 캠퍼스와
// 거리는 갱신하지 않는다. 한 번에 한 곳(here)이고, 도서관은 층마다 한 장면이다(switchFloor).
//
// 실내 객체가 주는 것: kind · title · zone · hush · scene · col · walkMesh · camMeshes · camClip · start() · out(no) · placeAt ·
//   update · prompt · action · dispose, 있으면 populate · backdrop · arrive · paidAt · keys · setSeason · holds · camTop · camDistMax · camLift
// 이 파일이 실내 객체에 주는 것: onLeave(no) · onFloor(층, where) · say(글, ms) · pick(물음, 고를 것) · read(신문)
import { $ } from './util.js';
import { INDOOR_KINDS, walksInto } from './doors.js';
import { BOOKS } from './books97.js';
import { loadTapes } from './tapes.js';

const fontFor = (text, weights = ['700', '500']) => Promise.all(weights.map((w) => document.fonts?.load(`${w} 64px "Noto Sans KR"`, text))).catch(() => {});

// kind -> the interior of door m, built. o: what every one of them takes; h: main.js's host; x: { at, floor, where }
// (the library's floor)
const BUILD = {
  async subway(m, o, h) {
    const { Subway } = await import('./subway.js');
    // (the exit map's buildings: the game's own markers round the junction)
    const marks = (h.campus.markers || []).filter((q) => ['금강제화', '홍익문고', '그랜드백화점'].includes(q.name)).map((q) => ({ name: q.name, x: q.pos[0], y: q.pos[1] }));
    return new Subway(h.campus.town?.entrances ?? [], m.e[5], { ...o, map: { lanes: h.campus.town?.lanes, marks } });
  },
  // one floor: by the note's height, else the one asked for, else the ground floor from the main door
  async library(m, o, h, { at, floor, where }) {
    const { Library } = await import('./library.js');
    return new Library(m, o, at ? h.doors.libFloor(at.z) : floor ?? 1, where);
  },
  async auditorium(m, o) { const { Auditorium } = await import('./auditorium.js'); return new Auditorium(m, o); },
  async union(m, o, h) { const { StudentHall } = await import('./studenthall.js'); return new StudentHall(m, { ...o, openShop: () => h.openBooks(null, '슬기샘') }); },
  async bookshop(m, o, h) {
    // (the names on the tables' books: the font's pieces for them first)
    const [{ Bookshop }] = await Promise.all([import('./bookshop.js'), fontFor(BOOKS.map((b) => b.t + b.by + b.pub).join(''))]);
    return new Bookshop(m, { ...o, openShop: () => h.openBooks() });
  },
  async poolhall(m, o) { const { Poolhall } = await import('./poolhall.js'); return new Poolhall(m, o); },
  async recordshop(m, o, h) {
    // (the 「가요 신보」 cards' letters: the font's pieces for them first)
    const [{ Recordshop }, tapes] = await Promise.all([import('./recordshop.js'), loadTapes()]);
    await fontFor(tapes.map((t) => t.artist + t.album + t.no + t.released).join('') + '가요 신보 TAPE POP 클래식 · 재즈 영화음악 OST');
    return new Recordshop(m, { ...o, tapes, openShop: () => h.openTapes() });
  },
};

// the black between two scenes, with INDOOR_KINDS' words on it when something is waited for under it
export const fadeTo = (on, wait = false) => new Promise((r) => {
  const f = $('#fade');
  f.classList.toggle('wait', wait);
  f.style.opacity = on ? 1 : 0;
  setTimeout(r, 430);
});

const nextFrame = () => new Promise((r) => requestAnimationFrame(r));

export class Indoors {
  // h: main.js's host (the scene, the walker, the cards and the walk's own state; what is made further down is read
  // through getters)
  constructor(h) {
    this.h = h;
    this.here = null;              // the interior the walker is in
    this.busy = false;             // on the way in, out or between floors
    this.saved = null;             // the walker's outdoor walls, ground and view, and the sound's level
    this.declined = null;          // the door a no was said to: not asked again till the walker has left it
    this._buttons();
  }

  // ---------------------------------------------------------------- at a door
  near() { const p = this.h.player; return this.h.doors.near(p.x, p.y, p.pos.y); }

  // each look at what is near (main.js frame): a door walked into asks as the key does, once per approach
  approach(m) {
    const p = this.h.player;
    if (!m) { this.declined = null; return; }
    if (m === this.declined || !p.enabled || p.speed <= 0.2) return;
    if (walksInto(m, p.x, p.y, Math.sin(p.heading), -Math.cos(p.heading))) this.ask(m);
  }

  ask(m) {
    if (this.busy) return;
    const { player } = this.h;
    this._still();
    $('#subway-q').textContent = m.ask;
    $('#subway-ask').hidden = false;
    $('#subway-yes').focus();
    const done = (yes) => {
      $('#subway-ask').hidden = true;
      $('#subway-yes').onclick = $('#subway-no').onclick = null;
      if (yes) this.enter(m); else { player.enabled = true; this.declined = m; }
    };
    $('#subway-yes').onclick = (e) => { e.stopPropagation(); done(true); };
    $('#subway-no').onclick = (e) => { e.stopPropagation(); done(false); };
  }

  // the walker stopped, the keys and fingers held let go of, no prompt: a card is over the walk
  _still() {
    const { player, touch, ui } = this.h;
    player.enabled = false;
    player.keys.clear();
    touch.reset();
    ui.setPrompt(null);
  }

  // a choice of a few (the library's lift: which floor): resolves to the chosen value, or null
  _pick(q, opts) {
    return new Promise((res) => {
      this._still();
      $('#pick-q').textContent = q;
      const row = $('#pick-row');
      row.replaceChildren();
      const done = (v) => {
        $('#pick-ask').hidden = true;
        row.replaceChildren();
        this.h.player.enabled = this.h.walking() && !this.busy;
        res(v);
      };
      const button = (label, value, cls = '') => {
        const b = Object.assign(document.createElement('button'), { type: 'button', className: cls, textContent: label });
        b.onclick = (e) => { e.stopPropagation(); done(value); };
        row.appendChild(b);
      };
      for (const o of opts) button(o.label, o.value);
      button('닫기', null, 'no');
      $('#pick-ask').hidden = false;
      row.firstChild?.focus();
    });
  }

  // ---------------------------------------------------------------- in and out
  // the interior of a door, built (the signs' font first: a canvas drawn before the web font is in falls back to what
  // the system has, boxes where it has no Korean). x: { at: a note's spot, floor, where } (the library's floor)
  async _make(m, x = {}) {
    const { renderer, camera, player, mobile, cast, sound, season } = this.h;
    await document.fonts?.load('700 64px "Noto Sans KR"', '열람실 정숙 신촌역 층별안내 솟을샘').catch(() => {});
    return BUILD[m.kind](m, { renderer, camera, player, mobile, cast, audio: sound, season: season() }, this.h, x);
  }

  // under the black: m's interior made, what is seen through its glass drawn, its people in; null when it could not be
  async _build(m, x) {
    try {
      $('#fade').dataset.wait = INDOOR_KINDS[m.kind].wait;
      const fading = fadeTo(true, true);
      const s = await this._make(m, x);
      await fading;
      s.backdrop?.(this.h.scene);
      await s.populate?.();
      return s;
    } catch (err) { console.error(err); return null; }
  }

  // (a page left open over a deploy: the new one, at this interior's start card; the library: the floor asked for)
  _reload(m, { at, floor }) {
    const f = at ? this.h.doors.libFloor(at.z) : floor;
    return this.h.reloadFresh(`indoor=${m.kind === 'library' ? `library${f ?? 1}` : m.kind}`);
  }

  // the walker into an interior built: its walls, its walked faces, no lawn lift or walls of the halls; its notes (the
  // library: this floor's only); set down where it comes in (or at a note)
  _mount(s, at) {
    const { player, memos, ui } = this.h;
    // (no heightfield in there: the walked faces only; the camera behind kept in front of the walls and ceilings)
    Object.assign(player, { col: s.col, walk: [s.walkMesh], hf: { height: () => player.pos.y }, walls: [], lift: null, deckWalk: null, movers: [],
      camClip: (head, cam) => s.camClip(head, cam), camTop: s.camTop ?? null, camDistMax: s.camDistMax ?? null });
    s.scene.add(player.actor.holder);
    memos.enter(s.scene, s.camMeshes, (x, y) => s.placeAt(x, y, player.pos.y), s.zone, s.holds ? (n) => s.holds(n.z, n) : null);      // (its notes, put on its walls)
    this._draw(s.scene);
    const st = s.start();
    player.teleport(st.x, st.y, st.yaw);
    if (st.z != null) { player.pos.y = st.z; player.vy = 0; }        // (not the highest walked face under it: a stair's)
    if (at) this._arrive(s, at);
    ui.setPlace(s.placeAt?.(player.x, player.y, player.pos.y) ?? s.title);
    ui.setPrompt(null);
    s.onLeave = (no) => this.leave(false, no);
    s.onFloor = (n, where) => this.switchFloor(n, where);
    s.say = (text, ms) => ui.toast(text, ms);
    s.pick = (q, opts) => this._pick(q, opts);
    s.read = (paper) => { this._still(); ui.openPaper(paper); };
    this.here = s;
    s.active = true;
  }

  // the scene post.js draws from now on
  _draw(scene) {
    const { post } = this.h;
    post.ao.scene = post.render.scene = scene;
    if (post.taa) post.taa.reset = true;
    if (post.eye) post.eye.reset = true;
  }

  // set down inside at a = { x, y, z (a note's top), yaw }: on the floor under z (a platform runs under the concourse),
  // through the gates already when it is on their paid side
  _arrive(s, a) {
    const { player } = this.h;
    a = s.arrive?.(a) ?? a;                             // (대강당: off the seats, onto the nearest aisle of that floor)
    player.teleport(a.x, a.y, a.yaw);
    const g = player.groundAt(a.x, -a.y, a.z + 0.3);
    if (g !== null) player.pos.y = g;
    if (s.paidAt?.(a.x, a.y, player.pos.y)) s.ticket = 'in';
  }

  async enter(m, at = null, floor = null) {
    const { player, sound, ui } = this.h;
    this.busy = true;
    player.enabled = false;
    player.speed = 0;
    const s = await this._build(m, { at, floor });
    if (!s) {
      if (await this._reload(m, { at, floor })) return;
      ui.toast(`${m.name} 안을 열지 못했어요`, 2500);
      await fadeTo(false);
      player.enabled = true;
      this.busy = false;
      return;
    }
    this.saved = { col: player.col, walk: player.walk, hf: player.hf, walls: player.walls, lift: player.lift, deckWalk: player.deckWalk,
      movers: player.movers, camClip: player.camClip, fpv: player.fpv, gain: sound.master?.gain.value };
    this._mount(s, at);
    for (const id of ['#minimap', '#blabels']) $(id).style.visibility = 'hidden';
    // (the outside heard through the walls: from below the street, through the hall's windows)
    this._hear(this.saved.gain * s.hush, 1.5);
    await nextFrame();
    await fadeTo(false);
    // the keys at once, in the view the walker had
    s.goals = [];
    player.cam.lift = s.camLift ?? 0;
    player.enabled = this.h.walking();
    this.busy = false;
  }

  // the library from one floor to another (its stairs, a lift, the menu, a note): under the black the floor is built
  // anew, the one left let go of. where: how the walker comes ('A-up', 'B-lift', …); at: a note's spot
  async switchFloor(n, where = null, at = null) {
    const { player, memos, ui, doors } = this.h, old = this.here;
    if (!old || old.kind !== 'library' || (this.busy && !old.switching)) return;
    this.busy = true;
    player.enabled = false;
    player.speed = 0;
    player.goal = null;
    const s = await this._build(doors.library, { at, floor: n, where });
    if (!s) {
      if (await this._reload(old, { at, floor: n })) return;
      ui.toast('그 층을 열지 못했어요', 2500);
      old.switching = false;
      await fadeTo(false);
      player.enabled = this.h.walking();
      this.busy = false;
      return;
    }
    old.active = false;
    memos.leave();
    const fpv = player.fpv;
    this._mount(s, at);
    player.setFpv(fpv);
    old.dispose();
    s.goals = [];
    await nextFrame();
    await fadeTo(false);
    player.cam.lift = s.camLift ?? 0;
    player.enabled = this.h.walking();
    this.busy = false;
  }

  // now: at once, without the black (the title card, another interior, a mini game): done when the call returns
  async leave(now = false, no = null) {
    const { player, memos, scene } = this.h, s = this.here;
    if (!s || (this.busy && !now)) return;
    this.busy = true;
    player.enabled = false;
    player.goal = null;
    if (!now) await fadeTo(true);
    s.active = false;
    this.here = null;
    const { fpv, gain, ...outdoors } = this.saved;
    Object.assign(player, outdoors, { camTop: null, camDistMax: null });
    scene.add(player.actor.holder);
    memos.leave();                  // (before the interior's things are let go of)
    this._draw(scene);
    this._hear(gain, 0.5);
    for (const id of ['#minimap', '#blabels']) $(id).style.visibility = '';
    // (out by whichever way it went: 신촌역's stairs it went up, the library's door)
    const p = s.out(no);
    player.teleport(p.x, p.y, p.yaw);
    player.setFpv(fpv);
    s.dispose();
    if (!now) await fadeTo(false);
    player.enabled = this.h.walking();
    this.busy = false;
  }

  // ---------------------------------------------------------------- the sound of outside
  _hear(level, s) {
    const { sound } = this.h;
    if (sound.master && sound.ctx) sound.master.gain.setTargetAtTime(level, sound.ctx.currentTime, s);
  }

  // the menu's sound switch while inside: the outside still heard through the walls only, and back at full on the way out
  volume(level) {
    if (!this.here || !this.saved) return;
    this.saved.gain = level;
    this._hear(level * this.here.hush, 0.08);
  }

  // ---------------------------------------------------------------- straight in: the menu, the title card, a note
  // the menu's 실내 tab: straight into one (from wherever the walker is: out of the other first). Not while a mini
  // game is on. floor: the library's (from the lift's side of the stair on that floor; the ground floor inside the main door)
  async go(m, e = null, floor = null) {
    e?.stopPropagation(); e?.currentTarget?.blur();
    const { h } = this;
    if (!m || this.busy || h.games.on()) return;
    h.unpause();
    h.closeCards();
    h.ball()?.drop();
    if (this.here?.kind === 'library' && m.kind === 'library') {
      if (floor && floor !== this.here.floor) await this.toFloor(floor);
      else h.player.enabled = h.started();
      return;
    }
    if (this.here) await this.leave(true);
    await this.enter(m, null, floor);
  }

  // another floor of the library the walker is in
  toFloor(n, where = n === 1 ? 'door' : 'A-lift', at = null) { this.here.switching = true; return this.switchFloor(n, where, at); }

  // the title card's 실내 tab: the walk begins (at the gate, as 캠퍼스 산책하기 without a place) and goes straight in
  start(m, floor = null) {
    if (this.h.started() || !m) return null;
    this.h.sound.start(); this.h.startWalk();
    return this.go(m, null, floor);
  }

  // before a note inside door m's interior: at, 1.8 m before it
  async toNote(m, n, at) {
    const { player, ui, doors, resume } = this.h, here = this.here, said = '쪽지가 붙은 곳으로 왔어요';
    if (here?.kind === m.kind && (m.kind !== 'library' || here.floor === doors.libFloor(n.z)) && (m.kind !== 'union' || here.part === doors.unionPartOf(n))) {
      this._arrive(here, at);
      player.cam.lift = 0;
      ui.toast(said);
      resume();
      return;
    }
    if (here?.kind === 'library' && m.kind === 'library') await this.toFloor(doors.libFloor(n.z), null, at);
    else {
      if (here) await this.leave(true);
      await this.enter(m, at);
    }
    if (this.here) { player.cam.lift = 0; ui.toast(said); }
  }

  _buttons() {
    const { doors } = this.h;
    for (const kind of Object.keys(INDOOR_KINDS)) {
      const m = doors.main(kind);
      $(`#in-${kind}`).addEventListener('click', (e) => this.go(m, e));
      $(`#in-${kind}-start`).addEventListener('click', () => this.start(m));
      if (!m) $(`#in-${kind}-start`).hidden = true;
    }
    if (!doors.library) $('#in-lib-floors-start').hidden = true;
    document.querySelectorAll('[data-lib-floor]').forEach((b) => b.addEventListener('click', (e) => this.go(doors.library, e, +b.dataset.libFloor)));
    document.querySelectorAll('[data-lib-start]').forEach((b) => b.addEventListener('click', () => this.start(doors.library, +b.dataset.libStart)));
    $('#in-out').addEventListener('click', (e) => { e.stopPropagation(); e.currentTarget.blur(); this.h.unpause(); this.leave(); });
  }

  // the menu opened: which of its 실내 buttons are on it. playing: a mini game is on
  menu(playing) {
    const { doors } = this.h;
    $('#in-busy').hidden = !playing;
    for (const kind of Object.keys(INDOOR_KINDS)) $(`#in-${kind}`).hidden = playing || this.here?.kind === kind || !doors.main(kind);
    $('#in-lib-floors').hidden = playing || !doors.library;
    document.querySelectorAll('[data-lib-floor]').forEach((b) => b.classList.toggle('on', this.here?.kind === 'library' && this.here.floor === +b.dataset.libFloor));
    $('#in-out').hidden = playing || !this.here;
  }
}
