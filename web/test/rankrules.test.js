// 전체 순위의 판정 규칙(src/rankrules.js). 브라우저와 Worker 가 같은 코드로 판을 다시 셈하므로, 여기서 정상 판은
// 통과하고 속인 판은 정해진 까닭으로 거절되는지를 게임마다 본다.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  judge, parseBoard, boardTitle, showValue, showDetail, photoScore, callLimit, meetLimit, cheerPoints,
  pickPhotos, pickHalls, pickMeet, rng, raceBoard, cheerBoard, classBoard, PHOTO, BDAY, PAGER, SHOOT,
} from '../src/rankrules.js';
import { COURSES, courseOf } from '../src/courses.js';
import { chartOf, notesOf, lengthOf, JUDGE as CHEER_JUDGE } from '../src/cheercharts.js';
import { SETS, legsOf, todaySet } from '../src/timetables.js';
import { RUN } from '../src/pace.js';
import { Walker } from './helpers/walker.js';

const items = JSON.parse(readFileSync(new URL('../public/data/photoquiz.json', import.meta.url))).items;
const places = JSON.parse(readFileSync(new URL('../../notes-worker/src/places.json', import.meta.url)));
const SEED = 'deadbeef';

const ok = (res) => { assert.equal(res.error, undefined, `거절됨: ${res.error}`); return res; };
const rejected = (res, why) => assert.equal(res.error, why);

// ---------------------------------------------------------------- boards
describe('parseBoard', () => {
  test('판 하나짜리 게임', () => {
    for (const g of ['shoot', 'photo', 'bday', 'pager']) assert.deepEqual(parseBoard(g), { game: g });
  });
  test('코스 · 곡 · 시간표가 붙는 게임', () => {
    assert.deepEqual(parseBoard('race:loop'), { game: 'race', course: 'loop' });
    assert.deepEqual(parseBoard('cheer:hard'), { game: 'cheer', chart: 'hard' });
    assert.deepEqual(parseBoard('class:arts'), { game: 'class', set: 'arts', easy: false, today: null });
    assert.deepEqual(parseBoard('class:sci:easy'), { game: 'class', set: 'sci', easy: true, today: null });
    assert.deepEqual(parseBoard('class:today-20261205'), { game: 'class', set: 'today-20261205', easy: false, today: '20261205' });
  });
  test('모르는 이름 · 형식은 null', () => {
    for (const b of ['race:nowhere', 'cheer:loud', 'class:law', 'class:today-2026', 'tennis', '', 'x'.repeat(49), 42, null, undefined]) {
      assert.equal(parseBoard(b), null, String(b));
    }
  });
  test('순위표 이름을 만드는 함수와 짝이 맞음', () => {
    for (const c of COURSES) assert.equal(parseBoard(raceBoard(c.id)).course, c.id);
    assert.equal(parseBoard(cheerBoard('easy')).chart, 'easy');
    assert.equal(parseBoard(classBoard('econ', true)).easy, true);
    assert.equal(classBoard('econ', false), 'class:econ');
  });
});

describe('boardTitle · showValue · showDetail', () => {
  test('제목', () => {
    assert.equal(boardTitle('shoot'), '1분 슛 게임');
    assert.equal(boardTitle('race:baekyang'), '캠퍼스 달리기 · 백양로 직선 주로');
    assert.equal(boardTitle('cheer:easy'), '응원 연습 · 천천히');
    assert.equal(boardTitle('class:arts:easy'), '강의실 찾기 · 문과대학 · 쉬운 판');
    assert.equal(boardTitle('class:today-20261205'), '강의실 찾기 · 오늘의 시간표 (12월 5일)');
    assert.equal(boardTitle('nope'), 'nope');
  });
  test('값', () => {
    assert.equal(showValue('shoot', 12), '12골');
    assert.equal(showValue('photo', 4321), '4,321점');
    assert.equal(showValue('race', 75.5), '1:15.50');
    assert.equal(showValue('race', 9.04), '0:09.04');
    assert.equal(showValue('class', 130.2), '2:10.2');
    assert.equal(showValue('class', 130.2, { late: 2 }), '2:10.2 · 지각 2');
    assert.equal(showValue('bday', 61), '1:01.0');
  });
  test('작은 글씨', () => {
    assert.equal(showDetail('shoot', { makes: 3, shots: 4, threes: 1 }), '75% · 슛 4 · 3점 1');
    assert.equal(showDetail('shoot', { makes: 3, shots: 4, threes: 0 }), '75% · 슛 4');
    assert.equal(showDetail('pager', { calls: 3, right: 2 }), '3통 · 암호 2개');
    assert.equal(showDetail('cheer', { acc: 0.876, combo: 40 }), '정확도 88% · 콤보 40');
    assert.equal(showDetail('race', {}), '');
  });
});

