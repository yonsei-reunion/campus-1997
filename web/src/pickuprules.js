// 농구 시합 (src/pickup.js)의 자료와 셈: 선수 열둘의 포지션 · 능력치, 코트와 인원, 팀 짜기, 공격 자리, 슛이 들어갈
// 확률. three.js 를 읽지 않는다(web/test/pickup.test.js 가 그대로 읽음).
import { RIM } from './ballflight.js';

// 포지션: 이름과 차례(가드 → 센터). 팀을 짤 때와 공격 자리 · 맡을 상대를 정할 때 이 차례를 쓴다
export const POS = {
  PG: { name: '포인트가드', rank: 0 },
  SG: { name: '슈팅가드', rank: 1 },
  SF: { name: '스몰포워드', rank: 2 },
  PF: { name: '파워포워드', rank: 3 },
  C: { name: '센터', rank: 4 },
};
// 능력치의 이름(선수 고르는 창의 막대)
export const STATS = [['spd', '스피드'], ['sht', '중거리슛'], ['tre', '3점슛'], ['pas', '패스'], ['def', '수비'], ['reb', '리바운드']];
// 고를 수 있는 열둘: 남자 모델 아홉 모두(걷는 화면의 주인공 여섯과 민수 p05 · 교수님 p07 · 교직원 p08)와 여자 셋
// (지은 p09 · 은정 p13 · 혜진 p15). 서연 p11(치마)과 지영 p10(통굽) · 수진 p12 · 현정 p17 은 없음.
// 덩크는 성구(p04)만. 교수님은 가장 느리지만 중거리슛 · 패스가 좋음
//   spd 달리는 빠르기, sht 3점 라인 안의 슛, tre 3점슛, pas 패스의 빠르기 · 가로채이지 않기 · 공 지키기,
//   def 가로채기 · 슛 막기, reb 뛰어오르는 높이(리바운드 · 블록)
//   rel 점프슛을 놓기 좋은 때: 점프 꼭대기(0.62 s)에서 몇 초 앞뒤(-: 올라가며 빨리 놓음, +: 꼭대기에서 버티다 놓음)
export const ROSTER = {
  p01: { pos: 'PG', spd: 82, sht: 74, tre: 70, pas: 88, def: 70, reb: 55, rel: -0.05 },
  p09: { pos: 'PG', spd: 86, sht: 70, tre: 76, pas: 84, def: 66, reb: 48, rel: -0.1 },
  p15: { pos: 'PG', spd: 80, sht: 68, tre: 72, pas: 90, def: 74, reb: 50, rel: -0.05 },
  p02: { pos: 'SG', spd: 78, sht: 84, tre: 90, pas: 68, def: 60, reb: 58, rel: -0.1 },
  p13: { pos: 'SG', spd: 76, sht: 82, tre: 86, pas: 72, def: 64, reb: 52, rel: -0.08 },
  p05: { pos: 'SF', spd: 84, sht: 74, tre: 66, pas: 74, def: 80, reb: 64, rel: -0.05 },
  p03: { pos: 'SF', spd: 74, sht: 80, tre: 68, pas: 74, def: 72, reb: 72, rel: 0 },
  p08: { pos: 'SF', spd: 72, sht: 78, tre: 74, pas: 72, def: 76, reb: 68, rel: 0 },
  p16: { pos: 'PF', spd: 70, sht: 74, tre: 52, pas: 66, def: 80, reb: 84, rel: 0 },
  p07: { pos: 'PF', spd: 58, sht: 84, tre: 68, pas: 86, def: 64, reb: 70, rel: 0.03 },
  p06: { pos: 'C', spd: 62, sht: 70, tre: 40, pas: 60, def: 84, reb: 90, rel: 0.03 },
  p04: { pos: 'C', spd: 76, sht: 78, tre: 45, pas: 62, def: 80, reb: 92, rel: 0.03, dunk: true },
};
export const IDS = Object.keys(ROSTER);
export const rankOf = (id) => POS[ROSTER[id].pos].rank;
// rel 의 이름(선수 고르는 창)
export const releaseName = (rel) => (rel <= -0.08 ? '아주 빠름 · 올라가며' : rel < 0 ? '빠름' : rel > 0 ? '꼭대기에서 버티다' : '점프 꼭대기');

// 코트와 한 팀의 인원: 하프코트는 4 : 4 까지
export const MODES = {
  half: { name: '하프코트', sizes: [3, 4] },
  full: { name: '풀코트', sizes: [3, 4, 5, 6] },
};
export const LENGTHS = [2, 3, 5];          // 전반 · 후반 각각 몇 분
export const GOALS = [0, 11, 21];          // 동네 농구: 먼저 낼 점수(0 은 시간제)
export const SHOT_CLOCK = 24;
// 상대 팀(과 우리 팀 동료)의 솜씨: think 판단 사이(초), err 슛 타이밍이 어긋나는 정도, contest 슛에 뛰어오를 확률,
// steal 공 가진 이 곁에서 1초에 손을 뻗을 확률, cut 패스 길을 끊는 정도, push 앞을 막은 수비를 드리블로 몇 초 밀면 공을
// 뺏기는가(수비 능력 60 기준)
export const LEVELS = {
  easy: { name: '쉬움', think: 0.95, err: 0.71, contest: 0.3, steal: 0.1, cut: 0.55, speed: 0.93, push: 1.3 },
  normal: { name: '보통', think: 0.65, err: 0.61, contest: 0.55, steal: 0.22, cut: 1, speed: 1, push: 0.9 },
  hard: { name: '어려움', think: 0.42, err: 0.53, contest: 0.8, steal: 0.36, cut: 1.3, speed: 1.04, push: 0.65 },
};
// 점프슛 게이지(q: 놓기 좋은 때에서 벗어난 정도 / 그 슛의 폭): 초록 · 노랑의 끝, 뛰기 전에 바로 뗀 슛을 치는 값,
// 폰에서 폭을 넓히는 배(터치가 늦게 들어옴). 상대 AI 의 err 는 이 곡선에서 평균 확률이 전과 같게 맞춘 값
export const GAUGE = { green: 0.3, yellow: 0.6, rushed: 0.75, phone: 1.12 };

