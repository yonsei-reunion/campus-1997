---
name: device-test
description: 실제 기기(BrowserStack 의 실제 아이폰 · 안드로이드 폰, 윈도우 데스크톱)에서 게임이 열리는지 확인하고, 로딩 시간 · GPU 요청량 · 초당 프레임 수를 측정하고, 열리지 않으면 어디서 왜 멈추는지 찾는다. Automate 를 CLI 로 쓰는 bs.mjs(기기 목록, 한 주소 열기, 쪽지 자리에서 걷기 시작해 한 곳 측정, 진단 주소 사다리), 배포 전 · 후 비교, 게임의 진단 스위치(&gpulog · skip=… · hog=… · &parallel · lite), 화면에 뜨는 진단 줄 읽는 법, 기기마다 다른 점(아이폰의 작은 텍스처 모드, 안드로이드의 보통 모드, 윈도우 가상 기계의 소프트웨어 렌더링), Live 세션을 Chrome 확장으로 여는 법. 「아이폰에서 안 된대」, 「안드로이드에서 확인해줘」, 「윈도우에서 열리나」, 「BrowserStack 으로 테스트 · 측정」, 「실제 폰에서 닫힌다」, 폰의 메모리 · 로딩에 걸리는 것(텍스처 · 칸 · 셰이더 컴파일 · 새 효과)을 고친 뒤에 쓴다.
---

# 실제 기기에서 확인하고 측정하기

- 헤드리스(Chromium · Playwright WebKit)로는 폰의 메모리 한도와 GPU 쪽 동작이 재현되지 않는다. 2026-12-16 의 두 원인(셰이더를 한꺼번에 컴파일, 로딩 뒤에 쌓이는 칸)은 모두 실제 아이폰에서만 드러났다
- 기록: `TECH_NOTE.md` 「4 GB 아이폰」, 이슈 #327
- 실제 기기를 열기 전에 `node tools/device_limits.mjs --only iphone`(또는 android · windows)으로 이미 아는 한도를 먼저 본다(`TECH_NOTE.md` 「기기의 한도 시험」)
- 도구는 둘이다
  - `bs.mjs`(Automate, CLI): 값을 바로 읽는다. 체험분이 남아 있으면 이것
  - `live.mjs`(Live, Chrome 확장): 체험분이 떨어졌을 때(`Automate testing time expired`). 폰의 페이지가 스스로 시험하고 결과를 화면에 적는다. 끝의 「Live 로 시험하기」. 2026-12-24 에 체험분이 떨어져 사용자가 Live 로 하라고 했다
- `$S`: 스크래치 폴더

## 계정과 비밀

- 사용자 이름 · 접근 키는 `.envrc`(커밋하지 않음)의 `BROWSERSTACK_USERNAME` · `BROWSERSTACK_ACCESS_KEY`. 밑줄이 든 `BROWSER_STACK_…` 이름도 bs.mjs 가 받는다
- 값은 채팅 · 커밋 · 이슈에 적지 않는다. 확인할 때는 길이와 응답 코드만 본다(접근 키는 영숫자 20자. 2026-12-20 까지 19자짜리 값이 들어 있어 401 이었다)
- 요금제(2026-12-20): Live 「Desktop & Mobile」 월 결제, Automate 는 무료 체험분(`plan` 의 `automate_plan` 이 `Free`). 한 번 돌리면 2분 안팎을 쓴다. 2026-12-24 에 다 썼다(모두 99분. 멈춘 아이폰 세션 하나가 시간 초과까지 4분 넘게 쓴다). 결제하면 다시 쓸 수 있다. 더 싼 서비스(TestingBot 선불 €60 에 1,000분 등)의 비교와 옮기는 법은 `docs/device-cloud-pricing.md`
- **2027-04-15 부터 TestingBot 선불로 바꾼다**(2026-12-24 사용자 결정)
  - 2027-04-14 까지: BrowserStack Live(`live.mjs`)를 그대로 쓴다. 3개월 무료를 받아 2027-01-15 ~ 04-14 는 청구되지 않는다. BrowserStack 의 구독 화면에는 다음 청구일이 2027-01-15 로 나오지만, 확인 메일에는 2027-04-15 로 적혀 있다
  - 2027-04-01 ~ 04-10 에 할 일: **자동 결제가 켜져 있으므로 해지한다.** 이 기간에 스킬을 쓰면 사용자에게 먼저 알린다. BrowserStack 의 Account & Profile → Overview 맨 아래 「Cancel plan」. 창에 적힌 「paid until」 날짜가 2027-04-15 인지 보고 진행한다. 더 일찍 해지하면 남은 무료 기간이 없어질 수 있다
  - 2027-04-15 부터: 사용자가 TestingBot 에 가입해 선불(€60, 1,000분)을 사고 키를 `.envrc` 에 넣으면, `docs/device-cloud-pricing.md` 「TestingBot 으로 옮긴다면」의 순서로 `bs.mjs` 를 고친다. 끝나면 이 항목을 지우고 스킬의 도구 설명을 고친다