describe('점수 · 시간 한도', () => {
  test('사진: 가깝고 방향이 맞으면 만점, 멀면 0', () => {
    assert.deepEqual(photoScore(0, 0), { pos: PHOTO.POS, dir: PHOTO.DIR, total: PHOTO.POS + PHOTO.DIR });
    assert.deepEqual(photoScore(PHOTO.D_ZERO, 0), { pos: 0, dir: 0, total: 0 });
    assert.equal(photoScore(22, 40).total, 350 + 150);
  });
  test('삐삐: 5초 단위로 올림', () => {
    assert.equal(callLimit(0), 20);
    assert.equal(meetLimit(0), 15);
    assert.equal(callLimit(100) % 5, 0);
    assert.ok(callLimit(100) >= 20 + (100 * 1.35) / RUN);
  });
  test('응원: 판정 창과 콤보', () => {
    assert.deepEqual(cheerPoints(0, 0), { j: 0, pts: 1000 });
    assert.deepEqual(cheerPoints(-0.06, 0), { j: 1, pts: 700 });
    assert.equal(cheerPoints(0.2, 0), null);
    assert.equal(cheerPoints(0, 40).pts, 2000);
    assert.equal(cheerPoints(0, 99).pts, 2000, '콤보는 40까지만 셈');
    assert.equal(CHEER_JUDGE.length, 3);
  });
});

// ---------------------------------------------------------------- seeded draws (the server's seed decides the round)
describe('씨앗으로 뽑기', () => {
  test('같은 씨앗은 같은 값(Worker 와 브라우저가 같은 판을 냄)', () => {
    const a = rng(SEED), b = rng(SEED);
    for (let i = 0; i < 5; i++) assert.equal(a(), b());
    const r = rng('0123abcd');
    assert.deepEqual([r(), r()], [0.7868609977886081, 0.8850087390746921]);
    assert.equal(rng(12345)(), 0.9797282677609473);
  });
  test('사진 다섯 장: 고정 씨앗의 결과, 정답끼리 SEP 넘게 떨어짐', () => {
    const round = pickPhotos(items, rng(SEED));
    assert.deepEqual(round.map((q) => q.id), ['gym96', 'amphitheater', 'library', 'daewoo96', 'haetae']);
    for (const p of round) for (const q of round) if (p !== q) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) >= PHOTO.SEP);
  });
  test('친구가 선 건물 넷', () => {
    const has = (n) => places.places.some((p) => p.name === n);
    assert.deepEqual(pickHalls(has, rng(SEED)), ['백주년기념관', '체육관', '제1공학관', '중앙도서관']);
  });
  test('만날 곳: 80 ~ 230 m, 쓴 곳에서 40 m 밖', () => {
    const starts = places.places.filter((p) => !p.north), used = [], rnd = rng(SEED);
    const a = pickMeet(starts, 0, 0, used, rnd), b = pickMeet(starts, a.x, a.y, used, rnd);
    assert.ok(Math.hypot(a.x, a.y) > 80 && Math.hypot(a.x, a.y) < 230);
    assert.ok(Math.hypot(b.x - a.x, b.y - a.y) >= 40);
    assert.equal(used.length, 2);
  });
});

// ---------------------------------------------------------------- judging: the walker's way (checkWay)
const raceLog = (id, speed = 5) => {
  const c = courseOf(id), w = new Walker({ x: c.gates[0][0], y: c.gates[0][1] });
  w.ev('go');
  for (let k = 1; k < c.gates.length; k++) w.walkPath([...(c.legs?.[k - 1] || []), c.gates[k]], speed).ev('g', k);
  return w;
};

