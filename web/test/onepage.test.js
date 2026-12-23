// 아이폰에서 게임을 잇따라 열 때 멈추지 않게 하는 약속(onepage.js · nostore.js · public/sw.js): 떠난 게임이 메모리에 남지 않는다
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { askAgain, emptied, letGo } from '../src/nostore.js';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const IPHONE_CHROME = IPHONE.replace('Version/17.5', 'CriOS/140.0.0.0');
const ANDROID = 'Mozilla/5.0 (Linux; Android 13; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';

// public/sw.js 를 그대로 돌려 한 요청의 답을 받는다. null: 워커가 손대지 않음
async function worker(userAgent, url, { mode = 'navigate', res = {} } = {}) {
  const on = {}, reply = { ok: true, type: 'basic', status: 200, statusText: 'OK', body: '<p>game', headers: new Headers({ 'cache-control': 'max-age=600', 'content-type': 'text/html' }), ...res };
  const self = { navigator: { userAgent }, location: new URL('https://game.test/sw.js'), addEventListener: (k, f) => { on[k] = f; } };
  vm.runInNewContext(readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8'), { self, URL, Headers, Response, fetch: async () => reply, caches: {} });
  let out = null;
  on.fetch({ request: { method: 'GET', url, mode, headers: new Headers() }, respondWith: (r) => { out = r; } });
  return { got: await out, reply };
}

test('아이폰의 게임 페이지는 저장하지 말라는 머리글로 답한다', async () => {
  for (const ua of [IPHONE, IPHONE_CHROME]) for (const u of ['play.html', 'play.html?memo=ab12', 'play']) {
    const { got } = await worker(ua, `https://game.test/${u}`);
    assert.equal(got?.headers.get('cache-control'), 'no-store', `${u}`);
    assert.equal(got.headers.get('content-type'), 'text/html');
    assert.equal(await got.text(), '<p>game');
  }
});

test('다른 페이지와 다른 브라우저, 페이지가 아닌 요청은 그대로 둔다', async () => {
  assert.equal((await worker(IPHONE, 'https://game.test/index.html')).got, null);
  assert.equal((await worker(IPHONE, 'https://other.test/play.html')).got, null);
  assert.equal((await worker(IPHONE, 'https://game.test/play.html?fresh=1', { mode: 'cors' })).got, null);
  assert.equal((await worker(ANDROID, 'https://game.test/play.html')).got, null);
});

test('돌려보내는 답과 오류는 받은 대로 넘긴다', async () => {
  const { got, reply } = await worker(IPHONE, 'https://game.test/play.html', { res: { ok: false, type: 'opaqueredirect', status: 0 } });
  assert.equal(got, reply);
});

// 워커가 아직 없는 첫 방문. after: 워커가 페이지를 맡는 시각(ms)
function visit({ ua = IPHONE, controller = null, mark = null, after = 300, fails = false } = {}) {
  const seen = { reloads: 0, mark };
  const sw = { controller, register: async () => { if (fails) throw new Error('blocked'); }, addEventListener: (k, f) => { sw.controller = {}; f(); } };
  const run = askAgain({
    nav: { userAgent: ua, serviceWorker: sw }, loc: { protocol: 'https:', reload: () => { seen.reloads++; } },
    store: () => ({ getItem: () => seen.mark, setItem: (k, v) => { seen.mark = v; } }), now: () => after,
  });
  return run.then(() => seen);
}

test('아이폰의 첫 게임은 워커가 생기자마자 한 번만 다시 부른다', async () => {
  const first = await visit();
  assert.deepEqual(first, { reloads: 1, mark: '1' });
  assert.equal((await visit({ mark: first.mark })).reloads, 0);
});

test('이미 워커가 맡았거나, 아이폰이 아니거나, 늦었거나, 막혔으면 다시 부르지 않는다', async () => {
  for (const o of [{ controller: {} }, { ua: ANDROID }, { after: 9000 }, { fails: true }]) assert.equal((await visit(o)).reloads, 0);
});

test('게임은 three 보다 먼저 이것을 부른다', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(main.indexOf("import './onepage.js'") >= 0 && main.indexOf("import './onepage.js'") < main.indexOf("from 'three'"));
});

test('떠나는 게임은 WebGL 컨텍스트를 놓고, 컴퓨터에서 뒤로 가기용으로 남는 게임만 그대로 둔다', () => {
  let lost = 0;
  const renderer = { getContext: () => ({ getExtension: (k) => (k === 'WEBGL_lose_context' ? { loseContext: () => { lost++; } } : null) }) };
  assert.equal(letGo({ persisted: true }, renderer), false);
  assert.equal(letGo({ persisted: false }, undefined), false);     // (만들기도 전에 떠남)
  assert.equal(lost, 0);
  assert.equal(letGo({ persisted: false }, renderer), true);
  assert.equal(lost, 1);
  let stopped = 0;
  assert.equal(letGo({ persisted: true }, renderer, { phone: true, workers: new Set([{ terminate: () => { stopped++; } }]) }), true);      // (폰: 되살아나면 새로 부름)
  assert.equal(lost, 2);
  assert.equal(stopped, 1);
});

test('폰에서 떠나는 게임은 모델의 배열을 그 자리에서 비운다', () => {
  const pos = new Float32Array(300), idx = new Uint16Array(90), at = new Float32Array(160), roots = new ArrayBuffer(64), px = new Uint8Array(400);
  const geometry = { index: { array: idx }, attributes: { position: { array: pos }, uv: { data: { array: pos } } }, boundsTree: { _roots: [roots] } };
  const map = { isTexture: true, mipmaps: [{ data: px }], image: {} };
  const parts = [{ geometry, material: [{ map }, null] }, { geometry, instanceMatrix: { array: at } }, {}];
  const scene = { traverse: (f) => parts.forEach(f) };
  assert.equal(emptied(scene), 1200 + 180 + 640 + 64 + 400);
  for (const a of [pos, idx, at, px]) assert.equal(a.length, 0);
  assert.equal(roots.byteLength, 0);
  assert.equal(emptied(scene), 0);          // (두 번 불려도 그만)
});
