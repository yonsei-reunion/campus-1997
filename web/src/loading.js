// The loading screen: the bar with its percentage (play.html #loadbar) and the cards that keep the wait company
// (#waitbox: a 삐삐 quiz, the meaning shown and the number keyed in).
import { $, MOBILE, LITE, BUILD, versioned } from './util.js';
import { track } from './ga.js';
import { deviceOf, diedFrom } from './loaddiag.js';

// ------------------------------------------------------------------ the bar
// Two measures, each 0..1, make the percentage:
//   down   what has come down: the models' and data's bytes, counted as their streams arrive (fetchCounted), and the
//          textures in out of those asked for (materials.js texCount; an <img> each, so by their mean size)
//   work   main.js's steps done, each by the time it takes (parsing, merging, planting, compiling the shaders)
// How much of the wait is the download depends on the line: a cached visit is all work, a slow line nearly all
// download. So the download's share is its expected time over the whole expected time, from the speed of the first
// two seconds (or of the whole download, when it is over sooner). Until then the bar shows the smaller of the two
// extremes, so fixing the share never takes it back.
const WORK_S = MOBILE ? 22 : 9;   // seconds of work once everything is down (measured: TECH_NOTE.md 「로딩 화면」)
const SHARE = [0.08, 0.88];       // the download's share: no less, no more
const TEX_EXPECT = 125;           // textures a load asks for (fewer are known at first: the share is of this many)
const TEX_BYTES = 320e3;          // their mean size (41 MB over 126 on a desktop, the leaves as WebP)
const GUESS = 150e3;              // a file whose size is not known yet counts as this many bytes
const MEASURE_MS = 2000;

const files = new Set();          // { got, size, packed, done }
let work = 0, workTotal = 1, texAsked = 0, texDone = 0;
let share = 0, firstByte = 0;     // share 0: not fixed yet
let target = 0, shown = 0, raf = 0, finished = false;
const marks = [];                 // [ms, label, weight] of every step: where a load's time went (loading.state)
const els = {};

// The body of `url` as an ArrayBuffer, its bytes counted into the bar as they arrive. Throws as fetch does, and on a
// status that is not ok.
export async function fetchCounted(url, init) {
  const f = { got: 0, size: 0, packed: false, done: false };
  files.add(f);
  try {
    const r = await fetch(versioned(url), init);
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    f.size = +r.headers.get('content-length') || 0;
    // (a compressed answer's length is the compressed one, while the stream hands over the unpacked bytes)
    f.packed = !['', 'identity'].includes(r.headers.get('content-encoding') || '');
    if (!r.body) {
      const b = await r.arrayBuffer();
      f.got = b.byteLength;
      return b;
    }
    const reader = r.body.getReader();
    const parts = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      f.got += value.byteLength;
      firstByte ||= performance.now();
      update();
    }
    const out = new Uint8Array(f.got);
    let at = 0;
    for (const p of parts) { out.set(p, at); at += p.byteLength; }
    return out.buffer;
  } finally {
    f.done = true;
    update();
  }
}

// { got, all: bytes in and expected over the files and the textures, counted: the files' bytes alone, coming: a file
// still on its way }
function downCount() {
  let got = 0, all = 0, coming = false;
  for (const f of files) {
    got += f.got;
    if (f.done) { all += f.got; continue; }
    coming = true;
    if (!f.size) all += Math.max(GUESS, f.got * 1.2);
    else all += f.packed ? Math.max(f.size * 3, f.got * 1.15) : Math.max(f.size, f.got);
  }
  const counted = got;
  got += texDone * TEX_BYTES;
  all += Math.max(texAsked, TEX_EXPECT) * TEX_BYTES;
  return { got, all, counted, coming: coming || texDone < texAsked };
}

// the download's share of the wait, once the line's speed is known
function fixShare(d) {
  if (share || !firstByte) return;
  const ms = performance.now() - firstByte;
  const filesIn = files.size > 2 && ![...files].some((f) => !f.done);
  if (ms < MEASURE_MS && !filesIn) return;
  const seconds = d.all / (d.counted / Math.max(ms, 50) * 1000);
  share = Math.min(SHARE[1], Math.max(SHARE[0], seconds / (seconds + WORK_S)));
}

