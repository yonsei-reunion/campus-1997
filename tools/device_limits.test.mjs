// 폰 · 윈도우의 한도: 판정(tools/lib/device_rules.mjs)과, 폰이 받는 텍스처 사본 · 대역 모델이 낡지 않았는지.
// 게임을 열어 세는 것은 node tools/device_limits.mjs (헤드리스 브라우저가 있어야 해서 npm test 에는 없음)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, openSync, readdirSync, readFileSync, readSync, closeSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { DEVICES, LIMITS, judge, imagesWithoutKtx } from './lib/device_rules.mjs';
import { RIDERS } from '../web/src/scooterrules.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = (f) => path.join(ROOT, 'web/public', f);
const json = (f) => JSON.parse(readFileSync(path.join(ROOT, f), 'utf8'));
const sha1 = (f) => createHash('sha1').update(readFileSync(f)).digest('hex');

// 한도 안의 값(2026-12-23 에 센 것과 비슷하게). 시험마다 한 가지만 바꾼다
function measured(name, change = () => {}) {
  const phone = name !== 'windows', lite = name === 'iphone';
  const state = () => ({ programs: [{ name: 'terrain', units: 14, attribs: 11, linked: true }], errors: [], side: lite ? 2048 : 4096,
    gpu: { tex: 100, buf: 50, rb: 5, peak: 300 }, lost: 0, perFrame: phone ? 5 : 54, mobile: phone, lite, shadowMap: !phone });
  const m = { atStart: state(), end: state(), drawn: 90, asked: [], errors: [] };
  change(m);
  return m;
}
const failed = (name, change, more) => judge(name, measured(name, change), more).filter((r) => !r.ok).map((r) => r.rule);

test('기기의 한도: 지금의 값은 세 기기에서 통과', () => {
  for (const name of Object.keys(DEVICES)) assert.deepEqual(failed(name), [], name);
});

test('기기의 한도: 셰이더 하나가 텍스처를 17개 읽으면 모든 기기에서 실패(윈도우에서 땅이 비던 일)', () => {
  for (const name of Object.keys(DEVICES)) {
    assert.deepEqual(failed(name, (m) => { m.end.programs[0].units = 16; }), []);
    assert.deepEqual(failed(name, (m) => { m.atStart.programs[0].units = 17; }), ['셰이더 하나가 읽는 텍스처']);
  }
});

test('기기의 한도: iPhone 13 이 닫혔던 메모리 383 MB 는 실패, 안드로이드 · 윈도우의 길에서는 통과', () => {
  const at = (n) => (m) => { m.end.gpu.peak = n; };
  assert.ok(LIMITS.peak.iphone < 383);
  assert.deepEqual(failed('iphone', at(383)), ['GPU 에 요청한 메모리의 최대']);
  assert.deepEqual(failed('android', at(383)), []);
  assert.deepEqual(failed('windows', at(383)), []);
});

test('기기의 한도: 폰에서 셰이더를 한꺼번에 컴파일하면 실패, 데스크톱은 그래도 됨', () => {
  assert.deepEqual(failed('iphone', (m) => { m.end.perFrame = 54; }), ['한 프레임에 링크하는 셰이더']);
  assert.deepEqual(failed('windows', (m) => { m.end.perFrame = 54; }), []);
});

test('기기의 한도: 폰의 그림자 맵 · 큰 텍스처 · 잘못 든 길 · 멈춘 그리기 · 잃은 컨텍스트', () => {
  assert.deepEqual(failed('android', (m) => { m.end.shadowMap = true; }), ['그림자 맵을 쓰지 않음']);
  assert.deepEqual(failed('android', (m) => { m.end.side = 8192; }), ['가장 큰 텍스처의 긴 변']);
  assert.deepEqual(failed('iphone', (m) => { m.end.side = 4096; }), ['가장 큰 텍스처의 긴 변']);
  assert.deepEqual(failed('iphone', (m) => { m.end.lite = false; }), ['기기에 맞는 길로 들어감']);
  assert.deepEqual(failed('iphone', (m) => { m.drawn = 0; }), ['계절을 바꾼 뒤에도 그림']);
  assert.deepEqual(failed('windows', (m) => { m.end.lost = 1; }), ['오류 · WebGL 컨텍스트 잃음']);
  assert.deepEqual(failed('windows', (m) => { m.end.programs[0].linked = false; }), ['링크하지 못한 셰이더']);
});

test('기기의 한도: 압축 사본이 없는 텍스처를 찾되, 일부러 만들지 않는 것은 뺌', () => {
  const lite = { 'assets/textures/a.png': [], 'assets/textures/b.jpg': [] };
  const ask = (url, more) => ({ url, max: 512, keep: false, ...more });
  assert.deepEqual(imagesWithoutKtx([ask('./assets/textures/a.webp?v=1'), ask('assets/textures/b.jpg')], lite), []);
  assert.deepEqual(imagesWithoutKtx([ask('assets/textures/c.png?v=2'), ask('assets/textures/c.png?v=2')], lite), ['assets/textures/c']);
  assert.deepEqual(imagesWithoutKtx([ask('assets/faces.png', { keep: true }), ask('assets/full.png', { max: Infinity })], lite), []);
});

