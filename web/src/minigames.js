// 미니 게임 등록부: 게임마다 언제 코드를 받고, 무엇을 주고, 산책을 어떻게 멈추고 되돌리는지. 게임 자신은 이것을 모른다
// (onBegin · onQuit 만 부름). 이름 · 설명 · 아이콘은 src/games.js 의 GAME_LIST, 단추는 play.html 의 #<key>-start(제목 화면) ·
// #<key>-go · #<key>-quit(메뉴).
//
// 게임을 하나 더하려면: 아래 _list() 에 한 항목, GAME_LIST 에 한 줄, play.html 의 단추 셋, 기록이 있으면 src/myrecords.js.
//
// 항목: { key, body: 하는 동안 <body> 에 붙는 클래스, make: async () => 게임, open: 단추를 누르면(기본은 openPicker()),
//         bye: 마친 뒤의 알림, ms: 시작 알림을 보이는 시간, there: 이 캠퍼스에서 할 수 있나, hides: 사람과 차를 치우나,
//         ball: 들고 있던 공을 그대로 두나, closes: 멈출 때 고르는 창도 닫나, busy(g): 자기 창이 열려 있나(기본 g.busy), tick(g): 프레임마다 먼저 }
// 게임 객체가 갖출 것: on · stop() · update(dt, t, paused), 그리고 openPicker() 나 start()
import * as nav from './nav.js';
import { $, safeGet } from './util.js';
import { GAME_LIST } from './games.js';
import { HEROES, portraits } from './characters.js';
import { NORTH } from './places.js';
import { bindMaterials } from './world.js';
import { myRecords } from './myrecords.js';
import { fadeTo } from './indoors.js';

const cards = (g) => !!(g.pickOpen || g.resultsOpen);

export class MiniGames {
  // h: main.js's host (see there)
  constructor(h) {
    this.h = h;
    this.entries = this._list().map((e) => ({ there: true, ms: 5000, game: null, loading: null, opening: false, ...e }));
    this.by = Object.fromEntries(this.entries.map((e) => [e.key, e]));
    this.benchPics = new Map();        // the portraits of those nobody walks as (benchFaces)
    for (const e of this.entries) this._wire(e);
    this._cards();
    this._address();
  }

  // the game of a key once it is loaded, or null
  get(key) { return this.by[key].game; }

  // under way (the walk's map, bird view, memory cards and prompts are its own then)
  on() { return this.entries.some((e) => e.game?.on); }
  // a card of a game's own open (results, picker): main.js leaves the keys to it
  busy() { return this.entries.some((e) => e.game && (e.busy ?? ((g) => g.busy))(e.game)); }
  // on a court or a road with its own keys and view (농구 시합 · 족구 · 스쿠터)
  active() { return ['pickup', 'jokgu', 'scooter'].some((k) => this.get(k)?.active); }
  stop(except = null) {
    for (const e of this.entries) {
      if (e === except || !e.game) continue;
      e.game.stop();
      if (e.closes) e.game.closePicker();
    }
  }
  update(dt, t, paused) { for (const e of this.entries) if (e.game) { e.tick?.(e.game); e.game.update(dt, t, paused); } }

