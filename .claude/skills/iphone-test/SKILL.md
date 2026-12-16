---
name: iphone-test
description: 실제 아이폰(BrowserStack 의 실제 기기)에서 게임이 열리는지 확인하고, 열리지 않으면 어디서 왜 멈추는지 찾는다. Live 세션을 Chrome 확장으로 여는 법(주소 형식 · 세션 끝내기 · 화면 읽기 · Web Inspector), Automate 를 CLI 로 쓰는 bs.mjs, 게임의 진단 스위치(&gpulog · skip=… · hog=… · &parallel · lite), 화면에 뜨는 진단 줄 읽는 법, 실험을 짜는 요령과 함정. 「아이폰에서 안 된대」, 「아이폰에서 확인해줘」, 「BrowserStack 으로 테스트」, 「실제 폰에서 닫힌다」, 폰의 메모리에 걸리는 것(텍스처 · 칸 · 셰이더 컴파일)을 고친 뒤에 쓴다.
---

# 실제 아이폰에서 확인하기

- 헤드리스(Chromium · Playwright WebKit)로는 아이폰의 메모리 한도와 GPU 쪽 동작이 재현되지 않는다. 2026-12-16 의 두 원인(셰이더를 한꺼번에 컴파일, 로딩 뒤에 쌓이는 칸)은 모두 실제 기기에서만 드러났다
- 기록: `TECH_NOTE.md` 「4 GB 아이폰」, 이슈 #327
- 도구: `.claude/skills/iphone-test/bs.mjs`(Automate, CLI), Chrome 확장(Live)
- `$S`: 스크래치 폴더

## 계정과 비밀

- BrowserStack Live 「Desktop & Mobile」 월 결제(2026-12-16 사용자 결제). 세션 시간 제한 없음
- 사용자 이름 · 접근 키는 `.envrc`(커밋하지 않음)의 `BROWSERSTACK_USERNAME` · `BROWSERSTACK_ACCESS_KEY`. 밑줄이 든 `BROWSER_STACK_…` 이름도 bs.mjs 가 받는다
- 값은 채팅 · 커밋 · 이슈에 적지 않는다. 확인할 때는 길이와 응답 코드만 본다
- 로그인 · 결제 · 약관 동의는 사용자가 한다

## 두 가지 길

| | Live(Chrome 확장) | Automate(bs.mjs) |
|---|---|---|
| 쓰는 것 | 사용자의 Chrome 에 뜬 Live 화면을 보고 누름 | WebDriver(HTTP)만. 브라우저 없이 |
| 요금제 | Live(지금 결제한 것) | Automate(따로. 체험분 100분) |
| 얻는 것 | 화면, Safari Web Inspector 콘솔 | 페이지 안의 값(로딩 줄 · 진단 줄 · GPU 요청량), 화면 한 장, 녹화 링크 |
| 상태 | 2026-12-16 에 이 길로 다 함 | `.envrc` 의 키로 401(키가 19자, 영숫자 아닌 글자 하나: 보통 20자 영숫자). 실제 세션으로는 아직 못 돌림 |

키가 맞으면 Automate 가 빠르고 되풀이하기 쉽다. 먼저 확인:

```bash
set -a; . ./.envrc; set +a
node .claude/skills/iphone-test/bs.mjs plan          # 401 이면 키를 다시 복사(Account → Summary 의 Access Key)
node .claude/skills/iphone-test/bs.mjs devices "iPhone 13"
node .claude/skills/iphone-test/bs.mjs run --device "iPhone 13" --os 17 --url "https://yonsei-1997.benelog.net/play.html?gpulog" --secs 120 --walk --out $S/bs
node .claude/skills/iphone-test/bs.mjs ladder --device "iPhone 13" --os 17
```

`run` 은 로딩 줄이 바뀔 때마다 한 줄, 끝난 뒤 `--secs` 초 동안의 상태, 안내 · 진단 줄을 적는다. 처음 쓸 때 출력이 화면과 맞는지 Live 로 한 번 대조한다.

