"""옆에서 본 머리의 비(이마의 기울기, 귀의 앞뒤 자리, 뒤통수)를 사진과 사람 GLB 에서 같은 정의로 측정한다(고증 4.9.19).

  python3 tools/side_ratio.py p01 p04 p11                     # GLB: 바로 옆(90도)에서
  python3 tools/side_ratio.py --dir <GLB 폴더> --yaw 75 p04   # 고개가 75도 돌아간 사진과 비교할 값
  python3 tools/side_ratio.py --photo marks.json              # 사진: 손으로 찍은 점

앞모습을 측정하는 tools/face_ratio.py 의 검출기는 옆얼굴(약 60도 넘게 돌아간 얼굴)을 찾지 못해, 사진은 점을 손으로 찍는다.
marks.json 은 {"이름": {"yaw": 90, "점": [x, y], ...}, ...}(그림의 픽셀, 아래가 +). 얼굴이 어느 쪽을 봐도 된다. 점:
  ex 눈꼬리(카메라 쪽 눈)  gl 미간(눈썹 높이의 옆선)  fo 이마(그 위 0.35 의 옆선)  sn 코 밑  me 턱 밑
  et eb 귀의 맨 위 · 맨 뒤  ef 귀 앞(귀구슬 높이에서 귀가 볼에 붙는 곳)  el 귓불의 맨 아래  bk 뒤통수(머리카락의 맨 뒤)
안 보이는 점은 빼면 되고, 그 점을 쓰는 비는 적지 않는다. me 가 없거나 입을 벌린 사진은 "unit" 에 눈꼬리 - 턱 밑의 픽셀을 적는다.

길이는 눈꼬리에서 턱 밑까지의 높이를 1로 둔 값이고, 위아래는 미간 - 코 밑의 선을 따라, 앞뒤는 그 선에 직각으로 측정한다.
  forehead  이마가 그 선에서 뒤로 누운 각(도, 음수면 앞으로 나옴)
  ear       눈꼬리에서 귀 앞까지    earW 귀의 앞뒤 폭    earTop, earLow  눈꼬리보다 귀 끝이 높은(+) 만큼, 귓불
  occiput   귀 뒤에서 뒤통수까지    depth 미간에서 뒤통수까지(둘 다 머리카락을 넣은 값)
"""
import sys, os, json, struct, math
import numpy as np
from glb_plain import read_bytes
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
GL, FO = 0.15, 0.35         # 미간은 눈에서, 이마의 점은 미간에서 이만큼 위(눈꼬리 - 턱 밑에 대한 비)
EX = 0.046                  # 게임 얼굴의 눈꼬리가 가운데에서 떨어진 거리(m)


def ratios(m, unit=None):
    """점들(가로는 뒤쪽이 +, 세로는 위가 +)의 비."""
    P = {k: np.array(v, float) for k, v in m.items()}
    up = P['gl'] - P['sn']
    up /= np.linalg.norm(up)
    back = np.array([up[1], -up[0]])
    if back[0] < 0:
        back = -back
    v = {k: ((p - P['ex']) @ back, (p - P['ex']) @ up) for k, p in P.items()}
    u = unit or -v['me'][1]
    d = lambda a, b, i=0: (v[b][i] - v[a][i]) / u if a in v and b in v else None
    f = None
    if 'fo' in v:
        f = math.degrees(math.atan2(v['fo'][0] - v['gl'][0], v['fo'][1] - v['gl'][1]))
    return dict(forehead=f, ear=d('ex', 'ef'), earW=d('ef', 'eb'), earTop=d('ex', 'et', 1), earLow=d('ex', 'el', 1),
                occiput=d('eb', 'bk'), depth=d('gl', 'bk'))


def load(path):
    d = read_bytes(path)
    n = struct.unpack('<I', d[12:16])[0]
    j, b = json.loads(d[20:20 + n]), d[28 + n:]

    def acc(i):
        a = j['accessors'][i]
        v = j['bufferViews'][a['bufferView']]
        t = {5126: '<f4', 5123: '<u2', 5121: 'u1', 5125: '<u4'}[a['componentType']]
        nc = {'SCALAR': 1, 'VEC3': 3}[a['type']]
        st = v.get('byteStride') or np.dtype(t).itemsize * nc
        off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        return np.stack([np.frombuffer(b, t, nc, off + k * st) for k in range(a['count'])])
    tris, eye = {}, None
    for m in j['meshes']:
        for p in m['primitives']:
            name = j['materials'][p['material']]['name']
            if name in ('Skin', 'Glasses') or name.startswith('Hair'):
                q = acc(p['attributes']['POSITION'])[acc(p['indices']).ravel()].reshape(-1, 3, 3)
                if name == 'Glasses':
                    eye = (q[:, :, 1].min() + q[:, :, 1].max()) / 2
                else:
                    tris.setdefault(name[:4], []).append(q)
    return np.concatenate(tris['Skin']), np.concatenate(tris['Hair']), eye


def islands(T):
    key = {}
    I = np.array([key.setdefault(tuple(np.round(q, 5)), len(key)) for q in T.reshape(-1, 3)]).reshape(-1, 3)
    par = list(range(len(key)))

    def top(x):
        while par[x] != x:
            par[x] = par[par[x]]
            x = par[x]
        return x
    for a, b, c in I:
        par[top(b)] = top(a)
        par[top(c)] = top(a)
    root = np.array([top(a) for a in I[:, 0]])
    return [T[root == r] for r in np.unique(root)]


