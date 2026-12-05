"""옆에서 본 턱선이 얼마나 고른지를 사람 GLB 에서 측정한다(고증 4.9.11).

  .venv/bin/python tools/jaw_line.py                    # 17명 모두와 남녀 평균
  .venv/bin/python tools/jaw_line.py --dir <폴더> p09   # 다른 폴더의 GLB(전 · 후를 비교할 때)

턱 끝 밑(얼굴 한가운데를 자른 선에서 앞 · 아래로 가장 나온 점)을 기준으로 삼는다.
  turn   턱 끝 밑의 꺾임: 한가운데를 자른 선을 1 mm 간격으로 다시 찍고, 이어진 4 mm 두 토막이 이루는 각의 가장 큰
         값(턱 끝 밑 앞뒤 14 mm 안), 도. 반지름 R 인 둥근 선은 4 / R 라디안(R 8 mm 면 29°)
  edge   턱의 띠에 든 피부 삼각형의 변 길이: 평균과 가장 긴 것, mm
  fold   그 띠에서 이웃한 두 삼각형이 꺾인 각: 평균과 95 % 값, 도(면이 굵을수록, 면이 울퉁불퉁할수록 크다)
  tris   그 띠의 삼각형 수
  chin   턱 끝 아래 앞이 깎인 정도: 턱 끝의 가장 나온 점과 턱 밑의 가장 낮은 점(그 점 뒤 8 ~ 28 mm)이 이루는 네모의
         모서리에서 옆선까지의 거리, mm. 반지름 R 인 둥근 선은 0.41 R(R 10 mm 면 4.1), 곧게 깎인 선은 그보다 큼
  throat 턱 밑과 목이 만나는 모서리가 무딘 정도: 턱 밑의 높이와 목 앞선(턱 밑 20 mm 아래의 자리)이 이루는 모서리에서
         옆선까지의 거리, mm
  neck   턱 끝의 가장 나온 점에서 그 목 앞선까지 뒤로의 거리, mm
턱의 띠: 가운데에서 옆으로 12 ~ 75 mm, 턱 끝 밑에서 뒤로 75 mm 까지, 높이는 턱 끝 밑 아래 6 mm 에서 위 26 mm 까지(입꼬리 아래).
길이는 게임 안의 값(모델의 m)이다.
"""
import sys, os, math
import numpy as np
from face_outline import load

CHORD = 0.004


def middle(tris, x=0.0005):
    """The segments of the skin on the plane x: [((z, y), (z, y)), ...] (z forward, y up)."""
    segs = []
    lo, hi = tris[:, :, 0].min(1), tris[:, :, 0].max(1)
    for t in tris[(lo <= x) & (hi >= x)]:
        pts = []
        for k in range(3):
            p, q = t[k], t[(k + 1) % 3]
            if (p[0] > x) != (q[0] > x):
                u = (x - p[0]) / (q[0] - p[0])
                pts.append((p[2] + (q[2] - p[2]) * u, p[1] + (q[1] - p[1]) * u))
        if len(pts) == 2:
            segs.append(pts)
    return np.array(segs)


def chin_line(tris, eye):
    """The middle line round the chin, from the hollow under the lip down and back under the jaw: points 1 mm apart,
    and the index of the chin's foot."""
    S = middle(tris)
    P = S.reshape(-1, 2)
    m = (P[:, 1] > eye - 0.125) & (P[:, 1] < eye - 0.092)
    k = np.argmax(np.where(m, P[:, 0], -1e9))
    c = np.array([P[k, 0] - 0.030, P[k, 1] + 0.012])              # (a point inside the chin: rays from it)
    a, b = S[:, 0] - c, S[:, 1] - c
    pts = []
    for deg in np.arange(40, -165, -0.5):
        d = np.array([math.cos(math.radians(deg)), math.sin(math.radians(deg))])
        n = np.array([-d[1], d[0]])
        sa, sb = a @ n, b @ n
        hit = (sa > 0) != (sb > 0)
        if not hit.any():
            continue
        u = sa[hit] / (sa[hit] - sb[hit])
        r = (a[hit] + (b[hit] - a[hit]) * u[:, None]) @ d
        r = r[r > 0]
        if len(r):
            pts.append(c + d * r.min())
    pts = np.array(pts)
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
    s = np.arange(0, L[-1], 0.001)
    line = np.stack([np.interp(s, L, pts[:, 0]), np.interp(s, L, pts[:, 1])], 1)
    foot = int(np.argmax(line[:, 0] - line[:, 1] - 1e3 * (line[:, 1] > eye - 0.092)))
    return line, foot