// 낡은 사본은 오류 없이 큰 원본으로 되돌아가 메모리만 늘어난다(2026-12-20: 땅 지도의 KTX2 사본이 낡아 아이폰 +15 MB)
const stale = (rows) => rows.filter(([src, copy, sha]) => !existsSync(pub(src)) || !existsSync(pub(copy)) || sha1(pub(src)) !== sha).map(([src]) => src);

test('아이폰의 압축 텍스처(KTX2)가 지금 원본에서 만든 것(아니면 python tools/lite_textures.py)', () => {
  const rec = Object.entries(json('tools/lite_sources.json'));
  assert.ok(rec.length > 100);
  assert.deepEqual(stale(rec.map(([src, [ktx, , , , , sha]]) => [src, ktx, sha])), []);
});

test('보통 모드의 폰의 압축 텍스처가 지금 원본에서 만든 것이고 빠진 잎 · 거칠기가 없음(아니면 python tools/lite_textures.py)', () => {
  const rec = json('tools/phone_ktx_sources.json'), tex = 'assets/textures/';
  assert.deepEqual(stale(Object.entries(rec).map(([src, [ktx, , , , , sha]]) => [src, ktx, sha])), []);
  const want = [...readdirSync(pub(tex)).filter((f) => /^leaf_.*\.png$/.test(f)).map((f) => tex + f),
    ...readdirSync(pub(tex + 'pbr')).map((d) => `${tex}pbr/${d}/rough_512.jpg`).filter((f) => existsSync(pub(f)) && !/asphalt_02|grey_plaster/.test(f))];
  assert.ok(want.length > 50);
  assert.deepEqual(want.filter((f) => !rec[f]), []);
  // (먼 건물 대역이 읽는 평균색: farlod.js texMean)
  for (const [src, e] of Object.entries(rec)) assert.ok(e[6]?.length === 3 && e[6].every((v) => v >= 0 && v <= 1), src);
});

test('폰의 압축 텍스처가 정한 크기를 넘지 않고, 변이 4의 배수이고, 밉맵이 있음', () => {
  for (const [src, [ktx, size]] of [...Object.entries(json('tools/lite_sources.json')), ...Object.entries(json('tools/phone_ktx_sources.json'))]) {
    const head = Buffer.alloc(48), fd = openSync(pub(ktx), 'r');
    readSync(fd, head, 0, 48, 0); closeSync(fd);
    assert.equal(head.toString('latin1', 1, 7), 'KTX 20', ktx);
    const w = head.readUInt32LE(20), h = head.readUInt32LE(24), levels = head.readUInt32LE(40);
    assert.ok(Math.max(w, h) <= size && size <= LIMITS.liteSide, `${src}: ${w} × ${h}, 한도 ${size}`);
    assert.ok(w % 4 === 0 && h % 4 === 0, `${src}: ${w} × ${h}`);
    assert.ok(levels > 1, `${src}: 밉맵 없음`);
  }
});

test('폰용 작은 텍스처가 지금 원본에서 만든 것(아니면 python tools/mobile_textures.py)', () => {
  const rec = Object.entries(json('tools/mobile_sources.json'));
  assert.deepEqual(stale(rec.map(([src, [copy, , sha]]) => [src.replace(/@\d+$/, ''), copy, sha])), []);
  for (const [src, [, size]] of rec) assert.ok(size <= LIMITS.phoneSide, src);
});

test('시작 전에 받는 작은 사본이 지금 원본에서 만든 것(아니면 python tools/first_textures.py)', () => {
  const rec = json('tools/first_sources.json');
  for (const [src, { sha, ...c }] of Object.entries(rec)) {
    assert.equal(sha1(pub(src)), sha, src);
    for (const f of Object.values(c).filter((v) => typeof v === 'string')) assert.ok(existsSync(pub(f)), f);
  }
  assert.equal(Object.keys(rec).length, 2);
});

test('아이폰의 먼 건물 대역이 지금 GLB 에서 만든 것(아니면 node tools/far_cells.mjs <포트>)', () => {
  const { src } = json('web/public/assets/models/far/index.json');
  for (const k of ['buildings', 'landmarks']) assert.equal(sha1(pub(`assets/models/campus_${k}.glb`)), src[k], k);
});

test('스쿠터 태워주기: 운전하는 친구마다의 스쿠터 모델이 있음', () => {
  for (const { bike } of RIDERS) assert.ok(existsSync(pub(`assets/models/props/${bike.model}.glb`)), `${bike.model}: blender/build.py -- scooters`);
});
