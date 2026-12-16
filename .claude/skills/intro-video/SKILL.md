---
name: intro-video
description: 게임 소개 영상(약 7분, 1920 × 1080)을 지금 게임으로 다시 찍는다. 장면은 tools/trailer/intro_segments.js, 녹화는 intro.mjs(프레임) · intro_audio.mjs(게임의 소리), 잇기 · 배경 음악은 intro_video.py. 신촌 로터리(그랜드백화점 · 금강제화 · 홍익문고)에서 챔프2 오락실의 게시판, 하늘에서 본 경의선 철길 · 신촌역, 창천교회 · 굴다리, 정문 · 백양로, 활천대 · 독수리상 · 한글탑 · 천문대 · 언더우드 동상 · 언더우드관 · 연희관을 거쳐 상대신관 앞 성구의 걷는 화면으로 내려오는 한 번의 비행, 대자보, 벚꽃, 네 계절, 연세로 가게 줄, 연세로 · 백양로의 연고전 현수막 위 비행, 말하는 얼굴, 필름 감성, 주인공 열세 명, 항공 사진에서 게임으로, 사진과 게임의 대비(동상 · 건물), 추억 카드, 활천대 생일(「고마워!」까지) · 농구장, 쪽지, 미니 게임, 폰 화면, 참고 자료 통계 · 출처 · 제보 · Thanks to · 주소. 60 ~ 90초 짧은 판도 같은 프레임으로 만든다. 한 주의 새 소식을 1분 안쪽으로 소개하는 주간 영상(week_segments.js)도 같은 도구로 만든다. 「소개 영상 다시 찍어줘」, 「영상에 장면 더해줘」, 「치지직에 올릴 영상」, 「이번 주 업데이트 영상」, 게임을 크게 고친 뒤 영상을 맞출 때 쓴다.
---

# 소개 영상

게임을 소개하는 영상 `trailer/intro.mp4`(git 밖: `.gitignore` 의 `trailer/*.mp4`)를 다시 만든다.

- 장면의 내용(카메라 · 자막 · 게임 조작): `tools/trailer/intro_segments.js`
- 자막 층과 도우미: `tools/trailer/intro_page.js`
- 프레임 녹화: `tools/trailer/intro.mjs` (Playwright Chromium, 30 fps 고정)
- 게임의 소리 녹음: `tools/trailer/intro_audio.mjs` (응원가 · 바람과 새소리 · 분수)
- 잇기 · 배경 음악 · MP4: `tools/trailer/intro_video.py` (순서와 자르는 곳은 맨 위 `CLIPS`)

## 순서

0. **자막 문구를 먼저 확인받는다.** 새로 쓰거나 고친 자막(장면의 `cap` · `chip` · 카드의 `name` · `note`, `week_home.mjs` 의 판, 올릴 글의 제목 · 구간 설명)을 장면 순서대로 모두 적어 사용자에게 보여 주고, 확인을 받은 뒤에 찍는다. 문구는 `CLAUDE.md` 「글에 쓰는 말」을 따른다(「견준」 → 「비교한」, 「가벼운」 · 「제 모양으로」 같은 말 대신 실제로 어떤지). 구도 확인(`--every`)은 그 전에 해도 된다.
1. **생성 파일이 최신인지 본다**(GLB · 해 그림자: `/regen`). 영상은 그 순간의 게임 그대로다.
2. **빌드한 사본을 띄운다.** 개발 서버(vite)는 다른 세션이 `web/` 을 고치면 페이지를 다시 불러 찍던 장면이 끊긴다.
   ```bash
   W=<작업 폴더>            # 저장소 밖(스크래치)
   ss -ltnp | grep :5231   # 다른 세션이 쓰는 포트인지
   cd web && npx vite build --outDir $W/dist --emptyOutDir && npx vite preview --outDir $W/dist --port 5231 --strictPort   # 백그라운드로
   ```
3. **구도를 본다**(장면을 고쳤을 때). `--every N` 은 N 프레임마다 한 장만 저장한다.
   ```bash
   node tools/trailer/intro.mjs $W/prev --seg heroes,compare --every 20
   montage $W/prev/heroes/*.jpg -tile 6x -geometry 640x360+2+2 $W/prev/heroes_sheet.jpg    # 그리고 그 그림을 본다
   ```
   한 항목만: `--arg '{"only":["p10"]}'`(heroes: 주인공 id, compare · games: 그 장면의 key, info: 쪽 번호).
