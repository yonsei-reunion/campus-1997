---
name: issue
description: GitHub 이슈 하나(또는 몇 개)의 할 일을 처음부터 끝까지 진행한다. 본문 · 댓글을 모두 읽어 마지막 「남은 일」과 본문의 「지금」 줄을 할 일로 삼고, 근거는 댓글이 가리키는 reference/고증/ 파일과 「남은 한계」 표에서 찾고, 다른 세션이 같은 일을 하는지 먼저 보고, 확실한 것만 게임에 옮기고, 다시 만들기 → README 화면 → 새 소식 → push → 이슈 마무리(close-issue) 순서로 끝낸다. 범위 밖에서 찾은 문제는 새 이슈로 등록한다. 「#123 해결해줘」, 「issues/123 진행해줘」, 「123 의 남은 작업을 해줘」, 「next-session.md 이어서 해줘」, 이슈 링크만 줄 때 쓴다.
---

# 이슈 진행

- 이 스킬은 이슈를 읽고 일을 해서 push 하기까지를 맡는다. 댓글 · 닫기 · 라벨 · 「남은 한계」 이슈 칸은 `close-issue` 스킬이 맡는다.
- 이슈를 새로 적는 형식(「어디」 · 「무엇」 · 「끝난 때」)은 `file-issues` 스킬에 있다. 「끝난 때」가 있는 이슈는 그것이 목표다.
- **에이전트에게 맡기자**고 하면 아래 「에이전트에게 맡길 때」대로 한다. 생성 파일을 함께 바꾸는 여러 구역을 **동시에** 하는 라운드는 `agent-round` 스킬. 그 말이 없으면 이 세션이 차례로 한다.
- 규칙은 `CLAUDE.md`(고증 자료 · 생성 파일 · 여러 세션 · 커밋과 이슈)에 있다.
- `$S`: 스크래치 폴더

## 1. 읽는다

```bash
python3 .claude/skills/issue/brief.py <번호> [<번호> …]    # 할 일 · 가리키는 고증 파일 · 「남은 한계」 줄 · 함께 나온 이슈
gh issue view <번호> --comments                            # 본문과 댓글 전체 (brief 는 요약일 뿐: 꼭 읽는다)
```

- **할 일**은 본문의 「끝난 때」다. 그것이 없는 옛 이슈는 다음 셋을 합친 것이다.
  - 마지막 댓글의 「남은 일 · 남은 것」
  - 본문 구역마다의 「지금」 줄과 체크하지 않은 줄
  - 사용자가 이번 말에 더한 것
- 수치와 근거는 이슈가 아니라 이슈가 가리키는 `reference/고증/` 파일과 그 「남은 한계」 표에 있다(이슈 본문에는 수치를 두지 않는다). 그 파일들을 읽는다.
- 2026-11-15 전의 댓글 · 커밋에 남은 높이는 옛 기준(해발 + 2.0 m + 기울기)이다. 고증 파일의 값(해발)과 비교할 때 이 차이를 고려한다.
- `next-session.md` 를 이어 하라고 하면, 그 파일의 줄마다 가리키는 이슈를 이 순서로 진행한다.
- 이슈에 `blocked` 가 붙어 있으면, 남은 줄 가운데 가진 자료로 할 수 있는 줄이 있는지 먼저 본다. 하나도 없으면 무엇이 있어야 하는지 사용자에게 알리고 멈춘다.

## 2. 다른 세션을 보고, 맡는다

같은 작업 트리에서 여러 세션이 함께 일한다. 시작하기 전에:

```bash
python3 .claude/skills/issue/open.py                 # 이슈마다 할 수 있음 · 맡음 · 기다림, 표시 없이 도는 일
git -c core.quotepath=false status --short          # 다른 세션이 고치는 중인 파일
git log origin/main --since="2 days ago" --oneline   # 같은 곳을 최근에 고친 커밋
git worktree list; tools/vite.sh list; pgrep -fa "blender -b" | grep -v pgrep
```

