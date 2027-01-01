// 가까운 창에 비치는 둘레(web/src/glassprobe.js)의 비용을 한 쪽 안에서 켜고 꺼 가며 측정한다: node tools/look.mjs --port P --run tools/probe_cost.mjs
//   face: 정육면체 한 면을 그리는 시간, ease: 새 그림을 옛 그림 위로 옮기는 한 걸음, glass: 창의 셰이더가 그 그림을 읽는 값(켬 - 끔)
// 시간은 1 px 을 읽어 GPU 가 끝나기를 기다린 것. 걷는 동안의 평균은 면 6 · 걸음 12 를 5 m(달리기 4 m/s 에 약 75 프레임)로 나눈 것.
const SPOTS = { 연세로: [-99, -700, 2.6], '연세로 북쪽': [-103, -590, 0.3], 학생회관: [-4, -80, -1.3], '공학관 마당': [-236, -214, 0.6] };
export default async (g) => {
  const out = {};
  for (const [name, [x, y, yaw]] of Object.entries(SPOTS)) {
    await g.walk({ x, y, yaw }, 5000);
    out[name] = await g.eval(() => {
      const Y = window.__y97, P = Y.glassProbe, r = P.renderer, gl = r.getContext(), px = new Uint8Array(4);
      const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const time = (f) => { wait(); const t = performance.now(); f(); r.setRenderTarget(null); wait(); return performance.now() - t; };
      const med = (a) => a.sort((p, q) => p - q)[a.length >> 1];
      const faces = []; let draws = 0;
      for (let k = 0; k < 24; k++) faces.push(time(() => { P.draw(k % 6); draws = Math.max(draws, r.info.render.calls); }));
      const ease = []; for (let k = 0; k < 12; k++) { P.fade = 12; ease.push(time(() => P.ease())); }
      P.fade = 0;
      const at = { on: [], off: [] }, K = P.K;
      for (let k = 0; k < 24; k++) { const on = (k >> 1) % 2 ^ (k % 2); K.value = on ? 1 : 0; at[on ? 'on' : 'off'].push(time(() => Y.post.draw(k))); }
      K.value = 1;
      const f = { face: med(faces), worst: Math.max(...faces.slice(6)), draws, ease: med(ease), frame: med(at.off), glass: med(at.on) - med(at.off) };
      f.walking = (6 * f.face + 12 * f.ease) / 75 + f.glass;
      for (const k in f) f[k] = +f[k].toFixed(2);
      return f;
    });
  }
  return out;
};
