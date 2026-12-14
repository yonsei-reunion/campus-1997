// 카세트테이프 (2026-12-12): 신촌 거리의 태림레코드(src/recordshop.js) 진열대에서 가요 · 팝 테이프를 골라 사고(이
// 브라우저에 남음), HUD 의 「카세트」 플레이어로 듣는다.
//
// - 테이프: data/tapes.json(tools/tapes.py). 1997년 10월까지 나온 가요 · 팝 앨범(갈래 g), 곡은 앨범 순서대로 A면 · B면
// - 소리: YouTube 의 공식 플레이어(IFrame API)가 낸다. 음반사 · 가수가 올린 음원만(tools/tapes.py). YouTube 의
//   규칙대로 플레이어는 가리지 않고 200 × 200 px 로 보이게 둔다: 플레이어 창의 「속지」 자리. 창을 닫으면 멈춘다
// - 퍼 가기를 막은 곡(y: 1)은 건너뛰고, 속지에 「YouTube에서 듣기」 링크를 단다. 같은 곡의 다른 공식 녹음으로 트는
//   곡(n: 「1997년 3월 졸업 콘서트 무대」 같은 말)은 속지에 그 말을 적는다. 여러 곡이 든 영상이면 그 곡이 시작하는
//   초(o)부터 틀고, 곡의 진행 · 「이전」도 그 초를 처음으로 본다(this.sec 는 영상의 초)
// - 앨범 표지(c): YouTube Music 의 표지 그림 주소(tools/tapes.py). 저장소에 두지 않고 그 주소에서 받는다. 못 받으면
//   속지의 색과 글자만
// - 테이프처럼: 멈춘 데서 다시(테이프 · 면 · 곡 · 초를 이 브라우저에 남김), A면이 끝나면 B면으로(오토 리버스),
//   B면이 끝나면 멈추고 A면 처음으로 감는다. 「뒤집기」는 다른 면의 처음으로
import { safeGet, safeSet, versioned } from './util.js';
import './tapes.css';

const OWN = 'y97-tapes';            // 산 테이프의 id 목록
const AT = 'y97-tape-at';           // 플레이어에 든 테이프: { id, side, i, t }
const VOL = 'y97-tape-vol';
const LIST = 'y97-tape-list';       // 플레이어의 곡 목록을 접어 두었으면 '0'

