# 기술 노트

이 저장소를 개발 · 유지보수하는 사람을 위한 문서입니다. 게임 소개와 조작법은 [`README.md`](README.md), 3D 그래픽의 일반 개념은
[`3D_GRAPHICS.md`](3D_GRAPHICS.md), 건물 · 길의 근거 자료는 [`reference/고증.md`](reference/고증.md) 에 있습니다.

## 실행과 배포

```bash
cd web
npm install
npm run dev          # http://localhost:5197
npm run build        # web/dist 정적 사이트
npm test             # ESLint(없는 이름 · 겹친 키, npm run lint) 뒤에 web/test: 순위 판정 · 순위 서버 · 판정 자료의 짜임 · 새 소식 규칙 (10초쯤)
```

- `main` 에 올리면 `.github/workflows/pages.yml` 이 GitHub Pages(http://yonsei-1997.benelog.net/)에 다시 배포합니다. 배포 전에 `npm test` 를 돌려, 실패하면 게임을 올리지 않습니다. Worker(`worker.yml`)는 그 가운데 `web/test` 만 돌리고, 실패하면 올리지 않습니다.
- 파이썬(`tools/` · `blender/`)은 `.github/workflows/python.yml` 이 검사합니다. 저장소 루트에서 `uvx ruff@0.17.8 check`(없는 이름 · 겹친 정의 · 겹친 열쇠, 설정 `ruff.toml`)와 `.venv/bin/python tools/campuskit_test.py`(틀 · 출력 · `campus.json` 의 짜임, 2초쯤)로 똑같이 돌립니다. `main` 에서는 웹 빌드와 나란히 돌고 실패하면 배포를 멈추며, 다른 브랜치에서는 이것만 돕니다. 판은 `tools/requirements-check.txt` 에 적혀 있고 로컬 `.venv` 와 같습니다.
- 시험은 three.js · DOM 이 없는 모듈만 node 에서 직접 읽습니다. 판정 · 형식 · 자료(`rankrules.js` · `rankwire.js` · `courses.js` · `timetables.js` · `cheercharts.js` · `clock.js` · `prng.js` · `notes-worker/` · `tools/news_rules.mjs`)를 고친 뒤 돌립니다. 판의 기록은 `web/test/helpers/walker.js` 로 만들고, Worker 의 순위 경로는 가짜 DoltHub · 시계로 열쇠부터 제출까지 끝까지 돕니다.
- PC 브라우저에서 모바일 화면을 시험하려면 주소 끝에 `?touch` 를 붙입니다.
- 조작과 카메라는 sim-office 와 같은 방식(3인칭 걷기, 「마을 둘러보기」식 날아가기)입니다.

## 쪽(페이지)

| 주소 | 파일 | 내용 |
|---|---|---|
| `./` | `index.html` · `src/home.js` | 첫 페이지. 3D 없이 바로 열림. 탭마다 주소: `#notes`(기본) · `#news` · `#news/<날짜>` · `#map` · `#map/<이름이나 x,y>` · `#indoor` · `#games` · `#tapes` · `#tapes/<앨범>` · `#cards` · `#cards/<id>`. 게임 소개(`#about` · `#credits`)는 탭이 아니라 「게임 시작」 옆 단추. 캐릭터 탭이던 `#people/<id>` 는 `people.html#<id>` 로 넘김 |
| `play.html` | `play.html` · `src/main.js` | 게임. 캐릭터 · 계절 · 시점 · 출발할 곳은 여기의 제목 화면에서 고름 |
| `news.html` | `news.html` | 새 소식 날짜 목록, `?d=<날짜>` 한 날짜 |
| `people.html` | `people.html` · `src/people.js` | 캠퍼스 사람들 |
| `ranks.html` | `ranks.html` · `src/ranks.js` | 미니 게임 일곱 가지의 전체 순위(DoltHub `scores`, 판 이름 · 기록 모양은 `src/rankrules.js`), 게임마다 `#<key>` |

- 게임이 `./` 이던 때의 주소(`?game=shoot`, `?memo=<id>`, `?view=first`, `?touch` …)는 `index.html` 머리의 짧은 스크립트가 `play.html` 로 넘김. `?memos` 는 `#notes`, `?credits` 는 `#credits` 로
- 첫 페이지에서 게임으로: 「게임 시작」 `play.html`, 미니 게임 `play.html?game=<key>`, 캐릭터 `play.html?hero=<id>`(제목 화면에서 고른 것처럼 저장하고 주소에서는 뺌), 쪽지 `play.html?memo=<id>`, 추억 카드 `play.html?card=<id>`, 지도 `play.html?place=<이름>` · `play.html?at=<x>,<y>[,<yaw>]`
- `?memo=<id>` · `?game=<key>` · `?card=<id>` · `?place` · `?at` 는 제목 화면 대신 출발 창(`#intro.quick`, `main.js` quick): 캐릭터 · 시점(· 계절)만 고르고 바로 감. 계절은 쪽지를 붙인 계절(`notes.season`, 2026-12-02 전 쪽지는 '' → 고름), 응원 연습은 9월(`src/games.js` GAME_SEASON). 미니 게임의 이름 · 설명은 `src/games.js` 한 곳
- 첫 페이지의 쪽지는 읽기만(DoltHub `notes` 를 브라우저에서 바로). 붙이기 · 떼기는 게임 안에서만
- 새 소식 · 자료 출처 · 캠퍼스 사람들은 첫 페이지에만 둠(게임 화면에는 「홈」 링크 하나). 「자료 출처 · 고마운 분들」 글은 `src/credits.js`. 게임의 `play.html?credits` 는 `./#credits` 로 넘김
- 추억 카드 탭은 게임의 카드(`campus.json` 의 `landmarks`)를 그 자리의 게임 화면 타일(`web/public/assets/cards/<id>.jpg`: `tools/snapshots.json` 의 `cards/<id>` 카메라, 카드를 더하면 카메라도 더함)로 보이고, 누르면 카드 한 장이 열림(`#cards/<id>`, 연도 딱지는 없음). 2 MB 인 `campus.json` 을 받지 않게 `vite.config.js` 의 `memory-cards` 가 카드에 쓰는 것만 뽑아 모듈 `virtual:memory-cards` 로 줌(탭을 처음 열 때 읽음, 사진 주소는 게임이 받는 주소 그대로). 「그 자리로 가기」 `play.html?card=<id>` 는 그 카드의 자리(출발할 곳의 ★)에서 걷기 시작
- 지도 탭(`src/maptab.js`)과 게임의 지도(M: `src/ui.js` `toggleMap`)는 `src/mapview.js` 한 벌(2D 캔버스, 처음 열 때 받음)
  - 자료: `tools/webmap.mjs` 가 `campus.json` 두 벌과 땅 지도(`ground_splat*.png`)에서 길 · 마당 · 숲 · 건물의 윤곽선을 뽑고, `vite.config.js` 가 모듈 `virtual:web-map` 으로 줌(만들어 둔 파일 없음, gzip 130 KB쯤). 땅이나 건물을 다시 만들면 지도도 맞음
  - 정문 밖의 길은 걸을 수 있는 땅(`walk_open`)과 길의 가운데 선으로 그림(땅 지도가 그 남쪽을 한 갈래로 칠함). 길 이름은 1997년의 것(고증 4.10)
  - 이름을 누르면 출발할 곳의 자리(`src/places.js`), 땅을 누르면 그 자리. 걸을 수 없는 곳은 게임과 같은 셈(`src/walkarea.js`)으로 60 m 안의 길로 옮기거나 알림
  - 첫 페이지에서는 카드의 「여기서 걷기 시작」으로(주소는 `src/startat.js`), 게임에서는 누르면 바로 감. 추억 카드의 자리가 아닌 건물의 이름은 확대했을 때(`NAMES`) 나옴
  - 오른쪽 위의 작은 지도(미니맵)는 `src/ui.js` `_renderMap` 의 그림 그대로
- 테이프 탭은 태림레코드의 테이프(`data/tapes.json`)를 앨범별로 바로 들음: `src/tapetab.js`(탭을 처음 열 때 동적으로 읽음, 게임의 카세트와 같은 YouTube 플레이어 · 곡별 영상, 사지 않아도 됨). 곡의 `o` 는 여러 곡이 든 영상에서 그 곡이 시작하는 초(카세트도 그 초부터 틂). 앨범별 YouTube 재생목록은 쓰지 않음(막힌 곡의 다른 녹음 · 시작 초를 담지 못함)
- 헤드리스(Playwright 의 Chromium · Chrome 모두)에서는 YouTube 영상을 중간부터 틀면(`startSeconds` · `seekTo`) 버퍼링에서 멈춤. 처음부터는 재생됨. 시작 초는 사용자의 Chrome 에서 확인함(2026-12-13)
- 게임 소개 탭의 화면은 `web/public/assets/home/`. `tools/snapshots.json` 의 `game/*` 카메라가 `docs/game/` 과 함께 찍음(`/update-snapshots`)
- 헤드리스 도구는 게임을 `http://localhost:<포트>/play.html` 로 엶

## 새 소식

새 소식은 DoltHub `benelog/yonsei-1997` 의 표 `releases` 에만 있습니다(2026-12-01 까지의 `web/public/data/releases.json` 은 git 이력에만). 형식과 쓰는 규칙은 [`news` 스킬](.claude/skills/news/SKILL.md)의 「규칙」에 있습니다. 캡처는 `web/public/assets/news/` 에만 둡니다.

- 읽는 곳: 게임 안 「새 소식」 창, `news.html`(날짜 목록과 요약, 날짜마다 `news.html?d=2026-11-06`), 첫 페이지의 「새 소식」 탭(`#news/<날짜>`)이 `web/src/releases.js` 로 읽고 `web/src/notes.js` 로 그림. 목록은 날짜 · 요약 · 카테고리만 받고, 날짜를 누르면 그 날짜의 내용을 받아 펼침. `tools/metamoa_update.py`(메타모아 업데이트 소식, Actions)도 이 표를 읽음
- 쓰는 곳: 로컬에서 `node tools/news_db.mjs get · check · put`. 토큰은 환경 변수 `DOLT_TOKEN` 이나 `notes-worker/.dev.vars`(Worker 와 같은 값)
- 표: 날짜마다 한 줄. `summary` · `categories` · `content`(그날의 groups) JSON, 첫 캡처 `cover` · `cover_alt`, `updated_at`(UTC). `put` 은 `get` 때의 `updated_at`(파일의 `_base`)과 DB 의 값이 같을 때만 씀(두 세션이 한 날짜를 동시에 고칠 때 한쪽이 지워지지 않게). DoltHub 커밋이 고친 이력
- DoltHub 쓰기 API 는 SQL 을 본문으로 받음(주소에 실으면 16 KB 를 넘을 때 431). 한 문장이 약 64 KB 를 넘으면 끊겨서 큰 날짜는 나눠 씀. 한글은 base64 로 보냄(쓰기의 커밋 설명이 문장을 잘라 한글 가운데서 끊기면 실패)
- JSON 칸은 키 순서가 바뀌어 돌아옴(`get` 이 다시 늘어놓음)

## 캠퍼스 사람들 페이지

`people.html`(`web/src/people.js`)은 캠퍼스를 싣지 않고 사람 17명만 보여 줍니다. 제목 화면과 「잠시 멈춤」 창에서 새 탭으로 엽니다.

- 렌더러 하나가 카드마다의 사각형에 그 사람을 그림(가위질한 뷰포트). 캔버스는 문서에 붙여 두고 프레임마다 스크롤만큼 옮김
- 동작(서 있기 · 둘러보기 · 팔짱 · 이야기 · 전화 · 인사 · 걷기 · 뛰기 · 앉기), 보는 방향(앞 · 오른쪽 · 뒤 · 왼쪽, 좌우로 끌기, 천천히 돌리기), 가방
  - 「이야기」 · 「인사」에서는 말풍선 없이 대사를 말함(입과 미소가 움직임: 「얼굴 가까이」에서 보임)
- 한 사람을 누르면 네 방향을 한 번에 봄. 「얼굴 가까이」, 「한 방향으로 크게」, 군중의 옷차림(`crowdLook`)을 입혀 보는 「다른 옷차림」. `people.html#p01` 처럼 사람마다 주소가 있음
- 모델을 고칠 때 빨리 보는 데도 씀: `characters.py -- <id>` 로 빌드하고 이 페이지를 다시 읽음(`window.__people` 로 동작 · 방향을 바꿔 캡처)

## README · 문집 캡처

README 의 게임 화면(「사진과 비교」의 오른쪽 칸, 「게임 화면」, 맨 위 그림), 고증 문서가 가리키는 `docs/screenshots/`, 문집 사이트(`../yonsei-anthology/src/content/memories.md`)의
게임 캡처는 `tools/snapshots.json` 의 카메라로 한 번에 다시 찍습니다. 건물을 고친 뒤에는 같은 카메라로 다시 찍어 사진과 비교합니다.

```bash
cd web && npx vite --port 5197                     # 다른 터미널
node tools/snapshots.mjs --port 5197               # 전부, 또는 --only compare/library,game/
python3 tools/snapshots_compose.py --sheet /tmp/sheet.jpg   # 사진 | 게임 짝을 한 장에 모아 검토
```

순서와 카메라 맞추는 법은 [`update-snapshots` 스킬](.claude/skills/update-snapshots/SKILL.md)에 있습니다(Claude Code `/update-snapshots`, Codex `$update-snapshots`).

## 저장소 구조

| 경로 | 내용 |
|---|---|
| `web/src/` | 게임 코드(three.js). 아래 「모듈」 참고 |
| `web/public/data/` | 빌드된 데이터: `campus.json`(건물 · 길 · 나무 · 장소), 지형 `terrain_*.bin`, `materials.json`, `sky.json` |
| `web/public/assets/` | GLB 모델, 텍스처, HDRI, 새 소식 캡처 |
| `blender/` | Blender 파이썬 스크립트. 모든 3D 에셋을 생성해 GLB 로 내보냄 |
| `blender/people/` | 사람(`blender/characters.py` 가 들어가는 파일). 하는 일마다 파일 하나: `table`(사람의 표 `PEOPLE` · 색 · 원본) · `kit`(도우미) · `body` · `tops`(윗옷) · `legs`(바지 · 신발) · `skirts` · `face` · `hair` · `head`(머리 하나를 맞춤) · `neck` · `person`(한 사람을 지음) · `rig`(동작) · `glb`(쓰기 · 검사). 얼굴 그림은 `faces.py`, 귀는 `ears.py`, 모션 캡처는 `mocap.py` |
| `blender/landmarks/` | 손으로 만든 건물 · 계단 · 옹벽. 구역마다 파일 하나(`central` · `aud_cent` · `stone_halls` · `yeonhui_daewoo` · `eng` · `med_east` · `north` · `grounds`)와 공용 `kit.py` |
| `tools/` | 자료 내려받기, 캠퍼스 데이터 빌드, 텍스처 만들기, 그림자 베이크, 소개 영상 |
| `data/` | 중간 데이터(지형 npy, 원본 OSM) |
| `assets_src/` | 내려받은 원본 텍스처 · HDRI · 캐릭터 팩 |
| `reference/` | 1997년 사진과 고증 문서 |
| `docs/` | README · 고증 문서에 쓰는 캡처 · 비교 사진 (모두 지금 게임 화면, 옛 화면은 새 소식에만) |
| `docs/tech/` | 이 문서에서 옮긴 기록: 성능을 측정한 것(`성능.md`), 실내마다의 구현(`실내.md`) |
| `docs/compare/` | README 「사진과 비교」의 사진(`<이름>_photo.jpg`)과 같은 자리의 게임 화면(`<이름>_game.jpg`), 표의 왼쪽 · 오른쪽 칸에 하나씩 |
| `docs/game/` | README 맨 위 그림과 「게임 화면」의 캡처 |
| `docs/screenshots/` | `reference/고증.md` 가 가리키는 대상 가운데 `docs/compare/` 에 짝이 없는 것의 게임 화면 |
| `docs/reference/` | 고증 문서의 측정 그림(단면, 중심선 오차 막대) |

### 모듈 (`web/src/`)

| 파일 | 역할 |
|---|---|
| `main.js` | 로딩, 렌더러 · 조명 · 장면 구성, 키, 프레임 루프. 실내 · 미니 게임에는 `host`(장면 · 사람 · 창과 산책의 상태를 읽는 함수)를 건넴 |
| `heromenu.js` · `walkstate.js` | 시작 화면과 메뉴의 고르는 것(주인공 · 출발할 곳 · 메뉴의 탭 · 시점), 산책의 상태(시작 · 멈춤 · 계속 · 시작 화면으로 돌아오기) |
| `util.js` · `dom.js` | 게임 모듈이 함께 쓰는 것: 자산 주소(`versioned`), 폰 · 작은 텍스처 모드(`MOBILE` · `LITE`), 주소의 진단 스위치, 저장소 읽기 · 쓰기. `dom.js` 는 요소를 만드는 `el` 한 줄(첫 페이지도 씀) |
| `parked.js` | 관목 · 소품 · 세운 차를 인스턴스로 놓고(차는 먼 모델 셋까지), 걷는 사람이 비켜 가는 것(건물 외곽선 · 소품 · 차 · 나무 · 동상)을 `Colliders` 에 넣음 |
| `ways.js` · `streetlife.js` | 사람과 차. `ways.js`: 세운 차를 피하는 걷는 줄, 벤치와 전화 줄에 누가 있나, 칸을 끼운 차의 고리 차로. 씨앗 난수를 뽑는 차례가 곧 캠퍼스의 모습. three.js 없음(`npm test`). `streetlife.js`: 그것으로 군중 · 연세로의 군중 · 가방 · 차 · 스쿠터를 장면에 넣음 |
| `lateparts.js` | 로딩 화면 뒤에 오는 것: 건물 칸(가까운 것부터), 큰 텍스처, 동네(`campus_town.glb`), 작은 텍스처 모드에서 동네를 들이고 내기 |
| `chunks.js` · `farlod.js` · `farlod.worker.js` · `bvh.worker.js` · `decode.worker.js` | 건물 · 랜드마크의 160 m 칸을 받아 넣고 치우기, 칸의 먼 대역 모델(만드는 일은 워커에서), 땅의 충돌 나무(BVH) · 텍스처 풀기를 맡는 워커 |
| `doors.js` · `indoors.js` | 실내. `doors.js`: 문의 자리, 쪽지가 어느 실내의 것인지(`Doors.zoneOf`), 실내 종류의 표(`INDOOR_KINDS`). three.js 없음(`npm test`). `indoors.js`: 묻기 · 들어가기 · 나오기 · 층 바꾸기 · 메뉴의 실내 단추 |
| `indoorroom.js` · `indoorkit.js` · `bookpics.js` · `bakepose.js` | 실내가 함께 쓰는 것: 부모 클래스(`Interior` · `Room`), 캔버스 그림과 면을 쌓는 `Builder`, 글자 없는 책등 · 표지 그림, 먼 자리에 앉은 사람을 굳힌 메시 |
| `subway.js` · `library.js` · `libsound.js` · `auditorium.js` | 2호선 신촌역, 중앙도서관(층마다 한 장면)과 그 소리, 대강당의 안 |
| `studenthall.js` · `studenthall-gates.js` · `studenthall-light.js` · `texts97.js` | 학생회관의 안: 문마다 네 부분, 문과 부분의 표, 구운 빛, 슬기샘의 교재 목록 |
| `bookshop.js` · `books.js` · `books97.js` · `onulboards.js` | 오늘의 책: 서점 안, 평대의 책을 보는 창, 1997년 책의 목록, 메모판의 자리 |
| `recordshop.js` · `tapes.js` · `tapetab.js` | 태림레코드의 안, 카세트테이프(고르기 · 사기 · 플레이어), 첫 페이지의 「테이프」 탭 |
| `poolhall.js` · `billiards/` | 독수리당구장의 안과 당구(물리 · 규칙 · 상대 · 화면) |
| `papers97.js` · `chunchu.js` | 6층 신문열람대의 연세춘추 면 목록(`tools/chunchu97_papers.py` 가 씀), 1997년 기사 목록 쪽의 찾기 |
| `minigames.js` | 미니 게임 등록부: 게임마다 코드를 받는 때와 주는 것, 시작할 때 산책을 멈추고(실내 · 하늘 시점 · 열린 창에서 나옴) 끝나면 되돌리기, 단추 · 주소(`?game=`) · 기록 한 줄. 게임을 더하는 법은 파일 머리말 |
| `walkarea.js` · `hallwalls.js` · `plane.js` | 걷는 사람을 내려놓을 수 있는 땅(정문 밖은 열린 길만), 모델과 외곽선이 다른 건물의 걷기 벽, 평면의 셈. three.js 없음(`npm test`) |
| `noticeboard.js` · `posters.js` | 학생회관 앞 게시판, 별관의 한일은행 판, 정문 동쪽 흰 담의 대자보 |
| `localrecords.js` | 이 브라우저에 남기는 미니 게임 기록(열쇠 · 순서 · 개수만 게임이 줌). three.js 없음(`npm test`) |
| `materials.js` | 재질 라이브러리, 셰이더 패치(바람 · 베이크 · PCSS · 대기), 계절 |
| `walltone.js` · `kerbjoints.js` · `decals.js` · `decals_paint.js` | 벽의 색 얼룩과 무늬의 되풀이 지우기, 연석의 이음매, 길바닥의 맨홀 · 얼룩 · 금과 그 그림을 그리는 워커 |
| `curbs.js` · `verge.js` | 포장과 잔디가 만나는 경계석(그만큼 잔디를 올림), 백양로 길가의 잔디띠 |
| `terrain.js` | 근경 · 원경 지형, 원경 도시 · 숲, 하늘 돔 |
| `env.js` | 환경광 그림(무손실 WebP 로 받은 RGBE)을 읽어 PMREM 에 넘김 |
| `world.js` | GLB 로딩, 재질 바인딩, 정적 메시 병합, 인스턴싱, 나무 LOD(임포스터) |
| `impostors.js` · `treemid.js` · `hedges.js` | 먼 나무의 임포스터 아틀라스, 중간 거리의 가벼운 나무, 다듬은 관목의 겉면 |
| `grass.js` · `litter.js` · `fall.js` | 카메라 주위의 풀, 계절별 떨어진 잎, 날리는 꽃잎과 낙엽 |
| `flags.js` · `birds.js` | 바람에 날리는 흰 깃발, 까치와 비둘기 |
| `shadows.js` · `bakedshadow.js` · `blobs.js` | 실시간 그림자 캐시, 구운 땅 그림자, 폰용 블롭 그림자 |
| `glassprobe.js` | 가까운 창과 가게 유리에 비치는 둘레(정육면체 그림) |
| `post.js` · `autoscale.js` | 후처리: N8AO → TAA/SMAA → 블룸 → 1997 필름 → 출력. 프레임이 느릴 때 그리는 배율을 내림 |
| `warmup.js` · `gpulog.js` · `devtest.js` · `loaddiag.js` | 셰이더를 나눠 컴파일하며 브라우저를 놓아 주기와 GPU 를 잃었을 때의 안내, GPU 요청량 세기(`&gpulog`), 실제 폰에서 스스로 도는 시험(`&devtest=`), 끝나지 않은 로딩의 판정 |
| `player.js` · `touch.js` | 걷기 · 카메라(등 뒤 3인칭, 눈높이 1인칭) · 충돌, 모바일 스틱 |
| `birdseye.js` · `towncover.js` | 캠퍼스 위로 날아가기. 신촌의 집에 가린 캠퍼스를 그리지 않기 |
| `who.js` · `bags.js` · `headlook.js` · `footplant.js` | 사람의 번호와 키 · 성별(three.js 없음), 메고 든 가방, 보는 쪽으로 돌리는 머리, 비탈에서 땅에 닿는 발 |
| `digicam.js` · `digicampeople.js` | 디카(사진 찍기)와 사진에 함께 서는 친구들 |
| `characters.js` · `motion.js` · `armpose.js` · `life.js` · `talk.js` | 사람 모델과 애니메이션, 팔 IK, 군중 · 차 · 현수막 · 초소, 말풍선 대사 |
| `town.js` | 정문 밖: 성산로 · 철둑 · 창천동 · 신촌 로터리 모델을 장면에 넣음, 성산로 · 연세로 · 로터리의 차와 시내버스, 신호등 |
| `carmesh.js` | 차 모형을 정점 색 메시 하나로 합침(정문 밖의 차, 멀리 있는 백양로의 차) |
| `hoops.js` · `ballpose.js` · `shootout.js` · `shootrecords.js` | 걷다가 줍는 농구공과 타이밍 슛, 농구 동작(슛 · 받기 · 줍기 · 패스), 1분 슛 게임과 그 기록. 처음 화면에서는 받지 않음 |
| `ballflight.js` | 농구공이 날아가는 길: 림 · 백보드에 부딪힘과 들어감(`stepShot`), 중력 · 공 반지름 · 림 · 백보드 치수. 농구 시합과 1분 슛 게임이 함께 씀(three.js 없음, `npm test`) |
| `pickup.js` · `pickuprules.js` · `hoopspose.js` · `dunksynth.js` | 농구 시합: 대강당 앞 농구장의 3 : 3 ~ 6 : 6 경기(선수 · 공 · 규칙 · 상대 AI · 옆에서 보는 카메라), three.js 없는 자료(선수 열둘의 포지션 · 능력치 · 슛을 놓는 때, 팀 짜기, 슛 확률), 시합에만 쓰는 클립과 그 위의 팔 IK(드리블 · 레이업 · 덩크 · 점프 · 뺏기 · 수비: 캐릭터 페이지도 씀), 덩크의 소리. 게임을 열 때 받음 |
| `courtgame.js` · `courtgame.css` | 대강당 앞마당의 두 경기(농구 시합 · 족구)가 함께 쓰는 것: 팀 이름 · 색과 윗옷, 소리, 코트 좌표, 화면 글(외침 · 알림), 움직이는 키와 가상 스틱, 선수 고르는 창을 여닫기, 고르는 창 · 점수판 · 버튼의 모양 |
| `jokgu.js` · `jokgurules.js` · `jokgupose.js` · `jokgu.css` | 족구: 진행 · 입력 · 카메라, three.js 없는 규칙과 셈(공의 바운드 · 네트 · 판정 · 점수 · 컴퓨터의 선택: `npm test`), 발 · 머리의 동작(다리 IK)과 축구공 |
| `scooter.js` · `scooterrules.js` · `scooterroutes.js` · `scooterpose.js` · `scooter.css` | 스쿠터 태워주기: 진행 · 충돌 · 카메라 · 소리, three.js 없는 자료와 셈(스쿠터 셋의 성능 · 움직임 · 승차감 · 학점: `npm test`), 코스의 선(`tools/scooter_route.py` 가 씀), 두 사람이 앉는 자세. 게임을 열 때 받음 |
| `race.js` | 캠퍼스 달리기: 코스 다섯, 문 · 바닥 화살표 · 기록. 코스를 고를 때 받음 |
| `photoquiz.js` · `timetable.js` · `pager.js` | 이곳은 어디? · 강의실 찾기 · 삐삐 호출. 게임을 열 때 받음 |
| `cheer.js` · `cheersong.js` · `cheersynth.js` · `cheerband.js` | 연고전 응원 연습: 진행, 응원가의 음표, 악기 소리를 계산해 만들기, 그것을 트는 밴드 |
| `games.js` · `myrecords.js` | 미니 게임 · 실내의 이름과 설명(가져오는 것 없음), 이 브라우저의 기록 한 줄씩 |
| `audio.js` | 소리: Web Audio 합성(바람 · 나뭇잎 · 새 · 분수 · 청송대 개울 · 차 · 발소리 · 농구공 · 물보라), 카메라가 듣는 자리 |
| `birthday.js` · `bdaygame.js` | 활천대 앞 생일 축하(두 학생, 들어 올려 분수로), 친구 넷을 데려오는 미니 게임 |
| `wave.js` | 모두의 인사: 리그를 받을 때 팩의 인사 클립에서 왼팔을 새로 짬 |
| `water/fountain.js` · `water/brook.js` | 활천대 분수 물, 청송대 개울 · 못의 물(Ultra Water). 함께 쓰는 것은 `water/surface.js`(물결 시뮬레이션 · 바닥 빛무늬 · 공통 유니폼 · 떨어진 것의 물결 목록 · 보일 때만 셈)와 `water/ripples.js`(법선 · 프레넬 · 해의 반사와 반짝임의 GLSL 조각). 바닥 · 그림자 · 비친 모습은 저마다 |
| `ui.js` · `labels.js` · `places.js` · `webfont.js` | 화면 UI(추억 카드 · 지도 · 알림), 건물 이름표, 출발할 곳과 건물 이름, 캔버스에 쓰는 웹 글꼴 기다리기 |
| `home.js` · `ranks.js` · `credits.js` · `releases.js` · `notes.js` | 첫 페이지(탭), 미니 게임 순위 쪽, 자료 출처 · 고마운 분들, 새 소식 읽기와 그 모양. three.js 를 받지 않음 |
| `mapview.js` · `maptab.js` · `startat.js` | 1997년 지도(첫 페이지의 「지도」 탭과 게임의 지도가 함께 씀), 그 탭, 고른 자리의 주소(`?place=` · `?at=`) |
| `nav.js` · `onepage.js` · `nostore.js` · `ga.js` | 주소가 있는 창과 뒤로 가기, 떠난 게임을 메모리에 남기지 않기(안드로이드 · 아이폰), 방문자 수 |
| `people.js` | 캠퍼스 사람들 페이지(`people.html`): 사람 17명만 그리는 구경 화면. 농구 동작(슛 · 패스, 농구 시합의 드리블 ~ 블록, 골 · 승리 뒤의 주먹 불끈 · 박수 · 만세 점프 · 아쉬움)도 고를 수 있음 |
| `herozoom.js` | 제목 화면의 「크게 보기」: 고른 주인공 한 명을 창에 크게(누를 때 불러오고, 닫으면 렌더러를 버림) |
| `loading.js` | 첫 화면의 불러오기: 퍼센트 막대, 기다리는 동안의 삐삐 암호 · 캠퍼스 이야기 카드 |
| `memos.js` · `memos.css` | 캠퍼스 쪽지: 벽 · 말뚝의 포스트잇, 쓰기 · 읽기 · 목록 창, DoltHub 읽기와 Worker 쓰기 |
| `rank.js` · `rank.css` · `rankrules.js` | 미니 게임 전체 순위: 판의 기록 · 심장 박동 · 봉한 제출(`Run`), 결과 창의 순위 칸(`RankBox`), 브라우저와 Worker 가 함께 쓰는 판정(`judge`) |
| `courses.js` · `timetables.js` · `cheercharts.js` · `pace.js` | three.js 없는 게임 자료(달리기 코스, 시간표와 건물 사이 길이, 응원 박자표, 걷는 빠르기). Worker 도 읽음 |
| `rankwire.js` · `bytes.js` | 전체 순위에서 브라우저와 Worker 가 주고받는 형식(판 열쇠의 몸, 기록의 해시 사슬, 봉투 암호화, 순위표 쿼리)과 base64url · SHA-256. 두 쪽이 한 파일을 읽음 |
| `dolt.js` | DoltHub 공개 읽기(`doltQuery`), SQL 글 값(`sqlString`), 쪽지의 색 · 「3분 전」. Worker · `tools/news_db.mjs` 도 읽음 |
| `num.js` | 작은 셈: `clamp` · `lerp` · `wrapAngle` · `shuffle`, 부드러운 단계 셋(자르는 `smoothstep`, 자르지 않는 `smoothInside`, 구간을 받는 `smoothBetween`), 벽 앞 카메라의 거리 `pullIn`. three.js 없음(`npm test` 가 사본이 다시 생기는지도 봄). 판정인 `rankrules.js` 는 일부러 자기 것을 씀 |
| `ringtexture.js` | 미니 게임의 목표 둘레에 서는 빛기둥의 그림(강의실 찾기 · 삐삐 호출 · 달리기 · 스쿠터) |
| `prng.js` · `clock.js` | 씨앗 난수(mulberry32: 캠퍼스 배치 · 응원 소리 · 땅 무늬 · 순위의 문제 · 오늘의 시간표), 「분:초」 표시(기록 · 남은 시간 · 지난 시간) |

## 구현 방식

### 지형과 배치

- OpenStreetMap 건물 외곽선과 도로, Copernicus GLO-30 고도 자료(건물을 걷어 냄, `tools/fetch_terrain.py`)로 캠퍼스를 만듭니다(`tools/build_campus.py`).
- 건물 이름 · 층수 · 재료 · 색은 `build_campus.py` 의 건물 표 `B` 와 `LANDMARKS` 에 있습니다. 고증이 틀린 곳은 여기만 고쳐 다시 빌드합니다.
- 5 m 고도 격자가 건물 앞을 비탈로 뭉개는 곳은 `FORECOURTS` 로 앞마당을 평평하게 다듬습니다.
- 숲과 큰 건물 위에서 높게 나오는 고도 자료 탓에 한경길 북쪽 언덕은 1997년 항공 사진에 맞춰 6 m 낮췄습니다(고증 3.5.1).
- 좌표: 캠퍼스 좌표는 x = 동, y = 북(m). three.js 월드는 (x, 높이, −y).

### 백양로

- 1997년 항공 사진(`reference/1997_백양로_항공사진.jpg`)의 카메라를 역산해 길의 자리 · 폭 · 화단섬 · 현수막 · 초소 · 나무 높이를 사진에서 측정해 옮겼습니다(고증 2장).
- 높이는 재창조 설계 보고서의 종단면도와 1997년 7월 항공사진 · 1:5000 측량(`tools/build_campus.py`, `blender/road.py`). 게임의 높이는 해발입니다(고증 2.8.1).
  - `build_campus.py` 와 `blender/` 는 「작업면」(해발 + `tools/datum.py` 의 `tilt(x, y)` = 0.052 + 0.522 · x/100 + 0.248 · y/100 m) 위에서 땅을 깔고 메시를 짓고, 내보낼 때 그 기울기를 뺍니다. 무작위 심기 · 길 단면 · 창과 텍스처의 자리가 작업면에서 정해져 있어서입니다.
  - 소스의 절대 높이는 제 자리의 해발로 적고 읽는 곳에서 올립니다(`datum.up(x, y, z)` · `up3` · `up_at` · `up_plane` · `up_uv`). `data/terrain_*.npy` · `campus.json` · GLB는 해발이고, `campus.json` 의 높이 필드 목록은 `datum.heights()` 에 있습니다(새 필드를 더하면 거기에도 한 줄).
  - 건물은 값 하나(`buildings[].tilt`)로 내려가 기울지 않고 발치 7.5 m의 땅이 함께 내려갑니다. 건물이 아닌데 수평이어야 하는 것은 `build_campus.py` 끝의 `_dz_zones` 에 더합니다.
  - `Y97_WORK_DUMP=<폴더>` 로 `build_campus.py` 를 돌리면 작업면의 `campus.json` · 지형이 그 폴더에 남습니다. 전의 것과 잎마다 같으면 심기가 흔들리지 않은 것입니다.
- 날아가기의 「백양로 정면 시점」은 그 역산한 카메라입니다.

### 건물

- 랜드마크는 `blender/landmarks/` 에서 직접 모델링합니다(건물마다의 근거는 고증 3장). 구역마다 파일 하나이고, 어느 건물이 어느 파일에 있는지는 그 `__init__.py` 머리에 있습니다. 여러 구역이 쓰는 벽 · 창 · 문 · 계단 · 담쟁이는 `kit.py` 에 둡니다. 동상은 `blender/statues.py`.
  - 청동(언더우드 동상의 몸, 독수리와 바위, 외솔 흉상, 용재 좌상과 의자)은 정밀 원형을 빚어 삼각형 수가 적은 메시에 굽습니다(`blender/sculpt.py`).
    - 원형: 겹친 덩어리를 복셀 격자에서 합치고 주름 · 깃 · 점토 자국을 눌러 넣은 백만 삼각형대의 메시
    - 게임: 삼각형 1만 ~ 1.5만 개로 만든 메시(`data/statues/<이름>.npz`)에 원형의 굴곡을 노멀맵으로, 풍화(하늘 보는 면과 빗물 길의 녹청, 골의 그을음, 닳은 모서리의 금속)를 색 · ORM 맵으로(`web/public/assets/textures/statues/`, 1024 px 세 장씩)
    - 재질: `materials.json` 의 `maps`(`bronze_underwood`, `bronze_eagle`, `bronze_oesol`, `bronze_yongjae`). 노멀맵은 glTF 관례(OpenGL)라 웹에서 `normalScale.y = −1`
- 나머지 200여 동은 절차적 생성기 `blender/generic.py` 가 실제 외곽선 위에 세웁니다.
  - 창호(창틀 · 문설주 · 창대), 층 밴드, 파라펫, 옥상 설비, 녹색 방수 옥상, 물탱크, 상점 간판
  - 창의 7 %쯤은 미서기 한 짝을 열어 두고, 드물게 에어컨을 붙입니다(`blender/windows.py`)
  - 벽에는 선홈통, 땅을 따라 층지는 기단 띠, 뒷문과 환기구를, 동네 집 옥상에는 TV 안테나를 답니다(`blender/backs.py`, 고증 3.20). 건물 id로 씨앗을 준 자기 난수만 써서 `generic.py` 의 난수 순서는 그대로입니다.
  - 건물마다 현관(`porch`)이 있고 자리는 `build_campus.py` `_entry`. 1996년 졸업 앨범 사진의 현관들을 따랐습니다.
  - 계단은 걸어 오를 수 있는 보이지 않는 `walk_stairs` 메시를 따로 냅니다.
  - 길 위를 건너는 육교의 걷는 면은 `walk_over` 메시(`kit.py` `OVER_FACES`)로 따로 냅니다. 게임은 이것을 걷는 이의 면(`player.walk`)에만 넣습니다. 위에서 땅을 찾는 `groundAt`(차로 · 가로등 · 행인)과 구운 땅 높이에 넣으면 상판 밑의 차와 소품이 상판 위로 올라섭니다.
- 건물 · 랜드마크의 정점에는 `blender/bake.py` 가 AO, 처마 아래 비 자국, 햇빛 여부를 구워 `COLOR_0` 으로 내보냅니다. 웹은 이를 `bake` 속성으로 읽습니다.
  - AO 에는 25 m 안의 나무도 들어갑니다. 수관을 공으로 어림한 식(`_crown_shade`)이라 광선을 쏘지 않고, 벽 1,500곳에서 광선으로 구한 값과 비교하면 치우침 0.001, 표준편차 0.10 입니다.
  - 9 m 보다 짧은 유리는 안쪽 네 점에서 읽은 값 하나를 씁니다. 네 귀는 창 안쪽 구석이라 그 값으로 칠하면 창이 검게 나옵니다.

### 정문 밖

- 성산로, 경의선 철둑과 연세로 굴다리, 창천동(고증 4.8). 자리는 `tools/gate_town.py`(`build_campus.py` 가 부름), 모양은 `blender/town.py`, 차는 `web/src/town.js`.
- 창천교회(고증 4.8.5): 자리와 크기는 `gate_town.CHURCH` 의 상자(1997년 7월 스캔), 모양은 `blender/church.py`(`town.landmarks` 가 부름. 높이 · 치수는 그 파일 머리의 상수), 창 · 장미창 · 문 · 현관 난간 무늬는 아틀라스 `church97.jpg`(`make_textures.py church97`, 칸은 `CHURCH97_CELLS` = `church.CELLS`). 동네 상자가 뽑던 난수는 `town.house` 가 그대로 뽑습니다. 현관 기둥은 `yro97.church_porch_piers` 로 걷는 곳에서 뺍니다. 교회 동쪽의 집(`yro97.CHURCH_EAST97`)은 동네 집을 빼고 목록 끝에 새로 두며, 교회 북쪽 길 · 동쪽 마당의 땅은 동네 땅을 놓은 바로 뒤 `gate_town.church_ground` 가 스캔 높이로 내립니다.
- 철도 선형과 창천동의 길 · 건물 외곽선은 `tools/fetch_gate_osm.py` 가 받은 `data/raw/osm_gate_south.json`(OSM API 의 상자 하나).
- 동네 집 1,600여 동은 상자와 모임지붕뿐이고 아틀라스 한 장(`town_atlas.jpg`: 띠 하나가 벽 한 층, 가로로 반복)으로 그립니다. 320 m 칸마다 한 메시.
- 철둑 비탈은 땅의 재질(`terrain_drape`)로 그리고, 둑 메시(`town_bank_*`)는 걷는 면 목록에 넣어 둑의 나무가 그 위에 섭니다.
- 동네 GLB는 둘입니다. 둑 · 섬만 담은 `campus_town_ground.glb`(약 50 KB)는 캠퍼스와 함께 받습니다. 나머지 `campus_town.glb`(약 1.7 MB)와 그 간판 텍스처는 로딩 화면이 끝난 뒤 시작 화면에서 받아, 텍스처가 다 오고 셰이더를 컴파일한 뒤 붙입니다(`lateparts.js`, 늦은 칸과 같은 `warmup.js` `compileLate`, `__y97.townLoaded`). 화면을 찍거나 굽는 도구(`tools/snapshots.mjs`, `tools/bake_sun_shadows.mjs`)는 그것을 기다립니다.
- 정문 밖의 차는 `car_*_far`를 한 메시로 합치고 재질 색을 정점에 적습니다. 제동등은 뒤쪽 빨간 렌즈의 색만 바꿉니다. 기본 화각에서 35 m 안에서는 번호판과 택시 지붕의 「개인」 표시를 따로 그립니다. 95 m 밖의 승용차는 삼각형 수가 적은 `car_*_far2`로 바꿉니다. 망원으로 볼 때는 화면에 보이는 크기에 따라 두 거리를 늘립니다. 바퀴는 돌지 않습니다.
- 성산로의 차도와 남쪽 보도(x −480 ~ 340 m)도 걷는 곳입니다(`campus.json` `walk_open`). 막은 두 끝과 남쪽 보도 뒤에 있고, 북쪽 연석(캠퍼스 쪽)에는 없습니다(아래 「신촌 로터리」의 걷기).
- 땅 지도 밖의 근경 지형은 낮은 곳을 먼 도시와 같은 회색으로 칠합니다(`terrain.js`).

### 신촌 로터리

- 굴다리 남쪽 연세로에서 신촌 로터리까지(고증 4.10). 자리는 `tools/sinchon_rotary.py`(`build_campus.py` 가 `gate_town.layout` 뒤에 부름), 모양은 `blender/town.py`(`signs2` · `entrances`), 차 · 신호는 `web/src/town.js`.
- 길 선형 · 건물 외곽선 · 지하철 출입구는 `tools/fetch_rotary_osm.py` 가 받은 `data/raw/osm_rotary.json`(건물 관계는 바깥 고리마다 한 외곽선, id 10¹² + 관계 id × 10 + k).
- 땅: 5 m 격자(±800 m) 남쪽에 같은 방법의 조각 `terrain_south.bin`(x −600 ~ 400, y −1200 ~ −800 m, `campus.json` `terrain.south`). 웹 `Heightfield.setPatch` · `makeSouthTerrain`, Blender `common.ground` 가 읽고, 격자를 읽는 셰이더 가운데 벽의 흙 튐은 격자만, 해 그림자 높이(`bakedshadow.js` `sunTerrainH`)는 조각도 씁니다.
- 땅 칠: 캠퍼스 땅 지도 밖은 따로 그린 `ground_splat_town.png`(`campus.json` `tsplat`, 0.5 m: R 아스팔트, G 보도, B 지하철 계단 구멍). 칠하지 않은 곳(가운데 섬)은 잔디.
- 무작위: `random.Random(4802)` 하나. 4.8의 집 가운데 새 길에 걸리는 것은 `b[6] = −층수` 로 남겨 Blender 가 모양을 그대로 뽑고 그리지는 않음. 새 나무는 `trees` 끝에.
- 연세로 가게 줄(`yro_rows`): 굴다리에서 로터리까지 집 하나하나의 표 `tools/yro97.py` `ROWS`(1997년 7월 스캔의 지붕, 1996년 사진의 벽, 두 문집 지도의 가게 이름: 고증 4.10.8)와 로터리 쪽 끝의 `YRO_FIXED`(1996년 사진). `gate_town` 의 줄과 전 줄은 같은 흐름으로 뽑아 `b[6] < 0` 으로 두고, 새 줄은 `blocks` 끝에 더해 다른 집 · OSM 상자 · 채운 집과 Blender 의 집 모양 흐름이 그대로. 가게 간판은 `town.shops` → `blender/town.py` `shops`, 아틀라스 `sign_yro97.png`(`make_textures.py sign_yro97`, 512 × 128 px 칸을 4 × 16). 옛 독수리다방(`yro97.DOK97`)은 `town.sites` → `_dok97`(랜드마크 목록에 넣지 않아 땅의 수평 구역이 생기지 않음), 그 앞 길가 집은 줄의 흐름을 뽑지 않고 `blocks` 맨 끝에, 마당과 창천교회 앞마당(`yro97.CHURCH_YARD`)은 `walk_open` 에 더함.
- 가게 줄의 벽(`yro97.WALLS97`: 붉은 · 갈색 벽돌, 크림, 회색, 흰 타일, 분홍, 연보라)은 동네 아틀라스와 따로 된 `town_yro.jpg`(재질 `town_yro`, `make_textures.py town_yro`: 1024 × 2048 px, 띠 16 = 벽 일곱의 가운데 층 · 꼭대기 층, 1층 가게, 민 색). 빗물 줄 · 슬래브 밑과 발치의 때를 그려 넣음. 블록의 벽 칸이 8 이상(8 + `WALLS97` 번호, `sinchon_rotary.YRO_WALL`)이면 `blender/town.py` `house` 가 그 아틀라스로 그려, `town_atlas.jpg` 와 창천동 집 · `houses()` 의 흐름은 그대로.
- 가게 줄 집마다의 앞면(2026-12-02, 고증 4.10.8.1): 줄의 집은 `house` 의 아틀라스 상자 대신 `blender/yrofront.py` 가 그림(메시 `town_yro_fronts`). 집마다의 표는 `tools/yro97.py` `FRONTS`(로드뷰 · 사진에서 읽은 창 · 계단실 · 처마 · 꼭대기 층과 지붕 높이)를 Blender 가 바로 읽고, `campus.json` 의 블록(자리 · 깊이 · 층수)은 그대로라 `houses()` 의 흐름은 그 집을 허공에 그려 지킴. 벽은 라이브러리 재질 `yro_*`(전 아틀라스 띠의 평균색), 창은 캠퍼스 건물의 방 유리. `-- town` 이 이 메시만 굽고(`bake.bake`, 창 안쪽 그늘 · 빗물 줄) `web/src/town.js` 가 그 재질만 구운 것으로 묶음. 간판 판의 높이는 `yro97.front_levels`(집의 층 높이)로 `sinchon_rotary.yro_rows` 가 정함. 앞면만 고쳤으면 `-- town`(굽기까지 13초)과 해 그림자 굽기만, 가게 · 간판을 고쳤으면 `build_campus.py` 부터
  - 태림레코드 집(2026-12-13, 고증 4.10.8.7)은 `FRONTS` 의 `kind='taerim'` 으로 `blender/taerim97.py` 가 그림: 층 높이는 `lev`, 꼭대기 층 벽의 기울기는 `lean`(기운 벽 `Lean`), 창의 표 · 글자는 `taerim97.png`(`make_textures.py taerim97`). 줄의 앞벽보다 뒤에 선 집은 `yro97.SETBACK`(상자를 그만큼 물리고, `sinchon_rotary.yro_forecourts` 가 집 앞을 보도로 칠하고 걷는 곳에 넣음). 앞면 북쪽 끝의 계단 칸(`stair`)만큼 1층 간판 판이 가게 칸 위로 감
- 세로 간판(`town.vsigns`, `yro_wall_signs`)과 축제 현수막(`town.banner`)은 `blender/town.py` `yro_signs` · `yro_banner`, 아틀라스 `sign_yonseiro.png`(`make_textures.py sign_yonseiro`: 2048 px 너비를 `yro97.VS_COLS`(18)로 나눈 468 px 높이 칸 36개(18 × 2) 밑에 현수막 띠, `blender/town.py` `yro_signs` 의 `VS_COLS` 도 같은 값). 칸의 글과 어느 간판에 무엇을 다는지는 `tools/yro97.py` `VSIGNS` · `vsign_cells`(자리를 뽑는 `random.Random(4806)` 흐름은 그대로). 사진에서 자리를 읽은 집(`VS_OWN`, 서쪽 7층)은 뽑은 간판을 빼고 제 간판을 목록 끝에 더함.
- 연세로 지붕 · 벽의 것(`blender/town.py` `yro_roofs`, 메시 `town_yro_roofs`): 위성 안테나 · 에어컨 실외기 · 지붕 위 틀 간판(아틀라스 `sign_roof.png`, `make_textures.py sign_roof`: 칸 0 ~ 13 업종, 14 · 15는 제 집에 두는 신영증권 · INDIS, `ROOF_PINS`). 자리는 `campus.json` 에 없고 집마다 `random.Random(19970000 + 번호)` 로 Blender 가 뽑아 `houses()` 의 흐름과 다른 집은 그대로.
- 걷기: 성산로의 차도 · 남쪽 보도, 연세로 · 로터리의 보도 · 찻길을 한 다각형(`campus.json` `walk_open`)으로 묶고 그 둘레에 얇은 충돌 상자를 둡니다(`sinchon_rotary.py`. 성산로 북쪽 연석과 그 북쪽에는 두지 않음). 성산로 북쪽 연석의 선(`campus.json` `town.limit`)보다 남쪽으로는 하늘 시점 · 지도 · 출발 목록에서 `walk_open` 안에만 내려서고, 그 밖이면 가까운 `walk_open` 이나 정문에 섭니다(`walkarea.js` `beyondGate`).
- `town.lanes`의 `stops`는 [출발점부터의 거리, 신호 묶음, 단계]입니다. 연세로를 지나는 여섯 경로 모두 `crossing_stops`에서 건널목 세 곳의 정지선을 받습니다. 신호 주기는 `town.signals`, 신호등은 `town.heads`에 있습니다.
- `Street`는 앞 26 m의 차와 보행자를 살피고, 굽은 길에 들어가기 전부터 속도를 낮춥니다(`Path.setLimits`). 로터리에서는 서로 다른 신호에 출발하는 두 경로가 어디까지 겹치는지 미리 구해 둡니다(`junctionClearance`). 초록불이 켜져도 앞 신호에 진입한 차가 그 구간을 벗어날 때까지 기다립니다.
- 연세로 보도의 사람은 `town.walks` 위의 두 번째 `Crowd`(`streetlife.js` `townCrowd`, 씨앗 11, 폰 6명). 시점이 연세로에서 200 m 안일 때만 갱신합니다.
- 성산로와 로터리 일대를 두 묶음으로 나눠 움직입니다. 시점이 차로를 감싼 사각형에서 400 m 넘게 벗어나면 그 묶음을 한꺼번에 멈춥니다. 차 한 대씩 멈추면 시야 밖으로 나간 차가 돌아오지 않습니다. 차는 380 m 안에서만 그립니다.
- `node tools/look.mjs --port <포트> --run tools/check_street.mjs`로 연세로에서 6분간 차량 순환, 정지선, 앞뒤 간격, 제동등을 확인합니다. 모바일은 `--query '?touch'`, 30분은 `--seconds 1800`을 붙입니다.

### 걷기

- 충돌: 건물 외곽선(`parked.js`. 지붕 있는 건물 · 체육관은 모델과 같은 최소 직사각형, 광혜원은 벽만), `campus.json` `colliders`, 나무 · 관목 · 소품 · 차의 원. 메시의 벽 · 기둥 · 낮은 턱은 걷는 사람 둘레의 광선(`player.js` `pushFromWalls`).
  - 공중전화 부스는 원이 아니라 옆 두 면과 뒷면의 얇은 벽 셋(`parked.js` `BOOTH_WALLS`)이라 열린 앞으로 걸어 들어갑니다. 얇은 벽은 `addPolygon(pts, true)` 로 넣어 「건물 안」 판정(`insideBuilding`: 카메라를 당기는 데 씀)에서 뺍니다.
  - 광선은 걷는 사람 둘레 상자(0.5 m 여유)에 면이 있는 메시에만 쏩니다(`wallsAround`: BVH 상자 질의, 그 여유 안에서는 같은 목록을 다시 씀). 상자 밖 메시의 광선은 아무것도 맞히지 않으니 결과는 반지름 안의 메시를 모두 쏠 때와 같습니다. 의료원 동쪽 주차장에서 한 프레임 2.7 ms(CPU 4배 느리게)가 거의 0이 되었습니다.
  - 원 · 다각형 충돌(`Colliders.resolve`)은 8 m 칸 격자라 충돌체 수가 늘어도 한 번에 몇 µs 입니다.
- 한 걸음(`player.js` `walkStep`): 원 · 다각형 충돌(`col.resolve`) → 벽 메시(`pushFromWalls`) → 발 위 0.55 m 에서 아래로 걷는 면(`groundAt`, 없으면 지형) 순서. 걷는 세상의 끝이면 그 자리에 섭니다. 게임의 `update` 와 걷기 탐침(`.claude/skills/walk-probe/walk.mjs` 길마다, `scan.mjs` 구역의 0.5 m 격자에서 여덟 방향으로 떨어지는 곳 훑기)이 같은 함수를 써서, 탐침이 게임과 다른 것을 측정하지 않습니다.
- 내려놓기: 하늘 시점 이름표의 「여기서 걷기」, 지도, 출발할 곳은 모두 `Colliders.walkOut` 을 거침. 0.5 m 격자로 충돌 사이 틈을 따라 30 m 밖까지 걸어 나갈 수 있는지 보고, 못 나가면 가장 가까운 나갈 수 있는 자리로. 내려놓을 자리가 건물 · 랜드마크 지붕 밑이면 그것도 막힌 것으로 봄(`main.js` `underRoof`).
- 이름표의 「여기서 걷기」는 출발할 곳 목록(`places.js`)과 같은 자리, 곧 현관 앞에서 문을 바라봄. 정문은 걷기의 출발점.
- 정문에서 걸어 들어갈 수 없는 곳(충돌 상자 기준 8 m² 넘는 것 19곳): 언더우드관 · 연희관 앞 정원의 회양목 울타리 잔디 칸, 정문 안 표석 화단(180 m²), 대강당 북쪽 주차장의 나무 섬, 진달래동산 덤불 틈. 모두 원래 들어가지 않는 꽃밭이라 그대로 두고 내려놓지만 않음.
- 캡슐 충돌(three-mesh-bvh)로 바꾸는 것은 시험해 보고 넣지 않았습니다(2026-11-22, 「3D 엔진 검토 이력」).

### 재질

- 재질 정의는 `blender/materials.json` 한 곳입니다(= `web/public/data/materials.json`). Blender 는 미리보기용, 웹은 `MeshStandardMaterial` 로 다시 만듭니다.
- GLB 에는 형상 · UV · 재질 **이름**만 들어 있습니다. UV 는 미터 단위이고 `tile` 이 미터/반복입니다.
- PBR 텍스처는 Poly Haven(`tools/fetch_polyhaven.py`, `tools/prepare_web_textures.py`).

### 수목

- `blender/vegetation.py` 가 가지 골격 + 잎 카드로 나무를 만듭니다. 소나무(`make_pine`: 가지마다 납작한 솔잎 덩이)와 느티나무 · 참나무 · 은행나무 · 단풍나무(`make_clumped`: 가지 끝마다의 잎 덩이)는 함수가 따로 있고, 씨앗이 고정이라 다시 만들어도 같습니다(고증 3.18.2). 어린 느티나무 · 벚나무는 따로 만든 모델입니다.
- 수관 구형 노멀과 버텍스 AO, 계절별 잎 아틀라스(`tools/make_textures.py`).
- 카메라에서 55 m 밖의 나무는 삼각형을 줄인 모델로 그립니다(`treemid.js`, `KitCuller` 의 `far`, `?skip=treemid` 로 끔). 불러올 때 원래 모델에서 만들어 더 받는 것이 없습니다.
  - 가지는 5 cm 안에서 단순화하고 가는 잔가지는 버림. 잎 카드는 62 % 만 남기고 덮는 넓이가 같게 키움. 느티나무의 원래 모델은 가지 992 + 잎 1,764 삼각형
  - 그림자는 거리와 상관없이 원래 모델로 만들어(`shadowPass`) 걸어도 바뀌지 않음
  - 한 프레임에 그린 삼각형 / draw call(같은 페이지에서 끄고 켬, 2026-12-28, 헤드리스)

    | 자리 | 데스크톱 | 폰 경로 |
    |---|---|---|
    | 정문 | 215만 / 835 → 212만 / 905 | 192만 / 773 → 182만 / 789 |
    | 백양로 가운데 | 219만 / 736 → 205만 / 733 | 167만 / 593 → 154만 / 605 |
    | 언더우드관 앞 | 180만 / 470 → 157만 / 477 | 153만 / 445 → 130만 / 451 |
    | 연희관 앞 | 195만 / 450 → 159만 / 456 | 166만 / 419 → 130만 / 425 |
  - 실제 폰의 초당 프레임은 측정하지 않음
- 230 m 밖의 나무는 실행 중에 렌더링한 임포스터(교차 판 + 위에서 본 판)로 바꿉니다(`world.js` `Forest`).
- 나무 · 임포스터 · 덤불 · 소품 · 세워 둔 차 · 먼 산 숲은 종류마다 InstancedMesh 하나로 캠퍼스 전체에 퍼져 있어, `world.js` `KitCuller` 가 넓힌 시야 안의 인스턴스만 버퍼 앞에 모아 그립니다. 정적 그림자 캐시와 해 그림자 굽기는 전체를 그립니다.
- 나무마다 밝기(±10 ~ 15 %)와 색조가 조금씩 다릅니다(`impostors.js` `treeTone`). 서 있는 자리로 셰이더에서 계산해 원래 모델 · 줄인 모델 · 임포스터가 같은 색이고, 나무를 더해도 다른 나무의 색은 바뀌지 않습니다. 10월에 폭이 가장 넓습니다(`TONES`).
- 줄기와 잎은 카메라 가까이에서 디더링으로 비쳐 보이고, 고품질 화면에서는 TAA 가 점무늬를 고르게 섞습니다.
- 담쟁이(`blender/landmarks/kit.py` `ivy_patch`)는 두 겹입니다. 벽에 붙어 움직이지 않는 어두운 바탕을 창 가장자리에서 곧게 자르고, 그 앞과 창 둘레에 작은 카드를 답니다. 카드마다 위상(R) · 매달린 길이(G) · 앞 잎에 가려 어두운 정도(B)를 정점에 담아 흔들고 어둡게 합니다.
- 다듬은 관목 · 생울타리 · 꽃은 `blender/shrubs.py`: 다듬은 윤곽의 몸통(모서리 둥근 상자, 회전체)에 몸통 안에서 비스듬히 솟은 잔가지 카드.
  - 몸통은 이음매 없는 잎 무늬와 노멀 맵을 월드 좌표에서 세 방향으로 비춰 입힘(`web/src/hedges.js`, 폰은 색만): 한 줄로 겹친 생울타리 토막이 한 무늬로 이어짐
  - 카드는 뿌리 쪽 몸통의 노멀과 그늘을 받아 겉면과 같은 밝기, 뒷면을 볼 때도 노멀을 뒤집지 않음
  - 잎 · 꽃은 Poly Haven 「Periwinkle Plant」 스캔을 잘라 실제 크기로 다시 칠함(`tools/make_shrub_textures.py`)
  - 25 m 밖은 삼각형 수가 적은 모델 `<종류>_far.glb`(`shrubs.far_version`: 카드 셋에 하나, 몸통 40 %)
  - 폰 50 m · 데스크톱 80 m 밖은 그 모델에서 카드를 빼고 몸통을 meshopt 의 sloppy 단순화로 줄인 것(`hedges.js` `shrubFar2`, 불러올 때 만듦, 오차는 모델 크기의 8 % 안): 생울타리 토막 112 → 18 삼각형. 정문에서 폰이 그리는 관목 약 27만 → 12만 삼각형
- 먼 땅의 바위와 시가지 무늬는 텍스처 없이 셰이더에서 그립니다(`terrain.js` `farEdit` · `farTown`). 가까운 땅에서 지도 밖의 시가지로 칠하는 곳도 같은 함수를 씁니다. 지도 안에서는 1997년에 집이 있던 다각형(`campus.json` `houses97`)의 잔디에만 칠합니다. 다각형은 5 m 간격의 작은 지도(95 × 253)로 만들어 정점 셰이더가 읽습니다. 같은 땅 재질로 그리는 다른 메시(둑, 연석 곁 잔디)도 같은 값을 읽어야 해서 정점 속성으로 두지 않습니다. 한 화소가 9 m 를 넘으면 지붕을, 70 m 를 넘으면 골목까지 고른 색으로 바꿔 멀리서 어른거리지 않습니다. 삼각형은 북쪽 끝의 백운대 쪽 땅(`terrain_ridge.json`, 68 KB)만 늘었습니다.
- 먼 산 숲은 정이십면체 수관(80면)이고, 카메라에서 1.5 km 밖은 20면을 부드러운 음영 · 1.12배로 그립니다(`terrain.js` `makeFarForest`, `KitCuller` 의 먼 모델). 정문에서 폰이 그리는 숲 48만 → 16만 삼각형. 모두 20면으로 하면 뒷산이 각져 보였음(#13)

### 사람

- Quaternius 의 CC0 모듈러 캐릭터를 `blender/characters.py` 가 부품을 섞고 1997년 옷차림으로 칠해 17명을 만듭니다(sim-office 의 `tools/office-characters.py` 를 고쳐 씀). 키는 1997년 20 ~ 24세의 평균(맨발로 남 171.3 cm, 여 160.2 cm: 고증 4.13.7).
  - 17명의 GLB 는 Draco 로 압축합니다(`characters.py` 가 내보낸 뒤 `tools/draco_glb.mjs --normal 12`: gzip 한 명 207 → 80 KB, 17명 3.4 → 1.4 MB). GLB 를 직접 해석하는 도구(`nose_profile.py` · `lower_face.py` · `face_outline.py` · `metamoa_character.py`)는 `tools/glb_plain.py` 로 풀어서 읽습니다. 리그(`rig-*.glb`)는 그대로
- 애니메이션은 남녀 리그 파일 둘(`rig-umc.glb` · `rig-women.glb`, 각 약 250 KB)에 들어 있습니다. 서기 · 걷기 · 뛰기 · 앉기는 모션 캡처를 리그에 옮긴 것입니다(`blender/mocap.py`, 자료는 `tools/fetch_mocap.py` 가 `assets_src/mocap/` 에 받음).
  - 농구 시합에서만 쓰는 동작(드리블 · 수비 · 레이업 · 점프)은 리그 파일에 넣지 않고 `hoops-umc.glb` · `hoops-women.glb` 에 따로 두어 경기를 시작할 때만 받음(아래 「농구 시합」)
  - 여자의 ACCAD 테이크는 어깨를 2.6 cm 내려 두고 섬: `level` 로 쇄골의 평균 회전을 빼고 `posture` 로 목을 세움. Quaternius 의 서 있는 클립(팔짱 · 전화 · 남자의 이야기)은 한 발을 앞에 두고 16° 숙인 자세: `upright` · `stride` 로 세우고 발을 모음(고증 4.13). 서기 · 체중 이동 · 두리번은 팔꿈치를 더 굽혀(`ELBOW_STAND`: 남 11°, 여 3°) 15 ~ 16°로, 손이 허벅지 앞에 옴(고증 4.13.5)
  - 「둘러보라」는 연기의 테이크는 고개가 어깨 너머까지 돌아감(남 −123° ~ +105°): `CLIPS` 의 `look`(가슴에 대한 목 · 머리 회전을 줄임) · `calm`(그 회전을 눅임) · `turn`(골반이 도는 폭) · `sway` 로 ±30° 안팎까지 줄임(고증 4.13)
  - 클립: 짧은 걸음(`step`), 걷기(`walk-slow` · `walk` · `walk-fast` · `walk-brisk`), 뛰기(`sprint` · `run`), `idle` · `idle-shift`(체중 이동) · `idle-look`(두리번) · `idle-fold`(팔짱) · `talk` · `phone`, `sit` · `sit-talk`. 손 흔들기(`emote-yes`) · 손 뻗기(`interact-right`)는 팩의 것, 고개 젓기(`emote-no`)는 `idle` 첫 자세에서 만듦
  - 원본과 구간은 `mocap.py` `CLIPS`(`characters.py -- --list` 가 표로 찍음). 남자 걸음은 CMU, 여자 걸음은 ACCAD, 서 있는 클립은 100STYLE · ACCAD, 앉기 · 대화는 Quaternius Universal Animation Library
  - 옮기는 법: 뼈마다 원본의 월드 회전을 휴지 자세 차이만큼 보정해 복사. 엉덩이 높이와 발 자리는 다리 길이 비로 줄이고, `Foot` · `PT`(Root 의 자식)를 원본 발목 궤적에서 직접 키한 뒤 다리를 2뼈 IK로 풂. 디딤 구간에서는 발을 땅에 고정. 치수는 빌드할 때의 휴지 뼈대에서 읽어, 비례(`BUILD`)를 바꿔도 다시 맞음
  - 걷기 · 뛰기는 제자리 주기(좌우 한 걸음씩, 양 끝을 섞어 이음)이고 `run`만 반 주기 뒤의 발에서 시작. 클립마다의 지면 속도는 리그 extras `speeds`(JSON 문자열)
  - 서 있는 클립 15 fps, 걸음 24 fps, 뛰기 30 fps 로 재표본(걸음을 20 fps 로 하면 키 사이에서 정강이 끝과 `Foot` 뼈가 12 mm까지 벌어짐)
  - 클립을 고치거나 더한 뒤에는 사람 GLB에 리그의 액션을 입혀 디딤 구간의 발 미끄럼 · 발 높이 · 이음매 · 손목이 몸통에 드는 프레임을 측정하고, 앞 · 옆 연속 프레임을 렌더해 봄
- `motion.js`의 `locomotion`은 이동 속도에 맞게 걸음과 재생 속도를 고릅니다. 주인공은 벽에 막히면 실제로 간 거리만큼만 걷고, 군중은 옆으로 비켜 간 거리까지 걸음에 반영합니다. 멈추기 직전에는 짧은 걸음으로 바꾸고 멈추면 `a.stand`의 자세로 돌아갑니다.
  - `MotionMixer`는 동작이 바뀌는 도중 다시 바뀌어도 각 동작이 화면에 보이던 비율에서 이어 갑니다. `stride`는 겹쳐 재생하는 걸음마다 한 주기에서 같은 비율만큼 진행하게 해 디디는 발을 맞춥니다.
- 머리와 얼굴은 팩의 것을 그대로 쓰지 않고 `blender/people/head.py` 「1997 heads」가 다시 만듭니다.
  - 얼굴형: 두개골이 온전한 머리 하나(남 Worker, 여 Adventurer)를 한 단계 세분하고 면을 눅임. 코는 짧게(높이 · 콧대 · 콧방울은 사람마다), 긴 턱은 줄이고 볼 ~ 턱을 넓혀 둥글게. 눈 아래 얼굴은 앞뒤로만 7.5 mm(여 9.5 mm) 앞으로 냄(`head_profile`), 코의 옆선(들어간 미간 · 둥근 코끝 · 낮게 올라가는 밑면)은 20대 한국인 계측 값에 맞춤(고증 4.9.3, `tools/nose_profile.py` 로 측정). 얼굴 옆(코 옆 ~ 귀 앞)은 두 번 더 잘게 나눈 뒤 관자놀이를 들이고 광대를 냄(`head_cheek`: 고증 4.9.10, `tools/face_outline.py` 로 비스듬히 본 윤곽을 측정)
  - 눈 · 눈썹 · 입: 형상이 아니라 선 그림. `blender/faces.py` 가 17명의 얼굴을 아틀라스 한 장(`people/faces.png`, 1280², 5 × 5칸, RGBA 101 KB)에 그림
    - 얼굴 앞면의 면만 자기 칸의 UV, 나머지(몸 · 옷 · 머리카락 · 안경)는 빈 칸. GLB 에는 피부 부품에만 `TEXCOORD_0`(16비트)
    - 그림의 색은 정점 색에 곱하는 값(선은 피부를 어둡게), 알파는 흰자(0 = 흰색). 그래서 군중의 피부색을 바꿔도 선이 따라감
    - 윗눈꺼풀 한 줄, 흰자 위의 짙은 눈동자와 반사 점, 눈썹 한 줄, 작은 입 한 줄. 눈은 실제보다 조금 큼(가로 3.1 cm, 치수는 고증 4.9)
    - 그림만 고칠 때: `blender -b --factory-startup --python blender/characters.py -- faces` (GLB 는 그대로)
  - 가까운 얼굴(고증 4.9.1): 사람마다 1024² 두 장(`people/faces/<id>.png` 색, `<id>_n.png` 굴곡 · 광택). 같은 곡선으로 홍채 · 속눈썹 · 눈썹의 털 · 두 입술 · 그늘까지 그림(`faces.py` `draw_near`)
    - 게임은 얼굴이 화면에서 48 px 이상인 모델의 것만 받아(WebP), 그 사람의 재질로 그림(가까운 사람마다 재질 하나: 시선 · 표정이 저마다 다름). 프로그램은 모두가 쓰는 재질과 같고 스위치 값 하나로 나머지는 건너뜀(`characters.js` `faceLod` · `nearFace` · `nearMat`). 그림은 최근 6개(폰 2개 · 512²) 모델의 것만 둠
    - 다시 만들 때: 위 `-- faces`(17명 1분) 또는 `-- <id>`(그 사람만, 3초) 뒤에 `python tools/webp_textures.py`
  - 사람마다 눈꺼풀(홑꺼풀 · 속쌍꺼풀 · 쌍꺼풀) · 눈꼬리 · 눈썹(굵기 · 길이 · 꼭대기 · 꺾임 · 꼬리) · 코 · 입꼬리 · 턱 폭을 달리함(`PEOPLE` 의 `face`). 교수님 · 교직원은 주름 선
  - 머리카락: 정수리에서 내려오는 62열의 껍질(앞머리 6°, 관자놀이 ~ 귀 둘레 4°, 뒤 7 ~ 10°). 방위마다 끝 높이 · 두께를 준 표(`HAIR_STYLES`)가 5:5 · 6:4 · 2:8 가르마의 긴 앞머리 · 투블럭컷(긴 윗머리 껍질 아래에 짧게 친 속 껍질 `under`) · 앞을 세워 넘긴 짧은 머리 · 긴 생머리 · 귀 뒤로 넘긴 단발 · 쇼트커트 · 윗머리만 묶은 긴 머리를 만듦. 브릿지는 몇 열만 다른 재질로. 늘어진 부분은 안쪽 면이 있고, 가려진 두피는 지움. 비틀린 사각형은 바깥으로 접히는 대각선으로 나눔(안으로 접히면 피부가 비침)
    - 줄은 머리의 둥근 부분 2.4 cm, 늘어진 부분 4.5 cm마다(`HAIR_ROW`), 끝단 3 mm 위에 한 줄 더
    - 껍질의 점마다 머리카락 끝까지의 거리 · 윤기 · 끝이 들쭉날쭉한 깊이를 정점 속성 `_LEG` 에 실음(머리에는 바지가 없음, `TIP_FAR` · `WISP`). 게임이 결 · 윤기 · 끝선을 그리는 데 씀(고증 4.9.2)
  - 안경: 17명 모두 한 벌(가는 테 형상, 두께 2.4 mm). 쓰는지는 게임이 정함(아래). 같은 안경을 앞에서 본 선 그림을 작은 아틀라스(`people/faces_rims.png`, 512², 같은 4 × 4칸)에 따로 그림
  - 옷: 한 벌이 한 색인 팩의 옷에서 줄무늬 · 깃 · 긴소매 · 치마는 `PEOPLE` 의 `paint` 가 T 자세의 상자로 잘라 다른 재질로 칠함(고증 4.11). 상자에 닿는 면만 자름
  - 티셔츠의 깃: 품을 넓힐 때 목 둘레는 그대로 두고, 팩의 높은 테를 낮춤(`loosen` 의 `COLLAR`)
  - 신발: 흰 운동화의 옆 줄 · 뒤꿈치 · 끈(`trainers`), 캔버스화의 고무 앞코 · 끈(`canvas`)도 `paint` 로. 통굽 구두는 팩의 굽 높은 부츠에서 목을 자르고 앞코를 낮춤(`platform_shoes`)
  - 재질 이름은 Skin · Hair · Glasses(+ Band · Bridge), 칠한 곳은 Stripe · Stripe2 · Collar · Skirt, 신발은 Bar-feet · Lace-feet · Sole-feet. 모두 `Head` 뼈에 붙어 가방 맞춤 · 팔 IK 는 전과 같음. 턱 아래로 늘어진 긴 머리는 끝으로 갈수록 `Neck` · `Chest` 를 따름(`hair_follow`, 뒤쪽은 목덜미부터): 고개를 저어도 등에 걸친 끝은 그대로
  - 한 명 약 6,500 ~ 7,900 삼각형
- 몸과 자세(고증 4.13): 팩의 몸을 그대로 쓰되 휴지 자세를 고칩니다(`blender/people/body.py` `relax_fingers`). 리그와 17명이 같은 값을 써서 클립이 그대로 맞습니다.
  - 손: 손가락 마디 2 ~ 4를 굽힌 모양이 휴지 자세(`FINGER_CURL`). 1번 뼈는 손허리뼈라 그대로. 클립에 손가락 채널은 없음
  - 비례(`BUILD`): 어깨 관절을 바깥으로, 남자는 위로도(`up` 2 cm, `raise_joints`: 팔을 내린 자세로 놓고 관절을 위팔을 따라 올린 뒤 새 뼈로 휴지 자세에 되돌려, 서 있는 모습은 그대로 두고 도는 점만 올림. `shoulder_line` 은 올리기 전 관절의 자리를 씀), 위팔 · 아래팔을 따로 늘이고(`stretch_arms`: 팩의 길이에 남 1.38 · 1.15배, 여 1.20 · 1.15배. 휴지 자세에서 정점마다 팔 뼈의 가중치 × 팔을 따라간 자리만큼 밀어 길이를 따라 고르게, 뼈의 머리 · 꼬리도 같은 식으로), 남자의 고관절과 발(`Foot` · `PT`: Root 의 자식)을 안으로, 여자의 무릎 · 고관절을 아래로(`legs`, `shorten_legs`: 높이마다 내릴 값으로 메시와 뼈를 함께, 가슴 관절 위는 그대로라 몸통이 길어짐, 고증 4.13.6). 옮기는 뼈는 부모 꼬리에서 떼고(`use_connect`), 자세를 메시에 적용한 뒤 휴지 자세로 삼음
  - 어깨의 보조 뼈(`shoulder_caps`, 고증 4.13.2): 위팔과 같은 자리에 놓인 `Cap.L` · `Cap.R` 이 어깨의 살을 몸통 쪽 뼈 · 위팔과 나눠 쥡니다. 클립에는 없고, 게임이 뼈 행렬을 읽기 직전에 위팔 회전의 절반으로 돌립니다(`characters.js` `jointCaps`: `skeleton.update` 를 감쌈, 치마의 `skirtTube` 와 같은 방식). 뼈의 세계 행렬을 직접 읽는 코드는 먼저 `setCaps(root)` 를 부릅니다(가방을 맞추는 `stander`). 팔을 내린 자세의 모양은 그대로이고, 팔을 들 때 관절 위의 혹과 소매 · 몸통 사이의 턱이 없어집니다. 보조 뼈는 팔이 내린 자리(노드 extras `hang`)에서 벗어난 만큼 굵어지고(`CAP.gain`, 1.3배까지) 위로 올라가(`CAP.lift` 3.2 cm), 든 팔의 어깨 윗면이 팔과 이어지고 접합부가 가늘어 보이지 않습니다.
  - 팔꿈치와 무릎에도 보조 뼈를 씁니다(`bend_joints`). 관절이 굽을 때 `Elbow`와 `Knee`가 아래팔과 정강이 회전의 절반만큼 돌아 바깥쪽의 둥근 모양을 유지합니다. 안쪽은 두 뼈 사이에서 접힙니다. 게임은 뼈 하나의 행렬을 4픽셀에 담아 빈칸 없이 GPU로 보냅니다.
  - 메타모아의 영지 캐릭터(`tools/metamoa_character.py <id> <out.glb> [<보조 뼈.json>]`): 표준 glTF 에는 게임의 계산이 없으므로, `node tools/metamoa_bones.mjs <id> <보조 뼈.json>` 이 「캠퍼스 사람들」 페이지에서 `idle` 동안 치마와 어깨 · 팔꿈치 · 무릎의 보조 뼈 값을 받아 적고 도구가 채널로 넣습니다. 치마 엉덩이 줄의 뼈는 기운 행렬이라 평균 행렬을 「회전 · 크기」 노드와 「회전」 관절 둘로 나눠 넣고, 몸짓이 움직이지 않는 관절(손가락 등)은 부모에 접습니다(관절 한도 64). 재질은 게임처럼 앞면만 그리게 합니다(양면이면 치마 안감이 겉으로 비침). 올리기는 `PUT /api/space/{id}/character`(하루 다섯 번, 키는 `.envrc`).
  - 손은 손목에서 0.80배, 손가락은 첫 마디에서 다시 0.88배(자세 뼈의 크기로). 목 · 여자 허리는 뼈는 두고 메시만 넓힘(`shape_body`: 가중치가 아니라 높이와 목 축에서의 거리로, 머리 · 몸 · 깃이 함께 움직이게)
  - 팔: 팩의 손 흔들기 · 손 뻗기 클립에서 쉬는 쪽 위팔을 몸 쪽으로, 여자는 아래팔을 길이 축으로(`ARMS_IN`, `arms_in` 이 키마다 다시 씀)
  - 고칠 때 빨리 보기: `-- <id> rigs` 로 빌드(한 명 3초)하고, 사람 GLB에 리그의 액션을 입혀 Workbench 로 렌더
- 바지(고증 4.13): 팩의 바지를 넓히지 않고 다시 재단합니다(`cut_trousers`, `CUTS`). 빌드한 휴지 자세에서 바지 면을 1 cm마다 잘라 바깥 · 안 · 앞 · 뒤 윤곽을 측정하고, 팽팽히 당긴 선에 여유를 더한 네 선 사이로 단면을 맞춥니다. 재단은 남녀마다 일자 · 와이드 · 정장이고, 와이드를 입는 사람은 `PEOPLE` 의 `cut='wide'`.
  - 신발 위쪽에 바지 단면 네 줄을 더해 바짓단이 비스듬히 접히도록 합니다. 통이 넓을수록 깊게 접힙니다. 폰에서도 이 모양이 보입니다.
  - 바지의 정점마다 다리에서의 자리를 정점 속성 `_LEG`(4바이트: 앞뒤, 안팎, 높이, 바지인지)로 내보냄. 바지가 없는 부품에서는 뺌
- 그늘: `occlude` 가 정점마다 자기 몸에 가리는 정도를 구워 정점 속성 `_OCC`(바이트 0 ~ 255)로 내보냅니다. Blender 임포터가 정규화된 사용자 속성을 읽지 못해 정규화하지 않았습니다.
- 단색 부품을 정점 색 메시 하나로 합쳐 한 명당 draw call 1번(재질 하나에 얼굴 아틀라스 한 장). 화면 밖이면 그리지 않습니다.
  - 정점 속성 `part`(거칠기, 갈래: 옷 0 · 피부 1 · 머리카락 2 · 딱딱한 것 3, 그늘). 가방(`bags.js`)은 딱딱한 것, 그늘 0
  - 눈 깜박임: 얼굴 칸의 눈 자리를 피부로 덮고 속눈썹 선을 그림(셰이더). 사람마다의 박자는 속성 `glass` 에 함께(안경 0 ~ 2 + 4 × 박자 0 ~ 15 + 64 × 청바지 워싱 0 ~ 3), 시계는 바람의 `uWindT`
  - 표정(고증 4.9.9, `FACE_ACT`): 말풍선이 뜨면(`talk.js` `Bubbles.add` → `speaks`) 글자마다 입이 열리고 닫히고, 말하는 동안 입꼬리와 아랫눈꺼풀이 올라감. 가까운 얼굴에서만
    - 정점 셰이더가 얼굴 칸의 좌표로 입 둘레의 점을 옮기고(모델의 `face` 가 입의 자리를 알려 줌: `faces.py` `mouth_frame`), 벌어진 입 안 · 윗니 · 올라온 아랫눈꺼풀은 프래그먼트 셰이더가 그림. 모프 타깃 · 얼굴 뼈 없음
    - 가만히 있을 때의 옅은 미소는 그림과 형상에 들어 있음(`PEOPLE` 의 `cheer`)
    - 눈썹(`FACE_SIDE`, 데스크톱만): 정점이 아니라 그림을 읽는 자리를 옮겨 올림(유니폼 `uFaceSide`). 사람마다의 눈썹 · 눈꺼풀 자리 `BROW_AT` 은 `tools/brow_frame.py` 가 찍은 값이라, `PEOPLE` 의 눈 · 눈썹 값을 고치면 다시 옮김
    - 좌우의 차이(눈썹 · 입꼬리)는 모델과 무리의 번호로 정함(`sidesOf`). 대화를 듣는 사람의 반응은 `listens`(`life.js` `converse`, `player.js` `heed`)
  - 셰이더(`characters.js` `PERSON_MAT`): 그늘, 옷의 물빛 · 보풀 빛 · 주름, 피부 윤기, 머리카락. 잔주름은 휴지 자세의 자리(`vRest`)와 바짓단 · 무릎에서의 거리(`vLeg`)로 높이를 구해 범프 매핑. 폰에서는 잔주름과 머리카락의 결을 생략
  - 자세에 따라 생기는 옷 주름(고증 4.13.9, `POSE_FOLDS`): 정점 셰이더가 뼈 텍스처에서 이웃한 두 뼈의 축만 읽어 굽은 각을 구하고, 조각 셰이더가 그만큼 높인 주름을 범프로 그림. 새 속성 · varying 없이 윗옷의 빈 `leg` 와 머리카락의 `vHairT` 를 씀. 뼈의 번호를 셰이더에 상수로 두므로, 리그의 뼈 순서가 바뀐 모델은 `mark` 가 콘솔에 알리고 주름 없이 그림. 데스크톱만
  - 머리카락(고증 4.9.2, `HAIR` · `pStrands`): 머리 둘레의 자리로 만든 가닥 잡음 세 겹(한 바퀴를 돌면 이어지고, 한 픽셀보다 가늘면 고른 값), 가닥의 방향(정점에서 구해 뼈와 함께 돌림)에 가로놓인 빛의 띠 둘(해 · 하늘), 끝단에서 가닥마다 다른 자리에서 끝나는 끝선(`discard`). 모두 가까운 픽셀에서만 분기로 계산하고 멀면 건너뜀
  - 바지: 속성 `leg`(모델의 `_LEG`)로 솔기 · 밑단 · 허리띠 · 주머니 선과 청바지 워싱을 그림. 워싱의 세기는 바지 색이 `JEANS` 의 어느 것인지로(`washOf`, 군중은 `crowdLook` 의 색). 폰도 같음
- 옷의 글자(고증 4.11): `faces.png` 의 얼굴 칸 다음 한 칸(`faces.py` `PRINT`)을 세 띠로 나눠 아치 모양 「YONSEI」(흰 글자 · 파란 잉크)와 영화 「건축학개론」의 「GEUSS」 역삼각형을 그립니다(`draw_prints`, 획 글꼴 `GLYPHS`).
  - `PEOPLE` 의 `prints` 가 가슴 앞면을 틀대로 잘라 그 띠에 폄(`print_map`). 얼굴과 같은 길로 그려지므로 셰이더는 그대로: 잉크는 옷 색에 곱하고 흰 글자는 그림의 알파
  - 군중은 일부만 입음(`characters.js` `PRINTED`): 안 입는 사람은 그 점들의 텍스처 좌표를 빈 칸으로 돌린 버퍼를 씀(`plainUv`, 모델마다 하나)
- 사람의 id 는 번호입니다(`p01` ~ `p17`, `blender/people/table.py` `PEOPLE` 의 차례. 누가 누구인지는 고증 4.9의 표). 성별 · 교수 · 교직원은 `web/src/who.js` 가 압니다.
- 주인공 열셋은 이름 · 단과대 · 출발 건물이 있습니다(`p15` · `p16` · `p17` 은 주인공으로만 나오고 군중의 모델 목록 `STUDENTS` 에는 없음)(`characters.js` `HERO`). `height` 가 있으면(성구 1.79 m) 주인공일 때만 모델보다 크게 그립니다(`heroScale`: 리그는 모델 키로 구워져 있어 실행할 때 늘림). 제목 화면에서 고르면 「어디서 걸어 볼까요?」가 그 단과대 건물로 맞춰집니다(`main.js` `heroPlace`).
- 군중 행동(걷기, 멈춤, 무리, 인사, 벤치에 앉기, 공중전화 줄)은 `life.js`, 대사는 `talk.js`.
  - 서로 비켜 가기(`Crowd.steer`, 고증 4.13): 걷는 사람이 앞 2.4 m · 옆 0.78 m 안의 사람(걷는 사람 · 서 있는 사람 · 주인공)을 보면 걸으면서 옆으로 비키고(`off`, 정면이면 제 오른쪽), 지나면 제 줄(`side`)로 돌아옴. 같은 쪽으로 가는 사람 뒤에서는 보폭을 줄임(`slow`). 시점 60 m 안에서만, 한 프레임 걸러
  - 주인공이 바로 앞을 막으면 멈춰서 말을 걸고 2.6초 뒤 돌아서 감. 주인공은 서 있을 때도 걸어오는 사람 · 차의 원에 밀림(`player.js`)
  - 서 있는 사람은 6 ~ 16초마다 서 있는 클립을 바꿉니다(`POSES`: 서기 · 체중 이동 · 두리번 · 팔짱, 줄 선 사람은 두리번이 많음). 서 있는 클립끼리는 0.9초에 걸쳐 넘어갑니다(클립마다 발 자리가 다름)
  - 자기 대사가 떠 있는 동안은 `talk`(앉은 사람은 `sit-talk`), 공중전화 칸의 사람은 `phone`. 손에 가방을 든 사람은 `talk` · 팔짱을 하지 않고, 통화하는 사람은 손가방을 들지 않음
  - 벤치에서는 대화 상대 쪽으로 고개를 돌리고, 앞에 선 주인공을 볼 때는 눈높이에 맞춰 고개를 듭니다. `HeadLook`으로 앉은 동작의 고갯짓에 시선 방향을 더합니다.
- 군중은 사람마다 키 · 몸집 · 옷 색 · 피부색 · 머리색 · 안경을 달리합니다(`characters.js` `crowdLook`). 얼굴의 선은 그림이 피부색에 곱해져 따라가고, 안경은 열에 셋(교수님은 일곱)이 씁니다. 색만 다른 지오메트리를 따로 두고 나머지 버퍼(인덱스도)는 함께 씁니다. 인덱스는 안경의 삼각형을 맨 뒤에 두어, 안경을 안 쓴 사람은 그 앞까지만 그립니다. 주인공 · 운전자 · 생일 장면의 두 학생은 모델 그대로입니다.
- 먼 안경: 테가 화면에서 `RIM_PX` 픽셀(폰 1.2, 데스크톱 0.35)보다 가늘어지면 형상은 그리지 않고(`rimLod`, 거리와 화면 높이로 사람마다), 얼굴에 `faces_rims.png` 의 선을 밉맵으로 그립니다(가까이서부터 서서히). 누가 어떤 테를 쓰는지는 속성 `glass`(0 없음 · 1 금속 · 2 뿔테). 폰은 안티에일리어싱이 없어 1픽셀보다 가는 테가 프레임마다 켜졌다 꺼졌습니다
- 먼 사람: 카메라에서 폰 20 m · 데스크톱 30 m 밖은 삼각형을 약 30 %로 줄인 모형으로 그립니다(`characters.js` `FAR_AT`, `withFar`).
  - 모델을 불러올 때 한 번 meshoptimizer 의 `simplify` 로 줄입니다(오차 한계는 모델 크기의 1 %, 17명 모두 목표 30 %에 닿음: 7,280 ~ 11,392 → 2,163 ~ 3,396 삼각형).
  - 줄인 것은 같은 정점 버퍼 위의 인덱스 하나뿐이라, 색 · 얼굴과 글자 아틀라스 · 바지의 좌표 · 피부 가중치가 그대로 따라갑니다. 안경의 삼각형은 빼고(그 거리에서는 그린 테만, `rimLod`) 가방의 삼각형은 그대로 덧붙입니다.
  - 사람의 메시를 `THREE.LOD` 아래에 두고, 같은 뼈대에 묶은 먼 모형을 둘째 단계로 둡니다(여유 8 %). 36 m 의 사람을 5배 당겨 봐도 얼굴의 작은 차이 말고는 같습니다.
  - 백양로 가운데(폰 경로)에서 삼각형 335만 → 287만, 데스크톱 400만 → 323만(달리는 차의 LOD 와 함께).
- 앉은 사람은 `sit` 클립의 엉덩이 높이를 측정해서 벤치 앉는 면(0.43 m)에 맞추고, 머리는 앉을 때의 자세에서 돌립니다(±34°까지, 목이 40 %를 나눠 돎).
- 앉는 클립의 팔은 테이크의 것을 쓰지 않고 손목을 허벅지 위에 두도록 다시 풉니다(`mocap.py` `hands_on_lap` · `LAP`). 여자는 무릎을 모으고(`knees`), `sit-talk` 는 한 손만 손짓합니다(`lap` 의 `sides`, `arm_down`). 치마는 `blender/people/skirts.py` `cut_skirt` 가 허벅지에 붙는 일자로 재단하고 바지의 좌표(`_LEG`)를 적어 청으로 그립니다. 걸을 때 치마는 두 다리를 두른 한 통으로 움직입니다: 치마만의 뼈 넷(`skirt_tube`)을 게임이 프레임마다 앞선 허벅지 · 뒤에 남은 허벅지의 각으로 돌립니다(`characters.js` `skirtTube`).

### 소리

- `audio.js` 가 잡음 버퍼와 오실레이터로 모든 소리를 합성합니다. 녹음 파일이 없어 내려받을 것도, 라이선스도 없습니다.
- 듣는 자리는 카메라입니다. 분수 · 차 · 새 · 다른 사람의 발소리는 `PannerNode` 로 제자리에서 들립니다. 청송대 개울(`campus.json` 의 `stream`)과 성산로는 그 선에서 가장 가까운 점에서 들립니다.
- 내 발소리는 걷기 · 뛰기 클립에서 발 뼈가 내려오는 순간에 내고, 땅 종류는 `ground_splat.png`(포장 · 흙 · 잔디)에서 읽습니다.
- 다른 모듈은 콜백으로 알립니다: `birds.onTakeOff`, `ball.onSound`, `birthday.onSplash`.
- 크기를 맞출 때는 헤드리스 Chromium(`--autoplay-policy=no-user-gesture-required`)에서 `sound.tap`(AnalyserNode)을 녹음해 대역별 크기를 잽니다.

### 자동차

- `blender/cars.py`. 단면을 몇 cm 마다 이어 붙이는 로프트 방식으로 차체 · 범퍼를 만들고, 램프는 차체 표면 위에 깔아 둥근 모서리를 따라 휩니다.
- 크기와 비율은 실제 차의 제원입니다(전장 · 전폭 · 전고 · 축거 · 타이어, `SPECS`). 2026-11까지는 꼿꼿이 앉은 운전자의 머리 때문에 7 % 크게 내보냈고, 지금은 운전자를 낮게 뒤로 기대어 앉힙니다(`web/src/life.js` `DRIVER`: 자리 · 높이 · 기댄 각).
- 유리는 로프트한 면을 창 테두리로 잘라(`split_poly`, `window`) 재질을 나눕니다: 옆 유리는 벨트 위 4 cm에서 지붕 둥근 모서리 아래 4 cm까지, 앞 · 뒤 유리의 기울기를 따라 기둥이 기울고, 지붕 쪽은 `cant` 만큼 차체를 남깁니다.
  - 지붕 선(`roof`)은 조절점 사이를 곧게 잇고 모서리만 둥글립니다(`interp_round`). 옆면은 벨트에서 지붕까지 한 각도로 기웁니다(`gh_dims`). 그래서 앞 · 뒤 유리는 아래가 넓은 사다리꼴이고 기둥이 곧습니다. 조절점 사이를 물결치게 잇거나(`interp`) 지붕 폭을 유리 아래에서만 벌리면 유리가 휘어 보입니다.
- 스쿠터는 `blender/bikes.py`(50 cc, 축거 1.16 m, 10인치 바퀴). 탄 사람은 `sit` 클립으로 앉히고 두 팔만 손잡이로 뻗습니다(`life.js` `Traffic.addBikes`, `reachFor`: 어깨 → 팔꿈치 → 손목 두 마디). 굽은 길에서는 속도와 방향이 도는 빠르기로 안쪽으로 기웁니다. 차의 고리를 주차 칸에 들르지 않고 돕니다. 제1공학관 앞에 세워 둔 것도 같은 모델이고 받침다리(`stand`)는 달리는 것에서만 숨깁니다.
- 세워 둔 차의 차종과 색은 `campus.json` `cars` 에 적혀 있습니다(`build_campus.py` 의 「The cars' last pass」). 전에는 웹이 목록 순서로 골라, 한 대를 빼면 뒤의 차가 모두 바뀌었습니다. 주차장에는 택시를 두지 않습니다.
- 도장은 클리어코트 재질, 바퀴는 달린 거리만큼 굴러가고 감속하면 브레이크등이 켜집니다.
- 세워 둔 차는 20 m 밖에서 `car_<종류>_far.glb` 로 그립니다(`build.py` 의 `cars` 단계): 10° 안으로 굽은 면을 재질 경계 안에서 합치고 바퀴만 접어, 삼각형이 5분의 1.
  - 60 m 밖은 `car_<종류>_far2.glb`(`cars.far2`, 한 대 약 440 삼각형): 먼 모형 전체를 8 cm 복셀로 다시 감싼 껍데기를 420 삼각형으로 접고, 면마다 바깥에서 들여다봐 처음 만나는 차의 면의 재질을 받습니다(번호판 · 등 · 실내는 뺌). 유리 3 cm 안에 실내 색 면을 한 겹 깝니다(반투명 유리 너머로 땅이 비치지 않게). 먼 모형 자체를 접으면 판이 찢어져 이렇게 함.
  - 하늘 시점은 캠퍼스의 차를 거의 다(정문 위에서 약 1,170대) 보므로, 셋째 단계 전에는 먼 모형만 450만 삼각형이었습니다(#226: 정문 위 하늘 시점, 폰 경로 905만 → 500만).
  - 세워 둔 차 · 소품의 키트(`world.js` `InstancedKit`)는 같은 재질의 메시를 한 부품으로 합칩니다. 바퀴 넷과 몸체의 고무 · 휠 · 크롬 · 검은 테가 한 번에 그려져 한 차종이 28 ~ 29번에서 13 ~ 14번(먼 모형도).
  - 폰에서 걸을 때는 250 m 밖의 세워 둔 차를 그리지 않습니다(`parked.js` `CAR_MAX_MOBILE`). 하늘 시점은 모두 그립니다.
- 달리는 차는 카메라에서 25 m 안에서만 모형 그대로(메시 28 ~ 29개, 운전자, 브레이크등, 도는 바퀴) 그립니다(`life.js` `CAR_NEAR` · `CAR_FAR`, `carLooks`). 2 m 의 여유를 두어 경계에서 깜박이지 않습니다.
  - 25 ~ 60 m 는 `car_<종류>_far`, 60 m 밖은 `_far2` 를 한 메시로 합쳐 그립니다(`carmesh.js` `oneMesh`: 재질 색을 정점 색으로, 도장만 차마다의 색). 정문 밖 성산로의 차(`town.js` `Street`)와 같은 메시 · 같은 재질이라 draw call 이 한 대에 1번입니다. 스쿠터는 제 모형을 한 메시로 합친 것 하나.
  - 합친 모형은 유리가 불투명한 짙은 회색이어서 운전자를 태우지 않습니다(스쿠터를 탄 사람은 그대로). 브레이크등은 꺼진 색입니다.
  - 전에는 900 m 밖의 차도 모형 그대로 그려, 폰 경로 정문 시점의 draw call 2,264개 가운데 약 570개 · 삼각형 45만이 달리는 차였습니다(2026-11-22, 헤드리스: 정문 2,264 → 1,713 call, 하늘 시점 2,330 → 1,776). 25 m 밖의 차는 같은 순간의 전 · 후 화면에서 유리 반사만 조금 덜합니다.
  - 2026-11-15 에 「250 m 밖의 달리는 차 부품을 숨기기」를 실제 폰에서 측정했을 때는 출발 자리가 30 → 22 fps 로 느려져 되돌렸습니다(#190, 폰의 온도가 함께 바뀐 측정). 이번 판은 숨기지 않고 가벼운 모형으로 바꾸는 것이지만, 실제 폰에서 번갈아 측정해 확인해야 합니다.
- 달리는 차의 길은 세 고리입니다(`tools/build_campus.py` `TR_E` · `TR_W` · `HK_N` · `HK_S` · `TRAFFIC` → `campus.json` `traffic.loops`, `web/src/main.js` 가 백양로 두 차로에 이음): 백양로 → 삼거리에서 오른쪽으로 용재관 옆 · 성암관 동쪽 · 대우관 별관 동쪽을 돌아 대우관 뒤 주차장, 또는 같은 길의 한경길 동쪽 갈림길에서 한경길을 한 바퀴, 또는 왼쪽으로 스팀슨관 서쪽 길 · 화단 섬 · 한경관 앞을 지나 핀슨관 옆 주차 칸 → 같은 길의 반대쪽으로 정문까지(고증 2.9).
  - 고리의 순서가 차를 나눕니다: `loops` 의 뒤에서부터 차로를 만들고, `west` 의 칸에는 한 대씩, 나머지 차는 다른 고리들의 칸에 번갈아 갑니다(`life.js` `Traffic` 의 `single`).
  - 빈 주차 칸마다 차로 하나를 만듭니다(`loops[].stalls`: 고리에서 꺾는 점 `i`, 칸으로 드는 길 `a`, 후진해 나오는 길 `b`, 고리로 돌아오는 점 `j`). 차는 칸에 섰다가(`lane.stops`) 후진해(`lane.rev`) 나옵니다.
  - 차로가 달라도 자기 길 앞에 선 차를 기다립니다(`web/src/life.js` `Traffic.update` 의 「The car in the way」). 길을 고치면 헤드리스로 2 ~ 3분 돌려 오래 멈춘 차가 없는지 봅니다.
  - `Path.setLimits`: 구간마다의 제한 빠르기에 굽은 곳(옆 가속도)과 미리 줄이는 거리를 더한 1 m 간격 표. `Path.setTracks`: 두 바퀴 자리의 땅 높이.
  - 차는 네 바퀴 자리의 땅에 맞춰 앞뒤 · 좌우로 기웁니다(`life.js` `Traffic`, 세워 둔 차의 `parkedMatrix` 와 같은 식). 5 m 지형 격자는 비탈을 가로지르는 길을 옆으로 기울게 담으므로, 바퀴 자리가 지나는 격자 칸의 꼭짓점을 길 가운데 높이로 맞춥니다(`TR_LEVEL`). 빌드가 좌우 기울기 4° 넘는 구간을 찍습니다.
  - 길을 고치면 빌드 끝의 `traffic: wheel tracks off the asphalt` 가 0인지 봅니다(바퀴 자리가 아스팔트 밖으로 나가는 점).
  - 동쪽 길의 가운데 선 · 폭 · 노면의 선 · 길가 나무는 `tools/roadview/roads/adopted.json`(`adopt.py` 가 2008 ~ 2010년 조사를 1997년 항공사진으로 거른 것)에서 읽습니다. 선은 `campus.json` `road_paint` → `blender/landmarks/grounds.py` `road_paint`(`lm_road_paint`, 주차 칸 선과 같은 방식)이라, 선을 고치면 `build_campus.py` 뒤에 `blender/build.py -- landmarks` 를 돌립니다. OSM의 선을 따라 깔린 옛 아스팔트는 심기가 끝난 뒤에 걷어 내므로(`TR_E_OSM`, `_rd_clear`) 다른 곳의 나무는 바뀌지 않습니다.
  - 정문 밖 한 자리에서 한 바퀴가 끝나고 시작하므로, 나간 차는 숨겼다가 몇 초 뒤 들여보냅니다(`c.away`). 걷는 사람이 차로를 건너면 기다립니다.

### 분수

- Ultra Water(`web/src/water/ultra-water/`)의 FFT 물결 시뮬레이션과 바닥 빛무늬를 분수 크기(64² 격자, 4.5 m ~ 19 cm 네 층)로 줄여 씁니다(`web/src/water/fountain.js`).
- 바닥 · 벽은 같은 셰이더에서 굴절된 시선으로 레이트레이스합니다.
- 분수가 화면에 보이고 70 m 안쪽일 때만 계산합니다.
- 청송대 개울과 못의 물도 같은 시뮬레이션을 씁니다(`web/src/water/brook.js`, 함께 쓰는 `surface.js` · `ripples.js`).
  - 물의 면은 랜드마크 GLB 의 메시(재질 `stream_water`)이고, 게임이 그 재질을 이 셰이더로 바꿉니다. 꼭짓점이 물길의 어디인지(따라 간 거리 · 가로 거리 · 흐르는 쪽)는 `campus.json` 의 선에서 계산합니다.
  - 잔물결은 물길의 좌표로 읽어 아래로 흘려보냅니다. 같은 무늬 둘을 2.6초씩 번갈아 흘리며 섞어 무늬가 늘어지지 않게 합니다. 물이 떨어지는 곳은 빠르고 희게, 못에서는 거의 멈춥니다.
  - 숲의 그늘은 가까이서는 그림자 지도, 멀리와 폰에서는 구운 해 그림자로 받습니다. 개울이 화면에 보이고 60 m 안쪽일 때만 계산합니다.
  - 드는 것(버퍼 크기로 계산): 물결 시뮬레이션 1.5 MB, 물그림자 그림 0.2 MB(폰) · 2.8 MB(데스크톱), 물그림자용 격자 0.9 MB(폰) · 2.3 MB(데스크톱)
  - 실제 기기에서 측정(2026-12-20, BrowserStack, 개울 곁 쪽지 자리 `?memo=f0743e3e6a19&gpulog` 에서 60초, `/device-test`)

    | 기기 | 빌드 | 마지막 로딩 표시 | GPU 요청량(텍스처) | 최대 | 초당 프레임(중앙값) |
    |---|---|---|---|---|---|
    | iPhone 13(iOS 17, 작은 텍스처 모드) | 전 80eaa303, 두 번 | 21.8 · 21.9초 | 176 · 163 MB(118 · 107) | 215 · 216 MB | 40 · 49 |
    | | 후 fa85b9e4, 두 번 | 22.2 · 22.5초 | 178 · 178 MB(119 · 119) | 220 · 220 MB | 40 · 37 |
    | Galaxy S23(Android 13, 보통 모드) | 전, 한 번 | 11.0초 | 750 MB(647) | 750 MB | 30 |
    | | 후 8ce5c2f2, 한 번 | 11.3초 | 758 MB(648) | 758 MB | 30 |

    - 개울물이 더한 것: 텍스처 1 MB, 최대 5 MB 안팎, 로딩 0.3 ~ 0.6초(같은 빌드를 두 번 열 때의 차 0.1 ~ 0.3초와 비슷한 크기). 초당 프레임은 한 번 안에서 26 ~ 60 으로 흔들려 차이를 가르지 못함
    - 첫 배포(8ce5c2f2)의 아이폰은 텍스처 133 MB · 최대 234 MB 였음. 개울 때문이 아니라 땅 지도를 다시 만든 뒤 KTX2 사본이 낡아 땅 지도가 그림으로 올라간 것(+15 MB). `python tools/lite_textures.py` 로 사본을 다시 만들어 119 MB 로 돌아옴

### 로딩 화면

- `loading.js` 가 진행률을 두 가지로 잽니다.
  - 받기: 모델 · 데이터는 `fetchCounted` 가 스트림을 읽으며 바이트를 세고(`world.js` `prefetch`, `main.js` `json` · `bin`), 텍스처는 `<img>` 로 받으므로 개수 × 평균 크기(`materials.js` `texCount`)로 셉니다. 데스크톱 기준 모델 · 데이터 약 40 MB, 텍스처 약 41 MB.
- 자산 URL 은 파일마다 내용 해시를 붙입니다(`util.js` `versioned()`, `vite.config.js` `assetHashes`). 배포해도 바뀐 파일만 URL 이 바뀝니다. 해시가 없는 파일은 빌드 번호를 붙입니다.
  - 서비스 워커(`public/sw.js`)가 `?v=` 가 붙은 파일을 디스크에 두고 망에 묻지 않고 답합니다. 새 버전을 받으면 그 파일의 옛 버전을 지웁니다. vite 개발 서버에서는 등록하지 않습니다.
  - 잎 · 낙엽 아틀라스(`leaf_*.png`, `litter_*.png`)는 곁의 `.webp`(색 q90, 알파 무손실)로 받습니다. PNG 는 원본으로 남습니다(Blender 가 읽음). `tools/webp_textures.py` 가 WebP 를 만들고 PNG 의 sha1 을 `tools/webp_sources.json` 에 적습니다. 빌드는 sha1 이 맞을 때만 WebP 로 바꾸므로, WebP 없이 고친 PNG 는 PNG 로 나갑니다. 땅 · 그림자 같은 데이터 지도는 값이 바뀌므로 넣지 않습니다.
  - 처리: `main.js` 의 `progress(label, weight)`. 가중치는 그 단계가 데스크톱에서 걸리는 시간(1 = 0.01초)이고 합이 `STEPS` 입니다.
- 받기의 몫은 망 속도로 정합니다. 처음 2초(또는 받기가 그 전에 끝나면 전체)의 속도로 받는 시간을 어림해 `받는 시간 / (받는 시간 + WORK_S)` 로 둡니다. 캐시된 방문은 거의 처리, 느린 망은 거의 받기입니다.
- 로딩 화면의 파일은 모델, 로딩의 단계가 기다리는 텍스처, 나머지 텍스처 순서로 받습니다(`materials.js` `orderDownloads` · `texturesFirst`, `world.js` `prefetch`). 앞선 텍스처는 나무의 잎 · 껍질(임포스터를 그것으로 그림)과 사람 얼굴입니다.
  - 전에는 모두 한꺼번에 요청해 나무 · 얼굴 텍스처가 맨 끝에 왔고, 「가로등」부터의 단계(약 0.7 s)와 셰이더 컴파일(약 1.3 s)이 마지막 바이트 뒤에야 시작했음(40 Mbps 에서 약 7.2 s 뒤)
  - 나머지 텍스처는 페이지에서 차례를 기다림: 오고 있는 모델과 앞선 텍스처가 없으면 풀림. 받기에만 달려 있고 `main.js` 의 단계를 기다리지 않아 서로 물리지 않음. CPU 에서도 읽는 지도(`share`)와 `createImageBitmap` 옵션이 없는 브라우저는 기다리지 않음
  - 나무의 재질은 GLB 를 받자마자 그 JSON 에서 읽어 요청하고(`glbMaterials`, 건물과 같은 방법), 얼굴은 `characters.js` `askFaces` 로 미리 요청
  - 셰이더는 텍스처를 다 받기 전에 컴파일: 프로그램은 재질에 어떤 맵이 있는지로 정해지고 그림과는 무관. 단계는 「필름을 끼우는 중」(컴파일) → 「햇살을 고르는 중」(남은 텍스처) → 첫 장면. 프로그램 수와 시작 전 · 뒤의 링크 수는 전과 같음(데스크톱 135개 · 122 + 24, 폰 경로 117개 · 104 + 20)
  - 측정은 `docs/tech/성능.md` 「성능: 받는 순서 · 신촌 로터리의 몫」
- 건물 · 랜드마크는 칸으로 받습니다(`chunks.js`). 칸은 노드(건물 하나)의 가운데가 든 160 m 칸이고, 칸마다 재질 하나에 한 메시로 합칩니다. 서문 밖의 작은 집들(id 993200 ~ 993399)만 50 m 칸으로 따로 나눕니다(`split_glb.mjs` `houseCell`, `docs/tech/성능.md` 「성능: 서문 밖의 집」).
  - 로딩 화면은 `base` 파일과 정문에서 250 m(`NEAR_R`) 안의 칸만 기다립니다. 그 칸에 있어도 300 m(`LATE_R`) 밖에만 있는 것의 텍스처는 기다리지 않습니다(`docs/tech/성능.md` 「성능: 시작 전에 받는 양」). `base` 에는 어디서 출발하든 있어야 할 것이 듭니다: 계단 · 객석의 걷는 면(나무 · 관목 · 소품 · 차를 그 위에 세움), 땅 재질의 둑 · 데크(`terrain_drape`: 풀잎과 연석이 그 위에 섬), 200 m 보다 넓은 것(노면 표시, 주차선, 의료원 서쪽).
  - 첫 장면의 셰이더를 준비하는 동안 출발지 주변에서 더 필요한 GLB를 최대 여섯 개 미리 요청합니다(`chunks.prefetchAt`). 로딩 화면은 이 파일을 기다리지 않습니다.
  - 로딩 화면이 끝나면 시점(시작 화면의 카메라 · 하늘 시점의 초점)에 가까운 파일 세 개를 먼저 요청하고 하나씩 풉니다. 텍스처가 다 오고 셰이더를 컴파일한 뒤에 그 칸을 넣고, 그때 걷는 사람의 벽 · 해 그림자 · 대기에 반영합니다.
  - 정문이 아닌 곳에서 출발하거나 지도에서 옮겨 갈 때는 그곳의 칸이 다 올 때까지 기다립니다(`chunks.ensure`).
  - 화면을 찍거나 굽는 도구는 모든 칸을 기다립니다(`__y97.campusLoaded`).
- 병렬 컴파일(`KHR_parallel_shader_compile`)이 되는 브라우저에서는 건물 · 랜드마크의 셰이더(프레임 프로그램의 대부분)를 군중 · 차를 만들기 전에 백그라운드로 컴파일해 둡니다(`main.js`, 칸을 늦게 넣을 때처럼 구운 해 그림자 패치를 먼저 붙임). 헤드리스에는 그 확장이 없어 시간은 측정하지 못했습니다. 확장을 흉내 낸 시험에서 「햇살을 고르는 중」 전에 만든 프로그램이 16 → 40개, 헛 컴파일은 그대로(2026-11-27)
  - 폰(Pixel 10 Pro XL, Chrome 158, ANGLE · PowerVR D-Series OpenGL ES 3.2)에도 이 확장이 없습니다(`getSupportedExtensions` 에 없음). 그래서 폰은 이 길을 타지 않고 아래의 조금씩 나눈 링크로 갑니다. 이 부분만 끈 빌드와 번갈아 측정한 두 쌍(빈 캐시, USB 로 이은 `vite preview`)에서 시작 버튼까지 5.27 · 6.00 s 대 5.48 · 5.49 s, 링크 123 ~ 126개로 같았습니다(2026-12-04). 이 확장이 있는 Windows · Mac 의 Chrome 에서는 아직 측정하지 않았습니다
- 병렬 컴파일이 없는 브라우저(Linux 의 Chrome 등)에서는 셰이더를 「필름을 끼우는 중」에 조금씩 나눠 링크합니다(`warmup.js` `compileInSlices`). 그런 브라우저는 링크를 GPU 프로세스의 주 스레드에서 하고, 그 스레드가 브라우저 창 · 다른 탭도 그려서, 첫 프레임의 링크 100개쯤이 한꺼번에 오면 브라우저 전체가 멈췄습니다.
  - 메시마다(재질 · 메시 종류당 하나) `compile` 한 뒤 새 프로그램의 `getUniforms`(첫 프레임이 하던 링크 확인)로 기다리고, 20 ms 마다 쉽니다(`paintTurn`: 다음 rAF 를 기다린 뒤 `MessageChannel` 로 이어, 쉴 때마다 화면을 한 번 그림. 뒤 탭에서는 rAF 가 오지 않으니 `breathe`: 타이머가 아닌 `scheduler.yield` · `MessageChannel`, 1초씩 묶이지 않음)
    - `breathe` 만으로는 쉴 때마다 화면을 그리지 않았음: Chrome 은 화면 그리기가 100 ms 넘게 밀린 뒤에야 그것을 앞세워, 40 ms 조각 서넛이 한 공백(100 ~ 150 ms)으로 이어졌음
    - 조각 40 ms + rAF 는 공백 65 ~ 75 ms, 20 ms 는 50 ~ 70 ms 에 단계 길이가 같음, 10 ms 는 단계가 0.1 s 길어지고 공백은 그대로(남은 공백은 한 덩어리 일: 아래)
  - three 의 `compile` 은 부를 때마다 장면 전체를 돌며 빛을 찾아(한 번 1.4 ms, 320번 0.46 s) 빛만 도는 대역 장면(`Object.create(scene)`)을 줌. 프로그램 키는 같아 첫 프레임에서 다시 컴파일하지 않음(재질마다 프로그램 수가 전과 같음)
  - 늦게 넣는 칸(`chunks.js`)도 같은 함수로, 8 ms 마다 쉼
  - 「가로등과 벤치」 · 「학생들이 등교」 · 「가방」 · 「그림자」 · 「햇살」 단계 뒤에도 쉼(`main.js` `stage`)
  - 2026-11-30 측정(헤드리스, `vite preview`, 번갈아 12쌍): 시작 전 가장 긴 rAF 공백 1.3 ~ 1.5 → 0.4 s, 가장 긴 작업 1.1 ~ 1.3 → 0.33 s, 시작 버튼까지 중앙값 4.47 → 4.97 s. 첫 프레임에 남은 링크 99 → 25개(그림자 · 후처리 등). 링크를 몇 개씩 묶어 기다리거나 다음 것을 먼저 내 두는 것은 빨라지지 않았음
  - 그림자 패스의 깊이 프로그램도 같은 자리에서(`casts`: 해 그림자를 드리우는 메시, 움직이는 것은 `DYNAMIC_LAYER`). three 의 `getDepthMaterial`(r170)을 따라 만든 대역 깊이 재질을 안개 없는 장면으로 컴파일함(그림자 패스는 three 의 빈 장면으로 그림: 안개가 있으면 `fogExp2` 가 달라 키가 어긋남). three 를 올리면 이 함수를 다시 봄
  - 후처리 패스(N8AO · TAA · 눈 적응 · 블룸 · 필름)의 셰이더 재질은 패스의 필드에서 찾아 빈 장면의 사각형으로 컴파일(`compilePasses`). `OutputPass` 는 그릴 때 define 을 정해서 대상에 한 번 그림. 병렬 컴파일이 되는 곳에서도 이 둘은 함
  - 잔디의 빛 보정(`grass.calibrate`: 링크 하나와 읽어 오기)도 이 단계에서. 빛은 그 뒤 바뀌지 않음
  - 구운 사본(`materials.js` `bakedCopy` · `derivedCopy`)의 키에서 사본이 스스로 가진 패치를 원본 쪽에서 뺌. 원본과 사본에 해 그림자 패치(`sun1`)가 둘 다 붙어, 원본이 받기 전 · 뒤에 `…|bake|sun1` 과 `…|sun1|bake|sun1` 로 같은 셰이더를 두 번 링크하던 재질 12개(벽돌 · 유리 · 지붕 등)
  - 2026-11-30 측정(같은 방법, 번갈아 10쌍): 첫 프레임의 링크 25 → 0개(로딩 화면 초상의 별도 컨텍스트 하나 빼고), 프로그램 147 → 135개, 「첫 장면」의 rAF 공백 중앙값 367 → 283 ms, 시작 버튼까지 3.98 → 3.88 s(잡음 안쪽). `water_spray` 의 두 프로그램은 투명한 양면 재질을 three 가 뒷면 · 앞면으로 나눠 그리는 것이라 그대로 둠
  - 첫 프레임이 GPU 에 처음 올리던 것(메시 버퍼 68 MB · 3,000번, 그 프레임이 그리는 텍스처)도 이 단계에서 올림(`drawInSlices`). 그리기만 뺀 `frame()`(`dryRun`)으로 첫 프레임의 시점 · 나무와 키트의 LOD · 가방을 미리 맞춘 뒤, 빛과 메시 16개씩을 든 대역 장면을 작은 대상에 그림(48개씩은 한 번에 45 ms 인 조각이 있었음). 텍스처는 그 앞에서 하나씩 올림(`initTexture`): 사람의 1280² 지도 같은 텍스처 셋이 한 조각에 47 ms 였음
  - 해 그림자의 정적 캐시도 이 단계에서 나눠 그림(`SunShadows.prime`). `dryRun` 의 `shadows.update` 가 놓은 절두체에, 그림자를 드리우는 메시 64개씩을 빛만 든 대역 장면의 `render` 안에서(그림자 패스는 그 렌더의 상태가 필요하고, 프로그램 키에 그 장면의 빛이 들어가 먼저 `compile` 로 빛을 맞춤). 첫 조각만 맵을 지우고 나머지는 덧그린 뒤 `cache` 로 복사하고 `dirty = false`. 첫 프레임은 움직이는 것만 그림. 그림자만 드리우는 메시의 버퍼도 이때 올라감
    - 같은 페이지 · 같은 절두체에서 맵을 지운 뒤 나눠 그린 캐시와 한 번에 그린 캐시가 텍셀마다 같음(4096², 그림자 633만 텍셀), 프로그램이 늘지 않음
    - 첫 프레임의 자리는 `dryRun` 의 시점(전에는 첫 프레임의 시점으로 한 번 더 `_place`: 시작 화면의 흐름으로 0.2 m 쯤 차이, 다음 걸음에서 맞춰짐)
    - 폰은 그림자 맵이 없어 하지 않음
  - 시작 화면 초상은 이 단계 동안 쉬는 틈에 그리지 않음(`portraits().hold`): 기다림이 다한(50 ms) 초상이 두 조각 사이에 끼어 공백이 110 ms 가 되었음. 첫 장면 뒤 다시 쉬는 틈에
  - 시작 화면 초상: 컨텍스트와 첫 장을 이 단계에서(`portraits(...).prime`, 사이에 쉼). 빠른 망에서는 로딩 중에 쉬는 틈이 없어 첫 장면 바로 뒤로 밀려 0.1 s 를 붙잡았음. 초상은 `toDataURL` 대신 `createImageBitmap` 으로 버튼의 캔버스(`bitmaprenderer`)에(PNG 는 그 컨텍스트가 GPU 의 모든 일을 끝내길 기다려, 첫 장면들 뒤에서 0.1 s). 컨텍스트 버리기(`forceContextLoss`)도 그 GPU 일을 기다려(80 ms) 5초 뒤 쉬는 틈으로
  - 큰 지도를 북쪽 지도로 다시 그리기(`ui.js` `_renderMap`, 평소 10 ~ 20 ms)도 4초 뒤 쉬는 틈으로(지도를 먼저 열면 그때). 북쪽 조각을 읽는 캔버스는 `willReadFrequently`(CPU 캔버스): GPU 캔버스의 `getImageData` 는 GPU 의 모든 일을 기다려, 첫 장면들의 그림자 패스 뒤에서 0.15 ~ 0.35 s 였음
  - 2026-12-01 측정(같은 방법, 번갈아 10쌍): 첫 장면부터 시작 버튼 뒤 3초까지 가장 긴 rAF 공백 중앙값 208 → 133 ms(범위 150 ~ 317 → 117 ~ 150), 첫 프레임 106 → 약 45 ms, 「첫 장면」 표시에서 시작 버튼까지 0.59 → 0.23 s, 시작 버튼까지 4.13 → 4.10 s. 「필름을 끼우는 중」의 쉼(`scheduler.yield`)이 매번 화면을 그리게 하지는 않아, 이 단계의 rAF 공백은 100 ~ 150 ms 로 남음
  - 2026-12-01 측정 둘째(같은 방법, 번갈아 10쌍, 순서를 바꾼 5쌍 포함): 「필름을 끼우는 중」의 가장 긴 rAF 공백 중앙값 153 → 60 ms(범위 146 ~ 208 → 53 ~ 69), 그 단계의 프레임 8 → 42개, 첫 프레임 42 → 34 ms, 첫 장면부터 시작 버튼 뒤 3초까지 가장 긴 공백 140 → 123 ms, 단계 길이 1.21 → 1.31 s, 시작 버튼까지 +68 ms(쌍마다의 차 중앙값)
    - 「필름」에 남은 한 덩어리 일: `dryRun` 의 `frame()`(가방 · 군중 첫 갱신, 약 55 ms), 초상의 컨텍스트와 첫 장(약 45 ms), 첫 링크 하나의 `getUniforms`(15 ~ 22 ms)
    - 폰(Pixel 10 Pro XL, 그림자 맵 없음, 번갈아 4쌍, 순서를 바꾼 쌍 포함): 「필름」의 가장 긴 공백 176 ~ 242 → 89 ~ 157 ms, 둘째로 긴 공백 150 ~ 175 → 63 ~ 89 ms, 그 단계의 프레임 10 ~ 15 → 48 ~ 55개, 가로등 단계부터 시작 버튼까지는 같음(4.21 · 4.39 → 4.11 · 4.34 s). 폰에서 가장 긴 공백은 한 덩어리 일(위)
    - 첫 장면 뒤에 남은 공백은 늦게 받는 칸(`chunks.js`: 먼 대역의 텍스처 평균, `mergeStatic`, 링크 하나가 GPU 일 뒤에서 25 ~ 72 ms)과 남은 초상
- 마지막 「첫 장면을 그리는 중」(약 0.1 초, 병렬 컴파일이 없는 곳에서는 전에 약 1.3 초)은 첫 그리기로 페이지가 멈춥니다. 막대는 `transform` 전환으로만 움직여(`loading.coast`) 그동안에도 흘러갑니다.
- WebGL 컨텍스트를 잃으면(`webglcontextlost`: 드라이버 감시 · 비디오 메모리 부족, 폰의 그림자 패스) 로딩 중에는 한 번 저절로 다시 불러오고(2분 안에 또 잃으면 하지 않음, `sessionStorage` `y97-lost`), 그 뒤에는 「다시 불러오기」 창을 띄웁니다(`warmup.js` `watchContext`). 전에는 막대가 그 자리에 멈춘 채였습니다.
- 로딩이 끝나지 않을 때는 시작 카드가 알리고 GA 이벤트로 셉니다(`loading.js` 「a load that does not end」, 판정은 `loaddiag.js`). 아이폰에서 로딩 화면에 머문다는 제보(2026-12-16)를 책상에서 들여다볼 수 없어 넣었습니다.
  - 멈춤(`load_stall`): 화면이 보이는 채로 단계 · 받은 바이트 · 텍스처가 40초 동안 그대로일 때. 다시 움직이면 안내를 거둠
  - 죽음(`load_died`, 게임 중이면 `play_died`): 지난 로딩이 끝나지 않았는데 페이지가 스스로 떠난 것도 아닐 때(브라우저가 페이지를 닫고 다시 엶: 폰의 메모리 부족). 단계마다 `sessionStorage` `y97-load` 에 적고, 다 들어온 뒤에는 5초마다 씀. 페이지를 떠날 때(`pagehide`) · 화면에서 가려질 때 지움
  - 실패(`load_fail`), GPU 손실(`gl_lost`), 끝남(`load_done`: 걸린 초). 기기별 `load_done` 수를 페이지 조회 수와 비교하면 들어오지 못하는 기기가 보임
  - 안내의 작은 줄: 멈춘 단계 · 퍼센트 · 텍스처 수 · 기기와 브라우저(`deviceOf`) · 빌드 · 첫 오류. 제보하는 사람이 화면을 찍어 보내면 됨
- 4 GB 아이폰은 로딩 중에 페이지가 닫혀, 셰이더를 차례로 컴파일하고 작은 텍스처 모드로 엽니다. 원인 · 실제 기기에서 측정한 값 · 진단 스위치: [docs/tech/성능.md](docs/tech/성능.md) 「4 GB 아이폰」
- 모델을 더하거나 단계가 바뀌면 `window.__y97.loading.state.marks`(단계마다의 시각)로 가중치와 `STEPS`, `WORK_S` 를 다시 맞춥니다.
- 대기 카드(`#waitbox`)는 삐삐 퀴즈입니다. 뜻을 보이면 삐삐 화면(`<input inputmode="numeric">`)에 번호를 누르고, 자릿수가 차면 맞는지 봅니다(폰 숫자 자판에는 Enter 가 없음). 맞혀야 다음 문제로 가고, 두 번 틀릴 때마다 답의 숫자 하나를 화면에 흐리게 보입니다. 문제는 `loading.js` 의 `CODES` 입니다.
  - 데스크톱에서는 첫 화면 어디서든 숫자를 치면 삐삐 화면으로 들어갑니다.
  - 걷기를 시작할 수 있게 되면 카드는 접힙니다. 숫자를 한 번이라도 눌렀으면(`.played`) 남습니다.

### 농구

- 림 · 그물 · 백보드는 코트 모델(`blender/landmarks/grounds.py`)에, 공이 림 · 백보드에 부딪히며 날아가는 길은 농구 시합과 같은 `ballflight.js` `stepShot`, 땅 · 사람에 튀기 · 굴러가기와 슛 판정은 `hoops.js`, 동작은 `ballpose.js`, 1분 슛 게임은 `shootout.js`. 게임 엔진 · 물리 라이브러리로 바꾸지 않고 두 놀이에 겹친 계산만 한 곳에 모았습니다(「3D 엔진 검토 이력」). 당구(`billiards/physics.js`)는 회전 3축을 셈하는 당구만의 것이라 따로 둡니다.
- 늦게 불러옵니다. `main.js` 가 걷는 사람이나 하늘 시점이 농구장 150 m 안에 들어올 때 `hoops.js`(와 `ballpose.js`, `basket.css`)를, 1분 슛 게임을 고를 때 `shootout.js` 를 `import()` 합니다. `window.__y97.loadBall()` 은 그 약속(Promise)입니다.
- 동작(`ballpose.js` `BallForm`)
  - 공의 길은 사람의 어깨 자리에서 정합니다(어깨 관절 → 손목 남 0.49 m · 여 0.49 m, 뼈에서 읽음: `BallForm.A`). 손마다 공 위의 자리(옆에 댄 손바닥, 또는 공 밑의 슛하는 손)가 손목 자리와 손의 방향을 정하고, 팔은 두 뼈 IK(`armpose.js` `ArmPose.applyArm`), 손은 `Hands.grip` 으로 공에 얹습니다.
  - 그다음 공을 손이 실제로 간 자리로 옮깁니다(손이 덜 닿아도 공이 뜨지 않음).
  - 남자는 한 손 슛(오른손이 공 밑, 왼손은 옆), 여자는 두 손 세트슛(`oneHanded`). 점프는 사람 전체를 들어 올립니다(`hopAt`, `player.js` 가 다음 프레임에 땅으로 되돌림). 무릎은 `Stance`.
  - 서서 굽히는 자세(`armpose.js` `Stance`: 공 줍기, 패스, 생일 축하의 발목 잡기)는 굽힘을 골반(`Body`) 60 %, 척추 세 마디(`Hips` · `Abdomen` · `Torso`) 40 %로 나눕니다(`BACK`). 한 마디(`Hips`)에 다 주면 골반에 붙은 허리 살이 따라 돌지 않아 허리가 납작하게 접힙니다(여자 모델은 허리 높이까지 `Body` 가중치가 3분의 1). 가슴 마디의 자리와 방향은 한 마디로 굽힐 때와 같게 골반을 옮겨서, 팔과 손의 계산은 그대로입니다. 다리는 발에 맞춰 다시 풉니다.
  - `Stance` 는 자기가 돌린 뼈를 다음 호출 때 되돌립니다(`release`). 믹서는 값이 바뀐 트랙만 뼈에 쓰므로, 되돌리지 않으면 굽힘이 겹칩니다.
  - 1인칭에서는 몸을 그리지 않으니 공을 눈앞 자리로 옮깁니다(`fp`).
- 공 줍기(`hoops.js` `picking`)
  - E 를 누르면 걷는 사람이 손이 땅의 공에 닿는 거리(`K.ground`)까지 스스로 걸어가 몸을 돌리고(`player.goal`), 1분 슛 게임의 친구와 같은 `pick` 동작으로 줍습니다. 2.5 s 안에 못 가면 선 자리에서 줍습니다.
  - 1인칭에서는 시선이 공을 따라 내려갔다가 들어 올리며 앞으로 돌아옵니다(슛과 같은 `cam.aim`, 눈 높이는 `cam.hop`).
- 슛 판정(`hoops.js`)
  - 누른 때부터 게임 시계로 잽니다(막대와 같은 시계, 프레임 사이에 뗀 시간은 `performance.now()` 로 더함). 점프 꼭대기 0.62 s 에서 벗어난 만큼을 창 폭(`windowAt`, 거리에 따라 80 → 22 ms)으로 나눈 `q` 가 공이 떨어질 자리를 정합니다(`ballflight.js` `missOf`).
  - 길게 간 공은 뒤 림 · 백보드에 맞고 들어가기 쉬워서 일찍 뗀 쪽을 덜 짧게 둡니다.
  - 공은 프레임과 상관없이 1/300 s 씩 움직입니다(`HOOPS_STEP`). 림에 맞는 공은 움직이는 간격에 따라 들어가는 비율이 달라서(경계의 칸에서 10 %p 넘게), 기기마다 같게 했습니다.
  - 2026-12-15 에 `hoops.js` 에 따로 있던 비행(공 한가운데가 백보드 면까지 들어감)을 `stepShot` 으로 바꾸며, `q` · 거리마다 넣는 확률이 전과 같게 `missOf` 의 겨냥점을 옮겼습니다. 놓는 때가 고르게 퍼진 사람의 기대 확률은 전과 0.1 ~ 1.2 %p 안입니다(창에서 멀리 벗어난 슛이 우연히 들어가는 자리가 두 비행에서 달라서, 잘 맞히는 사람일수록 차이가 작음). `npm test` 가 칸마다 · 전체를 전에 측정한 값과 비교합니다.
- 1분 슛 게임(`shootout.js`)
  - 공 여섯 개. 친구(`p05`)는 발 앞 공 더미에서 줍고(`pick`), 걷는 사람의 슛이 손을 떠나면 체스트 패스합니다. 패스는 걷는 사람의 손 자리를 따라갑니다(`passTo`).
  - 내려와 멈춘 공은 작아져 사라지고, 친구가 패스하는 동안 더미에 다시 나타납니다.
  - 판마다의 기록은 `localStorage` 의 `y97-shoot-records`(`shootrecords.js`: 골 → 성공률 → 먼저 한 판 순, 100판까지). 결과 창이 순위 · 이름 칸 · 상위 다섯을, 첫 화면 · 잠시 멈춤 창의 「순위 보기」가 상위 스물을 보입니다(누를 때 `import()`). 예전 `y97-shoot-best` 는 이름 없는 「이전 기록」 한 판으로 읽습니다.
  - `?game=shoot` 은 첫 화면을 게임 카드로(`body.game-shoot`), `&view=first|third` 는 시점을 정합니다. 「주소 복사」는 `util.js` `copyButton`(Clipboard API, 안 되면 숨은 칸 선택).
- `people.html` 의 「슛」 · 「패스」가 같은 `BallForm` 을 씁니다. `window.__people.ballAt = t` 로 그 순간에 멈춰 자세를 봅니다.

### 농구 시합

대강당 앞 농구장(이동식 골대 둘이 20.18 m 를 두고 마주 선 선 없는 마당: 고증 4.5)에서 하는 경기입니다(`pickup.js`, `?game=pickup`).

- 코트
  - 길이는 두 골대 사이(`campus.json` `statues.court.L`), 폭은 12 m(대강당 돌계단 발치와 서쪽 포장 가장자리 사이의 평평한 아스팔트)
  - 선(옆줄 · 엔드라인 · 중앙선 · 제한구역 · 3점 라인 6.25 m)은 게임 동안만 그리는 분필 선(`lines()`)이고 끝나면 지웁니다. 폭이 좁아 3점 라인은 옆줄에서 끊깁니다.
  - 하프코트(3 : 3 · 4 : 4)는 북쪽 골대 하나, 풀코트(3 : 3 ~ 6 : 6)는 둘. 하프코트에서 공을 뺏으면 3점 라인 밖으로 나갔다가 공격합니다(`mustClear`).
- 선수 열둘(`pickuprules.js` `ROSTER`): 남자 모델 아홉 모두(걷는 화면의 주인공 여섯과 민수 `p05` · 교수님 `p07` · 교직원 `p08`)와 여자 셋(지은 · 은정 · 혜진). 주인공이 아닌 셋은 시합에서만 고르고, 얼굴 그림은 시합을 처음 받을 때 따로 그림(`minigames.js` `_benchFaces`). 포지션 다섯(PG ~ C)과 능력치 여섯(스피드 · 중거리슛 · 3점슛 · 패스 · 수비 · 리바운드), 덩크는 성구만
  - 팀은 고른 선수를 넣고 자리마다 포지션이 가까운 선수를 번갈아 뽑습니다(`draft`). 고르는 화면에서 두 선수를 차례로 누르면 서로 바꾸고(쉬는 선수와도, 내 선수는 빼고: `pickSwap`), 팀마다 포지션 순으로 다시 늘어놓습니다(자리 `SPOTS` · 맡을 상대가 그 순서). 윗옷 재질(`TOPS`)에 팀 색(청 · 백)을 입힙니다. 교수님의 양복은 윗옷 · 바지가 한 재질이라 바지가 아닌 정점만 칠합니다(`Suit/top`: `characters.js` `dressed`).
  - 능력치가 쓰이는 곳: 달리는 빠르기, 슛 확률(`shotChance`: 거리 · 타이밍 · 수비가 가린 정도), 패스의 빠르기와 가로채일 확률, 스틸 · 블록, 뛰어오르는 높이
- 진행
  - 전반 · 후반 2 · 3 · 5분, 동점이면 먼저 넣는 팀이 이기는 연장. 공격 제한 24초, 아웃, 파울 없음
  - 규칙 「11점 내기」 · 「21점 내기」(`GOALS`, 동네 농구): 그 점수를 먼저 내면 이기고 시계 · 공격 제한 시간이 없음. 하프코트에서는 넣은 팀이 공을 계속 갖고, 처음과 다시 시작할 때마다 탑에서 맡은 수비에게 공을 건넸다 받음(체크: `checkPass`, `dead.stage` hold → check → back, 공격권은 바뀌지 않음)
  - 풀코트는 득점 뒤 엔드라인 밖에서 패스로 시작하고(`deadBall`), 하프코트는 공격권을 넘겨 탑에서 시작합니다.
  - 슛(`shoot`)은 놓는 순간 겨냥점만 정하고(들어갈 슛은 림 안쪽, 빗나갈 슛은 짧게 · 길게 · 옆으로: `ballflight.js` `aimOf`), 공은 림 · 백보드에 부딪히며 날아가 그물을 아래로 지나면 들어갑니다(`stepShot`). 그래서 림을 돌고 나오는 슛, 림을 맞고 들어가는 슛이 생깁니다. 들어갈 슛은 미리 날려 보고 림 밑에 걸리거나 돌고 나오면 더 높은 포물선 · 다른 길(백보드 ↔ 바로)을 고릅니다(`launch`: 골대 바로 밑에서 낮게 놓는 레이업). 들어갈 슛을 고르는 확률은 실제로 날렸을 때의 비율(`ODDS`, `npm test` 가 측정)로 고쳐(`makeOdds`) 전체로는 `shotChance` 대로 들어갑니다. 옆(25° 넘게)에서 하는 레이업은 백보드를 맞혀 넣습니다(`bankShot`). 림 아래로 떨어지면 리바운드가 되고, 림이나 백보드에 맞았으면 공격 제한 시간을 다시 셉니다.
  - 점프슛은 누르고 있다가 그 선수가 놓기 좋은 때(`p.top`: 점프 꼭대기 0.62 s 에 `ROSTER[].rel` -0.1 ~ +0.03 s 를 더함, 가드 · 슈터는 올라가며 빨리, 센터는 꼭대기에서 버티다)에 떼면 확률이 오르고, 골대 3.3 m 안에서 달려들면 레이업, 성구는 3.2 m 안에서 앞이 비어 있으면(`coverOn` < 0.6 이고 골대까지의 길 양옆 0.75 m 안에 수비가 없음: `clearWay`, `PUSH.lane`) 덩크입니다. 길이 막혀 있으면 AI 는 레이업 대신 그 자리에서 쏘고, 조작하는 선수는 레이업을 뜰 수 있지만 수비와 부딪힙니다.
  - 몸싸움(`apart`, `PUSH`): 두 선수는 0.62 m 안으로 겹치지 않습니다(공중에서도: 슛에 뛰어오른 수비와 레이업하는 선수).
    - 공을 맡은 수비는 한 걸음 떨어져 물러서다가 골대 1.25 m 앞에서 버팁니다(`thinkDef`, `PUSH.hold`).
    - 드리블로 앞을 막은 수비를 밀면(가려는 쪽이 수비 쪽) 벌어지는 거리의 85 %를 드리블하는 쪽이 물러나 수비를 거의 못 밉니다. 민 시간(`p.push`, 떨어지면 1.5배로 줄어듦)이 `LEVELS[].push`(쉬움 1.3 · 보통 0.9 · 어려움 0.65 s, 수비 능력치 60 기준. 우리 팀 수비는 0.9 s)를 넘으면 그 수비가 공을 뺏습니다(`stolen`, `counts.strip`). 조작하는 선수에게는 그 30 %부터 「수비에 막혔어요. 계속 밀면 공을 뺏겨요」를 보입니다. 공 가진 AI 는 밀리기 시작하면 옆으로 빠집니다(`ai.back`).
    - 레이업 · 덩크로 뛰어오르다 바닥에 선 수비와 부딪히면(`p.bump`, `counts.bump`) 그 슛은 수비가 0.85만큼 가린 것으로 치고, 수비 능력치에 따라 0.15 ~ 0.45의 확률로 공을 놓칩니다. 레이업하는 선수는 겹친 거리의 절반을 물러나고(달려드는 길 `p.lay` 를 함께 옮김), 덩크하는 선수는 물러나지 않습니다.
  - 점프슛을 누르는 동안 조작하는 선수의 이름표 위에 게이지(`#pickupgauge`)를 띄웁니다. 바늘은 누른 시간(0 ~ `SHOT.LATE`), 초록은 `q` < 0.3, 노랑은 `q` ≤ 0.6이고(`pickuprules.js` `GAUGE`), 떼면 그 자리에 멈춰 결과의 색이 됩니다. `q` = |뗀 때 − `p.top`| / `p.win` 이고, `p.win`(0.12 ~ 0.2 s)은 그 슛(3점 · 중거리)의 능력치가 높을수록 넓고, 수비가 가릴수록(`coverOn`) 좁고, 폰에서는 1.12배(터치가 늦게 들어옴)입니다(`startShot`).
  - 점프슛의 확률은 `q` 에 따라 1.25배(딱 맞음) ~ 0.4배(빨강 끝)이고(`shotChance`), 뛰기 전에 바로 뗀 슛은 `q` 0.75(노랑 끝)로 칩니다. 그래서 중거리슛 70인 선수가 5 m 에서 초록에 맞추면 66 ~ 68 %, 바로 떼면 42 %. 상대 AI 의 `LEVELS[].err` 는 이 곡선에서 평균 확률이 전(1.12 − 0.62 `q`², 바로 뗀 슛 `q` 0.5)과 같게 맞춘 값(자동 경기로 ±0.02)
- 공격 기술(공을 가진 선수, <kbd>L</kbd> · 폰 「페이크」 버튼: `startMove`)
  - 서서: 슛 페이크(0.42 s 동안 슛의 앞부분만). 곁 2.4 m 안 수비는 수비 능력치가 낮을수록 속아 뛰어오름
  - 달리며: 크로스오버. 공이 앞으로 건너가며(`poseDribble`) 옆으로 한 걸음(`p.cross`), 앞에 선 수비는 스피드 · 패스 대 수비로 0.55 s 발이 묶임(`stun`)
  - 상대 AI 도 붙은 수비 앞에서 가끔 씀. 공 없는 동료는 공 가진 이를 맡은 수비 곁에 서서 스크린을 걸고(`screening`), 부딪힌 수비는 0.6 s 동안 느려짐(`hung`, `apart`). 스크린이 서면 공 가진 AI 는 돌파, 스크린한 이는 골 밑으로
- 패스(`releasePass`): 키를 뗄 때 나가고, 0.28 s 넘게 누르면 높이 띄우는 패스(로브: 받는 곳 가까이의 수비만 손이 닿음). 로브는 길에 수비가 있을 때만이고, 길이 비었으면 길게 눌러도(AI 가 골 밑으로 자르는 동료에게 줄 때도) 받는 손으로 곧게 가는 체스트 패스. 길에 수비가 서 있으면 바운드 패스(느리고 가로채기 어려움), 9 m 가 넘으면 로브. 달리는 동료에게는 그 앞으로(리드 패스, 받는 이는 그 자리로 뛰고, 1.2 m 넘게 빗나가면 루즈볼). 패스가 갈 동료 발밑에 흰 고리(`passRing`)
- 선수들의 외침(`call`, `#pickupcalls`): 스크린!, 여기!(골 밑으로 자를 때), 나이스! · 우와!(동료가 넣으면), 앗!(크로스오버에 걸리면), 체크. 「여기!」 · 「스크린!」은 1.2 s 에 하나만. 급히 멈추거나 꺾을 때 운동화가 아스팔트에 끌리는 소리(`sfx.scuff`)
- 조작하는 선수는 한 명(공을 가진 우리 선수, 수비 때는 고른 선수)이고 나머지 열한 명까지는 `think()` 가 움직입니다.
  - 공격: 자리(`SPOTS`)를 지키다 골 밑으로 자르고, 공을 가지면 슛 · 돌파 · 패스를 기대 점수로 고름
  - 수비: 맡은 선수와 골대 사이. 돌파당하면 한 명이 도와주고, 슛에 뛰고, 손을 뻗어 뺏음
  - 난이도 세 단계(`LEVELS`, 고르는 창의 「난이도」)는 판단 사이의 시간 · 슛 타이밍 · 슛에 뛰는 확률 · 손을 뻗는 빈도를 바꿉니다.
  - 마주 선 간격(`apart`, `FACE`): 공을 들고 서 있는(1.5 m/s 아래, 수비 쪽으로 밀지 않는) 선수와 마주 선 수비는 둘 다 머리가 발보다 0.35 m 앞으로 나와 머리가 겹치므로, 서로를 향한 만큼 0.17 m 씩 더 떨어뜨림(마주 보면 0.96 m: `FACE`). 공을 든 채 아직 드리블하지 않는 선수(`hold`)에게도 같음
    - 수비만 물러나고(`gap`) 슛을 가리는 정도(`coverOn`)는 그 0.3 만큼 가까운 것으로 계산. 0.31 m 씩으로 넓히면 자동 경기 열두 판(두 번)에서 우리 점수가 27 → 23점으로 낮아져 0.17 m 로 둠
    - 수비가 바로 앞 1.25 m 안에 있으면 드리블하는 선수는 공을 가림(`PROTECT`, `pressOn`): 몸을 오른쪽으로 1.1 rad 돌려 왼쪽 어깨를 수비 쪽에 두고(공은 몸 뒤), 무릎을 더 굽히고, 왼팔뚝을 가슴 앞에 올림. 실제로 움직이는 빠르기(`av`)가 0.8 m/s 아래일 때 다 돌고 2 m/s 에서는 돌지 않음. 수비에게 막힌 동안 다리 클립도 그 빠르기로 고름(전에는 가려는 빠르기로 골라 제자리에서 달리는 다리)
    - 공 가진 선수가 1.45 m 안에 있으면 수비는 낮춘 자세 그대로 상체만 0.3 rad 세워 물러앉음(`SIT`, 닿으면 0.42 rad, 다리는 클립 그대로). 둘 다 숙인 채 1 m 에 마주 서면 머리 사이가 0.39 m, 이렇게 하면 0.6 m. 보이는 자세만 바꾸고 판정은 그대로
    - 상체를 곧게 세우는 방법(드리블 선수의 등을 0.4 rad 세움, 0.9 m 안의 수비가 일어서 팔만 벌림)은 어색해 보여 뺌(사용자 2026-12-13)
    - 레이업 · 덩크로 뛰어오른 선수와 막으러 뛴 수비는 공중에서 0.95 m(`BODY_AIR`): 올린 무릎 · 기운 가슴 · 공 든 팔이 0.3 m 더 나옴. 수비가 바닥을 떠난 때의 간격에서 3 m/s 로 벌어짐(`am`)
  - 블록(`blocked`, `hoopspose.js` `BLOCK`): 슛에 뛰어오른 수비는 오른손을(공이 왼쪽으로 0.22 m 넘게 치우치면 왼손) 슛하는 선수의 손에 든 공으로 뻗고(`poseJump` 의 `block`: 공 14 cm 앞까지), 막히면 공이 그 손에 0.12 s 걸려 있다가(`ball.stick`: 떨어질 쪽으로 0.1 m 밀림, 그동안 손바닥이 공에 붙음) 손을 떠나 아래로 떨어집니다(옆으로 2.6 m/s · 아래로 0.6 m/s, 덩크는 2.5 m/s). 전에는 판정이 나는 순간 공이 있던 자리에서 위로 튀어 올랐고 수비의 두 손은 공과 떨어져 있었습니다.
  - AI 가 점프슛을 놓는 때는 그 선수의 「놓기 좋은 때」에서 `LEVELS[].err` 만큼 벗어나되, 넷에 셋은 이르게 · 늦을 때는 0.35배만 늦게(꼭대기를 지나 내려오며 놓는 슛이 드묾). `auto` 로 게임이 조작 선수까지 움직일 때도 같음(전에는 그 선수만 놓는 때가 정해지지 않아 착지한 뒤 1.0 s 에 놓음)
  - 수비 클립은 0.14 s 로 매끄럽게 한 속도(`p.sv`)와 지금 자세(`p.gd`)로 고름: 수비 자세(`b-guard`)는 0.4 m/s 아래에서 들어가 0.9 m/s 를 넘어야 나오고, 옆걸음은 0.5 m/s 에서 들어가 0.3 m/s 아래에서 나옴. 공 가진 선수에게 밀리는 수비는 속도가 한 프레임씩 튀어, 전에는 수비 자세와 걷기 클립을 오가며 상체가 들썩임
- 동작
  - 달리기 · 서기는 리그의 클립, 슛 · 패스 · 받기는 `ballpose.js`, 드리블 · 레이업 · 덩크 · 점프 · 뺏기는 클립 위에 팔 IK 로 얹습니다(`hoopspose.js` `poseDribble` 등: 세계 좌표로 계산해 캐릭터 페이지 `people.js` 에서도 같은 코드로 보임. 레이업 · 덩크는 사람 앞의 골대로 제자리에서 뛰어오름). 돌린 팔 뼈는 믹서가 돌기 전에 클립 값으로 되돌립니다(`ArmKeep`).
    - 드리블은 반 주기의 첫 1/3 동안 손으로 공을 누른 뒤 바닥까지 중력으로 떨어뜨리고, 돌아올 때는 반대 순서로 손에서 받습니다(`ballpose.js`의 `bounceDrop`). 이동 속도에 따라 공의 최고점과 무릎을 굽히는 깊이를 서서히 바꿉니다.
    - 드리블을 시작하거나 슛 · 패스를 준비할 때는 직전의 팔 자세에서 0.16초에 걸쳐 두 손을 옮기며 공과 손바닥 사이의 거리를 좁힙니다. 점프를 시작할 때는 0.1초, 착지 뒤에는 0.22초에 걸쳐 두 팔을 다음 자세로 옮깁니다(`ArmKeep`).
    - 레이업의 손(`poseLay`, `LAY.top`): 허리에서는 손바닥이 공 밑, 꼭대기에서는 공 뒤에서 골대를 향함(손가락은 위). 그 사이에는 팔뚝이 뒤집히듯 손바닥이 안쪽을 지남. 꼭대기까지 손바닥을 공 밑에 두면 선 팔뚝 위에서 손목이 뒤로 꺾여 보임
    - 레이업이 블록되면(`blocked(…, from)` → `p.hit`, `poseLay` 의 `hit`) 공이 수비의 손에 걸려 있는 동안 슛하던 손이 공의 겉면을 따라 뒤에서 옆으로 1.4 rad 돌아 나오고(`LAY.slip`, 손목 자리를 공의 자리에서 계산), 공이 떠나면 그쪽 옆 · 아래로 비킴. 손을 제자리에 두면 걸린 공이 손 쪽으로 밀리며 손이 공 안에 묻히고, 떠나는 공이 손을 통과함
      - 손이 있는 자리만 공을 1.4 rad 돌고 손 자체는 그 0.25 만 돌림(`LAY.twist`): 다 돌리면 선 팔뚝 위에서 손목이 비틀려 가늘어 보임
    - 블록하는 손(`poseJump`, `BLOCK.finger` · `tips`): 손바닥을 공에 대기에는 팔이 모자라면(어깨에서 공까지가 팔 길이 + 공 반지름보다 멂) 손가락을 공 쪽으로 뻗어 손끝이 공에 닿음. 공중 간격을 0.95 m 로 넓힌 뒤 손바닥을 세운 손은 공에서 한 뼘(0.14 m) 모자랐음
  - 농구 클립(드리블 달리기 둘 · 제자리 드리블 · 수비 자세 · 옆걸음 둘 · 슛 · 레이업 · 점프)은 `hoops-umc.glb` · `hoops-women.glb`(각 약 170 KB)에 따로 있고 경기를 시작할 때만 받습니다.
  - 레이업 · 덩크는 `b-layup`(한 발로 뛰며 무릎을 끌어올림)을 씁니다. 그 테이크는 몸이 140° 돌고 2.6 m 나아가서, 받을 때 `Body` 의 키에서 위 축 둘레의 회전과 바닥을 따라 간 거리를 첫 키 기준으로 뺍니다(`flatClip`). 발(`FootL` · `FootR`)과 무릎 방향점(`PTL` · `PTR`)도 `Body` 처럼 `Root` 의 자식이라, 같은 회전 · 이동을 그 키에도 적용합니다(빼지 않으면 발이 테이크의 자리에 남아 늘어남). 클립이 몸을 스스로 올린 만큼 holder 를 내리므로(`p.lift`) 팔의 IK 목표점은 그만큼 올립니다(`poseLay` · `poseJump`).
  - 덩크(`DUNK`, `poseDunk`): 림 0.48 m 앞에서 뛰어, 공이 림을 지날 때까지 오른손에 붙어 갑니다. 손은 달려드는 방향의 세로 면 안에서만 돌고(앞에서 위로 잰 각 `th`: 0 이면 손가락이 앞 · 손바닥이 아래, 90° 면 손가락이 위 · 손바닥이 앞, 그 너머는 손바닥이 위) 늘 아래팔을 따라가, 손목이 뒤집히지 않습니다.
    - 허리에서(`carry` 34°: 드리블하던 손이 공 위 · 뒤, 왼손이 공 아래를 받침) 얼굴 옆으로 올려 점프 꼭대기(뛴 뒤 0.34 s, `rel`)에 머리 위 뒤(`cock` 123°: 공이 손바닥에 얹힘)까지 올립니다. 왼손은 뛰어오르며 공에서 떨어져 옆 아래로 뻗습니다.
    - 거기서 0.18 s 동안 팔을 앞 · 아래로 휘둘러(`slam`: 앞으로 먼저, 다음에 아래로) 손이 공 위로 넘어가며(`flush` 14°) 림 안으로 넣습니다. 그동안 공의 상태는 `slam`(아무도 잡지 못함)이고 자리는 손목에서 계산합니다(`animate`). 공은 중심이 림 높이, 림 중심에서 0.082 m 앞(`short`: 림 안쪽)에 오면 손을 떠나 앞으로 0.7 m/s(`drift`)로 가며 그물로 떨어집니다(`flySlam`). 어깨가 림보다 0.3 m 낮고 림 앞쪽 테에서 0.27 m 앞에 있어, 공을 림 중심 · 림 아래까지 쥐고 가면 팔뚝이 림 앞쪽 테를 뚫고 지나갑니다. 그래서 거의 편 팔이 림 앞쪽 테 위에 걸치고(팔뚝 중심선이 테에서 7 cm 위) 손목은 테 안쪽 4 cm · 위 14 cm 에 옵니다. 팔꿈치는 휘두르는 동안 팔 뒤쪽으로 돌립니다(앞쪽이면 팔뚝이 테 쪽으로 낮아짐). 빗나가는 덩크는 휘두르기 후반에 공이 손을 떠나 림 뒤쪽에 얹혔다 튑니다(`p.lay.miss`: 팔은 림 앞쪽 위에 남음).
    - 공을 넣은 손은 멈추지 않고 0.12 s 에 림 앞쪽을 잡고(`grab`) 0.1 s 매달립니다(`hang`). 내리꽂기와 잡기가 한 동작이 되게, 공을 놓은 손가락이 먼저 공을 따라 림 안으로 꺾였다가(`snap`: 손 각 14° → −7°, 잡는 시간의 앞 40 %) 림 위로 감기고, 손바닥은 공 위의 자리에서 림 앞쪽 테로 처음에 가장 빠르게 옮겨 갑니다(전에는 0.1 s 동안 천천히 출발해 내리꽂은 손이 잠깐 서 있다가 림으로 감). 손목은 뒤로 물러나며 내려가 테를 돌아갑니다. 그동안 몸은 팔이 펴지도록 0.165 m 내려앉고(`sag`) 림 밑으로 0.16 m 흔들려 들어가며(`swing`, 가장 낮은 곳에서 0.07 m 더: `dip`) 두 다리가 무릎을 조금 굽힌 채 앞으로 흔들립니다(`layZ` · `dunkSwing` · `legTurn`). 손을 놓으면 0.32 s 에 내려옵니다(`fall`). 덩크의 시간은 모두 뛴 뒤의 초로 적고(`dunkTimes`), 공중 시간은 1.07 s. 왼팔은 공을 받친 뒤 어깨에서 옆 아래로 곧게 뻗어 균형을 잡습니다(방향은 가슴 뼈 기준으로 아래에서 옆으로 60°: `off`, 몸이 기울어도 몸통에 대한 각이 같음. 목표는 실제 어깨 자리에서 팔 길이의 0.985배라 팔꿈치가 잠기지 않음). 블록당한 덩크는 매달리지 않고 바로 내려옵니다(`p.lay.hang = 0`).
    - 림은 매달린 동안 앞이 4.5° 내려가고(`RIM.hold`, 손이 잡기 0.05 s 전부터 0.12 s 에), 손을 놓으면 6.5 Hz 로 흔들리다 약 1 s 에 멎습니다(`rimDip`: 0.17 s 마다 1/e). 림을 잡은 손의 목표도 그만큼 내려갑니다. 코트의 골대는 landmarks GLB 의 병합 메시 안에 있어, 시합을 시작한 뒤 처음 덩크할 때 림 · 그물의 꼭짓점을 자리로 찾아 두고(`pickup.js` `rimVerts`: 백보드에서 0.04 ~ 0.71 m 앞, 림 높이 0.45 m 아래까지) 백보드 쪽 경첩을 축으로 돌려 다시 씁니다(`rimSet`). 흔들림이 끝나거나 시합을 나가면 원래 자리로 되돌립니다(`rimRest`). 캐릭터 페이지의 골대는 림 · 그물을 묶은 그룹을 돌립니다.
    - 사람 모델의 팔이 짧아(성구: 어깨에서 손목까지 약 0.54 m) 손이 림 위로 넘어가도록 실제보다 높이(성구 1.23 m: 위로 편 팔의 손목이 림 위 0.15 m, `over`) 뛰고, 림 가까이에서 뜁니다.
  - 레이업 · 덩크의 다리(`legLift`): 클립의 다리는 두 발이 붙어 늘어지고 뛴 발이 뒤로 수평이 되어, 공중에서 오른 무릎을 허리 높이로 끌어올리고 뛴 다리는 몸 아래로 폄. 발 뼈(`FootL` · `FootR`)는 정강이가 아니라 `Root` 의 자식이라 돌리기 전 정강이에 대한 자리를 재 두고 다시 놓음. 다른 손은 레이업에서는 공 옆으로 올려 공을 가리고, 덩크에서는 옆 아래로 뻗음. 착지할 때는 두 팔을 몸 옆으로 내림. 고개는 클립이 끝까지 림을 올려다봐서, 덩크는 공을 놓은 뒤 · 레이업은 공이 림에 닿을 즈음 목과 머리를 차렷 자세의 각도로 되돌림(`headRest`)
  - 클립이 스스로 올린 높이(`p.lift`, 음수)만큼 팔의 목표점을 올림. 클립이 올리는 높이가 점프 높이보다 클 때(레이업 0.57 m 대 0.4 ~ 0.52 m) 덜 올려 공이 낮던 것을 고침
  - 기쁨(`poseJoy`, `JOY`): 골을 넣은 선수는 주먹을 두 번 당기고(3점 · 덩크는 두 팔을 번쩍), 2 m 안의 가장 가까운 동료와 하이파이브, 다른 동료는 반쯤 박수(`cheer`). 시합이 끝나면 이긴 팀은 두 팔을 들고 세 번 뛰거나 주먹을 쥐고, 진 팀은 무릎을 짚음(`joyEnd`). 결과 창은 2.9 s 뒤에 뜸. 공을 다시 잡으면 그침
  - 점프슛(`ballpose.js` `K`): 남자는 공을 오른쪽 허리로 내렸다가 몸의 오른쪽으로 올려 오른 눈 위(셋 포인트)에서 놓아, 공이 얼굴을 가리지 않습니다. 여자의 투핸드 슛은 가슴에서 턱 앞으로 올려 위 · 앞으로 밀어 놓습니다.
  - 점프슛 클립(`b-shot`)은 쓰지 않습니다. 회전을 빼면 몸이 뒤로 젖혀지고 공이 가슴 앞에 머물러, `ballpose.js` 의 슛(공이 머리 위 셋 포인트로)이 더 낫습니다(2026-12-12 세 가지를 나란히 찍어 비교). 리그 파일과 같은 뼈대에 클립만 있고, 클립마다 길이 · 도약 · 착지 시각 · 속도가 루트 노드 extras `hoops` 에 JSON 으로 들어 있습니다.
  - `blender/mocap.py` `HOOPS` 가 CMU 테이크에서 만들고, `blender -b --factory-startup --python blender/characters.py -- hoops` 로 이 두 파일만 다시 만듭니다(`rigs` 와 전체 빌드에는 들지 않음).
- 화면: 카메라는 대강당 쪽 옆줄 밖 6.5 m, 높이 5.2 m 에서 백양로 쪽을 봅니다(`VIEW`, `player.camOverride`). 걷는 사람은 코트에 숨겨 두고(`hideBody`), 코트에 들어온 군중은 끝날 때까지 감춥니다.
- 전적은 이 브라우저의 `localStorage` `y97-pickup-records` 에만 남습니다(전체 순위 없음: `games.js` `NO_RANK`).
- 헤드리스 확인: `__y97.pickup.start({ hero, mode, n, mins, level, goal })` 로 바로 시작하고, `auto = true` 면 우리 팀도 스스로 뜁니다. `manual = true` 뒤 `frame(1/30)` 을 돌리면 그리지 않고 한 판(4분)을 3초에 끝내고, `counts` 에 슛 종류별 성공 · 실패, 스틸 · 블록 · 아웃 · 리바운드 · 페이크(`fake`, 속은 수비 `fake+`) · 크로스오버(`cross`, 따돌림 `cross+`) · 스크린에 걸림(`screen`) · 수비를 밀다 뺏김(`strip`) · 뛰어오르다 수비와 부딪힘(`bump`) 횟수가 쌓입니다. 동작만 볼 때는 캐릭터 페이지의 주소 `people.html?move=덩크&slow=0.3#p04`(동작 이름 · 농구 동작의 빠르기 · 크게 볼 사람). `shotLog = []` 를 두면 슛마다 출발점 · 겨냥점 · 속도 · `chance` 가 쌓여 node 에서 `stepShot` 으로 다시 날려 볼 수 있습니다. `view = { p, dx, dy, dz, fov }` 는 한 선수를 가까이서 보고, `view = { pos: [x, y, z], look: [x, y, z], fov }` 는 코트 좌표의 아무 곳에 카메라를 둡니다(안내 영상 `tools/trailer/pickup_segments.js`).

### 족구

대강당 앞 족구장(`campus.json` `statues.jokgu`: 고증 4.5)에서 2 : 2 로 하는 11점 한 세트입니다(`jokgu.js`, `?game=jokgu`). 첫 화면 · 메뉴에서 열 때 `import()` 합니다.

- 규칙과 셈은 `jokgurules.js` 한 곳에 있고 화면을 모릅니다.
  - `advance`: 공을 1/240 s 걸음으로 보내며 일어난 일(`bounce` · `cross` · `tape` · `net` · `under` · `around` · `roll`)을 알림. `predict` 는 같은 셈으로 앞일을 미리 냄
  - `Rally`: 그 일과 차기(`touch`)로 한 랠리를 판정. 세 번 안에, 찰 때마다 그 앞에 한 번까지 튀겨도 됨, 한 사람이 잇달아 두 번 차지 않음, 선에 닿으면 안
  - `struck(from, shot, q)`: 겨냥과 어긋남(`q`, 0 ~ 1)에서 공의 처음 속도를 냄. 어긋날수록 `SPREAD` 만큼 흩어지고 낮게 깔려 네트에 걸림
  - `taker` · `meet` · `choose` · `openSpot`: 누가 맡을지, 어디서 만날지, 같은 편에게 띄울지 넘길지, 빈 곳. 난이도는 `LEVELS`(달리기 · 반응 · 어긋남 · 공의 빠르기 · 빈 곳을 고를 확률)
  - `partOf(z, h)` · `awkward` · `jumpOf`: 발 · 머리로 닿는 높이. 다리를 들어 닿는 높이(`FOOT.hi`)와 머리의 높이(`HEAD`)는 키 1.765 m(`TALL`)의 값이고 선수의 키(`p.h`)에 비례합니다. 전에는 누구나 같아서 1.60 m 인 여자 선수가 머리로 받으려 0.55 m 까지 뛰었습니다(지금 0.35 m 까지, 남자 0.39 m). 컴퓨터 넷이 둔 세트(난이도마다 스물넷)에서 우리 팀이 이긴 세트는 전 24 · 15 · 3, 후 20 · 13 · 5 로 오차 안이고, 머리로 받는 비율도 그대로입니다(여자 11 ~ 13 % → 12 ~ 14 %).
- 공의 길이 바뀔 때마다 `replan()` 이 갈 길(`samples`)과 맡을 사람(`plan`)을 새로 정합니다. 넘어가는 공은 찬 순간부터 받을 편이 움직입니다.
- 내가 누르면(`press`) 그때부터 0.62 s 안에서 차기 가장 좋은 때를 찾아, 그보다 `LEAD`(0.22 s) 앞에 눌렀으면 `q` 가 0에 가깝습니다. 흰 고리(`beat`)는 그때에 맞춰 줄어듭니다. 맡은 공 쪽으로 방향을 대강 누르면 그 자리로 곧장 이끕니다(`move`).
  - 늦게 눌렀으면 발을 들어 올릴 틈이 있는(`soonest`: 0.06 s + 0.45 m 위로 10 m/s, 머리는 뛰는 높이 × 0.35 s/m) 조금 뒤의 공을 찹니다. 그런 공이 닿는 거리에 없을 때만 전처럼 급히 찹니다. 닿기까지 0.12 s 안쪽인 차기: 19 → 13 %(박자의 어긋남이 표준 편차 0.08 s 인 봇, 난이도마다 열두 세트. 이긴 세트 12 · 10 · 2 → 11 · 10 · 2).
  - 내 선수는 눌러야만 찹니다(`think` 는 `mine(p)` 이면 차지 않음). 2026-12-18 전에는 닿는 거리에 서 있으면 닿기 0.22 s 전에 컴퓨터가 대신 찼습니다. 박자의 어긋남이 표준 편차 0.08 s 인 봇으로 난이도마다 여섯 세트: 이긴 세트 쉬움 6 → 6, 보통 3 → 5, 어려움 0 → 2.
- 차기(`startSwing`)는 공에 닿을 때와 자리를 먼저 정하고 몸을 그 뒤로 옮깁니다. 프레임 안에서도 닿는 순간까지만 공을 보낸 뒤 찹니다(`ballStep`). 자세는 `jokgupose.js` 가 발목을 그 자리로 보냅니다(발은 `Root` 의 자식이라 자리와 회전을 따로 줌).
- 다리 동작(`jokgupose.js`, 2026-12-18 에 고침. 수치는 컴퓨터 넷이 둔 세트를 1/60 s 걸음으로 돌려 엉덩이 · 무릎 · 발목의 자리로 측정)
  - 무릎은 다리의 앞쪽으로만 나갑니다(몸의 오른쪽 × 다리 방향: 선 다리는 앞, 앞으로 든 다리는 위). 뜬 공(0.65 m 위부터 차츰, 1.1 m 위는 모두)은 다리를 90 % 펴고 닿는 거리에 서서(`standOf`) 무릎을 들었다가 발바닥으로 밀어 찹니다. 전에는 0.46 m 뒤에서 다리를 110° 접어, 닿을 무렵 프레임의 82 % 에서 정강이가 허벅지 앞으로 접혔습니다(지금 0 %).
  - 발은 정강이에서 잰 각으로 돌립니다(`flex` 발끝을 내린 각, `roll` 발 안쪽을 든 각). 정강이와 발의 각이 125° 를 넘는 프레임: 받기 23 ~ 26 % → 0 %.
  - 버티는 발은 차기를 시작할 때 설 자리(서 있는 클립의 그 발)로 한 걸음 딛고 그 자리에 박힙니다(`stepOf` · `stepAt`). 몸은 달려오던 빠르기에서 이어 가서 닿을 때 섭니다(`swingAt`). 차는 동안 버티는 발이 땅에 닿은 채 끌린 길이: 중앙값 0.23 ~ 0.67 m → 0.00 ~ 0.01 m. 몸이 옮겨 가는 빠르기는 7.5 m/s 까지(`SHIFT`: 더 먼 공은 다리를 뻗음).
  - 머리로 받을 때는 두 발을 모아 무릎을 굽혔다가 땅을 떠나(`S.up`) 공에 닿을 때 가장 높고, 내려선 뒤(`S.land`) 무릎으로 받습니다(`landDrop`: 차기가 끝난 뒤에도 이어짐). 전에는 시작하는 프레임에 몸이 11 ~ 20 cm 솟았습니다.
  - 발이 한두 프레임에 튀지 않게 했습니다(2026-12-18, 측정: 몸에 대한 발의 속도가 14 m/s 를 넘는 프레임 수).
    - 차는 발이 서 있던 자리에서 빼는 자리로 가는 시간을 거리에 맞춥니다(`VFOOT` 10 m/s). 전에는 늘 0.1 s 라 뜬 공 밑으로 1 m 를 갈 때 15 ~ 25 m/s 였습니다.
    - 딛는 걸음도 거리에 맞춰(`VSTEP` 6 m/s) 닿은 뒤까지 이어 갑니다(`stepAt`). 전에는 닿기 전 62 % 안에 끝내느라 급한 차기에서 두 프레임에 0.3 ~ 0.6 m 를 갔습니다.
    - 닿기까지 0.12 s 안쪽인 차기는 뒤로 빼지 않고 닿는 자리로 곧장 가며, 발이 두 프레임까지 늦게 닿습니다(공은 제때 떠남). 몸은 닿기까지 `TURN.kick`(9 rad/s) × 시간만큼만 돕니다.
    - 컴퓨터 넷의 네 세트: 57 → 1 프레임. 좋은 때보다 0.1 s 늦게 누르는 봇의 네 세트: 48 → 7 프레임쯤, 가장 빠른 발 30 → 18 m/s.
- 걷고 뛰는 클립(`animate` · `move`)
  - 2.2 ~ 2.5 m/s 부터 뛰는 클립입니다(`RUN_AT`). 컴퓨터의 3.0 ~ 3.6 m/s 는 `locomotion` 의 기본값 3.6 아래라, 전에는 빠른 걸음 클립이 1.25 ~ 2.5배로 돌았습니다.
  - 0.5 ~ 2.6 m/s 로 움직일 때는 몸을 가는 쪽 · 그 옆 · 그 뒤 가운데 공에 가장 가까운 쪽으로 두고, 옆이면 농구 시합의 옆걸음 클립(`b-slide` · `b-slide-l`), 뒤면 걷는 클립을 거꾸로 돌립니다. 옆걸음 클립은 10 ~ 16° 앞으로 가므로 그만큼 몸을 덜 돌립니다. 땅에 닿은 발의 수평 속도(중앙값): 옆 2.24 → 0.22 ~ 0.36 m/s, 뒤 0.70 → 0.08 m/s.
  - 서서 몸을 돌릴 때(4.5 rad/s 까지, 1 rad/s 넘으면)는 제자리걸음 클립(`turnStep`)입니다.
- 걷는 사람: 경기하는 동안 `Crowd.keepOff({ x, y, r })`(`life.js`)가 코트 둘레를 비웁니다. 그 안을 걷던 사람은 길을 따라 밖으로 옮기고, 오던 사람은 길 끝에서처럼 돌아섭니다. 농구 시합도 이것을 씁니다(전에는 0.25 s 마다 감춘 사람을 `crowd.view` 가 다음 프레임에 다시 보이게 했음).
- 전적은 이 브라우저의 `localStorage` `y97-jokgu-records` 에만 남습니다(`NO_RANK`).
- 헤드리스 확인: `__y97.loadJokgu()` 뒤 `__y97.jokgu.start({ hero, level, teams })`, `auto = true` 면 내 선수도 스스로 뜁니다. `manual = true` 뒤 `frame(1/30)` 을 돌리면 한 세트를 몇 초에 끝내고 `log`(점수마다 이긴 팀 · 까닭 · 찬 횟수) · `counts` 에 쌓입니다. `view = { p, dx, dy, dz, fov }` 로 한 사람을 가까이 봅니다.

### 스쿠터 태워주기

친구를 스쿠터 뒤에 태우고 신촌 로터리나 정문에서 상대나 무악학사까지 가는 게임입니다(`scooter.js`, `?game=scooter`). 첫 화면 · 메뉴에서 열 때 `import()` 합니다.

- 게임을 열 때만 받는 것: 스크립트와 CSS(gzip 약 21 KB), 출발할 때 그 스쿠터의 모델(`props/scooter_sport.glb` 55 KB · `props/scooter_classic.glb` 79 KB). 50 cc 는 캠퍼스에 늘 있는 `props/scooter.glb` 를 복제해 씁니다. 메뉴의 기록 한 줄(`myrecords.js`)은 코스 자료를 읽지 않고 기록에 적힌 코스 이름을 씁니다.
- 운전하는 사람은 셋(`scooterrules.js` `RIDERS`)입니다. 뒤에 타는 사람은 첫 화면에서 열면 셋(`FRIENDS`) 가운데 고르고, 산책하다가 열면(`minigames.js` `_openCourt` 가 `openPicker({ walking })` 으로 알림) 걷던 사람입니다. 이때 자기 스쿠터는 목록에서 빠지고(`ridersFor`), 끝나면 내려선 자리에서 이어 걷습니다. 리그에 클립을 더하지 않고, 벤치의 `sit` 클립 위에 두 팔 · 두 다리를 IK 로 옮깁니다(`scooterpose.js` `Sitter`). 앞 사람은 손잡이와 발판, 뒷사람은 앞 사람의 허리와 발걸이입니다. 치마를 입은 사람(`Skirt` 뼈가 있는 사람)은 두 다리를 오른쪽으로 모으고 옆으로 앉습니다(`aside`). 서면 앞 사람은 두 발을 땅에 딛습니다. 자리의 값(`seat` · `back` · `grip3` · `foot` · `peg`)은 모델의 틀이라 `blender/bikes.py` · `blender/scooters.py` 와 함께 고칩니다. 바꾼 뼈는 다음 프레임에 클립의 값으로 되돌린 뒤 다시 풉니다.
- 내리는 동작(`Sitter.alight`, 2.9초): 앞 사람의 어깨를 짚고, 오른발을 땅에 딛고, 몸을 일으켜 왼 다리를 스쿠터 뒤로 넘기고, 운전하는 친구를 보며 한 걸음 물러섭니다. 클립은 `sit` 에서 `idle` 로 넘어가고 골반의 자리 · 두 발 · 두 손은 때마다의 자리(`off.hip` · `off.feet` · `off.hold`)를 이은 곡선을 따릅니다. 끝의 자리가 `idle` 의 선 자세와 같아 이어지는 곳이 튀지 않습니다. 꼬리에 예비 바퀴가 선 125 cc(`spare`)에서는 다리를 바퀴 앞 안장 위로 넘깁니다.
- 새 모델: `blender -b --factory-startup --python blender/build.py -- scooters`.
- 움직임(`step`): 가속은 최고 속도에 가까울수록 줄고, 오르막 · 탄 사람의 무게 · 잔디(최고 속도의 33 %) · 흙(60 %)에 느려집니다. 도는 빠르기는 느릴 때 가장 작은 반지름, 빠를 때 버티는 옆 가속도(`grip`)로 정합니다. 오르막의 힘은 기울기 22 % 까지만 셈합니다(가파른 비탈에서 멈춘 채 갇히지 않게).
- 충돌과 땅은 걷기의 것(`Colliders.resolve` · `pushFromWalls` · `groundHit`)을 씁니다. 앞 · 뒤 0.5 m 의 두 원을 밀어내고, 두 바퀴 축 밑의 땅으로 높이와 앞뒤 기울기를 정합니다. 한 프레임을 0.3 m 보다 짧은 걸음으로 나눕니다(다섯까지). 데스크톱 헤드리스에서 `update` 가 0.9 ms(느린 5 % 는 1.1 ms).
  - 턱은 땅의 기울기로 설명되지 않는 높이만 봅니다. 높이 차이만 보면 가파른 비탈을 턱으로 세었습니다. 8.5 cm 를 넘으면 덜컹하고, 24 cm 를 넘으면 오르지 못합니다.
  - 바퀴의 광선은 그 바퀴가 딛고 있던 높이에서 쏩니다. 가운데 높이에서 쏘면 비탈의 발치에서 앞바퀴 자리가 땅속이라 길이 막혔습니다.
- 차와 사람은 평소대로 둡니다. 스쿠터를 `traffic.cars` 에 `guest` 로 넣어, 뒤의 차는 서고 길을 건너려던 사람은 기다리고 초소의 차단기는 올라갑니다. `Traffic` 과 차 소리는 `guest` 를 건너뜁니다. 앞차에 닿으면 그 차와의 속도 차이만큼만 부딪힌 것으로 봅니다. 신촌 거리와 성산로의 차(`town.js` `Street`)는 걷는 사람 앞에서처럼 스쿠터 앞에서도 섭니다.
- 신호는 스쿠터에 맞춥니다(`signals`): 신촌 거리를 달리는 동안 그 거리는 푸른 불, 성산로는 스쿠터가 다가오면 붉은 불입니다. 신호에 걸렸는지로 기록이 갈리지 않게 한 것입니다.
- 코스 넷은 세 구간(`sinchon` · `sangdae` · `muak`)을 멈추지 않고 이은 한 선입니다. 신촌 거리에서는 북쪽으로 가는 두 차로의 사이를 지납니다.
- 코스의 선은 `tools/scooter_route.py` 가 1997년 찻길(`campus.json` 의 `traffic` · `paths`, `tools/muak.py` 의 북문 길 · 서쪽 학사길)에서 오른쪽 차로로 뽑아 `scooterroutes.js` 에 씁니다. 세워 둔 차 · 건물 모서리 · 비탈의 발치에 가까운 몇 곳은 그 파일에서 비켜 두었습니다. 길이나 세워 둔 차를 옮겨 다시 만들었으면 이것을 다시 돌리고 아래 자동 운전으로 확인합니다.
- 학점은 시간 60(코스의 `par` 안이면 만점), 승차감 40 입니다. 기록은 `localStorage` `y97-scooter-records`(코스마다 30번까지)에만 남습니다(`NO_RANK`).
- 헤드리스 확인: `(await __y97.loadScooter()).start({ rider, friend, course, walking })`. `auto = 0.62` 처럼 두면 버티는 힘의 그만큼을 써서 스스로 달립니다(앞차를 피하지는 않으니 `traffic` · `crowd` · `street` · `townCrowd` 의 `hidden = true`). `log` 에 부딪힘 · 턱의 자리와 빠르기가 쌓이고, `put(s)` 는 코스의 s m 자리로 옮기고, `view = { back, side, up, look, fov }` 는 가까이 봅니다.

### 달리기

- 캠퍼스 달리기(`race.js`): 코스 다섯 가운데 하나를 골라 문(땅에 선 빛의 고리)을 차례로 지나 결승까지의 시간을 잽니다. 첫 화면 「캠퍼스 달리기」나 메뉴(<kbd>Esc</kbd>)에서 코스 카드를 열 때 `import()` 합니다(`window.__y97.loadRace()`).
- 달리는 동안 `player.autoRun` 이 켜져 ↑(W)만으로 늘 뜁니다(Shift 는 아무것도 바꾸지 않음). 카운트와 출발 뒤 6 s 동안 HUD 아래에 조작 안내(`#racehint`)를 보입니다. 폰은 막대를 조금만 밀어도 뜁니다. 지도 · 날아가기 · 추억 카드 · 공 줍기는 막습니다(`body.racing`).
- 달리는 동안 다니는 사람(`crowd` · `townCrowd`)과 차(`traffic` · `street`)는 `hidden` 으로 장면에서 빼고 멈춥니다(그만두면 그 자리에서 다시). 대신 뛰는 사람 여섯(폰 넷)이 코스의 선을 따라 3.4 ~ 4.6 m/s 로 뛰고, 셋에 하나는 거꾸로 옵니다. 걷는 사람에게서 90 m 넘게 멀어지면 그 앞 45 ~ 85 m 의 코스 위로 옮깁니다(`Race.moveRunners`).
- 다음 문과 그다음 문만 보이고, HUD 의 화살표가 카메라가 보는 쪽에서 다음 문의 방향을 가리킵니다. 바닥에는 문과 문 사이 길(`COURSES[].legs`: 꺾이는 점)을 따라 4.5 m 마다 갈매기 화살표(구간마다 `InstancedMesh` 하나)를 놓습니다. 다음 문까지의 구간은 밝게(빛이 문 쪽으로 흐름), 그다음 구간은 옅게. 높이는 구간을 보일 때 `groundAt` 으로 읽어 기울기까지 맞춥니다(그사이 들어온 건물 칸의 바닥). 문 반지름 4.5 m 안, 높이 −2 ~ +5 m 에 들어오면 지난 것입니다.
- 기록은 `localStorage` 의 `y97-run-records`(코스마다 시간 순 50번까지, 문마다의 시간 `splits` 와 함께). 문을 지날 때 그 코스 최고 기록의 같은 문과의 차이를 보입니다.
- 문 자리: `tools/race_route.mjs` 가 경유점 사이를 걷는 사람의 충돌(`Colliders`) 위 0.5 m 격자 A* 로 잇고(성산로 건널목 앞 보도는 폭 2 m), 그 길을 `Player.update` 로 실제로 달려 봅니다. 계단 · 테라스 턱 · 화단 턱은 충돌 목록에 없고 걷기의 광선에만 있어서, 2 s 동안 2 m 를 못 가면 그 자리를 막고 다시 찾습니다. A* 격자의 계단 모양은 경유점 사이마다 트인 가장 먼 점으로 곧게 폅니다(`__pull`, 0.6 m 비켜). 그 길을 따라 약 55 m 마다 문을 놓고, 그 길을 문에서 끊어 0.3 m 로 줄인 것이 `legs` 입니다.
- 격자 길의 계단 모양이 남은 `legs` 는 바닥 화살표가 삐뚤삐뚤해서 `race_route.mjs --pull` 로 곧게 폈습니다(2026-11-29). 문은 그대로 두고, 충돌에서 0.5 m 트이고 옛 선에서 1 m 안인 가장 먼 점으로 잇습니다(충돌은 잔디 · 찻길 · 계단을 몰라 옛 선이 따르던 길을 벗어나지 않게). 편 뒤 `--check` 로 걸린 다리(상뜰 남쪽 계단 앞)는 옛 선으로 둡니다. `--check` 는 게임의 루프를 멈추고 걷는 사람만 돌리므로, 멈춘 때 둘레에 있던 사람 · 차가 `player.movers` 에 남지 않게 비웁니다(남으면 출발점인 정문 곁을 지나던 차가 보이지 않는 벽이 됨).
  - 건물 · 땅을 고친 뒤에는 `node tools/race_route.mjs --port <포트> --check` 로 코스를 모두 결승까지 돌려 봅니다(바닥 화살표의 선을 따라 게임 그대로 `Race.update`).
  - 경유점은 현관 앞(계단 · 테라스)을 피해 보도 위에 둡니다. 중앙 광장 코스의 11번 문은 경영학교실단 앞 높은 마당 끝을 피해, 상대신관 두 코스의 언더우드관 북서쪽 문(교육관 앞)은 화단 턱을 피해 손으로 옮겼습니다. 상대신관 코스는 상뜰 남쪽 계단으로 올라 상뜰 위가 결승입니다. 청송대 코스는 숲을 가로지르지 않고 찻길과 숲의 포장된 길만 따라갑니다(경유점을 길이 꺾이는 곳마다).

### 이곳은 어디?

- 사진 찾기(`photoquiz.js` · `photoquiz.css`, 주소 `?game=photo`): 사진 한 장을 화면 왼쪽 위에 띄우고(누르면 크게), 정답에서 60 ~ 170 m 떨어진 출발할 곳(`places`)에 세웁니다. 그 사진을 찍은 자리에 가서 같은 쪽을 보고 E · 스페이스(폰은 「여기서 찍기」)를 누르면 수평 거리(700점: 2 m 안 만점, 42 m 넘으면 0)와 카메라가 보는 방위의 차이(300점: 10° 안 만점, 70° 넘으면 0)로 점수를 매깁니다. 한 판 다섯 장, 한 장에 100 s. 게임 중에는 1인칭으로 바꿉니다(V 로 되돌릴 수 있음, 그만두면 전 시점).
- 문제: `data/photoquiz.json` 과 `assets/photoquiz/*.jpg` 는 `python tools/photoquiz.py` 가 만듭니다. README 「사진과 비교」의 짝 카메라(`tools/snapshots.json` 의 `compare/*`)가 정답이라, 그 카메라를 고치면 다시 돌립니다. 뺀 사진과 그 까닭은 그 도구의 머리말에.
- 기록은 `localStorage` 의 `y97-photo-records`(점수 순 50번까지, 사진마다 거리 · 방향 차이 · 점수와 함께).

### 강의실 찾기

- 강의실 찾기(`timetable.js` · `timetable.css`): 시간표 한 장(4교시, 건물 넷)을 골라 첫 건물 현관 앞에서 시작하고, 쉬는 시간마다 다음 건물 현관(출발할 곳 `places` 의 자리: 가장 넓은 계단 발치에서 4 m 앞, 반지름 5.5 m)에 닿습니다. 시간표는 단과대 넷(문과 · 이과 · 상경 · 공과)과 날짜로 뽑는 「오늘의 시간표」. 늘 뜁니다(`player.autoRun`).
- 기본 판은 이름만: 화살표 · 지도 · 이름표 · 「지금 여기」를 감추고, 현관의 고리도 35 m 안에서만 보입니다. 쉬운 판은 HUD 화살표 · 이름표 · 작은 지도와, 위에서 내려다보는 「조감도」(M, 한 판 세 번, 4 s, 그동안도 시계는 감)를 줍니다.
- 쉬는 시간: 건물 사이 걷는 길이(걷는 사람의 충돌 위 1 m 격자 A*, 헤드리스로 측정한 값을 `WAY` 표에)를 뛰는 속도로 나눈 시간의 1.4배 + 20 s. A* 길을 `Player.update` 로 뛰어(계단 · 턱에 막히면 그 앞을 막고 다시 찾음) 네 시간표 모두 지각 없이 끝나는 것을 보았습니다. 건물 · 땅을 고쳐 길이 크게 바뀌면 `WAY` 를 다시 잽니다. 제2공학관은 현관이 제3공학관 사이 높은 마당 위라 뺐습니다.
- 넘기면 「지각」으로 적고 계속 갑니다. 기록은 `localStorage` 의 `y97-class-records`(시간표 · 판마다 지각 수, 그다음 시간 순 30번까지, 쉬는 시간마다의 시간과 함께). 지난 날의 「오늘의 시간표」 기록은 지웁니다.

### 생일 축하

- 친구 모으기(`bdaygame.js` · `bdaygame.css`): 활천대의 생일 장면(`birthday.js`)을 게임으로 씁니다. 친구 넷(`POOL`: 모델 · 이름 · 옷과 가방)을 건물 아홉(`HALLS`, 활천대에서 250 m 안) 가운데 넷의 현관 앞(`places`)에 세우고, HUD 에 「건물 앞 · 옷차림」 힌트를 보입니다. 5분 안에 넷을 다 데려와 생일인 친구 곁(4.4 m)에서 E 를 누르면 `birthday.said` 를 켜고 `birthday.action()` 을 부릅니다. `birthday.js` 는 고치지 않았습니다.
- 따라오는 친구는 걷는 사람이 지나간 자리(0.2 m 마다의 점, `Trail`)를 그대로 걷습니다. 계단 · 좁은 길 · 담을 걷는 사람이 지나간 대로 지나니 막히지 않고, 줄에서 14 m 넘게 처지면 그 선 위로 옮깁니다. 한 번에 6 m 넘게 옮겨지면 선을 새로 시작합니다.
- 던지는 장면에서는 장면의 카메라 안, 나르는 둘의 양옆에 둘러서서(연못을 가로지르지 않게 둘레의 한 점을 거쳐) 「하나, 둘, 셋」을 함께 세고 축하합니다(`birthday.state` · `counted` 를 봄).
- 기록은 `localStorage` 의 `y97-bday-records`(시작에서 던지기까지의 시간 순 50번까지).

### 캠퍼스 쪽지

- 쪽지(`memos.js` · `memos.css`)는 공개 DoltHub DB `benelog/yonsei-1997` 의 표 `notes`(`id, text, name, color, x, y, z, yaw, kind, place, created_at`)에 있습니다. `x · y` 는 캠퍼스 좌표, `z` 는 종이 윗변의 높이(해발 = 게임 높이), `yaw` 는 쪽지가 보는 쪽(캠퍼스 `(sin, cos)`, 0 = 북), `kind` 는 `wall` · `stake`, `created_at` 은 UTC.
- 두 단계: 쓰기 · 읽기 · 목록 창과 데이터는 페이지와 함께(`new Memos()`, 처음 화면의 목록은 불러오는 동안에도 열림), 장면의 쪽지는 걷는 사람이 생긴 뒤 `attach()` 로. 그 전에는 목록의 「가기」가 꺼져 있습니다.
- 읽기: 브라우저가 DoltHub SQL API(`/api/v1alpha1/benelog/yonsei-1997/main?q=`)에서 토큰 없이 바로 읽습니다. 처음 화면에서 최근 60장, 캠퍼스에 들어온 뒤 최근 1000장(캠퍼스에 붙이는 수), 목록을 열 때, 걷는 동안 5분마다. 다시 읽어 없어진 쪽지는 바람에 날려 보냅니다.
- 쓰기: DoltHub 는 브라우저가 `authorization` 헤더를 붙인 요청을 CORS 로 막습니다(preflight 가 GET 만 허용). 그래서 Cloudflare Worker `notes-worker/`(`y97-notes`, 미니 게임 전체 순위도 함께)가 토큰(secret `DOLT_TOKEN`)을 들고 대신 씁니다. 받는 것은 `POST /`(쪽지 하나 더하기)와 `DELETE /<id>` 뿐이고, SQL 은 Worker 가 만듭니다(글자 수 · 색 · 자리 검사, IP 마다 1분 8번). DoltHub 쓰기는 한 번에 커밋 하나, 1 ~ 2 s.
  - 배포: main 에 push 하면 `.github/workflows/worker.yml` 이 Worker 를 이루는 파일(`node tools/worker_deps.mjs`)이 떠 있는 배포 뒤로 바뀌었을 때 `tools/deploy_worker.sh` 로 배포합니다. 손으로는 `tools/deploy_worker.sh`(그 파일들이 origin/main 과 같을 때만. `--dry-run` 은 묶기만, `--force` 는 검사 없이). Actions 의 secret 은 `CLOUDFLARE_API_TOKEN` · `CLOUDFLARE_ACCOUNT_ID`. 토큰을 바꾸면 `npx wrangler secret put DOLT_TOKEN`. 로컬 시험은 `.dev.vars` 에 `DOLT_TOKEN=…` 을 두고 `npx wrangler dev --port 8788`, 게임 주소에 `?notesapi=http://127.0.0.1:8788`.
- 자리(`Memos.spot`): 가슴 높이(발 + 1.35 m)에서 보는 쪽과 좌우 17° · 34° 로 `player.walls`(건물 · 랜드마크 메시)에 광선을 쏴, 3 m 안의 가장 가까운 거의 수직인 면에 붙입니다. 없으면 1.2 m 앞에 말뚝(종이 윗변이 땅에서 1.3 m)을 세웁니다.
- 그림: 종이(0.4 m)는 윗변을 경첩으로 매달려 아랫단이 바람에 들썩입니다. 45 m 안에서만 글씨 텍스처(256 px 캔버스, Jua)를 만들고, 그 밖은 색만, 160 m 밖은 그리지 않습니다.

### 미니 게임 전체 순위

- 일곱 게임의 순위표(1분 슛 · 이곳은 어디? · 생일 축하 · 삐삐 호출은 하나씩, 달리기는 코스마다 `race:<id>`, 응원 연습은 박자표마다 `cheer:<id>`, 강의실 찾기는 시간표 · 쉬운 판마다 `class:<id>[:easy]`, 오늘의 시간표는 날마다 `class:today-YYYYMMDD`)마다 30위까지 공개 DoltHub DB `benelog/yonsei-1997` 의 표 `scores`(`sid, game, board, name, sort, value, detail, hero, created_at`)에 둡니다. `sort` 는 작을수록 앞(같으면 먼저 올린 것), `value` 는 보이는 값(골 · 초 · 점), `detail` 은 JSON.
- 읽기는 브라우저가 DoltHub 에서 바로(`rank.js` `fetchTop`), 쓰기는 쪽지의 Worker 가 `/rank/start` · `/rank/beat` · `/rank/submit` 로 합니다(`notes-worker/src/rank.js`). 31위부터는 넣은 뒤 지웁니다. 각 게임의 이 브라우저 기록(`localStorage`)은 그대로입니다.
- 점수만 적은 요청으로는 올릴 수 없게, 서버는 점수를 받지 않고 판의 기록을 받아 다시 셉니다.
  1. 판 열쇠: 게임이 시작할 때 Worker 가 판 번호 · 순위표 · 서버 시각 · 씨앗을 HMAC 으로 서명해 줍니다(3시간). 판 번호는 `scores` 의 기본 키라 한 번만 올라갑니다.
  2. 씨앗: 그 판이 내는 것(사진 다섯 장, 친구가 선 건물, 삐삐의 만날 곳)을 정합니다(`rankrules.js` `rng`). 쉬운 판을 골라 올 수 없고, 서버가 같은 것을 다시 뽑아 견줍니다.
  3. 기록: 줄마다 `[판의 시계, 사건, x, y, …]`. 걷는 사람의 자리를 0.25 s 마다, 문 · 도착 · 슛 · 동작 같은 사건을 그때의 자리와 함께 적습니다.
  4. 심장 박동: 판의 시계로 8 s 마다, 멈출 때 · 다시 할 때 · 끝날 때 기록의 해시 사슬(앞 박동의 해시 + 그사이 줄)을 Worker 에 맡기고, 서버 시각을 적은 영수증(HMAC)을 받습니다. Worker 는 아무것도 저장하지 않습니다.
  5. 봉한 제출: 기록 · 영수증 · 이름을 브라우저의 일회용 ECDH(P-256) 키와 서버 키(secret `RANK_KEY`)로 맞춘 AES-GCM 키로 암호화해 보냅니다(HKDF-SHA256, 덧붙인 자료 `y97-rank-v1`). 서버의 공개 키는 판 열쇠와 함께 옵니다. 해시 사슬과 봉투는 브라우저와 Worker 가 같은 `src/rankwire.js` 로 만들고 엽니다.
  6. 검사(`checkBeats` · `judge`)
     - 영수증의 서명, 박동 번호가 빠짐없는지, 해시 사슬이 보낸 기록의 앞부분과 같은지: 기록은 판을 하는 동안 조금씩 맡겨진 것이라, 끝난 뒤 지어낸 기록을 한 번에 낼 수 없습니다.
     - 판의 시계가 서버 시계보다 빨리 가지 않는지(열쇠를 받은 뒤 흐른 시간 + 1 s), 멈추지 않은 동안 그 반보다 느리지 않은지(dt 를 0.05 s 로 자르는 느린 폰을 생각한 값), 박동 사이가 12.5 s 를 넘지 않는지.
     - 궤적: 점 사이가 뛰는 빠르기(`pace.js` `RUN` 6.2 m/s)의 1.2배 + 0.45 m 를 넘지 않고, 2 · 5 · 10 · 20 s 창마다 걸은 길이가 6.57 m/s + 1.2 m 를 넘지 않고, 0.8 s 넘게 끊기지 않음. 옮겨지는 것은 판의 출발 · 사진 문제의 출발과 공중전화 부스 안(부스 가운데에서 1.4 m 안이면 수화기를 들 수 있고, 들면 부스 한가운데에 섬)뿐.
     - 게임마다: 달리기는 문을 차례로 반지름 안에서 지나고 코스 선에서 28 m 안. 사진은 서버가 뽑은 다섯 장, 출발이 정답에서 39 ~ 175 m 의 출발할 곳, 100 s 안, 점수는 찍은 자리와 방위로 다시 셈. 강의실은 현관 반지름 안에 닿고, 구간이 건물 사이 길이(`WAY`)를 뛰는 시간보다 크게 짧지 않음. 생일은 서버가 뽑은 건물 앞에서 친구를 만나고 생일인 친구 곁에서 끝. 삐삐는 부스 자리에서 연결, 제한 시간은 서버가 자리로 다시 셈. 슛은 60 s 안의 슛, 슛 사이 0.9 s 넘게, 들어간 공은 그 슛 0.3 ~ 4.6 s 뒤. 응원은 노래 시계 위의 때가 그 동작의 박 ± 판정 창과 맞고, 점수 · 콤보는 다시 셈.
  7. 이름은 1 ~ 12자(제어 · 보이지 않는 문자를 뺌). 판 열기는 IP 마다 1분 20번, 박동 40번, 올리기 6번.
- 한계: 브라우저에서 도는 게임이라 기록을 만드는 코드도 브라우저에 있습니다. 게임을 고쳐 「사람이 할 수 있는 가장 좋은 판」을 실시간으로 흉내 내면(자동 조종, 응원의 자동 연주) 막지 못합니다. 위 검사는 그런 판도 실제 시간을 들여 사람이 낼 수 있는 기록 안에서만 나오게 합니다. 삐삐의 숫자 암호를 맞혔는지는 기록을 믿습니다.
- 판정 자료가 바뀌면 Worker 를 다시 배포해야 합니다(push 하면 `worker.yml` 이 함): 코스(`courses.js`), 시간표(`timetables.js`), 박자표(`cheercharts.js`), 사진 문제(`data/photoquiz.json`), 출발할 곳 · 공중전화 · 생일인 친구 자리(`notes-worker/src/places.json`: 건물 · 현관 · 땅을 고친 뒤 `node tools/rank_places.mjs --port <포트>` 로 다시 뽑음). 배포 전의 게임과 Worker 의 자료가 다르면 그 판은 「올릴 수 없는 판」이 됩니다.
- 키: `cd notes-worker && node keygen.mjs | npx wrangler secret put RANK_KEY`. 바꾸면 진행 중인 판의 열쇠 · 영수증은 모두 무효. 로컬 시험은 `.dev.vars` 에 `RANK_KEY='<JWK>'` 를 두고 `npx wrangler dev --port 8788`, 게임 주소에 `?notesapi=http://127.0.0.1:8788`(로컬 Worker 도 진짜 DoltHub 에 씁니다).

### 렌더링

- three.js PBR, HDRI 하늘과 환경광. 환경 이미지의 해 원반은 지우고 그 빛은 그림자가 드는 `DirectionalLight` 로 옮겼습니다(`blender/sky_bake.py`, `main.js`).
- 지형 스플랫 셰이더: 잔디 · 아스팔트 · 보도블록 · 흙과 마른 잔디 층(`ground_dry.png`).
- 땅의 하늘 가림: 나무 밑 · 건물 사이의 땅은 하늘빛을 덜 받습니다. `tools/ground_sky.py` 가 `campus.json` 의 건물과 나무로 1 m 지도를 구해 `ground_dry.png` 의 알파에 넣습니다. 땅(`terrain.js` `gSky`) · 백양로의 포장(`litter.js`) · 풀잎(`grass.js`)이 같은 값을 하늘빛에만 곱합니다. 텍스처 수는 그대로입니다. 받는 양은 245 KB 늘었습니다(`ground_dry.png` 10 → 255 KB, 작은 텍스처 모드의 사본 4 → 133 KB).
- 그림자
  - 4096² 섀도 맵. 해는 고정이므로 정적인 것은 캐시하고 매 프레임엔 가까운 사람 · 차만 그립니다(`shadows.js`).
  - 캠퍼스 전체의 땅 그림자를 한 장으로 구워 둡니다(`bakedshadow.js`, `tools/bake_sun_shadows.mjs`). 섀도 맵 밖과 폰에서 씁니다.
    - 캠퍼스 칸(x −440 ~ 560, y −505 ~ 745 m, 31 cm)의 동쪽에 정문 밖 · 연세로 · 신촌 로터리(x −845 ~ 701, y −1195 ~ −505 m)를 70 cm 텍셀로 세 조각 내어 위아래로 붙였습니다(3968 × 4000, 밉맵까지 21 MB). 재질마다 텍스처를 하나 더 읽지 않게 한 장에 둡니다.
    - 그 땅 높이는 근경 격자와 그 남쪽 조각(`terrain_south.bin`)으로 읽습니다.
  - 폰은 섀도 맵이 일부 GPU 드라이버를 죽여서 끄고 블롭 그림자를 씁니다.
  - 데스크톱 HQ 는 PCSS(해의 시직경에 따른 부드러운 반영).
- 대기: 높이 안개와 구름 그림자를 모든 재질에 셰이더 패치로 넣습니다(`materials.js` `ATMOS`).
- 후처리(`post.js`): N8AO → TAA(서브픽셀 지터 · 깊이 재투영) 또는 SMAA → 두 단계 블룸 → 1997 필름 → AgX 톤매핑. 폰은 `RenderPass` 와, 필름 · 톤매핑을 한 번에 하는 전체 화면 패스 하나만(AO · MSAA 없음, `docs/tech/성능.md` 「폰의 후처리」).
  - 렌더 타깃과 패스는 정수 화소로(`WholeComposer`). 창 크기 × 배율이 정수가 아닐 때(자동 배율 0.75, 윈도우 125 %) three 의 `EffectComposer` 는 소수 크기를 넘기는데, 실제 텍스처는 내림한 크기라 TAA 가 지난 프레임을 어긋난 자리에서 읽어 모든 가장자리에 톱니가 쌓였음(2027-01-01)
- 창유리와 유리에 비치는 둘레 (2027-01-01, `materials.js` `windowGlass` · `paneProbe`, `glassprobe.js`)
  - 방 그림(`windows.jpg`, `tools/make_window_atlas.py`): 캠퍼스의 강의실과 신촌의 가게 · 집이 같은 묶음을 쓰므로, 알아볼 수 있는 것(책장 · 칠판 · 게시판)을 빼고 어두운 방 · 커튼 · 블라인드만 둠. 어두운 방은 옆으로 걸으면 창틀 뒤에서 조금 밀려 보임(`PARALLAX`)
  - 창이 아닌 유리(돔 · 천창 · 정산소 · 운전실)에는 방이 없는 `glass_car` · `glass_door` 를 씀. `glass` · `glass_green` · `glass_blue` · `glass_reflect` · `glass_bronze` 에는 방이 나옴
  - 먼 창과 폰: 비치는 방향의 낮은 하늘을 지어낸 지붕 · 나무의 선(`skyline`)이 가림. 텍스처를 더 읽지 않음
  - 가까운 창(카메라에서 26 m까지, 40 m에서 사라짐), 컴퓨터의 높은 화질만: 걷는 사람의 자리에서 찍은 128 px 정육면체 그림을 읽음. 가게 유리(`glass_door`)에도 프레넬만큼 얹음
    - 5 m를 걸을 때마다(또는 20초마다) 다시 찍음. 세 프레임에 한 면씩, 110 m 안의 건물 · 나무 · 땅만. 다 찍으면 12프레임에 걸쳐 앞의 그림에서 옮겨 감
    - 사람 · 차 · 풀 · 연석은 찍지 않음(유리 속에 멈춰 서 있게 됨). 창마다의 자리 차이는 둘레를 18 m 밖의 벽으로 보고 어림해 맞춤
    - 자동 배율이 화질을 한 단계라도 낮췄거나, 하늘 시점 · 실내 · 시작 전이면 찍지 않음. 끄고 보기: `?skip=probe`
  - 비용(`tools/probe_cost.mjs`, 헤드리스 1200 × 760, 네 곳): 한 면 6 ~ 10 ms(draw call 77 ~ 294), 옮겨 가는 한 걸음 2 ms, 창 셰이더가 더 읽는 값은 측정의 흔들림 안(−0.6 ~ 1.0 ms). 연세로를 달리며 5초씩 켜고 끄기를 번갈아 세 번씩: 프레임 평균 켬 23.5 ms · 끔 23.5 ms, 가장 느린 1 % 는 둘 다 50 ms
  - 함정
    - 정육면체를 찍는 렌더 안에서 `shadows.js` 가 해 그림자 맵을 그리면, 렌더 대상을 면 번호 없이 되돌려 여섯 면이 모두 0번 면에 그려짐. 찍는 동안 `shadows.pending` 을 비워 둠
    - 찍는 동안 `scene.matrixWorldAutoUpdate` 를 끔(장면 전체의 행렬을 다시 훑는 데 한 면의 시간 절반이 들었음)
- 캔버스에 쓰는 웹 글꼴(`webfont.js` `onceFont`): 한글 글꼴은 글자별 파일로 나뉘어 처음 쓸 때 받기 시작함. 현수막 · 대자보는 바로 그려 두고, 글꼴이 온 뒤 한 번 다시 그림(시작을 기다리게 하지 않음)
- 잎과 명암의 기준 (2026-12-28): 같은 자리의 사진과 게임에서 잎 · 흰 벽 · 화면에서 가장 어두운 5 % 의 밝기(선형)를 비교해 정했습니다.
  - 고른 값: 5월의 잎 0.75배(생울타리 0.85배), 4월 0.9 · 9월 0.72 · 10월 0.88배(`materials.js` `LEAF_TONE`), 톤 매핑 앞의 명암 1.2 · 채도 1.08 · 바닥 0.002(`post.js` `TONE`), 노출 1.05 → 1.15
  - 버린 값: 잎 0.6배와 명암 1.3. 1990년대 필름 사진에는 더 가깝지만 2016년 디지털 사진보다 훨씬 어두움. 명암을 두고 잎만 0.65배로 하면 그늘이 옅은 채로 남음
  - 하늘 · 해가 있는 쪽이 사진마다 달라 비율을 끝까지 맞추지는 않음. 대강당은 사진의 정면이 해를 받고 게임은 그늘이라 특히 차이가 큼

  | 카메라 | 잎 ÷ 흰 벽: 사진 · 전 · 후 | 그늘 ÷ 흰 벽: 사진 · 전 · 후 |
  |---|---|---|
  | 백양로 정면(1999년 필름) | 0.19 · 0.39 · 0.29 | 0.019 · 0.110 · 0.061 |
  | 중앙도서관(1997년 필름) | 0.08 · 0.16 · 0.11 | 0.008 · 0.042 · 0.021 |
  | 대강당(1990년대 필름) | 0.04 · 0.42 · 0.27 | 0.006 · 0.150 · 0.088 |
  | 정문(1996년 필름) | 0.06 · 0.25 · 0.14 | 0.014 · 0.112 · 0.056 |

  | 카메라(흰 벽이 없어 밝기 그대로) | 잎: 사진 · 전 · 후 | 그늘: 사진 · 전 · 후 |
  |---|---|---|
  | 언더우드관(2016년 디지털, 담쟁이) | 0.131 · 0.069 · 0.050 | 0.024 · 0.025 · 0.016 |
  | 스팀슨관(2016년 디지털, 나무) | 0.073 · 0.079 · 0.057 | 0.014 · 0.036 · 0.023 |
- 건물 · 랜드마크는 재질 · 160 m 칸마다 한 메시로 합칩니다(`world.js` `mergeStatic`, 칸은 파일의 칸: `chunks.js`). 작은 불투명 재질을 640 m 칸으로 더 합쳐 그리는 메시를 줄여 보았으나(정문 1,136 → 833개), 실제 폰에서 출발 자리 · 정문이 느려져(약 30 → 22 fps) 되돌림(2026-11-15).
  - 텍스처 없는 단색 재질(`frame_silver` · `metal` · `trim_black` 처럼 `materials.json` 에 색 · 거칠기 · 금속도만 있는 것, 유리 · 양면 · 반투명 · 발광 빼고)은 칸마다 재질 하나(`lib.solid`)로 묶습니다. 정점 속성 `solid` 에 선형 색과 거칠기 · 금속도를 적고, 구운 AO 와 해 그림자 패치는 다른 재질과 같이 받습니다. 칸 크기는 그대로라 컬링은 같습니다. 폰 경로 정문 1,702 → 1,395 call, 하늘 시점 1,761 → 1,433(2026-11-23, 헤드리스). 같은 카메라의 전 · 후 화면에서 건물 면은 같음
  - 동네(`town.js` `addTown`, `mergeStatic` `families`)는 더 묶습니다(2026-12-04).
    - 같은 PBR 텍스처의 재질(`white_square_tiles` 의 `yro_tile` · `tile_white` · `tile_grand` …)을 한 재질로(`materials.js` `familyOf` · `family`). 재질마다 다른 색조 · `sat` 은 정점 속성 `tone`, 구운 사본의 풍화 · 줄무늬는 `wear` 에 적고, `tile` 은 UV 에 곱함. `nor` 와 `weather` 가 있는지(벽의 톤)는 묶음의 열쇠. `recolor` · `contrast` · `joints` · 낙엽 · 나무껍질은 그대로
    - 묶음에 구운 재질(연세로 앞면)이 하나라도 있으면 구운 사본으로 그리고, 굽지 않은 것(랜드마크)은 구운 값 흰색 · 풍화 0 · 모서리 없음이라 화면이 같음(풍화 계산은 풍화 0 이면 건너뜀)
    - 양면 단색(차양 · 현수막 · 문틀)도 `lib.solid` 의 양면 사본으로
    - 신호등의 네 색 등을 인스턴스 메시 하나로
    - 동네의 draw call(데스크톱, 남쪽을 봄): 정문 114 → 89, 백양로 가운데 128 → 102, 연세로 가운데 69 → 56, 로터리 어귀 50 → 40. 삼각형은 합친 메시가 덜 컬링되어 0 ~ 5 % 늚. 프로그램 145 → 146. 전 · 후 화면(데스크톱 여덟 시점, `?touch` 여섯)의 차이는 나무 · 사람 · 차뿐
    - 캠퍼스 칸에는 쓰지 않음: 먼 칸의 대역(`farlod.js`)이 재질 자신의 색을 읽음
  - 카메라에서 칸의 상자까지 420 m 넘게 떨어진 칸은 대역으로 그립니다(`farlod.js`, 380 m 안으로 들어오면 원래대로). 서문 밖의 집 칸은 제 거리(`chunks.json` 의 `near` 60 m, 오차 `err` 0.12 m)를 씁니다. 하늘 시점은 지붕 위 높이도 거리에 넣습니다.
    - 대역: 칸의 불투명 메시를 `lib.solid` 한두 개로 합침. 정점마다 재질의 색 × 색 텍스처의 평균(`sat` · `recolor` 반영), 거칠기 · 금속도 맵의 평균. 창유리는 방 그림(`rooms`)의 평균 × `tint`
    - 그 메시를 워커(`farlod.worker.js`)에서 meshoptimizer 로 0.4 m 안에서 줄임(재질 경계를 넘어 합치고, 작은 조각은 버림: 칸 삼각형의 2 ~ 25 %)
    - 반투명 · 잘라 낸 것(담쟁이, 유리문)은 그대로. 걷는 사람의 벽 · 쪽지의 광선은 숨은 원래 메시를 그대로 맞힘
    - 로딩 화면 뒤에 칸마다 하나씩 만듦(`chunks.startFar`). `__y97.campusLoaded` 는 대역까지 기다리고, 해 그림자 굽기는 대역을 끔(`chunks.lodOff`)
    - 정문 draw call 1,429 → 824, 삼각형 357만 → 280만(폰 경로 1,387 → 743, 300만 → 218만). 같은 페이지에서 대역을 켜고 끈 하늘 시점 프레임 17.8 → 13.8 ms(2026-11-27, 헤드리스). 먼 건물 영역의 화면 차이는 평균 1.7 / 255
- 셰이더 패치는 `materials.js` `patchShader` 로 쌓습니다. 캐시 키를 함께 관리해 같은 프로그램이 여러 번 컴파일되지 않게 합니다.
- 폰은 텍스처를 1024 이하로 줄여 올립니다(2K 세트는 밉맵 포함 약 1 GB).
  - 큰 텍스처(PBR 2K 세트, 8K 하늘)는 폰용 사본(`<이름>_1k.jpg`, `sky_8k_4k.jpg`)을 받습니다(`util.js` `phoneCopy`). `tools/mobile_textures.py` 가 만들고 원본의 sha1 을 `tools/mobile_sources.json` 에 적습니다. 원본이 바뀌었는데 사본을 다시 만들지 않으면 폰도 원본을 받아 줄입니다.
  - PBR 노멀 · 거칠기 맵은 512 px 사본(`nor_512.jpg` · `rough_512.jpg`, 기록 키 `<원본>@512`)도 있어 폰은 가장 작은 사본을 받습니다. 데스크톱도 이 512 사본을 먼저 보이고, 칸이 다 온 뒤 노멀 맵과 거칠기 맵 두 장(아스팔트 · 닳은 콘크리트)만 원본으로 바꿉니다(`smallCopy` · `lastUrl`, `docs/tech/성능.md` 「성능: 시작 전에 받는 양 (2026-12-04)」 · `docs/tech/성능.md` 「성능: 데스크톱의 거칠기 맵 (2026-12-23)」)
- 텍스처 이미지는 `createImageBitmap` 으로 메인 스레드 밖에서 풉니다(`materials.js` `imageTexture`). `<img>` 는 WebGL 이 처음 올릴 때 메인 스레드에서 풀려, 첫 장면 전에 2.2 ~ 2.8 s 를 붙잡았습니다(이제 0.7 ~ 0.9 s). 폰의 줄이기도 `createImageBitmap` 의 `resize` 로 합니다. 비트맵은 WebGL 의 unpack 플래그를 받지 않아 뒤집기(`imageOrientation`) · 색 변환을 그 자리에서 정하고, 텍스처의 `flipY` 는 끕니다. Safari 17 · Firefox 98 전은 `TextureLoader` 그대로.
  - KTX2(Basis)는 재 보고 넣지 않았습니다(2026-11-19, PBR 24세트). ETC1S 는 최고 품질에서도 잔디 · 아스팔트 · 회반죽의 diff 가 PSNR 26 ~ 29 dB 로 뭉개지고 노멀은 JPG 의 1.7배, UASTC 는 JPG 의 2 ~ 3배라 받는 양이 늘어납니다. 폰은 2026-12-23 부터 잎 · 거칠기 · 간판 같은 종류만 KTX2 로 받습니다(`docs/tech/성능.md` 「성능: 폰의 압축 텍스처 (2026-12-23)」)
  - PBR 맵(2K와 폰용 1K)은 WebP 로 받습니다(2026-11-23). `tools/webp_textures.py` 가 JPG 를 만든 Poly Haven 원본(`assets_src/textures/`)에서, 원본에 대한 PSNR 이 JPG 이상인 가장 낮은 품질로 만들어 sha1 을 `tools/webp_sources.json` 에 적고, 빌드가 JPG 대신 내보냅니다(잎 PNG 와 같은 방식, JPG 가 바뀌면 JPG 로 되돌아감). 2K 24.0 → 16.8 MB, 1K 5.5 → 3.4 MB. JPG 를 다시 인코딩하면 같은 화질에서 줄지 않고, 원본이 없거나 JPG 가 원본에서 나오지 않은 16장(그린 나무껍질, JPG 가 이미 고운 거칠기 맵)은 JPG 그대로
  - 같은 화질의 AVIF 는 WebP 보다 6 %p 작을 뿐이라(2K −35 %, 1K −41 %) 못 푸는 브라우저의 되돌림 · 느린 풀기를 감수하지 않음
  - 구운 해 그림자 두 장은 무손실 WebP 가 원본입니다(`sun_shadow.webp` · `sun_ground.webp`, `tools/bake_sun_shadows.mjs` 가 바로 씀). PNG 보다 10 % 작고 값은 같아, 2027-01-02 부터 PNG 를 저장소에 두지 않습니다
  - 40 Mbps · RTT 40 ms 의 h2 서버에서 로딩 화면이 데스크톱 약 14.0 → 13.0 s, 폰 경로 12.4 → 11.7 s

### 성능

측정한 값과 방법, 시험하고 넣지 않은 것은 [docs/tech/성능.md](docs/tech/성능.md) 에 날짜가 붙은 절로 있습니다. 성능을 고치기 전에 거기서 같은 방법을 이미 시험했는지 찾습니다. 여기에는 지금도 지킬 것만 적습니다.

- 한도: 셰이더 하나가 읽는 텍스처 16장, 기기마다의 GPU 요청량과 요청 수는 `tools/lib/device_rules.mjs` 에 있고 `npm run test:devices` 가 셉니다. 셰이더 · 텍스처 · 모델 · 로딩 순서를 고치면 돌립니다(「기기의 한도 시험」).
- 시작 전에 받는 양은 데스크톱 · 폰 모두 28 MB 안팎입니다. 새로 더한 것이 여기에 끼어들지 않았는지 `node tools/loadbudget.mjs` 로 봅니다(「성능: 시작 전에 받는 양」 · 「성능: 시작 전에 받는 해 그림자 · 환경광」).
  - 시작 전에는 작은 사본을 받고 시작 버튼 뒤에 원본으로 바꿉니다: PBR 노멀 · 거칠기 512 px, 구운 해 그림자, 환경광
  - 미니 게임 · 실내의 코드는 열 때 받습니다. 정문에서 300 m 밖에만 있는 것의 텍스처는 늦게 받습니다
- 로딩의 순서: 모델 → 단계가 기다리는 텍스처(잎 · 껍질 · 얼굴) → 나머지 텍스처. 셰이더는 텍스처를 다 받기 전에 컴파일합니다(위 「로딩 화면」, 「성능: 받는 순서 · 신촌 로터리의 몫」).
- 프로그램 수: 값만 다른 재질은 `#define` 이 아니라 유니폼으로 나눠 한 프로그램을 씁니다(「성능: 시작 전에 링크하는 프로그램」).
- 아이폰 · 아이패드는 셰이더를 몇 개씩 차례로 컴파일하고, 램 4 GB 아이폰은 작은 텍스처 모드(`util.js` `LITE`)로 엽니다. 한꺼번에 컴파일하거나 보통 모드로 열면 페이지가 닫힙니다(「4 GB 아이폰」).
- 게임 페이지는 떠난 뒤 브라우저의 메모리에 남지 않게 합니다(`onepage.js` · `nostore.js` · `sw.js`, 「잇따라 열 때 닫히는 탭」).
- 텍스처 크기: 폰은 PBR 노멀 · 거칠기 512 px, 데스크톱도 거칠기는 아스팔트와 닳은 콘크리트만 원본을 씁니다(「성능: 폰의 텍스처 메모리 · 자동 배율」 · 「성능: 데스크톱의 거칠기 맵」). 폰의 잎 · 거칠기 · 간판은 KTX2 사본입니다(「성능: 폰의 압축 텍스처」).
- 폰은 전체 화면 패스를 하나만 그리고 AO 를 켜지 않습니다. 땅의 셰이더는 그 자리에 있는 것의 텍스처만 읽습니다(「폰의 후처리와 땅이 읽는 텍스처」).
- 자동 배율(`autoscale.js`)은 걷는 중의 프레임이 느릴 때만 한 단계씩 내리고, 빨라지지 않으면 되돌립니다(「성능: 컴퓨터의 자동 배율 기준」).
- 먼 칸은 대역 모델로, 신촌의 집에 가린 캠퍼스는 그리지 않습니다(`farlod.js` · `towncover.js`, 「성능: 로딩 · 게임 중 측정」 · 「신촌의 집에 가려진 캠퍼스」 · 「일부만 가려진 큰 메시」). 서문 밖의 작은 집은 50 m 칸으로 나눕니다(「성능: 서문 밖의 집」).
- 걷기 시작 직후에 끊기지 않게, 늦게 온 칸을 합치고 올리는 일은 약 3 ms 마다 쉽니다(「걷기 시작 직후의 끊김과 출발지 로딩」). 계절마다 쓰는 땅 지도 · 프로그램만 준비합니다(「첫 다운로드와 화면에 그릴 대상 고르기」).
- 시험하고 넣지 않은 것: PBR 24세트 전체의 KTX2(위 「렌더링」), AVIF, 가린 메시를 칸마다 따로 그리기. 까닭은 각 절에 있습니다.
- 측정할 때: 다른 세션이 함께 도는 기계라 절대값은 흔들립니다. 전 · 후 빌드를 번갈아 열어 쌍의 차이를 봅니다.

### 실내 장면

들어갈 때 코드를 받아 따로 된 장면으로 그립니다(2호선 신촌역 · 중앙도서관 · 대강당 · 학생회관 · 오늘의 책 · 독수리당구장 · 태림레코드). 안에 있는 동안 캠퍼스는 갱신하지도 그리지도 않습니다. 실내마다의 기록은 [docs/tech/실내.md](docs/tech/실내.md) 에 있습니다.

- 문의 자리와 쪽지 구역은 `doors.js`, 들어가고 나오는 일은 `indoors.js`, 안은 실내마다의 파일이 맡습니다. 하나 더하는 법은 `doors.js` 머리말에 있습니다.
- 함께 쓰는 것은 `indoorroom.js` 에 있습니다. `Interior`(좌표 · 방향, 유리 밖 그림, 벽 앞의 카메라, 나올 때 정리)는 모두가, `Room`(상자 · 벽 · 유리 · 걷기 벽)은 가게 셋과 학생회관이 이어받습니다.
- 나올 때는 그 실내가 만든 것만 놓습니다. 사람의 모양과 재질은 바깥 사람과 함께 쓰므로 장면에서 먼저 뺍니다(`letGo`).
- 폰에서도 셰이더가 읽는 텍스처는 16장까지입니다.

### 3D 엔진 검토 이력

2026-11-22. 게임엔진이나 물리 라이브러리를 들일지 검토했고, 지금 구조(three.js 와 직접 쓴 걷기 · 충돌)를 그대로 두기로 했습니다.

- 게임엔진(Unity · Godot · Unreal)으로 옮기기: 하지 않음. 측정이 아니라 구조를 보고 내린 판단입니다.
  - 배포: 링크를 눌러 폰 브라우저에서 바로 여는 것이 먼저인데, 엔진의 웹 빌드는 런타임(wasm)을 함께 받아 첫 로딩이 늘고 폰 브라우저에서 제약이 큼. Unreal 은 공식 웹 빌드가 없음
  - 다시 만들 것: 렌더링에 닿는 모듈 · 미니 게임, HTML/CSS 로 만든 창(새 소식 · 쪽지 · 순위 · 시간표), 헤드리스 브라우저에서 게임의 JS 를 부르는 도구(`tools/snapshots.mjs`, `tools/bake_sun_shadows.mjs`, 걷기 탐침)
  - 이 게임의 값은 자리 · 높이 데이터와 그것으로 캠퍼스를 만드는 코드(`tools/build_campus.py`, `blender/`)에 있고, 그쪽은 엔진과 상관없이 그대로 남음
- 웹 엔진(Babylon.js · PlayCanvas): 하지 않음. 배포는 지키지만 렌더링 코드를 다시 쓰는 것은 같고 얻는 것이 작다는 판단
- 물리 라이브러리(Rapier)의 캐릭터 컨트롤러: 붙여 보지 않음. 충돌 계산이 이미 한 걸음 0.1 ms 안팎이라 줄일 것이 없고, wasm 과 충돌용 메시가 더해짐. 같은 생각(캡슐 하나를 보이는 메시에 부딪힘)을 이미 쓰는 three-mesh-bvh 로 먼저 시험함
- three-mesh-bvh 캡슐 충돌: 시험하고 넣지 않음. 떠 있는 게임에서 같은 길을 지금 걷기와 캡슐로 걸려 비교(헤드리스, 곧게 걷는 탐침)
  - 시험한 모양: 캡슐이 보이는 메시(건물 · 랜드마크 · 땅)에만 부딪히고 보이지 않는 걷는 면(`walk_stairs`)은 쓰지 않음. 둥근 발로 단을 타고 오르는 캡슐은 오르막에서 걸음이 35 ~ 45 % 더 들어 뺌. 남긴 것은 발 위 「턱 한계」만큼 띄운 캡슐과, 보이는 메시에 쏜 바닥 광선
  - 대우관 포디엄 계단: 길 29개(가운데 · 가장자리 · 비스듬히 · 막혀야 하는 길), 걸음 4 · 10 · 21 cm 에서 지금 걷기와 같은 결과
  - 계단 22곳의 끝에서 끝까지 109길: 지금 97, 캡슐 94 통과. 건물 현관 108곳의 286길: 175, 147 통과
  - 한 걸음 계산: 지금 0.10 ms, 캡슐 0.05 ms(데스크톱). 둘 다 한 프레임의 1 % 미만이라 근거가 되지 않음
  - 넣지 않은 까닭: 올라설 턱을 높이로 가를 수 없음. 지금 한 번에 올라서는 0.25 ~ 0.45 m 턱이 31곳(대부분 일반 건물 현관, 중앙값 0.34 m)인데 턱 한계 0.25 m 의 캡슐은 거기서 막힘. 한계를 0.35 m 로 올리면 대우관 테라스 담 위 화단(턱 0.3 m)에 올라서 담 너머로 1.9 m 떨어짐. 그래서 「걸어도 되는 면」 표시(지금의 걷는 면과 `stepBehind`)가 다시 필요함
  - 넣지 않은 까닭 둘: 얇은 장식 면도 벽이 됨(대우관 현관 아치를 가로지른 줄눈 띠에서 막힘). 모델의 장식을 충돌용으로 정리하는 일이 새로 생김
  - 캡슐이 나았던 것: 격자 훑기 23,138번에서 한 걸음에 1 m 넘게 내려선 것이 지금 53번, 캡슐 13번
  - 시험의 한계: 폰에서 손으로 걸어 보지 않음. 백주년기념관 테라스 계단은 빠짐. 현관은 1.5 m 격자
- 시험에서 찾은 결함: 대우관 현관 아치의 줄눈 띠와 현관 안의 풀, 연희관 앞 정원 남쪽 계단 양옆 석축에 걷는 사람이 묻힘(이슈 #236 · #237)
- 격자 훑기: 구역을 격자로 나눠 칸마다 여덟 방향으로 걸리고, 두 걷기의 끝 자리 · 높이를 비교하는 방법. 걷는 땅과 보이는 면이 어긋난 곳을 찾는 데 쓸 만하지만 도구는 저장소에 넣지 않음
- 다시 볼 때: VR 이나 고사양 데스크톱판을 따로 만든다면 웹판을 옮기지 말고 GLB 와 `campus.json` 을 읽는 별도 클라이언트로

## 에셋 파이프라인 (다시 빌드하기)

```bash
python3 -m venv .venv && .venv/bin/pip install numpy scipy shapely pillow
python3 tools/fetch_polyhaven.py textures 1k <이름…>   # CC0 텍스처/모델/HDRI 내려받기 (assets_src/)
.venv/bin/python tools/fetch_terrain.py near && .venv/bin/python tools/fetch_terrain.py far   # Copernicus GLO-30 (data/raw/copernicus/, git 밖)
.venv/bin/python tools/build_campus.py            # OSM + 지형 -> data/campus.json, 지형 bin, 스플랫맵
.venv/bin/python tools/make_textures.py           # 잎 아틀라스, 은행잎 · 벚꽃잎 타일, 간판, 정문 현판, 정문 밖 동네 아틀라스 · 연세로 가게 줄의 벽 · 연세로 간판 · 로터리 방향 표지 · 백주년기념관 · 대우관 현수막
.venv/bin/python tools/make_shrub_textures.py     # 관목 · 꽃의 겉면과 잔가지 아틀라스 (먼저 fetch_polyhaven.py models 2k periwinkle_plant)
.venv/bin/python tools/prepare_web_textures.py    # PBR 텍스처 -> web/public
blender -b --factory-startup --python blender/build.py            # 모든 GLB 빌드
blender -b --factory-startup --python blender/build.py -- blend   # + 편집용 assets_src/yonsei1997_campus.blend
blender -b --factory-startup --python blender/sky_bake.py         # 하늘 텍스처, 태양 방향, 해를 지운 환경광
node tools/bake_sun_shadows.mjs <포트>   # (web 에서 npx vite 를 띄운 뒤) 폰용 구운 해 그림자 · 걷는 면 높이
.venv/bin/python tools/first_textures.py  # 시작 전에 받는 해 그림자 · 환경광의 사본 (해 그림자를 구우면 함께 돎, sky_bake.py 뒤에는 손으로)
node tools/far_cells.mjs <포트>          # 작은 텍스처 모드(4 GB 아이폰)가 받는 칸의 먼 대역 모델 (건물 · 랜드마크 GLB 뒤에)
python tools/lite_textures.py            # 작은 텍스처 모드 · 폰의 KTX2 텍스처 (PBR · 잎 · 간판 · 하늘을 고친 뒤, mobile_textures.py 다음)
python3 tools/fetch_mocap.py                                      # 사람 리그의 모션 캡처 원본 (assets_src/mocap/, 33 MB)
blender -b --factory-startup --python blender/characters.py       # 사람 17명 + 리그 2개 (assets_src/quaternius/ · assets_src/mocap/ 필요)
blender -b --factory-startup --python blender/characters.py -- hoops   # 농구 시합의 동작 클립 파일 둘(hoops-*.glb)만
blender -b --factory-startup --python blender/build.py -- statues   # 청동 조각상의 원형 → 메시 · 텍스처 (assets_src/blender-human-base-meshes/ 필요, 출처.txt)
```

- `blender/build.py` 에 `buildings statues landmarks road town veg shrubs props cars scooters polyhaven` 을 인자로 주면 그 부분만 다시 빌드합니다(`statues`: 청동 조각상의 원형을 빚어 메시와 텍스처로 구움, 하나에 2 ~ 4분, `statues oesol` 처럼 이름을 주면 그것만. `landmarks` 는 구운 메시를 읽기만 하니 원형을 고쳤으면 `statues` → `landmarks`, `town`: 정문 밖 `campus_town_ground.glb`(걷는 둑 · 섬) · `campus_town.glb`(집 · 큰 건물 · 간판 · 굴다리)와 시내버스 `props/bus.glb`, `shrubs`: 나무를 빼고 관목만, `cars`: 다른 소품을 빼고 차만). `noao` 를 더하면 베이크를 건너뜁니다.
- 순서가 있습니다: 일반 건물과 랜드마크는 서로의 그림자를 상대의 마지막 GLB 에서 읽어 굽습니다. 한쪽을 크게 바꿨으면 `landmarks` → `buildings` → `landmarks` 로 돕니다. 그림자를 지거나 걷는 면이 바뀌면 마지막에 `bake_sun_shadows.mjs`.
- `bake_sun_shadows.mjs` 는 Playwright 의 Chromium 이 필요합니다(`npx playwright install chromium`).
- GLB 의 Draco 압축은 Blender 가 아니라 `tools/draco_glb.mjs`(glTF-Transform)가 합니다. `blender/common.py` 의 `export_glb` 가 압축 없이 쓰고 이 도구를 부르니, 빌드 전에 `cd web && npm install` 이 필요합니다. 같은 양자화에서 gzip 뒤 크기가 Blender 의 것보다 약 5분의 1 작고, 양자화 비트와 그 까닭은 도구 머리말에 있습니다.
- `campus_buildings.glb` · `campus_landmarks.glb` 는 `export_glb` 가 쓴 뒤 `tools/split_glb.mjs` 가 160 m 칸 파일로 나눕니다(`web/public/assets/models/campus/`, git 밖). `walk_stairs` · `walk_over`만 다시 압축하고 나머지는 Draco 바이트를 그대로 옮깁니다. Vite도 띄울 때 칸이 두 GLB · `campus.json` · 분할 도구보다 오래되었으면 다시 나누니(GitHub Actions 도 이 길), 손으로 돌릴 일은 없습니다. 통 GLB 는 Blender 의 굽기 · 도구가 읽으려고 그대로 두되 배포하지 않습니다(`vite.config.js`).

## 소개 영상

`tools/trailer/` 는 게임 화면을 한 프레임씩 렌더링해 65초 영상(1920×1080, 30fps)을 만듭니다.
버드 아이뷰로 날다가 백양로로 내려가 걷고, 독수리상과 언더우드 동상을 둘러본 뒤 언더우드관 정원 위로 물러나며 끝납니다.

```bash
python3 tools/trailer/frame_server.py /tmp/frames-dir/frames &   # 프레임 받는 로컬 서버 (127.0.0.1:8765)
# npm run dev 로 띄운 게임의 브라우저 콘솔에 tools/trailer/record.js 를 붙여 넣고 끝날 때까지 기다림
python3 tools/trailer/make_video.py /tmp/frames-dir trailer/campus1997_trailer.mp4   # 자막을 넣어 MP4로
```

활천대 생일 영상(약 40초)은 `reference/활천대_공사전_연세대블로그.jpg` 에서 같은 카메라의 게임 화면으로 번지듯 바뀐 뒤 `birthday.js` 의 장면을 찍습니다.
던지는 순간은 게임 시간을 늦춰 슬로 모션으로 찍고, 소리(분수 · 물보라 · 오르골 「생일 축하합니다」)는 합성합니다.

```bash
node tools/trailer/birthday.mjs /tmp/bday --port 5197                    # (web 에서 npx vite 를 띄운 뒤) 게임 프레임
python3 tools/trailer/birthday_video.py /tmp/bday trailer/birthday.mp4   # 사진 → 게임 전환, 자막, 소리
```

게임 소개 영상(약 7분: 신촌 로터리에서 상대신관까지의 비행, 네 계절, 연세로의 가게, 주인공 열세 명, 사진과 게임, 추억 카드 · 쪽지 · 미니 게임, 폰 화면, 참고 자료 · 출처)과 90초 짧은 판은
`tools/trailer/intro*` 가 만듭니다. 순서와 점검할 것은 [`intro-video` 스킬](.claude/skills/intro-video/SKILL.md)에 있습니다(Claude Code `/intro-video`, Codex `$intro-video`).

```bash
cd web && npx vite build --outDir /tmp/intro/dist --emptyOutDir && npx vite preview --outDir /tmp/intro/dist --port 5231   # 빌드한 사본
node tools/trailer/intro.mjs /tmp/intro/take                                  # 장면마다 프레임 (intro_segments.js)
node tools/trailer/intro_audio.mjs /tmp/intro/take                            # 게임의 소리(응원가 · 바람 · 분수)
.venv/bin/python tools/trailer/intro_video.py /tmp/intro/take trailer/intro.mp4   # 잇기 · 배경 음악 · MP4
.venv/bin/python tools/trailer/intro_video.py /tmp/intro/take trailer/intro_short.mp4 --short   # 같은 프레임으로 짧은 판
```

## 커밋과 이슈

커밋 메시지 · 이슈 댓글 규칙은 [`CLAUDE.md`](CLAUDE.md) 에 있습니다.