describe('캠퍼스 달리기', () => {
  test('코스를 따라 달린 판: 시간과 구간 기록', () => {
    const w = raceLog('baekyang');
    const res = ok(judge('race:baekyang', w.log));
    assert.equal(res.game, 'race');
    assert.ok(Math.abs(res.value - w.t) < 0.01);
    assert.equal(res.detail.splits.length, courseOf('baekyang').gates.length - 1);
    assert.equal(res.sort, Math.round(res.value * 100));
  });
  test('모든 코스가 달릴 수 있는 빠르기 안에서 통과', () => {
    for (const c of COURSES) ok(judge(raceBoard(c.id), raceLog(c.id, RUN * 0.95).log));
  });
  test('한 점이 순간 이동', () => {
    const w = raceLog('loop'), log = structuredClone(w.log);
    log[40][2] += 20;
    rejected(judge('race:loop', log), '뛰는 것보다 빨라요');
  });
  test('한 번에는 넘지 않아도 몇 초 동안 뛰는 것보다 빠름(PACE 창)', () => {
    rejected(judge('race:loop', raceLog('loop', RUN * 1.15).log), '뛰는 것보다 빨라요');
  });
  test('궤적이 끊김', () => {
    const log = raceLog('loop').log.filter((e, i) => !(i > 20 && i < 25));
    rejected(judge('race:loop', log), '궤적이 끊겼어요');
  });
  test('시간이 거꾸로', () => {
    const log = structuredClone(raceLog('loop').log);
    log[30][0] = log[29][0] - 0.1;
    rejected(judge('race:loop', log), '시간이 거꾸로');
  });
  test('모르는 사건 · 잘못된 값 · 빈 기록', () => {
    const log = raceLog('loop').log;
    rejected(judge('race:loop', [...log.slice(0, 5), [log[5][0], 'zz', 0, 0], ...log.slice(5)]), '모르는 사건 zz');
    rejected(judge('race:loop', [...log.slice(0, 5), [log[5][0], 'p', NaN, 0], ...log.slice(5)]), '기록 값');
    rejected(judge('race:loop', []), '기록이 비었어요');
    rejected(judge('race:loop', 'log'), '기록이 비었어요');
  });
  test('결승 뒤에 기록 · 문을 건너뜀 · 다른 출발선', () => {
    const w = raceLog('loop');
    rejected(judge('race:loop', [...w.log, [w.t + 0.1, 'p', w.x, w.y]]), '결승 뒤의 기록');
    rejected(judge('race:loop', w.log.filter((e) => !(e[1] === 'g' && e[4] === 3))), '문 수');
    rejected(judge('race:baekyang', w.log), '출발선');
  });
  test('모르는 순위표', () => {
    assert.deepEqual(judge('race:nowhere', raceLog('loop').log), { error: '모르는 순위표' });
  });
});

// ---------------------------------------------------------------- shoot (not moving: no pace check)
const shootLog = ({ shots = 10, makeEvery = 2, gap = 2, len = SHOOT.TIME } = {}) => {
  const w = new Walker({ t: 3 });
  w.ev('go');
  const go = w.t;
  for (let i = 0; i < shots; i++) {
    w.pass(gap).ev('sh', i % 3 === 0 ? 1 : 0);
    if (i % makeEvery === 0) w.pass(1).ev('mk', i).pass(-1);
  }
  w.t = go + len;
  return w.ev('end').log.sort((a, b) => a[0] - b[0]);
};

describe('1분 슛 게임', () => {
  test('들어간 수 · 성공률 · 3점', () => {
    const res = ok(judge('shoot', shootLog()));
    assert.equal(res.value, 5);
    assert.deepEqual(res.detail, { makes: 5, shots: 10, threes: 2 });   // (3점: 0 · 3 · 6 · 9번, 들어감: 짝수 번)
    assert.equal(res.sort, -(5 * 100000 + 5000));
  });
  test('경기 시간이 60초가 아님', () => rejected(judge('shoot', shootLog({ len: 50 })), '경기 시간'));
  test('슛 사이가 너무 짧음', () => rejected(judge('shoot', shootLog({ gap: 0.5 })), '슛 사이가 너무 짧아요'));
  test('없는 슛이 들어감', () => {
    const log = shootLog();
    log.find((e) => e[1] === 'mk')[4] = 99;
    rejected(judge('shoot', log), '들어간 슛');
  });
  test('코트 밖', () => {
    const log = shootLog();
    log.splice(3, 0, [log[2][0], 'p', 40, 0]);
    rejected(judge('shoot', log), '코트 밖');
  });
});

