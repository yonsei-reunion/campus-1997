---
name: news
description: 게임의 「새 소식」(DoltHub 의 표 releases, tools/news_db.mjs 로 로컬에서 바로 씀)에 바뀐 내용을 적는다. 형식 · 카테고리 순서 · 문장 규칙(원문이 이 스킬의 「규칙」)을 점검표로 삼고, 그날의 요약을 100자 안으로 다시 보고, 전 · 후 캡처를 tools/snapshots.mjs --spec 과 전 · 후 worktree 로 찍어 web/public/assets/news/ 에 넣는다. 「새 소식에 적어줘」, 「새 소식 갱신」, 「전후 사진 넣어줘」, 게임에 보이는 변경을 끝내고 push 하기 전에 쓴다.
---

# 새 소식 쓰기

새 소식은 DoltHub `benelog/yonsei-1997` 의 표 `releases` 에만 있다(저장소에 json 사본 없음). 게임 안 「새 소식」 창, `news.html`(날짜 목록에 요약을 보이고, 날짜마다 `news.html?d=<날짜>` 페이지가 따로 있음), 첫 페이지(`index.html`)의 「새 소식」 탭이 그 표를 `web/src/releases.js` 로 읽어 `web/src/notes.js` 로 그린다. 메타모아 업데이트 소식(`tools/metamoa_update.py`)도 그 표를 읽는다.

형식 · 카테고리 · 문장 규칙의 원문은 아래 「규칙」이다. `tools/news_rules.mjs`(`news_db.mjs check`)가 이것을 점검하고, `rule-reviewer` 에이전트가 이것을 읽는다. 규칙을 바꾸면 여기와 `tools/news_rules.mjs` · `web/test/news-rules.test.js` 를 함께 고친다.

- 도구: `tools/news_db.mjs`(받기 `get` · 점검 `check` · 쓰기 `put` · `list`. `dump <파일>` · `delete <날짜>` 도 있다: 도구 머리말), `.claude/skills/news/pair.py`(전 · 후 그림 붙이기)
- 토큰: 환경 변수 `DOLT_TOKEN` 이나 `notes-worker/.dev.vars`
- `$S`: 스크래치 폴더

## 규칙

### 형식 (한 날짜)

```json
{
  "_base": "2026-11-22 09:12:40",
  "date": "2026-11-22",
  "summary": ["큰 변화 하나", "큰 변화 둘"],
  "groups": [
    {
      "category": "건물",
      "items": [
        "짧은 항목",
        {
          "text": "묶는 항목 (자료)",
          "items": [
            "부분: 전 → 후",
            "부분: 내용"
          ]
        }
      ],
      "images": [
        { "src": "assets/news/527_name.jpg", "alt": "무엇을 어디서 본 것, 전 · 후" }
      ]
    }
  ]
}
```

- 날짜마다 한 줄. 같은 날짜의 변경은 그 날짜를 `get` 해서 `groups` 에 더한다(새로 만들어 덮지 않음). `get` 한 파일의 `_base` 는 그대로 둔다.
- 날짜 옆 제목(`title`)은 쓰지 않는다. 날짜만 보이고 내용은 카테고리가 나눈다.
- `summary` 는 그날의 큰 변화만 짧은 항목 두세 개(많아야 다섯)로, 모두 합쳐 100자 안쪽. 한 줄로 길게 잇지 않는다. 같은 날짜에 항목을 더하면 요약도 다시 본다.
- 캡처(`images`)는 그 내용을 다룬 카테고리 안에 둔다. 파일은 `web/public/assets/news/` 에만 둔다(`docs/` 에 사본을 두지 않음). 그림은 저장소에 커밋 · push 하고, 글은 커밋하지 않는다.

### 카테고리

같은 날짜 안에서는 카테고리별로 정리하고, 이 이름과 순서를 쓴다(그날 없는 것은 뺌).

