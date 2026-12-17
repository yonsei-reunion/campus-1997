// 오늘의 책 평대 (2026-12-13): 평대 앞에서 「평대의 책 보기」(bookshop.js action)로 여는 창. 책은 1997년 연세춘추에
// 이름이 나온 것만(books97.js, 고증 4.10.12.2). 한 권을 누르면 지은이 · 출판사 · 그해 값 · 한 줄 소개 · 실린 호가 나오고
// 「이 책 사기」로 책가방에 담는다(이 브라우저에 남음, 값은 내지 않음). 담은 책은 주소로 보낸다
// (play.html?indoor=bookshop&books=<id>.<id>…: 그 주소로 들어온 사람의 창 맨 위에 「친구가 고른 책」).
// 본문은 싣지 않는다. 표지는 그 무렵 판의 그림을 서점 사이트에서 불러오고(books97.js c), 그림이 없거나 못 받으면
// 제목을 얹은 빈 표지(색은 id 에서).
//
// 학생회관 슬기샘(studenthall.js)은 같은 창 · 같은 책가방을 쓴다. 맨 위에 그 무렵 수업 교재(texts97.js, 고증 3.3.2)를
// 수업 이름과 함께 놓고, 그 아래에 연세춘추에 나온 책을 놓는다.
import { safeGet, safeSet, copyButton } from './util.js';
import { ALL, COOP_NEWS, SHOP_NEWS, booksFor, coverSite, coverUrl, inkOf, issueOf, namesOf, won } from './books97.js';
import { TEXTS } from './texts97.js';
import './books.css';

const KEY = 'y97-books';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function ownedBooks() {
  try { const a = JSON.parse(safeGet(KEY) || '[]'); return Array.isArray(a) ? a.filter((id) => ALL.some((b) => b.id === id)) : []; } catch { return []; }
}
function buyBook(id) { const a = ownedBooks(); if (!a.includes(id)) { a.push(id); safeSet(KEY, JSON.stringify(a)); } }
function dropBook(id) { safeSet(KEY, JSON.stringify(ownedBooks().filter((q) => q !== id))); }
export const bagUrl = (ids) => `${location.origin}${location.pathname}?indoor=bookshop&books=${ids.join('.')}`;

// (그림은 글자 표지 위에 덮고, 못 받으면 그림만 빠져 글자 표지가 남음)
const cover = (b) => {
  const [bg, fg] = inkOf(b.id), url = coverUrl(b, 200);
  const art = url ? `<img src="${esc(url)}" alt="「${esc(b.t)}」 표지" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">` : '';
  return `<span class="bs-cover${b.course ? ' text' : ''}" style="--bg:${bg};--fg:${fg}"><b>${esc(b.t)}</b>${b.alt ? `<i>${esc(b.alt)}</i>` : ''}<small>${esc(namesOf(b))}</small><em>${esc(b.pub)}</em>${art}</span>`;
};