4. **찍는다**(전체 약 10,000 프레임, 25 ~ 30분). 백그라운드로 돌리고 로그를 본다.
   ```bash
   node tools/trailer/intro.mjs $W/take > $W/take/log.txt 2>&1
   ```
   - 페이지가 죽으면(GPU 프로세스가 가끔 죽는다) 브라우저를 다시 띄워 그 장면을 처음부터 찍는다(네 번까지). 끝에 `FAILED:` 가 있으면 그 장면만 `--seg` 로 다시.
   - 찍는 동안 `intro_page.js` · `intro_segments.js` 를 고치지 않는다(장면마다 페이지에 다시 넣는다).
   - 게임 페이지 하나가 메모리 3 GB쯤을 쓴다. 영상 도구는 모두 `tools/lib/game.mjs` 로 쪽을 열어, 녹화가 끝날 때까지 헤드리스 잠금을 잡는다(그동안 다른 세션의 스냅샷 · 쪽지 도구는 기다림). 다른 세션이 잠금을 잡고 있으면 녹화가 그 뒤로 밀린다.
5. **소리를 녹음한다**(프레임 녹화가 끝난 뒤, 약 3분).
   ```bash
   node tools/trailer/intro_audio.mjs $W/take
   ```
6. **잇는다.**
   ```bash
   .venv/bin/python tools/trailer/intro_video.py $W/take trailer/intro.mp4
   .venv/bin/python tools/trailer/intro_video.py $W/take trailer/intro_short.mp4 --short     # 60 ~ 90초 판
   ```
   길이와 장면마다의 구간을 찍어 준다. 긴 판은 7분 안팎, 짧은 판은 90초 안쪽인지 본다.
   - 짧은 판은 같은 프레임에서 `CLIPS_SHORT` 대로 잘라 만든다(첫 비행의 로터리 · 독수리상 · 언더우드 동상 · 내려앉기, 네 계절, 미니 게임, 끝 화면의 주소). 자르는 곳은 `fly` 가 구간에 들어설 때 남기는 표시(`lane` · `road` · `statue` · `land` …)와 `info` 의 `end` 다.
7. **본다.** 반드시 프레임을 뽑아 확인한다.
   ```bash
   ffmpeg -y -loglevel error -i trailer/intro.mp4 -vf "fps=1/4,scale=480:-1,tile=8x6" $W/sheet.jpg   # 4초마다 한 장
   ffmpeg -y -loglevel error -ss 75 -i trailer/intro.mp4 -frames:v 1 $W/f75.jpg                        # 그 초의 온 화면
   ```
   - 자막이 화면 밖으로 나가거나 게임의 안내 버튼 · 창과 겹치지 않는지, 앞 장면의 글자가 남지 않는지
   - 주인공이 건물을 등지고 서 있는지(생울타리 · 벽 속에 서지 않는지), 사진과 게임의 대비에서 같은 대상이 보이는지
   - 미니 게임마다 카운트다운이 아니라 플레이 화면이 나오는지, 쪽지가 벽 · 기둥에 붙는지
   - 네 계절이 넘어갈 때 화면이 어긋나지 않는지, 말하는 얼굴의 입이 움직이는지(가까운 얼굴이 되었는지), 추억 카드의 사진이 다 뜨고 「1 / 21」이 되는지, 폰 틀 안에 게임과 스틱이 들어 있는지
   - 소리: `ffmpeg -i trailer/intro.mp4 -af volumedetect -f null -` 로 크기(평균 −20 dB 안팎), 구간마다의 크기는 `intro_video.py` 가 쓴 `$W/take/intro.wav` 로
8. **커밋한다.** 영상은 git 밖이다. 고친 `tools/trailer/intro*` 와 이 스킬, README(통계를 고쳤으면)만 커밋한다(`/shared-commit`).
9. **올릴 글을 준비한다.** 제목 · 설명 · 구간 시각(6 의 출력에서)을 `trailer/intro_upload.txt`(git 밖)에 적고, 썸네일을 찍는다(5월의 언더우드관과 정원: `node tools/trailer/intro.mjs $W/take --seg thumb && cp $W/take/thumb/00000.jpg trailer/intro_thumb.jpg`. `extra: true` 인 장면이라 전체 녹화에는 들지 않는다). 치지직 스튜디오(`studio.chzzk.naver.com`)는 Chrome 확장이 막아 두었고 파일 올리기도 10 MB 까지라, 올리는 일은 사용자가 한다.

## 주간 새 소식 영상 (1분 안팎)

한 주의 새 소식(DoltHub 의 표 `releases`: `node tools/news_db.mjs list 7`, 내용은 `get` 이나 `dump`)을 1분 안팎으로 소개한다. 장면은 `tools/trailer/week_segments.js`(이름 `w_*`)이고 소개 영상의 장면 · 도우미(`I.tour`, `seg.talk`)를 빌려 쓴다.