1. 사람: 캐릭터, 옷차림, 인사 · 대화
2. 건물: 외관, 현관 · 계단, 새로 넣거나 뺀 건물, 이름
3. 땅 · 정원: 지형, 앞마당, 정원, 화단
4. 백양로: 길의 자리 · 높이, 현수막, 길가 나무 · 잔디, 차, 초소
5. 시설: 농구장, 분수, 정구장, 공중전화
6. 추억 카드
7. 화면 · 조작: 계절, 시점, 이름표, 모바일 조작, 창
8. 걷기 · 충돌
9. 성능
10. 자료: reference 폴더, 고증 문서

### 문장

- 간결하게. 한 항목에 한 가지만, 명사형으로 끝낸다(「~을 없앰」, 「~로」). 「~했습니다」 · 마침표 없음.
- 쉼표로 셋 넘게 이어지거나 대상 · 부분이 여럿이면 하위 목록으로 나눈다. 하위 목록은 논리 구조를 따른다.
  - 건물 · 장소마다 한 항목(`{ "text": "장소", "items": [...] }`)을 두고, 그 아래에 부분별로(벽 · 현관 · 지붕 · 자리 …) 「부분: 내용」
  - 두 단계까지가 기본, 꼭 필요할 때만 세 단계
- 바뀐 값은 「전 → 후」 (예: 「다섯 단 → 열여섯 단」, 「20.6 m → 12 m」). 높이는 해발.
- 자료(사진 · 지도 · 문서)는 항목 끝 괄호에 짧게: 「(1996년 단체사진)」, 「(2009년 거리뷰)」. 장소 항목에 한 번 적으면 그 아래 줄마다 되풀이하지 않는다. 이슈 번호와 측정 방법의 긴 설명은 넣지 않는다(고증은 `reference/고증/`, 구현은 커밋 메시지에).
- 같은 말(「사진대로」, 「자료:」 같은 머리말)을 항목마다 되풀이하지 않는다.
- 같은 날 앞서 적은 항목을 이번 일이 뒤집었으면 덧붙이지 않고 그 항목을 고쳐 쓴다(틀린 그림은 뺀다).

## 순서

1. **무엇을 적을지 모은다.** 이번에 바뀐 것 가운데 **게임에서 보이거나 겪는 것**과 자료(reference · 고증 문서)만. 커밋 목록이 아니라 「무엇이 어떻게 달라졌나」로. 구현 방법 · 이슈 번호 · 측정 방법의 긴 설명은 넣지 않는다(고증은 `reference/고증/`, 구현은 커밋 메시지).
2. **그 날짜를 받는다.**
   ```bash
   node tools/news_db.mjs list 3                         # 요즘 날짜와 요약
   node tools/news_db.mjs get <오늘 날짜> $S/news.json    # 있으면 그 날짜, 없으면 빈 틀. 다음 그림 번호도 알려 줌
   ```
   - 오늘 날짜가 이미 있으면(다른 세션 · 앞선 작업) 받은 파일의 `groups` 에 더한다. 다른 세션이 쓴 줄은 건드리지 않는다.
   - 파일 맨 위의 `_base` 는 받을 때의 `updated_at` 이다. 지우거나 고치지 않는다(`put` 이 동시 고침을 막는 데 씀).
3. **카테고리에 나눠 적는다.** 이름과 순서는 「규칙」의 「카테고리」 그대로, 그날 없는 것은 뺀다.
   - 어디에 둘지 애매하면 지난 날짜에서 같은 종류를 어디에 두었는지 본다(예: 캠퍼스 찻길의 노면 칠 · 길가 나무는 「백양로」, 신호 기둥은 「시설」).
4. **문장을 다듬는다.** 「규칙」의 「문장」을 한 줄씩 대조한다.
5. **받은 파일에 넣는다.** `Edit` 로 그 자리에 줄을 넣는다. 꼴은 「규칙」의 「형식」.
   - `get` 이 들여쓰기 2칸, `"summary"` 배열과 그림 한 장을 한 줄로 늘어놓는다. 손으로 고칠 때도 그 꼴로.
   - `title` 은 쓰지 않는다.