  // ---------------------------------------------------------------- the games
  _list() {
    const h = this.h, S = h.campus.statues, { scene, camera, player, cast, sound, ui, crowd, shadows, blobs, mobile, groundAt, places } = h;
    const ensure = (x, y) => h.chunks.ensure(x, y), { bubbles } = crowd;
    const hooks = (key) => ({ onBegin: (msg) => this._begin(this.by[key], msg), onQuit: () => this._quit(this.by[key]) });
    return [
      // 농구 1분 슛 게임 (src/shootout.js): on the court's own balls and hoops (hoops.js)
      { key: 'shoot', body: 'shootout', bye: '농구장에서 산책을 이어 가요', there: !!S.court, ball: true, busy: () => false,
        make: async () => {
          const [{ Shootout }, ball] = await Promise.all([import('./shootout.js'), h.loadBall()]);
          if (!ball) throw new Error('hoops.js not loaded');
          return new Shootout({ scene, cast, player, ball, ui, bubbles, shadows, blobs, sound, mobile, onQuit: hooks('shoot').onQuit });
        },
        open: (g, e) => {
          const how = mobile ? '공을 받으면 「슛」을 꾹 눌렀다가' : '공을 받으면 E나 스페이스를 꾹 눌렀다가';
          this._begin(e, `1분 동안 몇 골? ${how} 막대가 초록 칸에 올 때 떼세요`);
          g.start();
        } },
      // 캠퍼스 달리기 (src/race.js): a course picked, a run through its gates, nobody walking about and no car on the
      // roads meanwhile: only the runners of race.js
      { key: 'run', body: 'racing', bye: '달리기를 마치고 산책을 이어 가요', hides: true, closes: true, busy: cards,
        make: async () => new (await import('./race.js')).Race({ scene, camera, player, sound, groundAt, ensure, cast, shadows, blobs, ...hooks('run') }) },
      // 이곳은 어디? (src/photoquiz.js): a photo's spot to walk to and look from, five a round
      { key: 'photo', body: 'photoquiz', bye: '사진 찾기를 마치고 산책을 이어 가요', open: this._straight,
        make: async () => new (await import('./photoquiz.js')).PhotoQuiz({ scene, camera, player, sound, places, groundAt, mobile,
          go: async (x, y, yaw, still) => {      // (still(): not let go of while the halls came in)
            await h.hallsIn(x, y);
            if (still && !still()) return;
            const [lx, ly] = h.landAt(x, y);
            player.teleport(lx, ly, yaw);
            h.lookAnew();
          }, ...hooks('photo') }) },
      // 삐삐 호출 (src/pager.js): the pager goes off, a run to a phone booth (campus.json's payphones), the number
      // dialled, a run to where the friend on the line said
      { key: 'pager', body: 'paging', bye: '삐삐를 끄고 산책을 이어 가요', open: this._straight,
        make: async () => new (await import('./pager.js')).Pager({ scene, camera, player, cast, crowd, sound, groundAt: h.standAt, ensure, shadows, blobs, mobile,
          booths: h.campus.props.filter((pr) => pr[0] === 'payphone'), buildings: h.campus.buildings, places: places.filter((p) => !NORTH.includes(p.name)), ...hooks('pager') }) },
      // 연고전 응원 연습 (src/cheer.js): the moves on the beat with a block of students on 대강당's forecourt
      { key: 'cheer', body: 'cheering', bye: '응원 연습을 마치고 산책을 이어 가요', closes: true, busy: cards,
        make: async () => new (await import('./cheer.js')).Cheer({ scene, cast, player, sound, groundAt, crowd, shadows, blobs, bubbles, mobile, ensure,
          season: h.season, setSeason: h.setSeason, ...hooks('cheer') }) },
      // 농구 시합 (src/pickup.js): three to six a side, with its own view from the side and its own keys: the walker
      // waits on the court unseen while it is on
      { key: 'pickup', body: 'pickup', there: !!S.court, open: this._openCourt, tick: this._hideBalls,
        make: async () => {
          const { Pickup, IDS } = await import('./pickup.js');
          this._benchFaces(IDS);
          return new Pickup({ ...this._courtOpts('pickup', '농구장'), court: S.court });
        } },
      // 족구 (src/jokgu.js): two a side over the net on the yard's south half, the other three played by the computer
      { key: 'jokgu', body: 'jokgu', there: !!S.jokgu, open: this._openCourt, tick: this._hideBalls,
        make: async () => {
          const { Jokgu, IDS } = await import('./jokgu.js');
          this._benchFaces(IDS);
          return new Jokgu({ ...this._courtOpts('jokgu', '족구장'), court: S.jokgu });
        } },
      // 스쿠터 태워주기 (src/scooter.js): a friend on the back of a scooter from 신촌 로터리 or 정문 to 상대 or 무악학사, among
      // the campus's own cars and walkers; the two scooters nobody else rides are fetched when it is opened
      { key: 'scooter', body: 'scooter', open: this._openCourt,
        make: async () => new (await import('./scooter.js')).Scooter({ ...this._courtOpts('scooter', '내린 곳'), traffic: h.traffic, street: h.street, groundAt, base: h.scooterModel,
          dress: (root) => { bindMaterials(root, h.lib, true); root.traverse((o) => { for (const m of [].concat(o.material || [])) h.sharePatch(m); }); } }) },
      // 강의실 찾기 (src/timetable.js): a timetable picked, its halls' doors in turn
      { key: 'class', body: 'classing', bye: '강의실 찾기를 마치고 산책을 이어 가요', closes: true, busy: cards,
        make: async () => new (await import('./timetable.js')).Timetable({ scene, camera, player, sound, groundAt, places, mobile, ensure, ...hooks('class') }) },
      // 생일 축하 (src/bdaygame.js): friends brought from in front of the halls within the time, then the throw at 활천대
      { key: 'bday', body: 'bdaygame', bye: '생일 축하를 마치고 산책을 이어 가요', ms: 6000, there: !!h.birthday, open: this._straight,
        make: async () => new (await import('./bdaygame.js')).BdayGame({ scene, camera, player, cast, birthday: h.birthday, places, groundAt, bubbles, shadows, blobs, sound, ui, mobile, ensure, ...hooks('bday') }) },
    ];
  }

