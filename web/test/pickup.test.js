// 농구 시합(src/pickup.js)의 자료와 셈(src/pickuprules.js): 선수 열둘, 코트와 인원, 팀 짜기, 3점 라인, 슛 확률, 전적.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { POS, STATS, ROSTER, IDS, MODES, LENGTHS, LEVELS, GOALS, GAUGE, SPOTS, DIM, rankOf, draft, isThree, shotChance, tally, releaseName } from '../src/pickuprules.js';
import { mulberry32 } from '../src/prng.js';
import { isWoman } from '../src/who.js';
import { GAME_LIST, NO_RANK } from '../src/games.js';

describe('선수', () => {
  test('열둘이고 서연(p11)은 없음', () => {
    assert.equal(IDS.length, 12);
    assert.ok(!IDS.includes('p11'));
  });
  test('남자 모델 아홉이 모두 있고 여자는 셋', () => {
    const men = ['p01', 'p02', 'p03', 'p04', 'p05', 'p06', 'p07', 'p08', 'p16'];
    for (const id of men) assert.ok(IDS.includes(id) && !isWoman(id), id);
    assert.deepEqual(IDS.filter(isWoman).sort(), ['p09', 'p13', 'p15']);
    assert.equal(IDS.length, men.length + 3);
  });
  test('교수님(p07)은 가장 느리고, 중거리슛 · 패스는 위에서 셋 안', () => {
    const top3 = (k) => IDS.map((id) => ROSTER[id][k]).sort((a, b) => b - a)[2];
    assert.equal(Math.min(...IDS.map((id) => ROSTER[id].spd)), ROSTER.p07.spd);
    assert.ok(ROSTER.p07.sht >= top3('sht') && ROSTER.p07.pas >= top3('pas'));
  });
  test('포지션마다 둘이나 셋', () => {
    for (const pos of Object.keys(POS)) {
      const n = IDS.filter((id) => ROSTER[id].pos === pos).length;
      assert.ok(n === 2 || n === 3, `${pos}: ${n}`);
    }
  });
  test('덩크는 성구(p04)만', () => {
    assert.deepEqual(IDS.filter((id) => ROSTER[id].dunk), ['p04']);
  });
  test('포지션이 있고 능력치는 40 ~ 99 의 정수', () => {
    for (const id of IDS) {
      const st = ROSTER[id];
      assert.ok(POS[st.pos], `${id} 의 포지션 ${st.pos}`);
      for (const [k] of STATS) assert.ok(Number.isInteger(st[k]) && st[k] >= 40 && st[k] <= 99, `${id}.${k} = ${st[k]}`);
    }
  });
  test('능력치가 같은 선수가 없고 포지션 다섯이 모두 있음', () => {
    const lines = IDS.map((id) => STATS.map(([k]) => ROSTER[id][k]).join(','));
    assert.equal(new Set(lines).size, IDS.length);
    assert.deepEqual([...new Set(IDS.map((id) => ROSTER[id].pos))].sort(), Object.keys(POS).sort());
  });
  test('가드는 센터보다 빠르고 패스가 좋고, 센터는 리바운드가 좋음', () => {
    const avg = (pos, k) => { const l = IDS.filter((id) => ROSTER[id].pos === pos); return l.reduce((s, id) => s + ROSTER[id][k], 0) / l.length; };
    assert.ok(avg('PG', 'spd') > avg('C', 'spd'));
    assert.ok(avg('PG', 'pas') > avg('C', 'pas'));
    assert.ok(avg('C', 'reb') > avg('PG', 'reb'));
    assert.ok(avg('SG', 'tre') > avg('PF', 'tre'));
  });
});

describe('슛을 놓는 때', () => {
  test('선수마다 점프 꼭대기 앞뒤 0.1초 안, 세 가지 넘게 다름', () => {
    for (const id of IDS) assert.ok(Number.isFinite(ROSTER[id].rel) && ROSTER[id].rel >= -0.1 && ROSTER[id].rel <= 0.05, id);
    assert.ok(new Set(IDS.map((id) => ROSTER[id].rel)).size >= 3);
    assert.equal(releaseName(-0.1), '아주 빠름 · 올라가며');
    assert.equal(releaseName(0), '점프 꼭대기');
  });
});