- `ListAgents` 를 쓸 수 있으면 다른 세션의 이름 · 작업을 본다.
- 같은 이슈나 같은 파일을 다른 세션이 하고 있으면 사용자에게 알리고, 겹치지 않는 줄만 한다.
- 번호를 주지 않았으면 「할 수 있음」인 것을 `bug` → 다른 이슈가 기다리는 것 → 작은 것 순으로 한다. 「기다림」은 앞의 이슈가 닫힌 뒤에 한다.
- **맡는다**: `.claude/skills/issue/claim.sh <번호>`. `issue-<번호>` 브랜치와 `.claude/worktrees/issue-<번호>` 를 만든다. 브랜치가 맡았다는 표시라 다른 세션이 같은 번호를 맡으려 하면 거절된다. 이미 맡았다고 나오면 하지 않는다.

## 3. 줄마다 할 일을 정한다

남은 일의 줄마다, 끝나면 셋 가운데 어디에 들어갈지 미리 정한다(`close-issue` 2번과 같은 셋).

- (가) 게임에 옮김
- (다) 일부 좁혀짐
- (나) 새 자료가 있어야 함

사용자에게 두세 줄로 계획을 알리고 바로 진행한다(묻지 않음). 사용자가 고를 일(1997년 뒤에 생긴 것을 넣을지 등)만 묻는다.

- **자료의 순서**(CLAUDE.md 「고증 자료」): 1997년 항공 사진(`aerial-measure` 스킬, 측정만 맡길 때 `aerial-surveyor` 에이전트) → 1996 · 1998 · 1999년 사진 → 공사 전 로드뷰 2008 → 2010 → 2011(`tools/roadview/README.md`) → 그 밖의 사진.
- 받은 사진 묶음이 있으면 `photo-intake` 스킬.
- 자료끼리 어긋나면 서로 다른 자료에서 따로 측정해 비교하고, 잔차를 적는다. 결론이 나지 않으면 바꾸지 않고 「남은 한계」에 남긴다.
- **폰**: 「폰 연결했어」면 adb + CDP 로 실측한다(메모리 `perf-measurement-recipe`). 연결이 안 되어 있으면 폰 없이 되는 줄만 하고, 폰이 필요한 줄은 그대로 남긴다.

## 4. 고치고 확인한다

- 공유 트리에서는 자기 파일만 고친다. 다른 세션의 변경이 섞인 파일은 HEAD 의 임시 worktree 에서 고친다(`shared-commit` 스킬).
- **화면 확인**: 전 · 후를 같은 카메라로 찍는다.
  - 전: `git worktree add --detach $S/before HEAD` → `P0=$(tools/vite.sh start --tree $S/before | tail -1)`
  - 후: `P1=$(tools/vite.sh start | tail -1)`
  - 찍기: `node tools/look.mjs --port $P0 --walk x,y,yaw --out $S/before.png`, 같은 인자로 `$P1`. 여러 장이면 `tools/snapshots.mjs --spec`.
  - 헤드리스 쪽은 한 번에 하나다(`tools/lib/game.mjs` 의 잠금).
- **생성 파일**: `build_campus.py` · `blender/` 를 고쳤으면 `regen` 스킬. 고친 곳에서 먼 나무 · 관목 · 소품 · 차가 움직이지 않았는지 본다.
- 땅 · 계단 · 데크 · 주차를 고쳤으면 `walk-probe` 스킬.
- 판정 자료(코스 · 시간표 · 박자표 · `places.json`) · 순위 서버를 고쳤으면 `cd web && npm test`. 그 뒤 Worker 배포가 필요하면 메모리 `worker-deploy` 를 본다.
- 사람(캐릭터)을 고쳤으면 `people.html` 로 그 사람만 빌드해 본다(메모리 `people-page-fast-loop`).

## 에이전트에게 맡길 때

이슈마다 `issue-worker` 에이전트 하나(`.claude/agents/issue-worker.md`: 맡기 · 일 · 확인 · 커밋 · 보고가 거기 있음). Codex 에서는 `claim.sh <번호>` 로 worktree 를 만들고 그 파일의 지시를 준다. Claude Code 에서 `issue-worker` 가 목록에 없으면(정의가 생기기 전에 연 세션) `general-purpose` 에 `isolation: "worktree"` 로 띄우고 그 파일을 먼저 읽게 한다.

