// 캔버스에 쓰는 웹 글꼴 기다리기. @fontsource 의 한글 글꼴은 글자를 백 개 남짓한 파일(unicode-range)로 나눠 두고,
// 브라우저는 그 글자를 처음 쓸 때 그 파일을 받기 시작한다. 캔버스는 한 번 그리면 그만이라, 아직 오지 않은 파일의
// 글자만 대체 글꼴로 남는다. 그래서 먼저 그려 두고(기다리지 않음), 글꼴이 온 뒤 한 번 다시 그린다.

// redraw() once the font's files for the text have come; not at all when they are here already, or never come (the
// fallback's letters stay then). fonts: document.fonts (the test gives its own)
export function onceFont(font, text, redraw, fonts = globalThis.document?.fonts) {
  if (!fonts?.load || !text || fonts.check(font, text)) return Promise.resolve(false);
  return fonts.load(font, text).then(() => { redraw(); return true; }, () => false);
}