- 자막은 찍기 전에 사용자에게 확인받는다(위 「순서」 0). 장면마다의 자막과 첫 페이지 판의 글을 한 번에 모아 보여 준다.
- 주마다 고치는 곳: 날짜(`week_home.mjs --week`, 「이번 주」 대신 정확한 날짜), 장면마다의 자막, `stills(...)` 의 그림 목록. 순서는 `intro_video.py` 의 `CLIPS_WEEK`, 바람 · 새소리를 까는 장면은 그 파일의 `spans(...)`.
- 첫 장면은 첫 페이지(`w_home`: `week_home.mjs` 가 index.html 을 위에서 「최근 쪽지」까지 내리고 「새 소식」 탭을 눌러 날짜 목록까지 찍음, 왼쪽 판에 「새 소식」과 날짜, 쪽지는 그 파일의 지어낸 `NOTES`, 소식 목록은 DoltHub 의 실제 것)이고 끝은 주소(`w_end`).
- 새로 지은 건물은 사진 비교 카드만 두지 않고 게임의 카메라가 그 둘레를 나는 장면을 카드 앞에 둔다(`w_alumni`: 건물의 틀 `alm(긴 방향, 안쪽, 해발)` 로 앞면을 따라 날아 뒤 위로. 정면에서는 앞 벽에서 45 m쯤 물러나야 자막이 1층을 가리지 않는다). 그래서 1분을 조금 넘어도 된다.
- 그 주에 가장 큰 변화는 게임을 직접 찍고(첫 페이지 바로 뒤), 나머지는 카드로 둔다. 직접 찍는 장면 서넛에 카드 대여섯 장이면 55초 안팎이다.
- 자막에 「연세로」를 쓰지 않는다(「신촌 거리」 · 「신촌 로터리」).
- 게임을 직접 찍는 장면(말하는 얼굴, 날아 들어가기, 쪽지 붙이기, 계절)과 새 소식의 전 · 후 그림을 두 장의 카드로 보이는 장면(`stills`: 그림 안의 두 칸 `a` · `b` 를 px 로, 뒤에는 그곳 하늘을 흐리게)을 섞는다. 카드 그림은 `web/public/assets/news/` 의 것만.
- 쪽지 제보를 고친 곳은 쪽지 글을 포스트잇으로 얹는다(`memo`). 글은 고증 · 새 소식에 적힌 그대로, 이름은 넣지 않는다. 끝 화면(`stills(items, 초)`)은 쪽지 제보를 부르는 주소.
- 다른 세션이 `web/` 을 고치는 중이면 HEAD 의 worktree 를 스크래치에 만들어 빌드한다(`web/public` 의 git 밖 파일, `assets/models/campus/` 칸 GLB 를 rsync 로 옮김, `web/node_modules` 는 심볼릭 링크).
```bash
node tools/trailer/intro.mjs $W/prev --segments intro_segments.js,week_segments.js --seg w_street --every 10   # 구도
node tools/trailer/week_home.mjs $W/take --week '2026년 11월 30일 ~ 12월 5일'                                 # 첫 페이지 (20초)
node tools/trailer/intro.mjs $W/take --segments intro_segments.js,week_segments.js > $W/take/log.txt 2>&1     # 약 4분
node tools/trailer/intro_audio.mjs $W/take
.venv/bin/python tools/trailer/intro_video.py $W/take trailer/week_<날짜>.mp4 --week
```
- 길이를 찍어 주는 줄로 60 ~ 75초인지 본다. 더 길면 카드 장면의 `t` 와 나는 장면의 빠르기부터 줄인다.
- 골목으로 날아 들어갈 때는 골목의 실제 자리(`tools/yro97.py` `CHAMP_LANE` · `LANE13`)의 가운데 선으로 꺾는다. 어귀의 나무 · 모퉁이 지붕에 붙기 쉬우니 가로수 위(땅 위 9 m)로 어귀까지 가서 꺾으며 내려간다.
- 카드의 두 칸이 전 · 후가 아니면 `arrow: false`, 오른쪽 칸이 다른 그림이면 `file2` · `size2`. 뒤에 까는 하늘의 계절은 `stills(items, 끝, 계절)`.
- 신촌역 안(`w_subway`): 거리에서 출입구로 걸어 들어가 「신촌역 안으로 들어가시겠습니까?」가 뜨면 「예」를 누르고, 역 안이 지어질 때까지 `step` 안에서 기다린다(그동안 프레임은 저장되지 않음). 역 안에서는 컷마다 걷는 사람을 그 자리에 놓고(`put`) 고정한 카메라로 찍는다. 발매기 · 개찰구 · 승강장의 자리는 `web/src/subway.js`, 전동차가 들어오는 때는 `trains[0].t`. 알림 글(`s.say`)은 실제 시간으로 사라지니 길게 띄우고 컷이 바뀔 때 지운다.
- 계단을 내려가는 컷은 뒤 위에서 따라간다. 밑에서 올려다보면 치마 안쪽의 어두운 면이 넓게 보인다.
- 사람이 크게 나오는 컷은 찍은 프레임을 사람 둘레로 잘라 본다(옷을 뚫는 살, 꺾인 손목). 고칠 것은 게임에서 고치고 다시 찍는다.
- 출입구 앞의 카메라는 계단 안쪽 끝의 지붕 밑에 둔다. 열린 끝 쪽 보도에는 역 표지 기둥이 서 있어 걷는 사람을 가린다.
- 디카(`w_cam`): `y.digicam` 을 열어 `setMode('friend', true)`, `addFriend()`, `people.setPose('mix')`(「제각각」), `shoot()`(「하나 · 둘 · 셋」은 게임의 시계로 감), `review()`. 사람들과 카메라 사이에 화단이 없는 길 위에 세운다(언더우드관 앞 정원의 가운데 길 (56.65, 222)).
- 구도를 한 장씩 볼 때 역 안은 `look` 으로 안 되니, 장면에 자리 · 카메라를 `--arg` 로 넘겨 받아 `--every 80` 으로 한두 장만 찍어 본다.
- YouTube 에 올릴 글(제목 · 설명 · 구간 시각 · 태그)은 `trailer/week_<날짜>_upload.txt`, 썸네일은 첫 페이지 장면의 프레임(`ffmpeg -ss 1.6 … -frames:v 1`)을 `trailer/week_<날짜>_thumb.jpg` 로. 올리는 일은 사용자가 한다.