1. **몇 개를 함께.** 「하나씩」이라고 하면 앞의 것을 올린 뒤 다음 것을 띄운다. 게임을 헤드리스로 여는 일은 이 기계에서 한 번에 한 쪽이라 성능 · 화면 이슈는 함께 띄워도 빨라지지 않고 측정만 흔들린다. 같은 파일을 고치는 이슈도 차례로 한다.
2. **줄 것**: 이슈 번호, 자기 스크래치 폴더(`$S/issue-<번호>`), 대화에서 정했지만 이슈에 없는 것, 함께 도는 이슈와 그 파일. 정의에 있는 말은 되풀이하지 않는다. 도는 동안 같은 일을 이 세션이 하지 않는다.
3. **보고를 믿기 전에 읽는다.** `git diff origin/main...issue-<번호>` 를 「끝난 때」의 줄마다 대조하고, 비교 화면을 열어 본다. 모자라면 같은 에이전트에게 `SendMessage` 로 다시 시킨다.
4. **하나씩 올린다.** 그 worktree 에서:
   ```bash
   W=.claude/worktrees/<폴더>
   git -C $W fetch -q origin && git -C $W rebase origin/main
   (cd $W/web && npm test)
   python3 .claude/skills/shared-commit/check_msg.py -C $W origin/main..HEAD
   git -C $W push origin HEAD:main              # 거절되면 다시 rebase · 시험. 강제로 밀지 않는다
   ```
   공유 트리는 깨끗하면 `git merge --ff-only origin/main`, 다른 세션의 변경이 있으면 `shared-commit` 스킬 5번. 배포(`gh run list --limit 2`)가 되는지 본다.
5. **닫고 놓는다.** 새 소식(`news`)과 `close-issue` 를 한 뒤 `.claude/skills/issue/release.sh <번호>`. origin/main 에 없는 것이 있으면 거절하므로 일을 잃지 않는다. `--abandon` 은 사용자가 버리라고 했을 때만.
6. **끝내지 못했으면** 브랜치에 커밋해 두고, 한 것과 남은 것을 이슈 댓글에 적고, 놓지 않은 채 사용자에게 알린다.

## 5. 마무리한다 (이 순서로)

1. **고증 파일**: 근거 · 측정한 값 · 잔차, 고른 까닭. 결론이 안 난 줄은 「남은 한계」 표에. 표를 고쳤으면 `python tools/gojeung_index.py`.
2. **다시 만들기**: `regen`(생성 파일을 고쳤을 때).
3. **README 화면**: 고친 곳이 `tools/snapshots.json` 의 카메라에 들어 있으면 `update-snapshots` 로 그 화면만 다시 찍는다(`--only`).
4. **새 소식**: 게임에 보이는 변화가 있으면 `news` 스킬.
5. **커밋 · push**: `shared-commit` 스킬. 커밋 메시지에 이슈 번호를 적지 않는다.
6. **이슈 마무리**: `close-issue` 스킬. 댓글을 달고, 다 했으면 닫는다. 일부만 했으면 「남은 일」을 적는다. 「남은 한계」 이슈 칸과 `blocked` 라벨도 맞춘다.
7. **범위 밖에서 찾은 문제**: 이번에 고치지 않은 것(다른 건물 · 다른 기능의 문제, 고치다 알게 된 옛 문제)은 새 이슈로 등록한다.
   - 먼저 `gh issue list --state open --search "<곳 이름>"` 으로 같은 일을 다루는 열린 이슈가 있는지 본다. 있으면 거기에 댓글로 더한다.
   - 형식은 `file-issues` 스킬. 근거는 고증 파일 · 「남은 한계」 줄을 가리키고 측정한 값은 길게 적지 않는다.
   - 라벨: 새 자료 없이는 못 하면 `blocked`, 현장 · 기록을 봐야 하면 `현장 조사`, 원본 스캔으로 다시 볼 만하면 `항공 사진`.
8. **`next-session.md`**: 이어서 할 일이 남았으면 줄마다 이슈를 가리키게 고쳐 쓴다. 끝난 줄은 지운다.
9. **정리**: 띄운 vite(`tools/vite.sh stop <포트>`)와 임시 worktree(`git worktree remove`)는 자기 것만 정리한다. 맡은 이슈는 `release.sh <번호>` 로 놓는다.

## 보고

- 이슈마다 표 하나로 보고한다. 줄 · 결과((가) 옮김 / (다) 좁혀짐 / (나) 남김) · 근거 한 줄.
- 표 아래에 다음을 적는다.
  - 커밋 링크, 새 소식 날짜
  - 닫았는지 열어 뒀는지
  - 새로 만든 이슈
  - 전 · 후 캡처의 경로
- 확인하지 못한 것(폰 · 걷기 · 테스트를 건너뛴 것)은 건너뛰었다고 적는다.