def _reach(S, c):
    """The distance from the point c to the segments S."""
    a, d = S[:, 0], S[:, 1] - S[:, 0]
    u = np.clip(((c - a) * d).sum(1) / np.maximum((d * d).sum(1), 1e-12), 0, 1)
    return float(np.linalg.norm(a + d * u[:, None] - c, axis=1).min())


def corners(tris, eye):
    """(chin, throat, neck) of the middle line, m: see the top of the file."""
    S = middle(tris)
    P = S.reshape(-1, 2)
    m = (P[:, 1] > eye - 0.110) & (P[:, 1] < eye - 0.084)
    pz, py = P[np.argmax(np.where(m, P[:, 0], -1e9))]
    m = (P[:, 0] > pz - 0.028) & (P[:, 0] < pz - 0.008) & (P[:, 1] > py - 0.03) & (P[:, 1] < py)
    low = P[m][:, 1].min()
    y = low - 0.020
    nz = -1e9
    for a, b in S:
        if (a[1] > y) != (b[1] > y):
            z = a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])
            if pz - 0.09 < z < pz - 0.03:
                nz = max(nz, z)
    return _reach(S, np.array([pz, low])), _reach(S, np.array([nz, low])), pz - nz


def measure(path):
    tris, eye = load(path)
    line, foot = chin_line(tris, eye)
    chin, throat, neck = corners(tris, eye)
    n = int(CHORD / 0.001)
    turn = 0.0
    for i in range(max(n, foot - 14), min(len(line) - n, foot + 15)):
        u, v = line[i] - line[i - n], line[i + n] - line[i]
        turn = max(turn, math.degrees(math.acos(max(-1.0, min(1.0, float(u @ v) / (np.linalg.norm(u) * np.linalg.norm(v)))))))
    fz, fy = line[foot]
    c = tris.mean(1)
    band = ((np.abs(c[:, 0]) > 0.012) & (np.abs(c[:, 0]) < 0.075) & (c[:, 2] > fz - 0.075) & (c[:, 2] < fz + 0.002)
            & (c[:, 1] > fy - 0.006) & (c[:, 1] < fy + 0.026))
    T = tris[band]
    key = np.round(T.reshape(-1, 3) / 1e-5).astype(np.int64)
    _, ids = np.unique(key, axis=0, return_inverse=True)
    ids = ids.reshape(-1, 3)
    N = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
    N /= np.linalg.norm(N, axis=1)[:, None] + 1e-20
    edges, lens = {}, []
    for f, (i, j, k) in enumerate(ids):
        for a, b, pa, pb in ((i, j, 0, 1), (j, k, 1, 2), (k, i, 2, 0)):
            e = (min(a, b), max(a, b))
            if e not in edges:
                lens.append(float(np.linalg.norm(T[f, pa] - T[f, pb])))
            edges.setdefault(e, []).append(f)
    folds = [math.degrees(math.acos(max(-1.0, min(1.0, float(N[fs[0]] @ N[fs[1]]))))) for fs in edges.values() if len(fs) == 2]
    return dict(turn=turn, edge=1000 * float(np.mean(lens)), edge_max=1000 * float(np.max(lens)),
                fold=float(np.mean(folds)), fold95=float(np.percentile(folds, 95)), tris=int(band.sum()),
                chin=1000 * chin, throat=1000 * throat, neck=1000 * neck)


if __name__ == '__main__':
    import statistics as st
    DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'public', 'assets', 'models', 'people')
    MEN = ['p01', 'p02', 'p03', 'p04', 'p05', 'p06', 'p07', 'p08', 'p16']
    WOMEN = ['p09', 'p10', 'p11', 'p12', 'p13', 'p14', 'p15', 'p17']
    args = sys.argv[1:]
    if args and args[0] == '--dir':
        DIR, args = args[1], args[2:]
    ids = args or MEN + WOMEN
    res = {i: measure(os.path.join(DIR, i + '.glb')) for i in ids}
    KEYS = ('turn', 'edge', 'edge_max', 'fold', 'fold95', 'tris', 'chin', 'throat', 'neck')
    for i, m in res.items():
        print(i, ' '.join(f'{k} {m[k]:5.1f}' for k in KEYS))
    for name, group in (('men', MEN), ('women', WOMEN)):
        ms = [res[i] for i in group if i in res]
        if len(ms) > 1:
            print(name, ' '.join(f"{k} {st.mean(m[k] for m in ms):.1f} ({min(m[k] for m in ms):.1f} - {max(m[k] for m in ms):.1f})" for k in KEYS))
