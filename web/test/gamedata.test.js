// 판정이 읽는 자료(timetables.js · courses.js · cheercharts.js · notes-worker/src/places.json)의 짜임. 손으로 고치는
// 자료라, 표의 모양이 틀어지거나 이름이 서로 어긋나면 순위 서버가 멀쩡한 판을 거절한다.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HALLS, WAY, wayOf, breakOf, SETS, FIXED, SUBJECTS, START_ONLY, legsOf, setOf, todaySet, dayKey } from '../src/timetables.js';
import { COURSES, lineOf, lengthOf } from '../src/courses.js';
import { CHARTS, notesOf, lengthOf as songLength, JUDGE, LATE } from '../src/cheercharts.js';
import { BDAY } from '../src/rankrules.js';
import { RUN } from '../src/pace.js';

const places = JSON.parse(readFileSync(new URL('../../notes-worker/src/places.json', import.meta.url)));
const placeNames = new Set(places.places.map((p) => p.name));

describe('강의실 찾기의 자료', () => {
  test('WAY 는 HALLS 의 아래 삼각형', () => {
    assert.equal(WAY.length, HALLS.length);
    WAY.forEach((row, i) => {
      assert.equal(row.length, i, `${HALLS[i]} 의 줄`);
      for (const m of row) assert.ok(Number.isFinite(m) && m > 0, `${HALLS[i]}: ${m}`);
    });
  });
  test('wayOf: 두 쪽이 같고, 같은 건물 · 모르는 건물은 0', () => {
    for (const a of HALLS) for (const b of HALLS) assert.equal(wayOf(a, b), wayOf(b, a));
    assert.equal(wayOf('인문관', '인문관'), 0);
    assert.equal(wayOf('인문관', '없는관'), 0);
  });
  test('쉬는 시간: 5초 단위, 뛰는 시간보다 김', () => {
    for (const m of [50, 127, 808]) {
      assert.equal(breakOf(m) % 5, 0);
      assert.ok(breakOf(m) > m / RUN);
    }
  });
  test('시간표의 건물은 모두 HALLS 에 있고, Worker 가 현관 자리를 앎', () => {
    for (const s of SETS) {
      assert.equal(s.classes.length, 4, s.id);
      for (const [, h] of s.classes) {
        assert.ok(HALLS.includes(h), `${s.id}: ${h}`);
        assert.ok(placeNames.has(h), `places.json 에 ${h} 가 없음`);
      }
      assert.equal(legsOf(s).length, 3);
    }
    for (const h of HALLS) assert.ok(placeNames.has(h), `places.json 에 ${h} 가 없음`);
  });
  test('늘 같은 수업 · 과목 이름', () => {
    for (const h of Object.keys(FIXED)) assert.ok(HALLS.includes(h), h);
    assert.equal(new Set(SUBJECTS).size, SUBJECTS.length);
    assert.ok(SUBJECTS.length >= 4, '오늘의 시간표가 네 과목을 뽑음');
  });
  test('오늘의 시간표: 1년 동안 네 건물이 다르고, 쉬는 길이는 120 ~ 480 m, 첫 교시만 START_ONLY', () => {
    const d = new Date(2027, 0, 1);
    for (let i = 0; i < 365; i++, d.setDate(d.getDate() + 1)) {
      const key = dayKey(d), set = todaySet(key), halls = set.classes.map((c) => c[1]);
      assert.equal(set.id, `today-${key}`);
      assert.equal(new Set(halls).size, 4, key);
      halls.slice(1).forEach((h, k) => {
        assert.ok(!START_ONLY.includes(h), `${key}: ${h}`);
        const m = wayOf(halls[k], h);
        assert.ok(m >= 120 && m <= 480, `${key}: ${halls[k]} → ${h} ${m} m`);
      });
    }
  });
  test('setOf', () => {
    assert.equal(setOf('arts'), SETS[0]);
    assert.equal(setOf('today').today, true);
    assert.equal(setOf('law'), undefined);
  });
});

describe('캠퍼스 달리기의 코스', () => {
  test('id 가 겹치지 않고, 문 사이마다 꺾임 목록이 하나', () => {
    assert.equal(new Set(COURSES.map((c) => c.id)).size, COURSES.length);
    for (const c of COURSES) {
      assert.match(c.id, /^[a-z_]+$/, '순위표 이름(race:<id>)에 쓰는 글자');
      assert.equal(c.legs.length, c.gates.length - 1, c.id);
      assert.equal(lineOf(c).length, c.gates.length + c.legs.flat().length);
    }
  });
  test('문 사이(곧은 거리)는 15 ~ 80 m, 코스 길이는 문 사이의 합 이상', () => {
    for (const c of COURSES) {
      let straight = 0;
      for (let k = 1; k < c.gates.length; k++) {
        const d = Math.hypot(c.gates[k][0] - c.gates[k - 1][0], c.gates[k][1] - c.gates[k - 1][1]);
        assert.ok(d > 15 && d < 80, `${c.id} ${k}: ${d.toFixed(1)} m`);
        straight += d;
      }
      assert.ok(lengthOf(c) >= straight - 1e-9, c.id);
    }
  });
});

describe('응원 연습의 박자표', () => {
  test('마디는 여덟 칸, 아는 동작 글자만', () => {
    for (const c of CHARTS) {
      assert.match(c.id, /^[a-z]+$/, '순위표 이름(cheer:<id>)에 쓰는 글자');
      for (const b of c.bars) assert.match(b, /^[cusj.]{8}$/, `${c.id}: ${b}`);
    }
  });
  test('박자 시각은 차례대로, 노래 길이 안', () => {
    for (const c of CHARTS) {
      const notes = notesOf(c);
      assert.ok(notes.length > 20);
      for (let i = 1; i < notes.length; i++) assert.ok(notes[i].t > notes[i - 1].t);
      assert.ok(notes.at(-1).t < songLength(c));
    }
  });
  test('판정 창은 좁은 것부터, LATE 는 가장 넓은 창', () => {
    for (let i = 1; i < JUDGE.length; i++) assert.ok(JUDGE[i].w > JUDGE[i - 1].w && JUDGE[i].pts < JUDGE[i - 1].pts);
    assert.equal(LATE, JUDGE.at(-1).w);
  });
});

describe('출발할 곳(places.json)', () => {
  test('생일 축하의 건물은 모두 자리가 있음', () => {
    for (const h of BDAY.HALLS) assert.ok(placeNames.has(h), h);
    assert.ok(Number.isFinite(places.bday.x) && Number.isFinite(places.bday.y));
  });
  test('자리는 수, 부스는 [x, y]', () => {
    for (const p of places.places) assert.ok(typeof p.name === 'string' && Number.isFinite(p.x) && Number.isFinite(p.y), JSON.stringify(p));
    for (const b of places.booths) assert.ok(b.length === 2 && b.every(Number.isFinite));
    assert.ok(places.places.filter((p) => !p.north).length > 10);
  });
});