describe('코트와 인원', () => {
  test('하프코트는 3 : 3 · 4 : 4, 풀코트는 3 : 3 ~ 6 : 6', () => {
    assert.deepEqual(MODES.half.sizes, [3, 4]);
    assert.deepEqual(MODES.full.sizes, [3, 4, 5, 6]);
  });
  test('인원마다 공격 자리가 그 수만큼', () => {
    for (const n of MODES.full.sizes) {
      assert.equal(SPOTS[n].length, n);
      for (const [out, lat] of SPOTS[n]) assert.ok(out >= 0 && out < 9 && Math.abs(lat) <= DIM.wide, `${n}: ${out}, ${lat}`);
    }
  });
  test('동네 농구: 시간제 · 11점 · 21점', () => {
    assert.deepEqual(GOALS, [0, 11, 21]);
  });
  test('시간과 난이도', () => {
    assert.deepEqual(LENGTHS, [2, 3, 5]);
    assert.deepEqual(Object.keys(LEVELS), ['easy', 'normal', 'hard']);
    assert.ok(LEVELS.easy.err > LEVELS.hard.err && LEVELS.easy.contest < LEVELS.hard.contest);
    // (앞을 막은 수비를 밀다 공을 뺏기기까지의 시간: 어려울수록 짧음)
    assert.ok(LEVELS.easy.push > LEVELS.normal.push && LEVELS.normal.push > LEVELS.hard.push);
  });
  test('게임 목록에 있고 전체 순위는 없음', () => {
    assert.ok(GAME_LIST.some(([k]) => k === 'pickup'));
    assert.ok(NO_RANK.includes('pickup'));
  });
});

describe('draft', () => {
  test('모든 선수 · 인원에서 두 팀이 n 명씩, 겹치지 않고, 고른 선수는 우리 팀', () => {
    for (const hero of IDS) for (const n of MODES.full.sizes) for (let seed = 1; seed <= 5; seed++) {
      const [us, them] = draft(hero, n, mulberry32(seed * 97 + n));
      assert.equal(us.length, n);
      assert.equal(them.length, n);
      assert.ok(us.includes(hero));
      const all = [...us, ...them];
      assert.equal(new Set(all).size, 2 * n);
      for (const id of all) assert.ok(ROSTER[id], id);
    }
  });
  test('팀은 포지션 차례(가드 → 센터)', () => {
    for (const n of MODES.full.sizes) for (const t of draft('p03', n, mulberry32(n))) {
      for (let i = 1; i < t.length; i++) assert.ok(rankOf(t[i - 1]) <= rankOf(t[i]));
    }
  });
  test('6 : 6 은 열둘이 모두 뜀', () => {
    const [us, them] = draft('p04', 6, mulberry32(7));
    assert.deepEqual([...us, ...them].sort(), [...IDS].sort());
  });
  test('같은 씨앗이면 같은 팀', () => {
    assert.deepEqual(draft('p09', 4, mulberry32(42)), draft('p09', 4, mulberry32(42)));
  });
  test('두 팀에 가드와 골 밑 선수가 하나씩은 있음(3 : 3 도)', () => {
    for (let seed = 1; seed <= 20; seed++) for (const t of draft('p05', 3, mulberry32(seed))) {
      assert.ok(t.some((id) => rankOf(id) <= 1), `가드 없음: ${t}`);
      assert.ok(t.some((id) => rankOf(id) >= 3), `골 밑 없음: ${t}`);
    }
  });
  test('못 고르는 선수 · 인원은 거절', () => {
    assert.throws(() => draft('p11', 4));
    assert.throws(() => draft('p04', 7));
    assert.throws(() => draft('p04', 2));
  });
});

describe('isThree', () => {
  test('골대 앞은 반원 6.25 m, 골대 옆은 직선', () => {
    assert.equal(isThree(6.2, 0), false);
    assert.equal(isThree(6.3, 0), true);
    assert.equal(isThree(4.5, 4.5), true);
    assert.equal(isThree(4.3, 4.3), false);
    assert.equal(isThree(-1, 6.0), false);
    assert.equal(isThree(-1, 6.3), true);
  });
});

