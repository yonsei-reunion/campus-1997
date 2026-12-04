// 미니 게임의 시간 표시 「분:초」. three.js 를 읽지 않는다(순위 판정 rankrules.js · Worker 와 myrecords.js 도 읽음).
//   lapTime(75.5, 2) → '1:15.50'   기록: 소수 digits 자리(달리기 2, 강의실 찾기 · 생일 축하의 순위 1)
//   countdown(9.2)   → '0:10'      남은 시간: 초를 올림(0초가 보이면 끝), 0 아래는 0:00
//   elapsed(9.8)     → '0:09'      지난 시간: 초를 내림, 0 아래는 0:00
const pad2 = (n) => String(n).padStart(2, '0');

export function lapTime(s, digits = 1) {
  let m = Math.floor(s / 60), r = (s - m * 60).toFixed(digits);
  if (+r >= 60) { m++; r = (+r - 60).toFixed(digits); }    // (59.996 s is 1:00.00, not 0:60.00)
  return `${m}:${r.padStart(digits ? 3 + digits : 2, '0')}`;
}

const whole = (s) => `${Math.floor(s / 60)}:${pad2(s % 60)}`;
export const countdown = (s) => whole(Math.max(0, Math.ceil(s)));
export const elapsed = (s) => whole(Math.max(0, Math.floor(s)));