const mb = (n) => (n / 1048576).toFixed(n < 10485760 ? 1 : 0);

function update() {
  const d = downCount();
  fixShare(d);
  const down = d.all ? d.got / d.all : 0, done = Math.min(1, work / workTotal);
  const mix = (k) => k * down + (1 - k) * done;
  const p = finished ? 100 : Math.min(99, 100 * (share ? mix(share) : Math.min(mix(SHARE[0]), mix(SHARE[1]))));
  if (p > target) target = p;            // (files asked for later would take the bar back: it only waits)
  if (!els.fill) return;
  els.fill.style.transform = `scaleX(${target / 100})`;
  els.bar.setAttribute('aria-valuenow', Math.round(target));
  // the megabytes while they are still coming down (nothing to say once everything is in)
  els.bytes.textContent = !finished && d.coming ? `${mb(d.got)} / ${mb(d.all)} MB` : '';
  if (!raf) raf = requestAnimationFrame(count);
}

// the number counts up to where the bar is going
function count() {
  raf = 0;
  shown += Math.max(0.4, (target - shown) * 0.2);
  if (shown > target) shown = target;
  els.pct.textContent = `${Math.floor(shown)}%`;
  if (shown < target) raf = requestAnimationFrame(count);
}

export const loading = {
  // main.js: the weights of all its steps together (a weight: hundredths of a second on a desktop)
  expect(total) { workTotal = total; },
  // a step is done; `label` says what comes next
  step(label, weight = 1) {
    work += weight;
    marks.push([Math.round(performance.now()), label || '', weight]);
    if (label && els.text) els.text.textContent = label;
    update();
    keep();
  },
  // The last stretch holds the page (the first frames: every shader and shadow at once), so nothing can be counted
  // there. The bar glides on by itself instead, a transition the browser runs without the page's help.
  coast(seconds) {
    if (!els.fill || finished) return;
    target = Math.max(target, 99);
    els.fill.style.transitionDuration = `${seconds}s`;
    els.fill.style.transform = 'scaleX(0.99)';
  },
  // what comes down after the loading screen is in too (main.js): a page closed from now on did not die of loading
  settled() { settledIn = true; beat(); },
  // materials.js texCount: asked for, in
  textures(asked, done) { texAsked = asked; texDone = done; update(); keep(); },
  done(label) {
    finished = true;
    ended();
    if (label && els.text) els.text.textContent = label;
    if (els.fill) els.fill.style.transitionDuration = '';
    update();
    shown = 100;
    if (els.pct) els.pct.textContent = '100%';
    els.bar?.classList.add('done');
    // the card's top kept where it is while the bar and the quiz fold away under it (centred, the whole card jumped up
    // as it got shorter); let go again when the window changes size
    const intro = $('#intro'), card = intro?.querySelector('.intro-frame');
    if (card && !intro.hidden) {
      const top = Math.max(10, card.offsetTop);        // (read before the change of layout; offsetTop: the tilt aside)
      intro.style.alignItems = 'start';
      intro.style.paddingTop = `${top}px`;
      addEventListener('resize', () => { intro.style.alignItems = intro.style.paddingTop = ''; }, { once: true });
    }
    $('#loadblock')?.classList.add('done');          // (the wait is over: the bar and the cards fold away, style.css)
  },
  fail(message) {
    const at = where();                  // (before the line under the bar is the message)
    if (els.text) els.text.textContent = message;
    els.bar?.classList.add('failed');
    failed(message, at);
  },
  // what the bar was made of (the weights and WORK_S above were set from runs of this)
  get state() { return { work, workTotal, texAsked, texDone, down: downCount(), share, target, marks }; },
};

