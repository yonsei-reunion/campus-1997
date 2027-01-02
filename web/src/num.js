// 작은 셈. three.js 도 브라우저 전역도 읽지 않아, 시험(node)과 Web Worker 가 읽는 모듈도 그대로 가져다 쓴다
// (util.js 는 둘 다 읽는다. clamp · wrapAngle 은 거기서도 다시 내보낸다). 난수는 prng.js, 평면의 셈은 plane.js.
//
// 부드러운 단계(3u² − 2u³)는 셋을 이름으로 가른다. 0 ~ 1 밖에서 값이 다르다:
//   smoothstep(u)           0 ~ 1 로 자름
//   smoothInside(u)         자르지 않음: u 가 이미 0 ~ 1 인 곳에서만
//   smoothBetween(a, b, x)  x 가 a 에서 b 로 가는 사이(GLSL 의 smoothstep)
//
// 일부러 여기 것을 쓰지 않는 곳: rankrules.js 의 clamp · wrap · shuffle. 순위 서버도 읽는 판정이라, 화면을 고치다가
// 판정이 함께 바뀌거나 Worker 가 다시 배포되지 않게 그 파일 안에 둔다(wrap 은 식도 달라 경계 ±π 의 부호가 다르다).
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, u) => a + (b - a) * u;
export const smoothstep = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
export const smoothInside = (u) => u * u * (3 - 2 * u);
export const smoothBetween = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// 벽 앞의 카메라 거리: 가까워질 때는 바로, 멀어질 때는 천천히(dt 초). was 는 앞 프레임의 값, 첫 프레임에는 없음(바로 want)
export const pullIn = (was, want, dt) => (was === undefined || want < was ? want : was + (want - was) * (1 - Math.exp(-dt * 3)));
// 각(rad)을 −π ~ π 로
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// 배열을 제자리에서 섞고 그 배열을 돌려줌 (Fisher–Yates)
export function shuffle(list, rnd = Math.random) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
