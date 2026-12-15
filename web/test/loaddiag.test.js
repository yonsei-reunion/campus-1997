// 로딩이 끝나지 않을 때의 안내(src/loaddiag.js): 기기 이름과 「지난 로딩이 죽었다」의 판정
import test from 'node:test';
import assert from 'node:assert/strict';
import { deviceOf, diedFrom, DIED_MS, LIVE_MS } from '../src/loaddiag.js';

test('기기 이름: 아이폰의 Safari · Chrome · 앱 안 브라우저, 안드로이드, 데스크톱', () => {
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ';
  assert.equal(deviceOf(iphone + 'Version/17.5 Mobile/15E148 Safari/604.1'), 'iPhone iOS 17.5 · Safari 17.5');
  assert.equal(deviceOf(iphone + 'CriOS/126.0.6478.153 Mobile/15E148 Safari/604.1'), 'iPhone iOS 17.5 · Chrome 126');
  assert.equal(deviceOf(iphone + 'Mobile/15E148 KAKAOTALK 10.8.0'), 'iPhone iOS 17.5 · 카카오톡');
  assert.equal(deviceOf(iphone + 'Mobile/15E148'), 'iPhone iOS 17.5 · 앱 안 브라우저');
  assert.equal(deviceOf('Mozilla/5.0 (Linux; Android 16; Pixel 10 Pro XL) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'),
    'Android 16 · Chrome 143');
  assert.equal(deviceOf('Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36'),
    'Android 14 · 삼성 인터넷 25');
  assert.equal(deviceOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0'),
    'Windows · Edge 143');
  assert.equal(deviceOf(''), '');
});

test('지난 로딩이 죽었는지: 기록이 있고 10분 안이면 죽은 것, 횟수를 이어 셈', () => {
  const now = 1_800_000_000_000;
  const rec = (o) => JSON.stringify({ t: now - 20_000, stage: '그림자를 드리우는 중…', step: 9, n: 0, ...o });
  assert.deepEqual(diedFrom(rec(), now), { stage: '그림자를 드리우는 중…', step: 9, tex: '', gpu: '', n: 1, live: false });
  assert.deepEqual(diedFrom(rec({ n: 2, tex: '37/90' }), now), { stage: '그림자를 드리우는 중…', step: 9, tex: '37/90', gpu: '', n: 3, live: false });
  assert.equal(diedFrom(rec({ t: now - DIED_MS - 1 }), now), null);     // 오래된 기록
  assert.equal(diedFrom(rec({ t: now + 5000 }), now), null);            // 시계가 뒤로 감
  assert.equal(diedFrom(null, now), null);                              // 기록 없음
  assert.equal(diedFrom('{', now), null);
  assert.equal(diedFrom('"x"', now), null);
});

test('게임 중에 닫힌 페이지: 몇 초마다 쓰는 기록이 1분 안이면 죽은 것', () => {
  const now = 1_800_000_000_000;
  const rec = (o) => JSON.stringify({ t: now - 4000, live: 1, stage: '게임 중', step: 143, n: 0, ...o });
  assert.deepEqual(diedFrom(rec(), now), { stage: '게임 중', step: 143, tex: '', gpu: '', n: 1, live: true });
  assert.equal(diedFrom(rec({ t: now - LIVE_MS - 1 }), now), null);     // 탭을 한참 뒤에 되살림
  assert.equal(diedFrom(rec({ t: now - LIVE_MS - 1, live: 0 }), now).live, false);   // 로딩의 기록은 10분
});
