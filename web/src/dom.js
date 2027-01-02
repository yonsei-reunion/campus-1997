// 요소 하나를 만드는 한 줄: el('p', 'sub', '글'). 첫 페이지(home.js · ranks.js)와 게임이 함께 쓴다.
// util.js 에 두지 않는 까닭: 첫 페이지는 three.js 를 받지 않는데 util.js 가 그것을 부른다
export const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