// ---------------------------------------------------------------- photo
const photoLog = (round, { late = 0 } = {}) => {
  const w = new Walker();
  round.forEach((q, i) => {
    w.jump('q', q.x + 100, q.y, i).walkTo(q.x, q.y, 5);
    if (late) w.stand(late);
    w.ev('a', i, q.bearing);
  });
  return w.log;
};

describe('이곳은 어디?', () => {
  const round = pickPhotos(items, rng(SEED));
  test('다섯 곳을 제자리 · 제 방향에서 찍으면 만점', () => {
    const res = ok(judge('photo', photoLog(round), { seed: SEED, items }));
    assert.equal(res.value, round.length * (PHOTO.POS + PHOTO.DIR));
    assert.deepEqual(res.detail.items.map((x) => x.id), round.map((q) => q.id));
  });
  test('씨앗과 다른 문제를 풂', () => {
    rejected(judge('photo', photoLog(round), { seed: '00000001', items }), '출발한 곳');
  });
  test('시간 초과 뒤에 찍음', () => {
    rejected(judge('photo', photoLog(round, { late: PHOTO.LIMIT }), { seed: SEED, items }), '시간 초과 뒤에 찍음');
  });
  test('문제 자료가 없음', () => rejected(judge('photo', photoLog(round), { seed: SEED }), '문제 자료가 없어요'));
});

// ---------------------------------------------------------------- class
const placeOf = (n) => places.places.find((p) => p.name === n);
const classLog = (set, { speed = 5, rest = 0 } = {}) => {
  const p0 = placeOf(set.classes[0][1]), w = new Walker({ x: p0.x, y: p0.y });
  w.ev('go');
  set.classes.slice(1).forEach(([, hall], i) => {
    const p = placeOf(hall);
    if (rest) w.stand(rest);
    w.walkTo(p.x, p.y, speed).ev('ar', i + 1);
  });
  return w;
};

describe('강의실 찾기', () => {
  const ctx = { places, today: '20261205' };
  test('시간표대로 현관에 닿은 판', () => {
    const set = SETS.find((s) => s.id === 'arts'), w = classLog(set);
    const res = ok(judge('class:arts', w.log, ctx));
    assert.equal(res.detail.late, 0);
    assert.equal(res.detail.splits.length, set.classes.length - 1);
    assert.ok(Math.abs(res.value - w.t) < 0.1);
  });
  test('쉬는 시간을 넘기면 지각, 지각이 적은 판이 앞', () => {
    const set = SETS.find((s) => s.id === 'arts');
    const slow = ok(judge('class:arts', classLog(set, { rest: Math.max(...legsOf(set)) }).log, ctx));
    const fast = ok(judge('class:arts', classLog(set).log, ctx));
    assert.equal(slow.detail.late, set.classes.length - 1);
    assert.ok(fast.sort < slow.sort);
    assert.equal(showValue('class', slow.value, slow.detail).includes('지각 3'), true);
  });
  test('다른 건물 앞에 닿음', () => {
    const set = SETS.find((s) => s.id === 'arts'), log = classLog(set).log;
    rejected(judge('class:econ', log, ctx), '첫 건물');
  });
  test('오늘의 시간표: 그날 것만', () => {
    const set = todaySet('20261205');
    ok(judge('class:today-20261205', classLog(set).log, ctx));
    rejected(judge('class:today-20261201', classLog(set).log, ctx), '지난 날의 시간표');
  });
  test('브라우저(places 없음)는 자리 검사를 건너뜀', () => {
    ok(judge('class:arts', classLog(SETS[0]).log, {}));
  });
});

// ---------------------------------------------------------------- bday
describe('생일 축하', () => {
  const front = (n) => places.places.find((p) => p.name === n && p.front) || placeOf(n);
  const bdayLog = (seed) => {
    const halls = pickHalls((n) => !!front(n), rng(seed));
    const w = new Walker({ x: places.bday.x, y: places.bday.y });
    w.ev('go');
    halls.forEach((h, i) => { const p = front(h); w.walkTo(p.x, p.y, RUN).ev('pk', i); });
    return w.walkTo(places.bday.x, places.bday.y, RUN).ev('fin');
  };
  test('씨앗이 정한 친구 넷을 모아 돌아옴', () => {
    const w = bdayLog(SEED);
    assert.ok(w.t <= BDAY.LIMIT, `시험 판이 ${w.t} s`);
    const res = ok(judge('bday', w.log, { seed: SEED, places }));
    assert.ok(Math.abs(res.value - w.t) < 0.1);
  });
  test('다른 씨앗의 친구', () => {
    rejected(judge('bday', bdayLog(SEED).log, { seed: '12345678', places }), '친구를 만난 곳');
  });
});