## Live 를 Chrome 확장으로

1. `claude-in-chrome` 도구를 한 번에 불러온다(`tabs_context_mcp`, `navigate`, `computer`, `browser_batch`, `javascript_tool`). 새 탭에서 한다
2. 세션은 주소로 바로 시작한다. `r=` 는 매번 다른 수(같은 주소면 화면이 다시 열리지 않음), `url=` 은 통째로 인코딩한다

   ```
   https://live.browserstack.com/dashboard?r=<수>#os=iOS&os_version=17.0&device=iPhone+13&device_browser=safari&zoom_to_fit=true&full_screen=true&url=<인코딩한 게임 주소>&speed=1&start=true
   ```

   주소로 잡히지 않는 기기(iPhone SE 2022)는 세션을 끝낸 화면의 기기 목록에서 그 줄을 누르고 Safari 아이콘을 누른다. 주소의 `url=` 은 그대로 열린다
3. 기기가 켜지는 데 약 20초, 로딩 30 ~ 40초. `browser_batch` 하나에 `wait 10` 을 이어 붙이고 사이사이 `zoom`(폰 영역만, `scale` 0.5 ~ 0.7)으로 읽는다
4. 주소마다 새 세션으로 한다. 한 번 닫힌 기기는 다음 로딩이 더 일찍 닫힌다
5. 세션 끝내기: 도구 막대의 「Stop Session」은 화면 밖에 있다. `javascript_tool` 로 그 `li` 를 `scrollIntoView` 하고 돌려받은 좌표를 누른다. 누르지 않고 새 주소로 가면 앞 세션의 기기와 페이지가 그대로 이어질 수 있다(탭 제목 · 폰의 시계로 구별)
6. 끝나면 세션을 끝내고 내가 연 탭을 닫는다

### 함정

- `browser_batch` 한 번이 100초를 넘기면 도구가 응답하지 않는다. 60 ~ 100초로 끊는다
- 「Leave site?」로 이동이 막히면 `navigate` 에 `force: true`(내 세션일 때만)
- 게임의 단추를 좌표로 누를 때는 직전 화면을 본다. 로딩 중의 카드는 진행 막대 · 퀴즈만큼 길어서 같은 좌표가 주인공 줄에 떨어진다(「서연」이 골라졌다면 그때 페이지가 다시 로딩 중이었다는 뜻)
- 폰의 창 크기에 따라 좌표가 달라진다. 기준(창 1387 × 661, 폰이 가운데): 「캠퍼스 산책하기」 (532, 385), 「날아서 둘러보기」 (645, 385), 조이스틱 (517, 455)
- Web Inspector(도구 막대 DevTools → Safari Web Inspector)는 콘솔의 오류와 짧은 식에 쓴다. 긴 식을 여러 번 넣으면 Inspector 가 내부 오류로 죽는다. 값은 아래 진단 줄로 읽는 편이 낫다
- Inspector 는 메모리를 페이지 프로세스만 보인다. GPU 쪽은 `&gpulog` 로 센다

## 게임의 진단 스위치

주소의 `?` 뒤나 `#` 뒤에 `&` 로 잇는다(`web/src/util.js`). 놀기 위한 것이 아니다.

| 스위치 | 하는 일 |
|---|---|
| `gpulog` | GPU 에 요청한 텍스처 · 버퍼 · 렌더버퍼를 세고, 한 일을 시각과 함께 적음. 아래 진단 줄이 모두 이것으로 켜짐 |
| `lite` · `lite=0` | 작은 텍스처 모드를 켬 · 끔(기본은 기기로 정함) |
| `parallel` | 아이폰에서도 셰이더를 한꺼번에 컴파일(고치기 전의 방식: 대조용) |
| `skip=a,b` | `portraits` 초상화, `post` 후처리, `bitmaps` 올린 텍스처의 원본, `stream` 로딩 뒤의 칸, `late` 늦은 텍스처, `parallel` 한꺼번에 컴파일, `ktx` 압축 텍스처(전처럼 그림으로), `far` 칸의 먼 대역 모델 |
| `hog=gpu` · `buf` · `cpu`(`:64`) | 로딩 15초 뒤부터 6초마다 32 MB(또는 적은 수)씩 더미 텍스처 · 버퍼 · 배열을 잡음: 남은 여유를 측정 |