## 농구 시합 안내 영상 (1분 15초 안팎)

성구의 블록 → 드리블 → 덩크로 시작해 대강당 앞 농구장의 자리를 보여 주고, 농구 시합(`web/src/pickup.js`)의 조작을 장면마다 보여 준다. 장면은 `tools/trailer/pickup_segments.js`(이름 `p_*`), 잇기 · 소리는 `pickup_video.py`(순서는 맨 위 `CLIPS`).
```bash
node tools/trailer/intro.mjs $W/take --port 5231 --segments pickup_segments.js > $W/take/log.txt 2>&1    # 약 8분
.venv/bin/python tools/trailer/pickup_video.py $W/take trailer/pickup.mp4
```
- 선수는 남자 중심: 우리 팀 승민(`p01`, 조작하는 가드) · 은정(`p13`) · 동현(`p03`) · 성구(`p04`), 상대 민수(`p05`) · 성훈(`p02`) · 정우(`p16`) · 준호(`p06`). 여자는 은정 한 명(사용자 2026-12-13: 남자의 비중을 높임).
- 경기는 고르는 창 없이 고른 팀으로 바로 연다(`game`: `g.prefs` · `g.hero` · `g.teams` 를 놓고 `g.begin()`). 상대는 패스 길을 끊지 않고 손을 뻗지 않게(`level.cut` · `steal` 0).
- 조작하는 선수는 키(`I.key`)로 움직인다. 점프슛은 그 선수의 「놓기 좋은 때」(`p.top`)에 가장 가까운 프레임에서 Space 를 뗀다(`releaseAtTop`).
- 보여 줄 결과(들어가는 슛, 속는 수비, 크로스오버에 걸리는 수비)는 그 함수를 부르는 동안의 `Math.random` 을 정해 둔 값으로 바꿔 정한다(`luck(g, 'shoot' | 'dunk' | 'startMove', …)`). 값의 차례는 그 함수 안에서 `Math.random` 을 부르는 차례(막는 손 → 백보드 → 들어갈 슛 → 겨냥점)다.
- 보여 줄 둘레를 비우려 다른 선수는 하프라인 쪽에 세워 둔다(`away`: `stun` 을 크게).
- 카메라는 코트 좌표로 `g.view = { pos, look, fov }`. 게임의 카메라는 한 프레임 늦게 놓이니 init 끝에서 장면의 카메라를 놓고 두 프레임 진행한다(`prime`). 고르는 창을 옮기는 CSS 는 `!important`(게임의 CSS 가 나중에 들어옴).
- 대강당은 코트의 −y 쪽(옆줄 밖 카메라 뒤)이다. 하늘에서 내려오거나 올라가는 카메라는 +y(백양로) 쪽이나 옆줄 카메라 자리 위로 곧게 움직인다(−y 로 물러나면 대강당 안으로 들어감).
- 도입(`p_open`)은 풀코트 4 : 4 의 한 장면을 끊지 않고 찍는다: 상대 가드가 크로스오버로 우리 가드를 지나 레이업 → 성구가 뛰어올라 블록 → 튄 공을 잡아 반대쪽 골대로 드리블 → 덩크 → 카메라가 백양로 쪽 하늘로 물러나며 제목.
  - 성구는 키로 움직인다(수비 때 Space 는 점프). 상대 가드의 돌파와 제자리를 지키는 우리 선수들은 블록까지만 `g.think` 를 감싸 정한다.
  - 우리 가드는 크로스오버에 걸릴 때까지 상대 가드에게서 2.1 m 떨어진 제자리에 서고, 상대 가드는 가드의 옆 1.5 m 를 겨눠 비스듬히 지난다(사용자 2026-12-13: 지나칠 때 두 선수의 몸 · 팔이 겹쳐 보임. 고친 뒤 가장 가까울 때 1.06 m). 크로스오버에 걸리는 것은 `luck` 에 더해 장면이 `stun` 으로 확정한다.
  - 막힌 민수의 손은 카메라 쪽으로 공을 돌아 나오게 한다(`drv.hit.side = -1`): 반대쪽이면 공 뒤에 가려 손이 공 안으로 사라진 것처럼 보인다(사용자 2026-12-13).
  - 성구가 길을 막고 서 있으면 AI 는 레이업을 하지 않으므로, 상대 가드의 `startShot` 을 부르는 동안만 `g.clearWay` 를 늘 참으로 바꾸고 `drv.bump = true` 로 둔다(부딪혀 공을 놓치는 판정이 장면을 깨지 않게).
  - 성구의 이름과 기록을 왼쪽 아래 큰 자막으로 보인다: 블록한 때 「성구 블록 +1」, 덩크가 들어간 때 「성구 득점 +2」(2초쯤, 제목 전에 사라짐).
  - 블록 · 크로스오버 · 덩크의 결과는 `luck` 으로 정한다. 덩크에 뛰어오른 수비가 있으면 `Math.random` 의 첫 값이 「막힘」이라 `g.blockerOf(me)` 로 값의 차례를 바꾼다.
  - 블록한 공은 성구의 손에 걸렸다가 성구 앞에 떨어지게 손을 떠나는 빠르기를 고쳐 놓고(`OPEN.pop` → `ball.stick.v`), 그 곁의 다른 선수는 잠깐 `stun`. 성구가 잡을 때까지 다른 우리 선수는 제자리. 공을 잡은 뒤 상대는 멈칫했다가(`lag`) 조금 느리게(`slowBy`) 따라온다(앞을 막으면 덩크가 레이업이 됨).
  - 다른 선수들은 저마다 움직여 찍을 때마다 조금 다르다. 로그의 표시가 `ev_cross` → `ev_lay_layup` → `block` → `ev_catch` → `ev_shot_dunk` → `dunk` → `ev_out` 차례인지 본다(`ev_no…` · `ev_lost…` 면 그 장면만 `--seg p_open` 으로 다시).
  - 카메라는 도입 내내 한 번도 끊지 않는다(사용자 2026-12-13: 블록 뒤에 화면을 바꾸지 말고 원테이크로). 블록을 당겨 보던 자리에서 성구 앞의 자리로는 `OPEN.swing` 2초 동안 코트 가운데 쪽으로 돌아 옮겨 간다.
  - 카메라: 골 밑 옆에서 낮게 돌아보기(멀 때는 당겨 봄) → 성구가 뛰어오르면 2.35 m 로 올라가 공과 막는 손을 당겨 봄(화각 27°, 블록 뒤 `OPEN.fall` 1.3초까지: 낮은 자리에서는 곁에 선 우리 가드가 화면을 가림. 공이 손을 떠난 뒤에는 공을 절반만 따라가 떨어져 나가는 것이 보임) → 성구 앞에서 물러나며(뒤로 대강당) → 뛰어오르면 림 옆 위 3.4 m(서 있는 선수들의 머리 위라 가리지 않음) → 그 자리에서 하늘로. 낮은 카메라로 덩크를 돌며 보면 곁의 선수들이 화면을 가린다.
  - 블록 앞뒤는 0.35 배, 공이 손에 걸려 있는 동안은 0.16 배(`OPEN.stuck`), 덩크는 뛰어오른 뒤 0.3 배 느리게(`step(DT * slow)`). 덩크가 들어간 뒤에도 림에 매달렸다 손을 놓을 때까지(`OPEN.hang` 0.8초: 잡기 0.12초 + 매달리기 0.1초를 0.3배로) 느린 화면을 이어 간다. 표시 `block` 에 북을 한 번 세게, `jump` · `dunk` 로 배경 음악이 그동안 북을 빼고 덩크에서 다시 시작한다.
