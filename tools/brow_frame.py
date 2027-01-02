"""사람마다 눈썹과 윗눈꺼풀이 얼굴 그림의 칸 어디에 있는지 구해 web/src/characters.js 의 BROW_AT 에 넣을 줄을 찍는다(고증 4.9.9).

  python3 tools/brow_frame.py

값은 blender/faces.py 의 그리는 식(eye_curves · brow_line)과 blender/people/table.py PEOPLE 의 `face` 에서 바로 나온다.
[눈썹 몸통의 아래 끝, 윗눈꺼풀(쌍꺼풀이 있으면 그 주름)의 위 끝]. 칸의 위에서 아래로, 칸의 높이를 1로 둔 값.
PEOPLE 의 눈 · 눈썹 값이나 faces.py 의 그 식을 고치면 다시 찍어 옮긴다.
"""
import ast
import os
import sys

import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
sys.path.insert(0, os.path.join(ROOT, 'blender'))
import faces  # noqa: E402


def people():
    """PEOPLE's (rig, face), read without Blender."""
    tree = ast.parse(open(os.path.join(ROOT, 'blender', 'people', 'table.py'), encoding='utf-8').read())
    table = next(n.value for n in tree.body if isinstance(n, ast.Assign) and getattr(n.targets[0], 'id', '') == 'PEOPLE')
    out = {}
    for k, v in zip(table.keys, table.values):
        face = next((a.value for a in v.keywords if a.arg == 'face'), None)
        got = {}
        for a in face.keywords if face else ():
            try:
                got[a.arg] = ast.literal_eval(a.value)
            except ValueError:                     # (a nested dict(...): of the head's shape, not of eyes or brows)
                pass
        out[ast.literal_eval(k)] = ({'man': 'umc', 'woman': 'women'}[v.func.id], got)
    return out


def frame(rig, face):
    f = faces.FACE[rig]
    _, hw, top, _ = faces.eye_curves(f, face, 1)
    lash, kind = f['lash'] * face.get('lash', 1.0), face.get('lid', 'inner')
    t = np.linspace(-0.72, 1.0, 40)
    lid = top(t) + lash * 0.75
    if kind != 'mono':
        gap = (0.0030 if kind == 'double' else 0.0020) * face.get('eye', 1.0) * face.get('crease', 1.0)
        on = t >= (-0.72 if kind == 'double' else 0.15)
        lid = lid + on * gap * (0.55 + 0.45 * (1 - t * t))
    # (the brow over the eye: its tail comes down beside it)
    tb, bz, th = faces.brow_line(f, face, hw, face.get('slant', f['slant']))
    over = np.abs(tb) < 0.9
    return [(faces.TOP - z) / (2 * faces.HALF) for z in ((bz - th / 2)[over].min(), lid.max())]


if __name__ == '__main__':
    print(', '.join(f"{pid}: [{', '.join(f'{v:.3f}' for v in frame(*p))}]" for pid, p in people().items()))