- 로그인 · 결제 · 약관 동의는 사용자가 한다

## 도구

```bash
set -a; . ./.envrc; set +a
node .claude/skills/device-test/bs.mjs plan                              # 401 이면 키를 다시 복사(Account → Summary 의 Access Key)
node .claude/skills/device-test/bs.mjs devices ios "iPhone 13"            # 쓸 수 있는 기기와 OS 판: ios | android | windows
node .claude/skills/device-test/bs.mjs run --device "iPhone 13" --os 17 --url "https://yonsei-1997.benelog.net/play.html?gpulog" --secs 120 --walk --out $S/bs
node .claude/skills/device-test/bs.mjs run --device "Samsung Galaxy S23" --os 13.0 --url "<주소>" --secs 60 --walk --out $S/bs
node .claude/skills/device-test/bs.mjs run --windows 11 --browser chrome --url "<주소>" --secs 60 --walk --out $S/bs      # edge · firefox, --size 1920x1080
node .claude/skills/device-test/bs.mjs ladder --device "iPhone 13" --os 17    # 진단 주소 넷을 하나씩: 처음 닫히는 주소가 원인
node .claude/skills/device-test/bs.mjs again --device "Samsung Galaxy S23" --os 13.0 --url "<주소>" --url2 "<다른 주소>"   # 한 탭에서 잇따라 열기: 몇 번째에 닫히나
```

- 기기 이름이 iPhone · iPad 로 시작하면 Safari, 그 밖의 `--device` 는 안드로이드의 Chrome, `--windows` 는 데스크톱 브라우저의 가장 새 판이다
- `run` 이 적는 것
  - 로딩 줄이 바뀔 때마다 한 줄(퍼센트 · 단계 · `gpulog` 면 GPU 요청량), 로딩이 처음부터 다시 시작됐는지
  - 로딩이 끝나면 한 줄: 브라우저가 알려 준 그래픽 카드 · 화면 · 램 · 폰의 길인지(`pointer: coarse`) · 작은 텍스처 모드인지(`__y97.lite`: 2026-12-20 뒤의 빌드)
  - `--walk`: 시작 단추를 누른다. `?memo=<쪽지 id>` · `?card=<id>` 주소면 카드의 「그 자리로 가기」
  - 끝난 뒤 `--secs` 초 동안의 상태, 안내 · 진단 줄, 컨텍스트를 잃은 창
  - 결과 줄: 끝의 GPU 요청량 · 최대 · 마지막 로딩 표시의 시각(페이지를 연 뒤 초) · 걷는 동안 마지막 20초의 초당 프레임 수
  - `--out`: 끝의 화면 한 장. 녹화 · 콘솔은 결과 밑의 Automate 주소
- 한 번에 한 세션씩 돌린다. 끝나면 세션은 도구가 닫는다

## 한 곳을 측정하기(전 · 후 비교)

1. **측정할 자리의 쪽지를 고른다.** `node tools/notes.mjs list --all --json` 에서 그 자리 곁의 쪽지 id. 주소는 `play.html?memo=<id>&gpulog`: 로딩 뒤 그 쪽지 앞에서 걷기 시작한다. 곁에 쪽지가 없으면 추억 카드(`?card=<id>`)나 보통 시작(정문 앞)
2. **「전」은 push 하기 전에 측정한다.** BrowserStack 은 배포 주소만 연다. push 하면 고치기 전 빌드는 사라진다
3. 같은 주소를 기기마다 두 번씩. `--secs 60 --walk`
4. push → 「Deploy to GitHub Pages」 성공(`gh run list --limit 3`) → 같은 주소로 「후」를 두 번씩
5. 비교하는 값과 편차(2026-12-20 iPhone 13, 같은 빌드 네 번)
   - 마지막 로딩 표시: 21.8 ~ 22.1초(± 0.2초). 0.5초 넘게 다르면 달라진 것
   - 폰을 새로 잡아도 셰이더 캐시가 남아 있을 때가 있다. 2026-12-23 iPhone 13 은 같은 배포판에서 7.4 ~ 9.3초와 18.5 ~ 19.4초로 갈렸고, 차이는 거의 「필름을 끼우는 중」(1.5 ~ 2.4초와 8.6 ~ 9.0초)이었다. 이 단계의 길이로 나눠 같은 것끼리 비교한다. 셰이더를 고친 배포 뒤 첫 측정은 캐시가 없다
   - Galaxy S23 은 같은 배포판에서 7.6 ~ 9.4초, 드물게 13 ~ 14초. 전 · 후를 따로 두세 번 측정한 1초 차이로 판단하지 않는다. 가능하면 `&skip=…` 로 같은 배포판에서 켜고 끄며 번갈아 네 쌍 넘게
   - GPU 요청량의 최대: 215 ~ 268 MB. 칸이 실리고 치워지는 때에 따라 ± 25 MB 흔들린다. 그보다 작은 차이는 버퍼 크기를 계산해서 말한다
   - 초당 프레임: 한 번 안에서 26 ~ 60. 중앙값으로 비교하고 10 넘게 다를 때만 달라졌다고 본다
