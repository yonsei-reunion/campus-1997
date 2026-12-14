// node tools/look.mjs --port 5300 --run tools/check_street.mjs [--query '?touch'] [--seconds 1800]
// Keep the camera in one place. A car frozen just beyond the draw distance used to leave the street for good.
import assert from 'node:assert/strict';

export default async function checkStreet(game, args) {
  const i = args.indexOf('--seconds');
  const seconds = i < 0 ? 360 : Number(args[i + 1]);
  const result = await game.eval(seconds => {
    const street = window.__y97.street;
    const cam = { x: -94, z: 710 }, dt = 0.05;
    const routes = street.cars.filter(c => c.lane.stops.some(([, g]) => g === 1));
    const lanes = [...new Set(routes.map(c => c.lane))];
    const laps = routes.map(() => 0);
    let red = 0, overlaps = 0, lit = 0, off = 0, total = 0, samples = 0;
    const prev = routes.map(c => c.s);
    for (let frame = 0; frame < seconds / dt; frame++) {
      street.update(dt, cam);
      for (const [i, c] of routes.entries()) {
        if (c.s < prev[i]) laps[i]++;
        for (const [s, g, phase] of c.lane.stops) {
          if (prev[i] + c.len / 2 <= s && c.s + c.len / 2 > s && !street.light(g, phase)) red++;
        }
        prev[i] = c.s;
        if (frame % 10) continue;
        if (c.root.visible && c.root.geometry === c.near && c.near.userData.rear.length) {
          const [start] = c.near.userData.rear[0];
          const on = c.near.attributes.color.getX(start) > 1;
          if (on && c.v === 0) lit++;
          if (!on && c.v > 5) off++;
        }
        for (let j = 0; j < i; j++) {
          const o = routes[j];
          if (o.lane === c.lane && Math.abs(c.s - o.s) < (c.len + o.len) / 2) overlaps++;
        }
      }
      if (frame % 10 === 0) {
        total += routes.filter(c => c.y < -500 && c.y > -944 && Math.abs(c.x + 94) < 9).length;
        samples++;
      }
    }
    return { routes: lanes.length, stops: lanes.map(l => l.stops.filter(([, g]) => g === 1).length),
      mobile: document.documentElement.classList.contains('touch'),
      other: street.cars.filter(c => c.lane.rot && !lanes.includes(c.lane)).length,
      cars: routes.length, mean: total / samples, laps: Math.min(...laps), red, overlaps, lit, off };
  }, seconds);
  assert.equal(result.routes, 6);
  assert.equal(result.cars, result.mobile ? 12 : 24, '연세로를 지나는 차량 수');
  assert.equal(result.other, result.mobile ? 7 : 21, '연세로를 지나지 않는 로터리 차량 수');
  assert.ok(result.stops.every(n => n === 3), '연세로를 지나는 여섯 경로 모두 건널목 셋에 정지선이 있어야 함');
  assert.ok(result.laps > 0, '모든 차가 경로를 한 번 이상 돌아와야 함');
  assert.equal(result.red, 0, '적색 신호에 정지선을 넘은 횟수');
  assert.equal(result.overlaps, 0, '같은 차로에서 겹친 횟수');
  assert.ok(result.lit && result.off, '멈췄을 때 켜진 제동등과 달릴 때 꺼진 제동등을 모두 확인');
  return result;
}