let data = null;
export function loadTapes() {
  if (!data) data = fetch(versioned('data/tapes.json')).then((r) => r.json()).then((d) => d.tapes).catch(() => { data = null; return []; });
  return data;
}
export function ownedTapes() {
  try { const a = JSON.parse(safeGet(OWN) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; }
}
function buyTape(id) {
  const a = ownedTapes();
  if (!a.includes(id)) { a.push(id); safeSet(OWN, JSON.stringify(a)); }
}

// 속지의 색: 테이프마다 하나(표지 그림 아래의 띠, 표지를 못 받을 때의 바탕)
const INKS = [['#1f3b63', '#f4efe2'], ['#8c2f2b', '#f8eedc'], ['#2f5a46', '#f1ecd8'], ['#efe3c4', '#2a2a2e'], ['#3a3340', '#e9d9a8'],
  ['#c9a347', '#25222a'], ['#5d7896', '#fbf7ec'], ['#20232a', '#e4c48a'], ['#d8d2c4', '#7a2a2a'], ['#6a3f5f', '#f3e8f0'],
  ['#b85a32', '#fff4e4'], ['#264d5c', '#d9efe9']];
export function ink(id) { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return INKS[h % INKS.length]; }
export const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
const sideTime = (tracks) => tracks.reduce((a, t) => a + t.s, 0);
export const ytUrl = (v) => `https://www.youtube.com/watch?v=${v}`;
// 갈래(t.g, tools/tapes.py): 진열대 · 첫 페이지 탭은 이 순서로 나눠 보인다
export const GENRES = [['', '가요'], ['pop', '팝']];

// 표지 그림의 주소(size px 정사각형). recordshop.js 의 「가요 신보」 칸도 씀
export const coverUrl = (t, size) => (t.c ? `${t.c}=w${size}-h${size}-l90-rj` : null);

// 속지(J-card): 앞면(가수 · 앨범 · 몇 집)과 A면 · B면 곡 목록
function jcard(t, { list = false } = {}) {
  const [bg, fg] = ink(t.id);
  const rows = (side, tr) => `<div class="tp-side"><b>${side}</b><ol>${tr.map((x) => `<li${x.y ? ' class="yt"' : ''}><span>${esc(x.t)}</span>${x.n ? `<small>${esc(x.n)}</small>` : ''}${x.y ? `<a href="${ytUrl(x.v)}" target="_blank" rel="noopener">YouTube에서 듣기 ↗</a>` : `<i>${mmss(x.s)}</i>`}</li>`).join('')}</ol></div>`;
  // (표지가 있으면: 위에 표지, 아래 띠에 가수 · 앨범. 그림을 못 받으면 그림만 빠짐)
  const front = t.c
    ? `<div class="tp-front tp-art"><img src="${coverUrl(t, 240)}" alt="${esc(t.artist)} 「${esc(t.album)}」 표지" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()"><b>${esc(t.artist)}</b><span>${esc(t.album)}</span></div>`
    : `<div class="tp-front"><small>${esc(t.no)} · ${esc(t.released.replace('-', '. '))}</small><b>${esc(t.artist)}</b><span>${esc(t.album)}</span><em>STEREO CASSETTE</em></div>`;
  return `<div class="tp-jcard" style="--bg:${bg};--fg:${fg}">
    ${front}
    ${list ? `<div class="tp-list">${rows('A면', t.a)}${rows('B면', t.b)}</div>` : ''}
  </div>`;
}

// ---------------------------------------------------------------- 진열대: 고르고 사기
// opts: { onBuy(tape), onListen(tape), onClose() }
export class TapeShop {
  constructor(opts) {
    this.o = opts;
    this.root = el('<div id="tapeshop" class="tp-overlay" hidden role="dialog" aria-label="태림레코드 테이프"></div>');
    document.body.appendChild(this.root);
    this.root.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.root.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') this.close(); });
  }
  get on() { return !this.root.hidden; }
  async open() {
    this.tapes = await loadTapes();
    this.list();
    this.root.hidden = false;
    this.root.querySelector('button')?.focus();
  }
  close() {
    if (this.root.hidden) return;
    this.root.hidden = true;
    this.root.replaceChildren();
    this.o.onClose?.();
  }
  list() {
    const own = ownedTapes();
    this.root.innerHTML = `<div class="tp-panel">
      <header><div><b>태림레코드 · 테이프</b><small>1997년 10월까지 나온 가요 · 팝 앨범. 테이프를 눌러 곡 목록을 보고 사요</small></div><button class="tp-x" type="button" aria-label="닫기">닫기</button></header>
      <div class="tp-rack">${GENRES.map(([g, name]) => {
        const list = this.tapes.filter((t) => (t.g ?? '') === g);
        return list.length ? `<h3 class="tp-sec">${name}</h3>${list.map((t) => `<button type="button" class="tp-case${own.includes(t.id) ? ' own' : ''}" data-id="${t.id}">${jcard(t)}${own.includes(t.id) ? '<s>산 테이프</s>' : ''}</button>`).join('')}` : '';
      }).join('')}</div>
      <footer>소리는 YouTube 의 공식 음원(음반사 · 가수 채널)으로 나와요. 몇 곡은 YouTube 에서만 들을 수 있어요</footer>
    </div>`;
    this.root.querySelector('.tp-x').onclick = () => this.close();
    for (const b of this.root.querySelectorAll('.tp-case')) b.onclick = () => this.detail(this.tapes.find((t) => t.id === b.dataset.id));
  }
  detail(t) {
    const own = ownedTapes().includes(t.id);
    this.root.innerHTML = `<div class="tp-panel tp-one">
      <header><div><b>${esc(t.artist)} 「${esc(t.album)}」</b><small>${esc(t.no)} · ${t.released.replace('-', '년 ')}${t.released.includes('-') ? '월' : '년'} · A면 ${mmss(sideTime(t.a))} · B면 ${mmss(sideTime(t.b))}</small></div><button class="tp-x" type="button">닫기</button></header>
      ${jcard(t, { list: true })}
      <div class="tp-acts">
        <button type="button" class="tp-back">← 진열대로</button>
        ${own ? '<button type="button" class="tp-go">카세트에 넣고 듣기</button>' : '<button type="button" class="tp-buy">이 테이프 사기</button>'}
      </div>
    </div>`;
    this.root.querySelector('.tp-x').onclick = () => this.close();
    this.root.querySelector('.tp-back').onclick = () => this.list();
    const buy = this.root.querySelector('.tp-buy'), go = this.root.querySelector('.tp-go');
    if (buy) buy.onclick = () => { buyTape(t.id); this.o.onBuy?.(t); this.detail(t); this.root.querySelector('.tp-go')?.focus(); };
    if (go) go.onclick = () => { this.close(); this.o.onListen?.(t); };
    (go ?? buy)?.focus();
  }
}

// ---------------------------------------------------------------- YouTube IFrame API
let ytReady = null;
export function ytApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!ytReady) {
    ytReady = new Promise((res, rej) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { prev?.(); res(window.YT); };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = () => { ytReady = null; rej(new Error('YouTube')); };
      document.head.appendChild(s);
    });
  }
  return ytReady;
}

