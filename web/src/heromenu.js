// 시작 화면과 메뉴의 고르는 것들: 주인공(초상 · 「크게 보기」), 출발할 곳, 메뉴의 탭, 시점(1인칭 · 3인칭).
// 산책이 시작됐는지 · 멈췄는지는 walkstate.js, 계절 · 순위 · 미니 게임의 단추는 저마다의 파일에 있다.
import { HEROES, HERO, heroScale, portraits } from './characters.js';
import { AREAS, OTHER_AREA } from './places.js';
import { $, SKIP, safeGet, safeSet } from './util.js';

// the one picked at an earlier visit, or the first
export function firstHero() {
  const id = safeGet('y97-hero');
  return HEROES.includes(id) ? id : HEROES[0];
}

// hero picker on the title card (portraits rendered from the real models, characters.js portraits: drawn in the
// page's idle moments, the one picked first)
export class HeroMenu {
  // h: { cast, scene, player, shadows, ui, face(id): a portrait has come }
  constructor(h, id) {
    this.h = h;
    this.id = id;
    this.place = () => {};           // (set in main.js once the places are made: the walk starts at the hero's own college)
    const el = this.el = $('#hero-pick');
    for (const id of HEROES) {
      const b = document.createElement('button');
      b.dataset.id = id;
      b.title = HERO[id].college;
      b.innerHTML = `<canvas width="150" height="190"></canvas><span><b>${HERO[id].name}</b>${HERO[id].short}</span>`;
      b.addEventListener('click', () => this.pick(id));
      el.appendChild(b);
    }
    this.pick(id);
    this.portraitsIn = false;
    // pics: { hold, prime } of characters.js portraits (main.js: not drawn while the first frames are)
    // (util.js SKIP: a trial without them)
    this.pics = SKIP.has('portraits') ? Object.assign(Promise.resolve(), { hold() {}, prime: async () => {} }) : portraits(h.cast, [this.id, ...HEROES.filter((id) => id !== this.id)], (id, bmp) => {
      const c = el.querySelector(`button[data-id=${id}] canvas`), g = c.getContext('bitmaprenderer');
      if (g) g.transferFromImageBitmap(bmp);
      else { c.getContext('2d').drawImage(bmp, 0, 0); bmp.close(); }
      h.face(id);                     // (농구 시합's picker draws from these: one that came in after it was opened)
    });
    this.pics.finally(() => { this.portraitsIn = true; });
    // (a phone shows the heroes in one row that scrolls sideways, style.css: the one picked in sight, the fade gone at the end)
    const end = () => el.classList.toggle('end', el.scrollLeft + el.clientWidth >= el.scrollWidth - 2);
    el.addEventListener('scroll', end, { passive: true });
    const on = el.querySelector('button.on');
    if (on && el.scrollWidth > el.clientWidth) el.scrollLeft = on.offsetLeft - el.offsetLeft - 4;
    end();
    // 「크게 보기」: the hero picked, large (src/herozoom.js, loaded on the first press); its arrows pick the next one
    $('#hero-zoom').disabled = false;
    $('#hero-zoom').addEventListener('click', (e) => {
      e.currentTarget.blur();
      import('./herozoom.js').then(({ openHeroZoom }) => openHeroZoom({ cast: h.cast, ids: HEROES, id: this.id, onPick: (id) => this.pick(id) }));
    });
    this.label = $('#hero-who').parentElement;
  }
  pick(id) {
    const { cast, scene, player, shadows, ui } = this.h;
    this.id = id;
    safeSet('y97-hero', id);
    this.el.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.id === id));
    if (player.actor.id !== id) { const a = cast.make(id, undefined, null, heroScale(id)); scene.add(a.holder); shadows.addDynamic(a.holder); player.setActor(a); }
    this.place(id);
    $('#hero-who').textContent = `${HERO[id].name} · ${HERO[id].college}`;
    // (the walk on: picked from the menu's 캐릭터 tab; 「승민으로」 · 「준호로」)
    const n = HERO[id].name, j = (n.charCodeAt(n.length - 1) - 0xac00) % 28;
    if ($('#intro').hidden) ui.toast(`${n}${j > 0 && j !== 8 ? '으로' : '로'} 걸어요`);
  }
  // the picker (its label line too) moves to the menu's 캐릭터 tab while the walk is on, and back for the title card
  toMenu(inMenu) {
    const { el, label } = this;
    if (inMenu) { if (el.parentElement.id !== 'mpanel-hero') $('#mpanel-hero').append(label, el); }
    else if (el.parentElement.id === 'mpanel-hero') { $('#quick-go-row').before(label, el); el.querySelectorAll('button').forEach((b) => { b.disabled = false; }); }
  }
  // not while a mini game is on
  busy(playing) {
    this.el.querySelectorAll('button[data-id]').forEach((b) => { b.disabled = playing; });
    $('#hero-busy').hidden = !playing;
  }
}