6. 측정값은 그 일의 기록(`TECH_NOTE.md` 나 고증 파일)에 기기 · 날짜 · 빌드와 함께 적는다

## 기기마다 다른 점

| | 아이폰 · 아이패드 | 안드로이드 폰 | 윈도우 데스크톱 |
|---|---|---|---|
| 브라우저 | Safari(실제 기기) | Chrome(실제 기기) | Chrome · Edge · Firefox(가상 기계) |
| 게임의 길 | 폰. 4 GB 기종의 화면 폭이면 작은 텍스처 모드 | 폰. 보통 모드(작은 텍스처 모드는 `&lite` 로만) | 데스크톱(키보드 안내, 그림자 지도) |
| 그래픽 카드 | Apple GPU | 기기의 것(Galaxy S23: Adreno 740) | 없음: Microsoft Basic Render Driver(소프트웨어) |
| 쓸모 | 메모리 한도 · 닫힘 · 속도 | 속도 · 메모리 · 폰 화면 배치 | 열리는지 · 오류 · 화면 배치. 속도는 못 봄 |

2026-12-20, 청송대 개울 곁(`?memo=f0743e3e6a19&gpulog`), 배포판 80eaa303:

| 기기 | 마지막 로딩 표시 | GPU 요청량 | 초당 프레임 |
|---|---|---|---|
| iPhone 13(iOS 17, 작은 텍스처 모드) | 21.8 ~ 22.1초 | 163 ~ 228 MB(최대 215 ~ 268) | 26 ~ 60, 중앙값 40 ~ 49 |
| Samsung Galaxy S23(Android 13, 램 8 GB) | 11.0초 | 750 MB(텍스처 647) | 30 에 고정 |
| Windows 11 Chrome(1920 × 1080) | 20.6초 | 1,111 MB(텍스처 839 · 렌더버퍼 137) | 2 |

- 안드로이드의 30: 한 번 측정에서 20초 내내 30 이었다. 기기나 BrowserStack 쪽이 화면 갱신을 30 으로 묶은 것으로 보이나 확인하지 않았다(게임에는 그런 제한이 없음). 30 아래로 떨어지는지만 본다
- 윈도우의 2: 가상 기계에 GPU 가 없어 CPU 로 그린 값이다. 실제 PC 의 속도가 아니다. 속도는 이 기계의 헤드리스 측정(메모리의 `perf-measurement-recipe`)으로 본다
- 같은 날 고친 뒤(fa85b9e4): iPhone 13 22.2 · 22.5초, 178 MB(최대 220), 중앙값 37 ~ 40. Galaxy S23 11.3초, 758 MB, 30
- 아이폰의 텍스처가 15 MB 쯤 한꺼번에 늘었으면 낡은 KTX2 사본부터 의심한다. 2026-12-20: 땅 지도를 다시 만든 뒤 `tools/lite_textures.py` 를 돌리지 않아 땅 지도가 그림으로 올라갔다(텍스처 118 → 133 MB). 안드로이드는 그대로(647 → 648 MB)여서 작은 텍스처 모드만의 일임을 알았다
- 안드로이드는 보통 모드라 텍스처가 아이폰의 네 배다. 2026-12-23 부터 잎 · 간판 · 거칠기를 압축 텍스처(KTX2)로 받아 같은 자리에서 648 → 475 MB 가 됐다. 압축 때문인지 가릴 때는 같은 배포판에서 `&skip=ktx` 와 번갈아 측정한다. 램이 적은 기종(Galaxy M32 · Moto G71)에서 닫히는지는 아직 보지 않았다

### 아이폰의 기종