// ------------------------------------------------------------------ a load that does not end
// A phone's browser that stays on this screen cannot be looked into from a desk (an iPhone's report, 2026-12-16): the
// card itself says what happened and where, for a screenshot, and the visits count it (ga.js: load_done against the
// page's views by device says which devices never get in).
//   stalled  nothing counted (a step, a byte, a texture) for STALL_MS with the page in view: said until it moves again
//   died     the load before in this tab began and never ended, and the page did not leave by itself: the browser
//            closed the page under it and opened it again (a phone out of memory, mostly). Known by a record in
//            sessionStorage, written at every step and taken away when the load ends, when the page leaves (a reload
//            by hand or by the page: pagehide) and while it is out of view (a phone drops a tab left in the background)
//            The record stays past the end of the loading screen, till what comes down after it is in (the town, the
//            halls' other cells: lateparts.js calls settled()): the page of an iPhone with 4 GB was closed right there.
//            From then on it is a live record (beat() below): a page closed under the game is told the same way
//   failed   main.js gave up (loading.fail)
const STALL_MS = 40000, CHECK_MS = 5000;
const KEY = 'y97-load';
let diedN = 0, stalled = false, lastSig = '', lastMove = 0, firstError = '', checker = 0;

const stored = { get() { try { return sessionStorage.getItem(KEY); } catch { return null; } },
  set(v) { try { sessionStorage.setItem(KEY, v); } catch { /* blocked */ } },
  drop() { try { sessionStorage.removeItem(KEY); } catch { /* blocked */ } } };

// where the load is: for the card's small line and the count
function where() {
  return { stage: els.text?.textContent ?? '', step: marks.length, pct: Math.floor(target), tex: `${texDone}/${texAsked}` };
}
const device = () => [deviceOf(navigator.userAgent), LITE && '작은 텍스처', `빌드 ${BUILD}`].filter(Boolean).join(' · ');
const whereLine = (w) => [`${w.step}단계 「${w.stage}」`, `${w.pct}%`, `텍스처 ${w.tex}`, device(), firstError && `오류 ${firstError}`].filter(Boolean).join(' · ');
const counted = (name, w, more) => track(name, { stage: w.stage, step: w.step, pct: w.pct, tex: w.tex, lite: LITE ? 1 : 0, err: firstError || undefined, ...more });

let settledIn = false, gaveUp = false;
function keep() {
  if (gaveUp || document.hidden) return;
  if (settledIn) { stored.set(JSON.stringify({ t: Date.now(), live: 1, stage: '게임 중', step: marks.length, gpu: window.__gpu?.line, n: diedN })); return; }
  stored.set(JSON.stringify({ t: Date.now(), stage: els.text?.textContent ?? '', step: marks.length, tex: `${texDone}/${texAsked}`,
    gpu: window.__gpu?.line, n: diedN }));
}
// ... and once all of it is in, while the game is played: the record written every BEAT_MS as a live one (loaddiag.js),
// so that a page closed under the game (a phone short of memory with the full game, once every hall is in) is known
// at the load that follows, which turns the smaller textures on (util.js LITE)
const BEAT_MS = 5000;
let beating = 0;
function beat() {
  keep();
  beating ||= setInterval(keep, BEAT_MS);
}

// the card's note (above the quiz): what happened, where (small), and a reload when the page will not go on by itself
function note(head, body, line, reload) {
  let n = $('#loadnote');
  if (!n) {
    n = document.createElement('div');
    n.id = 'loadnote';
    n.setAttribute('role', 'status');
    $('#loadblock')?.insertBefore(n, $('#waitbox'));
  }
  n.textContent = '';
  const p = document.createElement('p'), b = document.createElement('b'), small = document.createElement('p');
  b.textContent = head;
  p.append(b, ' ', body);
  small.className = 'where';
  small.textContent = line;
  n.append(p, small);
  if (reload) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = '다시 불러오기';
    btn.addEventListener('click', () => location.reload());
    n.append(btn);
  }
  n.hidden = false;
}

function check() {
  if (finished) return;
  const now = performance.now(), sig = `${work}|${marks.length}|${texDone}|${downCount().counted}`;
  if (sig !== lastSig || document.hidden) {
    lastSig = sig;
    lastMove = now;
    if (stalled) { stalled = false; const n = $('#loadnote'); if (n) n.hidden = true; }
    return;
  }
  if (stalled || now - lastMove < STALL_MS) return;
  stalled = true;
  const w = where();
  counted('load_stall', w, { secs: Math.round(now / 1000) });
  note(`${Math.round(STALL_MS / 1000)}초 넘게 멈춰 있어요.`, '다시 불러와도 같은 곳에서 멈추면 이 화면을 찍어 제보해 주세요.', whereLine(w), true);
}

