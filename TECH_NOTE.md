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
| `blender/landmarks/` | 손으로 만든 건물 · 계단 · 옹벽. 구역마다 파일 하나(`central` · `aud_cent` · `stone_halls` · `yeonhui_daewoo` · `eng` · `med_east` · `north` · `grounds`)와 공용 `kit.py` |
| `tools/` | 자료 내려받기, 캠퍼스 데이터 빌드, 텍스처 만들기, 그림자 베이크, 소개 영상 |
| `data/` | 중간 데이터(지형 npy, 원본 OSM) |
| `assets_src/` | 내려받은 원본 텍스처 · HDRI · 캐릭터 팩 |
| `reference/` | 1997년 사진과 고증 문서 |
| `docs/` | README · 고증 문서에 쓰는 캡처 · 비교 사진 (모두 지금 게임 화면, 옛 화면은 새 소식에만) |
| `docs/compare/` | README 「사진과 비교」의 사진(`<이름>_photo.jpg`)과 같은 자리의 게임 화면(`<이름>_game.jpg`), 표의 왼쪽 · 오른쪽 칸에 하나씩 |
| `docs/game/` | README 맨 위 그림과 「게임 화면」의 캡처 |
| `docs/screenshots/` | `reference/고증.md` 가 가리키는 대상 가운데 `docs/compare/` 에 짝이 없는 것의 게임 화면 |
| `docs/reference/` | 고증 문서의 측정 그림(단면, 중심선 오차 막대) |

### 모듈 (`web/src/`)

| 파일 | 역할 |
|---|---|
| `main.js` | 로딩, 렌더러 · 조명 · 장면 구성, 제목 화면 · 메뉴 · 키, 프레임 루프. 아래 네 모듈에는 `host`(장면 · 사람 · 창과 산책의 상태를 읽는 함수)를 건넴 |
| `parked.js` | 관목 · 소품 · 세운 차를 인스턴스로 놓고(차는 먼 모델 셋까지), 걷는 사람이 비켜 가는 것(건물 외곽선 · 소품 · 차 · 나무 · 동상)을 `Colliders` 에 넣음 |
| `ways.js` · `streetlife.js` | 사람과 차. `ways.js`: 세운 차를 피하는 걷는 줄, 벤치와 전화 줄에 누가 있나, 칸을 끼운 차의 고리 차로. 씨앗 난수를 뽑는 차례가 곧 캠퍼스의 모습. three.js 없음(`npm test`). `streetlife.js`: 그것으로 군중 · 연세로의 군중 · 가방 · 차 · 스쿠터를 장면에 넣음 |
| `lateparts.js` | 로딩 화면 뒤에 오는 것: 건물 칸(가까운 것부터), 큰 텍스처, 동네(`campus_town.glb`), 작은 텍스처 모드에서 동네를 들이고 내기 |
| `doors.js` · `indoors.js` | 실내. `doors.js`: 문의 자리, 쪽지가 어느 실내의 것인지(`Doors.zoneOf`), 실내 종류의 표(`INDOOR_KINDS`). three.js 없음(`npm test`). `indoors.js`: 묻기 · 들어가기 · 나오기 · 층 바꾸기 · 메뉴의 실내 단추 |
| `minigames.js` | 미니 게임 등록부: 게임마다 코드를 받는 때와 주는 것, 시작할 때 산책을 멈추고(실내 · 하늘 시점 · 열린 창에서 나옴) 끝나면 되돌리기, 단추 · 주소(`?game=`) · 기록 한 줄. 게임을 더하는 법은 파일 머리말 |
| `walkarea.js` · `hallwalls.js` · `plane.js` | 걷는 사람을 내려놓을 수 있는 땅(정문 밖은 열린 길만), 모델과 외곽선이 다른 건물의 걷기 벽, 평면의 셈. three.js 없음(`npm test`) |
| `noticeboard.js` | 학생회관 앞 게시판, 별관의 한일은행 판 |
| `localrecords.js` | 이 브라우저에 남기는 미니 게임 기록(열쇠 · 순서 · 개수만 게임이 줌). three.js 없음(`npm test`) |
| `materials.js` | 재질 라이브러리, 셰이더 패치(바람 · 베이크 · PCSS · 대기), 계절 |
| `terrain.js` | 근경 · 원경 지형, 원경 도시 · 숲, 하늘 돔 |
| `env.js` | 환경광 그림(무손실 WebP 로 받은 RGBE)을 읽어 PMREM 에 넘김 |
| `world.js` | GLB 로딩, 재질 바인딩, 정적 메시 병합, 인스턴싱, 나무 LOD(임포스터) |
| `grass.js` · `litter.js` | 카메라 주위의 풀, 계절별 떨어진 잎 |
| `shadows.js` · `bakedshadow.js` · `blobs.js` | 실시간 그림자 캐시, 구운 땅 그림자, 폰용 블롭 그림자 |
| `glassprobe.js` | 가까운 창과 가게 유리에 비치는 둘레(정육면체 그림) |
| `post.js` | 후처리: N8AO → TAA/SMAA → 블룸 → 1997 필름 → 출력 |
| `player.js` · `touch.js` | 걷기 · 카메라(등 뒤 3인칭, 눈높이 1인칭) · 충돌, 모바일 스틱 |
| `birdseye.js` | 캠퍼스 위로 날아가기 |
| `characters.js` · `motion.js` · `armpose.js` · `life.js` · `talk.js` | 사람 모델과 애니메이션, 팔 IK, 군중 · 차 · 현수막 · 초소, 말풍선 대사 |
| `town.js` | 정문 밖: 성산로 · 철둑 · 창천동 · 신촌 로터리 모델을 장면에 넣음, 성산로 · 연세로 · 로터리의 차와 시내버스, 신호등 |
| `carmesh.js` | 차 모형을 정점 색 메시 하나로 합침(정문 밖의 차, 멀리 있는 백양로의 차) |
| `hoops.js` · `ballpose.js` · `shootout.js` | 걷다가 줍는 농구공과 타이밍 슛, 농구 동작(슛 · 받기 · 줍기 · 패스), 1분 슛 게임. 처음 화면에서는 받지 않음 |
| `ballflight.js` | 농구공이 날아가는 길: 림 · 백보드에 부딪힘과 들어감(`stepShot`), 중력 · 공 반지름 · 림 · 백보드 치수. 농구 시합과 1분 슛 게임이 함께 씀(three.js 없음, `npm test`) |
| `pickup.js` · `pickuprules.js` · `hoopspose.js` | 농구 시합: 대강당 앞 농구장의 3 : 3 ~ 6 : 6 경기(선수 · 공 · 규칙 · 상대 AI · 옆에서 보는 카메라), three.js 없는 자료(선수 열둘의 포지션 · 능력치 · 슛을 놓는 때, 팀 짜기, 슛 확률), 시합에만 쓰는 클립과 그 위의 팔 IK(드리블 · 레이업 · 덩크 · 점프 · 뺏기 · 수비: 캐릭터 페이지도 씀). 게임을 열 때 받음 |
| `courtgame.js` · `courtgame.css` | 대강당 앞마당의 두 경기(농구 시합 · 족구)가 함께 쓰는 것: 팀 이름 · 색과 윗옷, 소리, 코트 좌표, 화면 글(외침 · 알림), 가상 스틱, 고르는 창 · 점수판 · 버튼의 모양 |
| `jokgu.js` · `jokgurules.js` · `jokgupose.js` · `jokgu.css` | 족구: 진행 · 입력 · 카메라, three.js 없는 규칙과 셈(공의 바운드 · 네트 · 판정 · 점수 · 컴퓨터의 선택: `npm test`), 발 · 머리의 동작(다리 IK)과 축구공 |
| `scooter.js` · `scooterrules.js` · `scooterroutes.js` · `scooterpose.js` · `scooter.css` | 스쿠터 태워주기: 진행 · 충돌 · 카메라 · 소리, three.js 없는 자료와 셈(스쿠터 셋의 성능 · 움직임 · 승차감 · 학점: `npm test`), 코스의 선(`tools/scooter_route.py` 가 씀), 두 사람이 앉는 자세. 게임을 열 때 받음 |
| `race.js` | 캠퍼스 달리기: 코스 다섯, 문 · 바닥 화살표 · 기록. 코스를 고를 때 받음 |
| `audio.js` | 소리: Web Audio 합성(바람 · 나뭇잎 · 새 · 분수 · 청송대 개울 · 차 · 발소리 · 농구공 · 물보라), 카메라가 듣는 자리 |
| `birthday.js` | 활천대 앞 생일 축하(두 학생, 들어 올려 분수로) |
| `wave.js` | 모두의 인사: 리그를 받을 때 팩의 인사 클립에서 왼팔을 새로 짬 |
| `water/fountain.js` · `water/brook.js` | 활천대 분수 물, 청송대 개울 · 못의 물(Ultra Water). 함께 쓰는 것은 `water/surface.js`(물결 시뮬레이션 · 바닥 빛무늬 · 공통 유니폼 · 떨어진 것의 물결 목록 · 보일 때만 셈)와 `water/ripples.js`(법선 · 프레넬 · 해의 반사와 반짝임의 GLSL 조각). 바닥 · 그림자 · 비친 모습은 저마다 |
| `ui.js` · `labels.js` · `places.js` · `news.js` · `notes.js` | 화면 UI, 건물 이름표, 추억 카드, 새 소식 |
| `people.js` | 캠퍼스 사람들 페이지(`people.html`): 사람 17명만 그리는 구경 화면. 농구 동작(슛 · 패스, 농구 시합의 드리블 ~ 블록, 골 · 승리 뒤의 주먹 불끈 · 박수 · 만세 점프 · 아쉬움)도 고를 수 있음 |
| `herozoom.js` | 제목 화면의 「크게 보기」: 고른 주인공 한 명을 창에 크게(누를 때 불러오고, 닫으면 렌더러를 버림) |
| `loading.js` | 첫 화면의 불러오기: 퍼센트 막대, 기다리는 동안의 삐삐 암호 · 캠퍼스 이야기 카드 |
| `memos.js` · `memos.css` | 캠퍼스 쪽지: 벽 · 말뚝의 포스트잇, 쓰기 · 읽기 · 목록 창, DoltHub 읽기와 Worker 쓰기 |
| `rank.js` · `rank.css` · `rankrules.js` | 미니 게임 전체 순위: 판의 기록 · 심장 박동 · 봉한 제출(`Run`), 결과 창의 순위 칸(`RankBox`), 브라우저와 Worker 가 함께 쓰는 판정(`judge`) |
| `courses.js` · `timetables.js` · `cheercharts.js` · `pace.js` | three.js 없는 게임 자료(달리기 코스, 시간표와 건물 사이 길이, 응원 박자표, 걷는 빠르기). Worker 도 읽음 |
| `rankwire.js` · `bytes.js` | 전체 순위에서 브라우저와 Worker 가 주고받는 형식(판 열쇠의 몸, 기록의 해시 사슬, 봉투 암호화, 순위표 쿼리)과 base64url · SHA-256. 두 쪽이 한 파일을 읽음 |
| `dolt.js` | DoltHub 공개 읽기(`doltQuery`), SQL 글 값(`sqlString`), 쪽지의 색 · 「3분 전」. Worker · `tools/news_db.mjs` 도 읽음 |
| `num.js` | 작은 셈: `clamp` · `lerp` · `wrapAngle` · `shuffle`, 부드러운 단계 셋(자르는 `smoothstep`, 자르지 않는 `smoothInside`, 구간을 받는 `smoothBetween`). three.js 없음(`npm test` 가 사본이 다시 생기는지도 봄). 판정인 `rankrules.js` 는 일부러 자기 것을 씀 |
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
- 머리와 얼굴은 팩의 것을 그대로 쓰지 않고 `characters.py` 「1997 heads」가 다시 만듭니다.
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
- 몸과 자세(고증 4.13): 팩의 몸을 그대로 쓰되 휴지 자세를 고칩니다(`characters.py` `relax_fingers`). 리그와 17명이 같은 값을 써서 클립이 그대로 맞습니다.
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
- 사람의 id 는 번호입니다(`p01` ~ `p17`, `blender/characters.py` `PEOPLE` 의 차례. 누가 누구인지는 고증 4.9의 표). 성별 · 교수 · 교직원은 `web/src/who.js` 가 압니다.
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
- 앉는 클립의 팔은 테이크의 것을 쓰지 않고 손목을 허벅지 위에 두도록 다시 풉니다(`mocap.py` `hands_on_lap` · `LAP`). 여자는 무릎을 모으고(`knees`), `sit-talk` 는 한 손만 손짓합니다(`lap` 의 `sides`, `arm_down`). 치마는 `characters.py` `cut_skirt` 가 허벅지에 붙는 일자로 재단하고 바지의 좌표(`_LEG`)를 적어 청으로 그립니다. 걸을 때 치마는 두 다리를 두른 한 통으로 움직입니다: 치마만의 뼈 넷(`skirt_tube`)을 게임이 프레임마다 앞선 허벅지 · 뒤에 남은 허벅지의 각으로 돌립니다(`characters.js` `skirtTube`).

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
  - 측정은 아래 「성능: 받는 순서 · 신촌 로터리의 몫」
- 건물 · 랜드마크는 칸으로 받습니다(`chunks.js`). 칸은 노드(건물 하나)의 가운데가 든 160 m 칸이고, 칸마다 재질 하나에 한 메시로 합칩니다. 서문 밖의 작은 집들(id 993200 ~ 993399)만 50 m 칸으로 따로 나눕니다(`split_glb.mjs` `houseCell`, 아래 「성능: 서문 밖의 집」).
  - 로딩 화면은 `base` 파일과 정문에서 250 m(`NEAR_R`) 안의 칸만 기다립니다. 그 칸에 있어도 300 m(`LATE_R`) 밖에만 있는 것의 텍스처는 기다리지 않습니다(아래 「성능: 시작 전에 받는 양」). `base` 에는 어디서 출발하든 있어야 할 것이 듭니다: 계단 · 객석의 걷는 면(나무 · 관목 · 소품 · 차를 그 위에 세움), 땅 재질의 둑 · 데크(`terrain_drape`: 풀잎과 연석이 그 위에 섬), 200 m 보다 넓은 것(노면 표시, 주차선, 의료원 서쪽).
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
- 4 GB 아이폰(2026-12-16, BrowserStack Live 의 실제 기기): 로딩 중 Safari 가 페이지를 닫고 다시 열며, 두 번째에는 「A problem repeatedly occurred」를 띄웠습니다. 원인은 둘이었고, 지금은 iPhone 12 · 13 이 로딩을 끝내고 걷습니다.
  - 고치기 전: iPhone 15 Pro(8 GB, iOS 17.1) 약 20초 · iPhone 15(6 GB, iOS 17.3) 약 30초에 끝까지 실림. iPhone 13(4 GB)은 iOS 15 · 18 모두 70 ~ 78 %(「그림자를 드리우는 중」 · 「필름을 끼우는 중」)에서 닫힘. iOS 버전이 아니라 램의 차이
  - 원인 1: 셰이더를 한꺼번에 컴파일(three 의 `compileAsync`, `KHR_parallel_shader_compile`)
    - iPhone 13(iOS 17.5)이 그 컴파일 뒤 몇 초 안에 WebGL 컨텍스트를 잃고 이어서 페이지가 닫힘: 로딩 80 % 에서(GPU 요청량 90 MB, 두 번 같은 자리), 로딩이 끝나고 5초 뒤(304 MB), 걷기 시작해 새 칸이 컴파일된 5.6초 뒤(334 MB). 다섯 번 모두
    - 몇 개씩 차례로 컴파일(`warmup.js` `compileInSlices`)하면 다른 것은 그대로 두고도 로딩을 끝내고 걸음. 세 번 모두
    - 그래서 아이폰 · 아이패드는 차례로 컴파일(`util.js` `SERIAL`, `warmup.js` `parallelCompile`). `&parallel` 은 전처럼. iPhone 15 의 로딩 시간은 그대로(약 35초, 기기 켜지는 시간 포함)
  - 원인 2: 메모리. 페이지의 메모리와 GPU 에 올린 것이 거의 같은 한도에 함께 잡힘
    - 측정(`&gpulog&skip=stream&hog=…`, 작은 텍스처 모드의 시작 화면): 더미 배열 +256 MB 까지 살고 +320 MB 사이에 닫힘, 더미 텍스처 +192 MB 까지 살고 +256 MB 에 닫힘(컨텍스트를 잃지 않고 페이지가 닫힘). 여유 약 250 MB
    - 보통 모드는 로딩을 끝내도 캠퍼스가 다 들어온 뒤 약 40초에 닫힘. 화면 폭 390 인 아이폰(12 · 13 과 6 GB 인 12 Pro · 13 Pro · 14)도 작은 텍스처 모드로 시작
    - 시작 화면의 카메라가 백양로를 3 m/s 로 올라가며 반경 안의 칸을 계속 받아 160초에 77개 중 52개가 쌓임. 그 화면에서 1 ~ 3분마다 닫혔음
    - 닫힌 순간의 GPU 요청량(`&gpulog`): 383 MB(칸 병합 중), 409 MB(칸이 다 들어온 뒤), 385 MB(둘러보기를 눌러 칸 다섯을 바꾸는 사이 동네가 들어옴), 413 MB(둘러보기 4분 반)
  - 넣은 것
    - 폰은 그림을 네 장씩(작은 텍스처 모드는 두 장씩) 차례로 풂(`materials.js` `TURNS`). 이것으로 iPhone 13(iOS 16.3)이 처음으로 로딩 화면을 넘김
    - 폰은 일 없는 Draco 디코더 워커를 끝냄(`world.js` `restDecoders`): 약 85 MB. 작은 텍스처 모드는 로딩 뒤 디코더를 하나만(`decodersAtOnce`)
    - 작은 텍스처 모드(`util.js` `LITE`: 닫힌 뒤에 다시 열린 페이지, 화면 폭 320 · 375 · 390 · 414 인 아이폰, `?lite`)
      - 텍스처 512 px, 벽 · 땅의 요철 · 거칠기 지도 256 px, 하늘과 해 그림자 지도 2048 px(`liteMax`)
      - GPU 에 올린 텍스처의 원본(`ImageBitmap`)을 닫음(`materials.js` `upload`): 쥔 원본 134 → 60 MB. 묶음의 원본, 타일 사본이 있는 것, 사람 텍스처와 해 그림자 지도는 남김(초상화처럼 따로 가진 WebGL 컨텍스트가 한 번 더 올림: 닫으면 초상화가 어둡게 나옴)
      - 보는 곳에서 250 m 안의 칸만 받고 330 m 밖의 칸은 치움(`chunks.js` `stream` 의 `reach` · `keep`, `_drop`)
      - 칸의 먼 대역 모델은 데스크톱 게임이 만든 것을 파일로 받음(`tools/far_cells.mjs` → `assets/models/far/`, `chunks.js` `liteFar`): 칸이 들어와 있지 않은 동안 1000 m 안의 것을 보임. 76칸 14 MB(위치 int16, 법선 int8, bake uint8: 데스크톱이 만드는 것은 24 MB). 두 GLB 의 sha1 이 맞을 때만 빌드가 내보냄(`vite.config.js` `farFresh`). 둘러보기의 버퍼 +4 ~ 10 MB
      - 텍스처는 GPU 압축 KTX2 사본으로(`tools/lite_textures.py`, `materials.js` `ktxCopy` · `compressedInto`): 색 · 거칠기 · 잎 · 간판은 ETC1S(아이폰에서 ETC2, 픽셀당 0.5 바이트, 알파가 있으면 1), 노멀 · 동상의 ORM · 땅 지도(`ground_*`) · 하늘은 UASTC(아이폰에서 ASTC 4×4, 1 바이트). 그림으로 올리면 4 바이트. 134장 10.4 MB, 작은 텍스처 모드가 줄이던 크기 그대로. 같은 텍스처 객체를 압축 텍스처로 바꿔(타일 사본 · 묶음이 그대로 쥠) 올린 뒤 8 px 이하의 단계만 남김(`letGoLevels`). 다시 올라가면(묶음 재료로 쓰고 `dispose`, 실내를 나옴) 그 작은 단계로 흐리게 그리고 파일을 다시 받아 채움(`refill`). 처음에는 단계를 다 놓아, iPhone 13 이 가을로 바꿀 때(`litter.js` 가 `ground_dry` 를 묶고 놓음) three 가 다시 올리다 오류를 내고 그리기를 멈췄음(헤드리스에서는 낙엽 타일이 먼저 와서 드러나지 않음). 사람 · 해 그림자 지도(`keep`)와 런타임에 그리는 캔버스(현수막 · 게시판)는 그대로
      - 나무 임포스터의 한 면 64 → 32 텍셀(`impostors.js` `CELL`): 54장 23 → 6 MB. 230 m 밖의 나무가 화면에서 80 픽셀쯤
      - 신촌 동네는 정문에서 북쪽으로 380 m 를 넘으면 치우고(`LITE_TOWN_KEEP`, 정점 27 MB), 300 m 안으로 오면 다시 받음
      - 칸의 정점 속성 가운데 위치 · 인덱스만 페이지에 남김(`chunks.js` `_lean`): 칸 141 MB 가운데 위치는 32 MB 이고, 법선 · uv · bake · edge · solid 는 GPU 만 읽음. 충돌 계산(BVH)은 위치만 씀
      - 걷기 · 비행을 내려놓는 자리의 칸은 하나씩 차례로(`serial`), 신촌 동네는 그 칸들이 다 들어온 뒤 정문에서 300 m 안일 때, 받는 동안 다른 칸은 기다림(`hold`)
    - 게임 중에 닫힌 페이지도 다음 로딩이 알아챔: 다 들어온 뒤에는 5초마다 기록을 쓰고(`loading.js` `beat`, `loaddiag.js` 의 `live`), 그 기록이 1분 안이면 작은 텍스처 모드로 넘어가며 안내를 띄움(`play_died`)
  - 지금(빌드 523cbf5f, 실제 기기, 2026-12-16)
    - iPhone 13(iOS 17.5): 로딩, 「날아서 둘러보기」 29곳을 끝까지(약 7분), 이어서 한 번 더, 걷기, 계절 5월 → 10월 → 4월. 닫히지 않음
    - iPhone SE 2022(iOS 15.4): 로딩, 「날아서 둘러보기」 29곳을 끝까지(약 6분 반)
    - 전(빌드 1698f93e): iPhone 13 이 둘러보기 16곳(4분 반)에서 닫힘. iPhone 12(iOS 17.0) · SE 2022 는 로딩과 걷기 1분까지 확인. iPhone 15(6 GB, 보통 모드): 로딩과 걷기 그대로
  - 헤드리스(아이폰 UA, 화면 390 × 700, `?gpulog`, 「날아서 둘러보기」 4분)의 GPU 요청량, 2026-12-16
    - 전: 시작 화면 305 MB(텍스처 225), 둘러보기 100초 424 MB · 120초 439 MB 로 계속 늘어남(텍스처 250 · 버퍼 179)
    - 후(KTX2 · 임포스터 · 동네 치우기 · 대역 모델): 시작 화면 205 MB(텍스처 122), 둘러보기 120초에 가장 많아 325 MB(텍스처 130 · 버퍼 189), 동네를 치운 뒤 282 ~ 297 MB
    - 헤드리스는 ETC1S 를 BC7(1 바이트)로 풀어, 아이폰(ETC2, 0.5 바이트)보다 텍스처가 큼
    - 남은 큰 것: 런타임에 그리는 캔버스 텍스처 29 MB(현수막 2048 폭 띠, 게시판 1600 × 900), 땅 지도 19 → 5 MB(압축 뒤), 후처리 버퍼 16 MB, 사람 얼굴 아틀라스 8 MB
  - 남은 것
    - 화면 폭 390 은 6 GB 기종도 작은 텍스처 모드가 됨(브라우저가 램을 알려 주지 않음). `?lite=0` 으로 보통 모드
    - 런타임 캔버스 텍스처(현수막 · 게시판)를 작은 텍스처 모드에서 작게, 칸을 치우는 거리 줄이기: 실제 기기에서 여유가 모자라면
  - 실제 기기에서 보는 법: `/device-test`(BrowserStack Automate 의 아이폰 · 안드로이드 · 윈도우, 진단 스위치와 화면의 진단 줄 읽는 법)
    - `&gpulog`: GPU 에 요청한 텍스처 · 버퍼 · 렌더버퍼의 양과 직전에 한 일(`gpulog.js`). 컨텍스트를 잃은 창, 닫힌 뒤 다음 로딩의 「닫히기 전」 줄에 보임
    - `skip=portraits,post,bitmaps,stream,late,parallel`: 하나씩 끄기. `hog=gpu|buf|cpu`: 더미 메모리를 6초마다 늘려 여유를 측정
  - 이 기계에서 Safari 의 엔진으로 열어 보기: Playwright 의 WebKit(`playwright install webkit`, 빠진 `libmanette` · `libhidapi` 는 `apt-get download` 로 받아 `LD_LIBRARY_PATH` 에). Linux 판은 그림을 Skia 로 풀고 GL 을 소프트웨어로 돌려, 로딩 중 절반 넘게 죽고(Skia 의 텍스처 해제) 메모리 값(약 7 GB)도 아이폰과 다름. JS · 워커 · 네트워크 쪽 오류를 보는 데만 씀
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
- 후처리(`post.js`): N8AO → TAA(서브픽셀 지터 · 깊이 재투영) 또는 SMAA → 두 단계 블룸 → 1997 필름 → AgX 톤매핑. 폰은 `RenderPass` 와, 필름 · 톤매핑을 한 번에 하는 전체 화면 패스 하나만(AO · MSAA 없음, 아래 「폰의 후처리」).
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
  - PBR 노멀 · 거칠기 맵은 512 px 사본(`nor_512.jpg` · `rough_512.jpg`, 기록 키 `<원본>@512`)도 있어 폰은 가장 작은 사본을 받습니다. 데스크톱도 이 512 사본을 먼저 보이고, 칸이 다 온 뒤 노멀 맵과 거칠기 맵 두 장(아스팔트 · 닳은 콘크리트)만 원본으로 바꿉니다(`smallCopy` · `lastUrl`, 아래 「성능: 시작 전에 받는 양 (2026-12-04)」 · 「성능: 데스크톱의 거칠기 맵 (2026-12-23)」)
