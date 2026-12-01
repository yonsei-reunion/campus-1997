"""비스듬히 본 얼굴의 옆선(먼 쪽 윤곽)을 사람 GLB 에서 측정한다(고증 4.9.10).

  .venv/bin/python tools/face_outline.py                         # 17명 모두와 남녀 평균(45°)
  .venv/bin/python tools/face_outline.py --turn 30 p11           # 30° 돌린 얼굴
  .venv/bin/python tools/face_outline.py --png out.png p01 p11   # 그 사람들의 윤곽 그림도(30° · 45° · 60°)

고개를 `turn` 만큼 돌린 얼굴을 앞에서 볼 때, 코 너머 먼 쪽 볼의 윤곽은 높이마다 피부가 화면에서 가장 멀리 나간
자리다(코는 뺀다: 가운데에서 2 cm 안). 그 선에서
  hollow  눈 옆의 오목함: 눈썹 높이(눈 위 15 mm 둘레)와 광대(눈 아래 10 ~ 32 mm)의 가장 나온 곳을 이은 곧은 선보다
          윤곽이 가장 많이 들어간 깊이, mm
  malar   광대의 볼록함: 눈높이와 입꼬리 높이(눈 아래 62 mm)의 윤곽을 이은 곧은 선보다 가장 많이 나온 높이, mm
  at      그 가장 나온 곳이 눈 아래 몇 mm 인지
  cheek   볼의 오목함: 광대의 가장 나온 곳과 턱(눈 아래 78 ~ 100 mm)의 가장 나온 곳을 이은 선보다 가장 많이 들어간 깊이, mm
길이는 게임 안의 값(모델의 m)이다. 눈높이는 안경테의 가운데 높이로 삼는다.
"""
import sys, json, struct, math, os
import numpy as np
from glb_plain import read_bytes                # (the people are Draco-compressed: decoded first)

NOSE = 0.020           # what lies within this of the middle is the nose and the lips: not the cheek's outline
STEP = 0.001


def load(path):
    d = read_bytes(path)
    n = struct.unpack('<I', d[12:16])[0]
    j = json.loads(d[20:20 + n]); b = d[20 + n + 8:]

    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]
        off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        dt = {5126: '<f4', 5123: '<u2', 5121: 'u1', 5125: '<u4'}[a['componentType']]
        nc = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        st = v.get('byteStride') or np.dtype(dt).itemsize * nc
        raw = np.frombuffer(b, np.uint8, st * (a['count'] - 1) + np.dtype(dt).itemsize * nc, off)
        return np.lib.stride_tricks.as_strided(raw, (a['count'], np.dtype(dt).itemsize * nc), (st, 1)).copy().view(dt).reshape(a['count'], nc)
    tris, eye = [], None
    for m in j['meshes']:
        for p in m['primitives']:
            name = j['materials'][p['material']]['name']
            a = j['accessors'][p['attributes']['POSITION']]
            if name == 'Glasses':
                eye = (a['min'][1] + a['max'][1]) / 2
            if name != 'Skin':
                continue
            P = acc(p['attributes']['POSITION']).astype(float); I = acc(p['indices']).reshape(-1, 3)
            T = P[I]
            tris.append(T[(T[:, :, 1].max(1) > 1.3) & (np.abs(T[:, :, 0]).max(1) < 0.12)])
    return np.concatenate(tris), eye


def outline(tris, eye, turn, lo=-0.105, hi=0.045):
    """[(height over the eyes, how far out the far cheek stands on the screen)] for a head turned `turn` degrees."""
    a = math.radians(turn)
    ca, sa = math.cos(a), math.sin(a)
    out = []
    ymin, ymax = tris[:, :, 1].min(1), tris[:, :, 1].max(1)
    for h in np.arange(hi, lo, -STEP):
        y = eye + h
        best = None
        for T in tris[(ymin <= y) & (ymax >= y)]:
            for k in range(3):
                p, q = T[k], T[(k + 1) % 3]
                if (p[1] > y) != (q[1] > y):
                    u = (y - p[1]) / (q[1] - p[1])
                    x, z = p[0] + (q[0] - p[0]) * u, p[2] + (q[2] - p[2]) * u
                    if x > -NOSE:
                        continue                  # (the far side is -x; the nose and the near half are left out)
                    s = -(x * ca - z * sa)
                    best = s if best is None else max(best, s)
        if best is not None:
            out.append((h, best))
    return out