function ended() {
  clearInterval(checker);
  keep();                                // (with the last line under the bar: 「…도착했습니다」)
  track('load_done', { secs: Math.round(performance.now() / 1000), lite: LITE ? 1 : 0, died: diedN || undefined });
}

function failed(message, w) {
  clearInterval(checker);
  gaveUp = true;
  stored.drop();
  firstError ||= String(message).slice(0, 90);
  counted('load_fail', w);
  note('캠퍼스를 불러오지 못했어요.', '다시 불러와도 같으면 이 화면을 찍어 제보해 주세요.', whereLine(w), true);
}

function watch() {
  const died = diedFrom(stored.get(), Date.now());
  diedN = died?.n ?? 0;
  if (died) {
    // (util.js LITE: a load that died turns the smaller textures on, for this load already)
    track(died.live ? 'play_died' : 'load_died', { stage: died.stage, step: died.step, tex: died.tex, n: died.n, lite: LITE ? 1 : 0 });
    note(died.live ? '조금 전 게임 중에 브라우저가 이 페이지를 닫고 다시 열었어요.'
      : `조금 전 ${died.step}단계 「${died.stage || '캠퍼스를 불러오는 중…'}」에서 브라우저가 이 페이지를 닫고 다시 열었어요.`,
      LITE ? '기기의 메모리가 모자랄 때 그래요. 이번에는 텍스처를 작게 줄여 불러옵니다. 또 닫히면 이 화면을 찍어 제보해 주세요.'
        : '기기의 메모리가 모자랄 때 그럴 수 있어요. 다른 탭과 앱을 닫아도 되풀이되면 이 화면을 찍어 제보해 주세요.',
      [`${died.n}번째`, died.tex && `텍스처 ${died.tex}`, died.gpu, device()].filter(Boolean).join(' · '), false);
  }
  keep();
  lastMove = performance.now();
  checker = setInterval(check, CHECK_MS);
  // (the first error of the page while it loads: on the note's small line and in the count)
  addEventListener('error', (e) => { if (!finished) firstError ||= String(e.message || e.error || '').slice(0, 90); });
  addEventListener('unhandledrejection', (e) => { if (!finished) firstError ||= String(e.reason?.message ?? e.reason ?? '').slice(0, 90); });
  addEventListener('pagehide', () => stored.drop());
  document.addEventListener('visibilitychange', () => { if (document.hidden) stored.drop(); else keep(); });
}

// ------------------------------------------------------------------ the quiz
// 삐삐(무선호출기) 숫자 암호 맞히기: the meaning is shown, the number is keyed in on the pager's screen. It is checked
// once it has as many digits as the answer (a phone's number pad has no Enter), and only a right answer brings the
// next one. Every second miss shows one more digit of the answer, faintly, on the screen.
const CODES = [
  // [number, meaning, the kind of code (shown with the question), how it reads (shown once it is right)]
  ['38317', '사랑해', '뒤집어 읽는 숫자', '거꾸로 보면 LIEBE, 독일어로 「사랑」'],
  ['8282', '빨리빨리', '소리 내어 읽는 숫자', '팔(8) · 이(2) · 팔(8) · 이(2)'],
  ['7942', '친구 사이', '소리 내어 읽는 숫자', '칠(7) · 구(9) · 사(4) · 이(2)'],
  ['1004', '천사', '소리 내어 읽는 숫자', '천(1000) · 사(4)'],
  ['9090', '가자', '모양이 닮은 숫자', '9는 g, 0은 o를 닮아 「GO GO」'],
  ['505', '도와줘', '모양이 닮은 숫자', '5는 S, 0은 O를 닮아 「SOS」'],
  ['1472', '일사천리', '소리 내어 읽는 숫자', '일(1) · 사(4) · 칠(7) · 이(2)'],
];
const NEXT_MS = 2600, AGAIN_MS = 4000, MISS_MS = 650;