- 텍스처 이미지는 `createImageBitmap` 으로 메인 스레드 밖에서 풉니다(`materials.js` `imageTexture`). `<img>` 는 WebGL 이 처음 올릴 때 메인 스레드에서 풀려, 첫 장면 전에 2.2 ~ 2.8 s 를 붙잡았습니다(이제 0.7 ~ 0.9 s). 폰의 줄이기도 `createImageBitmap` 의 `resize` 로 합니다. 비트맵은 WebGL 의 unpack 플래그를 받지 않아 뒤집기(`imageOrientation`) · 색 변환을 그 자리에서 정하고, 텍스처의 `flipY` 는 끕니다. Safari 17 · Firefox 98 전은 `TextureLoader` 그대로.
  - KTX2(Basis)는 재 보고 넣지 않았습니다(2026-11-19, PBR 24세트). ETC1S 는 최고 품질에서도 잔디 · 아스팔트 · 회반죽의 diff 가 PSNR 26 ~ 29 dB 로 뭉개지고 노멀은 JPG 의 1.7배, UASTC 는 JPG 의 2 ~ 3배라 받는 양이 늘어납니다. 폰은 2026-12-23 부터 잎 · 거칠기 · 간판 같은 종류만 KTX2 로 받습니다(아래 「성능: 폰의 압축 텍스처 (2026-12-23)」)
  - PBR 맵(2K와 폰용 1K)은 WebP 로 받습니다(2026-11-23). `tools/webp_textures.py` 가 JPG 를 만든 Poly Haven 원본(`assets_src/textures/`)에서, 원본에 대한 PSNR 이 JPG 이상인 가장 낮은 품질로 만들어 sha1 을 `tools/webp_sources.json` 에 적고, 빌드가 JPG 대신 내보냅니다(잎 PNG 와 같은 방식, JPG 가 바뀌면 JPG 로 되돌아감). 2K 24.0 → 16.8 MB, 1K 5.5 → 3.4 MB. JPG 를 다시 인코딩하면 같은 화질에서 줄지 않고, 원본이 없거나 JPG 가 원본에서 나오지 않은 16장(그린 나무껍질, JPG 가 이미 고운 거칠기 맵)은 JPG 그대로
  - 같은 화질의 AVIF 는 WebP 보다 6 %p 작을 뿐이라(2K −35 %, 1K −41 %) 못 푸는 브라우저의 되돌림 · 느린 풀기를 감수하지 않음
  - 구운 해 그림자 두 장은 무손실 WebP 가 원본입니다(`sun_shadow.webp` · `sun_ground.webp`, `tools/bake_sun_shadows.mjs` 가 바로 씀). PNG 보다 10 % 작고 값은 같아, 2027-01-02 부터 PNG 를 저장소에 두지 않습니다
  - 40 Mbps · RTT 40 ms 의 h2 서버에서 로딩 화면이 데스크톱 약 14.0 → 13.0 s, 폰 경로 12.4 → 11.7 s

### 성능: 정문 밖 · 신촌 로터리

2026-11-11. 헤드리스 Chromium(인텔 GPU, ANGLE Vulkan)에서 CPU를 4배 느리게 하고, 시점마다 60 프레임을 `record.step` 으로 넘기며 1픽셀을 읽어 GPU까지 끝낸 시간을 측정했습니다. 폰 경로는 `?touch`(960 × 432 px, 배율 1.5). 두 번씩 번갈아 측정한 중앙값이며, 다른 세션이 함께 돌아 프레임 시간은 ±30 % 흔들립니다. 실제 폰(Pixel)의 fps 는 아직 측정하지 못했습니다.

정문 밖 · 로터리가 더한 것(폰 경로, draw call · 삼각형 · GPU 시간):

| 시점 | 정문 밖 전 (45a5e52) | 로터리 전 (4689e2c) | 로터리 뒤 (ade09d1) |
|---|---|---|---|
| 정문에서 남쪽 | 30 · 33만 · 12.8 ms | 71 · 48만 · 15.4 ms | 99 · 66만 · 17.6 ms |
| 하늘에서 정문 위 | 30 · 31만 · 10.6 ms | 82 · 49만 · 10.9 ms | 107 · 72만 · 15.8 ms |
| 백양로 가운데 · 언더우드관 앞 | 1,228 · 568 call | 1,279 · 588 call | 1,274 · 592 call |

캠퍼스 안 시점에서는 정문 밖이 그려지지 않고(320 m 칸 메시가 시야 밖), CPU 쪽 일만 남아 있었습니다. 그것을 줄인 결과(한 프레임, CPU 4배):

| | 전 | 뒤 |
|---|---|---|
| 차 갱신, 언더우드관 앞 (폰 27대 · 데스크톱 67대) | 0.21 · 0.65 ms | 0.02 · 0.01 ms |
| 차 갱신, 정문 앞 (폰) | 0.26 ms | 0.06 ms |
| 연세로 사람 갱신, 언더우드관 앞 | 0.08 ms | 0 |
| 충돌 밀어내기 한 번, 정문 앞 · 언더우드관 앞 | 0.27 · 0.29 ms | 0.0007 · 0.004 ms |
| 언더우드관 앞 draw call (신호등) | 592 | 589 |

- 충돌: 칸 안 콜라이더가 정문 앞 175개(연세로 둘레 얇은 상자), 언더우드관 앞 1,181개(관목 · 나무) → 3개, 236개를 상자로 거른 뒤 몇 개. 충돌 상자 5,038 → 90개.
- 땅 조각 `terrain_south`: 정점 1.6만 · 삼각형 3.2만, draw call 하나(땅 재질, 시야 밖이면 빠짐), 파일 65 KB.
- `ground_splat_town.png`: 파일 32 KB, GPU 데스크톱 8.9 MB · 폰 5.5 MB(1008 × 1024로 줄임, 밉맵 포함).
- 구운 해 그림자에 정문 밖을 더한 뒤: GPU 17.1 → 21.2 MB(밉맵 포함), 파일 2.2 → 2.5 MB.
- 정문 밖 GLB: 0.59 MB(로터리 전) → 1.19 MB. 연세로 세로 간판 · 현수막: draw call +3, 삼각형 +1천.
- 같은 날 정문을 28 m 북쪽으로 옮기고 성산로를 열 차로로, 로터리에 정류장 · 서 있는 사람을 더한 뒤(폰 경로, 정문 y −412 m에서 남쪽): 125 call · 68만, 하늘에서 정문 위 103 call · 72만.
  정문 밖 사람은 폰 22명(걷는 6, 로터리 앞에 서 있는 16), 데스크톱 79명이고, 시점 190 m 안에서만 장면에 듭니다.
- 땅 셰이더가 읽는 텍스처: 폰 17 → 14개, 데스크톱 18 → 15개(로터리의 `uTSplat` 로 16개를 넘었었음). WebGL 2가 보장하는 것은 16개라, 16개만 주는 GPU(ANGLE D3D11 · Metal, GLES 안드로이드 다수)에서는 땅 셰이더가 컴파일되지 않을 수 있었습니다.
  - 잔디 · 흙 · 아스팔트 · 보도블록의 법선 넷(x, y만 읽음), 숲 바닥 색, 잔디 밝기를 GPU에서 세 장으로 묶음(`terrain.js` `groundPacks`, `materials.js` `packTextures`). 잔디 블레이드(`grass.js`) · 길가 잔디(`verge.js`)도 묶은 잔디 밝기를 읽음
  - 원본 이미지는 라이브러리 재질(잔디 · 흙 · 아스팔트 · 보도블록)이 함께 써서 GPU에 남으므로 묶은 장은 그 위에 더해짐: 법선은 원본의 절반(1024 px, 폰 512 px), GPU 데스크톱 +28 MB · 폰 +3 MB(밉맵 포함, 숲 바닥 원본 6 MB를 뺀 값)
  - 화면은 전과 같음(같은 카메라의 전 · 후 차이: 잔디 화면 평균 0.3, 99 % 3 / 255)
  - Windows(RTX 4090)에서 땅 · 길가 잔디 · 경계석 옆 잔디만 비고 보도블록 · 아스팔트 · 건물은 보인 제보가 이 모습과 맞습니다(그 셋이 같은 땅 셰이더를 씀).
  - 이 기계는 32장을 주어 넘어도 그려지므로, `tools/snapshots.mjs` 가 찍은 뒤 셰이더마다 텍스처 수를 세어 16장 이상이면 `texture units` 줄로 알립니다(2026-11-29). 지금은 데스크톱 땅 · `curb_lawn` 15장, 폰 14장이 가장 많습니다. `verge_lawn` 은 땅 지도를 읽지 않아(`VERGE_LAWN`) 13장 · 12장입니다. 다른 셰이더 편집이 쓴 줄을 바꿀 때는 `swapGlsl` 을 씁니다. 찾는 줄이 없으면 콘솔에 오류를 찍어 `npm run test:devices` 에서 걸립니다(그냥 `replace` 는 조용히 아무 일도 하지 않음).

### 성능: 로딩 · 게임 중 측정 (2026-11-27)

`vite build` 를 헤드리스 Chromium(Core Ultra 7 258V, ANGLE Vulkan, `KHR_parallel_shader_compile` 없음)으로 측정했습니다. 서버는 gzip 하는 h2 서버이고, 40 Mbps · RTT 40 ms와 800 Mbps · RTT 5 ms 둘입니다. 서비스 워커는 막았습니다. 게임 중 값은 정문 출발 자리, 1280 × 800입니다. GPU 시간과 실제 폰은 측정하지 않았습니다.

- 시작 버튼까지: 40 Mbps 13.7 s, 800 Mbps 9.5 s(폰 경로 8.2 s). 망이 빨라도 9.5 s 라 CPU 일이 큼(재방문은 서비스 워커가 받기를 없애므로 거의 이것).
- 시작 전에 받는 양: 39.2 MB(WebP 14.0, JPG 10.0, GLB 5.8, 칸 GLB 4.0, PNG 1.9, HDR 1.0, JSON 0.75)
  - 같은 날 줄인 것: 땅 지도 넷을 두 번 받던 것(`util.js` `sharedBlob`), 웹 `campus.json` 의 Blender 만 읽는 키(`BLENDER_ONLY`, gzip 1.03 → 0.61 MB). 41.0 → 39.2 MB
- 시작 전 메인 스레드를 50 ms 넘게 붙잡은 일의 합: 7.1 s(폰 경로 6.3 s). 가장 긴 것은 「가로등과 벤치」 ~ 「그림자」 단계의 3.2 s 한 덩이
- 로딩의 CPU 프로파일(800 Mbps, 한 번에 측정한 값):

| 일 | 시간 | 자리 |
|---|---|---|
| 첫 프레임에 셰이더 링크를 기다림(프로그램 137개) | 1.8 s | 첫 `render` 의 `onFirstUse`. 컴파일은 `texturesReady` 뒤에 시작 |
| 군중 · 길의 땅 높이를 광선으로 구함 | 0.65 s | `groundAt`, `Crowd` `calibrate` · `read` |
| 가방 끈을 사람마다 맞춤 | 0.6 s | `characters.js` `baggedGeometry`(`fitOf`, `slung`, `backpack`) |
| 텍스처 GPU 올리기 | 0.7 s | `texSubImage2D` |
| 차선의 궤적 | 0.39 s | `life.js` `setTracks` |
| 충돌 BVH | 0.36 s | `computeBoundsTree` |
| 현수막 글자 맞춤 | 0.33 s | `makeBanners` → `fitFont` |
| 정적 메시 합치기 | 0.35 s | `world.js` `mergeStatic` |

- 사람 모델 17개(`people/p*.glb`)는 Draco 가 아니라 시작 전에 gzip 3.5 MB. Draco(`tools/draco_glb.mjs` 설정)로는 한 명 207 → 80 KB
  - 같은 날 Draco 로 바꿈(법선 12비트): 시작 전에 받는 GLB 5.8 → 3.6 MB. `people.html` 의 전 · 후 화면 차이 평균 0.01 / 255, 코 측정(`nose_profile.py`)의 각 차이 0.6° 안

- 게임 중 한 프레임의 CPU: 11.5 ~ 12.5 ms(폰 경로 약 11 ms). 해상도를 1/16로 줄여도 같아서 픽셀 한계가 아님
  - 메인 패스 렌더 10.2 ms. 장면을 비우면 2.1 ms(그 가운데 행렬 갱신 1.6 ms), 건물 · 랜드마크만 숨기면 3.4 ms 빠짐
  - 행렬 갱신 1.2 ~ 2.0 ms: 정적인 것을 얼려도 0.08 ms 만 줄어듦. 대부분 사람의 뼈(1,178 ~ 4,650개)와 그 복제 장면
  - 같은 날 줄임(`life.js` `VIEW_PAD` · `frozenMW`, `world.js` `holdStill`): 정문 1.5 → 0.66 ms, 언더우드관 앞 2.1 ~ 2.7 → 1.2 ms, 광장 1.9 ~ 2.3 → 0.97 ms
    - three r170 의 `updateMatrixWorld` 는 `matrixWorldAutoUpdate = false` 여도 자식을 다 돌고 force 를 넘김(장면이 `matrixAutoUpdate` 라 매 프레임 force). 그래서 얼릴 객체는 자기 `updateMatrixWorld` 를 바꿈(위 「0.08 ms」는 이 때문)
    - 사람: 시야(그림자 몫 9 m 넓힘) 밖은 숨기고 믹서 · 행렬을 건너뜀. 70 m 밖은 행렬도 믹서처럼 두 프레임에 한 번, 45 m 밖에 앉은 사람은 한 번만. 마지막 갱신 자리에서 25 cm 넘게 옮겨졌으면 바로 갱신(그려지는 자리의 어긋남 6 cm 안)
    - 정적인 것: 칸의 두 묶음(`chunks.groups`)과 KitCuller 의 부품. 해 그림자 굽기 동안은 군중의 시야 판정을 끔
  - 그림자 맵(사람 · 차만 다시 그림) 0.6 ~ 1.0 ms, 차 0.5 ms, 군중 0.3 ~ 0.6 ms
- draw call · 삼각형(정문, 메인 패스): 1,380 call · 353만(폰 경로 1,390 · 300만)
  - 건물: draw 673 · 96만, 랜드마크: draw 309 · 76만. 그 가운데 400 m 밖이 건물 draw 536 · 68만, 랜드마크 draw 183 · 40만
  - 칸 메시 가운데 삼각형 500개 아래가 건물 769개 중 439개, 랜드마크 326개 중 170개
  - 400 m 밖의 정적 메시를 숨기면 draw 1,381 → 694, CPU 약 1.2 ms 줄어듦
  - 같은 날 먼 칸을 대역으로 바꿈(「렌더링」)
- 같은 날 로딩의 CPU 일을 줄임(800 Mbps, 세 번 번갈아 측정한 평균): 시작 버튼까지 8.78 → 8.35 s, 긴 작업의 합 6.84 → 6.29 s
  - `groundAt`: 땅 메시(가까운 격자 · 남북 조각)는 광선 대신 삼각형의 높이로(`terrain.js` `meshHeight`). 나무 · 군중의 길 · 차선의 높이는 전과 같음(차 1e-13 m)
  - 현수막 글자 맞춤(`life.js` `fitFont`): 2 px씩 줄이며 측정하던 것을, 한 번 측정한 폭으로 크기를 어림한 뒤 앞뒤만 측정하게 함(고르는 크기는 같음)
  - 잔디의 빛 보정(`grass.js` `calibrate`, 첫 프레임 0.78 s)은 꺼도 시작 버튼까지의 시간이 같았음: 첫 프레임의 GPU 대기에 묻혀 있음
  - 주차 차량: 60 m 밖 far2(442삼각형) 1,224대가 그려져 54만(데스크톱). 폰은 250 m 제한으로 15만
  - 같은 날 150 m 밖에 far3(far2 를 `hedges.js` `shrubFar2` 로 줄인 72 ~ 104삼각형, `parked.js` `CAR_FAR3`)를 둠: 정문 삼각형 277만 → 238만, 하늘 시점 300만 → 249만, draw call +39
- 같은 날 한 번 더(800 Mbps, 세 번 번갈아 측정한 평균): 시작 버튼까지 8.60 → 7.88 s, 긴 작업의 합 6.23 → 5.45 s, 가장 긴 덩이 2.48 → 1.98 s
  - 가방 맞춤(`bags.js` `baggedGeometry`, 0.72 s): 정문에서 120 m 안의 사람만 로딩에서, 나머지는 로딩 뒤 프레임마다 4 ms씩 가까운 사람부터(`Cast.lateBags` · `wearBag`, `streetlife.js` `wearBags`). `campusLoaded` 는 이것이 끝나야 참
  - 차선 궤적(`Path.setTracks`, 0.29 s): 미터마다의 값을 차가 처음 닿을 때 구함. 2 m 간격의 높이(`Path.hs`)는 차선끼리 같은 점을 한 번만 구함
  - 걷기의 벽 BVH(0.13 s): 광선이 경계 구에 닿거나 밀어내기 상자가 닿을 때 지음(`player.js` `lazyBVH`). 땅 메시 셋의 BVH(0.1 s)는 `bvh.worker.js` 에서 배열 사본으로 지어 받음(`bvhInWorker`). 워커 파일 gzip 36 KB
  - 칸의 정적 메시 합치기(`world.js` `mergeStatic`, 0.4 s 가운데 복사 · 행렬 0.26 s): 원점의 메시(칸 메시 582개 중 565개)는 복사 · 단위 행렬 곱 없이 법선만 단위 길이로(`placedGeometry`)
  - 같은지 본 것: 군중 252명(폰 99명)의 SkinnedMesh 속성 · 인덱스, `forest.items`, 차선 15개의 `tracks` · `hs` 해시가 전과 같음. 합친 메시 1,179개는 삼각형 집합이 같고 순서만 다름(벽 BVH 가 인덱스를 다시 늘어놓는 때가 늦어짐). 여섯 곳에서 6초씩 곧게 걸린 끝 자리가 같음
  - 남은 것: 텍스처 GPU 올리기(약 0.7 s, 받는 대로 따로따로), 주인공 초상(0.26 s, 시작 화면에 바로 보임), 동네 사람 30명(가방을 미룬 뒤 약 0.05 s라 그대로)
- 2026-11-28(같은 기계, IntelliJ 가 돌아 전날보다 1.5 s쯤 느림. 다섯 쌍을 번갈아, 두 쌍은 순서를 바꿔 측정): 시작 버튼까지 800 Mbps 9.36 → 8.71 s(모든 새 값이 모든 옛 값보다 빠름), 40 Mbps 12.62 → 12.17 s(세 쌍)
  - 텍스처 디코드를 워커로(`decode.worker.js`, `materials.js` `decode`): 페이지에서 `createImageBitmap(blob)` 은 blob 을 메인 스레드에서 읽어 들여서, 로딩의 긴 단계(4.3 ~ 6.2 s) 동안 받아 둔 이미지의 디코드가 멈췄다가 그 뒤에 끝났음. 「햇살을 고르는 중」(`texturesReady`)에서 0.33 s 를 기다리던 것이 0.11 s 로. 망을 거치지 않는 서비스 워커 재방문에서도 같은 자리에서 쉬어 망 탓이 아님을 확인. CPU 에서도 읽는 지도(`share`)와 워커가 안 뜨는 브라우저는 전처럼 페이지에서
  - 주인공 초상(`characters.js` `portraits`): 페이지가 쉬는 틈에 20 ms씩, 고른 사람 먼저. 빠른 망에서는 시작 버튼 뒤 2 s 안에 13장. `toBlob` 은 Chrome 이 PNG 인코딩을 메인 스레드의 쉬는 틈으로 미뤄 장마다 1.5 s 걸렸음(2026-12-01 부터는 PNG 없이 `createImageBitmap`: 위 「로딩」). 눈 깜박임의 시계(`windTime`)는 그릴 때만 0 으로(로딩 중에 그리던 때처럼 눈을 뜸). `campusLoaded` 는 초상까지 다 그려야 참
  - 같은지 본 것: 장면의 ImageBitmap 텍스처 133개의 픽셀 해시가 전과 같음, 초상 13장이 세 번 모두 전과 픽셀까지 같음
  - 텍스처 GPU 올리기(시작 전 125번, 0.58 ~ 0.92 s)는 줄이지 못함: 쉴 때만 올리고 나머지를 시작 버튼 뒤로 미뤄 봤더니 125개 가운데 118개를 첫 장면이 써서 첫 프레임으로 옮겨 갈 뿐(첫 프레임의 긴 작업 2.49 → 2.89 s). 줄이려면 첫 장면의 텍스처 수 · 크기를 줄여야 함
  - 서비스 워커 재방문(800 Mbps 서버)은 9.3 ~ 9.8 s 로 망에서 받는 것보다 빠르지 않았음: 1.0 ~ 2.5 s 에 주 스레드가 절반쯤 쉬며 캐시의 응답을 기다림. 느린 망에서만 이득
- 2026-11-28 폰(Pixel 10 Pro XL, Chrome 158)에서 위 세 번의 줄임을 한꺼번에 비교. 전은 지금 코드에서 그 세 커밋의 `web/src` 만 되돌린 빌드. 400 Mbps · RTT 5 ms 의 http/1.1 서버를 adb reverse 로, 캐시를 비우고 여섯 쌍을 번갈아(ABBA 순서) 측정
  - 시작 버튼까지 6.15 → 4.81 s(새 값 가운데 가장 느린 4.94 s 가 옛 값 가운데 가장 빠른 6.00 s 보다 빠름)
  - 시작 전 긴 작업의 합 4.14 → 3.04 s, 가장 긴 덩이 1.79 → 0.87 s, 시작 뒤 10 s 안의 긴 작업 1.37 → 1.00 s
  - 칸 · 가방 · 초상까지 다 받기(`campusLoaded`) 13.4 → 11.5 s
  - 폰이 같은 날 헤드리스 데스크톱(800 Mbps 8.7 s)보다 빠름. 시작 전에 받는 양 14 MB(워커가 받은 텍스처가 빠진 값: 아래 2026-11-28 절)
  - 폰 온도 28.6 → 32.6 °C 로 오르는 동안 쌍마다 차이가 같아 열의 몫은 작음
- 측정 스크립트는 남기지 않음. h2 서버와 프로파일의 방법은 위 「로딩 화면」 · 이 절의 조건대로 다시 만들 것

### 성능: 받는 양 · 게임 중 측정 (2026-11-28)