describe('shotChance', () => {
  const st = ROSTER.p02, base = { kind: 'jump', d: 5, three: false, st, q: 0.5, cover: 0 };
  test('0.02 ~ 0.97 안', () => {
    for (const id of IDS) for (const kind of ['jump', 'layup', 'dunk']) for (const d of [0.5, 3, 6, 9, 14]) for (const q of [0, 0.5, 1]) for (const cover of [0, 0.5, 1]) {
      const p = shotChance({ kind, d, three: d > 6.25, st: ROSTER[id], q, cover });
      assert.ok(p >= 0.02 && p <= 0.97, `${id} ${kind} ${d} ${q} ${cover}: ${p}`);
    }
  });
  test('멀수록, 타이밍이 어긋날수록, 수비가 가릴수록 낮음', () => {
    assert.ok(shotChance({ ...base, d: 3 }) > shotChance({ ...base, d: 6 }));
    assert.ok(shotChance({ ...base, q: 0 }) > shotChance({ ...base, q: 0.5 }));
    assert.ok(shotChance({ ...base, q: 0.5 }) > shotChance({ ...base, q: 1 }));
    assert.ok(shotChance(base) > shotChance({ ...base, cover: 0.6 }));
    assert.ok(shotChance({ ...base, kind: 'layup' }) > shotChance({ ...base, kind: 'layup', cover: 0.8 }));
  });
  test('게이지: 초록에 맞추면 바로 뗀 슛보다 1.5배 넘게, 초록 끝도 바로 뗀 슛보다 20 %p 넘게 들어감', () => {
    const at = (q) => shotChance({ ...base, q });
    assert.ok(at(0) / at(GAUGE.rushed) > 1.5, `${at(0)} / ${at(GAUGE.rushed)}`);
    assert.ok(at(GAUGE.green) - at(GAUGE.rushed) > 0.2, `${at(GAUGE.green)} - ${at(GAUGE.rushed)}`);
    assert.ok(GAUGE.green < GAUGE.yellow && GAUGE.yellow <= GAUGE.rushed && GAUGE.phone >= 1);
  });
  test('덩크 > 레이업 > 중거리슛 > 3점슛', () => {
    const p = ROSTER.p04;
    const dunk = shotChance({ kind: 'dunk', st: p }), lay = shotChance({ kind: 'layup', st: p }), mid = shotChance({ kind: 'jump', d: 4.5, three: false, st: p }), tre = shotChance({ kind: 'jump', d: 6.5, three: true, st: p });
    assert.ok(dunk > lay && lay > mid && mid > tre, `${dunk} ${lay} ${mid} ${tre}`);
  });
  test('능력치가 높은 선수가 잘 넣음', () => {
    assert.ok(shotChance({ ...base, d: 6.5, three: true, st: ROSTER.p02 }) > shotChance({ ...base, d: 6.5, three: true, st: ROSTER.p06 }));
    assert.ok(shotChance({ ...base, st: ROSTER.p02 }) > shotChance({ ...base, st: ROSTER.p15 }));
  });
});

describe('tally', () => {
  test('이긴 판 · 진 판을 셈', () => {
    assert.deepEqual(tally([{ us: 21, them: 18 }, { us: 10, them: 12 }, { us: 8, them: 6 }]), { win: 2, lose: 1 });
  });
  test('깨진 기록은 건너뜀', () => {
    assert.deepEqual(tally(null), { win: 0, lose: 0 });
    assert.deepEqual(tally([null, {}, { us: '3', them: 1 }, { us: 3, them: 3 }, { us: 5, them: 2 }]), { win: 1, lose: 0 });
  });
});

// 슛이 날아가는 길(src/ballflight.js): 겨냥점으로 던진 공이 림 · 백보드에 부딪히며 들어가거나 빗나감
import { G, aimOf, aimShot, bankShot, launch, simulate, flight, layFlight, makeOdds, missOf, ODDS, HOOPS_STEP } from '../src/ballflight.js';
describe('ballflight: 농구 시합', () => {
  const h = { x: 8.5, y: 0, z: 3.05, s: 1, bx: 8.875 };
  const at = (d, ang, z) => ({ x: h.x - d * Math.cos(ang), y: d * Math.sin(ang), z });
  test('림 한가운데로 던지면 들어가고, 30 cm 짧거나 길면 빗나감', () => {
    for (const d of [2.5, 5, 7]) {
      const from = at(d, 0.3, 2.4);
      assert.equal(simulate(from, h, aimShot(from, h, { along: 0, across: 0 }, flight(d))), 'in', `${d} m`);
      assert.equal(simulate(from, h, aimShot(from, h, { along: -0.3, across: 0 }, flight(d))), 'out', `${d} m 짧게`);
    }
  });
  test('골대 바로 밑에서 낮게 놓은 들어갈 레이업은 림 밑에 걸리지 않는 길로', () => {
    const from = { x: 8.01, y: -0.42, z: 2.27 }, T = layFlight(1);
    assert.equal(simulate(from, h, bankShot(from, h, { along: 0.013, across: 0 }, T)), 'out');
    const L = launch(from, h, { along: 0.013, across: 0 }, T, true, true);
    assert.equal(simulate(from, h, L.v), 'in');
  });
  test('옆에서 하는 레이업은 백보드에 맞고 들어감', () => {
    const from = at(1.0, 1.0, 2.3), v = bankShot(from, h, { along: 0, across: 0 }, layFlight(1));
    assert.ok(v && v.zHit > 3.05, '백보드의 림 위를 맞힘');
    assert.equal(simulate(from, h, v), 'in');
  });
  test('들어갈 슛 · 빗나갈 슛이 실제로 들어가는 비율이 ODDS 와 맞음(그래서 전체가 shotChance 대로)', () => {
    const rand = mulberry32(7);
    const rate = (made, kind, N = 400) => {
      let inn = 0, n = 0;
      for (let i = 0; i < N; i++) {
        const jump = kind === 'jump', d = jump ? 2.5 + 5 * rand() : 0.85 + 0.3 * rand(), ang = (rand() - 0.5) * (kind === 'bank' ? 2.2 : 2.4);
        const from = at(d, ang, jump ? 2.2 + 0.45 * rand() : 2.15 + 0.3 * rand()), aim = aimOf(made, jump ? 'jump' : 'layup', rand), T = jump ? flight(d) : layFlight(d);
        if (kind === 'bank' && !bankShot(from, h, aim, T)) continue;
        const { v } = launch(from, h, aim, T, kind === 'bank', made);
        n++;
        if (simulate(from, h, v) === 'in') inn++;
      }
      return inn / n;
    };
    for (const kind of ['jump', 'layup', 'bank']) {
      assert.ok(Math.abs(rate(true, kind) - ODDS[kind].a) < 0.07, `${kind} 들어갈 슛`);
      assert.ok(Math.abs(rate(false, kind) - ODDS[kind].m) < 0.06, `${kind} 빗나갈 슛`);
    }
    assert.equal(makeOdds(0.02, 'jump'), 0);
    assert.equal(makeOdds(1, 'jump'), 1);
  });
});