// opts: { season(): 게임의 계절, onBuy(book), onClose() }
export class BookTable {
  constructor(opts) {
    this.o = opts;
    const t = document.createElement('div');
    t.id = 'booktable'; t.className = 'bs-overlay'; t.hidden = true;
    t.setAttribute('role', 'dialog'); t.setAttribute('aria-label', '오늘의 책 평대');
    document.body.appendChild(t);
    this.root = t;
    t.addEventListener('pointerdown', (e) => e.stopPropagation());
    t.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') this.close(); });
  }
  get on() { return !this.root.hidden; }
  // shared: 주소에 실려 온 친구의 책(books97.js pickBooks)
  // shop: 책을 보는 가게(없으면 오늘의 책). 학생회관 슬기샘(studenthall.js)도 같은 책 · 같은 책가방을 쓴다
  open(shared = null, shop = null) {
    if (shared) this.shared = shared;
    this.shop = shop;
    this.root.setAttribute('aria-label', shop ? `${shop} 진열대` : '오늘의 책 평대');
    this.list();
    this.root.hidden = false;
    this.root.querySelector('.bs-book, .bs-x')?.focus();
  }
  close() {
    if (this.root.hidden) return;
    this.root.hidden = true;
    this.root.replaceChildren();
    this.o.onClose?.();
  }
  list() {
    const season = this.o.season?.(), news = this.shop ? COOP_NEWS[season] : SHOP_NEWS[season], own = ownedBooks(), books = booksFor(season), mine = ALL.filter((b) => own.includes(b.id));
    const texts = this.shop ? TEXTS : [];
    const row = (list) => list.map((b) => `<button type="button" class="bs-book${own.includes(b.id) ? ' own' : ''}" data-id="${b.id}">${cover(b)}${b.course ? `<u>${esc(b.course)}</u>` : ''}${own.includes(b.id) ? '<s>산 책</s>' : ''}</button>`).join('');
    const lead = texts.length ? `1997년 무렵 수업에서 쓴 교재 ${texts.length}권과 연세춘추에 나온 책 ${books.length}권. 책을 눌러 살펴보고 사요`
      : `1997년 연세춘추의 서평 · 「새로 나온 책」 · 추천 도서에 나온 책 ${books.length}권. 책을 눌러 살펴보고 사요`;
    this.root.innerHTML = `<div class="bs-panel">
      <header><div><b>${this.shop ? `${esc(this.shop)} · 진열대` : '오늘의 책 · 평대'}</b><small>${lead}</small></div><button class="bs-x" type="button">닫기</button></header>
      <div class="bs-scroll">
        ${news ? `<p class="bs-news">${esc(news)}</p>` : ''}
        ${this.shared?.length ? `<h4>친구가 고른 책 <small>${this.shared.length}권</small></h4><div class="bs-rack">${row(this.shared)}</div>` : ''}
        ${texts.length ? `<h4>수업 교재 <small>${texts.length}권</small></h4><div class="bs-rack">${row(texts)}</div>` : ''}
        <h4>${this.shop ? (texts.length ? '연세춘추에 나온 책' : '진열대의 책') : '평대의 책'} <small>${books.length}권</small></h4>
        <div class="bs-rack">${row(books)}</div>
        <h4>내 책가방 <small>${mine.length}권</small></h4>
        ${mine.length ? `<div class="bs-rack">${row(mine)}</div><p class="bs-bag"><button type="button" class="bs-copy">책가방 주소 복사</button> 이 주소를 받은 친구는 서점에 들어와 내가 고른 책을 봐요</p>`
    : '<p class="bs-none">아직 산 책이 없어요. 책을 누르고 「이 책 사기」를 눌러 보세요.</p>'}
      </div>
      <footer>표지는 그 무렵 판의 그림을 서점 사이트(알라딘 · 예스24)에서 불러와요. 그림이 없는 책은 제목만 적은 표지예요. 본문은 싣지 않았어요. 값은 기사에 적힌 1997년 값이에요.${texts.length ? ' 교재는 그 무렵 학과 홈페이지의 강의 안내 같은 자료에 수업과 함께 적힌 책이에요.' : ''}</footer>
    </div>`;
    this.root.querySelector('.bs-x').onclick = () => this.close();
    for (const b of this.root.querySelectorAll('.bs-book')) b.onclick = () => this.detail(ALL.find((q) => q.id === b.dataset.id));
    const copy = this.root.querySelector('.bs-copy');
    if (copy) copyButton(copy, () => bagUrl(ownedBooks()));
  }
  detail(b) {
    const own = ownedBooks().includes(b.id);
    this.root.innerHTML = `<div class="bs-panel bs-one">
      <header><div><b>${esc(b.t)}${b.alt ? ` <span>${esc(b.alt)}</span>` : ''}</b><small>${esc([b.by, b.pub, won(b.won)].filter(Boolean).join(' · '))}</small></div><button class="bs-x" type="button">닫기</button></header>
      <div class="bs-body">
        ${cover(b)}
        <div class="bs-text">
          <p>${esc(b.say)}</p>
          <dl>
            ${b.course ? `<div><dt>수업</dt><dd>${esc(b.course)}${b.col ? ` · ${esc(b.col)}` : ''}</dd></div><div><dt>근거</dt><dd>${esc(b.src)}</dd></div>`
    : `<div><dt>실린 곳</dt><dd>${esc(issueOf(b))} · ${esc(b.at[2])}</dd></div>`}
            ${b.won ? `<div><dt>1997년 값</dt><dd>${won(b.won)}</dd></div>` : ''}
            ${b.c ? `<div><dt>표지의 판</dt><dd>${esc(b.ed)} (${coverSite(b)})</dd></div>` : ''}
          </dl>
        </div>
      </div>
      <div class="bs-acts">
        <button type="button" class="bs-back">← ${this.shop ? '진열대로' : '평대로'}</button>
        ${own ? '<button type="button" class="bs-drop">책가방에서 빼기</button>' : '<button type="button" class="bs-buy">이 책 사기</button>'}
      </div>
    </div>`;
    this.root.querySelector('.bs-x').onclick = () => this.close();
    this.root.querySelector('.bs-back').onclick = () => { this.list(); this.root.querySelector(`.bs-book[data-id="${b.id}"]`)?.focus(); };
    const buy = this.root.querySelector('.bs-buy'), drop = this.root.querySelector('.bs-drop');
    if (buy) buy.onclick = () => { buyBook(b.id); this.o.onBuy?.(b); this.detail(b); this.root.querySelector('.bs-back')?.focus(); };
    if (drop) drop.onclick = () => { dropBook(b.id); this.detail(b); };
    (buy ?? this.root.querySelector('.bs-back'))?.focus();
  }
}