- 체크볼 장면(`p_check`)은 게임이 두 팀을 모두 움직이고(`g.auto`), 4.7초 뒤 공을 가진 우리 선수가 점프슛을 쏜다(`g.startShot`, 들어가는 슛). 그 슛은 점프 꼭대기(0.62 s) 바로 전에 공이 손을 떠나게 `p.tr` 을 0.5 s 로 당긴다.
- 조작 설명의 장면은 슛으로 끝낸다(사용자 2026-12-13: 돌파한 뒤 골 밑에 서서 기다리지 않게, 슛은 여러 가지로). 띄운 패스를 받은 성구는 받자마자 슛, 페이크는 공을 든 채(`hold`) 서서 시작해 뒤에 두 걸음 나와 점프슛(드리블하다 멈춰 페이크하고 다시 드리블하면 더블 드리블: 사용자 2026-12-13), 크로스오버 뒤에는 레이업, 스크린을 돌아 나와서는 3점슛. 들어가는 운은 `makeIt(g)`, Space 를 누른 뒤의 처리는 `finish(g, p, st)`(점프슛이면 놓기 좋은 때에 뗌). 로그의 `ev_fin_<상태>` 와 `sfx_swish` 로 확인한다.
- 림 · 백보드에 맞고 튀는 슛 장면(`p_rim`)은 뺐다(사용자 2026-12-13: 필요 없어 보임).
- 공 가진 선수와 수비의 몸이 겹쳐 보이지 않게 찍는다(사용자 2026-12-13, 두 번 지적). 돌파는 수비에게 몸을 대고 밀지 않고 옆 1 m 밖으로 지난다.
  - 크로스오버(`p_cross`): 수비를 2.7 m 앞에 세워 두고(`g.think` 를 감싸 걸릴 때까지 제자리), 1.8 m 앞에서 L → 수비 반대쪽(S)으로 비스듬히 → 지난 뒤 골대를 향해 키를 바꿈(골대로 달려들어야 레이업). 걸린 수비는 `stun` 1초로 늦게 따라오게 한다.
  - 페이크(`p_fake`): 수비는 골대 쪽에 서므로, 뒤의 두 걸음이 수비에게서 멀어지는 쪽(카메라 쪽)이 되게 선수를 골대 왼쪽(-y)에 둔다.
  - 반코트에서 공 가진 선수는 골대에서 8.3 m 보다 뒤에 놓을 수 없다(`put` 한 자리보다 앞으로 옮겨짐).
  - 장면 밖으로 빼 두는 선수(`away`)는 하프라인 쪽 두 구석에 우리 선수와 그를 맡은 상대를 1.6 m 떼어 한 쌍씩 둔다(같은 자리에 둘이 놓여 화면 왼쪽에서 겹쳐 보인 적이 있음: 사용자 2026-12-13).
  - 도입에서 성구가 공을 몰고 갈 때 동료 셋은 옆 차선(성구의 선에서 -5.0 · -2.9 · +3.9 m)에서 두세 걸음 뒤를 함께 달린다(`st.lanes`, 속도를 성구의 1.12배로). 같은 선을 뛰거나 멀리 뒤처지면 화면에서 성구와 겹쳐 보인다.
  - 장면마다 공 가진 선수와 가장 가까운 수비의 중심 · 머리 간격을 기록하는 디버그 장면으로 확인한다(중심 0.62 m 에 머리 0.25 m 면 겹쳐 보임).
