// 시험용 판의 기록(rankrules.js 머리말의 [t, kind, x, y, ...더])을 만드는 걷는 사람.
// rank.js 의 Run.add 처럼 t 는 1/1000 s, 자리는 1 cm 로 반올림한다.
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;

export class Walker {
  constructor({ t = 0, x = 0, y = 0, every = 0.25 } = {}) {
    this.log = [];
    this.t = t; this.x = x; this.y = y;
    this.every = every;
  }

  // 지금 자리 · 시각에 사건 한 줄
  ev(kind, ...more) {
    this.log.push([r3(this.t), kind, r2(this.x), r2(this.y), ...more]);
    return this;
  }

  // 다른 자리로 옮겨 놓고(Player.teleport) 사건 한 줄
  jump(kind, x, y, ...more) {
    this.x = x; this.y = y;
    return this.ev(kind, ...more);
  }

  // (x, y) 까지 곧게 speed(m/s)로, every 마다 궤적 점 p
  walkTo(x, y, speed = 5) {
    const d = Math.hypot(x - this.x, y - this.y);
    const n = Math.max(1, Math.ceil(d / speed / this.every));
    const x0 = this.x, y0 = this.y, dt = d / speed / n;
    for (let k = 1; k <= n; k++) {
      this.t += dt;
      this.x = x0 + ((x - x0) * k) / n;
      this.y = y0 + ((y - y0) * k) / n;
      this.ev('p');
    }
    return this;
  }

  // 점들을 차례로
  walkPath(pts, speed = 5) {
    for (const [x, y] of pts) this.walkTo(x, y, speed);
    return this;
  }

  // 그 자리에 서서 sec 동안(궤적 점은 계속)
  stand(sec) {
    const n = Math.max(1, Math.ceil(sec / this.every));
    for (let k = 0; k < n; k++) { this.t += sec / n; this.ev('p'); }
    return this;
  }

  // 궤적 없이 시계만(움직이지 않는 게임: 슛 · 응원)
  pass(sec) {
    this.t += sec;
    return this;
  }
}