// 1분 슛 게임(src/hoops.js)도 같은 비행(stepShot)을 쓴다. 기대값은 hoops.js 가 따로 날리던 2026-12-15 까지의 비행으로
// 측정한 넣는 확률(q · 거리마다 2,000 번, 전체 20,000 번): 비행을 옮기며 missOf 의 겨냥점을 옮겨 맞췄다
describe('ballflight: 1분 슛 게임', () => {
  const h = { x: 8.5, y: 0, z: 3.05, s: 1, bx: 8.875 };
  // 놓는 자리: 거리 d0 ~ d1, 림을 보는 각 ±75°, 높이 2.15 ~ 2.65 m
  const shoot = (q, d0, d1, rand) => {
    const d = d0 + (d1 - d0) * rand(), ang = (rand() - 0.5) * 2.6, z = 2.15 + 0.5 * rand();
    const from = { x: h.x - d * Math.cos(ang), y: d * Math.sin(ang), z }, dx = h.x - from.x, dy = h.y - from.y;
    const [along, across] = missOf(q, d, rand), T = flight(d);
    const tx = h.x + (dx * along - dy * across) / d, ty = h.y + (dy * along + dx * across) / d;
    return simulate(from, h, { vx: (tx - from.x) / T, vy: (ty - from.y) / T, vz: (h.z - from.z + 0.5 * G * T * T) / T }, 4, HOOPS_STEP) === 'in';
  };
  const rate = (q, d0, d1, N, seed) => {
    const rand = mulberry32(seed);
    let n = 0;
    for (let i = 0; i < N; i++) n += shoot(typeof q === 'function' ? q(rand) : q, d0, d1, rand);
    return n / N;
  };
  test('창 안(|q| ≤ 1)은 들어가고, 두 창 넘게 벗어나면 거의 빗나감', () => {
    for (const q of [-1, -0.5, 0, 0.5, 1]) for (const [d0, d1] of [[1.5, 5], [5, 9.5]]) assert.ok(rate(q, d0, d1, 150, 3) > 0.97, `q ${q}, ${d0} ~ ${d1} m`);
    for (const q of [-2.2, 2.2]) assert.ok(rate(q, 1.5, 9.5, 300, 5) < 0.05, `q ${q}`);
  });
  test('창 끝 바깥의 넣는 확률이 전과 10 %p 안(거리마다)', () => {
    // [q, d0, d1, 전의 확률]
    for (const [q, d0, d1, p] of [[-1.3, 1.5, 3, 0.89], [-1.2, 3, 5, 0.76], [-1.1, 5, 7, 0.74], [-1.1, 7, 9.5, 0.46],
      [1.45, 1.5, 3, 0.52], [1.5, 3, 5, 0.28], [1.5, 5, 7, 0.57], [1.5, 7, 9.5, 0.79]]) {
      const r = rate(q, d0, d1, 400, 11);
      assert.ok(Math.abs(r - p) < 0.1, `q ${q}, ${d0} ~ ${d1} m: ${r.toFixed(2)} (전 ${p})`);
    }
  });
  test('놓는 때가 고르게 퍼진 사람(q 의 표준편차 1)의 넣는 확률이 전과 2.5 %p 안', () => {
    const normal = (rand) => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand());
    for (const [d0, d1, p] of [[2, 5, 0.841], [5, 9, 0.807]]) {
      const r = rate(normal, d0, d1, 1500, 21);
      assert.ok(Math.abs(r - p) < 0.025, `${d0} ~ ${d1} m: ${r.toFixed(3)} (전 ${p})`);
    }
  });
});