`vite build` 를 헤드리스 Chromium(1280 × 800, 폰 경로는 `?touch` 960 × 432)으로, 서비스 워커를 막고 측정했습니다. 받는 양은 요청마다 경로 · 바이트 · 시각을 적는 정적 서버(gzip)의 기록으로 셉니다. 페이지의 resource timing 에는 디코드 워커가 받는 텍스처가 빠지므로, 위 절의 「폰 시작 전 14 MB」는 적게 센 값입니다. GPU 시간과 실제 폰은 측정하지 않았습니다.

- 시작 버튼 전에 받는 양(전): 데스크톱 326건 · 37.8 MB, 폰 경로 320건 · 35.6 MB. 시작 뒤 데스크톱 29.8 MB(칸 12.8, 2K 텍스처 15.1), 폰 경로 16.8 MB
  - 시작 전 37.8 MB: WebP 14.0, JPG 10.0, 칸 GLB 4.7, 그 밖의 GLB 2.0, PNG 1.9, 사람 GLB 1.6, HDR 1.0, JSON 0.76, 글꼴 0.6, JS 0.6
  - 코드는 미니 게임 열 모듈이 이미 따로 받아져 더 쪼갤 것이 없음. 다른 계절의 잎, 250 m 밖의 칸, 2K 텍스처, 정문 밖 GLB 도 이미 늦게 받음
- 같은 날 줄인 것: 시작 전 37.8 → 34.6 MB, 폰 경로 35.6 → 32.5 MB
  - 관목의 겉면 텍스처(`hedge_*.jpg` 와 노멀 맵): WebP 로. `tools/make_shrub_textures.py` 가 JPG 를 저장한 그 그림에서, 그 그림에 대한 PSNR 이 JPG 이상인 가장 낮은 품질로 만듭니다(`webp_textures.py` `src_webp`, PBR 맵과 같은 규칙). 여름 한 벌 4.93 → 3.10 MB, 폰(색만) 1.85 → 0.97 MB. 다시 만든 JPG · 잎 PNG 는 바이트까지 전과 같음
  - 시작 화면 배경(`baekyangro_1997_pano.jpg`, 2100 px · 724 KB): 1400 px WebP 사본 179 KB(`_bg.webp`). 추억 카드는 원본 그대로
  - 학생회관 앞 게시판 사진 다섯 장(0.78 MB): 시작 버튼 뒤에 받아 한 번에 그림(`noticeboard.js` `makeBoard` `pin`). `campusLoaded` 는 이것까지 기다림
  - 첫 데이터 열네 파일(`campus.json`, 지형, `chunks.json`, `landmarks_base.glb`, HDR 등): `play.html` 의 preload 로 스크립트와 나란히 받음(`vite.config.js` `preload-first`). `campus.json` 요청이 0.37 → 0.19 s(localhost). 두 번 받는 파일 없음
  - 글꼴 CSS: woff 대체본 선언을 뺌(`woff2-only`). gzip 91 → 85 KB, 빌드의 woff 428개가 빠짐
  - `releases.json`: 낮은 우선순위로 받음(2026-12-01 부터는 DoltHub 의 날짜 목록만 낮은 우선순위로)
- 40 Mbps · RTT 40 ms 로 조인 서버(http/1.1)에서 시작 버튼까지: 평균 11.6 → 10.7 s(네 쌍을 번갈아, 한 쌍은 순서를 바꿈. 쌍마다 0.2 ~ 1.8 s 빠름). localhost 에서는 6.6 · 6.9 → 6.5 · 6.4 s 로 차이 없음
- 동상 텍스처: `blender/sculpt.py` 가 JPG 를 저장할 때 그 그림을 PNG 로도 남기고(`assets_src/statues/`, 저장소 밖), `tools/webp_textures.py` 가 그것으로 같은 화질의 WebP 를 만듭니다(`-- statues` 뒤에 돌림). 네 동상 3.17 → 2.02 MB, 시작 전(독수리 · 용재) 1.81 → 1.27 MB
  - JPG 에서 다시 인코딩해서는 PSNR 42 dB 에서 줄지 않았음. 다시 구운 JPG · 메시(`data/statues/*.npz`)는 바이트까지 전과 같음
  - 독수리상의 색 · ORM 맵은 WebP 가 JPG 의 화질(53.9 · 35.8 dB)에 닿지 못해 JPG 그대로
- 줄이지 못한 것
  - `sun_shadow.webp`(2.5 MB, 가장 큰 파일): 손실 q90 으로도 2.29 MB 이고 값이 20 / 255 까지 틀림
  - 환경광 HDR(gzip 1.0 MB)을 절반 크기로(0.28 MB): 하지 않음. 같은 카메라에서 그늘의 아스팔트가 3.5 / 255, 화면 전체가 1.5 / 255 밝아짐(절반을 1k 로 다시 키워 넣어도 같음: 밝은 점이 퍼져 PMREM 이 더 많이 잡음). 차 · 유리의 반사는 눈으로 구별되지 않음
- 실제 폰(Pixel 10 Pro XL, 세로, 캐시를 비우고)에서 서버 기록으로 센 시작 전 받는 양: 약 34 MB(시작 버튼을 0.25 s 마다 살펴 그 뒤 요청이 조금 섞임). 텍스처는 169장, RGBA8 · 밉맵으로 어림해 약 0.83 GB(1024 px 122장이 대부분, 2048 px 16장은 현수막의 좁은 띠)
- 게임 중 한 프레임의 CPU(출발 자리, 걷는 12 s 의 프로파일): 약 10.1 ms. draw 363 · 삼각형 112만(폰 경로 352 · 101만)
  - three.js: draw 제출 4.0 ms(`setProgram` 2.7 ms), 장면 순회 1.3 ms(객체 6,186개 중 보이는 것 1,492개), 행렬 0.9 ms, 그림자 맵 0.7 ms
  - 차(`Traffic.update`, 31대) 0.9 ms, 걷기 0.57 ms(벽 광선 40개 0.35 ms: 가까운 벽만 이미 추려 쏨), 군중 0.39 ms, 미니맵 0.25 ms, 소리 0.19 ms
- 같은 날 줄인 것
  - 가까운 땅(`terrain_near`, 한 메시 20.7만 삼각형): 320 m 타일 25개로 나눠 그림(`terrain.js` `tiled`). 출발 자리에서 카메라를 돌리면 시야에 드는 삼각형은 14 ~ 51 % 였음
    - 타일은 땅의 정점 버퍼를 함께 쓰고 자기 인덱스 · 상자 · 구를 가짐. 걷기 · 광선 · BVH · 해 그림자 굽기가 읽는 메시는 그대로이고 그리지 않음(BVH 가 그 인덱스의 순서를 바꾸므로 타일의 인덱스는 따로)
    - 폰 경로 삼각형: 출발 자리 100.5만 → 89.7만, 백양로 144.2만 → 134.2만, 도서관 앞 132.1만 → 121.4만, 언더우드관 앞 136.8만 → 123.5만. draw 는 8 ~ 12 늘어남. 200 m 타일은 삼각형이 1 ~ 3만 더 줄지만 draw 가 20 ~ 28 늘어 320 m 로 정함
    - 같은지 본 것: 타일의 삼각형 집합이 원래 인덱스와 같음. 같은 카메라의 전 · 후 화면 차이 평균 0.08 / 255. 구운 해 그림자의 어두운 텍셀 수(5,431,837) · 64 px 블록 평균 · 띄움 지도의 합이 전과 같음
  - 양면 반투명 재질(`net_mesh` · `fence_mesh`): three 는 뒷면 · 앞면으로 두 번 그리며 그때마다 재질의 `side` 를 바꿔 프로그램을 다시 찾음. 평평한 면이라 한 번만 그림(`materials.json` `sheet` → `forceSinglePass`). 골대 · 족구 네트 · 철망의 전 · 후 화면이 같음
  - 새(`birds.js`): 비둘기는 개체 색이 있고 까치는 없어서 한 재질을 번갈아 그릴 때마다 프로그램을 다시 찾음. 종마다 재질을 따로
  - 위 둘로 프레임마다의 프로그램 재조회 8 → 2번(남은 둘은 그림자 맵의 사람 · 차가 three 의 깊이 재질을 함께 쓰는 것)
  - 미니맵: 자리 3 cm · 방향 0.002 rad 안에서 그대로면 다시 그리지 않음
  - 차(`Traffic.update`): 예열 뒤에도 프레임마다 1.05 ~ 1.09 ms 였음. 줄 단위로 보면 바퀴 124개의 각도 설정(약 0.25 ms)과 차 31대 × 보행자 전부의 비교(약 0.13 ms)가 큼
    - 바퀴는 온전한 모델(25 m 안)일 때만 돌림. 보행자는 24 m 칸에 담아 차 둘레의 칸만 봄(`life.js` `walkerGrid`)
    - 0.71 ~ 0.77 ms. 칸으로 고른 보행자가 전부를 비교한 것과 같은지 1.5만 번 대조해 어긋남 없음
- 땅 타일화를 폰에서 측정(Pixel 10 Pro XL, 세로 592 × 1147, 타일화만 되돌린 빌드와 번갈아)
  - 세로 화면의 삼각형: 출발 자리 72.1만 → 56.3만, 백양로 82.1만 → 67.9만, 도서관 앞 81.8만 → 66.8만, 언더우드관 앞 110.9만 → 94.3만. draw +4 ~ 7
  - 식은 폰(32 ~ 36 °C)은 네 곳 모두 60 fps 상한. 장면을 한 프레임에 세 번 그리게 해 비교하면(20 ~ 27 fps, 전 4번 · 후 5번) 중앙값 +1.5 ~ 2.3 %
  - 달아오른 폰(43 °C, 평소 화면이 24 ~ 36 fps)에서 세 쌍: 도서관 앞 35.5 → 36.6 fps(세 번 모두 같은 쪽), 나머지 세 곳은 회마다 ±4 fps 흔들려 차이가 보이지 않음
  - 느려지지 않았고 이 폰에서는 이득도 측정 한계 안. 그래서 연석 · 잔디 턱(폰에서 합쳐 4.6만 삼각형)은 나누지 않음
- 해상도 배율(`renderer` 의 pixel ratio, 처음 `min(dpr, 1.5)`)
  - 헤드리스(내장 GPU) 2560 × 1440 · 배율 1.5: 12.7 fps, 배율 1.0 이면 26.1 fps. HQ 를 끄는 것은 +10 ~ 14 % 뿐(1080p 에서 41 → 43 fps)
  - 달아오른 폰: 백양로 배율 1.5 에서 28 ~ 41 fps, 1.0 에서 49 fps, 0.75 에서 60 fps. 식은 폰은 어느 배율이든 60 fps
  - 자동 조절(`autoscale.js`, 컴퓨터만): 걷는 중 2.5 s 창의 프레임 시간 중앙값이 두 번 이어 40 ms 를 넘으면 배율을 한 단계 내림(1.5 → 1.25 → 1.0 → 0.8). 다음 창이 10 % 넘게 빨라지지 않으면 되돌리고 그 뒤로는 건드리지 않음. 스스로 올리지는 않음(기준과 마지막 단계는 2026-12-23 에 바꿈: 아래 「컴퓨터의 자동 배율 기준」 절)
    - 헤드리스 2560 × 1440 · 1.5: 89 ms → 0.8 까지 내려 31 ms. 1280 × 800: 그대로. CPU 를 8배 느리게 한 1280 × 800: 한 번 내려 보고 되돌림
    - 폰은 꺼 둠: 달아오른 폰에서 기준 27 ms 로 시험하니 1.25 한 단계는 10 % 에 못 미쳐 되돌려짐. 폰은 1.0 으로 바로 가는 한 단계와 자기 기준이 있어야 함(다음 날 켬: 아래 절)
- 남은 것: 폰의 자동 배율, 텍스처 메모리(RGBA8 · 밉맵으로 어림해 데스크톱 약 1.2 GB, 폰 약 0.83 GB). 둘 다 아래 절

### 성능: 폰의 텍스처 메모리 · 자동 배율 (2026-11-29)

실제 폰(Pixel 10 Pro XL, 세로 395 × 765 CSS px, DPR 3.4)에 `vite build` 를 `adb reverse` 로 띄우고 CDP 로 측정했습니다. 텍스처 메모리는 WebGL 의 `texStorage2D` · `texImage2D` 를 감싸 게임 컨텍스트의 할당만 셉니다(RGBA8 · 밉맵 기준, 드라이버가 실제로 잡는 양은 모름). 시작 화면 초상화의 컨텍스트(`characters.js` `portraits`)는 다 그린 뒤 풀리므로 뺍니다.

- 폰의 텍스처(시작 뒤, 출발 자리): 822 → 626 MB. 헤드리스 `?touch` 815 → 629 MB
  - 전: PBR 23세트 69장 368 MB(색 · 노멀 · 거칠기 1024 px 각 5.3 MB), 잎 · 관목 PNG 1024 px 약 90 MB, 하늘 4096 × 1065 22 MB, 구운 해 그림자 20 MB, 땅 지도 19 MB
  - PBR 노멀 · 거칠기를 폰에서 512 px 로: 368 → 184 MB. 512 사본을 따로 만들어(`tools/mobile_textures.py`) 폰이 받는 양도 5.2 → 1.5 MB(WebP 46장)
  - 환경광을 만든 HDR(1024 × 512 half float)과 PMREM 의 블러 버퍼를 만든 뒤 놓음: 10 MB
- 화면 차이: 한 페이지에서 시간을 멈추고(`record.step(1e-6)`, SMAA) 텍스처만 512 로 바꿔 같은 카메라로 다시 찍음. 걷는 시점 여덟 곳, 폰의 화소 수(888 × 1720)
  - 거칠기: 평균 0.01 ~ 0.10 / 255
  - 노멀: 평균 0.01 ~ 0.26 / 255. 가장 다른 400 px 칸(가까운 나무줄기)도 눈으로 구별되지 않음
  - 색 맵: 0.25 ~ 0.88 / 255 이고 가까운 나무줄기에 네모난 얼룩이 생겨 1024 그대로
- 줄이지 않은 것: 잎 · 관목 아틀라스(가까이 보는 잎), 동상 맵(가까이 다가가 봄), 하늘(세로 화면에서 이미 화면보다 성김), 해 그림자 · 땅 지도(데이터)
- 폰의 자동 배율(`autoscale.js`): 1.5 → 1.0 한 단계. 창의 값은 위 10 % 를 뺀 프레임 시간의 평균이 28 ms(약 36 fps)를 두 번 이어 넘으면 내림. 다음 창이 10 % 넘게 빨라지지 않으면 되돌리고 그만둠
  - 중앙값을 쓰지 않는 까닭: 폰의 프레임은 화면의 박자(16.7 · 33.3 ms)로 와서 중앙값이 한 박자 또는 다음 박자 둘 중 하나가 됨
  - 같은 길(정문 안에서 백양로를 북쪽으로 50 s 걷기)을 번갈아: 38 ~ 39 °C 에서는 1.5 와 1.0 의 차이가 회마다의 흔들림(구간마다 37 ~ 57 fps) 안. 42 °C 에서 1.5 고정 39.6 fps, 1.0 고정 43.2 fps
  - 42 °C 에서 자동 두 번: 한 번은 34 ~ 36 fps 로 떨어진 곳에서 1.0 으로 내리고 다음 창이 28.0 → 24.8 ms 로 빨라져 남음. 한 번은 가장 느린 창이 27.4 ms 라 그대로. 기준을 20 ms 로 낮춘 시험 두 번은 20.5 → 17.4, 20.2 → 17.2 ms 로 내려 남음
  - 식은 폰은 어느 배율이든 60 fps 라 내리지 않음. 더 약한 폰에서는 재 보지 못함

### 성능: 받는 순서 · 신촌 로터리의 몫 (2026-12-03)

`vite build` 를 헤드리스 Chromium(1280 × 800, 폰 경로는 `?touch` 960 × 432, `KHR_parallel_shader_compile` 없음)으로, 서비스 워커를 막고 측정했습니다. 서버는 요청마다 경로 · 바이트 · 시각을 적는 정적 서버(gzip, http/1.1)이고, 느린 망은 40 Mbps · RTT 40 ms 로 조였습니다. 사용자의 Chrome 과 다른 세션이 함께 돌아 절대값은 회마다 1 ~ 3 s 흔들리므로 번갈아 측정한 쌍의 차이만 봅니다. 실제 폰, 병렬 컴파일이 되는 브라우저, GitHub Pages 의 h2 는 측정하지 않았습니다.

- 시작 전에 받는 양: 데스크톱 35.3 MB, 폰 경로 29.9 MB
  - 데스크톱: PBR 맵 8.5 MB(64장, 모두 1024 px), 칸 GLB 4.85, 잎 · 낙엽 아틀라스 4.35, 관목 겉면 3.14, 구운 해 그림자 2.8, 사람 1.8, 하늘 · 환경광 1.4, 땅 지도 1.4, 동상 1.27, 소품 · 차 1.12, 데이터 1.09, 코드 0.97, 나무 · 관목 GLB 0.84, 글꼴 0.63
  - 시작 버튼까지: localhost 3.6 s(폰 경로 3.3 s), 40 Mbps 9.1 ~ 9.4 s(폰 경로 7.8 ~ 8.8 s). 40 Mbps 에서는 약 7.2 s 에 마지막 바이트가 오고 그 뒤 CPU 일 1.9 s
- 받는 순서를 바꿈(위 「로딩 화면」): 전 · 후 빌드를 번갈아 측정
  - 40 Mbps 데스크톱 여섯 쌍: 쌍마다 0.3 ~ 2.3 s 빠름(중앙값 2.2 s, 예: 10.17 → 7.93 s). 「가로등」 단계 7.2 → 4.1 s, 컴파일의 시작 8.2 → 5.3 s
  - 40 Mbps 폰 경로 두 쌍: 10.9 → 9.2 s
  - 기계가 한가할 때 빌드 사본을 고쳐 본 시험: 데스크톱 9.1 ~ 9.4 → 8.2 ~ 8.3 s, 폰 경로 8.1 ~ 8.8 → 6.8 ~ 7.2 s
  - 조이지 않은 localhost 네 쌍: 9.64 ~ 9.88 → 9.50 ~ 9.75 s(같음), 가장 긴 작업 · rAF 공백도 같음
  - 따로 해 본 것: `prefetch` 의 낮은 우선순위만 없애기, 컴파일만 텍스처 앞으로 옮기기는 각각 차이가 없었음(나무 · 얼굴 텍스처가 끝에 오는 한 그 앞 단계가 시작하지 못함)
- 신촌 로터리 · 정문 밖(동네)의 몫
  - 시작 전: 파일 0.43 MB(`town_atlas.jpg` · `ground_splat_town.png` · `terrain_south.bin` · `campus_town_ground.glb`)와 `campus.json` 의 `town` 209 KB(gzip 638 KB 가운데), CPU 0.1 s 안쪽(`Street` 35 ms, 동네 사람). 크기가 정해진 격자 · 지도가 대부분이라 가게 줄이 정교해져도 늘지 않고, `town.blocks`(지도가 읽음) · 차선만 늚
  - `campus.json` 의 `town.paint` · `kerbs` · `rail` · `zebra`(gzip 92 KB)는 게임이 읽지 않음(Blender 만)
  - 시작 뒤: `campus_town.glb` gzip 1.66 MB(25만 삼각형, 재질 82개. 2026-11-29 의 1.18 MB 에서 2.00 MB 로)와 그 텍스처 3.26 MB 를 시작 버튼과 함께 한꺼번에 요청. 간판 PNG 아홉 장 2.73 MB 는 무손실 WebP 로 1.70 MB
  - 붙일 때(`town.js` `addTown`): 한 작업 56 ms. 텍스처를 기다리지 않고 셰이더를 미리 컴파일하지 않아, 남쪽을 처음 볼 때 프로그램 7개를 한 프레임에 링크(공백 90 ~ 120 ms)
  - 텍스처: 데스크톱 105 MB, 폰 경로 55 MB(RGBA8 · 밉맵 어림. `sign_yro97` 2048 × 2176 과 `sign_yonseiro` 2048² 이 각 21 ~ 23 MB)
  - 캠퍼스에서 남쪽을 볼 때(정문 앞, 백양로 가운데): 300 ~ 900 m 밖의 동네가 draw call 115 ~ 130개, 삼각형 21 ~ 25만(폰 경로 그 시점의 14 %). 동네에는 먼 거리 대역(`farlod.js`)이 없음
  - 캠퍼스 안에서 동네 메시 · 성산로의 차 · 동네 사람을 같은 자리에서 번갈아 켜고 꺼도 프레임 시간은 같음(6 ~ 7 ms)
- 게임 중(데스크톱, 일곱 시점): 모두 60 fps, 프레임 콜백 5 ~ 9 ms. 출발 자리 820 call · 226만 삼각형, 연세로 가운데에서 남쪽 126 call · 52만, 로터리 어귀 102 call · 38만
- 남은 것(이슈로 둠)
  - 데스크톱의 시작 전 5.4 MB: PBR 노멀 · 거칠기를 512 사본으로 시작해 뒤에 교체(3.3 MB), 관목 노멀 맵을 시작 뒤로(2.1 MB)
  - 출발 자리에서 먼 것: 용재 좌상(368 m)의 텍스처 0.5 MB, 500 m 밖에만 있는 종(목련 · 튤립나무 · 보라 철쭉 · 팬지 · 여름 화단)의 아틀라스
  - 동네: 간판 WebP, 붙이기 전에 텍스처 · 셰이더 준비, 칸으로 나눠 거리순으로 받고 먼 곳은 대역으로
  - 시작 전에 받는 양과 동네의 몫을 찍는 점검 도구(이번 서버 · 측정 스크립트는 남기지 않음: 위 조건대로 다시 만들 것)
  - 2026-12-04 에 칸으로 나누기를 뺀 넷을 함: 아래 절

### 성능: 시작 전에 받는 양 (2026-12-04)

점검 도구 `node tools/loadbudget.mjs` 가 빌드(없으면 임시 폴더에 `vite build`)를 헤드리스 Chromium 으로 데스크톱 · `?touch` 한 번씩 열어, 시작 버튼 전 · 뒤에 받은 바이트를 종류별로, 동네의 몫(로딩 화면이 기다리는 동네 파일, `campus.json` 의 `town`, `campus_town.glb` 와 그 메시가 보이는 텍스처)을 찍고 끝에 한 줄 요약을 냅니다. 서버는 도구 안의 정적 서버(gzip, http/1.1, 요청마다 바이트)이고 서비스 워커는 막습니다. 「전」은 시작 버튼이 켜지기 전에 요청한 파일입니다(버튼을 켜는 작업에서 요청하는 동네 · 칸은 「뒤」). `--json` 으로 남긴 결과를 `--prev` 로 주면 값마다 차이가 붙습니다. `--mbps 40 --rtt 40` 은 위 절의 느린 망(시간만 바뀜).

- 시작 전에 받는 양: 데스크톱 34.4 → 26.8 MB, 폰 경로 29.0 → 26.7 MB(같은 날 고치기 전 빌드와 비교)
  - PBR 노멀 · 거칠기: 데스크톱도 512 사본으로 시작해 칸이 다 온 뒤(`upgradeTextures`) 원본으로 바꿈(`util.js` `smallCopy`): 3.3 MB
  - 관목 겉면의 노멀 맵(데스크톱만 씀): 1 × 1 평평한 대역으로 시작해 같은 때 바꿈(`materials.js` `loadTex` `late`): 2.1 MB
  - 출발 자리(`campus.json` spawn)에서 300 m(`main.js` `LATE_R`) 밖에만 있는 것의 제 텍스처: 튤립나무 · 목련의 잎, 팬지 · 여름 화단 · 보라 철쭉의 겉면과 잎, 용재 좌상(재질 정의의 `at`)의 세 장: 2.2 MB. 1 × 1 대역(색 맵은 회색이고 비침: 잎 카드는 잘려 안 보임, 노멀 맵은 평평, 그 밖은 흰색)으로 시작해 같은 때 바꾸고, 그 나무의 임포스터를 다시 그림(`Forest.renderImpostorsOf`). 가까운 것이 함께 쓰는 재질 · 텍스처는 그대로(`farOnlyMaterials`, 다시 요청되면 바로 받음)
  - 재질 · 셰이더는 처음부터 같아, 첫 장면의 프로그램 115개 · 끝의 143개가 같음. 시작 직후 걷는 화면은 전 · 후 빌드가 평균 0.85 / 255 차이(사람 · 차)
