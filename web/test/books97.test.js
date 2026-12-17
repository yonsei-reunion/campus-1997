// 오늘의 책 평대의 책 (src/books97.js): 책 자료와 계절 · 주소 규칙.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL, BOOKS, SEASON_DAY, booksFor, pickBooks, issueOf, namesOf, inkOf, won, coverUrl, coverSite } from '../src/books97.js';
import { TEXTS } from '../src/texts97.js';
import { onulBoards } from '../src/onulboards.js';

test('책마다 id 가 다르고, 제목 · 지은이 · 실린 지면 · 소개가 있다', () => {
  assert.equal(new Set(BOOKS.map((b) => b.id)).size, BOOKS.length);
  for (const b of BOOKS) {
    assert.match(b.id, /^[a-z0-9]+$/, b.id);                       // (주소에 그대로 들어감)
    assert.ok(b.t && b.by && b.say, b.id);
    assert.match(b.at[0], /^1997-\d\d-\d\d$/, b.id);
    assert.ok(Number.isInteger(b.at[1]) && b.at[2], b.id);
    assert.ok(b.say.length <= 80, `${b.id}: 소개 ${b.say.length}자`);
    assert.ok(inkOf(b.id) && namesOf(b).length, b.id);
  }
});

test('평대의 책 더미(6 x 6)보다 책이 많지 않다', () => {
  assert.ok(BOOKS.length <= 36);
});

test('계절마다 그때까지 지면에 나온 책만 놓인다', () => {
  assert.equal(booksFor('spring').length, 27);
  assert.equal(booksFor('summer').length, 27);
  assert.equal(booksFor('september').length, 33);
  assert.equal(booksFor('autumn').length, BOOKS.length);
  for (const s of Object.keys(SEASON_DAY)) for (const b of booksFor(s)) assert.ok(!b.from || b.from <= SEASON_DAY[s], `${s} ${b.id}`);
  assert.ok(booksFor('spring').some((b) => b.id === 'capital'));   // (오래된 책은 네 계절 모두)
  assert.ok(!booksFor('summer').some((b) => b.id === 'bookchin'));
});

test('책가방 주소의 책: 아는 id 만, 한 번씩, 적힌 차례로', () => {
  assert.deepEqual(pickBooks('toji.walden.nope.toji').map((b) => b.id), ['toji', 'walden']);
  assert.deepEqual(pickBooks('walden,toji').map((b) => b.id), ['walden', 'toji']);
  assert.deepEqual(pickBooks(null), []);
  assert.deepEqual(pickBooks(''), []);
});

test('표지 그림: CORS 로 주는 두 곳(알라딘 · 예스24)의 주소와 1997년이나 그 전의 판', () => {
  const withArt = BOOKS.filter((b) => b.c);
  assert.ok(withArt.length >= 20, `표지 ${withArt.length}권`);
  for (const b of BOOKS) {
    if (!b.c) { assert.equal(coverUrl(b), null, b.id); assert.equal(b.ed, undefined, b.id); continue; }
    assert.match(b.c, /^https:\/\/(image\.aladin\.co\.kr\/product\/\d+\/\d+\/cover200\/[0-9A-Za-z_]+\.(jpg|gif)|image\.yes24\.com\/goods\/\d+\/L)$/, b.id);
    const y = Number(b.ed?.match(/(\d{4})년/)?.[1]);
    assert.ok(y >= 1980 && y <= 1997, `${b.id}: ${b.ed}`);
    assert.ok(coverSite(b), b.id);
  }
  assert.equal(new Set(withArt.map((b) => b.c)).size, withArt.length);
});

test('표지 그림의 크기: 그릴 너비에 맞게', () => {
  const al = BOOKS.find((b) => b.c?.includes('aladin')), ye = BOOKS.find((b) => b.c?.includes('yes24'));
  assert.match(coverUrl(al, 96), /\/cover150\//);
  assert.match(coverUrl(al, 192), /\/cover200\//);
  assert.match(coverUrl(ye, 96), /\/M$/);
  assert.match(coverUrl(ye, 192), /\/L$/);
});

test('슬기샘의 수업 교재: 수업 · 근거 · 소개가 있고 id 가 평대의 책과 겹치지 않는다', () => {
  assert.equal(new Set(ALL.map((b) => b.id)).size, ALL.length);
  assert.equal(ALL.length, BOOKS.length + TEXTS.length);
  assert.ok(TEXTS.length >= 12 && TEXTS.length <= 24, `교재 ${TEXTS.length}권`);       // (진열대 그림 6 x 4 칸)
  for (const b of TEXTS) {
    assert.match(b.id, /^[a-z0-9]+$/, b.id);
    assert.ok(b.t && b.by && b.pub && b.course && b.col && b.src && b.say, b.id);
    assert.ok(b.say.length <= 80, `${b.id}: 소개 ${b.say.length}자`);
    assert.match(b.src, /(199[6-9])년 \d+월/, b.id);                               // (근거의 저장 · 발행 연월)
    assert.ok(['y', 'n'].includes(b.sure), b.id);
    assert.equal(b.won, null, b.id);                                              // (1997년 값이 적힌 자료 없음)
    assert.ok(inkOf(b.id) && namesOf(b).length, b.id);
    if (!b.c) { assert.equal(coverUrl(b), null, b.id); assert.equal(b.ed, undefined, b.id); continue; }
    assert.match(b.c, /^https:\/\/image\.aladin\.co\.kr\/product\/\d+\/\d+\/cover200\/[0-9A-Za-z_]+\.(jpg|gif)$/, b.id);
    const y = Number(b.ed?.match(/(\d{4})년/)?.[1]);
    assert.ok(y >= 1980 && y <= 1997, `${b.id}: ${b.ed}`);
  }
  assert.ok(TEXTS.filter((b) => b.sure === 'y').length >= 10);
});

test('책가방 주소에는 교재도 실린다', () => {
  assert.deepEqual(pickBooks('psych.toji.psych').map((b) => b.id), ['psych', 'toji']);
});

test('실린 곳과 값의 글', () => {
  assert.equal(issueOf(BOOKS.find((b) => b.id === 'capital')), '연세춘추 1997년 11월 3일 1면');
  assert.equal(won(9900), '9,900원');
});

test('오늘의 책 메모판 둘: 골목 쪽은 구역 0, 안쪽은 구역 5', () => {
  const c = Math.cos(0.0542), s = Math.sin(0.0542);
  const door = { front: { a: [-134.1, -523.3], t: [-c, -s], n: [-s, c], len: 8.3 }, z: 21.9 };
  const [out, inn] = onulBoards(door);
  assert.equal(out.zone, 0);
  assert.equal(inn.zone, 5);
  assert.equal(out.name, inn.name);
  const depth = (b) => -((b.x - door.front.a[0]) * door.front.n[0] + (b.y - door.front.a[1]) * door.front.n[1]);
  assert.ok(Math.abs(depth(out) - 0.08) < 1e-6);                   // (유리 면: blender/lane13.py)
  assert.ok(depth(inn) > 0.5);
  assert.ok(Math.abs(Math.sin(out.yaw) - door.front.n[0]) < 1e-6 && Math.abs(Math.cos(out.yaw) - door.front.n[1]) < 1e-6);   // (골목을 봄)
});
