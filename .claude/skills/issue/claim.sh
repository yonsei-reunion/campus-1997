#!/usr/bin/env bash
# 이슈를 맡는다: issue-<번호> 브랜치(여럿이면 issue-<번호>-<번호>)와 그 worktree. 브랜치가 곧 맡았다는 표시라서,
# 다른 세션이 같은 번호를 맡으려 하면 거절되고 open.py 에 「맡음」으로 보인다.
#   claim.sh <번호>...           origin/main 에서 .claude/worktrees/issue-<번호> 를 새로 만든다
#   claim.sh --here <번호>...    지금 있는 worktree(하네스가 에이전트에게 만들어 준 것)의 브랜치 이름을 바꾼다
# 어느 쪽이든 worktree 에 web/node_modules · .venv · assets_src 의 심볼릭 링크를 둔다.
set -euo pipefail
usage() { echo "usage: claim.sh [--here] <번호>..." >&2; exit 2; }
here=false numbers=()
for a in "$@"; do
  case "$a" in --here) here=true ;; ''|*[!0-9]*) usage ;; *) numbers+=("$a") ;; esac
done
[ ${#numbers[@]} -gt 0 ] || usage

main=$(git worktree list --porcelain | sed -n '1s/^worktree //p')
top=$(git rev-parse --show-toplevel)
branch="issue-$(printf '%s\n' "${numbers[@]}" | sort -nu | paste -sd- -)"
current=$(git -C "$top" branch --show-current)
for other in $(git for-each-ref --format='%(refname:short)' 'refs/heads/issue-*'); do
  if $here && [ "$other" = "$current" ]; then continue; fi
  for n in "${numbers[@]}"; do
    case "-${other#issue-}-" in *"-$n-"*) echo "#$n 은 이미 맡음: 브랜치 $other" >&2; exit 1 ;; esac
  done
done

git fetch -q origin
if $here; then
  [ "$top" != "$main" ] || { echo "--here 는 worktree 에서만: 여기는 공유 트리" >&2; exit 1; }
  [ -n "$current" ] || { echo "이 worktree 에 브랜치가 없음" >&2; exit 1; }
  git -C "$top" merge -q --ff-only origin/main || { echo "origin/main 위로 옮기지 못함: 커밋이나 고친 파일이 있음" >&2; exit 1; }
  [ "$current" = "$branch" ] || git -C "$top" branch -m "$branch"
  tree=$top
else
  tree="$main/.claude/worktrees/$branch"
  git worktree add -q -b "$branch" "$tree" origin/main
fi
for f in web/node_modules .venv assets_src; do
  if [ -e "$main/$f" ] && [ ! -e "$tree/$f" ]; then ln -s "$main/$f" "$tree/$f"; fi
done
echo "브랜치    $branch"
echo "worktree  $tree"
echo "바탕      $(git -C "$tree" log -1 --format='%h %s')"