- `campus.json`: `town` 의 Blender 만 읽는 키(`paint` · `kerbs` · `rail` · `zebra`)를 웹 사본에서 뺌(`build_campus.py` `BLENDER_ONLY_TOWN`): gzip 636 → 546 KB(town 207 → 117 KB)
- 동네(시작 뒤): 간판 아홉 장을 무손실 WebP 로(`webp_textures.py` `SIGNS`, 픽셀 같음): 동네 텍스처 3.26 → 2.28 MB. 붙이기 전에 텍스처를 기다리고 셰이더를 컴파일해, 남쪽을 처음 볼 때 링크하던 프로그램 7 → 0개, 그 프레임의 공백 124 ~ 157 → 27 ~ 28 ms(정문에서 남쪽으로 돌아섬, 두 번씩)
  - 폰: 1024 px 를 넘는 간판 그림 셋(`sign_yonseiro` · `sign_yro97` · `lane97`)에 1024 사본(`mobile_textures.py`, 면적 평균으로 줄인 PNG 와 그 무손실 WebP). 폰이 2048 px 로 받아 1024 로 줄이던 1.15 → 0.46 MB, `?touch` 의 동네 텍스처 1.58 MB. LANCZOS 로 줄이면 획 둘레의 물결 때문에 무손실 사본이 원본보다 컸음(`sign_yro97` 179 → 290 KB)
