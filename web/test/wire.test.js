// 바이트 · 통신 형식(src/bytes.js · src/rankwire.js · src/dolt.js 의 sqlString)과 Worker 의 쪽지 · 글 다듬기
// (notes-worker/src/notes.js · text.js).
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { b64url, unb64url, b64urlJSON, hex, sha256Hex } from '../src/bytes.js';
import { seal, unseal, chainStart, chainNext, ticketBody, topQuery } from '../src/rankwire.js';
import { sqlString, rowsOk } from '../src/dolt.js';
import { noteRow, insertNote, MAX_TEXT } from '../../notes-worker/src/notes.js';
import { cleanText, cleanName } from '../../notes-worker/src/text.js';

const ch = (code) => String.fromCharCode(code);

describe('bytes', () => {
  test('base64url: 패딩 · + · / 없이, 되돌리면 같은 바이트', () => {
    const all = Uint8Array.from({ length: 256 }, (_, i) => i);
    const s = b64url(all);
    assert.doesNotMatch(s, /[+/=]/);
    assert.deepEqual(unb64url(s), all);
    assert.equal(b64url(new Uint8Array([0xfb, 0xff])), '-_8');
  });
  test('JSON 을 base64url 로', () => {
    assert.deepEqual(JSON.parse(new TextDecoder().decode(unb64url(b64urlJSON({ a: '한글' })))), { a: '한글' });
  });
  test('16진수 · SHA-256', async () => {
    assert.equal(hex(new Uint8Array([0, 15, 255])), '000fff');
    assert.equal(await sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});

describe('rankwire', () => {
  test('해시 사슬: 앞의 해시와 새 줄들의 JSON', async () => {
    const h0 = await chainStart('sid');
    assert.equal(h0, await sha256Hex('sid'));
    const lines = [[0, 'go', 1, 2], [0.25, 'p', 1.5, 2]];
    assert.equal(await chainNext(h0, lines), await sha256Hex(`${h0}|${JSON.stringify(lines)}`));
  });
  test('판 열쇠의 몸', () => {
    const t = { v: 1, sid: 'abc' };
    assert.deepEqual(ticketBody(`${b64urlJSON(t)}.sig`), t);
    assert.equal(ticketBody('!!!.x'), null);
    assert.equal(ticketBody(undefined), null);
  });
  test('봉투: 서버의 개인 키로만 열림', async () => {
    const server = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
    const other = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
    const pub = b64url(await crypto.subtle.exportKey('raw', server.publicKey));
    const obj = { name: '연세', log: [[0, 'go', 1, 2]] };
    const env = await seal(obj, pub);
    assert.deepEqual(await unseal(server.privateKey, env), obj);
    await assert.rejects(unseal(other.privateKey, env));
    await assert.rejects(unseal(server.privateKey, { ...env, c: env.c.slice(0, -2) + 'AA' }));
    await assert.rejects(unseal(server.privateKey, { e: 1 }), /봉투 형식/);
  });
  test('순위표 쿼리', () => {
    assert.equal(topQuery("a'b"), "SELECT sid, name, sort, value, detail, hero, created_at FROM scores WHERE board = 'a''b' ORDER BY sort, created_at LIMIT 30");
  });
});

describe('dolt', () => {
  test('SQL 글 값', () => {
    assert.equal(sqlString("it's"), "'it''s'");
    assert.equal(sqlString('a\\b'), "'a\\\\b'");
    assert.equal(sqlString(12), "'12'");
  });
  test('줄을 담은 답', () => {
    assert.ok(rowsOk({ query_execution_status: 'Success' }));
    assert.ok(rowsOk({ query_execution_status: 'RowLimit' }));
    assert.ok(!rowsOk({ query_execution_status: 'Error' }));
    assert.ok(!rowsOk(null));
  });
});

describe('쪽지 (Worker)', () => {
  const body = { text: '  안녕\r\n\n\n\n하세요  ', name: '연세', color: 'mint', x: 1.23456, y: -2, z: 30, yaw: 0.5, kind: 'stake', place: '백양로', season: 'autumn' };
  test('다듬은 칸들', () => {
    assert.deepEqual(noteRow(body), { text: '안녕\n\n하세요', name: '연세', place: '백양로', x: 1.23456, y: -2, z: 30, yaw: 0.5, color: 'mint', kind: 'stake', season: 'autumn' });
  });
  test('모르는 색 · 종류 · 계절은 기본값', () => {
    const r = noteRow({ ...body, color: 'red', kind: 'roof', season: 'winter', name: undefined, place: undefined });
    assert.equal(r.color, 'yellow');
    assert.equal(r.kind, 'wall');
    assert.equal(r.season, '');
    assert.equal(r.name, '');
    assert.equal(r.place, '');
  });
  test('거절', () => {
    assert.deepEqual(noteRow({ ...body, text: ' ' }), { error: '빈 쪽지예요' });
    assert.deepEqual(noteRow({ ...body, text: '가'.repeat(MAX_TEXT + 1) }), { error: `쪽지는 ${MAX_TEXT}자까지 쓸 수 있어요` });
    assert.match(noteRow({ ...body, name: '이'.repeat(13) }).error, /이름은/);
    for (const bad of [{ x: 3001 }, { y: NaN }, { z: '3' }, { yaw: 11 }]) assert.deepEqual(noteRow({ ...body, ...bad }), { error: '붙일 자리가 이상해요' });
  });
  test('넣는 문장: 값은 싸고 자리는 자릿수를 맞춤', () => {
    const r = noteRow({ ...body, text: "it's" });
    assert.equal(insertNote('abc', r, '2026-12-05 00:00:00'),
      "INSERT INTO notes (id, text, name, color, x, y, z, yaw, kind, place, season, created_at) VALUES ('abc', 'it''s', '연세', 'mint', 1.235, -2.000, 30.000, 0.5000, 'stake', '백양로', 'autumn', '2026-12-05 00:00:00')");
  });
});

describe('글 다듬기 (Worker)', () => {
  test('쪽지 글: 제어 문자 빼고 빈 줄은 하나까지, 길이는 글자로', () => {
    assert.equal(cleanText(`a${ch(7)}b`, 10), 'ab');
    assert.equal(cleanText('a\nb', 10), 'ab');
    assert.equal(cleanText('a\n\n\n\nb', 10, true), 'a\n\nb');
    assert.equal(cleanText('😀'.repeat(3), 3), '😀😀😀');
    assert.equal(cleanText('😀'.repeat(4), 3), null);
    assert.equal(cleanText(5, 3), '');
  });
  test('순위 이름: 보이지 않는 글자 빼고 공백 하나, 1 ~ max 자', () => {
    assert.equal(cleanName(`  김${ch(0x200b)}연세   97${ch(0xfeff)} `, 12), '김연세 97');
    assert.equal(cleanName(`${ch(0x202e)}${ch(0x2028)}`, 12), null);
    assert.equal(cleanName('가'.repeat(12), 12), '가'.repeat(12));
    assert.equal(cleanName('가'.repeat(13), 12), null);
    assert.equal(cleanName(null, 12), null);
  });
});
