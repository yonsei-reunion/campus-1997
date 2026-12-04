// 씨앗을 주면 늘 같은 0 ≤ u < 1 의 줄을 내는 작은 난수(mulberry32). three.js 도 DOM 도 읽지 않아 어디서나 쓴다:
// 캠퍼스의 같은 모습(util.js), 응원 소리의 작은 고르지 않음(cheersong · cheersynth), 땅 무늬(decals_paint, Worker 안),
// 전체 순위에서 서버의 씨앗이 정하는 문제(rankrules.js), 날짜가 정하는 오늘의 시간표(timetables.js).
export function mulberry32(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 16진수 글 씨앗(순위 서버가 판마다 주는 seed)의 앞 8자리 → 수 씨앗
export const hexSeed = (s) => parseInt(s.slice(0, 8), 16) >>> 0;