// where to start walking (title card; value: the place's number in the list, '' 정문): one group per area (places.js
// AREAS), names in 가나다 order, ★ the memory spots; 정문 heads the first
export function placePicker(places) {
  const el = $('#place-pick');
  el.title = '★ 추억 카드가 있는 곳';
  const gate = el.querySelector('option[value=""]');
  for (const area of [...AREAS.map(([a]) => a), OTHER_AREA]) {
    const og = Object.assign(document.createElement('optgroup'), { label: area });
    if (area === AREAS[0][0] && gate) { gate.textContent = '정문 ★'; og.appendChild(gate); }
    places.map((p, i) => [p, i]).filter(([p]) => p.group === area).sort(([a], [b]) => a.name.localeCompare(b.name, 'ko'))
      .forEach(([p, i]) => og.appendChild(new Option(p.memory ? `${p.name} ★` : p.name, i)));
    if (og.children.length) el.appendChild(og);
  }
  return el;
}

// the menu's tabs (계절 · 화면 · 캐릭터 · 미니 게임 · 실내 · 조작법): one panel at a time, 계절 · 화면 first, then the last one
// picked (kept in localStorage; a mini game on: its tab, for the way out of it); arrow keys between the tabs.
// Gives show(key, focus): the tab of a key, or the last one picked
export function menuTabs() {
  const tabs = [...document.querySelectorAll('.menu-tabs [role=tab]')], keys = tabs.map((t) => t.id.slice(5)), kept = safeGet('y97-menu-tab');
  let last = keys.includes(kept) ? kept : 'view';
  const pick = (key) => { last = key; safeSet('y97-menu-tab', key); };
  const show = (key = null, focus = false) => {
    key ||= last;
    for (const t of tabs) {
      const on = t.id === `mtab-${key}`;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      $(`#${t.getAttribute('aria-controls')}`).hidden = !on;
      if (on && focus) t.focus();
    }
  };
  for (const t of tabs) {
    const key = t.id.slice(5);
    t.addEventListener('click', (e) => { e.stopPropagation(); pick(key); show(key); });
    t.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      const next = keys[(tabs.indexOf(t) + d + tabs.length) % tabs.length];
      pick(next);
      show(next, true);
    });
  }
  return show;
}

// first person (src/player.js): V, the HUD button, the wheel or a pinch on past the closest view; remembered
// (told: whether a change of it is said on the screen)
export function viewChoice({ player, ui, told }) {
  const buttons = document.querySelectorAll('[data-view]');
  player.onView = (first) => {
    safeSet('y97-view', first ? 'first' : 'third');
    $('#viewbtn span').textContent = first ? '3인칭' : '1인칭';
    buttons.forEach((b) => b.classList.toggle('on', (b.dataset.view === 'first') === first));
    if (told()) ui.toast(first ? '1인칭 시점' : '3인칭 시점');
  };
  // (the game's address may say which: ./?game=shoot&view=first)
  const asked = new URLSearchParams(location.search).get('view');
  player.setFpv(asked ? asked === 'first' : safeGet('y97-view') === 'first');
  buttons.forEach((b) => {
    b.classList.toggle('on', (b.dataset.view === 'first') === player.fpv);
    b.addEventListener('click', (e) => { e.stopPropagation(); player.setFpv(b.dataset.view === 'first'); });
  });
}
