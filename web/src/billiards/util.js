// 당구(src/billiards/)의 작은 순수 함수. casual-games 의 shared/util.js 에서 당구가 쓰는 것만 옮겨 왔다.

/** 시드로 재현되는 난수 (mulberry32). 0 이상 1 미만. 테스트에서 같은 판을 다시 만들 때 쓴다 */
export function createRng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 배열을 제자리에서 섞고 그 배열을 돌려준다 (Fisher–Yates) */
export function shuffle(list, rng = Math.random) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