  // a game's code down and the game made, once; null when it could not be (told: the new deploy at its start card when
  // there is one). Tried anew at the next press
  load(key) {
    const e = this.by[key];
    return (e.loading ||= e.make().then((g) => (e.game = g), async (err) => {
      e.loading = null;
      await this._failed(key, err);
      return null;
    }));
  }

  async _failed(key, err) {
    console.error(err);
    if (!(await this.h.reloadFresh(`game=${key}`))) this.h.ui.toast(`미니 게임을 열지 못했어요 · ${GAME_LIST.find(([k]) => k === key)?.[1] ?? key}`, 2500);
  }

  // its button pressed (the title card's, the menu's, the address's start card's, the tour bar's)
  async open(key) {
    const e = this.by[key];
    if (!e.there || e.opening || e.game?.on || this.h.indoors.busy) return;
    this.h.sound.start();
    e.opening = true;
    let g;
    try { g = await this.load(key); } finally { e.opening = false; }
    if (!g || g.on) return;
    if (e.open) await e.open(g, e); else g.openPicker();
  }

  _wire(e) {
    const press = (ev) => { ev.stopPropagation(); ev.currentTarget.blur(); this.open(e.key); };
    $(`#${e.key}-start`).hidden = !e.there;
    $(`#${e.key}-start`).addEventListener('click', press);
    $(`#${e.key}-go`).addEventListener('click', press);
    $(`#${e.key}-quit`).addEventListener('click', (ev) => { ev.stopPropagation(); e.game?.stop(); });
  }

  // no picker: out of an interior before the game looks at the walker (its view and ground are put back by that)
  _straight = (g) => { this.h.indoors.leave(true); return g.start(); };

  // ---------------------------------------------------------------- the walk let go of, and back to it
  // whatever else is under way: the tour, an interior, another game, a card, the camera, the ball in hand
  _letGo(e) {
    const { h } = this;
    h.indoors.leave(true);
    this.stop(e);
    h.digicam.close();
    h.closeCards();
    h.memos.closeAll();
    if (!e.ball) h.ball()?.drop();
  }

  _hide(on) { const { crowd, townCrowd, traffic, street } = this.h; for (const o of [crowd, townCrowd, traffic, street]) if (o) o.hidden = on; }

  // a game begins (the game tells it once the halls it needs are in); it sets the walker down itself after this
  _begin(e, msg) {
    const { h } = this;
    this._letGo(e);
    if (e.hides) this._hide(true);
    document.body.classList.add(e.body);
    if (!h.started()) h.startWalk(null, msg); else { h.unpause(); h.ui.toast(msg, e.ms); }
    h.ui.setPrompt(null);
    h.lookAnew();
  }

  _quit(e) {
    if (e.hides) this._hide(false);
    document.body.classList.remove(e.body);
    this.h.resume();
    this.h.ui.toast(e.bye);
  }

  // ---------------------------------------------------------------- 농구 시합 · 족구 · 스쿠터 (courtgame.js): their own black, keys and view
  _openCourt = (g) => {
    const { h } = this, walking = h.started();           // (스쿠터: the walker is the one given the ride)
    if (walking) { h.unpause(); h.player.enabled = false; }
    g.openPicker({ walking });
  };

  // the court's own balls (hoops.js) lie where they are but are not seen meanwhile; they may come in after the game
  // has begun (fetched near the court)
  _balls(on) { for (const b of this.h.ball()?.balls ?? []) b.mesh.visible = on; }
  _hideBalls = (g) => { if (g.active && this.h.ball()?.free.mesh.visible) this._balls(false); };

  _courtOpts(key, where) {
    const { h } = this, { scene, camera, player, cast, sound, crowd, shadows, blobs, mobile, ui } = h;
    const back = () => { player.enabled = h.walking(); };
    return {
      scene, camera, player, cast, sound, crowd, shadows, blobs, mobile, hero: h.hero,
      ensure: (x, y) => h.chunks.ensure(x, y),
      portrait: (id) => $(`#hero-pick button[data-id=${id}] canvas`) ?? this.benchPics.get(id),
      fade: (on, text = null) => { if (text) $('#fade').dataset.wait = text; return fadeTo(on, !!text); },
      // (under the black)
      onStart: async () => {
        this._letGo(this.by[key]);
        if (!h.started()) h.startWalk(null, ' ');
        h.unpause();
        ui.setPrompt(null);
      },
      onBegin: () => { h.touch.reset(); this._balls(false); h.lookAnew(); },
      onFail: (err) => { back(); this._failed(key, err); },
      onPickClosed: back,
      onQuit: () => {
        this._balls(true);
        player.keys.clear();
        h.touch.reset();
        h.resume();
        ui.toast(`${where}에서 산책을 이어 가요`);
      },
    };
  }