6. **요약을 다시 본다.** 「형식」의 `summary` 줄대로(두세 개, 많아야 다섯, 모두 합쳐 100자 안쪽). 같은 날짜에 항목을 더했으면 요약도 다시 고른다. 다른 세션이 그날 쓴 요약 글자도 100자에 든다.
7. **전 · 후 캡처.** 눈에 보이는 변화마다 한 장(변화가 작거나 화면으로 안 보이면 넣지 않는다).
   1. 카메라를 임시 spec 으로 적는다(저장소 밖, `out` 없이). 형식은 `tools/snapshots.json` 과 같다.
      ```json
      { "shots": [ { "name": "jk_east", "cam": { "x": -146.2, "y": -58.5, "h": 37.65, "tx": -149.0, "ty": -35.0, "th": 37.6, "fov": 58 }, "size": [1100, 1000] } ] }
      ```
      전 · 후를 같은 spec 으로 찍는다. 땅 높이가 바뀌는 곳은 카메라에 절대 높이(`h` · `th`, 해발)를 쓴다: `dh` · `tdh`(그 자리 땅 위)는 땅과 함께 움직여 전 · 후 화면이 어긋난다. `tools/snapshots.json` 에 그 대상의 카메라가 이미 있으면 그것을 옮겨 쓴다.
   2. 「전」의 게임을 따로 띄운다. 고치기 전 커밋의 worktree 와 그것을 내보내는 vite:
      ```bash
      git worktree add --detach $S/wt_before <고치기 전 해시(아직 커밋 전이면 HEAD)>
      ln -s "$PWD/web/node_modules" $S/wt_before/web/node_modules
      ss -ltnp | grep :<전 포트>                      # 비어 있어야 한다
      ```
      vite 둘이 같은 `web/node_modules/.vite` 를 쓰면 three.js 가 두 번 실려 페이지가 끝까지 뜨지 않는다. 「전」 쪽에 자기 `cacheDir` 를 준다. `$S/vite_before.mjs`:
      ```js
      import base from '<$S 의 절대 경로>/wt_before/web/vite.config.js';
      export default (e) => { const c = typeof base === 'function' ? base(e) : base; return { ...c, cacheDir: '<$S 의 절대 경로>/vitecache_before', server: { ...(c.server || {}), fs: { allow: ['/home', '/tmp'] } } }; };
      ```
      ```bash
      (cd $S/wt_before/web && npx vite --config $S/vite_before.mjs --port <전 포트> --strictPort) > $S/vite_before.log 2>&1 &
      ```
      「후」는 지금 트리의 vite(생성 파일을 다시 만든 뒤: `regen` 스킬). 고치기 전에 미리 찍어 둘 수 있으면 worktree 없이 지금 vite 로 「전」을 먼저 찍어도 된다.
   3. 찍는다.
      ```bash
      node tools/snapshots.mjs --port <전 포트> --spec $S/news_spec.json --raw $S/before --no-compose
      node tools/snapshots.mjs --port <후 포트> --spec $S/news_spec.json --raw $S/after --no-compose
      ```
      PNG 는 `<raw>/<이름>.png`(이름의 `/` 는 `__` 로). `failed shader programs` · `texture units` · `console errors` 가 찍히면 그것부터 고친다.
   4. 붙이고 **열어 본다.**
      ```bash
      python3 .claude/skills/news/pair.py $S/before/jk_east.png $S/after/jk_east.png web/public/assets/news/527_jk_east.jpg
      ```
      - 두 장이 같은 자리 · 방향인지, 달라진 것이 한눈에 보이는지, 나무 · 차 · 사람이 가리지 않는지. 달라진 것이 작으면 카메라를 당겨 다시 찍거나 `--crop` 으로 자른다.
      - 세로로 긴 화면은 끝에 `v`(위아래로), 사진과 게임을 비교하는 그림은 `--labels 사진,게임`.
   5. 파일 이름은 `<번호>_<영문 이름>.jpg`. 번호는 폴더에서 가장 큰 번호 + 1(`news_db.mjs get` 이 알려 준다. 다른 세션의 아직 커밋 안 된 그림도 세므로 `ls` 로 센 값이다). 폭 1200 px 안팎, 100 ~ 250 KB.
   6. 그림은 **그 내용을 다룬 카테고리**의 `images` 에 넣는다. `alt` 는 캡션(「장기원 기념관 동쪽 발치를 위에서, 전 · 후」).
   7. 끝나면 「전」 vite 를 끄고(`ss -ltnp | grep :<전 포트>` 에서 pid 를 읽어 `kill <pid>`. `pkill -f` 는 쓰지 않는다) `git worktree remove $S/wt_before`.