function shuffled(list, rnd = Math.random) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function pagerQuiz() {
  const box = $('#waitbox');
  if (!box) return;
  const pad = box.querySelector('input'), kicker = box.querySelector('small'), line = box.querySelector('.line');
  let round = [], at = 0, misses = 0, lock = null, timer = 0;   // lock: the screen's text while it shows a verdict
  const later = (ms, fn) => { clearTimeout(timer); timer = setTimeout(fn, ms); };
  const flip = (fn) => {
    // (the text changes while it is faded out: style.css .turn)
    box.classList.add('turn');
    setTimeout(() => { fn(); box.classList.remove('turn'); }, 160);
  };
  const buzz = (cls, ms) => {
    box.classList.remove(cls);
    void box.offsetWidth;                              // (so the animation starts over)
    box.classList.add(cls);
    setTimeout(() => box.classList.remove(cls), ms);
  };
  const show = (text, faint) => { lock = faint ? null : text; pad.value = faint ? '' : text; pad.placeholder = faint ? text : ''; };
  const ask = () => {
    const [num, meaning, kind] = round[at];
    misses = 0;
    show('_'.repeat(num.length), true);
    pad.maxLength = num.length;
    box.classList.remove('right');
    flip(() => {
      kicker.textContent = `삐삐 퀴즈 ${at + 1} / ${round.length} · 이 뜻의 번호는?`;
      line.innerHTML = `<b>${meaning}</b> <span>${kind}</span>`;
    });
    buzz('ring', 900);
  };
  const deal = () => {
    const last = round[round.length - 1];
    round = shuffled(CODES);
    if (round[0] === last) round.push(round.shift());  // (a new round never opens with the code that ended the last)
    at = 0;
    ask();
  };
  const next = () => {
    if (++at < round.length) return ask();
    box.classList.remove('right');
    show(`${round.length}-${round.length}`);
    flip(() => { kicker.textContent = '삐삐 퀴즈 완주'; line.innerHTML = `<b>모두 맞혔습니다</b> <span>곧 새 판이 시작됩니다</span>`; });
    buzz('ring', 900);
    later(AGAIN_MS, deal);
  };
  const check = () => {
    const [num, meaning, , how] = round[at];
    if (pad.value === num) {
      show(num);
      box.classList.add('right');
      flip(() => { kicker.textContent = '정답!'; line.innerHTML = `<b>${meaning}</b> <span>${how}</span>`; });
      buzz('ring', 900);
      later(NEXT_MS, next);
      return;
    }
    misses++;
    const hint = Math.min(num.length, misses >> 1);
    show(pad.value);
    buzz('wrong', 400);
    kicker.textContent = hint ? '다시 한 번 · 화면에 힌트' : '다시 한 번';
    later(MISS_MS, () => show(num.slice(0, hint) + '_'.repeat(num.length - hint), true));
  };
  const typed = () => {
    if (lock !== null) { pad.value = lock; return; }  // (a verdict is on the screen: keys wait for the next question)
    const v = pad.value.replace(/\D/g, '');
    if (v !== pad.value) pad.value = v;
    if (!v) return;
    box.classList.add('played');                      // (a game in play is not folded away when the load is over)
    if (v.length >= round[at][0].length) check();
  };
  pad.addEventListener('input', typed);
  box.addEventListener('submit', (e) => { e.preventDefault(); if (lock === null && pad.value) check(); });
  box.addEventListener('click', (e) => { if (e.target !== pad) pad.focus(); });
  // on a desktop the digits can be typed straight away, wherever the focus is on the title card
  addEventListener('keydown', (e) => {
    if (!/^[0-9]$/.test(e.key) || e.ctrlKey || e.metaKey || e.altKey || e.target === pad) return;
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || box.offsetParent === null) return;
    if ($('#loadblock')?.classList.contains('done') && !box.classList.contains('played')) return;   // (folded)
    e.preventDefault();
    pad.focus();
    if (lock === null && pad.value.length < pad.maxLength) pad.value += e.key;
    typed();
  });
  deal();
}

function setup() {
  els.bar = $('#loadbar'); els.fill = $('#loadfill'); els.pct = $('#loadpct'); els.text = $('#loadtext'); els.bytes = $('#loadbytes');
  if (!els.fill) return;
  update();
  pagerQuiz();
  watch();
}
setup();
