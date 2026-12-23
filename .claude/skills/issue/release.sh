#!/usr/bin/env bash
# 맡은 이슈를 놓는다: issue-* 브랜치와 그 worktree 를 지운다. 그 worktree 밖에서 돌린다.
#   release.sh <번호>              origin/main 에 없는 커밋이나 커밋하지 않은 파일이 있으면 거절한다
#   release.sh --abandon <번호>    무엇이 있든 버린다(사용자가 그러라고 했을 때만)
set -euo pipefail
abandon=false
if [ "${1:-}" = "--abandon" ]; then abandon=true; shift; fi
case "${1:-}" in ''|*[!0-9]*) echo "usage: release.sh [--abandon] <번호>" >&2; exit 2 ;; esac

main=$(git worktree list --porcelain | sed -n '1s/^worktree //p')
branch=""
for b in $(git for-each-ref --format='%(refname:short)' 'refs/heads/issue-*'); do
  case "-${b#issue-}-" in *"-$1-"*) branch=$b ;; esac
done
[ -n "$branch" ] || { echo "#$1 을 맡은 브랜치가 없음" >&2; exit 1; }
tree=$(git worktree list --porcelain | awk -v b="refs/heads/$branch" '/^worktree /{p=substr($0,10)} $1=="branch" && $2==b {print p}')
[ "$tree" != "$main" ] || { echo "$branch 가 공유 트리에 나와 있음" >&2; exit 1; }
if [ -n "$tree" ]; then
  case "$PWD/" in "$tree"/*) echo "$tree 에서 나온 뒤에 돌릴 것" >&2; exit 1 ;; esac
fi
git -C "$main" fetch -q origin
if ! $abandon; then
  if ! git merge-base --is-ancestor "$branch" origin/main; then
    echo "origin/main 에 없는 커밋:" >&2; git log --oneline "origin/main..$branch" >&2; exit 1
  fi
  if [ -n "$tree" ] && [ -n "$(git -C "$tree" status --porcelain)" ]; then
    echo "커밋하지 않은 파일:" >&2; git -C "$tree" status --short >&2; exit 1
  fi
fi
if [ -n "$tree" ]; then
  git worktree unlock "$tree" 2>/dev/null || true
  git worktree remove --force "$tree"            # (심볼릭 링크와 무시하는 파일이 남아 있어 --force. 위에서 확인함)
  echo "지운 worktree  $tree"
fi
git branch -q -D "$branch"
echo "지운 브랜치    $branch"
