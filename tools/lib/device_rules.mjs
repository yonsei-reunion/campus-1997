// 폰과 윈도우에서 게임이 멈추거나 닫혔던 까닭을 한도로 적은 것. 측정은 tools/device_limits.mjs 가 하고 여기서는 그 값만
// 본다(tools/device_limits.test.mjs 가 이 판정을 시험함). 한도마다 근거가 되는 일이 docs/tech/성능.md 「기기의 한도 시험」에 있다.
// 한도를 올려야 통과한다면 그만큼 실제 기기에서 확인한 뒤에 올린다(/device-test).

const PHONE = { hasTouch: true, isMobile: true };
const phone = (w, h, userAgent) => ({ ...PHONE, deviceScaleFactor: 3, screen: { width: w, height: h }, userAgent });

// parallel: KHR_parallel_shader_compile 이 있는 척할지(윈도우의 Chrome · 아이폰에는 있고, 측정한 안드로이드 폰에는 없음)
export const DEVICES = {
  windows: {
    title: '윈도우 데스크톱', size: [1920, 1080], parallel: true,
    context: { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36' },
  },
  android: {
    title: '안드로이드 폰(보통 모드)', size: [395, 765], parallel: false,
    context: phone(395, 853, 'Mozilla/5.0 (Linux; Android 13; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36'),
  },
  iphone: {
    title: '램 4 GB 아이폰(작은 텍스처 모드)', size: [390, 664], parallel: true,
    context: phone(390, 844, 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'),
  },
};

export const LIMITS = {
  units: 16,             // 프로그램 하나가 읽는 텍스처(WebGL 2 가 보장하는 수. ANGLE D3D11 · Metal · 안드로이드 다수가 딱 이만큼)
  attribs: 16,           // 정점 속성 자리(WebGL 2 가 보장하는 수)
  phoneSide: 4096,       // 폰에 올리는 텍스처의 긴 변
  liteSide: 2048,        // 작은 텍스처 모드의 긴 변(하늘 · 해 그림자. materials.js liteMax)
  serialLinks: 16,       // 차례로 컴파일하는 길에서 한 프레임에 링크하는 프로그램
  // 가장 많았던 GPU 요청량, MB(텍스처 · 버퍼 · 렌더버퍼, gpulog.js 의 셈).
  //   iphone: iPhone 13 이 닫힌 순간이 383 ~ 413. 그 아래로 약 10 % 를 남김
  //   android · windows: 한도를 확인한 기기가 없음. 2026-12-23 의 값(760 · 2,090)에서 크게 늘면 알아채려는 선
  peak: { iphone: 345, android: 850, windows: 2330 },
};

// m: device_limits.mjs 의 run() 이 돌려준 것. lite: tools/lite_sources.json
// 돌려주는 것: [{ rule, ok, value, limit?, why }]
export function judge(name, m, { lite = {} } = {}) {
  const out = [], all = [m.atStart, m.end], phone = name !== 'windows', small = name === 'iphone';
  const add = (rule, ok, value, limit, why) => out.push({ rule, ok, value, limit, why });
  const most = (list, k) => list.reduce((a, b) => (b[k] > a[k] ? b : a), { name: '', [k]: 0 });
  const programs = all.flatMap((s) => s.programs);

  const wantLite = small, path = `${m.end.mobile ? '폰' : '데스크톱'}${m.end.lite ? ' · 작은 텍스처 모드' : ''}`;
  add('기기에 맞는 길로 들어감', m.end.mobile === phone && m.end.lite === wantLite, path, undefined,
    'util.js MOBILE · LITE 의 판정이 바뀌었는지 볼 것. 램 4 GB 아이폰이 보통 모드로 열리면 로딩 뒤 약 40초에 닫힌다');

  const u = most(programs, 'units');
  add('셰이더 하나가 읽는 텍스처', u.units <= LIMITS.units, `${u.units}개 — ${u.name}`, LIMITS.units,
    '16개를 넘으면 윈도우(D3D11) · 맥 · 안드로이드에서 링크되지 않아 그 재질이 보이지 않는다(2026-11-11 의 땅). terrain.js groundPacks 처럼 묶을 것');
  const a = most(programs, 'attribs');
  add('셰이더 하나의 정점 속성', a.attribs <= LIMITS.attribs, `${a.attribs}개 — ${a.name}`, LIMITS.attribs, '16개를 넘으면 링크되지 않는 기기가 있다');

  const broken = programs.filter((p) => !p.linked);
  add('링크하지 못한 셰이더', !broken.length, `${broken.length}개${broken.length ? ` — ${broken[0].name}` : ''}`, 0, '그 재질을 쓰는 것이 보이지 않는다');
  const errs = [...m.errors, ...all.flatMap((s) => s.errors).map((e) => `GL ${e}`)], lost = m.end.lost;
  add('오류 · WebGL 컨텍스트 잃음', !errs.length && !lost, `${errs.length + lost}번${errs.length ? ` — ${errs[0]}` : ''}`, 0, '콘솔과 warmup.js watchContext 를 볼 것');
  add('계절을 바꾼 뒤에도 그림', m.drawn > 0, `1.5초에 ${m.drawn}번`, undefined,
    'three 가 오류를 내면 그리기가 멈춘다(2026-12-16, 단계를 다 놓은 압축 텍스처를 다시 올릴 때: materials.js letGoLevels)');

  add('GPU 에 요청한 메모리의 최대', m.end.gpu.peak <= LIMITS.peak[name], `${m.end.gpu.peak} MB(끝: 텍스처 ${m.end.gpu.tex} · 버퍼 ${m.end.gpu.buf})`, `${LIMITS.peak[name]} MB`,
    small ? 'iPhone 13 은 383 ~ 413 MB 에서 페이지가 닫혔다' : '새로 들어온 큰 텍스처 · 메시를 gpulog 의 목록에서 찾을 것');

  if (phone) {
    const side = Math.max(...all.map((s) => s.side)), max = small ? LIMITS.liteSide : LIMITS.phoneSide;
    add('가장 큰 텍스처의 긴 변', side <= max, `${side} px`, `${max} px`, '폰용 사본(tools/mobile_textures.py)이나 liteMax 를 거치지 않은 텍스처가 있다');
    add('그림자 맵을 쓰지 않음', all.every((s) => !s.shadowMap), m.end.shadowMap ? '씀' : '안 씀', undefined, '일부 폰의 GPU 드라이버가 그림자 패스에서 죽는다');
    const links = m.end.perFrame;
    add('한 프레임에 링크하는 셰이더', links <= LIMITS.serialLinks, `${links}개`, LIMITS.serialLinks,
      '한꺼번에 컴파일하면 iPhone 13 이 WebGL 컨텍스트를 잃었다(다섯 번 모두). util.js SERIAL · warmup.js compileInSlices');
  }
  if (small) {
    const plain = imagesWithoutKtx(m.asked, lite);
    add('압축 사본 없이 올린 텍스처', !plain.length, `${plain.length}장${plain.length ? ` — ${plain.slice(0, 5).join(', ')}` : ''}`, 0,
      '그림으로 올리면 GPU 메모리가 4 ~ 8배. node tools/device_limits.mjs --only iphone --asked <파일> 뒤 python tools/lite_textures.py --from <파일>');
  }
  return out;
}

// 작은 텍스처 모드가 부른 텍스처 가운데 KTX2 사본이 없는 것. keep(사람 · 해 그림자)과 원래 크기로 쓰는 것(max 없음)은
// lite_textures.py 가 일부러 만들지 않으므로 뺀다.
export function imagesWithoutKtx(asked, lite) {
  const has = new Set(Object.keys(lite).map((k) => k.replace(/\.\w+$/, '')));
  const out = new Set();
  for (const a of asked ?? []) {
    if (a.keep || !Number.isFinite(a.max ?? Infinity)) continue;
    const key = a.url.split('?')[0].replace(/^\.\//, '').replace(/\.\w+$/, '');
    if (!has.has(key)) out.add(key);
  }
  return [...out];
}
