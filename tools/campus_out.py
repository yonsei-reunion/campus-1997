"""tools/build_campus.py 의 출력: 다 만든 뒤 한 번에 제자리로 옮기기(Outputs)와, 옮기기 전의 검사(check).

- 빌드가 가운데서 멈추면 저장소의 생성 파일은 하나도 바뀌지 않는다(전에는 앞에서 쓴 땅 지도만 새것으로 남았다).
- check 는 뒤 단계(Blender · 웹)에서야 드러나거나 소리 없이 지나가는 잘못을 모두 모아 한 번에 알린다.
"""
import ast
import atexit
import functools
import json
import math
import os
import shutil
import tempfile

import numpy as np
from PIL import Image


class Outputs:
    """root 아래에 쓸 파일을 root/.cache 의 임시 폴더에 모았다가 publish() 에서 제자리로 옮긴다"""

    def __init__(self, root):
        self.root = os.path.abspath(root)
        os.makedirs(os.path.join(self.root, '.cache'), exist_ok=True)
        self.tmp = tempfile.mkdtemp(prefix='build_campus-', dir=os.path.join(self.root, '.cache'))
        self.names = []
        atexit.register(shutil.rmtree, self.tmp, ignore_errors=True)

    def path(self, name):
        """name(root 에서의 경로)을 쓸 임시 자리. 같은 이름을 다시 부르면 같은 파일이라, 이어서 읽고 고쳐 쓸 수 있다"""
        p = os.path.join(self.tmp, name)
        if name not in self.names:
            os.makedirs(os.path.dirname(p), exist_ok=True)
            self.names.append(name)
        return p

    def rgb(self, name, arr):
        """(높이, 폭, 3) 배열을 0 .. 255 로 잘라 PNG 로. 소수는 버리니 반올림할 것은 부르는 쪽에서 한다"""
        Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGB').save(self.path(name), optimize=True)

    def json(self, name, value):
        dump_json(self.path(name), value)

    def publish(self):
        """모은 파일을 모두 제자리로"""
        missing = [n for n in self.names if not os.path.exists(os.path.join(self.tmp, n))]
        if missing:
            raise RuntimeError('outputs asked for but not written: %s' % missing)
        for n in self.names:
            os.makedirs(os.path.dirname(os.path.join(self.root, n)), exist_ok=True)
            os.replace(os.path.join(self.tmp, n), os.path.join(self.root, n))


def dump_json(path, value):
    """campus.json 의 꼴로. NaN · Infinity 는 브라우저의 JSON.parse 가 못 읽으므로 여기서 멈춘다"""
    with open(path, 'w') as f:
        json.dump(value, f, ensure_ascii=False, separators=(',', ':'), allow_nan=False)


@functools.lru_cache(maxsize=None)
def literal_names(path, name):
    """path 의 파이썬 소스에서 맨 바깥의 name = {…} / (…) 의 열쇠 · 값(글자). bpy 를 부르는 blender/*.py 를 import 하지 않고 읽는다"""
    with open(path, encoding='utf-8') as f:
        tree = ast.parse(f.read())
    for node in tree.body:
        if isinstance(node, ast.Assign) and any(isinstance(t, ast.Name) and t.id == name for t in node.targets):
            items = node.value.keys if isinstance(node.value, ast.Dict) else node.value.elts
            return frozenset(i.value for i in items if isinstance(i, ast.Constant))
    raise LookupError('%s has no literal %s' % (path, name))


def _twice(values):
    seen = set()
    return sorted({v for v in values if v in seen or seen.add(v)}, key=str)


def check(out, root, blender_only, blender_only_town):
    """다 만든 campus.json 의 잘못을 글로 적은 목록(없으면 빈 목록)"""
    blender = os.path.join(root, 'blender')
    bad = []
    # 심은 것 · 놓은 것: 꼴과 숫자, 그리고 모델이 있는 종류인지
    kinds = {'trees': literal_names(os.path.join(blender, 'vegetation.py'), 'SPECIES'),
             'shrubs': literal_names(os.path.join(blender, 'build.py'), 'SHRUBS'),
             'cars': literal_names(os.path.join(blender, 'build.py'), 'CARS')}
    for key, least in (('trees', 5), ('shrubs', 5), ('props', 4), ('cars', 5), ('decals', 5)):
        for i, it in enumerate(out[key]):
            if len(it) < least or not all(isinstance(v, (int, float)) and math.isfinite(v) for v in it[1:least]):
                bad.append('%s[%d]: not [kind, x, y, ...] of %d finite values: %r' % (key, i, least, it))
            elif key == 'trees' and len(it) > least:
                bad.append('trees[%d]: more than %d values, the place it was first planted (rxy) left in: %r' % (i, least, it))
            elif key in kinds and it[0] not in kinds[key]:
                bad.append('%s[%d]: no model for %r' % (key, i, it[0]))
    # 건물: 같은 id 가 둘이면 id 로 찾는 쪽(tilt · 이름표 · 구운 그림자)이 하나를 소리 없이 덮는다
    styles = literal_names(os.path.join(blender, 'generic.py'), 'STYLE') | {
        'lm:' + k for k in literal_names(os.path.join(blender, 'landmarks', '__init__.py'), 'BUILDERS')}
    bad += ['buildings: id %s twice' % i for i in _twice(b['id'] for b in out['buildings'])]
    bad += ['landmarks: id %s twice' % i for i in _twice(m['id'] for m in out['landmarks'])]
    for b in out['buildings']:
        if b['style'] not in styles:
            bad.append('building %s %s: no builder for style %r' % (b['id'], b['name'], b['style']))
        if len(b['footprint']) < 3 or not all(math.isfinite(c) for p in b['footprint'] for c in p):
            bad.append('building %s %s: footprint %r' % (b['id'], b['name'], b['footprint']))
    # 웹 사본에서 빼는 이름: 열쇠를 바꾸고 이 목록을 안 고치면 큰 자료가 브라우저로 새어 나간다
    bad += ['BLENDER_ONLY: campus.json has no %r' % k for k in sorted(blender_only - set(out))]
    bad += ['BLENDER_ONLY_TOWN: town has no %r' % k for k in sorted(blender_only_town - set(out['town']))]
    return bad