| 램 | 기기(화면 폭) | 게임 |
|---|---|---|
| 4 GB | iPhone 12 · 13(390), SE 2022(375), 11(414) | 작은 텍스처 모드로 시작 |
| 6 GB | iPhone 15(393), 12 Pro · 13 Pro · 14(390) | 393 은 보통 모드, 390 은 작은 텍스처 모드 |
| 8 GB | iPhone 15 Pro(393) | 보통 모드 |

제보 기종을 모르면 iPhone 13(4 GB)부터 본다. 고친 뒤에는 6 GB 기종(iPhone 15) 하나로 보통 모드가 그대로인지도 본다.

### 안드로이드의 기종

- 무료 체험분에서 보이는 것(2026-12-20): Galaxy S20 ~ S26, Pixel 6 ~ 11, Galaxy M32, Moto G71 5G 등 44줄(`devices android`)
- 제보 기종을 모르면 Galaxy S23(8 GB)과 램이 적은 Galaxy M32 를 본다

## 게임의 진단 스위치

주소의 `?` 뒤나 `#` 뒤에 `&` 로 잇는다(`web/src/util.js`). 놀기 위한 것이 아니다.

| 스위치 | 하는 일 |
|---|---|
| `gpulog` | GPU 에 요청한 텍스처 · 버퍼 · 렌더버퍼를 세고, 한 일을 시각과 함께 적음. 아래 진단 줄이 모두 이것으로 켜짐 |
| `lite` · `lite=0` | 작은 텍스처 모드를 켬 · 끔(기본은 기기로 정함) |
| `devtest=…` | 폰의 페이지가 스스로 시험하고 결과를 화면 위에 적음(`web/src/devtest.js`): 아래 「Live 로 시험하기」 |
| `parallel` | 아이폰에서도 셰이더를 한꺼번에 컴파일(고치기 전의 방식: 대조용) |
| `skip=a,b` | `portraits` 초상화, `post` 후처리, `bitmaps` 올린 텍스처의 원본, `stream` 로딩 뒤의 칸, `late` 늦은 텍스처, `parallel` 한꺼번에 컴파일, `ktx` 압축 텍스처(전처럼 그림으로), `far` 칸의 먼 대역 모델, `first` 시작 전에 받는 작은 사본(전처럼 큰 원본으로), `cover` 신촌의 집에 가려진 캠퍼스 빼기(전처럼 다 그림), `lean` 폰의 한 번뿐인 후처리(전처럼 AO 를 켜고 패스를 나눔), `envsh` 폰의 땅의 환경광을 계수 9개로 계산하기(전처럼 환경 맵을 읽음) |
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
- 헤드리스로 먼저 걸러 낸다(오류 · 화면 비교 · 수치). 아이폰 UA 와 화면 폭을 주면 같은 경로를 탄다(안드로이드의 길은 `tools/look.mjs --query '?touch'`)

  ```js
  browser.newContext({ viewport: { width: 390, height: 700 }, screen: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1' })
  ```

## Live 로 시험하기

폰을 손으로 누르고 화면을 여러 번 읽는 대신, 시험을 주소에 적어 보낸다. 페이지가 닫혀도 다시 열리면 이어서 하고 「닫힘 N번」을 센다.

```bash
node .claude/skills/device-test/live.mjs local via:3 --port 5300      # 먼저 이 기계에서 돌아가는지(vite 나 vite preview 의 포트)
node .claude/skills/device-test/live.mjs s23 via:10 --tab <탭 번호>     # Live 주소와 browser_batch 의 actions
```

| 시험 | 하는 일 |
|---|---|
| `again:10` | 한 탭에서 게임을 매번 다른 주소로 잇따라 엶 |
| `again:10,20` | 같은 것을 사이마다 20초씩 걷고 |
| `via:10` | 같은 것을 가벼운 쪽(`devtest.html`)을 거쳐서 |
| `back:3` | 다른 쪽에 갔다가 뒤로 가기: 그대로 되살아나는지, 화면을 그리는지 |
| `fps:x,y;x,y` | 자리마다 북서남동과 다시 북쪽으로 서서 초당 프레임(중앙값 · 느린 5% · 가장 긴 멈춤)과 한 프레임이 그리는 횟수 · 삼각형 · 화소 배율. 첫 북쪽만 느리면 막 옮긴 탓. 자동 배율을 꺼 1.5 로 고정하므로 전 · 후를 비교할 수 있음(2026-12-24 오전까지의 값은 내려간 배율이 섞였을 수 있음) |
| `fill:x,y;x,y` | 자리마다 북쪽을 보고 화소 배율 1.5 · 1.0 · 0.5 를 두 번 돌며 `fps` 와 같은 값. 배율을 낮춰 빨라지면 화면을 채우는 비용, 그대로면 그리는 양이 원인 |
| `parts:x,y;x,y` | 자리마다 북쪽을 보고 화소 배율 1.5 로, 그리는 방법(AO · 4배 MSAA)을 바꾸거나 땅 · 잎을 뺀 초당 프레임을 두 번씩. 화면을 채우는 비용이 어디서 나오는지 가림 |
| `cheap:x,y;x,y` | `parts` 와 같은 방식으로, AO 를 켠 것 · 2배 MSAA, 땅의 텍스처를 비등방 4 · 2 로 읽은 것, 땅의 환경광을 환경 맵에서 읽은 것(고치기 전), 땅의 셰이더에서 환경광 · 텍스처를 뺀 것 |
| `lanes` | 연세로의 옆길 네 자리의 `fps` |
| `kept` | 떠난 페이지가 메모리에 남는지: `none` 은 「남아 있었음」, `nostore` 는 아이폰에서 「남지 않음」이어야 함(약 40초). Safari 의 판이 바뀌었을 때 먼저 봄 |
| `jokgu:60` | 컴퓨터끼리 두는 족구의 초당 프레임. 끝나면 손으로 해 볼 수 있음 |