def front(T, x, ys):
    """피부에서 (x, y) 자리의 가장 앞(z)."""
    a, b, c = T[:, 0], T[:, 1], T[:, 2]
    out = []
    for y in ys:
        den = (b[:, 1] - c[:, 1]) * (a[:, 0] - c[:, 0]) + (c[:, 0] - b[:, 0]) * (a[:, 1] - c[:, 1])
        den = np.where(abs(den) < 1e-14, np.nan, den)
        s = ((b[:, 1] - c[:, 1]) * (x - c[:, 0]) + (c[:, 0] - b[:, 0]) * (y - c[:, 1])) / den
        t = ((c[:, 1] - a[:, 1]) * (x - c[:, 0]) + (a[:, 0] - c[:, 0]) * (y - c[:, 1])) / den
        ok = (s >= -1e-6) & (t >= -1e-6) & (s + t <= 1 + 1e-6)
        out.append(np.max((s * a[:, 2] + t * b[:, 2] + (1 - s - t) * c[:, 2])[ok], initial=-9.0))
    return np.array(out)


def points(path, yaw):
    """GLB 의 점들을 고개가 yaw 도 돌아간 그림(사람의 왼쪽이 카메라 쪽)으로."""
    skin, hair, eye = load(path)
    ears = [t for t in islands(skin) if abs(t[:, :, 0].mean()) > .06 and abs(t[:, :, 1].mean() - eye) < .06 and len(t) < 1200]
    if not ears:                                        # (귀를 다 덮은 머리)
        return None
    ear = max(ears, key=len).reshape(-1, 3)
    ear = ear * [1 if ear[:, 0].mean() > 0 else -1, 1, 1]
    skull = max((t for t in islands(skin) if t[:, :, 1].max() > eye), key=len)
    skull = skull[abs(skull[:, :, 1] - eye).min(1) < .16]
    ys = np.arange(eye + .075, eye - .15, -.001)
    z = front(skull, 0.0003, ys)
    tip = max((k for k in range(len(ys)) if eye - .062 < ys[k] < eye - .022), key=lambda k: z[k])
    sn = next(k for k in range(tip + 2, len(ys) - 6) if abs(z[k + 6] - z[k]) < .35 * .006)
    pg = max((k for k in range(len(ys)) if ys[sn] - .060 < ys[k] < ys[sn] - .030), key=lambda k: z[k])
    me = next((k for k in range(pg, len(ys)) if z[k] < z[pg] - .015), len(ys) - 1)
    a, ca = math.radians(yaw), math.cos(math.radians(yaw))
    U = eye - ys[me]
    at = lambda y: (0.0, y, front(skull, 0.0003, [y])[0])
    mid = ear[abs(ear[:, 1] - (ear[:, 1].min() + .42 * np.ptp(ear[:, 1]))) < .004]
    top = max(ys[k] for k in range(len(ys)) if z[k] > z[tip] - .05)         # (이마의 피부는 머리카락 밑에서 끝남)
    P3 = dict(ex=(EX, eye, front(skull, EX, [eye])[0]), gl=at(eye + GL * U), fo=at(min(top - .001, eye + (GL + FO) * U)),
              sn=(0, ys[sn], z[sn]), me=(0, ys[me], z[me]), et=ear[ear[:, 1].argmax()], el=ear[ear[:, 1].argmin()],
              eb=ear[(ear[:, 2] * math.sin(a) + ear[:, 0] * ca).argmin()], ef=mid[mid[:, 2].argmax()])
    flat = lambda p: (-(p[2] * math.sin(a) - p[0] * ca), p[1])
    m = {k: flat(p) for k, p in P3.items()}
    h = hair.reshape(-1, 3)
    h = h[h[:, 1] > eye - .03]
    m['bk'] = flat(h[np.argmax(-(h[:, 2] * math.sin(a) - h[:, 0] * ca))])
    return m, U, P3


def show(rows):
    ks = list(next(iter(rows.values())))
    print(' ' * 14 + ''.join(f'{k:>10}' for k in ks))
    for n, r in rows.items():
        print(f'{n:14}' + ''.join(f'{"-":>10}' if r[k] is None else f'{r[k]:10.1f}' if k == 'forehead' else f'{r[k]:10.2f}' for k in ks))


def main():
    a = sys.argv[1:]
    if a and a[0] == '--photo':
        rows = {}
        for n, m in json.load(open(a[1])).items():
            m = dict(m)
            yaw, unit = m.pop('yaw', 90), m.pop('unit', None)
            way = 1 if m['ef'][0] > m['ex'][0] else -1
            rows[f'{n} {yaw}'] = ratios({k: (way * p[0], -p[1]) for k, p in m.items()}, unit)
        return show(rows)
    folder, yaw = os.path.join(ROOT, 'web', 'public', 'assets', 'models', 'people'), 90.0
    if '--dir' in a:
        i = a.index('--dir')
        folder = a[i + 1]
        del a[i:i + 2]
    if '--yaw' in a:
        i = a.index('--yaw')
        yaw = float(a[i + 1])
        del a[i:i + 2]
    ids = a or sorted(f[:3] for f in os.listdir(folder) if f[0] == 'p' and f.endswith('.glb'))
    rows = {i: points(os.path.join(folder, i + '.glb'), yaw) for i in ids}
    rows = {i: ratios(p[0]) for i, p in rows.items() if p}
    show(rows)
    if len(rows) > 5:
        for name, who in (('남', lambda i: not ('p09' <= i <= 'p15' or i == 'p17')), ('여', lambda i: 'p09' <= i <= 'p15' or i == 'p17')):
            r = [v for k, v in rows.items() if who(k)]
            show({name: {k: sum(v[k] for v in r) / len(r) for k in r[0]}})


if __name__ == '__main__':
    main()