- 조작 설명에서 골대로 달려드는 슛은 레이업만 보인다(덩크는 도입에 나옴). 가드와 센터가 슛을 놓는 때의 차이는 다루지 않는다.
- 게임의 소리는 녹음하지 않는다. 장면이 `g.sfx` 를 감싸 프레임마다 표시(`sfx_bounce@0.55` …)로 남기고 `pickup_video.py` 가 같은 소리를 합성해 그 때에 놓는다.

## 실내 소개 영상 (80초 안팎)

건물 안(실내)을 몇 곳 골라 바깥 → 안 → 그곳에서 하는 일 차례로 보인다. 장면은 `tools/trailer/places_segments.js`(이름 `v_*`), 순서는 `intro_video.py` 의 `CLIPS_PLACES`(`--places`).
```bash
TMPDIR=$HOME/.cache/<작업>/tmp node tools/trailer/intro.mjs $W/take --segments intro_segments.js,places_segments.js > $W/take/log.txt 2>&1   # 약 8분
TMPDIR=$HOME/.cache/<작업>/tmp node tools/trailer/intro_audio.mjs $W/take --only walk
.venv/bin/python tools/trailer/intro_video.py $W/take trailer/places.mp4 --places
```
- 자막에 실내의 수(「네 곳」)를 적지 않는다: 실내는 더 늘어난다(사용자 2026-12-14). 끝 화면에서 다른 실내와 첫 페이지의 「실내」 탭을 알린다.
- `/tmp` 쿼터가 차면 헤드리스 Chrome 이 `ERR_INSUFFICIENT_RESOURCES` · WebGL 을 만들지 못하고 죽는다: 작업 폴더는 `~/.cache` 에 둔다(브라우저의 임시 폴더는 `tools/lib/game.mjs` 가 `~/.cache/y97-headless/tmp` 에 둠).
- 바깥은 하늘의 카메라로 문 앞까지(`outside(kind, { from, to, look })`: 문 가운데에서 바깥 n · 앞면 t · 땅 위 h). 길가 나무 · 가로등 · 세운 차를 지나지 않게 나무 위에서 내려오거나 골목을 따라 들어온다.
- 안은 그 실내의 틀(u, v, 바닥 위 h)로 고정 카메라(`camAt`, `mixCam`). 들어가기는 `y.enterAuditorium(null)` 들(`into`).
- 당구: `L.standAt(t)` + `L.play(t)` → 메뉴의 `.go` → `toggleCamera()` 로 「큐 시점」 → `match.shoot(세기)`. 「위에서」 시점은 큐가 안 보여 밋밋하다.
- 테이프 · 평대의 창: `L.o.openShop()` 뒤 표지 그림이 다 올 때까지 기다린다(`pics`). 창은 영상에서만 줄여(scale .84) 아래 자막과 겹치지 않게.
- 「카세트」 버튼은 `#hud > #hudside > #hudbtns` 안: 그것만 남기는 CSS 는 `#hudside` 를 살리고 그 안의 다른 것을 숨긴다.