1. 시험하려는 코드가 배포돼 있어야 한다(Live 도 배포 주소만 연다)
2. Chrome 확장의 새 탭 번호로 `live.mjs` 를 돌리고, 나온 actions 를 `browser_batch` 에 그대로 넣는다
3. 화면에 「== 끝」이 보일 때까지 `wait` · `screenshot` 을 되풀이한다. 작으면 폰 영역을 `zoom`
4. 다음 시험 전에 「Stop Session」으로 끝낸다. 끝내지 않고 같은 기기의 주소만 바꾸면 Live 가 앞의 주소를 다시 연다(2026-12-24, 네 번). 다 하면 탭도 닫는다
5. 폰이 `google.com/ncr` 에서 멎어 있으면 그 기기의 네트워크가 끊긴 것이다. 끝내고 새로 연다
6. 1분쯤 누르지 않으면 폰 화면이 어두워지고 그림이 멎는다. 읽기 전에 폰의 왼쪽 가장자리를 누른다. 안드로이드의 「Translate」 창과 그 둘레는 누르지 않는다(페이지가 번역됨)

기기를 더할 때는 `live.mjs` 의 `DEVICES`, 자주 하는 시험은 `NAMED` 에 넣는다. 아래는 손으로 할 때(콘솔이 필요할 때)와 함정이다.

### 손으로 하기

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

- Live 의 화면은 내가 누르지 않으면 멈춘 그림으로 남는다(2026-12-20: 로딩이 33 % 에 80초 멈춘 것처럼 보였으나 폰을 한 번 누르자 끝난 화면이 나옴). 읽기 전에 폰의 빈 곳을 한 번 누른다
- 「Stop Session」의 좌표는 Inspector 를 열고 닫을 때마다 바뀐다. `scrollIntoView` 와 누르기를 한 `browser_batch` 에 넣는다

- `browser_batch` 한 번이 100초를 넘기면 도구가 응답하지 않는다. 60 ~ 100초로 끊는다
- 「Leave site?」로 이동이 막히면 `navigate` 에 `force: true`(내 세션일 때만)
- 게임의 단추를 좌표로 누를 때는 직전 화면을 본다. 로딩 중의 카드는 진행 막대 · 퀴즈만큼 길어서 같은 좌표가 주인공 줄에 떨어진다(「서연」이 골라졌다면 그때 페이지가 다시 로딩 중이었다는 뜻)
- 폰의 창 크기에 따라 좌표가 달라진다. 기준(창 1387 × 661, 폰이 가운데): 「캠퍼스 산책하기」 (532, 385), 「날아서 둘러보기」 (645, 385), 조이스틱 (517, 455)
- Web Inspector(도구 막대 DevTools → Safari Web Inspector)는 콘솔의 오류와 짧은 식에 쓴다. 긴 식을 여러 번 넣으면 Inspector 가 내부 오류로 죽는다. 값은 아래 진단 줄로 읽는 편이 낫다
- Inspector 는 메모리를 페이지 프로세스만 보인다. GPU 쪽은 `&gpulog` 로 센다

## 마무리

- 원인과 측정값은 `TECH_NOTE.md` 「4 GB 아이폰」이나 그 일의 고증 파일에, 게임에 보이는 변화는 새 소식(`/news`)에, 이슈에는 커밋 링크와 한 줄 요약(`/close-issue`)
- Live 를 썼으면 세션을 끝내고 탭을 닫았는지 확인한다