## 화면에 뜨는 것 읽기

- 「그래픽 카드가 화면 그리기를 멈췄어요」: WebGL 컨텍스트를 잃음. `gpulog` 면 GPU 요청량, 직전에 한 일 셋, 마지막 GL 호출과 느린 호출, 화면 멈춤이 붙는다
- 로딩 카드의 안내 「조금 전 N단계 「…」에서 브라우저가 이 페이지를 닫고 다시 열었어요」: 로딩 중에 닫힘. 「조금 전 게임 중에 …」: 로딩이 끝난 뒤에 닫힘. 끝의 「N번째」가 연달아 닫힌 횟수
- 맨 아래 검은 줄 「닫히기 전(N초째): …」(`gpulog`): 닫힌 페이지가 마지막에 한 여섯 가지와 그때의 GPU 요청량. 「0.0초 전」인 것이 닫힌 순간에 하던 일
- 맨 위 줄 「더미 cpu +256 MB · GPU …」(`hog`), 다음 로딩의 「지난번: … 에서 닫힘」
- 「A problem repeatedly occurred」: Safari 가 두 번 다시 연 뒤 포기한 것

## 실험을 짜는 요령

- 한 번에 하나만 바꾼다. 같은 주소를 두 번 열어 편차를 본다(같은 주소가 한 번은 시작 화면까지 가고 한 번은 80 % 에서 멈춘 적이 있다)
- 통과 기준을 먼저 정한다: 시작 화면에서 5분, 「캠퍼스 산책하기」로 걷기, 「날아서 둘러보기」 몇 분
- 양이 한도인지 볼 때는 `skip=stream` 으로 안정된 화면에서 `hog=cpu:64` 와 `hog=gpu:64` 를 따로 돌린다. 2026-12-16 iPhone 13: 배열 +256 MB 까지 살고 +320 MB 사이에 닫힘, 텍스처 +192 MB 까지 살고 +256 MB 에 닫힘(둘이 같은 한도에 잡힌다)
- 양이 아닌 것 같으면(요청량 90 MB 에서 같은 자리에서 두 번 잃음) 그 단계가 하는 일을 스위치로 하나씩 끈다
- 고친 것은 배포한 뒤에 본다. push → 「Deploy to GitHub Pages」 성공 → 배포판 js 에 새 문자열이 있는지 `curl` 로 확인. 안내 줄의 「빌드 <해시>」로도 본다
- 헤드리스로 먼저 걸러 낸다(오류 · 화면 비교 · 수치). 아이폰 UA 와 화면 폭을 주면 같은 경로를 탄다

  ```js
  browser.newContext({ viewport: { width: 390, height: 700 }, screen: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1' })
  ```

## 기기

| 램 | 기기(화면 폭) | 게임 |
|---|---|---|
| 4 GB | iPhone 12 · 13(390), SE 2022(375), 11(414) | 작은 텍스처 모드로 시작 |
| 6 GB | iPhone 15(393), 12 Pro · 13 Pro · 14(390) | 393 은 보통 모드, 390 은 작은 텍스처 모드 |
| 8 GB | iPhone 15 Pro(393) | 보통 모드 |

제보 기종을 모르면 iPhone 13(4 GB)부터 본다. 고친 뒤에는 6 GB 기종(iPhone 15) 하나로 보통 모드가 그대로인지도 본다.

## 마무리

- 원인과 측정값은 `TECH_NOTE.md` 「4 GB 아이폰」에, 게임에 보이는 변화는 새 소식(`/news`)에, 이슈에는 커밋 링크와 한 줄 요약(`/close-issue`)
- 세션을 끝내고 탭을 닫았는지 확인한다
