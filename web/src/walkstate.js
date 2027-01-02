// 산책의 상태: 시작했나(started) · 메뉴로 멈췄나(paused), 시작 단추, 계속 · 멈춤, 시작 화면으로 돌아오기.
// 무엇이 위에 떠 있는지(추억 카드 · 지도 · 둘러보기 · 미니 게임 · 실내)는 저마다의 것을 읽어 정한다.
import { play } from './characters.js';
import { $, MOBILE } from './util.js';

export class WalkState {
  // h: main.js's own: { ui, player, campus, chunks, memos, heroes, showTab, places, placeEl, birthday, walkOut, lookAnew,
  //    letGo(): a shot and the keys and fingers held, leaveBird() } and, made later (read each time): bird · indoors · games · digicam
  constructor(h) {
    this.h = h;
    this.started = false;
    this.paused = false;
    this.arriving = false;             // (waiting for the halls round the place set out from)
    $('#start').addEventListener('click', () => this._set());
  }

  // (arrow functions: main.js and its modules hand these on by themselves)
  unpause = () => { this.paused = false; $('#pause').hidden = true; };
  resume = () => {
    if (!this.started) return;            // (main.js is not through yet: what it makes later is not read)
    const { ui, bird, player } = this.h;
    if (ui.memoryOpen || ui.mapOpen) return;
    this.unpause();
    if (!bird.active) player.enabled = true;              // (the tour: the walker stays parked)
  };
  pause = () => {
    if (!this.started) return;
    const { ui, player, games, indoors, heroes, showTab } = this.h;
    if (ui.memoryOpen || ui.mapOpen) return;
    this.paused = true;
    player.enabled = false;
    games.menu();
    const playing = games.on();
    $('#bird-pause').hidden = playing;
    indoors.menu(playing);
    // the hero: the title card's picker in the 캐릭터 tab, not while a mini game is on
    heroes.toMenu(true);
    heroes.busy(playing);
    showTab(playing ? 'games' : null);
    $('#pause').hidden = false;
    $('#resume').focus({ preventScroll: true });        // (keys: Enter goes on, Shift+Tab to the buttons above it)
  };
  startWalk = (where = null, msg = null) => {
    if (this.started) return;
    this.started = true;
    $('#intro').hidden = true;
    $('#hud').hidden = false;
    if (MOBILE) $('#touch').hidden = false;
    this.resume();
    const how = MOBILE ? '화면 왼쪽을 누른 채 밀어서 걸어요' : 'W A S D 로 보는 쪽 앞 · 옆 · 뒤로 걷고, 마우스를 끌거나 ← → 로 방향을 바꿔요';
    this.h.ui.toast(msg || `${how} · ${where ? `${where}에서 출발해요` : '정문에서 백양로를 따라 걸어 보세요'}`, 5000);
  };
  // the start button
  async _set() {
    if (this.arriving) return;
    const { ui, player, campus, chunks, places, placeEl, walkOut, lookAnew } = this.h;
    const p = places[placeEl.value];         // '' → 정문 (the walker stands at the spawn: at first, and after toTitle)
    // (the halls round a place far from the gate may not be in yet: src/chunks.js)
    const wait = chunks.ensure(...(p ? [p.x, p.y] : campus.spawn.pos));
    if (wait) {
      this.arriving = true;
      $('#start').disabled = true;
      ui.toast('그쪽 건물을 세우는 중이에요…', 60000);
      await wait;
      $('#start').disabled = false;
      this.arriving = false;
    }
    if (p) { player.teleport(...walkOut(p.x, p.y), p.yaw); lookAnew(); }
    ui.setStart(p && !p.memory ? p.name : null, player.x, player.y);      // (the HUD names the hall set out from)
    this.startWalk(p ? (p.front ? `${p.name} 앞` : p.name) : null);
  }
  // the title card again without loading the page anew (the browser's back from a mini game started there, the tour's
  // way back when it was entered from there; the walk itself has no button for it: the menu picks who, when and the
  // game, the map where). Whatever is under way is let go of (the game, the tour, a card, a shot, the
  // birthday scene, the keys and fingers held) and the walker stands idle at the gate as when the page came up
  toTitle = () => {
    if (!this.started && !this.h.bird.active) return;
    const { ui, player, campus, memos, heroes, birthday, bird, indoors, games, digicam, letGo, leaveBird, lookAnew } = this.h;
    indoors.leave(true);
    digicam.close();
    games.stop();                        // (their onQuit go on with the walk: stopped below)
    this.started = false;
    this.paused = false;
    ui.setStart(null);
    if (ui.memoryOpen) ui.closeMemory();
    if (ui.mapOpen) ui.toggleMap(false);
    memos.closeAll();
    if (bird.active) leaveBird();            // (not started: it leaves for the title card)
    if (player.scripted) birthday?.abort();
    letGo();
    player.keys.clear();
    player.stick.set(0, 0);
    player.enabled = false;
    player.speed = 0;
    player.teleport(campus.spawn.pos[0], campus.spawn.pos[1], campus.spawn.yaw);
    player.showBody(true);
    play(player.actor, 'idle', { fade: 0 });
    player.actor.mixer.update(0.3);
    ui.setPrompt(null);
    for (const id of ['#pause', '#hud', '#touch', '#toast']) $(id).hidden = true;
    heroes.toMenu(false);
    $('#intro').hidden = false;
    games.records();
    lookAnew();
  };
}
