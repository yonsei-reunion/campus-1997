// 이 브라우저의 미니 게임 기록 한 줄씩: 메뉴(Esc)의 미니 게임 카드와 출발 창의 미니 게임 버튼(minigames.js)이 쓴다.
// 기록은 게임마다 localStorage 에 있다(src/race.js · photoquiz.js · pager.js · cheer.js · timetable.js · bdaygame.js · pickup.js · jokgu.js · scooter.js · billiards/match.js,
// 슛 게임은 minigames.js records). 코스 · 시간표 · 곡마다 따로 쌓이는 셋은 이름을 붙인다.
//   캠퍼스 달리기: 마지막으로 달린 코스의 최고 시간
//   강의실 찾기: 마지막으로 한 시간표의 최고 시간, 쉬운 모드는 따로
//   연고전 응원 연습: 가장 높은 점수와 그 곡
// three 를 읽지 않는다(코스 · 시간표 · 곡의 이름만 읽음).
import { COURSES } from './courses.js';
import { CHARTS } from './cheercharts.js';
import { SETS, dayKey } from './timetables.js';
import { lapTime, elapsed } from './clock.js';
import { tally } from './pickuprules.js';

// (util.js safeGet, not imported: util.js reads three)
const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const byId = (k) => { const v = read(k); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };
const ok = (v, ...f) => (Array.isArray(v) ? v : []).filter((r) => r && typeof r === 'object' && f.every((n) => Number.isFinite(r[n])));
const flat = (v) => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v).flat() : []).filter((r) => r && typeof r === 'object');
const most = (list, f) => list.reduce((m, r) => (Number.isFinite(+r[f]) ? Math.max(m, +r[f]) : m), -Infinity);
const least = (list, f) => list.reduce((m, r) => (Number.isFinite(+r[f]) ? Math.min(m, +r[f]) : m), Infinity);
const lastAt = (list) => most(list, 'at');
const num = (n) => n.toLocaleString('ko-KR');
const NB = '\u00a0';      // (내 최고 and its value kept on one line in a narrow button)
const mine = (v) => `내${NB}최고${NB}${v}`;
// (as the games show them: race.js, timetable.js, bdaygame.js)
const runFmt = (s) => lapTime(s, 2);
const classFmt = (s) => lapTime(s, 1);
const mmss = elapsed;

// 캠퍼스 달리기: { course id: [{ time, at, … }] }
function run() {
  const all = byId('y97-run-records');
  let last = null;
  for (const c of COURSES) {
    const list = ok(all[c.id], 'time');
    if (list.length && (!last || lastAt(list) > last.at)) last = { c, at: lastAt(list), best: least(list, 'time') };
  }
  return last ? `${last.c.name} · ${mine(runFmt(last.best))}` : '';
}

// 강의실 찾기: { set id (+ '-easy'): [{ time, late, at, … }] }; 오늘의 시간표는 오늘 것만(지난날 것은 다시 못 함)
function lecture() {
  const all = byId('y97-class-records'), today = `today-${dayKey()}`;
  const better = (a, b) => a.late - b.late || a.time - b.time;     // (timetable.js: fewer lates first)
  const top1 = (list) => list.reduce((b, r) => (!b || better(r, b) < 0 ? r : b), null);
  const sets = [...SETS.map((s) => [s.id, s.name]), [today, '오늘의 시간표']];
  let last = null;
  for (const [id, name] of sets) {
    const plain = ok(all[id], 'time', 'late'), easy = ok(all[`${id}-easy`], 'time', 'late');
    const at = Math.max(lastAt(plain), lastAt(easy));
    if ((plain.length || easy.length) && (!last || at > last.at)) last = { name, at, plain: top1(plain), easy: top1(easy) };
  }
  if (!last) return '';
  const t = (r) => `${classFmt(r.time)}${r.late ? `${NB}(지각${NB}${r.late})` : ''}`;
  return [last.name, last.plain && mine(t(last.plain)), last.easy && `쉬운${NB}모드${NB}${t(last.easy)}`].filter(Boolean).join(' · ');
}

// 연고전 응원 연습: { chart id: [{ score, at, … }] }
function cheer() {
  const all = byId('y97-cheer-records');
  let top = null;
  for (const c of CHARTS) {
    const b = most(ok(all[c.id], 'score'), 'score');
    if (b > -Infinity && (!top || b > top.b)) top = { c, b };
  }
  return top ? `「${top.c.name}」 ${mine(`${num(top.b)}점`)}` : '';
}

// 농구 시합: [{ us, them, at, … }] (순위 없이 전적만: src/pickuprules.js tally)
const pickup = () => winLose('y97-pickup-records');
// 족구: [{ us, them, at, level, hero }] (순위 없이 전적만: src/jokgu.js)
const jokgu = () => winLose('y97-jokgu-records');
// 스쿠터 태워주기: { course id: [{ points, grade, name, … }] } (순위 없이: src/scooter.js): 점수가 가장 높은 판의 코스와 학점
// (코스의 선까지 든 src/scooterrules.js 는 게임을 열 때만 받으니 여기서는 읽지 않는다: 이름은 기록에 있음. muak · both: 2026-12-31 에 없앤 코스)
function scooter() {
  const top = Object.entries(byId('y97-scooter-records')).filter(([k]) => k !== 'muak' && k !== 'both').map(([, l]) => l).flatMap((l) => ok(l, 'points')).sort((a, b) => b.points - a.points)[0];
  return top?.grade ? `「${top.name}」 ${mine(top.grade)}` : '';
}
function winLose(key) {
  const { win, lose } = tally(read(key));
  return win + lose ? `${win}승${NB}${lose}패` : '';
}

// 당구: { '<종목>-<실력>': { wins, losses, bestRun } } (컴퓨터와 둔 판만, 순위 없이: src/billiards/match.js), 모두 더해서
function billiards() {
  let win = 0, lose = 0;
  for (const r of Object.values(byId('y97-billiards-records'))) {
    if (r && Number.isInteger(r.wins) && Number.isInteger(r.losses)) { win += r.wins; lose += r.losses; }
  }
  return win + lose ? `컴퓨터와${NB}${win}승${NB}${lose}패` : '';
}

// key (src/games.js) → this browser's record in a line, '' while there is none (shoot: minigames.js records)
export function myRecords() {
  const photo = most(flat(read('y97-photo-records')), 'score');
  const pager = most(flat(read('y97-pager-records')), 'score');
  const bday = least(flat(read('y97-bday-records')), 'time');
  return {
    run: run(),
    photo: photo > -Infinity ? mine(`${photo}점`) : '',
    pager: pager > 0 ? mine(`${pager}점`) : '',
    cheer: cheer(),
    class: lecture(),
    bday: bday < Infinity ? mine(mmss(bday)) : '',
    pickup: pickup(),
    jokgu: jokgu(),
    scooter: scooter(),
    billiards: billiards(),
  };
}