8. **점검한다.**
   ```bash
   node tools/news_db.mjs check $S/news.json
   ```
   - 「틀림」이 없어야 한다(요약 100자, 카테고리 이름 · 순서, 그림 파일 · 캡션, 세 단계 넘는 하위 목록 …). 「볼 것」은 읽고 판단한다(명사형, 쉼표 많은 항목, 이슈 번호).
9. **그림을 커밋 · push 한다.** 새 그림만(`shared-commit` 스킬). 글은 저장소에 두지 않는다.
10. **DoltHub 에 쓴다.**
    ```bash
    node tools/news_db.mjs put $S/news.json
    ```
    - 점검을 다시 하고, 쓴 것을 다시 읽어 같은지 본다. 그 뒤 파일의 `_base` 를 새 값으로 바꿔 두니 더 고치면 같은 파일로 다시 `put` 한다.
    - 「get 한 뒤 누가 … 날짜를 고침」으로 거절되면 다른 세션이 그 사이 같은 날짜를 썼다. 다시 `get` 해서 내 줄을 더하고 `put` 한다. `--force` 는 쓰지 않는다(남의 줄이 지워진다).
    - 그림을 push 하기 전에 쓰면 배포 전 1 ~ 2분 동안 그림이 깨져 보인다. 그래서 9 다음에.
    - 첫 페이지 `#news/<날짜>` · `news.html?d=<날짜>` · 게임의 「새 소식」 창(배포 주소나 떠 있는 vite)에서 한 번 본다.
    - 에이전트로 일하는 중이면 쓰지 않고 항목 초안(파일 경로)과 캡처 경로를 보고에 적는다(통합자가 한 번에 쓴다).

## 그림에 쓸 수 있는 것

- 게임 화면은 언제나 된다. 옛 화면(「전」)은 여기 `web/public/assets/news/` 에만 남긴다. `docs/` 에 사본을 두지 않는다.
- 참고 사진을 나란히 놓을 때는 저장소에 넣어도 되는 사진만(`CLAUDE.md` 「고증 자료」: 라이선스가 분명한 것, 학교 홈페이지 · 연세춘추 · 문집 사진). 로드뷰 · 거리뷰 화면, 항공사진 원본 스캔의 조각은 새 소식에도 넣지 않는다.
- 얼굴을 알아볼 수 있는 사람이 크게 찍힌 사진은 빼거나 잘라 낸다.

## 알려진 함정

- **요약 100자**는 항목 글자 수의 합으로 센다(`news_db.mjs check`). 이미 100자인 날에 더할 때는 항목을 바꿔 써야 한다.
- **가까운 면을 잘라 찍는 카메라**(spec 의 `eval` 로 `camera.near` 를 바꾸는 것)는 여러 장을 이어 찍으면 늦게 걸려 틀린 그림이 나온다. 그 한 장만 `--only <이름>` 으로 다시 찍는다.
- **`eval` 로 바꾼 상태**(재질 숨기기 등)는 다음 장에도 남는다. `setTimeout` 으로 되돌리거나 그 장을 맨 끝에 둔다.
- rebase · checkout 한 트리를 내보내던 vite 는 다시 띄운다.
- 지운 그림(`git rm`)을 일찍 stage 해 두면 다른 커밋에 딸려 간다. 새 소식 커밋 직전에 한다.