// 골대와 선의 치수(m, 1997년 FIBA: 3점 라인 6.25 m). wide 는 공격 자리(SPOTS)를 적은 기준 반폭이고, 코트의 길이 · 폭은
// 대강당 앞 농구장의 것을 src/pickup.js 가 campus.json(statues.court)에서 읽는다(골대 사이 20.18 m, 폭 12 m)
export const DIM = { wide: 7.5, rimIn: RIM.in, rimZ: RIM.z, three: 6.25 };

// 한 팀 n 명의 자리마다 바라는 포지션 차례(가드부터): 3명은 가드 · 포워드 · 센터
const SLOTS = { 3: [0, 2, 4], 4: [0, 1, 2.5, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 0.5] };

// 두 팀: [[우리 팀 n 명], [상대 팀 n 명]], 저마다 포지션 차례로. hero 는 우리 팀에 든다.
// rand: () => 0..1 (같은 씨앗이면 같은 팀)
export function draft(hero, n, rand = Math.random) {
  if (!ROSTER[hero]) throw new Error(`pickup: ${hero} 는 고를 수 없음`);
  const slots = SLOTS[n];
  if (!slots) throw new Error(`pickup: ${n} 명은 안 됨`);
  const pool = IDS.filter((id) => id !== hero).map((id) => [rand(), id]).sort((a, b) => a[0] - b[0]).map((q) => q[1]);
  const teams = [[hero], []];
  // (hero 가 맡을 자리: 그 포지션에 가장 가까운 자리)
  const mine = slots.reduce((b, r, i) => (Math.abs(r - rankOf(hero)) < Math.abs(slots[b] - rankOf(hero)) ? i : b), 0);
  const take = (rank) => {
    let best = 0;
    for (let i = 1; i < pool.length; i++) if (Math.abs(rankOf(pool[i]) - rank) < Math.abs(rankOf(pool[best]) - rank)) best = i;
    return pool.splice(best, 1)[0];
  };
  // 자리마다 상대 팀이 먼저, 우리 팀이 다음(상대가 센터를 먼저 고르면 우리는 남은 센터)
  for (let i = 0; i < n; i++) {
    teams[1].push(take(slots[i]));
    if (i !== mine) teams[0].push(take(slots[i]));
  }
  for (const t of teams) t.sort((a, b) => rankOf(a) - rankOf(b) || IDS.indexOf(a) - IDS.indexOf(b));
  return teams;
}

// 공격 자리 n 개: [골대에서 중앙선 쪽으로, 옆으로(+: 무대 쪽)] (m, 골대 한가운데에서), 가드부터
const TOP = [7.6, 0], WING_A = [5.0, -5.4], WING_B = [5.0, 5.4], CORNER_A = [0.3, -6.5], POST_A = [1.1, -2.7], POST_B = [1.1, 2.7];
export const SPOTS = {
  3: [TOP, WING_B, POST_A],
  4: [TOP, WING_A, WING_B, POST_B],
  5: [TOP, WING_A, WING_B, POST_A, POST_B],
  6: [TOP, WING_A, WING_B, CORNER_A, POST_A, POST_B],
};

// 슛한 자리(골대 한가운데에서 중앙선 쪽 out, 옆 lat)가 3점 라인 밖인가: 골대 옆으로는 직선, 그 앞은 반원
export function isThree(out, lat) {
  return out <= 0 ? Math.abs(lat) > DIM.three : Math.hypot(out, lat) > DIM.three;
}

// 슛이 들어갈 확률.
//   kind: 'dunk' | 'layup' | 'jump', d: 골대까지(m), three: 3점슛인가, st: 쏘는 이의 능력치,
//   q: 타이밍(0 딱 맞음 … 1 많이 어긋남), cover: 수비가 가린 정도(0 ~ 1). 점프슛은 q 에 따라 1.25 ~ 0.4 배
export function shotChance({ kind, d, three, st, q = 0.5, cover = 0 }) {
  let p;
  if (kind === 'dunk') p = 0.95 * (1 - 0.4 * cover);
  else if (kind === 'layup') p = (0.6 + 0.3 * st.sht / 100) * (1 - 0.45 * cover);
  else {
    const base = three ? (0.37 - 0.05 * Math.max(0, d - 6.75)) * (0.35 + 0.95 * st.tre / 100)
      : (0.58 - 0.03 * Math.max(0, d - 3)) * (0.45 + 0.85 * st.sht / 100);
    const k = Math.min(1, Math.max(0, q));
    p = base * (1.25 - 0.85 * k * k) * (1 - 0.5 * cover);
  }
  return Math.min(0.97, Math.max(0.02, p));
}

// 이 브라우저의 전적(localStorage y97-pickup-records): [{ at, mode, n, mins, level, hero, us, them }]
export function tally(list) {
  let win = 0, lose = 0;
  for (const r of Array.isArray(list) ? list : []) {
    if (!r || !Number.isFinite(r.us) || !Number.isFinite(r.them)) continue;
    if (r.us > r.them) win++; else if (r.us < r.them) lose++;
  }
  return { win, lose };
}
