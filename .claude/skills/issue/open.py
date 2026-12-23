#!/usr/bin/env python3
"""열린 이슈마다 할 수 있는지를 한 줄로 보인다(/issue 스킬의 2단계).

  python3 .claude/skills/issue/open.py [--all]        --all: 자료를 기다리는 이슈(라벨 blocked)도

  맡음: issue-<번호> 브랜치가 있음(claim.sh). 어느 worktree 이고 커밋이 몇 개인지
  기다림: GitHub 의 blocked by 관계에 열린 이슈가 있음
  할 수 있음: 그 밖
끝에 맡음 표시 없이 도는 일(최근 이틀 안에 만진 worktree, 공유 트리의 커밋하지 않은 파일)을 적는다.
"""
import json
import re
import subprocess
import sys
import time
from pathlib import Path


def run(*cmd, cwd=None):
    r = subprocess.run(cmd, capture_output=True, text=True, cwd=cwd)
    return r.stdout.rstrip() if r.returncode == 0 else ''


trees, path = {}, None
for line in run('git', 'worktree', 'list', '--porcelain').splitlines():
    if line.startswith('worktree '):
        path = line[9:]
        trees.setdefault('', path)                       # (맨 앞이 공유 트리)
    elif line.startswith('branch '):
        trees[line[7:].removeprefix('refs/heads/')] = path
MAIN = trees.pop('')
run('git', 'fetch', '-q', 'origin', cwd=MAIN)
claims = {}
for b in run('git', 'for-each-ref', '--format=%(refname:short)', 'refs/heads/issue-*').splitlines():
    for n in re.findall(r'\d+', b):
        claims[int(n)] = b


def state(p):
    ahead = run('git', 'rev-list', '--count', 'origin/main..HEAD', cwd=p)
    dirty = len(run('git', 'status', '--porcelain', cwd=p).splitlines())
    return f'커밋 {ahead}개 앞섬, 커밋하지 않은 파일 {dirty}개'


QUERY = '''{repository(owner:"yonsei-reunion",name:"campus-1997"){issues(first:100,states:OPEN,orderBy:{field:CREATED_AT,direction:ASC}){
nodes{number title labels(first:10){nodes{name}} blockedBy(first:20){nodes{number state}}}}}}'''
out = run('gh', 'api', 'graphql', '-f', f'query={QUERY}')
if not out:
    sys.exit('이슈를 읽지 못함(gh auth status 를 볼 것)')
hidden = 0
for i in json.loads(out)['data']['repository']['issues']['nodes']:
    labels = [x['name'] for x in i['labels']['nodes']]
    waits = [f"#{b['number']}" for b in i['blockedBy']['nodes'] if b['state'] == 'OPEN']
    branch = claims.get(i['number'])
    if branch:
        s = f"맡음: {branch}" + (f" ({trees[branch].replace(MAIN + '/', '')}, {state(trees[branch])})" if branch in trees else ' (worktree 없음)')
    elif waits:
        s = '기다림: ' + ', '.join(waits)
    elif 'blocked' in labels:
        s = '자료를 기다림'
        if '--all' not in sys.argv:
            hidden += 1
            continue
    else:
        s = '할 수 있음'
    print(f"#{i['number']} {i['title']}\n     {s}  [{', '.join(labels)}]")
if hidden:
    print(f'(자료를 기다리는 이슈 {hidden}개는 뺌: --all)')

print('\n맡음 표시 없이 도는 일')
old = 0
for b, p in trees.items():
    if b in claims.values() or p == MAIN:
        continue
    last = max((f.stat().st_mtime for f in Path(p).iterdir()), default=0) if Path(p).is_dir() else 0
    if time.time() - last > 2 * 86400:
        old += 1
        continue
    print(f"  {p.replace(MAIN + '/', '')} ({b}, {state(p)})")
if old:
    print(f'  이틀 넘게 만지지 않은 worktree {old}개')
for line in run('git', '-c', 'core.quotepath=false', 'status', '--short', cwd=MAIN).splitlines():
    print('  공유 트리:', line)