def measure(path, turn=45):
    tris, eye = load(path)
    pr = outline(tris, eye, turn)
    H = np.array([p[0] for p in pr]); S = np.array([p[1] for p in pr])
    at = lambda h: float(np.interp(h, H[::-1], S[::-1]))           # noqa: E731
    win = lambda lo, hi: (H >= lo) & (H <= hi)                     # noqa: E731

    def off(h0, h1):
        """The outline against the straight line between its points at two heights (out +), between them."""
        m = win(min(h0, h1), max(h0, h1))
        return H[m], S[m] - (at(h0) + (at(h1) - at(h0)) * (H[m] - h0) / (h1 - h0))
    # the cheekbone: where the outline stands furthest over the chord from the eye line to the mouth's corner
    hh, dd = off(0.0, -0.062)
    k = int(np.argmax(dd))
    malar, h_mal = float(dd[k]), float(hh[k])
    # the hollow beside the eye: under the chord from the brow to the cheekbone
    h_brow = float(H[win(0.008, 0.022)][np.argmax(S[win(0.008, 0.022)])])
    h_top = float(H[win(-0.032, -0.010)][np.argmax(S[win(-0.032, -0.010)] - 0.2 * H[win(-0.032, -0.010)])])
    hh, dd = off(h_brow, h_top)
    hollow = float(-dd.min()) if len(dd) else 0.0
    # the cheek under the bone: under the chord from the cheekbone to the jaw
    m = win(-0.100, -0.078)
    h_jaw = float(H[m][np.argmax(S[m])]) if m.any() else -0.09
    hh, dd = off(h_mal, h_jaw)
    cheek = float(-dd.min()) if len(dd) else 0.0
    return dict(pr=pr, eye=eye, malar=malar * 1000, at=-h_mal * 1000, hollow=hollow * 1000, cheek=cheek * 1000)


if __name__ == '__main__':
    import statistics as st
    DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'public', 'assets', 'models', 'people')
    MEN = ['p01', 'p02', 'p03', 'p04', 'p05', 'p06', 'p07', 'p08', 'p16']
    WOMEN = ['p09', 'p10', 'p11', 'p12', 'p13', 'p14', 'p15', 'p17']
    args = sys.argv[1:]
    png, turn = None, 45
    while args and args[0].startswith('--'):
        if args[0] == '--png':
            png, args = args[1], args[2:]
        elif args[0] == '--turn':
            turn, args = float(args[1]), args[2:]
        elif args[0] == '--dir':
            DIR, args = args[1], args[2:]
    ids = args or MEN + WOMEN
    path = lambda i: i if i.endswith('.glb') else os.path.join(DIR, i + '.glb')          # noqa: E731
    res = {i: measure(path(i), turn) for i in ids}
    KEYS = ('hollow', 'malar', 'at', 'cheek')
    for i, m in res.items():
        print(os.path.basename(i)[:3], ' '.join(f'{k} {m[k]:5.1f}' for k in KEYS))
    for name, group in (('men', MEN), ('women', WOMEN)):
        ms = [res[i] for i in group if i in res]
        if len(ms) > 1:
            print(name, ' '.join(f"{k} {st.mean(m[k] for m in ms):.1f} ({min(m[k] for m in ms):.1f} - {max(m[k] for m in ms):.1f})" for k in KEYS))
    if png:
        from PIL import Image, ImageDraw
        k, W, Hh = 4200, 300, 700
        im = Image.new('RGB', (W * len(res), Hh), 'white')
        dr = ImageDraw.Draw(im)
        for n, i in enumerate(res):
            tris, eye = load(path(i))
            for t, c in ((30, (60, 140, 220)), (45, (0, 0, 0)), (60, (220, 120, 40))):
                pr = outline(tris, eye, t)
                s0 = dict(pr)[min(dict(pr), key=abs)]
                dr.line([(n * W + 150 - (s - s0) * k, 200 - h * k) for h, s in pr], fill=c, width=2)
            dr.line([(n * W + 20, 200), (n * W + W - 20, 200)], fill=(200, 200, 200))
            m = res[i]
            dr.text((n * W + 8, 8), f"{os.path.basename(i)[:3]}  hollow {m['hollow']:.1f}  malar {m['malar']:.1f} @ {m['at']:.0f}  cheek {m['cheek']:.1f}", fill=(200, 0, 0))
        im.save(png)