// ---------------------------------------------------------------- pager
describe('삐삐 호출', () => {
  const starts = places.places.filter((p) => !p.north);
  const nearestBooth = (x, y) => places.booths.reduce((b, c) => (Math.hypot(c[0] - x, c[1] - y) < Math.hypot(b[0] - x, b[1] - y) ? c : b));
  const pagerLog = (seed) => {
    const used = [], rnd = rng(seed), s = starts[0], w = new Walker({ x: s.x, y: s.y });
    w.ev('go');
    for (let n = 1; n <= PAGER.PAGES; n++) {
      w.ev('pg', n);
      const [bx, by] = nearestBooth(w.x, w.y), d = Math.hypot(bx - w.x, by - w.y);
      if (d > 1) w.walkTo(bx + ((w.x - bx) / d), by + ((w.y - by) / d), RUN);
      w.jump('lf', bx, by).stand(1).ev('cn').stand(2).ev('ans', n === 2 ? 0 : 1);
      if (n < PAGER.PAGES) {
        w.ev('ag');
        const m = pickMeet(starts, bx, by, used, rnd);
        w.walkTo(m.x, m.y, RUN).ev('mt');
      }
    }
    return w.ev('end', 1);
  };
  test('세 통을 받고 두 번 만남: 남은 시간이 점수', () => {
    const res = ok(judge('pager', pagerLog(SEED).log, { seed: SEED, places }));
    assert.equal(res.detail.calls, 3);
    assert.equal(res.detail.right, 2);
    assert.ok(res.value > 200);
  });
  test('브라우저는 점수를 셈하지 않음(-1)', () => {
    assert.equal(ok(judge('pager', pagerLog(SEED).log, {})).value, -1);
  });
  test('씨앗과 다른 만날 곳', () => {
    rejected(judge('pager', pagerLog(SEED).log, { seed: '12345678', places }), '만날 곳이 아니에요');
  });
  test('삐삐 없이 수화기', () => {
    const log = pagerLog(SEED).log.filter((e) => !(e[1] === 'pg' && e[4] === 1));
    rejected(judge('pager', log, { seed: SEED, places }), '삐삐 없이 수화기');
  });
});

// ---------------------------------------------------------------- cheer
describe('응원 연습', () => {
  const cheerLog = (id, off = () => 0, skip = () => false) => {
    const c = chartOf(id), notes = notesOf(c), w = new Walker();
    w.ev('st', 0);
    notes.forEach((n, i) => { if (!skip(i)) { w.t = n.t + off(i); w.ev('ht', i, off(i)); } });
    w.t = lengthOf(c) + 0.6;
    return { log: w.ev('end').log, notes };
  };
  test('모두 맞으면 정확도 1, 콤보는 박자 수', () => {
    const { log, notes } = cheerLog('easy');
    const res = ok(judge('cheer:easy', log));
    assert.equal(res.detail.acc, 1);
    assert.equal(res.detail.combo, notes.length);
    assert.deepEqual(res.detail.counts, [notes.length, 0, 0, 0]);
  });
  test('놓친 동작은 콤보를 끊음', () => {
    const { log, notes } = cheerLog('normal', () => 0, (i) => i === 10);
    const res = ok(judge('cheer:normal', log));
    assert.equal(res.detail.counts[3], 1);
    assert.equal(res.detail.combo, notes.length - 11);
  });
  test('적은 때와 친 때가 다름', () => {
    const { log } = cheerLog('easy');
    log[3][0] += 0.3;
    rejected(judge('cheer:easy', log), '동작의 때');
  });
  test('노래가 끝나기 전에 끝', () => {
    const log = [[0, 'st', 0, 0, 0], [10, 'end', 0, 0]];
    rejected(judge('cheer:easy', log), '노래가 끝나기 전');
  });
});
