// 메타모아 캐릭터(tools/metamoa_character.py)에 넣을 보조 뼈의 움직임을 떠 있는 게임에서 받아 적는다.
//   tools/vite.sh start                     (마지막 줄에 나온 포트를 씀)
//   node tools/metamoa_bones.mjs p11 <나갈 파일.json> [--port 5197]
// 게임이 프레임마다 치마와 어깨 · 팔꿈치 · 무릎의 보조 뼈를 움직인다
// (web/src/characters.js skirtTube · jointCaps). 표준 glTF 에는 그 계산이 없으니, 「캠퍼스 사람들」 페이지에서
// 그 사람의 서 있는 몸짓(idle)을 초당 30 번 세워 놓고 뼈마다 부모에 대한 자리 · 회전 · 크기를 읽어 json 으로 쓴다.
// 뼈마다 `off` 는 부모에 대한 행렬을 자리 · 회전 · 크기로 나눴다 다시 합쳤을 때의 가장 큰 차이다. 치마 엉덩이 줄의 뼈
// (Skirt.P* · Skirt.Q*)는 기운 행렬이라 그렇게 나눌 수 없어서, 행렬 그대로(`m`, 열 우선 16 값)도 함께 적는다.
import fs from 'fs';
import { openGame } from './lib/game.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const [id, out] = process.argv.slice(2);
if (!id || !out) { console.error('node tools/metamoa_bones.mjs <id> <out.json> [--port N]'); process.exit(1); }
const port = arg('port', '5197');

const game = await openGame({ port, path: 'people.html', size: [1200, 900], ready: () => !!window.__people });
const res = await game.eval(async (id) => {
  const P = window.__people;
  P.spin = false; P.openZoom(id);
  await P.setMove(P.MOVES.find((m) => m[1] === 'idle' && !m[3]));
  await new Promise((r) => setTimeout(r, 1500));
  const THREE = await import(performance.getEntriesByType('resource').map((e) => e.name).find((n) => /deps\/three\.js/.test(n)));
  const a = P.slots[P.slots.length - 1].a;
  if (!a.current) return { error: 'no idle action' };
  const clip = a.current.getClip(), D = clip.duration, n = Math.round(D * 30);
  let mesh = null; const bones = [];
  a.root.traverse((o) => { if (o.isSkinnedMesh && !o.name.endsWith('_far')) mesh = o; if (o.isBone && /^(Skirt|Cap|Elbow|Knee)/.test(o.name)) bones.push(o); });
  const tracks = Object.fromEntries(bones.map((b) => [b.name, { t: [], r: [], s: [], m: [], off: 0 }]));
  const L = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), M = new THREE.Matrix4();
  const times = []; let worst = 0;
  a.mixer.timeScale = 0;
  for (let i = 0; i <= n; i++) {
    const t = D * i / n;
    a.current.time = t; a.mixer.update(0);
    a.holder.updateMatrixWorld(true); mesh.skeleton.update();
    times.push(+t.toFixed(5));
    for (const b of bones) {
      L.copy(b.parent.matrixWorld).invert().multiply(b.matrixWorld).decompose(p, q, s);
      M.compose(p, q, s);                                   // (a sheared bone would not come back from its parts)
      const T = tracks[b.name], last = T.r[T.r.length - 1];
      for (let k = 0; k < 16; k++) T.off = Math.max(T.off, Math.abs(M.elements[k] - L.elements[k]));
      worst = Math.max(worst, T.off);
      if (last && last[0] * q.x + last[1] * q.y + last[2] * q.z + last[3] * q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      T.m.push(L.elements.map((v) => +v.toFixed(6)));
      T.t.push(p.toArray().map((v) => +v.toFixed(6))); T.r.push(q.toArray().map((v) => +v.toFixed(7))); T.s.push(s.toArray().map((v) => +v.toFixed(6)));
    }
  }
  a.mixer.timeScale = 1;
  return { id, clip: clip.name, duration: D, times, worst, bones: tracks };
}, id).finally(() => game.close());
if (res.error) { console.error(res.error); process.exit(1); }
fs.writeFileSync(out, JSON.stringify(res));
for (const [n, T] of Object.entries(res.bones)) if (T.off > 1e-4) console.log(`  ${n}: 자리 · 회전 · 크기로 나눠 읽은 오차 ${T.off.toExponential(1)}`);
console.log(`${out}: ${res.clip} ${res.duration.toFixed(3)} s, ${res.times.length} 번, 뼈 ${Object.keys(res.bones).length} (${Object.keys(res.bones).join(' ')}), 나눠 읽은 오차 ${res.worst.toExponential(1)}`);