## 장면을 고칠 때

- 장면 하나 = `seg.<이름> = { n, season?, files?, init(arg), step(i, t) }`. `step` 이 카메라 · 자막을 놓고 `step()`(게임 한 프레임)을 부른다. 끝나는 때가 정해지지 않은 장면은 `{ done: true }` 를 돌려준다. `{ mark: '이름' }` 은 `meta.json` 에 남아 `intro_video.py` 의 `CLIPS` 가 그 때로 자른다(활천대 생일 장면).
- 길게 나는 장면(`fly` · `autumn` · `shops`)은 `tour(wp)` 로 만든다: 점마다 [자리(해발), 빠르기 m/s, 볼 곳(없으면 길의 앞쪽), 시야각]을 적으면 구심 Catmull-Rom 곡선을 그 빠르기로 지나고, 자막 · 이름표의 때는 점 번호로 적는다(`T(i)`).
  - `fly` 는 구간마다 이름을 둔다(`add('board', …)` → `K.board` = 그 구간 첫 점의 번호). 자막의 때를 `T(K.board + 2)` 처럼 적어, 한 구간의 점을 더하거나 빼도 다른 구간이 밀리지 않는다. 구간에 들어서는 때는 `meta.json` 의 표시로도 남는다(짧은 판이 씀).
  - 이름이 없는 장면(`autumn` · `shops`)은 점을 더하거나 빼면 그 뒤의 번호를 함께 고친다.
  - 구도는 `--arg '{"fast":10}'` 으로 본다(10배 빠르게 건너뛰며 찍음). 로그의 `fly:` 줄이 길이 · 시간과 점마다 지나는 때를 찍어 준다.
  - 건물 · 나무 위는 넉넉히 높게(지붕 + 6 m), 골목 안(챔프2 오락실 앞)은 길의 폭 안에서만 내려간다.
  - 챔프2 오락실 게시판의 쪽지는 `BOARD_NOTES` 의 지어낸 글이다(게시판 면 위의 자리와 종이 윗변의 해발).
  - 철길 · 신촌역은 하늘에서 자리만 짚는다(철길 남쪽 위 70 m 에서 동쪽을 봄). 기차 눈높이로 달리던 구간은 뺐다.
  - 언더우드 동상은 가슴 높이(땅 위 4 m)를 보며 서쪽 → 앞 → 동쪽으로 반 바퀴, 앞에서는 5.6 m 까지 다가가 천천히(1.8 m/s).