  // their players who are nobody to walk as -- 민수, the professor, a staff member -- have no portrait on the title card:
  // theirs are drawn on canvases of their own when the game is first asked for, and its picker told as each comes in
  _benchFaces(all) {
    const ids = all.filter((id) => !HEROES.includes(id) && !this.benchPics.has(id));        // (족구 has the same ones)
    for (const id of ids) this.benchPics.set(id, Object.assign(document.createElement('canvas'), { width: 150, height: 190 }));
    if (ids.length) portraits(this.h.cast, ids, (id, bmp) => { this.benchPics.get(id).getContext('2d').drawImage(bmp, 0, 0); bmp.close(); this.face(id); });
  }
  // a portrait came in after the picker was opened
  face(id) { this.get('pickup')?.drawFace(id); this.get('jokgu')?.drawFace(id); }

  // ---------------------------------------------------------------- 당구: no entry here, a table in 독수리당구장
  // (미니 게임 목록의 「당구」: ?game=billiards) 독수리당구장 안으로 들어가 빈 대 앞에서 경기 메뉴를 연다(src/poolhall.js
  // playFirstFree). 전체 순위는 없다(이 브라우저의 전적만: src/billiards/match.js)
  billiards = async (e = null) => {
    e?.stopPropagation(); e?.currentTarget?.blur();
    const { h } = this, { indoors } = h, door = h.doors.poolhall;
    if (!door || indoors.busy) return;
    if (!h.started()) { h.sound.start(); h.startWalk(); }
    this.stop();
    if (indoors.here?.kind !== 'poolhall') await indoors.go(door);
    else h.unpause();
    if (indoors.here?.kind === 'poolhall' && !indoors.here.playing) indoors.here.playFirstFree();
  };

  // ---------------------------------------------------------------- the buttons
  _cards() {
    for (const id of ['#billiards-start', '#billiards-go']) {
      $(id).addEventListener('click', this.billiards);
      $(id).hidden = !this.h.doors.poolhall;
    }
    // the menu's mini games as cards: the icon and name, what it is (the button's title, which a phone never shows) and
    // this browser's own record, the title card's colours; the title card's buttons too: the record in a line under
    // the name, none while there is none
    for (const [key, name, , icon] of GAME_LIST) {
      const b = $(`#${key}-go`);
      b.innerHTML = `<b>${icon} ${name}</b><small>${b.title}</small><em class="rec"></em>`;
      b.removeAttribute('title');
      $(`#${key}-start`).append(Object.assign(document.createElement('small'), { className: 'rec' }));
    }
    this.records();
  }

  // the title card's buttons, once the campus is in
  ready() { for (const [key] of GAME_LIST) $(`#${key}-start`).disabled = false; }

  // the menu opened: in a game the way out of it, else the ways in
  menu() {
    const on = this.on();
    for (const e of this.entries) {
      $(`#${e.key}-go`).hidden = on || !e.there;
      $(`#${e.key}-quit`).hidden = !e.game?.on;
    }
    this.records();
  }

  // this browser's records in a line (src/myrecords.js: the course · timetable · song named where each has its own; 1분
  // 슛 게임's best here: src/shootrecords.js)
  records() {
    let list;
    try { list = JSON.parse(safeGet('y97-shoot-records') || '[]'); } catch { list = []; }
    const best = Math.max(0, +(safeGet('y97-shoot-best') || 0), ...(Array.isArray(list) ? list : []).map((r) => +r?.makes || 0));
    $('#shoot-best').textContent = best ? `내 최고 ${best}골` : '';
    for (const [key, t] of Object.entries({ shoot: $('#shoot-best').textContent, ...myRecords() })) {
      $(`#${key}-go .rec`).textContent = t || '아직 기록 없음';
      $(`#${key}-start .rec`).textContent = t;
    }
  }

  // a mini game under way has its address (./?game=<key>) as a history entry (src/nav.js): the browser's back lets go
  // of it, to the title card when it was started from there, else to the walk. Each game marks the body while it is
  // on (body); the click that started it says from where
  _address() {
    const { h } = this;
    let now = null, fromTitle = false, clickOnTitle = false;
    addEventListener('click', () => { clickOnTitle = !h.started(); }, true);
    new MutationObserver(() => {
      const key = this.entries.find((e) => document.body.classList.contains(e.body))?.key ?? null;
      if (key === now) return;
      if (now) nav.close(['game'], false);
      now = key;
      if (!key) return;
      fromTitle = clickOnTitle;
      nav.open('game', nav.urlWith('game', key), () => {
        now = null;
        if (fromTitle) h.toTitle(); else this.stop();
      });
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }
}
