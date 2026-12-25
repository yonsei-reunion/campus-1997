#!/usr/bin/env bash
# 게임의 vite 개발 서버를 띄우고 끈다. 여러 세션이 한 기계에서 vite 를 함께 띄우므로
#   - 빈 포트를 골라(5300 ~ 5399, 다른 세션이 쓰는 포트는 건너뜀),
#   - 서버마다 자기 cacheDir 을 써서(같은 node_modules/.vite 를 나눠 쓰면 three.js 가 두 번 실릴 수 있음),
#   - pid 를 적어 두고, 끌 때는 그 pid 만 끈다(`pkill -f "vite --port N"` 은 자기 셸까지 죽인다).
#
#   tools/vite.sh start [--tree <작업 트리>] [--port N]   띄우고 응답할 때까지 기다린 뒤 마지막 줄에 포트만 찍음
#   tools/vite.sh stop <포트>                            이 도구로 띄운 그 포트의 서버만 끔
#   tools/vite.sh list                                   이 도구로 띄운 서버와, 그 밖에 5000 번대를 쓰는 프로세스
#   tools/vite.sh log <포트>                             그 서버의 로그 끝
#
# --tree 는 HEAD 의 임시 worktree(전 · 후 비교) 같은 다른 작업 트리. 그 트리에 web/node_modules 가 없으면
# 이 저장소의 것을 심볼릭 링크로 건다. 기록은 ${XDG_RUNTIME_DIR:-/tmp}/y97-vite/<포트>/ 에 둔다
# (pid · tree · log · vitecache). 설정은 그 트리의 web/vite.y97-<포트>.config.mjs(.gitignore)로, 끌 때 지운다.
#
# 예) P=$(tools/vite.sh start | tail -1); node tools/look.mjs --port $P ...; tools/vite.sh stop $P
set -euo pipefail

here=$(cd "$(dirname "$0")/.." && pwd)
state=${XDG_RUNTIME_DIR:-/tmp}/y97-vite
mkdir -p "$state"

listening() { ss -ltnH 2>/dev/null | awk '{print $4}' | grep -Eq "[:.]$1\$"; }
alive() { [ -n "${1:-}" ] && kill -0 "$1" 2>/dev/null; }

cmd=${1:-}; shift || true
case "$cmd" in
start)
  tree=$here port=''
  while [ $# -gt 0 ]; do
    case "$1" in
      --tree) tree=$(cd "$2" && pwd); shift 2 ;;
      --port) port=$2; shift 2 ;;
      *) echo "모르는 옵션: $1" >&2; exit 2 ;;
    esac
  done
  [ -f "$tree/web/vite.config.js" ] || { echo "$tree/web/vite.config.js 가 없음" >&2; exit 2; }
  if [ ! -e "$tree/web/node_modules" ]; then
    ln -s "$here/web/node_modules" "$tree/web/node_modules"
    echo "web/node_modules 를 링크함: $tree/web/node_modules" >&2
  fi
  if [ -z "$port" ]; then
    for p in $(seq 5300 5399); do
      if ! listening "$p" && [ ! -e "$state/$p" ]; then port=$p; break; fi
    done
    [ -n "$port" ] || { echo "5300 ~ 5399 에 빈 포트가 없음 (tools/vite.sh list)" >&2; exit 1; }
  elif listening "$port"; then
    echo "포트 $port 는 이미 쓰는 중" >&2; exit 1
  fi
  d=$state/$port
  rm -rf "$d"; mkdir -p "$d/vitecache"
  cfg=$tree/web/vite.y97-$port.config.mjs
  # (vite.config.js 는 함수를 내보낸다: 펼치기만 하면 define 이 빠져 __BUILD__ 가 없다며 게임이 바로 죽는다)
  cat > "$cfg" <<EOF
import base from './vite.config.js';
export default async (env) => {
  const c = typeof base === 'function' ? await base(env) : base;
  // 심볼릭 링크로 건 node_modules 는 트리 밖이라, 허용하지 않으면 글꼴(@fontsource 의 woff2)이 403 으로 막힌다
  const allow = [...(c.server?.fs?.allow || []), '$tree', '$(realpath "$tree/web/node_modules")'];
  return { ...c, cacheDir: '$d/vitecache', server: { ...(c.server || {}), fs: { ...(c.server?.fs || {}), allow } } };
};
EOF
  echo "$tree" > "$d/tree"
  echo "$cfg" > "$d/config"
  cd "$tree/web"
  setsid nohup ./node_modules/.bin/vite --config "$cfg" --port "$port" --strictPort --host 127.0.0.1 \
    > "$d/log" 2>&1 < /dev/null &
  echo $! > "$d/pid"
  for _ in $(seq 1 120); do
    if curl -sf -o /dev/null "http://127.0.0.1:$port/play.html"; then
      echo "vite: http://localhost:$port/  (트리 $tree, pid $(cat "$d/pid"), 로그 $d/log)" >&2
      echo "$port"; exit 0
    fi
    if ! alive "$(cat "$d/pid")"; then break; fi
    sleep 0.5
  done
  echo "vite 가 응답하지 않음. 로그:" >&2; tail -20 "$d/log" >&2
  kill -- "-$(cat "$d/pid")" 2>/dev/null || true
  rm -f "$cfg"; rm -rf "$d"; exit 1
  ;;
stop)
  port=${1:?포트를 주세요}
  d=$state/$port
  [ -d "$d" ] || { echo "포트 $port 는 이 도구로 띄운 기록이 없음 (다른 세션의 서버일 수 있음: 끄지 않음)" >&2; exit 1; }
  pid=$(cat "$d/pid" 2>/dev/null || true)
  if alive "$pid"; then
    if tr '\0' ' ' < "/proc/$pid/cmdline" | grep -q "vite.*--port $port"; then
      kill -- "-$pid" 2>/dev/null || kill "$pid"
      for _ in $(seq 1 20); do alive "$pid" || break; sleep 0.25; done
      echo "포트 $port 의 vite(pid $pid)를 끔" >&2
    else
      echo "pid $pid 는 포트 $port 의 vite 가 아님: 끄지 않고 기록만 지움" >&2
    fi
  else
    echo "포트 $port 의 vite 는 이미 꺼져 있음: 기록만 지움" >&2
  fi
  rm -f "$(cat "$d/config" 2>/dev/null || echo /nonexistent)"
  rm -rf "$d"
  ;;
list)
  mine=''
  for d in "$state"/*/; do
    [ -d "$d" ] || continue
    p=$(basename "$d"); pid=$(cat "$d/pid" 2>/dev/null || true); mine="$mine $p"
    if alive "$pid"; then s="켜짐"; else s="꺼짐(기록만 남음: tools/vite.sh stop $p)"; fi
    printf '%s\tpid %s\t%s\t%s\n' "$p" "$pid" "$s" "$(cat "$d/tree" 2>/dev/null)"
  done
  echo "-- 이 도구의 기록이 없는 5000 번대 포트 (다른 세션: 끄지 말 것)"
  ss -ltnpH 2>/dev/null | awk '{print $4, $6}' | while read -r a who; do
    p=${a##*:}
    case "$p" in 5[0-9][0-9][0-9]) case " $mine " in *" $p "*) ;; *) echo "$p $who" ;; esac ;; esac
  done
  ;;
log)
  tail -n "${2:-40}" "$state/${1:?포트를 주세요}/log"
  ;;
*)
  sed -n '2,17p' "$0" | sed 's/^# \{0,1\}//'
  exit 2
  ;;
esac
