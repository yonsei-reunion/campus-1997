// 사람이 적어 보낸 글을 DB 에 넣기 전에 다듬는다. 길이는 글자(코드 포인트)로 센다: 한글 · 이모지 하나가 한 자.

// 쪽지의 글 · 이름 · 자리 이름: 앞뒤 공백을 떼고, 제어 문자를 뺀다(lines: 줄바꿈은 두고 빈 줄은 하나까지).
// 빈 글은 '', max 를 넘으면 null, 글이 아니면 ''
export function cleanText(s, max, lines = false) {
  if (typeof s !== 'string') return '';
  s = s.normalize('NFC').replace(lines ? /[\u0000-\u0009\u000b-\u001f\u007f]/g : /[\u0000-\u001f\u007f]/g, '');
  if (lines) s = s.replace(/\r/g, '').replace(/\n{3,}/g, '\n\n');
  s = s.trim();
  return [...s].length > max ? null : s;
}

// 순위에 적을 이름: 위의 제어 문자에 더해 보이지 않는 글자(너비 없는 공백 · 방향 표시 · BOM)도 빼고, 공백은 하나로.
// 1 ~ max 자가 아니면 null
export function cleanName(s, max) {
  if (typeof s !== 'string') return null;
  s = s.normalize('NFC').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').replace(/\s+/g, ' ').trim();
  const n = [...s].length;
  return n >= 1 && n <= max ? s : null;
}