// ---------------------------------------------------------------- 카세트 플레이어
// opts: { toast(text, ms), onPlaying(bool): 게임 소리를 줄이고 되돌림, goShop(): 태림레코드로 }
export class Cassette {
  constructor(opts) {
    this.o = opts;
    this.root = el(`<div id="cassette" class="tp-player" hidden role="region" aria-label="카세트 플레이어">
      <div class="cs-head"><b>카세트</b><span class="cs-now"></span><button type="button" class="cs-lt" aria-expanded="true">곡 목록</button><button type="button" class="cs-x" aria-label="카세트 닫기">닫기</button></div>
      <div class="cs-deck">
        <div class="cs-tape"><div class="cs-label"></div><div class="cs-win"><i class="cs-reel l"></i><i class="cs-reel r"></i></div><b class="cs-sideL">A</b></div>
        <div class="cs-yt"><div class="cs-ytbox"></div><small>YouTube</small></div>
      </div>
      <div class="cs-bar"><div class="cs-fill"></div></div>
      <div class="cs-btns">
        <button type="button" data-k="prev" title="앞 곡">⏮</button>
        <button type="button" data-k="toggle" class="cs-play" title="재생 · 멈춤">▶</button>
        <button type="button" data-k="next" title="다음 곡">⏭</button>
        <button type="button" data-k="flip" title="다른 면으로 뒤집기">뒤집기</button>
        <button type="button" data-k="eject" title="테이프 꺼내기 · 바꾸기">꺼내기</button>
        <input type="range" min="0" max="100" class="cs-vol" aria-label="소리 크기">
      </div>
      <div class="cs-list"></div>
      <div class="cs-shelf" hidden></div>
    </div>`);
    document.body.appendChild(this.root);
    const $ = (q) => this.root.querySelector(q);
    this.$ = $;
    this.root.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.root.addEventListener('keydown', (e) => { if (e.target.tagName !== 'INPUT') e.stopPropagation(); if (e.key === 'Escape') this.close(); });
    $('.cs-x').onclick = () => this.close();
    // 곡 목록: 넣은 테이프의 A면 · B면. 곡을 누르면 그 곡부터 틈. 「곡 목록」 단추로 접고 펼침(이 브라우저에 남김)
    $('.cs-lt').onclick = (e) => { e.currentTarget.blur(); safeSet(LIST, safeGet(LIST) === '0' ? '1' : '0'); this.list(); };
    $('.cs-list').onclick = (e) => {
      const li = e.target.closest('li[data-i]');
      if (!li || e.target.closest('a')) return;
      this.jump(li.dataset.s, +li.dataset.i);
    };
    for (const b of this.root.querySelectorAll('[data-k]')) b.onclick = (e) => { e.currentTarget.blur(); this[b.dataset.k](); };
    const vol = $('.cs-vol');
    vol.value = +(safeGet(VOL) ?? 80);
    vol.oninput = () => { safeSet(VOL, vol.value); this.yt?.setVolume?.(+vol.value); };
    this.tape = null; this.side = 'a'; this.i = 0;
    this.want = false;          // (▶ pressed: to play; the player's own state says when it does: playing)
    this.playing = false;
    setInterval(() => this.tick(), 500);
  }
  get on() { return !this.root.hidden; }
  async open(tape = null) {
    this.root.hidden = false;
    const tapes = await loadTapes();
    if (tape) { await this.insert(tape, 'a', 0, 0, false); this.play(); return; }
    if (!this.tape) {
      let at = null;
      try { at = JSON.parse(safeGet(AT) || 'null'); } catch { /* ignore */ }
      const t = at && ownedTapes().includes(at.id) && tapes.find((q) => q.id === at.id);
      if (t) this.insert(t, at.side, at.i, at.t);
      else this.shelf();
    }
  }
  close() {
    if (this.root.hidden) return;
    this.pause();
    this.root.hidden = true;
  }
  // 플레이어에 테이프를 넣는다(cue: 곡을 불러만 두고, 재생은 ▶. 곧 틀 때는 불러 두지 않음: play 가 불러 틀므로)
  async insert(t, side = 'a', i = 0, sec = 0, cue = true) {
    this.tape = t; this.side = side; this.i = i; this.sec = sec;
    this.$('.cs-shelf').hidden = true;
    this.$('.cs-deck').hidden = this.$('.cs-bar').hidden = false;
    this._listFor = null;
    const [bg, fg] = ink(t.id);
    const lab = this.$('.cs-label');
    lab.style.setProperty('--bg', bg); lab.style.setProperty('--fg', fg);
    lab.innerHTML = `<b>${esc(t.artist)}</b><span>${esc(t.album)}</span>`;
    this.skipPlayable(1);
    this.save();
    this.show();
    await this.ensure();
    const tr = this.track();
    if (tr && cue) this.yt.cueVideoById({ videoId: tr.v, startSeconds: this.at() });
  }
  async ensure() {
    if (this.yt) return;
    const YT = await ytApi();
    await new Promise((res) => {
      this.yt = new YT.Player(this.$('.cs-ytbox'), {
        width: 200, height: 200, host: 'https://www.youtube-nocookie.com',
        playerVars: { playsinline: 1, controls: 0, disablekb: 1, rel: 0, fs: 0, iv_load_policy: 3 },
        events: {
          onReady: () => { this.yt.setVolume(+this.$('.cs-vol').value); res(); },
          onStateChange: (e) => this.state(e.data),
          onError: (e) => this.error(e.data),
        },
      });
    });
  }
  tracks() { return this.tape ? this.tape[this.side] : []; }
  track() { return this.tracks()[this.i]; }
  // 곡을 틀 영상의 초: 멈춘 자리, 곡의 시작(o) 앞이면 시작
  at() { return Math.max(this.sec || 0, this.track()?.o || 0); }
  // 곡의 처음부터 불러 틀거나(want) 불러만 둠
  start(play = this.want) {
    const tr = this.track(), q = { videoId: tr.v, startSeconds: tr.o || 0 };
    if (play) this.yt.loadVideoById(q);
    else this.yt?.cueVideoById(q);
  }
  // 퍼 가기를 막은 곡을 넘긴다(dir 쪽으로). 그 면에 더 없으면 null
  skipPlayable(dir) {
    const tr = this.tracks();
    while (this.i >= 0 && this.i < tr.length && tr[this.i].y) { this.i += dir; this.sec = 0; }
    return tr[this.i] ?? null;
  }
  async play() {
    if (!this.tape) { this.shelf(); return; }
    await this.ensure();
    if (!this.track()) { this.i = 0; this.skipPlayable(1); }
    const tr = this.track();
    if (!tr) return;
    const d = this.yt.getVideoData?.();
    if (d?.video_id === tr.v) this.yt.playVideo();
    else this.yt.loadVideoById({ videoId: tr.v, startSeconds: this.at() });
    this.setWant(true);
    // (a browser that lets no sound start without a tap on the player itself, phones: the button back to ▶)
    clearTimeout(this._chk);
    this._chk = setTimeout(() => {
      const st = this.yt?.getPlayerState?.();
      if (this.want && !this.playing && (st === -1 || st === 5)) { this.setWant(false); this.o.toast?.('▶ 단추를 눌러 틀어요', 2200); }
    }, 4000);
  }
  pause() {
    if (!this.yt || !this.want) return;
    if (this.playing) this.sec = this.yt.getCurrentTime?.() ?? this.sec;
    this.yt.pauseVideo();
    this.setWant(false);
    this.setPlaying(false);
    this.save();
  }
  // ▶ 단추: 재생 · 멈춤
  toggle() { if (this.want) this.pause(); else this.play(); }
  setWant(v) {
    this.want = v;
    this.$('.cs-play').textContent = v ? '❚❚' : '▶';
  }
  load(i, dir = 1) {
    this.i = i; this.sec = 0;
    if (!this.skipPlayable(dir)) return this.sideEnd(dir);
    this.save(); this.show();
    this.start();
  }
  next() { if (this.tape) this.load(this.i + 1, 1); }
  prev() {
    if (!this.tape) return;
    const o = this.track()?.o || 0;
    if ((this.yt?.getCurrentTime?.() ?? 0) > o + 3) { this.yt.seekTo(o, true); return; }
    if (this.i > 0) this.load(this.i - 1, -1);
  }
  flip() {
    if (!this.tape) return;
    this.side = this.side === 'a' ? 'b' : 'a';
    this.o.toast?.(`${this.side === 'a' ? 'A' : 'B'}면으로 뒤집었어요`, 1600);
    this.load(0, 1);
  }
  // 한 면이 끝남: A면 뒤면 B면으로(오토 리버스), B면 뒤면 멈추고 A면 처음으로 감는다
  sideEnd(dir) {
    if (dir < 0) { this.i = 0; this.skipPlayable(1); this.show(); return; }
    if (this.side === 'a') {
      this.side = 'b'; this.i = 0; this.sec = 0;
      this.o.toast?.('A면이 끝나 B면으로 넘어가요', 2000);
      if (!this.skipPlayable(1)) return this.sideEnd(1);
      this.save(); this.show();
      if (this.want) this.start(true);
      return;
    }
    this.side = 'a'; this.i = 0; this.sec = 0;
    this.skipPlayable(1);
    this.yt?.stopVideo?.();
    this.setWant(false);
    this.setPlaying(false);
    this.save(); this.show();
    this.o.toast?.('테이프가 끝났어요. A면 처음으로 감았어요', 2600);
  }
  eject() {
    this.pause();
    this.shelf();
  }
  // 내 테이프: 산 것 가운데 골라 넣기
  async shelf() {
    const tapes = await loadTapes(), own = ownedTapes(), mine = tapes.filter((t) => own.includes(t.id));
    const box = this.$('.cs-shelf');
    this.$('.cs-deck').hidden = this.$('.cs-bar').hidden = !this.tape;
    box.hidden = false;
    this.$('.cs-list').hidden = true;
    box.innerHTML = mine.length
      ? `<p>내 테이프 ${mine.length}개 · 눌러서 넣기</p><div class="cs-mine">${mine.map((t) => `<button type="button" data-id="${t.id}"${t === this.tape ? ' class="in"' : ''}>${jcard(t)}</button>`).join('')}</div>`
      : `<p>아직 산 테이프가 없어요. 정문 밖 신촌 거리(연세로4길 모퉁이)의 <b>태림레코드</b>에서 가요 · 팝 테이프를 살 수 있어요.</p>${this.o.goShop ? '<button type="button" class="cs-goshop">태림레코드 안으로 가기</button>' : ''}`;
    for (const b of box.querySelectorAll('[data-id]')) b.onclick = async () => { await this.insert(tapes.find((t) => t.id === b.dataset.id), 'a', 0, 0, false); this.play(); };
    const g = box.querySelector('.cs-goshop');
    if (g) g.onclick = () => { this.close(); this.o.goShop(); };
  }
  setPlaying(v) {
    if (this.playing === v) return;
    this.playing = v;
    this.root.classList.toggle('playing', v);
    this.o.onPlaying?.(v);
  }
  state(s) {
    const YT = window.YT;
    if (s === YT.PlayerState.ENDED) { this.next(); return; }
    // (played or paused on YouTube's own picture too: the buttons follow)
    if (s === YT.PlayerState.PLAYING) { this.setPlaying(true); this.setWant(true); }
    else if (s === YT.PlayerState.PAUSED && this.playing) { this.setPlaying(false); this.setWant(false); this.save(); }
  }
  // 101 · 150: 이 곡은 퍼 간 플레이어에서 안 됨(음반사가 막음), 100: 없어진 영상. 다음 곡으로
  error(code) {
    const tr = this.track();
    if (tr) { tr.y = 1; this._listFor = null; this.list(); }
    this.o.toast?.(`「${tr?.t ?? '이 곡'}」은 YouTube 에서만 들을 수 있어 넘어가요`, 2400);
    if (this.want) this.next();
  }
  save() {
    if (!this.tape) return;
    safeSet(AT, JSON.stringify({ id: this.tape.id, side: this.side, i: this.i, t: Math.floor(this.sec || 0) }));
  }
  // 목록에서 고른 곡부터 틀기(퍼 가기를 막은 곡이면 그 뒤의 곡부터)
  async jump(side, i) {
    if (!this.tape) return;
    this.side = side; this.i = i; this.sec = 0;
    if (!this.skipPlayable(1)) { this.o.toast?.('이 곡은 YouTube 에서만 들을 수 있어요', 2000); this.i = i; this.show(); return; }
    this.save(); this.show();
    await this.ensure();
    this.start(true);
    this.setWant(true);
  }
  // 곡 목록(테이프가 바뀔 때만 다시 그리고, 지금 곡의 표시는 show 가 옮김)
  list() {
    const box = this.$('.cs-list'), open = safeGet(LIST) !== '0', t = this.tape;
    this.$('.cs-lt').setAttribute('aria-expanded', String(open));
    this.$('.cs-lt').classList.toggle('on', open);
    box.hidden = !open || !t || !this.$('.cs-shelf').hidden;
    if (!t || box.hidden) return;
    if (this._listFor !== t) {
      this._listFor = t;
      const rows = (side, tr) => `<div><b>${side.toUpperCase()}면</b><ol>${tr.map((x, i) => `<li data-s="${side}" data-i="${i}"${x.y ? ' class="yt"' : ''} title="${esc(x.t)}${x.n ? ` (${esc(x.n)})` : ''}"><span>${esc(x.t)}</span>${x.y ? `<a href="${ytUrl(x.v)}" target="_blank" rel="noopener">YouTube ↗</a>` : `<i>${mmss(x.s)}</i>`}</li>`).join('')}</ol></div>`;
      box.innerHTML = rows('a', t.a) + rows('b', t.b);
    }
    for (const li of box.querySelectorAll('li')) li.classList.toggle('now', li.dataset.s === this.side && +li.dataset.i === this.i);
  }
  show() {
    this.list();
    const tr = this.track();
    this.$('.cs-sideL').textContent = this.side.toUpperCase();
    this.$('.cs-now').textContent = tr ? `${this.side === 'a' ? 'A' : 'B'}면 ${this.i + 1} · ${tr.t}${tr.n ? ` (${tr.n})` : ''}` : '';
  }
  // 0.5초마다: 감긴 양(왼쪽 릴이 줄고 오른쪽이 늚), 곡의 진행
  tick() {
    if (this.root.hidden || !this.tape) return;
    const tr = this.tracks(), cur = this.track(), t = this.yt?.getCurrentTime?.() ?? this.sec ?? 0;
    if (this.playing) { this.sec = t; if ((this._s = (this._s ?? 0) + 1) % 10 === 0) this.save(); }
    const now = Math.max(0, t - (cur?.o || 0));
    const before = tr.slice(0, this.i).reduce((a, q) => a + q.s, 0), all = sideTime(tr) || 1;
    const k = Math.min(1, (before + now) / all);
    this.root.style.setProperty('--wound', k.toFixed(3));
    this.$('.cs-fill').style.width = `${cur?.s ? Math.min(100, (now / cur.s) * 100) : 0}%`;
  }
}