- 시간: 기계가 바빠(부하 평균 13) 같은 빌드도 시작 버튼까지 3.5 ~ 8.9 s 로 흔들려, 이번에는 시간 차이를 말하지 않음
- 동네를 칸으로(#287): 두 길을 시험하고 넣지 않음
  - 파일을 칸마다: Blender 가 내보내기 전에 메시를 160 m 칸으로 자르고(면의 가운데로) `split_glb.mjs` 로 나눔. Draco 프리미티브 169 → 512개, `campus_town.glb` gzip 1.66 → 1.93 MB, 칸 파일 합 1.99 MB(+20 %). 동네는 시작 뒤에 받는 2 MB 라 거리순으로 받는 이득보다 큼
  - 파일은 하나로 두고 게임에서 칸으로 묶어 먼 칸만 대역(`farlod.js` `cellStandIn`, 칸 경계를 넘는 메시는 삼각형으로 자름): 정문 · 백양로 가운데 · 연세로 가운데 · 로터리 어귀에서 남쪽을 보며 동네의 몫(draw call · 삼각형)을 셈(동네를 끄고 켠 차이, 데스크톱)

    | 칸 | 정문 | 백양로 가운데 | 연세로 가운데 | 로터리 어귀 |
    |---|---|---|---|---|
    | 전 | 106 call · 23.0만 | 118 · 24.0만 | 63 · 18.9만 | 38 · 12.9만 |
    | 160 m | 172 · 19.1만 | 158 · 16.9만 | 108 · 11.9만 | 59 · 5.7만 |
    | 320 m | 120 · 21.7만 | 128 · 21.6만 | 71 · 15.8만 | 42 · 9.4만 |

  - 까닭: 동네의 draw call 은 대부분 재질마다 한 번(정문에서 약 60개 재질이 한 번씩: 랜드마크 · 연세로 앞면의 PBR 벽 `yro_*` · 차양 · 간판, 그 밖에 둑 13 · 집 아틀라스 `town_far` 12 · `solid` 9 · 연석 7). 칸으로 자르면 FAR_IN(420 m) 안의 칸에서 재질 × 칸만큼 늘어 먼 칸의 대역이 줄인 것보다 많음. 데스크톱 프레임 시간은 전에도 동네를 켜고 꺼도 같았음(위 절)
  - 다시 할 때: 먼저 연세로 앞면 · 랜드마크의 재질을 줄이고(벽을 한 아틀라스로 등), 폰에서 동네의 몫을 측정한 뒤에. 파일 나누기는 동네가 지금보다 크게 늘 때
  - 그 뒤 재질 줄이기(2026-12-04): 같은 텍스처의 재질을 묶어 정문의 동네 draw call 114 → 89(위 「건물 · 랜드마크」 절). 남은 것은 간판 아틀라스 여덟 장 · 창유리 다섯 · 집 아틀라스 `town_far` 12 칸 · `solid` 9 · 연석 7
  - 폰에서 측정한 동네의 몫과 칸 · 대역을 넣지 않기로 한 결론: 아래 절

### 성능: 폰에서 동네의 몫 (2026-12-04)

실제 폰(Pixel 10 Pro XL, 세로 395 × 765 CSS px)에 `vite build` 를 `adb reverse` 로 띄우고 CDP 로 측정했습니다. 한 페이지에서 시점마다 동네를 세 상태로 번갈아 두고(켬 → GLB 끔 → 모두 끔 → 모두 끔 → GLB 끔 → 켬), 상태마다 2.5 s 기다린 뒤 6 s 동안 rAF 간격, 그 프레임의 rAF 콜백 JS 시간, 프레임마다 합한 `renderer.info` 를 셌습니다. 자동 배율은 멈추고 배율을 고정했습니다. 표의 값은 같은 상태 두 구간의 평균입니다.

- GLB 끔: `campus_town.glb`(합친 `town` 무리)만 숨김. 모두 끔: 그 밖의 `town*`(둑 · 신호등 · 보행 신호등), 성산로 · 연세로의 차, 동네 사람까지 숨김
- 시점(걷는 화면, 모두 남쪽을 봄): 정문 안 (−108, −380), 백양로 가운데 (−35, −133), 연세로 가운데 (−93, −700), 로터리 어귀 (−97, −925)

배율 1.5, 31 ~ 33 °C(fps · draw call · 삼각형 · 프레임 JS):

| 시점 | 켬 | GLB 끔 | 모두 끔 |
|---|---|---|---|
| 정문 | 60 · 192 · 65만 · 7.7 ms | 60 · 128 · 46만 · 6.9 ms | 60 · 114 · 44만 · 6.5 ms |
| 백양로 가운데 | 60 · 444 · 109만 · 9.9 ms | 60 · 372 · 87만 · 8.9 ms | 60 · 344 · 85만 · 8.6 ms |
| 연세로 가운데 | 60 · 96 · 42만 · 6.1 ms | 60 · 42 · 22만 · 5.2 ms | 60 · 34 · 21만 · 4.8 ms |
| 로터리 어귀 | 60 · 76 · 37만 · 6.4 ms | 60 · 48 · 23만 · 6.0 ms | 60 · 28 · 18만 · 4.8 ms |

- 뜨거운 폰(41 °C, 배율 1.5): 배율 3.4 로 세워 두어 데운 뒤 측정
  - 정문: 60 fps, JS 10.8 · 9.0 · 8.7 ms(켬 · GLB 끔 · 모두 끔)
  - 백양로 가운데: 60 fps, JS 9.7 · 10.3 · 9.9 ms(차이가 흔들림 안)
  - 백양로 가운데에서 정문 쪽으로 15 s 걷기, 켬 · GLB 끔 세 번씩: 모두 60 fps, JS 10.7 · 9.9 ms
- 배율 3.0(화소 네 배, 33 ~ 34 °C): 정문 39.0 · 41.3 · 39.1 fps, 백양로 가운데 25.1 · 23.8 · 23.9 fps. 동네를 꺼도 빨라지지 않음(차이는 회마다의 흔들림 안)
- 프레임마다 1 px 을 읽어 GPU 를 기다린 시간(`record.step` 뒤 `readPixels`)은 정문 38 · 31 ms, 백양로 가운데 50 · 47 ms(켬 · GLB 끔). 같은 시점이 60 fps 로 도는 것과 맞지 않아(기다리는 사이 GPU 가 쉬어 클록이 내려간 것으로 봄) 이 값으로는 몫을 말하지 않음
- 결론: 캠퍼스에서 남쪽을 볼 때 동네 GLB 의 몫은 draw call 65 ~ 75개 · 삼각형 20만 남짓 · 프레임 JS 0.5 ~ 1.9 ms 이고, fps 에는 식은 폰 · 뜨거운 폰 · 화소 네 배 어디서도 드러나지 않음. 칸 · 대역은 넣지 않음(칸으로 자르면 draw call 이 늘어남: 위 절)
- 다시 볼 때: 동네가 지금보다 크게 늘거나(삼각형 · 재질), 폰에서 남쪽을 볼 때 느려진다는 제보가 있을 때. 그때도 칸보다 재질 줄이기가 먼저이고, 대역은 칸마다가 아니라 먼 동네 전체를 draw call 몇 개로 그리는 길을 먼저 봄

### 성능: 서문 밖의 집 (2027-01-01)

서문 밖 골목과 성산로 남쪽에 집 86채를 더하기 전(`f0a05437`)과 후(`2bbad3ea`), 그 뒤 남쪽 집을 120채(골목 34 · 남쪽 86)로 늘리고 줄이는 방법을 넣은 지금을 비교했습니다. `vite build` 를 헤드리스 Chromium(내장 GPU Intel Arc 130V / 140V)으로, 서비스 워커를 막고 측정했습니다.

받는 양과 메모리(`tools/loadbudget.mjs`, `tools/device_limits.mjs`):

| | 전 | 후 | 지금 |
|---|---|---|---|
| 시작 전에 받는 양, 데스크톱 · 폰 | 27.27 · 27.67 MB | 27.45 · 27.84 MB | 27.72 · 28.15 MB |
| 시작 뒤에 받는 양, 데스크톱 · 폰 | 39.73 · 26.06 MB | 41.03 · 27.36 MB | 41.21 · 27.52 MB |
| 시작 버튼까지, 데스크톱 · 폰(한 번씩) | 9.1 · 8.8 s | 10.6 · 9.4 s | 8.7 · 8.1 s |
| GPU 메모리 요청의 최대, 안드로이드(한도 850) | 765 MB | 764 MB | 764 MB |
| GPU 메모리 요청의 최대, 윈도우(한도 2330) | 2073 MB | 2132 MB | 2078 MB |

- 시작 버튼까지의 시간은 회마다 1 ~ 2 s 흔들려 차이를 말하지 않음. 윈도우의 메모리는 텍스처를 바꾸는 때와 겹치는지에 따라 회마다 50 MB 안팎 다름
- 걷는 화면(1280 × 800, 자리마다 rAF 240번): 다섯 자리 가운데 정문 앞을 뺀 네 자리는 전 · 후 · 지금 모두 57 ~ 60 fps. 정문 앞(북쪽)은 43 ~ 47 fps 로 흔들리며, 새 집을 그리지 않음

집의 몫: 한 페이지에서 새 집의 메시를 켜고 끄기를 24번 번갈아, 한 번에 12프레임을 손으로 넘기고(`record.step`) 1 px 을 읽어 GPU 를 기다린 시간. 짝마다의 비의 가운데값(괄호는 사분위). 빌드 둘을 따로 열어 비교하면 같은 자리가 ± 25 % 흔들려 쓰지 않았습니다.

| 자리 | 집 없이 | 후: 집의 몫 | 지금: 집의 몫 |
|---|---|---|---|
| 정문 앞, 북쪽을 봄 | 66 ms | 0.9 % (−4.0 ~ 2.9) | 0.2 % (−0.6 ~ 2.2) |
| 정문 앞, 서쪽을 봄 | 36 ms | 2.1 % (−0.3 ~ 5.4) | 0.6 % (−2.8 ~ 3.4) |
| 학군단 앞 성산로 보도 | 28 ms | 12.2 % (9.4 ~ 17.8) | 12.3 % (8.6 ~ 18.3) |
| 서문 밖 골목의 고개 | 41 ms | 6.6 % (4.4 ~ 9.9) | 2.3 % (−0.4 ~ 5.4) |
| 백양로 가운데 | 67 ms | 0.4 % (−1.3 ~ 3.1) | 0.5 % (−3.6 ~ 3.7) |

- 「후」는 서문 앞 가게와 같은 칸에 든 골목의 집 열다섯 채를 뺀 값(칸마다 한 메시라 따로 끌 수 없음)
- 줄인 방법: 이 집들만 50 m 칸으로 나누고(`split_glb.mjs` `houseCell`), 칸의 상자에서 60 m 밖이면 한 메시의 대역으로 그림(`chunks.json` 의 `near` · `err`, 오차 0.12 m. 다른 칸은 420 m · 0.4 m). 전에는 일곱 칸이 저마다 재질 스무 가지를 그렸음
- 학군단 앞 보도는 5 % 를 넘고, 줄지도 않음(집이 34채 늘었는데 몫은 같음): 길 바로 건너 첫 줄(37 m)이 화면의 띠를 채우고, 그 벽의 셰이더(노멀 · 거칠기 맵, 하늘빛, 구운 그늘)가 비용의 대부분
  - 집 전체 4 ~ 5 ms 가운데 draw call 만의 몫 0.4 ms, 노멀 · 거칠기 맵을 빼면 3.0 ms, 색 맵만 읽는 기본 재질 1.2 ms, 대역 1.2 ms
  - 30 m 밖부터 대역으로 바꾸면 5.6 % 이지만, 길 건너에서 벽돌 무늬와 창 유리가 사라지는 것이 보여 쓰지 않음
  - 실제로 걷는 화면은 60 fps 그대로
  - 그래서 이 자리만 5 % 기준에서 빼고 지금 모습을 둠(2027-01-01 결정). 나머지 네 자리는 기준 그대로
- 골목의 고개에서 늘어난 draw call 의 대부분은 집이 아니라 골목에 세운 차 네 종류(종류마다 재질 열두 가지)와 나무

### 잇따라 열 때 닫히는 탭 (2026-12-24)

- 증상: 실제 Galaxy S23(Android 13, Chrome 149)에서 게임을 연 탭으로 게임의 **다른 주소**를 잇따라 열면 네 번째나 다섯 번째에 탭이 닫힘(`tab crashed`, 세션 세 번 모두). `&gpulog` 를 빼도 같음. **같은 주소**를 다시 여는 것은 열 번씩 두 세션 모두 열림
- 까닭: 떠난 게임이 뒤로 가기용으로 브라우저의 메모리에 통째로 남음(bfcache). 같은 주소로 가면 방문 기록이 새로 생기지 않아 남지 않음
- iPhone 13(iOS 17)은 더 일찍: 둘째 게임이 로딩 중에 닫힘. 「A problem repeatedly occurred」로 끝나기도 함
- 고친 것
  - 안드로이드(`web/src/onepage.js`): 게임이 시작하면서 `BroadcastChannel` 로 알림. Chrome 은 남겨 둔 페이지에 알림이 오면 그 페이지를 버림
  - 아이폰(`web/public/sw.js`): Safari 는 알림이 와도 페이지를 남김. 페이지의 응답이 `no-store` 일 때만 남기지 않아, 서비스 워커가 게임 페이지(`play.html`)를 그렇게 답함. GitHub Pages 는 머리글을 바꿀 수 없음
  - 아이폰의 첫 방문(`web/src/nostore.js`): 서비스 워커가 아직 없으므로, 워커가 생기자마자(4초 안) 게임을 한 번 다시 부름
  - 폰의 게임은 떠날 때(`pagehide`, `nostore.js` `letGo`) WebGL 컨텍스트를 놓고, 워커를 끝내고, 장면과 재질의 배열을 비움. 컴퓨터에서 뒤로 가기용으로 남는 게임은 그대로 둠
    - 다음 게임은 앞의 게임과 같은 프로세스에서 돌고, 버려진 페이지는 강제로 수거해도 배열 220 MB 를 쥔 채 몇 개씩 남음(헤드리스 Chromium. 뒤로 가기용 보관을 끄고 열면 남지 않음)
    - 배열의 합(헤드리스, 네 번째 게임): 850 → 320 ~ 510 MB. 비우는 데 10 ms 안팎. 한 게임이 비우는 양은 S23 122 MB(20초 걸은 뒤 344 MB), iPhone 13 76 MB
    - 페이지가 쥔 다른 메모리는 그대로라 렌더러의 메모리는 여전히 늚(다섯 번에 0.9 → 1.6 ~ 2.4 GB)
- 대가: 폰에서는 다른 쪽에 갔다가 뒤로 오면 되살아나지 않고 새로 불러옴(7.5초)
- 실제 기기의 값(2026-12-24, BrowserStack Live, 매번 다른 주소로 로딩이 끝나자마자 다음 것을 엶)

| 기기 | 고치기 전 | 고친 뒤 |
|---|---|---|
| iPhone 13 | 둘째에서 닫힘 | 12번 · 10번(두 세션) 모두 열림, 5.5 ~ 8.5초 |
| Galaxy S23, 쉬지 않고 | 넷째 · 다섯째에서 닫힘 | 세션 둘: 하나는 열한째까지(열째 26초, 열한째 45초), 하나는 아홉째까지 보고 열째를 불러오다 원격 화면이 끊김. 여덟째까지는 6 ~ 8초. 배열만 비우고 워커는 두었던 판은 아홉째 뒤에 기기 화면이 꺼짐 |
| Galaxy S23, 20초씩 걷고 | 보지 않음 | 열째까지 열림, 9번째까지 6 ~ 7초, 열째 10초 |

- S23 에서 남은 것: 쉬지 않고 열면 아홉째쯤부터 느려짐(배열을 비우기 전에는 여섯째부터). 브라우저가 버린 페이지를 늦게 치우는 것이라 페이지 쪽에서 더 줄일 방법을 찾지 못함
- 듣지 않은 방법
  - iPhone 13(간단한 쪽으로 시험): `BroadcastChannel`, 빈 `iframe`, `srcdoc`, `no-store` 인 쪽을 넣은 `iframe`, `RTCPeerConnection`, 열린 IndexedDB 트랜잭션. 모두 페이지가 남음. 게임에서 컨텍스트만 놓는 것도 듣지 않음
  - S23: `pagehide` 에서 컨텍스트만 놓기는 여섯째에, Web Lock 은 다섯째에 닫힘. 헤드리스에서도 Web Lock 을 쥔 페이지가 그대로 남음
  - Chromium 은 `no-store` 인 페이지도 남김(헤드리스)
- 다시 생기지 않게 보는 시험
  - `web/test/onepage.test.js`(`npm test`, 배포 전에 돎): 아이폰의 게임 페이지가 `no-store` 로 나가는지, 첫 방문에 한 번만 다시 부르는지, 떠날 때 컨텍스트 · 워커 · 배열을 놓는지, 이 코드가 three 보다 먼저인지
  - 실제 기기: `live.mjs iphone13 kept`(남는지를 1분 안에), `live.mjs iphone13 again:12`

### 신촌 옆길과 족구의 초당 프레임 (2026-12-24)

BrowserStack Live 의 실제 기기에서 `live.mjs <기기> lanes` · `jokgu:60` 으로 측정(배포판 72ad378b · 1d03f7d6, 한 번씩). 옆길을 열기 전의 판은 배포돼 있지 않아 전 · 후는 비교하지 못했습니다.

- Galaxy S23: 옆길 네 자리의 네 방향과 족구 60초 모두 30, 느린 5 % 도 30. 이 기기는 화면 갱신이 30 에 묶여 있어 그보다 빠른지는 알 수 없음
- iPhone 13: 네 자리 모두 서 · 남 · 동은 59(느린 5 % 40 ~ 50), 북은 31 ~ 42(느린 5 % 23 ~ 29, 가장 긴 멈춤 49 ms)
  - 측정 순서 때문이 아님: 북쪽을 끝에 한 번 더 측정해도 37 · 40 · 37
  - 북쪽을 볼 때만 정문 너머의 캠퍼스가 시야에 들어와 약 450 ~ 470번 · 1.4 M 삼각형을 그림(다른 방향은 59 ~ 133번 · 0.34 ~ 0.50 M). 옆길에서는 앞의 집에 가려지는 것이 많을 것으로 보이나 얼마나인지는 세지 않음
  - 연세로에서 북쪽(헤드리스, 삼각형): 나무 · 풀 같은 인스턴스 269 k, 캠퍼스 건물 약 300 k, 주요 건물 약 270 k, 땅 약 200 k. 신촌의 집은 100 k 남짓이라 옆길을 연 것이 까닭은 아님

### 신촌의 집에 가려진 캠퍼스 (2026-12-24)

폰에서 신촌의 길을 걸을 때, 집에 가려 보이지 않는 캠퍼스의 칸 · 나무 · 땅을 그리지 않습니다(`web/src/towncover.js`). 앞 절의 「북쪽만 느린」 까닭을 줄이려는 것입니다.

- 얼마나 가려지나(아이폰의 길을 헤드리스로 열어 그리는 것마다 오클루전 쿼리로 셈): 옆길 세 자리에서 북쪽을 볼 때 416 ~ 453번 · 1.28 ~ 1.33 M 삼각형을 그리는데, 화면에 한 픽셀이라도 남는 것은 21 ~ 60번 · 0.16 ~ 0.30 M
- 하는 법
  - `campus.json` 의 집 상자(`town.blocks`)로 1 m 격자의 「속이 찬 높이」를 만듦(동네가 실린 뒤 한 번, 이 PC 에서 약 0.1초). 카메라에서 0.25° 마다 집의 윗선 기울기를 구하고, 60 m 보다 멀고 그 선보다 낮은 것을 뺌
  - 보이는 것을 빼지 않도록 집은 둘레 0.5 m 를 줄이고 집 사이의 틈은 그만큼 넓힘. 그 안에서는 카메라가 0.4 m 움직일 때까지 다시 계산하지 않아도 됨
  - 연세로의 가게 줄은 상자보다 최대 0.9 m 낮게 그려진 집이 있어 1 m, 꼭대기층이 물러난 다섯 채는 한 층 낮춰 봄
  - 캠퍼스 전체에 걸친 메시는 32 m 칸마다 따로 판정. 현수막 · 대자보 · 신촌의 집 · 지나가는 차도 판정함
  - 60 m 안쪽도 판정해 보니(15 m 부터) 앞면이 상자보다 들어간 가게 곁에서 나무 끝이 몇 픽셀 사라져 되돌림. 줄어드는 양은 거의 같았음
  - 걷는 화면에서만 씀. 하늘에서 볼 때와 데스크톱은 가림을 쓰지 않음. `?skip=cover` 로 끔
- 함께 줄인 것: 어디를 보나 고리째 그리던 먼 산(51 k 삼각형)과 신촌 · 무악학사 쪽 땅을 타일로 나누고 먼 도시의 아파트(19 k)를 시야 컬링에 넣음(모든 기기). 세워 둔 스쿠터(16대가 약 90 k)는 폰에서 차처럼 250 m 너머를 그리지 않음

| 북쪽을 볼 때(헤드리스, 아이폰의 길) | 그리는 횟수 | 삼각형 |
|---|---:|---:|
| 연세로 (-95, -700) | 442 → 260 | 1.34 → 0.62 M |
| 7길과 7안길의 네거리 (-149, -708) | 427 → 140 | 1.28 → 0.34 M |
| 9길 네거리 (-147, -606) | 453 → 156 | 1.33 → 0.44 M |
| 4길 어귀 (-88, -775) | 416 → 229 | 1.28 → 0.60 M |

- 드는 시간: 다시 계산하는 프레임(걸을 때 약 8프레임에 한 번)에 이 PC 에서 약 4 ms
- 화면이 같은지: `node tools/towncover_check.mjs --port <포트>` 가 이 자리들과 정문 앞, 신촌의 임의 자리에서 켠 그림과 끈 그림의 픽셀을 비교함. 씨앗을 바꿔 가며 800 자리가 모두 같음. 동네의 집을 다시 만들면 다시 돌릴 것
  - 처음에는 먼 건물의 대역이 사라졌음. 정점 배열을 GPU 에 올린 뒤 비우므로 그 뒤에 만든 상자가 비어 「가려짐」이 되었던 것. 배열을 비우기 전에 상자를 만들게 함
- 실제 iPhone 13(BrowserStack Live, `live.mjs iphone13 lanes`, 배포판 1a9848af, 배율을 1.5 로 고정, 켬 · 끔 한 세션씩. 북쪽을 처음과 끝에 두 번)

| 북쪽, 초당 프레임(중앙값) | 끔(`skip=cover`) | 켬 |
|---|---:|---:|
| 연세로 | 33 · 21 | 40 · 40 |
| 7길과 7안길의 네거리 | 32 · 33 | 59 · 56 |
| 9길 네거리 | 30 · 31 | 42 · 59 |
| 4길 어귀 | 32 · 32 | 40 · 36 |

  - 4길 어귀는 연세로가 북쪽으로 열려 있어 약 245번 · 0.62 M 이 남음. 그 가운데 실제로 보이는 것은 헤드리스에서 61번 · 0.29 M. 남은 것 가운데 큰 것은 캠퍼스 전체가 한 메시로 묶인 주요 건물의 바탕 파일(35 k · 29 k)과 땅 타일 여덟
  - 자동 배율이 1.0 으로 내려간 세션에서는 연세로 56 · 53, 7길 59 · 59, 9길 59 · 48, 4길 59 · 48. 배율이 섞이면 비교할 수 없어 `fps` 시험은 배율을 고정하게 함
  - 연세로에서 남쪽은 106번 · 0.35 M 인데도 43 이라, 그리는 양 말고 화면을 채우는 비용도 있는 것으로 보임(다음 절에서 확인)

### 일부만 가려진 큰 메시 (2026-12-25)

앞 절의 가림은 메시를 통째로 빼거나 그렸습니다. 한 칸이라도 보이면 캠퍼스의 땅 타일 · 주요 건물의 바탕 메시(35 k · 29 k 삼각형)가 모두 그려졌습니다. 이제 삼각형이 2,500개가 넘는 메시는 32 m 칸으로 나눠 보이는 칸만 그립니다(`towncover.js` 의 `shows` · `squaresOf`).

- 하는 법: 정점은 원래 메시의 것을 함께 쓰고, 보이는 칸의 삼각형만 인덱스 버퍼 하나에 모아 한 번에 그림
  - 칸마다 메시를 두면 삼각형은 같게 줄지만 그리는 횟수가 228 → 388번으로 늘어 버림
  - 삼각형은 원래 순서를 지킴. 칸의 순서로 모으면 같은 깊이의 두 면 가운데 다른 것이 보여 300 자리 가운데 12곳에서 1 ~ 2 픽셀이 달라짐
  - 칸은 카메라가 0.4 m 움직이거나 6° 넘게 돌 때 다시 고름. 그 사이에 빈 곳이 보이지 않게 시야를 넓혀(폰을 세웠을 때 옆으로 15° → 22°) 고름
  - 메시를 나누는 일은 프레임마다 2 ms 씩. 한 번에 하면 이 PC 에서도 50 ms 가 넘었음
- 드는 시간(이 PC, 걸으며 도는 150 프레임의 `cull`, 여섯 번 가운데 가장 짧은 값): 가운데값 0.9 → 1.2 ms, 가장 긴 프레임 2.4 → 4.0 ms
- 화면이 같은지: `towncover_check.mjs` 로 1,350 자리. 집 앞면의 이음매(1층과 벽 사이, 한 픽셀 폭)로 뒤가 비치던 9 자리에서 1 ~ 19 픽셀이 다르고 나머지는 같음. 이 틈은 전부터 점선으로 보이던 것이라 따로 세고 어긋남으로 치지 않음

| 북쪽을 볼 때(헤드리스, 아이폰의 길) | 그리는 횟수 | 삼각형 |
|---|---:|---:|
| 연세로 | 248 → 248 | 0.58 → 0.36 M |
| 9길 네거리 | 138 → 138 | 0.38 → 0.16 M |
| 4길 어귀 | 228 → 227 | 0.59 → 0.37 M |

실제 iPhone 13(BrowserStack Live, 배포판 fb88922b, 배율 1.5 고정, 한 세션씩. 북쪽을 처음과 끝에 두 번):

| 북쪽, 초당 프레임(중앙값) | 끔(`skip=squares`) | 켬 |
|---|---:|---:|
| 연세로 | 34 · 36 | 38 · 40 |
| 7길과 7안길의 네거리 | 53 · 56 | 59 · 59 |
| 9길 네거리 | 59 · 48 | 59 · 56 |
| 4길 어귀 | 34 · 40 | 43 · 43 |

- 남은 원인은 화면을 채우는 비용: 4길 어귀와 연세로에서 북쪽을 보고 화소 배율만 바꾸면(`devtest=fill:…`), 같은 삼각형(0.44 · 0.48 M)인데 1.5 배에서 43 · 42, 1.0 배에서 59 · 59, 0.5 배에서 59 · 59(두 번 모두 같음). 그리는 것을 더 빼도 크게 빨라지지 않을 것
  - 무엇이 비싼지는 다음 절에서 확인
  - 폰의 자동 배율은 36 fps 아래에서만 1.0 으로 내려가므로 43 에서는 그대로 1.5

### 폰의 후처리와 땅이 읽는 텍스처 (2026-12-25)

앞 절에서 남은 「화면을 채우는 비용」이 어디서 나오는지 실제 iPhone 13 에서 하나씩 빼며 측정하고, 폰의 후처리를 전체 화면 한 번으로 줄였습니다(`post.js` 의 `LEAN`).

- 찾은 것: 이 문서에는 폰이 `RenderPass` + 4x MSAA 라고 적혀 있었지만 실제로는 데스크톱처럼 N8AO 를 켜고 MSAA 없이 그리고 있었음
- 고친 것
  - 폰은 AO 를 끄고, 필름 패스가 톤매핑과 sRGB 변환까지 해서 화면에 바로 씀. 패스를 나눠 그린 것과 많아야 1 단계 다름. `?skip=lean` 으로 전처럼 그림
  - 땅의 셰이더(`terrain.js`, 모든 기기)는 그 자리에 있는 것의 텍스처만 읽음. 신촌의 아스팔트 한 화소에서 16번 → 7번. 60 자리 × 세 계절에서 두 자리의 길만 3 ~ 4 단계 다르고 나머지는 경계의 몇 픽셀. 이것만으로는 4길 어귀가 38 · 43 이라 빨라지지 않았음
- 화면의 차이: AO 가 없어 나무 · 생울타리 · 풀의 속 그늘이 조금 옅음. 건물은 구운 AO, 사람은 발밑 그림자가 있어 거의 같음

하나씩 바꿔 본 값(북쪽, 초당 프레임의 중앙값, 배율 1.5, 한 세션에서 두 번. `devtest=parts:` · `cheap:`):

| 고치기 전에 | 4길 어귀 | 연세로 |
|---|---:|---:|
| 그대로(AO) | 43 · 40 | 40 · 45 |
| AO 대신 4배 MSAA | 42 · 42 | 37 · 42 |
| 둘 다 없음 | 59 · 48 | 42 · 48 |
| 땅 없이 | 56 · 59 | 59 · 53 |
| 잎 없이 | 59 · 45 | 43 · 40 |

| 고친 뒤에, 중앙값(평균) | 4길 어귀 | 연세로 |
|---|---:|---:|
| 그대로 | 50(50) · 59(60) | 53(50) · 53(49) |
| AO 를 다시 켬 | 43(41) · 43(43) | 53(47) · 43(39) |
| 2배 MSAA | 50(47) · 48(47) | 48(46) · 50(46) |
| 땅의 텍스처를 비등방 8 → 2 로 | 59(54) · 59(59) | 56(51) · 42(42) |
| 땅의 환경광 없이 | 59(57) · 59(58) | 56(52) · 56(53) |

옆길 네 자리(`lanes`, 북쪽을 처음과 끝에 두 번, 배포판 c28109a9 → 5a68e4a7. 뒤의 것은 두 세션):

| 북쪽, 중앙값 | 전 | 후 |
|---|---:|---:|
| 연세로 | 43 · 40 | 45 · 50 · 42 · 50 |
| 7길과 7안길의 네거리 | 59 · 59 | 59 · 59 · 59 · 59 |
| 9길 네거리 | 56 · 59 | 59 · 59 · 59 · 59 |
| 4길 어귀 | 38 · 43 | 50 · 56 · 45 · 50 |

- 느린 5% 도 네 자리에서 27 ~ 40 → 36 ~ 56 으로 올라감
- 4길 어귀는 50 앞뒤로 흔들려 기준(50 을 넘음)을 늘 채우지는 못함. 비등방을 줄이거나 MSAA 를 넣는 것은 이득이 없어 넣지 않음
- 땅의 환경광을 싸게 계산하는 것도 이득이 없어 넣지 않음. 4길 어귀에서 북쪽을 볼 때의 45 ~ 59 를 그대로 받아들임
  - 해 본 것(배포판 29707861, 뒤에 되돌림): 켤 때 PMREM 의 가장 흐린 층(16 × 16 여섯 면)을 한 번 읽어 방향의 2차식(계수 9개)으로 맞추고, 땅의 확산과 반사를 모두 그 값으로 씀. 맞춘 오차는 평평한 땅 0.6 %, 45도 비탈까지 4.2 %. 신촌 네 자리 · 정문 앞 · 캠퍼스 두 곳에서 화면의 차이는 많아야 2 단계(255 가운데)
  - `lanes` 두 세션의 북쪽 중앙값(평균): 4길 어귀 59(58) · 45(47) · 50(50) · 59(55), 연세로 59(58) · 48(48) · 59(53) · 48(48), 7길과 9길은 모두 59
  - 한 세션 안에서 바꿔 가며 센 값(`cheap:`): 아래 표. 환경광을 통째로 빼도 빨라지지 않아, 위 표의 3 ~ 4 는 흔들림이었던 것으로 보임
  - 두 `lanes` 세션 가운데 하나에서 로딩 3초쯤 페이지가 한 번 닫혔다 다시 열림. 까닭은 확인하지 않음(닫히기 0.7초 전에 이 방법의 `readPixels` 가 있었음). 다시 해 볼 때는 계수를 미리 구해 두고 읽지 않는 편이 안전함

| 중앙값(평균) | 4길 어귀 | 연세로 |
|---|---:|---:|
| 계수 9개로 | 59(59) · 59(59) | 50(48) · 53(51) |
| 환경 맵을 읽음(지금의 방법) | 59(60) · 56(53) | 56(50) · 59(54) |
| 환경광 없이 | 53(51) · 56(53) | 53(49) · 56(52) |

### 기기의 한도 시험 (2026-12-23)

폰과 윈도우에서 게임이 보이지 않거나 닫혔던 까닭을 한도로 적어, 실제 기기 없이 셉니다. 규칙 · 한도 · 어겼을 때 볼 곳은 `tools/lib/device_rules.mjs` 에 있습니다.

- `cd web && npm test`(배포 전에도 돎): 판정 규칙, 아이폰 · 폰의 KTX2 사본 · 폰용 작은 텍스처 · 먼 건물 대역이 지금 원본에서 만든 것인지, KTX2 의 크기와 밉맵. 낡았으면 배포가 멈추고, 실패한 시험의 이름에 다시 만드는 명령이 있음
- `cd web && npm run test:devices`(손으로, 기기마다 1분 남짓): 빌드를 헤드리스 Chromium 으로 윈도우 · 안드로이드 · 램 4 GB 아이폰의 길로 하나씩 열어, 일곱 자리로 옮겨 다니고 네 계절을 바꾼 뒤 셈. `--only iphone` 처럼 고를 수 있음. GPU 가 있어야 해서 GitHub Actions 에서는 돌지 않음

| 세는 것 | 한도 | 근거 | 2026-12-23 |
|---|---|---|---|
| 셰이더 하나가 읽는 텍스처 | 16 | 넘으면 윈도우 · 맥 · 안드로이드 다수에서 링크되지 않음(2026-11-11 의 땅) | 윈도우 14, 폰 13 |
| 셰이더 하나의 정점 속성 | 16 | WebGL 2 가 보장하는 수 | 11 |
| GPU 에 요청한 메모리의 최대, 아이폰 | 345 MB | iPhone 13 이 383 ~ 413 MB 에서 닫힘 | 274 MB |
| 같은 것, 안드로이드 · 윈도우 | 850 · 2,330 MB | 닫힌 기기를 본 적은 없음. 크게 늘면 알아채려는 선 | 757 ~ 760 · 2,040 ~ 2,090 MB |
| 한 프레임에 링크하는 셰이더, 폰 | 16 | 한꺼번에 컴파일하면 iPhone 13 이 컨텍스트를 잃음 | 5(윈도우의 길은 54) |
| 텍스처의 긴 변, 안드로이드 · 아이폰 | 4,096 · 2,048 px | `liteMax` · 폰용 사본 | 한도와 같음 |
| 압축 사본 없이 올린 텍스처, 아이폰 | 0 | 그림으로 올리면 4 ~ 8배 | 0 |

그 밖에 그림자 맵(폰은 쓰지 않음), 기기에 맞는 길로 들어갔는지, 링크하지 못한 셰이더, 콘솔 오류, 계절을 바꾼 뒤에도 그리는지를 봅니다.

- 처음 돌렸을 때 아이폰의 길에서 압축 사본이 없는 텍스처 29장(봄 · 가을의 잎 · 관목 · 꽃잎 28장, `back97`)이 나와 사본을 만듦(2.8 MB). 사본 목록을 여름에 부른 텍스처로만 만들었기 때문. 끝의 텍스처 172 → 144 MB, 최대 301 → 274 MB(기다리는 시간도 함께 바꿔 값의 차이에는 그 몫이 섞임)
- 흉내 내는 것은 UA · 화면 크기 · 손가락 입력 · 병렬 컴파일 확장이 있는지뿐임. 드라이버의 버그, 실제 메모리 한도, 속도는 드러나지 않으므로 큰 변경은 `/device-test` 로 실제 기기에서도 봄

### 걷기 시작 직후의 끊김과 출발지 로딩 (2026-12-14)

- 첫 장면은 정문이고 기본 캐릭터 승민의 출발지는 제1공학관입니다. 「필름을 끼우는 중」에 선택한 출발지 주변의 GLB만 낮은 우선순위로 요청합니다. 제1공학관은 여섯 파일(1.67 MB)을 앞당겨 받습니다. 캐릭터를 바꾸거나 지도에서 이동하면 `chunks.ensure`가 새 목적지부터 처리하고, 이미 요청한 파일은 그대로 씁니다.
- 먼 건물의 메시를 합치는 일과 먼 거리용 모델을 만드는 일은 약 3 ms마다 다음 화면을 그릴 때까지 쉽니다. 메시 하나나 같은 재질끼리 합치는 작업 한 번이 이보다 길 수 있습니다. 큰 텍스처는 GPU에 올리는 사이 두 프레임 동안 다음 파일을 받습니다.
- 새로 들어온 건물은 모두 충돌 판정에 넣습니다. PC에서 그림자를 드리우는 메시가 해가 보는 범위에 걸릴 때만 고정 그림자를 다시 그립니다. 시점 이동과 계절 변경에 따른 갱신은 유지합니다.

로컬 배포용 빌드의 `play.html`을 빈 캐시로 열었습니다(Chromium, 배율 1, 서비스 워커 끔, gzip, 40 Mbps, 왕복 40 ms). 여름에 시작 버튼이 켜지자마자 누르고 W를 계속 눌렀습니다. PC는 1280 × 800에서 변경 전후 순서를 바꿔 두 번씩, 폰용 경로는 같은 PC의 960 × 432에서 `?touch`로 한 번씩 측정했습니다.

| 측정 구간 | PC 변경 전 | PC 변경 후 | 폰용 경로 변경 전 → 후 |
|---|---:|---:|---:|
| 페이지를 열고 시작 버튼이 켜지기까지 | 10.92 ~ 11.27초 | 10.92 ~ 11.08초 | 10.36 → 10.31초 |
| 버튼을 누르고 출발지로 이동하기까지(`player.teleport` 호출) | 1.16 ~ 1.23초 | 0.77 ~ 0.79초 | 1.16 → 0.56초 |
| 누른 뒤 1.5 ~ 8초의 초당 프레임 수 | 18.2 ~ 19.1 | 32.2 ~ 32.6 | 37.0 → 46.3 |
| 같은 구간의 프레임 간격 95백분위 | 142 ~ 148 ms | 76 ~ 81 ms | 88 → 44 ms |
| 같은 구간에 100 ms를 넘긴 횟수 | 17 ~ 19회 | 7 ~ 8회 | 11 → 6회 |
| 누른 뒤 캠퍼스와 동네 전체 준비까지 | 22.62 ~ 22.82초 | 23.36 ~ 23.45초 | 8.55 → 10.57초 |

시작 버튼이 켜지기까지의 시간은 차이가 뚜렷하지 않았습니다. 출발지에서 더 빨리 걷기 시작했고, 먼 건물과 큰 텍스처까지 모두 준비되는 시각은 늦어졌습니다(`campusLoaded`와 `townLoaded`). 전체 전송량은 PC 67.28 MB, 폰용 경로 49.07 MB로 같았습니다. PC에서 전체 준비까지 고정 그림자를 다시 그린 횟수는 53 ~ 54회에서 4회로 줄었습니다. 실제 휴대폰에서는 아직 측정하지 않았습니다.

PC에서 30초 동안 네 번 방향을 바꿔 가며 한 번씩 더 걸었습니다. 100 ms를 넘긴 프레임은 버튼을 누른 뒤 1.5 ~ 8초에 22 → 9회, 8 ~ 30초에 1 → 2회였습니다. 1.5 ~ 30초 평균은 47.9 → 48.6 fps로 차이가 작았습니다. 같은 시각에 방향키를 눌렀지만 실제로 걸어간 경로는 조금 달랐습니다.

### 첫 다운로드와 화면에 그릴 대상 고르기 (2026-12-14)

앞 절의 변경을 적용한 뒤 같은 조건에서 추가로 비교했습니다. 파일 크기는 응답 본문의 합계로, 1 MB는 100만 바이트입니다.

- `tools/split_glb.mjs`가 게임용 파일을 나눌 때 `tools/walk_mesh.mjs`가 계단과 데크의 `walk_stairs`, 육교의 `walk_over`만 다시 압축합니다. 원본 GLB는 그대로 둡니다.
  - 걷기 판정은 양면을 읽습니다. 위치와 인덱스만 남기고 세 꼭짓점이 같은 삼각형을 하나로 합칩니다. 앞뒷면의 대각선이 다르면 모두 유지합니다. 같은 점이 두 번 나오는 삼각형은 뺍니다.
  - 위치를 16비트로 압축하고 다시 풀어 모든 삼각형의 좌표를 비교합니다. 하나라도 다르면 원래 데이터를 씁니다. 두 파일의 걷는 면이 122,008 → 74,446개로 줄었습니다.
  - 변경 전후 남긴 삼각형 74,446개의 중심에서 `player.groundAt`으로 구한 높이가 0.01 mm 단위까지 같았습니다. 평지와 경사로에서 고른 118개 경로를 양방향으로 4 cm씩 걸어 본 236건도 도착 여부와 높이 변화, 벽에 막힌 지점까지 같았습니다.
- 여름과 9월에는 잔디와 포장에 쓰는 `ground_dry.png`만 읽습니다. 봄이나 가을을 처음 고르면 `ground_leaves.png`를 받아 두 지도를 한 텍스처에 담습니다. 꽃잎과 은행잎은 각각 봄과 가을에만 받습니다. 계절을 연달아 바꿀 때 늦게 도착한 그림은 현재 계절에 맞을 때만 씁니다.
- 벽 패널의 간격과 색, 연석 길이를 재질별로 셰이더에 전달합니다. 이 값만 다른 재질은 한 프로그램을 공유합니다. 여름과 9월에는 날리는 꽃잎과 낙엽을 그리는 프로그램도 미리 만들지 않습니다.

| 여름 첫 방문, PC | 변경 전 | 변경 후 |
|---|---:|---:|
| 건물과 랜드마크의 두 기본 GLB 합계(gzip) | 2.215 MB | 1.390 MB |
| 꽃잎 · 낙엽과 분포 지도 | 0.698 MB | 0 MB |
| 시작 버튼이 켜지기 전 요청한 파일 합계 | 29.48 MB | 27.95 MB |
| 전체 준비까지 받은 파일 합계 | 67.28 MB | 65.76 MB |
| 시작 전 주 화면의 셰이더 프로그램 수 | 122 | 113 |

건물은 한 칸에 속한 모든 메시의 경계 구를 감싸는 구가 화면 밖에 있을 때 한꺼번에 건너뜁니다. 고정 그림자를 만들 때와 화면을 그린 뒤에는 다시 포함합니다. 높이 세 곳에서 방향을 10도씩 돌린 108개 시점에서 화면 안에 걸친 메시가 빠지지 않았습니다. 움직이는 그림자를 그릴 때는 가까운 사람과 차가 속한 부분만 순회합니다. 80프레임 동안 같은 장면에서 기존 방식과 새 방식이 고른 대상이 모두 같았습니다.

같은 페이지에서 전체 로딩 뒤 정문과 백양로에 서서 두 가지 순회 변경을 함께 끔 → 켬 → 켬 → 끔 순으로 각각 3초씩 측정했습니다. 움직이는 그림자를 그리는 호출에 걸린 시간의 중앙값은 정문에서 1.3 → 0.5 ms, 백양로에서 1.8 → 0.9 ms였습니다. 브라우저에서 호출이 돌아오기까지의 시간이며 GPU에서 그리기가 끝난 시각은 따로 측정하지 않았습니다.

PC에서 순서를 바꿔 두 번씩 실행했습니다. 시작 버튼까지 10.75 ~ 11.21 → 10.84 ~ 10.92초로 차이가 뚜렷하지 않았습니다. 버튼을 누른 뒤 1.5 ~ 8초의 걷기는 33.0 ~ 33.5 → 33.7 ~ 35.3 fps였습니다. 폰용 경로는 같은 PC에서 여름 · 9월 · 봄 · 가을로 다시 접속해 파일 요청과 셰이더를 확인했습니다. 실제 휴대폰의 성능은 측정하지 않았습니다.

### 성능: 컴퓨터의 자동 배율 기준 (2026-12-23)

컴퓨터의 자동 배율(`autoscale.js`)을 폰과 같은 측정값 · 같은 기준으로 바꿨습니다. 전에는 창의 중앙값이 40 ms 를 넘어야 내려서, 화면의 박자에 맞춰 33 ms(30 fps)로 그리는 내장 GPU 는 30 fps 에 머물렀습니다.

- 새 규칙(`scaleRules`): 걷는 중 2.5 s 창에서 위 10 % 를 뺀 프레임 시간의 평균이 두 번 이어 28 ms(약 36 fps)를 넘으면 한 단계 내림. 컴퓨터 1.5 → 1.25 → 1.0 → 0.75, 폰 1.5 → 1.0(그대로)
  - 다음 창이 10 % 넘게 빨라지지 않으면 되돌리고 그만두는 규칙은 그대로. 30 fps 로 묶인 화면(절전)과 CPU 가 한계인 PC 는 한 번 내려 본 약 5초 동안만 흐려짐
  - 60 fps 와 약 40 fps 로 도는 PC 는 내리지 않음. 경우마다 `web/test/autoscale.test.js` 가 지킴
- 배율마다의 프레임 시간. 헤드리스(인텔 내장 GPU, `vite build`), 1920 × 1080, 백양로 가운데(−35, −133, 북쪽)에 서서 1.5 s 씩 순서를 뒤집어 가며 네 번

| 처음 배율 | 배율 | 평균(ms) | 위 10 % 를 뺀 평균(ms) |
|---|---|---:|---:|
| 1.0 | 1.0 | 30.9 ~ 33.9 | 28.8 ~ 32.5 |
| 1.0 | 0.8 | 24.6 ~ 26.4 | 23.2 ~ 23.9 |
| 1.0 | 0.75 | 22.6 ~ 23.8 | 20.8 ~ 22.5 |
| 1.0 | 0.65 | 17.8 ~ 21.0 | 17.1 ~ 19.7 |
| 1.0 | 0.5 | 16.7 ~ 17.0 | 16.2 ~ 16.8 |
| 1.5 | 1.5 | 47.5 ~ 54.1 | 43.6 ~ 51.6 |
| 1.5 | 1.25 | 39.9 ~ 46.1 | 35.7 ~ 42.4 |
| 1.5 | 1.0 | 29.7 ~ 32.7 | 27.8 ~ 29.5 |

- 자동 조절에 맡긴 결과: 같은 자리에 25 s 서 있은 뒤 북쪽으로 4 s 씩 세 번 걸음. 전 · 후 빌드를 번갈아 네 쌍, 배율 1.0 에서 시작
  - 전: 네 번 모두 1.0 그대로, 걷는 프레임 시간의 평균 32.1 ~ 33.9 ms
  - 후: 네 번 모두 약 10초 만에 0.75 로 내려 남음, 23.8 ~ 24.9 ms(전체 평균으로 26 % 짧음)
  - 후 빌드 한 번씩: 1280 × 800 은 21 ~ 23 ms 라 1.0 그대로. 배율 1.5 에서 시작하면 52 ms → 1.25(39 ms) → 1.0(30 ms)으로 25초 안에 내려감
- 마지막 단계를 0.8 에서 0.75 로: 0.8 로 내린 시험은 걷는 평균이 32.1 → 25.6 ms(20 %, 한 쌍)였음. 화면은 둘을 나란히 놓아도 거의 같음
- 화면(1920 × 1080, 1.0 과 0.75 를 화소 그대로 비교): 연세로 가게 줄의 간판, 백양로 현수막의 글자가 읽힘. 멀리 있는 작은 글자(「독수리당구장 2F」 화살표 판)와 벽 타일의 줄눈은 흐려짐. 나무는 잎 뭉치와 줄기가 그대로 보이고 잎의 가장자리만 부드러워짐
- 다른 프로그램이 CPU 를 다 쓰는 동안에는 프레임이 들쭉날쭉해서(40 ~ 180 ms) 전 · 후 빌드가 모두 내려감. 그때의 측정값은 쓰지 않았음

### 성능: 데스크톱의 거칠기 맵 (2026-12-23)

데스크톱은 벽 · 땅 · 나무줄기의 거칠기 맵을 512 px 사본으로 시작해 원본(1024 · 2048 px)으로 바꾸었습니다. 이제 아스팔트(`asphalt_02`)와 닳은 콘크리트(`concrete_floor_worn_001`)만 바꾸고, 나머지 21세트는 512 px 사본을 그대로 씁니다(`materials.js` `SMALL_FOR_GOOD` · `lastUrl`).

- 줄어든 양(`vite build`, 헤드리스, 전 · 후를 번갈아 전 다섯 번 · 후 세 번)
  - `device_limits.mjs --only windows` 의 끝 텍스처: 1,738 MB(다섯 번 가운데 한 번은 1,786) → 1,574 MB(세 번 모두). 164 MB 줄어듦
  - GPU 요청량의 최대: 2,205 ~ 2,261 → 2,040 ~ 2,090 MB. 윈도우의 한도를 2,500 → 2,330 MB 로 낮춤
  - 시작 뒤 받는 양(`loadbudget.mjs --only desktop`, 한 번씩): 38.57 → 35.95 MB, 171 → 151파일. 시작 전은 28.1 MB 그대로
- 화면 비교: 한 페이지에서 시간을 멈추고(`record.step(1e-6)`, SMAA, 1920 × 1080, 배율 1.0) 거칠기 맵만 원본 · 1024 · 512 로 바꿔 같은 카메라로 찍음. 값은 원본과의 차이의 평균(0 ~ 255)

| 자리 | 512 | 1024 | 원본끼리 다시(흔들림) | 거칠기 0.5 한 값(대조) |
|---|---|---|---|---|
| 걷는 시점 여덟 곳 | 0.002 ~ 0.045 | 0.002 ~ 0.027 | 0.004 ~ 0.015 | 0.07 ~ 1.10 |
| 해 쪽을 보는 여덟 곳 | 0.002 ~ 0.276 | 0.003 ~ 0.144 | 0.004 ~ 0.019 | 0.16 ~ 3.48 |
| 아스팔트를 2.6 m 앞에서, 해를 마주 보고 | 1.040 | 0.584 | 0.000 | 8.69 |
| 닳은 콘크리트를 같은 방법으로 | 0.361 | 0.000(원본이 1024) | 0.000 | 1.50 |
| 다른 재질 19세트를 같은 방법으로 | 0.008 ~ 0.300 | 0.000 ~ 0.132 | 0.000 ~ 0.061 | 0.37 ~ 12.5 |

  - 아스팔트: 512 에서는 해를 마주 보고 발밑을 볼 때 자갈의 반짝임이 흐려져 원본과 구별됨. 타일 한 장이 7 m 라 512 px 의 한 점이 14 mm. 1024 도 2.6 m 앞에서는 조금 흐려져 원본을 그대로 둠(21 MB). 해 쪽을 보는 여덟 곳에서 가장 큰 0.276 도 아스팔트
  - 닳은 콘크리트(평지붕, 개울 · 연못의 돌): 512 에서는 가는 긁힌 자국이 사라져 구별됨. 타일 5 m. 원본을 그대로 둠(5 MB)
  - 아스팔트를 원본으로 둔 채 같은 열여섯 곳을 다시 찍음: 걷는 여덟 곳 0.002 ~ 0.008(흔들림 0.003 ~ 0.013), 해 쪽 여덟 곳 0.002 ~ 0.034(흔들림 0.003 ~ 0.015). 가장 다른 400 px 칸을 나란히 놓고 구별되지 않음. 콘크리트도 원본으로 두기 전의 값
  - 그 밖의 재질: 가장 많이 다른 회색 회벽(0.300) · 기와(0.194)도 가장 다른 400 px 칸을 나란히 놓고 구별되지 않음
  - 버즘나무 · 목련 줄기는 가까이 찾아가 따로 찍음(여섯 곳): 512 의 차이 0.004 ~ 0.064 로 흔들림(0.005 ~ 0.106) 안
  - 배율 1.5(고해상도 화면)에서는 비교하지 않았음
- 비교할 때의 함정: 이미 올라간 텍스처의 `source.data` 만 바꾸면, 장면에 없는 바탕 텍스처가 저장 공간을 쥐고 있어 작은 그림이 2048 px 의 한 귀퉁이에만 올라감(1024 가 512 보다 더 다르게 나와 알아챔). 새 `Source` 를 가진 텍스처를 재질에 끼워 비교함

### 성능: 폰의 압축 텍스처 (2026-12-23)

보통 모드의 폰(안드로이드 전부, 6 GB 넘는 아이폰)도 텍스처의 일부를 GPU 압축 KTX2 사본으로 받습니다(`<이름>_phone.ktx2` 85장, 저장소 15.3 MB). 크기는 그림일 때와 같고(1024 · 512 px), 목록과 품질은 `tools/lite_textures.py` 의 `PHONE`, 기록은 `tools/phone_ktx_sources.json` 입니다. 작은 텍스처 모드의 사본(`*_lite.ktx2`)은 그대로입니다.

| 종류 | 방식 | 장 | 전의 파일 → 사본 |
|---|---|---:|---|
| 잎(네 계절) | ETC1S, 품질 255 | 40 | 9.92 → 10.37 MB |
| 푸른 관목의 겉면(회양목, 여름 철쭉) | ETC1S 192 | 2 | 0.33 → 0.44 MB |
| 거칠기 512 px(아스팔트 · 회색 회벽 빼고) | ETC1S 128 | 22 | 0.56 → 0.70 MB |
| 동상의 ORM | ETC1S 255 | 4 | 0.64 → 0.89 MB |
| 간판 · 현수막 · 포스터 · 가게 앞면 | UASTC | 17 | 1.61 → 2.89 MB |

- 줄어든 양(`device_limits.mjs --only android`, `vite build`, 전 두 번 · 후 세 번): 끝 텍스처 796 → 535 MB, GPU 요청량의 최대 1,018 ~ 1,021 → 757 ~ 760 MB. 안드로이드의 한도를 1,150 → 850 MB 로 낮춤. 아이폰의 길은 268 MB(끝 텍스처 144)로 그대로 통과
  - 이 기계의 GPU 는 두 방식을 모두 BC7(픽셀당 1 바이트)로 풂. 폰의 ETC1S 는 ETC2(0.5 바이트, 알파가 있으면 1), UASTC 는 ASTC 4×4(1 바이트), ASTC 가 없으면 ETC2
  - BC7 · DXT 를 못 쓰는 척하게 하면 이 기계도 ETC2 로 풂: 끝 텍스처 519 MB, 최대 741 MB. ASTC 가 있는 폰은 간판이 픽셀당 1 바이트라 셈으로 끝 텍스처 527 MB. 어느 쪽도 헤드리스의 535 MB 를 넘지 않음
- 받는 양(`loadbudget.mjs --only touch`): 시작 전 28.10 → 28.63 MB(+0.52, 그 가운데 변환기 0.29), 시작 뒤 20.47 → 22.29 MB(+1.82, 대부분 동네의 간판 1.25)
- 시작 버튼까지의 시간(같은 도구, 전 · 후 빌드를 순서를 뒤집어 가며 번갈아)

| 조건 | 전 | 후 |
|---|---|---|
| 망 제한 없음, 다섯 쌍 | 8.1 ~ 8.4초(평균 8.20) | 8.3 ~ 8.4초(8.34) |
| 40 Mbps · 왕복 40 ms, 네 쌍 | 10.3 ~ 10.5초(10.40) | 10.1 ~ 10.4초(10.25) |
| CPU 코어 둘만, 네 쌍 | 11.4 ~ 11.7초(11.50) | 11.4 ~ 11.9초(11.63) |

  - 처음에는 0.4초 느렸음(8.1 ~ 8.2 → 8.5 ~ 8.6초): 변환기(wasm)를 첫 사본이 다 온 뒤에야 받고, 워커 둘이 잎 열몇 장을 풀었음. 변환기를 렌더러가 생길 때 미리 받고(`transcoderEarly`) 워커를 그림과 같은 넷까지 두어 없앰
  - 워커는 3초 동안 할 일이 없으면 끝냄(`loadKtx`). 봄 · 가을로 바꿀 때 다시 띄움
  - 변환기를 받지 못하면 그림으로 받음(wasm 을 404 로 막아 확인: 끝까지 실리고 텍스처의 양이 전과 같음)
- 화면 비교: 한 페이지에서 시간을 멈추고(`record.step(1e-6)`, SMAA, 888 × 1720, 배율 1.0) 사본과 그림을 바꿔 끼워 같은 카메라로 찍음. 걷는 시점 여덟 곳의 차이 평균(0 ~ 255)

| 계절 | 차이 | 그림끼리 다시(흔들림) |
|---|---|---|
| 5월 | 0.16 ~ 0.64 | 0.001 ~ 0.008 |
| 4월 | 0.15 ~ 0.67 | 0.002 ~ 0.011 |
| 10월(동상 색 맵도 사본일 때) | 0.14 ~ 0.67 | 0.002 ~ 0.008 |

  - 차이는 거의 잎 가장자리의 화소. 계절마다 가장 다른 400 px 칸을 넷씩 나란히 놓고 구별되지 않음. 나무 임포스터도 하늘에서 본 네 장(5월 · 10월, 전 · 후 빌드)에서 구별되지 않음
  - 재질마다 1.5 ~ 4 m 앞까지 다가가 해를 마주 보고도 찍음: 간판의 글자, 동상의 ORM, 나머지 거칠기는 구별되지 않음
- 그림으로 되돌린 것
  - 꽃 핀 관목의 겉면(`hedge_azalea` · `_red` · `_violet` · `_spring` · `_autumn`, `hedge_pansy`, `hedge_summerbed`): ETC1S 는 4 × 4 칸에 색조가 하나라 초록 속의 붉은 꽃이 몇 m 앞에서 뭉개짐. 붉은 철쭉은 밉 단계 0 ~ 3 의 PSNR 이 30 · 26 · 23 · 21 dB 이고 품질을 255 로 올려도 같음. UASTC 는 장마다 1.0 MB(WebP 0.17 MB)
  - 동상의 색 맵: 용재 좌상을 1.6 m 앞에서 보면 청동에 초록빛 얼룩이 생김
  - 아스팔트 · 회색 회벽의 거칠기: 해를 마주 보고 2.6 m 앞에서 반짝임이 흐려짐
- 처음부터 넣지 않은 것: 노멀 맵(UASTC 512 px 는 장마다 0.31 MB 로 WebP 의 다섯 배, 22장이면 시작 전 +5 MB. ETC1S 는 31 dB), 벽 · 땅의 색 맵(ETC1S 는 `red_bricks_02` 가 33 dB, UASTC 는 장마다 1.2 MB), 간판의 ETC1S(글자가 25 dB)
- 먼 건물 대역(`farlod.js` `texMean`)은 텍스처의 그림을 줄여 평균색을 읽는데 압축 텍스처에서는 읽을 수 없음. 사본의 기록에 평균색을 함께 적어 씀. 전 · 후 77칸의 정점 수와 평균색이 같고 거칠기는 0.674 → 0.678(캔버스가 버림으로 읽던 몫)
- 실제 폰(BrowserStack Galaxy S23, Android 13, 청송대 개울 곁 `?memo=f0743e3e6a19&gpulog`, 2026-12-23)
  - 45초 걸은 뒤 텍스처: 배포 전 648 MB → 배포 뒤 475 MB(두 번 모두). 최대 요청량 769 → 576 ~ 581 MB. 초당 30장은 그대로
  - 마지막 로딩 표시: 같은 배포판에서 압축을 켜고 끄며(`&skip=ktx`) 번갈아 세 번씩, 켬 9.1 ~ 10.2초, 끔 9.8 ~ 12.9초. 그 앞의 두 번은 9.0 · 23.6초였는데, 23.6초는 다시 나오지 않았고 까닭을 확인하지 못했음
- 남은 것: 실제 폰에서 봄 · 가을로 바꾼 뒤의 잎, 램 6 GB 넘는 아이폰(같은 길), 램이 적은 안드로이드

### 성능: 시작 전에 링크하는 프로그램 (2026-12-23)

셰이더 프로그램 하나를 링크하는 데 이 기계에서 20 ~ 40 ms 가 걸리고(후처리 · 깊이 프로그램은 2 ~ 12 ms), 병렬 컴파일을 쓰지 않는 길(안드로이드, Linux, 아이폰)은 「필름을 끼우는 중」에 그것을 차례로 기다립니다. 시작 버튼이 켜졌을 때 살아 있는 프로그램의 캐시 키를 모두 뽑아 무엇이 달라 갈라졌는지 보고, 값만 다르거나 「없어서」 갈라진 것을 모았습니다.

| 갈라진 까닭 | 전의 프로그램 | 한 일 |
|---|---:|---|
| 벽의 무늬: 패널(`wallG`) · 얼룩 지우기(`wallF`) · 둘 다 없음, 그리고 색을 빼는 `sat` 이 있는지 | 데스크톱 6, 폰 6 → 2 | 패널 · 얼룩은 유니폼 `uWallKind`, `sat` 은 기본값 1(`walltone.js`, `materials.js` `make`) |
| 벽이 아닌 타일 재질의 `sat` · 잔디의 `recolor` · 둘 다 없음 | 5 → 2 | 유니폼 `uSat` · `uRecolor` |
| 백양로 차도의 `contrast` 와 보도 | 2 → 1 | 유니폼 `uContrast`(1 이면 텍스처를 더 읽지 않음) |
| 그림이 없음(색만), PCSS 가 없음, 구운 해 그림자가 없음, 패치를 붙인 순서 | 12 → 4 | 1 × 1 흰 그림, 꺼 둔 PCSS · 해 그림자 유니폼, 순서 맞추기(`materials.js` `oneProgram`, `bakedshadow.js` `patchOff`) |
| 인스턴스도 구운 사본도 아닌 타일 메시 셋(돌계단, 연석) | 2 → 0 | 구운 사본의 프로그램으로. 속성이 없으면 그늘 · 닳음 · 풍화가 없는 값을 읽음(`unbaked`) |
| 까치에 개체 색이 없음, 신호등에 그림이 없음 | 4 → 2 | 흰 개체 색, 흰 그림(데스크톱은 까치의 깊이 프로그램도 하나 줄어듦) |

- 프로그램 수(여름, 정문에서 시작, `vite build`)

| 길 | 시작 버튼까지 링크 | 버튼이 켜질 때 살아 있는 것 | 여기저기 다닌 뒤 |
|---|---:|---:|---:|
| 데스크톱 | 114 → 93 | 108 → 87 | 139 → 108 |
| 폰(안드로이드) | 96 → 76 | 90 → 70 | 117 → 87 |
| 작은 텍스처 모드(아이폰) | 96 → 76 | 90 → 70 | 세지 않음 |

- 시간(헤드리스, 인텔 내장 GPU, 망 제한 없음, 전 · 후 빌드를 순서를 뒤집어 가며 다섯 쌍씩, 평균과 범위). 데스크톱 1280 × 800, 폰은 `device_rules.mjs` 의 화면 크기와 UA

| 길 | 「필름을 끼우는 중」 | 시작 버튼까지 | 버튼 뒤 10초 걷기의 가장 긴 간격 |
|---|---|---|---|
| 데스크톱 | 2.87(2.82 ~ 2.95) → 2.24초(2.19 ~ 2.29) | 9.20 → 8.42초 | 282(247 ~ 330) → 254 ms(228 ~ 280) |
| 안드로이드의 길 | 2.54(2.49 ~ 2.63) → 2.01초(1.95 ~ 2.08) | 8.31 → 7.83초 | 241(220 ~ 265) → 253 ms(224 ~ 278) |
| 아이폰의 길 | 2.38(2.31 ~ 2.45) → 1.89초(1.84 ~ 1.92) | 8.04 → 7.70초 | 226(219 ~ 239) → 219 ms(205 ~ 228) |

  - 버튼을 누른 뒤 10초 동안의 링크도 줄어듦: 데스크톱 27 → 17, 안드로이드의 길 26 → 17, 아이폰의 길 15 → 13개. 뒤로 미룬 프로그램은 없음
  - 실제 폰의 마지막 로딩 표시(BrowserStack, 배포 전과 후에 따로 측정. 번갈아 측정한 것이 아니라 기기 · 망의 차이가 섞였을 수 있음)
    - 아이폰 13: 22.4 ~ 24.4초(세 번) → 19.2 ~ 21.5초(네 번). 그 뒤의 배포판에서도 셰이더 캐시가 없는 접속은 18.5 ~ 19.4초(여섯 번)
    - 갤럭시 S23: 9.1 ~ 10.2초(세 번) → 7.9 ~ 8.7초(세 번). 그 뒤 측정에서 같은 셰이더로도 7.6 ~ 9.4초와 13 · 14초까지 흩어져, 빨라졌다고 말하기에는 모자람
  - Mesa 의 셰이더 캐시(`~/.cache/mesa_shader_cache`)가 비면 이 단계가 2.9 → 4.2초로 길어짐(`MESA_SHADER_CACHE_DISABLE=true`, 고치기 전 빌드). 셰이더를 고친 빌드는 한 번 열어 캐시를 채운 뒤에 비교함
- 프레임 시간(1920 × 1080, 배율 1 고정, 해상도 자동 조절 끔): 그대로
  - 백양로 가운데에서 7초씩 세 번 · 번갈아 여섯 쌍(18번씩)의 중앙값 32.5 → 32.2 ms
  - 네 초씩 번갈아 여덟 쌍의 평균: 언더우드관 앞 24.9 → 24.7, 연세로 21.3 → 21.3 ms. 백양로는 한 번의 방문에서 32.8 → 32.7, 다른 방문에서 31.8 → 32.3 ms 라, 위의 더 긴 측정으로 다시 확인했음
- 계절을 처음 바꿀 때의 가장 긴 간격(번갈아 열 쌍의 평균과 범위): 10월 411(235 ~ 518) → 472 ms(242 ~ 549), 4월 473(314 ~ 599) → 418 ms(285 ~ 596). 한 번마다의 차이가 커서 전 · 후를 가릴 수 없음. 새로 링크하는 것은 전 · 후 모두 2개. 실내(학생회관 · 도서관)에 들어갈 때는 두 쌍에서 386 ~ 429 → 398 ~ 403, 768 ~ 790 → 772 ~ 780 ms
- 화면 비교: 전 빌드 두 번과 후 빌드를 같은 카메라로 찍음(시간을 멈추고 SMAA, 사람 · 도는 차 · 잔디 · 새를 숨기고 바람과 구름 그림자를 멈춤). 이렇게 하면 같은 빌드를 두 번 찍은 화면이 거의 같아져 셰이더의 차이가 드러남
  - 데스크톱 5월 410장(걷는 시점 열 곳, 재질 200종을 앞뒤에서 약 5 m 거리로): 398장이 같음. 나머지는 개울의 물결, 쪽지의 펄럭임, 연석이 조금 늦게 놓인 것
  - 폰의 길 70장, 데스크톱 10월 · 4월 열 곳씩: 분수의 물, 쪽지, 연석, 두 번 찍을 때마다 카메라 자리가 조금씩 어긋난 백양로 말고는 같음. 10월의 백양로와 연석, 4월의 백양로는 고정 카메라로 더 기다렸다 찍어 같은 것을 확인. 그 뒤 먼 산의 나무(`far_forest`)를 모으는 데서 뺐고(함께 쓰는 재질이 없음), 그 마지막 빌드는 데스크톱 5월 열 곳이 모두 같음
- 함정: 구운 사본은 원본의 패치를 앞에 되풀이하므로, 원본이 해 그림자를 받은 뒤에 만든 사본은 키가 `…|sun1|bake` 가 되어 같은 셰이더를 한 번 더 링크했음. `patchShader` 가 사본에는 `sun1` 을 제 것으로 맨 뒤에 다시 붙임(늦게 들어오는 칸에도 해당)
- 흰 그림을 받은 재질은 `m.map` 이 비어 있지 않음. 그림이 있는지는 `hasPicture` 로 물음(`farlod.js` · `carmesh.js`)
- 그대로 둔 것
  - 정말 다른 셰이더: 땅과 길가 잔디, 사람, 나무(잎 · 줄기 · 임포스터), 관목, 유리, 물, 현수막 · 깃발의 바람, 단색 묶음(`solid`), 후처리
  - 정점 쪽 차이(인스턴스인지, 정점 색이 있는지)와 양면인지: three 의 키에 들어 있어 유니폼으로 옮길 수 없음. 양면으로 맞추면 뒷면까지 그림
  - 재질 하나에 하나인 것: 동상의 ORM, 한글탑의 글자(잘라 내기), 선돌(요철), 공중전화(금속 맵), 이음매를 그리는 연석. 모으려면 다른 재질이 텍스처를 더 읽거나 잘라 내기를 켜야 함
  - `water_spray` 의 두 번째, `far_forest` 의 두 번째는 바로 앞 프로그램과 거의 같아 4 ~ 9 ms

### 성능: 시작 전에 받는 해 그림자 · 환경광 (2026-12-23)

시작 버튼 전에 받는 양이 데스크톱 28.13 MB, 폰 28.63 MB 로 늘어 있어, 큰 파일 둘을 시작 전에는 작은 사본으로 받게 했습니다(`tools/first_textures.py`, 기록은 `tools/first_sources.json`. 원본과 맞지 않는 사본은 빌드가 내보내지 않고 원본을 받으며, `npm test` 가 멈춤).

- 구운 해 그림자(`sun_shadow.webp` 2.52 MB): 시작 전에는 두 장 0.80 MB
  - 정문 · 제1공학관 둘레(x −330 ~ 130, y −505 ~ −60 m) `sun_shadow_near.webp` 0.34 MB: 원본 그대로(무손실). 그 안에서는 원본으로 바뀌어도 화소가 같음
  - 전체를 3분의 1로 줄인 `sun_shadow_far.webp` 0.46 MB(텍셀 94 cm)를 원래 크기로 늘려 올리고, 그 위에 앞의 것을 덮음(`bakedshadow.js` `load`)
  - 버튼이 켜지면 원본을 받아 같은 텍스처에 500줄씩 한 프레임에 한 번 올림(`full`, `materials.js` `paste`). 한 번에 12 ~ 14 ms(전체를 한 번에 올리면 35 ~ 37 ms). 셰이더 · GPU 메모리는 그대로
- 작은 텍스처 모드(아이폰)는 어차피 2,048 px 로 줄여 쓰므로 그 크기의 사본 한 장(`sun_shadow_2k.webp` 0.87 MB, 손실 q90)만 받고 바꾸지 않음
- 환경광(`env_1k_nosun.hdr`, gzip 0.99 MB): 같은 값을 무손실 WebP 로 0.44 MB. 위 절반이 빛의 세 채널, 아래 절반이 공통 지수(`env.js`). 만든 반정밀도 값 2,097,152개가 `RGBELoader` 의 것과 모두 같음. 읽지 못하거나, 지문 추적을 막느라 canvas 의 화소를 바꿔 주는 브라우저면 `.hdr` 를 받음

받는 양(`loadbudget.mjs`, 작은 텍스처 모드는 같은 방식의 서버로 아이폰의 UA · 화면, 버튼 뒤 10초까지):

| | 시작 전 | 시작 뒤 | 모두 |
|---|---|---|---|
| 데스크톱 | 28.13 → 25.82 MB | 35.95 → 38.47 MB | +0.21 MB |
| 폰 | 28.63 → 26.34 MB | 22.29 → 24.80 MB | +0.22 MB |
| 작은 텍스처 모드 | 25.02 → 22.80 MB | | −1.8 ~ −2.2 MB |

시작 버튼까지의 시간(헤드리스 인텔 내장 GPU, 40 Mbps · RTT 40 ms, 서비스 워커 끔, 전 · 후 빌드를 순서를 바꿔 가며 길마다 네 쌍. 버튼이 켜지면 바로 누름):

| | 전 | 후 | 쌍마다의 차이 |
|---|---|---|---|
| 데스크톱 1280 × 800 | 10.52 ~ 10.63초 | 10.05 ~ 10.14초 | −0.46 ~ −0.51초 |
| 안드로이드의 길 | 9.60 ~ 9.86초 | 9.04 ~ 9.33초 | −0.49 ~ −0.57초 |
| 작은 텍스처 모드 | 9.28 ~ 9.51초 | 8.74 ~ 8.92초 | −0.49 ~ −0.64초 |

- 뒤로 미룬 원본 해 그림자: 버튼 뒤 1.3 ~ 1.6초에 다 받고, 1.9 ~ 2.9초에 화면의 것과 다 바뀜. 그만큼 동네가 데스크톱에서 0.01 ~ 0.7초, 안드로이드의 길에서 0.1 ~ 0.6초 늦게 들어옴. 캠퍼스 전체가 들어오는 때와 버튼 뒤 10초 동안의 가장 긴 프레임 간격(0.22 ~ 0.31초)은 전 · 후의 차이가 흔들림 안

- 화면(전 · 후, 정문의 첫 화면과 버튼을 바로 누른 뒤 제1공학관의 1초 · 3초, 세 길 모두): 빈 곳이나 어긋난 그림자가 없음. 다 받은 뒤 GPU 의 그림자 지도는 원본과 텍셀이 모두 같음
- 실제 폰(BrowserStack, 배포판 4d0e237c 에서 `&skip=first` 로 켜고 끄며 번갈아): 빨라지지도 느려지지도 않음. 망이 빨라 받는 시간의 차이가 드러나지 않음
  - 갤럭시 S23 새 세션의 첫 접속, 다섯 번씩: 켬 7.6 ~ 8.9초(평균 8.2), 끔 7.8 ~ 9.4초(평균 8.3). 한 세션에서 파일이 캐시에 있을 때, 네 번씩: 7.0 · 6.9초
  - 아이폰 13, 네 번씩: 셰이더 캐시가 없으면 켬 18.5 · 18.9초, 끔 18.6 · 19.0 · 19.1초. 있으면 켬 7.4 · 9.3초, 끔 7.5초
  - 배포 뒤 S23 에서 13.1 · 14.3초가 한 번씩 나왔음. 14.3초는 텍스처를 3초쯤 기다린 접속이었고, 그 뒤 새 세션 열네 번에서는 다시 나오지 않았음(까닭은 확인하지 못함)
- 남은 차이: 폰에서 정문 둘레 밖(도서관 · 언더우드관 앞 등)을 출발지로 골라 버튼이 켜지자마자 누르면, 원본이 올 때까지 땅 그림자의 가장자리가 흐리다가 또렷해짐. 데스크톱은 가까운 곳을 실시간 그림자로 그려 드러나지 않음
- 하지 않은 것
  - 동네 조각만 떼어 내기: 무손실로 0.34 MB 뿐이라 모자람
  - 전체를 한 장의 작은 지도로 시작: 2분의 1 은 손실 q75 로도 0.59 MB 이고 정문 앞 그림자가 교체 때 바뀜. 가까운 곳은 그대로, 먼 곳만 흐리게 한 원래 크기의 한 장은 손실 q90 으로 1.4 ~ 1.9 MB 라 두 장보다 큼
  - 환경광을 512 × 256 으로: 유리 · 물의 반사가 흐려짐. 값이 같은 WebP 로 목표에 닿아 줄이지 않음
  - 정문에서 먼 것만 쓰는 소품 · 사람 · 벽 텍스처를 더 뒤로: 목표에 닿아 고르지 않음. 다시 늘면 여기부터 봄(폰의 여유는 0.16 MB)

### 신촌역 안: 따로 받는 실내 장면 (2026-12-05)

로터리의 2호선 출입구에서 「신촌역 안으로 들어가시겠습니까?」에 답하면 역 안을 따로 된 장면으로 그립니다(`web/src/subway.js`, 고증 [4.10.13](reference/고증/4.10.13_신촌역_안.md)). 출입구 여덟이 한 역으로 이어져, 들어온 곳과 다른 출입구로 나올 수 있습니다.

- 받기: `import('./subway.js')` 를 들어가기를 누른 뒤에 부름. 빌드의 따로 된 조각(20 KB, gzip 8 KB)이고 모델 · 텍스처 파일은 없음
  - 벽 · 바닥 · 천장의 타일, 계단 디딤, 안내판, 전동차 옆면은 캔버스에 그림. 사람은 이미 받은 캐릭터를 씀
  - 곡선 승강장(2026-12-16): 승강장 층은 곧은 배치의 (x, y)로 짓고 `bend()` 로 굽혀 그림(가운데 24 m 는 곧게, 그 밖은 반경 215 m 의 원호: `PF_FLAT` · `PF_R`). 긴 면은 3.6 m 조각으로 나누고(`pieces`), 뒤 벽의 타일은 굽히기 전의 길이로 uv 를 줌(`Builder.strip`). 걷는 이의 벽 · 등 · 안내판 · 기다리는 사람도 같은 함수로 옮김. 전동차 스무 칸은 인스턴스 메시 셋(옆면 · 지붕 · 끝)이고 칸마다 곡선 위에 놓음
  - 휜 대합실(2026-12-17): 대합실의 바닥 · 개찰구 · 울타리 · 기둥 · 승강장 계단 여덟도 곧은 배치로 짓고 `bend()` 로 굽힘. 틀(frame)에 `bent` 를 두면 그 틀의 (u, v)를 곧은 배치로 옮긴 뒤 굽히고, `m: -1` 이면 v 를 뒤집어 반대쪽 손의 계단을 같은 코드로 그림(면의 앞뒤는 `Bent.quad` 가 되돌림). 대합실의 벽 · 천장은 곡선의 현 아홉을 방으로 두어 `roomWalls` 가 통로와 함께 만듦. 걷는 이의 자리를 곧은 배치로 되돌리는 `unbend()` 로 개찰구 · 운임 구역 · 장소 이름을 판정
- 평면(`stationPlan`): campus.json `town.entrances` 에서 계산. 모퉁이마다(`CORNERS`) 계단 둘의 발치를 잇는 홀, 홀에서 대합실로 가는 통로를 방이라는 돌려 놓은 네모로 두고, 방이 겹치는 곳을 이음
  - 짜임은 지금의 역 이용안내도에서 읽음(2026-12-17, 고증 4.10.13): 선로를 따라 긴 대합실, 1 ~ 4번은 북쪽 한가운데의 목(`NECK`)으로, 7 · 8번 홀은 남서쪽 끝에 맞닿고, 5 · 6번은 남동쪽 통로로. 개찰구는 서 · 동 두 묶음(`PENS`)에 승강장별 한 줄씩, 줄마다 그 승강장으로 내려가는 계단 둘
  - 벽(`roomWalls`): 방의 네 변을 다른 방의 변과 만나는 점에서 자르고, 조각의 바깥 5 cm 가 다른 방 안이면 열어 둠(그 방의 천장이 낮으면 그 높이부터 인방). 나머지는 벽 · 걷는 이의 벽
  - 바닥 · 천장은 겹쳐 그려도 같아 보이게 세계 좌표로 무늬를 깖. 통로는 두 끝을 평평하게 두고 그 사이를 비탈로(모퉁이 홀과 대합실의 높이 차)
  - 출입구 계단: 첫 20단과 참은 거리 모형과 같고, 둘째 계단의 단 수를 모퉁이 홀의 깊이로 정함
- 계단 위의 거리: 들어가는 순간 출입구 앞 눈높이에서 `CubeCamera` 로 캠퍼스 장면을 한 번 찍어(데스크톱 512 px, 폰 256 px) 역 장면의 하늘 구에 붙임. 걷는 이 자신은 숨기고 찍음
  - `scene.background` 는 HQ 경로(N8AO)가 그리지 않고, 먼 평면(깊이 1)에 남은 화소는 검게 나옴: 하늘 구를 보통 면으로 그림. 반지름 450 m(60 m 일 때는 200 m 승강장의 먼 끝이 구 뒤로 가려져 거리 그림이 보였음)
  - 해의 원반이 반정밀도 범위를 넘어 무한대가 되면 TAA 이력에 NaN 으로 남아 그 자리가 계속 검었음: 셰이더에서 0 ~ 40 으로 자름
- 역 안의 프레임(`main.js` `frame` 의 앞): 걷는 이 · 전동차 · 역 장면만 갱신하고 `post.draw`. 캠퍼스 · 거리의 사람 · 차 · 나무 · 그림자는 갱신하지도 그리지도 않음
  - post 의 두 패스(`post.ao.scene` · `post.render.scene`)를 역 장면으로 바꾸고, 나올 때 되돌림
  - 걷는 이: `player.col`(역의 벽) · `walk`(보이지 않는 걷는 면: 계단마다 비탈) · `walls`(없음) · `hf` · `lift` 를 바꿔 끼우고 되돌림. 들어가면 바로 조작(시점은 그대로, 뛰기도 됨)
  - 들어가기: 열기 키, 또는 출입구 열린 끝으로 걸어 들어갈 때(`walksIn`: 열린 끝 앞 1.6 m 안, 구멍 쪽을 보고 걸음) 묻기. 「아니오」 뒤에는 그 출입구를 벗어날 때까지 묻지 않음(`subwayDeclined`)
  - 벽 타일: `Builder.strip` 은 (u, h) 로 무늬를 깔아, 비스듬한 벽을 0.3 ~ 0.6 m 조각으로 나눠도 줄눈이 이어짐(전: 조각마다 무늬가 새로 시작해 물결졌음)
  - 벽은 세 벌: 걷는 이의 벽(`Colliders`)에는 높이가 없어, 들어온 계단 위 보도의 벽(`colTop`), 계단 · 통로 · 대합실의 벽(`col`), 승강장 · 승강장 계단의 벽(`colPf`)을 따로 두고 `update` 가 걷는 이의 자리 · 높이로 `player.col` 을 바꿈. 한 벌일 때는 보도 둘레의 벽이 밑의 통로를 막았음. 승강장 계단의 옆벽은 대합실 바닥 밑 부분을 `colPf` 에만 둠
  - 나가기: 들어온 계단은 보도 위로 올라서면, 다른 계단은 위쪽 2 m 안에 들면 그 출입구 앞 거리로 나감(그 계단 위의 보도는 짓지 않음)
  - 개찰구: 틈마다 막대의 벽. `Colliders.addPolygon` 이 돌려주는 것에 `off` 를 켜면 걷는 이가 지나감(`resolve` · `clear` · `insideBuilding` 이 건너뜀). 승차권(`ticket`: 없음 → 삼 → 안)이 있을 때 바깥쪽에서, 안쪽에서는 늘 열림
  - 표 사기: `prompt` · `action` 을 `main.js` 의 안내 문구 · 열기 키(`openNearby`)가 부름
  - 쪽지(`memos.js`): 들어가면 쪽지 묶음(`memos.group`)을 역 장면으로 옮기고, 붙일 벽을 `camMeshes`, 장소 이름을 `Subway.placeAt`(대합실 · 승강장 · 승강장 계단 · N번 출구 쪽)으로 바꿈(`memos.enter` · `leave`)
    - 쪽지마다 보이는 곳(`zone`, `doors.js` `zoneOf`): 역 둘레 네모(`ST_BOX`) 안에서 그 자리 땅(`hfNear`)보다 2 m 넘게 낮으면 역 안에서만, 땅 + 0.5 m 보다 낮으면 양쪽(출입구 계단), 나머지는 캠퍼스에서만 그리고 읽음. 서버 · DB 는 그대로
    - 「그곳으로 가기」: 역 안 쪽지면 가장 가까운 출입구로 들어가 쪽지 앞 1.8 m 의 바닥(쪽지 높이에서 아래로 찾음: 승강장이 대합실 밑에 있음)에 세우고, 개찰구 안쪽이면 승차권을 「안」으로 둠
  - 3인칭 카메라: `player.camClip` 이 머리에서 카메라로 광선을 쏘아 벽 · 천장 앞 0.35 m 에 세움(`camMeshes`, BVH). 전에는 카메라가 2.7 m 천장 위로 나가 역 바깥이 보였음
- 거리에서 본 출입구(`blender/town.py` `entrances`): 계단 · 타일 벽 · 손잡이는 `campus_town.glb` 에. 그 위의 땅은 `terrain.js` 가 구멍의 네모 여덟(`uPitA` · `uPitB`, campus.json `town.entrances` 에서)을 `discard` 로 뚫음. 로터리 둘레의 네모(`uPitBox`) 밖에서는 검사하지 않음. 땅 지도의 B(구멍 칠)는 이제 읽지 않음
- 측정(데스크톱 헤드리스, 한 화면): 역 안 draw call 58 ~ 66 · 삼각형 2.8 ~ 3.3만, 같은 때 거리 130 · 63만. 거리를 걸을 때 더해지는 것은 0.25 초마다 출입구 여덟과의 거리 계산뿐
- 걷는 곳(같은 날): 명물길(`yro97.MYEONGMUL_LINES`)과 성산로 동쪽 끝 너머의 찻길 · 남쪽 보도(`ssr97.layout` `ext_poly`)를 `walk_open` 에 더함. 이미 그려진 곳이라 그리는 양은 그대로이고, 늘어난 것은 campus.json 의 막(colliders 6,704 → 7,476개, 8 m 칸으로 걸러 읽음)

### 중앙도서관 실내: 두 번째 실내 장면 (2026-12-09)

중앙도서관 정면 가운데 칸 앞 테라스에서 「중앙도서관 안으로 들어가시겠습니까?」에 답하면 1층 로비에 들어서고, 계단 · 승강기로 6층까지 오갑니다(`web/src/library.js`, 고증 [3.2.3](reference/고증/3.2.3_중앙도서관_열람실.md)). 처음에는 3층 열람실 하나였고 같은 날 층을 더했습니다.

- 실내 공용: `indoors.js` `Indoors` 는 실내를 한 자리(`here`)로 다룸. 모든 실내가 같은 들어가기 · 나오기(`enter` · `leave`, 장면을 거는 일은 `_mount`)와 문(`doors.js` `Doors.all`)을 씀
  - 실내 객체가 갖출 것: `kind` · `title`(HUD 의 장소) · `hush`(바깥 소리의 크기) · `zone`(쪽지) · `camLift`, `scene` · `col` · `walkMesh` · `camMeshes` · `camClip`, `start()`(들어선 자리 · 방향, 있으면 높이 `z`) · `out(no)`(나온 자리 · 방향), `update` · `prompt` · `action` · `placeAt` · `dispose`, 있으면 `backdrop` · `populate` · `paidAt` · `holds(z)`(이 장면의 쪽지인지) · `arrive(at)`(쪽지로 갈 때 설 자리)
  - `indoors.js` 가 실내 객체에 주는 것: `onLeave` · `say`(알림), 도서관에는 `onFloor(층, where)`(층 바꾸기) · `pick(물음, 고를 것)`(고르는 창 `#pick-ask`, 승강기의 층)
  - 캔버스 그림과 면을 짓는 `Builder` 는 `web/src/indoorkit.js` 에 두고 두 실내가 같이 씀
  - 첫 페이지의 「실내」 탭(`index.html` `#indoor`, `home.js` `loadIndoor`, 목록은 `games.js` `INDOOR_LIST` · 도서관 층은 `LIB_FLOORS`)과 주소 `play.html?indoor=library|library1 ~ library6|subway|auditorium`: 출발 카드의 「들어가기」로 바로 그 실내 · 그 층에
  - 메뉴의 「실내」 탭(`play.html` `#mpanel-indoor`, `indoors.js` `go`): 신촌역(1번 출구 계단 위) · 도서관(1층 현관 안)과 「도서관 층으로 바로」(1 ~ 6층, 1층은 현관 안 · 다른 층은 남쪽 승강기 앞). 다른 실내에 있으면 먼저 나오고, 도서관 안에서는 층만 바꿈. 안에 있으면 「밖으로 나가기」(들어간 문 앞으로). 미니 게임 중에는 숨김
  - 묻는 창은 하나(`#subway-ask`)이고 물음 글을 문마다 바꿈. 화면이 어두운 사이의 글은 `#fade` 의 `data-wait`. 도구가 부르는 `__y97.enterSubway` · `subway` 는 그대로, 도서관은 `__y97.enterLibrary(at, 층)` · `libFloor(층, where)` · `library` · `libDoor`
- 문: 건물의 걷는 이 벽이 기둥 앞면(외곽선)이라 아케이드에 들어갈 수 없음. 그래서 정면 가운데 칸 앞 테라스(기둥 앞면에서 바깥 1.6 m 안, 칸 폭 4.8 m 안, 건물 쪽을 보고 걸을 때)에서 묻고, 나올 때는 같은 자리 1.2 m 바깥에 건물을 등지고 세움. 바닥 높이는 campus.json 의 `top_ground`(테라스, 해발 34.243 m)이고 헤드리스로 걸어 본 높이와 같음
- 층: 한 번에 한 층만 짓는 `Library(door, opts, 층, where)`. 계단을 몇 단(0.9 m) 오르내리거나 승강기 · 메뉴 · 쪽지로 층을 바꾸면 `indoors.js` `switchFloor` 가 화면이 어두운 사이에 새 층을 짓고 사람을 앉힌 뒤 옛 층을 버림. 걷는 이의 벽(2D)이 늘 한 층의 것이라 신촌역처럼 높이마다 `Colliders` 를 나눌 일이 없음
  - `where`: 어떻게 왔는지(`door`, `A-up` · `A-down` · `A-lift`, B 도 같음). 계단으로 오면 그 묶음의 계단 앞, 승강기로 오면 그 묶음의 승강기 앞. 들어선 자리의 높이는 `start().z` 로 바로 둠(`teleport` 는 400 m 위에서 걷는 면을 찾아 계단의 면에 설 수 있음)
  - 쪽지: 한 층의 쪽지만 그림(`memos.enter` 의 `only` ← `holds`). 「그곳으로 가기」는 쪽지 높이의 층(`doors.js` `libFloor`)을 지음
- 평면: 표 `FLOORS`(층마다 방: 상자들 `SLOT`, 채울 것 `kind`, 복도 쪽 문, 창 모양)와 모든 층에 같은 가운데(복도, 계단 · 승강기 묶음 둘: 홀 · 오르는 계단 · 내려가는 계단 상자)
  - 벽: 상자마다 네 변을 다른 상자의 끝과 문 자리에서 잘라, 바깥 0.05 m 의 점이 같은 공간의 상자면 트임, 다른 공간이면 칸막이(문이면 문틀 위만), 아무 상자도 아니면 바깥벽(건물 둘레면 창, 아니면 벽: 승강기 통 · 짓지 않은 방). 칸막이는 두께 없이 양쪽에서 한 면씩, 걷는 이에게는 면 뒤 0.15 m
  - 기둥: 가운데가 든 상자가 그 상자 안만큼 그림. 앞에 같은 공간이 있는 면만
  - 채울 것: 칸막이 책상 · 칸막이 없는 책상(기둥 사이 칸마다, 3층 열람실과 같은 규칙), 서가(칸마다 줄, 창가 칸은 책상), 신문대, 카운터, 칸칸이 선반, 복사기, 자판기 · 긴 의자, 배식대 · 긴 탁자. 문 앞 1.3 m 는 비움
- 장면: 바깥 건물(`blender/landmarks/central.py` `library`)의 칸 · 층 높이에 맞춰 지음. 기둥은 바깥 기둥의 줄(긴 면 6.824 m, 끝 면 6.93 m)에, 창은 위층 유리의 자리(기둥 앞면에서 2.52 m 안)에. 창은 커튼으로 닫혀 바깥을 그리지 않음(하늘 구 없음: 방이 닫혀 있어 먼 평면에 남는 화소가 없음). 1층 로비의 현관 유리는 밝은 면 하나, 6층은 창 없음
  - 3층 남동 모서리 열람실(25.2 × 18.7 m)은 처음의 생김새 그대로(커튼 · 액자 · 칸막이 책상 20개)
  - 걷는 이의 벽: 바깥벽 · 기둥은 보통 벽, 책상 · 서가는 `thin`(카메라가 안쪽으로 당겨지지 않게), 의자는 원
  - 1층 개찰구: 신촌역과 같은 팔(`o.off`), 다가가면 양쪽에서 열림. 현관 유리문 앞 1.1 m 에 들면 테라스로
- 받기: `import('./library.js')` 를 들어가기를 누른 뒤에 부름. 모델 · 텍스처 파일은 없음
- 측정: 한 층 짓기 0.07 ~ 0.15 초(node), 삼각형 3.2만 ~ 6.8만(사람 빼고, 6층이 가장 많음). 사람 한 명 2 ~ 3 ms 라 네 명마다 한 프레임 쉼
  - 데스크톱 헤드리스(사람 36명): 3층 그리기 호출 144 · 삼각형 44.6만, 6층 134 · 36.9만(삼각형 대부분이 사람). 층 바꾸기 1.1 ~ 1.3 초(어두워지기 · 짓기 · 사람 앉히기)
- 걷기 시험(헤드리스)
  - 층마다 걷는 이의 원(0.32 m)으로 0.25 m 칸을 홀에서 채워 나가 방마다 닿는 칸의 몫: 2 ~ 6층 모든 방 92 ~ 100 %(1층은 개찰구 팔이 닫힌 채라 개찰구 앞까지)
  - 정문 → 개찰구 → 복도 → A 계단으로 2층 → B 계단으로 3층 → 승강기로 6층 → A 계단으로 5 · 4층 → B 계단으로 3 · 2 · 1층 → 1층 내려가는 계단은 막힘 → 개찰구 → 현관으로 테라스. 6층 쪽지 자리로 바로
  - 곧은 길로 걷게 하면 책상 · 의자에 막히는 것은 정상(통로로 돌아감)

### 대강당 실내: 세 번째 실내 장면 (2026-12-10)

대강당 현관(유리문 세 칸 앞 포치)에서 「대강당 안으로 들어가시겠습니까?」에 답하면 로비에 들어서고, 1층 객석의 통로로 무대 앞까지, 양쪽 탑의 계단으로 3층 복도와 2층 객석 · 옆 객석까지 걷습니다(`web/src/auditorium.js`, 고증 [3.7.1](reference/고증/3.7.1_대강당_실내.md)). 신촌역 · 도서관과 같은 실내 자리(`indoor`)를 씁니다.

- 문(`doors.js` `auditoriumDoor`): 건물 외곽선의 첫 변(정면 34 m)에서 방향 · 폭을, 외곽선 전체에서 깊이(49.6 m)를 읽음
  - 묻는 자리: 가운데 세 칸의 문 줄에서 가장 가까운 점까지 2.2 m 안(`entranceNear`), 건물 쪽을 보고 걸을 때. 나올 때는 문 앞 1.3 m 에 건물을 등지고
  - 바닥 높이 `z: 40.49`(해발)는 포치의 걷는 면을 헤드리스로 측정한 값. 대강당 앞마당 · 포치를 다시 고르면 다시 측정해 고침
  - 주소 `play.html?indoor=auditorium`, 메뉴 · 출발 카드의 「실내」(`#in-auditorium` · `#in-auditorium-start`), 도구용 `__y97.enterAuditorium(at)` · `auditorium` · `audDoor`
- 틀: u 는 정면을 따라 북 → 남, v 는 안쪽(동), h 는 로비 바닥 위. 바깥 모형(`blender/landmarks/aud_cent.py` `auditorium`)의 local x · y 와 같은 방향이라 탑 7.72 m · 칸 3.72 m · 유리문 2.45 m 를 그대로 씀
- 걷는 이의 벽 세 벌: 발코니가 1층 뒤쪽 줄 위에, 3층 복도가 로비 위에 겹쳐 2D 벽 한 벌로는 안 됨(신촌역과 같은 함정)
  - `col0`(로비 · 1층 · 무대 앞), `colMid`(계단의 2층 높이: 양쪽이 닫힘), `col2`(3층 복도 · 발코니 · 옆 발코니)
  - `update` 가 걷는 이의 자리와 높이로 고름: 탑 안에서는 0.9 m 아래 · 5.6 m 위 · 그 사이, 그 밖에서는 1.8 m 위아래
  - 걷는 면은 층마다 따로 있고 `groundAt` 이 발 가까운 면을 고름. 계단은 비탈 면, 발코니는 줄마다의 단(0.27 m)
- 의자 2,159개: 등받이는 위가 둥근 그림(알파)의 앞뒤 면 두 장, 좌판은 윗면 · 앞면만, 줄마다 받침 하나와 양 끝 옆판. 모두 재질마다 한 메시로 합쳐 약 2.2만 삼각형. 구획은 `thin` 다각형으로 막아 통로만 걸음
- 앉은 사람: 도서관과 같은 방식(앉은 자세를 구워 모습마다 한 메시, `web/src/bakepose.js` 의 `bake` 를 두 실내가 같이 씀). 데스크톱 110명(모습 9), 폰 28명(모습 4)
- 빛: 그림자 지도 없음. 반구광과 옆 창 쪽의 약한 방향광. 발코니 · 옆 발코니 밑은 어두운 미장 재질을 따로 씀. 창 · 등 · 현관 유리는 빛나는 면(방이 닫혀 있어 하늘을 그리지 않음)
- 카메라: 낮은 천장 밑(로비 · 계단 · 복도 · 발코니 밑)에서만 `camTop` · `camDistMax` 로 낮고 가깝게, 강당에서는 그대로
- 쪽지: 구역 4(`memos.js` `_seen` 은 3 이상을 같은 구역끼리만 보임). `doors.js` `inAuditorium` 은 강당 몸체의 상자(정면 · 옆 · 뒤에서 0.35 m 안, 로비 바닥 −2.6 ~ +11.3 m)라 쪽지가 붙는 벽은 모두 그보다 안쪽에 둠
  - 「그곳으로 가기」: `indoors.js` `_arrive` 가 쪽지 앞 1.8 m 에 세우기 전에 실내의 `arrive(at)` 을 부름. 통로가 그보다 좁아 의자 구획 안에 설 수 있어서, 쪽지 바로 앞 바닥으로 층을 고르고 그 층에서 가장 가까운 빈 자리(0.2 m 간격의 고리, 4 m 까지)로 옮김
- 측정(헤드리스): 그리기 삼각형 폰 방식 7.7만(사람 포함), 프레임 16.6 ms
- 걷기 시험(헤드리스)
  - 걷는 이의 원(0.32 m)으로 0.25 m 칸을 로비에서 채워 나감: 7,876칸. 로비 · 1층 통로 · 무대 앞 · 두 계단 · 3층 복도 · 발코니 뒤 통로와 세로 통로 · 양 옆 발코니에 모두 닿고, 1 m 넘게 떨어지는 칸 없음
  - 목표 걷기: 로비 → 가운데 문 → 1층 통로 → 가로 통로 → 무대 앞 → 로비 → 북쪽 계단 네 번 꺾어 3층 → 복도 → 발코니 뒤 통로 → 발코니 앞 모서리 → 옆 발코니 끝. 3층에서 계단으로 로비까지 내려옴. 현관으로 걸어 나가 포치에 서고, E 로 다시 들어감
  - 쪽지 여덟 자리(로비 뒷벽, 발코니 밑 뒷벽, 발코니 뒷벽, 옆 발코니 옆벽, 1층 옆벽, 무대 앞, 3층 복도, 계단 벽)로 「그곳으로 가기」: 모두 그 층의 통로에 서고 움직일 수 있음
  - 메뉴: 캠퍼스 · 도서관에서 대강당으로, 대강당에서 「밖으로 나가기」

### 오늘의 책 실내: 네 번째 실내 장면 (2026-12-11)

연세로13길의 「한성」 1층 서쪽 칸, 오늘의 책 유리문 앞에서 「오늘의 책 안으로 들어가시겠습니까?」에 답하면 1층 가게 안에 들어섭니다(`web/src/bookshop.js`, 고증 [4.10.12.1](reference/고증/4.10.12.1_오늘의_책_안.md)). 같은 실내 자리(`indoor`)를 씁니다.

- 문(`doors.js` `bookshopDoor`): 앞면의 두 끝은 `tools/yro97.py` `LANE13` 의 「한성」 값을 그대로 적음(campus.json 에는 상자만 있음). 집을 옮기면 두 곳을 함께 고침
  - 유리문은 앞면 동쪽 끝에서 3.62 ~ 4.42 m. 묻는 자리는 문 앞 0.7 m 에서 2.2 m 안, 가게 쪽으로 걸을 때(`walksIn` 의 `front`). 나올 때는 문 앞 1.1 m 에 가게를 등지고
  - 높이 `z` 는 문 앞 0.4 m 의 땅(`hfNear`). 가게 바닥은 그보다 0.12 m 위(앞면의 돌 턱)
  - 문 앞 1.1 m 에 실제 쪽지가 있어, 쪽지가 가까워도 문 쪽으로 걸으면 묻게 바꿈(모든 문). 안내 글과 E 키는 쪽지가 먼저
  - 주소 `play.html?indoor=bookshop`, 메뉴 · 출발 카드의 「실내」(`#in-bookshop` · `#in-bookshop-start`), 첫 페이지의 실내 탭(`games.js` `INDOOR_LIST`), 도구용 `__y97.enterBookshop(at)` · `bookshop` · `onulDoor`
- 틀: u 는 앞면을 따라 집 동쪽 끝에서 서쪽, v 는 안쪽(남), h 는 가게 바닥 위. `face()` 가 원하는 방향으로 네 모서리의 감김을 바로잡아, 비스듬한 칸 · 의자처럼 축에 맞지 않는 면도 같은 함수로 그림
- 책장: 벽을 따라 `run()` 한 줄씩. 칸(약 0.9 m)마다 흰 옆판, 단마다 판과 책등 그림 한 장(그림 한 장에 2 m 짜리 책등 여덟 줄, 줄 · 자리를 무작위로 골라 씀). 안쪽 모서리 셋은 비스듬한 칸과 앞면 사이의 흰 띠
- 유리: 도서관 로비와 같이 문 앞 골목 눈높이의 큐브를 시선으로 읽음(`backdrop`). 동네 모형(`campus_town.glb`)은 제목 화면 뒤에 오므로 1초마다 장면의 자식 수를 세어 늘면 다시 그림
- 걷는 이의 벽: 한 벌(층이 하나). 방 테두리, 책장 줄, 평대, 계산대, 의자 · 서 있는 사람의 원
- 쪽지: 구역 5(`doors.js` `inBookshop`). 유리에서 1 m 안쪽부터라, 골목에서 가게 앞면에 꽂은 쪽지(걷는 이 앞 1.2 m)는 골목에 남음. 「그곳으로 가기」는 `arrive(at)` 이 가장 가까운 빈 바닥으로 옮김
- 사람: 계산대 뒤에 앉은 하나(`sit`), 책장 앞에 선 셋(폰은 하나, `idle`)
- 평대의 책(2026-12-13, 고증 [4.10.12.2](reference/고증/4.10.12.2_오늘의_책_평대의_책과_메모판.md)): 1997년 연세춘추에 나온 책 서른세 권
  - 자료 `web/src/books97.js`(그림 · three 없이 자료만, 시험 `web/test/books97.test.js`): 책마다 `at`(실린 날 · 면 · 꼭지)과 `from`(그날부터 평대에 놓임). `booksFor(계절)` 이 계절의 날짜로 거름
  - 책 더미의 제목: 캔버스 한 장(6 × 6 칸, 폰은 절반 크기)에 책마다 표지를 그려 더미 맨 위 면에 씀(`bookshop.js` `drawTitles`). 계절이 바뀌면 다시 그림(`setSeason`). 더미를 놓는 무작위 차례는 전과 같음
  - 창 `web/src/books.js` · `books.css`(`bs-` 클래스, 태림레코드의 `tapes.js` 와 같은 짜임): 평대 0.9 m 안에서 E → 목록 → 책 한 권 → 「이 책 사기」(`localStorage` `y97-books`)
  - 책가방 주소 `play.html?indoor=bookshop&books=<id>.<id>`: `main.js` 가 주소를 정리하기 전에 읽어 두고(`BAG_PARAM`), 가게에 들어선 뒤 「친구가 고른 책」으로 엶
- 메모판(`web/src/onulboards.js`): 유리 안 「MEMO」 판과 문 옆 코르크 판을 `memos.js` 의 게시판 목록(`boards`)에 더함
  - 판마다 `zone`(0 거리 · 5 가게 안): 걷는 이가 그 구역에 있을 때만 그 판에 꽂힘(`_boardSpot`). 유리 안 판은 골목에서, 코르크 판은 가게 안에서
  - 유리 안 판의 면은 앞줄에서 0.08 m 안(`blender/lane13.py` 가 앞면 그림을 그만큼 들여 그림)
  - 도구용 `__y97.bookTable` · `__y97.memos`
- 걷기 시험(헤드리스): 문 안 → 동쪽 통로 → 뒤 통로 → 뒷방 → 서쪽 통로 → 앞 → 유리문으로 나감. 골목에서 문으로 걸어 들어가기(데스크톱 · `?touch`), 메뉴로 나가기, 쪽지 「그곳으로 가기」로 바로 들어가기

### 학생회관 실내: 문 다섯, 부분 넷 (2026-12-17, 2026-12-18 에 동마다 나눔)

학생회관의 문 앞에서 「… 안으로 들어가시겠습니까?」에 답하면 그 문이 딸린 부분만 그립니다(`web/src/studenthall.js`, 고증 [3.3.3](reference/고증/3.3.3_학생회관_식당과_매점의_자리.md) · [3.3.1](reference/고증/3.3.1_학생회관_안.md)). 같은 실내 자리(`indoor`)를 씁니다.

- 문과 부분(`web/src/studenthall-gates.js` `UNION_GATES`, `doors.js` `unionDoors`): `doors.js` 와 실내 코드가 함께 읽는 작은 모듈이라 실내 코드는 여전히 들어갈 때 불러옴

  | 문(`gate`) | 자리 | 부분(`part`) | 그리는 것 |
  |---|---|---|---|
  | `main` | 덱의 계단 머리 | `main` | 홀 · 보람샘 · 하얀샘, 통로 너머 맛나샘 1층 |
  | `matna1` | 덱의 남쪽 끝 | `main` | 같은 부분, 맛나샘 1층 안에서 시작 |
  | `gorul` | 덱의 북쪽 끝 | `gorul` | 별관 2층의 고를샘 |
  | `shops` | 앞마당, 별관 서쪽 면 | `shops` | 별관 1층의 슬기샘 · 알뜰샘 로비, 그 남쪽 벽의 문 너머 한일은행 (은행의 바깥 문은 없음) |
  | `matna` | 앞마당, 남쪽 낮은 동 서쪽 면 | `matna` | 남쪽 낮은 동 아래층의 맛나샘 |

- 좌표는 네 부분이 하나의 틀을 씀(u 는 본동 북쪽 끝에서 남쪽으로, v 는 본동 서쪽 면에서 동쪽으로). 별관은 u < 0, 남쪽 낮은 동은 u > 61 이고 둘 다 v < 0 까지 서쪽으로 나옴
  - 은행과 슬기샘은 본동 지하에 있을 때의 수치 그대로 두고, 저마다의 틀(`BANKF` 반 바퀴 · `SHOPF` 4분의 1 바퀴)을 별관 안에 돌려 놓음. `within(F, fn)` 이 그리는 동안만 방의 틀을 바꿈(기다림을 사이에 두지 않음). 사람 · 가까운 것 판정은 `toSub` · `fromSub` 로 옮김
  - `matna` 는 방의 틀 높이를 한 층 내려(`f.z = 덱 + B1`) 맛나샘 1층과 같은 코드(`serving(low)`)로 그림
- 바깥의 문: 별관의 가운데 문 말고는 학생회관 쪽 모델이 벽 위에 덧댄 것(`blender/landmarks/central.py` `union_door`: 별관 남쪽 면의 고를샘 문 포함). 덱은 남쪽 낮은 동의 벽까지, 북쪽은 별관까지 다리(`union_deck` 의 `x_south` · `x_annex`: 두 건물의 외곽에서 읽음)
- 식단(`MENU`): 맛나샘 지하 설렁탕, 맛나샘 1층 불고기비빔밥, 고를샘의 주요리 셋. 홀의 「오늘의 메뉴」 안내판과 배식 문구 · 식판이 함께 읽음
- 나가기: 부분마다 문의 안쪽 줄(`exits`)에서 1.7 m 넘게 들어갔다가 0.55 m 안으로 다가오면 그 문 앞으로 나감(`onLeave(gate)` → `out(gate)`)
- 유리 너머 풍경: 들어간 문 앞에서 그린 입방체 한 장. 고를샘은 서 · 북 · 남 세 면이 유리라 별관 북서쪽 밖에서 그림(`backAt`)
- 쪽지: 구역 8 그대로, 다른 부분의 쪽지는 그리지 않음(`holds`). 쪽지로 가기는 그 부분의 가장 가까운 문으로 들어감(`unionDoorFor`)

- 공용 도구 `web/src/indoorroom.js`(`Room`): 바라는 쪽으로 면을 돌리는 `face` · `label`, 상자 `ubox`, 문 구멍이 있는 벽 `wallRun`, 걷는 벽, 유리 너머 풍경, 카메라 당기기. 학생회관 · 오늘의 책 · 태림레코드 · 독수리당구장이 이것을 이어받고, 새 실내도 그렇게 만듦(`library.js` · `auditorium.js` · `subway.js` 는 구조가 달라 제 것을 씀). 좌우가 뒤집힌 틀은 `f.k` −1, 유리 너머를 찍는 자리는 `backAt()`, 유리의 색은 `glassTint`
- 한 부분은 한 층이라 걷는 벽(`Colliders`)은 하나(`up` · `down` 은 같은 것을 가리킴)
- 앉은 사람: 문 가까운 아홉은 뼈로 움직여 숟가락을 듦(`eatPose`), 나머지는 굳힌 메시(`bakepose.js`: 현관 쪽 부분 일흔여덟, 고를샘 일흔, 아래층 맛나샘 예순). 바로 옆에 앉을 수 있어 데스크톱은 삼각형을 줄이지 않음(`bake(a, 1)`). 부분마다 130 ~ 165번 그리기 · 55만 ~ 96만 삼각형, 폰은 95 ~ 120번 · 22만 ~ 32만
- 식판: `takeTray` → 걷는 동안 두 손에(`ArmPose`) → `sitDown` 하면 식탁 위에서 16초 동안 줄어듦 → 퇴식구에서 `dropTray`. 식당 밖으로 들고 나가면 놓고 감
- 계절(`setSeason`): 여름에 슬기샘 앞 할인 판매대, 여름부터 기둥 벽보의 글
- 그늘(`web/src/studenthall-light.js`, 2026-12-18): 그림자 지도 없이, 방을 위에서 한 번 그린 높이 그림으로 만듦
  - 화면 공간 AO(N8AO)는 천장 높이 2.85 m 인 방에서 거의 차이를 내지 못함(반경 0.7 ~ 2.2 m, 세기 4.5 까지 올려 확인)
  - 층마다 등 아래(1층 2.25 m, 아래층 2.15 m)에서 자른 평면을 직교 카메라로 내려다봐 깊이를 받음. 1 m 에 24화소(폰 12화소), 두 층을 한 장에 나란히(부분마다 한쪽 반만 씀). 그림의 범위는 부분마다 다름(`hallLight` 의 `start` · `width` · `v0` · `depth`). 아무것도 그려지지 않은 곳(벽 밖)은 막힌 곳으로 봄
  - 바닥의 그늘: 화소마다 스무 방향(폰 열두 방향)으로 3.3 m 까지 나가며 가장 높이 솟은 각을 찾고, 방향마다 cos² 만큼 빛이 남는다고 봄(천장 전체가 고르게 빛난다고 본 값). 벤치 0.44 m · 식탁 0.73 m · 벽처럼 높을수록 그늘이 멀리 퍼짐
  - 바닥보다 높은 면(의자 · 식탁 아래의 다리 · 벽 앞의 계산대 뒤): 높이의 평균과 제곱 평균을 넓게(σ 0.42 m) · 좁게(σ 0.075 m) 흐려 두고, 그 면보다 높은 것이 둘레를 얼마나 덮는지를 분산으로 추정(분산 그림자 지도를 위에서 읽는 셈). 제 윗면에는 그늘이 지지 않음
  - 굽는 때: 방을 지은 뒤, 사람을 앉히고 세운 뒤, 계절이 바뀔 때(할인 판매대). 그릴 때는 재질마다 텍스처를 두세 번 읽음
  - 굳힌 앉은 사람도 같은 그늘을 받음(사람 재질을 복제해 셰이더 뒤에 덧붙임: `person()`). 뼈로 움직이는 사람은 받지 않음
  - 걷는 사람과 오가는 사람은 구울 때 빼고 발밑에 둥근 그늘 한 장
  - 16비트 실수(half float) 렌더 타깃을 못 쓰는 기기에서는 전처럼 가구 아래에 칠한 조각을 씀
- 슬기샘의 수업 교재(`web/src/texts97.js`, 고증 3.3.2): 책 창(`books.js`)은 `shop` 이 있을 때 교재를 수업 이름과 함께 먼저 놓음. 책가방과 주소(`?books=`)는 평대의 책과 함께(`books97.js` `ALL`). 계산대 곁 진열대의 표지는 6 x 4 칸 그림 한 장(`drawTexts`), 알라딘의 표지 그림이 오면 그 위에 덮음
- 오가는 사람(`ROUNDS` · `stroll`): 부분마다 길 하나나 둘(자판기 ↔ 배식대, 현관 ↔ 매점, 슬기샘 문 ↔ 진열대, 고를샘 문 ↔ 배식 줄, 맛나샘 문 ↔ 배식대)을 1.15 m/s 로 오가고 양 끝에서 섬. 걷는 사람이 앞을 막으면 멈춤. 폰은 한 사람
- 쪽지 구역 8(`doors.js` `unionPartOf` → `studenthall-gates.js` `unionPart`): 네 부분의 벽 안쪽. 밖에서 걸어 닿는 면(앞마당 쪽, 덱의 두 끝) 곁 1 m 는 말뚝 쪽지를 바깥 것으로 봄(밖에서 꽂은 말뚝이 벽 안쪽 0.9 m 까지 섬)
- 주소 `play.html?indoor=union`(현관), 도구용 `__y97.enterUnion(at, gate)` · `union` · `unionDoor` · `unionDoors`

### 독수리당구장 실내와 당구: 다섯 번째 실내 장면 (2026-12-12)

연세로11길 남쪽 모퉁이 집(연세로 서쪽 줄 y −562.4 ~ −574.5)의 앞면 남쪽 끝 문에서 「독수리당구장(2층) 안으로 들어가시겠습니까?」에 답하면 계단 밑에 들어섭니다(`web/src/poolhall.js`, 고증 [4.10.10.1](reference/고증/4.10.10.1_독수리당구장_안.md)). 일자 계단으로 2층 홀에 올라가 빈 대 앞에서 <kbd>E</kbd>를 누르면 당구를 칩니다. 같은 실내 자리(`indoor`)를 씁니다.

- 당구(`web/src/billiards/`): 이웃 저장소 casual-games 의 `billiards/` 를 옮김
  - 그대로 옮긴 순수 모듈: `table.js` · `physics.js`(1 ms 고정 간격, 회전 3축) · `rules.js` · `game.js` · `ai.js` · `guide.js` · `variants.js`, 시험 `web/test/billiards-*.test.js`. `game.js` 의 `shared/util.js` 만 `billiards/util.js` 로
  - `view.js`: 원래 `scene.js` 의 대 · 공 · 큐 · 보조선을 묶음(Group) 하나로. 렌더러 · 조명 · 카메라는 게임의 것, 텍스처는 캔버스, 그림자 지도 대신 공마다 둥근 얼룩. 여러 대가 재질을 나눠 씀(`TableKit`)
  - `match.js`: 원래 `main.js` 의 진행 · 입력 · HUD 를 클래스 하나로. 문구는 한국어만, 설정 · 전적은 `localStorage` 의 `y97-billiards` · `y97-billiards-records`. 소리는 `audio.js` 의 합성(`_tone` · `_burst`)으로, 실내의 바깥 소리 줄임(`hush`)만큼 키워 `master` 에 냄
  - 카메라: `poolhall.update` 가 `player.update` 뒤에 `match.placeCamera` 로 게임 카메라의 자리 · `up` · `fov` 를 바꾸고, 끝나면 되돌림. 천장이 낮아 위에서 보는 높이가 모자라면 화각을 넓히고, HUD 가 가린 만큼은 카메라를 옆으로 밀어 맞춤(`setViewOffset` 은 TAA 떨림과 겹쳐 쓰지 않음). 위에서 볼 때 그 대의 등갓 · 점수 주판을 감춤
  - 키: `main.js` 의 keydown 이 `indoor.keys(e)` 를 먼저 묻고, 치는 중이면 그 키를 더 보지 않음(<kbd>Esc</kbd> 는 경기 메뉴, <kbd>C</kbd> 는 시점). 치는 동안 `player.scripted` · `hideBody`, `player.enabled = false`
  - 미니 게임 목록의 「당구」(`?game=billiards`, `games.js` `NO_RANK`): 당구장에 들어가 마지막에 친 종목(처음은 4구)의 빈 대 앞에서 경기 메뉴를 엶(`playFirstFree`)
    - 이때만 메뉴 카드에 「종목」 줄(3쿠션 · 4구 · 포켓볼)이 있음(`Match` 의 `kinds` · `onKind`). 다른 종목을 고르면 `poolhall.playKind` 가 지금 대의 `Match` 를 닫고 그 종목의 빈 대 앞에 세운 뒤 새 `Match` 를 엶. 걸어가서 대 앞에서 시작하면 종목은 그 대의 것
    - 마지막에 친 종목은 `y97-billiards` 의 `variant` 에 남김
- 문(`doors.js` `poolhallDoor`): 집 상자(`campus.json` `town.blocks`)에서 앞면(u = −L/2 쪽)의 북쪽 모서리와 방향을 읽음. 문은 남쪽 끝에서 0.8 m, 높이는 문 앞 0.5 m 의 땅. 앞면 그림(`yrofront.py`)의 1층 남쪽 끝에 이미 좁은 어두운 문이 있어 그 자리에 맞춤
- 틀: u 는 앞면 바깥에서 안쪽(서), v 는 북쪽 바깥면에서 남쪽. 2층 바닥은 보도 위 3.15 m(`yro97.front_levels`), 천장은 그 위 2.5 m
- 걷는 이의 벽: 한 벌. 계단실이 홀과 겹치지 않는 남쪽 띠라 높이로 나눌 것이 없음. 계단은 디딤판 가운데를 지나는 경사면 하나(오르는 쪽을 보게 감음: 처음에 아래를 보게 감아 첫 단에서 멈췄음)
- 유리: 앞벽 · 북벽의 띠창 모두 연세로 위 2층 눈높이의 큐브 하나를 시선으로 읽음(`backdrop`)
- 조명: 반구광과 대마다 등갓 밑 스폿(넓은 각, 감쇠 1: 천이 고르게 밝음). 공 · 레일만 `RoomEnvironment` 의 PMREM 을 비침으로 씀. 폰은 치는 중인 대의 스폿을 뺌
- 쪽지: 구역 6(`doors.js` `inPoolhall`)
  - 2층(쪽지 윗변이 문 앞 보도 위 3.5 m 넘음): 집 상자 전체. 홀의 벽 · 띠창 유리는 상자의 변에서 0.08 ~ 0.25 m 안쪽이라, 여백을 두면 벽에 붙인 쪽지가 「바깥」이 되어 안에서 보이지 않음(2026-12-13 고침)
  - 그 아래(계단실): 남쪽 띠만. 벽에 붙인 쪽지는 앞벽 안쪽 면(0.25 m)부터, 말뚝은 1 m 안쪽부터(거리에서 문 앞에 꽂은 말뚝은 0.2 ~ 0.9 m 안쪽에 옴)
  - 점검(헤드리스): 걸을 수 있는 자리 631곳 × 여덟 방향의 `memos.spot()` 이 모두 구역 6, 거리의 문 앞 48가지는 모두 구역 0
- 걷기 시험(헤드리스): 문 안 → 계단 → 2층 참 → 홀 문 → 홀 가운데 → 빈 대 앞에서 E → 메뉴 → 시작 → 한 번 치기 → 컴퓨터 차례 → 큐 시점 → 그만 치기 → 계단으로 내려와 문으로 나감. `?game=billiards` 로 바로 시작(데스크톱 · 폰 세로 `?touch`). 콘솔 오류 없음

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