- 구도를 한 장씩 볼 때는 `--seg look`: `--arg '{"cams":[{"x":…,"y":…,"h":…,"tx":…,"ty":…,"th":…,"fov":46,"g":1,"season":"autumn"}]}'`(g: 높이를 땅 위로, walk: 걷는 화면으로). 장면을 짜기 전에 후보 자리를 여러 장 찍어 고른다.
- 한 자리에서 계절이 바뀌는 장면(`seasons`): 계절을 바꿀 때마다 표시(`s1` …)를 남기고 카메라를 `S4_XF` 프레임만큼 되돌려 다시 지난다. `intro_video.py` 의 `CLIPS` 가 그 표시로 잘라 넷째 값(겹치는 프레임 = `S4_XF`)만큼 번지게 이으면 같은 화면에서 계절만 바뀐다. 두 파일의 `S4_XF` 를 같게 둔다.
- 말하는 얼굴(`talk`): 서서 이야기하는 무리(`crowd.groups`)에 걷는 사람(보이지 않게 한 주인공)을 카메라와 함께 2.6 m 안으로 데려가면 그쪽으로 돌아선다. 인사 · 대화는 `crowd.converse` 로 걸고, 가까운 얼굴의 그림(3 m 안)은 찍기 전에 두 사람 앞에 잠깐 서서 미리 받는다.
- 폰 화면(`phone`): 장면에 `query: '?touch'` 를 두면 그 주소로 불러온다. 게임(`body`)만 줄여 폰 틀 안에 두고(자막 층은 `html` 밑으로 옮김), 캔버스에 `pointerType: 'touch'` 인 포인터 이벤트를 넣어 스틱과 화면 끌기를 흉내 낸다.
- 추억 카드(`cards`) · 필름(`film`)은 게임의 화면 요소를 그대로 쓴다: 수집 표시를 비우고(`ui.collected`) 안내 버튼이 뜬 뒤 `E`, 필름은 설정의 `#opt-film` 을 켠다.
- 한 장면 안에서 날아가기 → 걷기로 바꿀 때(`fly`): `step` 안에서 `await toWalk(...)` 하고(그동안 프레임은 저장되지 않음), `walkCam` 으로 앞의 카메라를 이어 받아 게임의 카메라 자리(`player.js` `behindCamera`, 시야각 66)까지 옮긴 뒤 `pl.camOverride = null` 로 놓아준다.
- 미니 게임은 게임 화면을 그대로 두되, 다른 장면과 겹치는 곳(생일 축하의 활천대 앞)은 피한다: 생일 축하는 친구 넷을 다 데려온 상태(`y.bday.friends` · `trail`)를 만들어 백양로 보도를 뛰게 한다.
- 순서 · 길이를 바꾸면 `intro_video.py` 의 `CLIPS` 와 소리의 구간(`span('games')` 등)을 함께 본다.
- 화면은 CSS 1280 × 720 에 기기 화소 비 1.5 로 찍는다(1920 × 1080). 게임의 창 · 안내 버튼 · 말풍선이 영상에서 읽히게 하려는 것이다. 자막은 1920 × 1080 의 화소로 적는다(`#iv` 가 줄여 놓음).
- 자막 뒤의 어두운 그라데이션(`.scrim`)은 왼쪽 아래 모서리에만 둔다. 화면 아래 전체를 덮으면 서 있는 사람이 흐려 보인다.
- 게임의 화면 요소는 `hud('none' | 'bubbles' | 'play' | 'cards' | 'game')` 로 고른다. 게임 화면을 보여 주는 장면(농구 · 쪽지 · 미니 게임)에서는 실제 화면 요소를 남긴다.
- 미니 게임은 제목 화면의 그 버튼을 눌러 시작하고, 코스 창 · 카운트다운은 프레임을 저장하지 않고 넘긴다(`untilDo`). 조작은 `key('KeyW', true)` 로 키를 누른다.
- 쪽지는 실제 서버(DoltHub · Worker)에 닿지 않게 `intro.mjs` 가 가로챈다. 화면의 쪽지는 `MEMO_LIST` 의 지어낸 글이다. 실제 쪽지를 영상에 넣지 않는다.
- 항공 사진에서 게임으로(`aerial`): 사진의 비율인 창 하나에 게임을 그리고 그 위에 사진을 꼭 맞게 덮었다가 걷어 낸다(카메라는 `tools/snapshots.json` 의 `compare/baekyangro`).
- 사진과 게임의 대비(`CMP`): 왼쪽 사진, 오른쪽에 같은 비율의 창으로 게임(`camera.setViewOffset`). 카메라는 `tools/snapshots.json` 의 `compare/*` 를 옮겨 적는다(거기서 고치면 여기도). 사진은 저장소에 넣어도 되는 것만(CLAUDE.md 「고증 자료」): 국토지리정보원 항공사진 · 수치지형도, 로드뷰 · 거리뷰 화면은 영상에도 넣지 않는다.
- 참고 자료의 통계(`STATS`)는 README 「고증」의 숫자와 같게 둔다. 다시 셀 때:
  ```bash
  git -c core.quotepath=false ls-tree -r -l HEAD -- reference | grep -iE "\.(jpg|jpeg|png|gif|webp)$" | wc -l      # 저장소의 사진 수
  find reference -type f \( -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.png' -o -iname '*.gif' -o -iname '*.webp' \) -print0 | du -ch --files0-from=- | tail -1
  ls assets_src/aerial_1997 assets_src/aerial_other | grep -E '\.(tif|jpg)$' | sed 's/\.[a-z]*$//' | sort -u | wc -l   # 항공사진 장수
  du -ch assets_src/aerial_*/*.tif assets_src/aerial_*/*.jpg | tail -1; ls assets_src/survey_5000/*.dxf | wc -l; du -ch assets_src/survey_5000/*.dxf | tail -1
  ```
  모두 = 저장소의 사진 + 항공사진 + 수치지형도의 판 수.
- 출처 · 제보 · Thanks to 의 글은 게임의 「자료 출처 · 고마운 분들」 창(`web/src/credits.js`, 첫 페이지 `#credits` 와 게임의 창이 같이 씀)과 같게 둔다.
- 배경 음악은 `intro_video.py` 가 합성하는 이 영상만의 가락이다. 미니 게임 구간에는 게임의 응원 연습 소리(아카라카 구호와 응원가)가 나오고 배경 음악은 쉰다.
