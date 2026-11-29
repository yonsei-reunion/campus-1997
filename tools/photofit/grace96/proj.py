# 서울연구원 옥상 사진(900 px)의 카메라와 비추는 함수.
#   from proj import px, CAMS         px('52188', x, y, z) -> (u, v) 화소(900 px 사본), 카메라 뒤면 None
# 좌표: 게임 좌표 m(x 동, y 북), z 해발. 카메라 p = [x, y, z, 방위°, 올려봄°(음수 = 내려봄), 롤°, 초점 px], 주점은 사진 가운데.
import json, math, os
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
WT = os.path.abspath(HERE + '/../../..')                  # 저장소(data/campus.json, data/terrain_*.npy)
DL = os.environ.get('GRACE96_PHOTOS', '/tmp/grace96')      # 사진 <node id>.jpg (900 px, 저장소 밖)
SIZE = {}

CAMS = {}
_f = HERE + '/cams.json'
if os.path.exists(_f):
    CAMS = json.load(open(_f))


def basis(p):
    yaw, pit, rol = np.radians(p[3]), np.radians(p[4]), np.radians(p[5])
    d = np.array([math.sin(yaw) * math.cos(pit), math.cos(yaw) * math.cos(pit), math.sin(pit)])
    r0 = np.array([math.cos(yaw), -math.sin(yaw), 0.0])
    u0 = np.cross(r0, d)
    r = r0 * math.cos(rol) + u0 * math.sin(rol)
    u = -r0 * math.sin(rol) + u0 * math.cos(rol)
    return np.array(p[:3], float), d, r, u, p[6]


def size(photo):
    if photo not in SIZE:
        from PIL import Image
        SIZE[photo] = Image.open(f'{DL}/{photo}.jpg').size
    return SIZE[photo]


def project(p, X, W, H, k1=0.0):
    C, d, r, u, f = basis(p)
    v = np.atleast_2d(np.asarray(X, float)) - C
    z = v @ d
    a, b = (v @ r) / z, (v @ u) / z
    if k1:
        s = 1 + k1 * (a * a + b * b)
        a, b = a * s, b * s
    out = np.stack([W / 2 + f * a, H / 2 - f * b], -1)
    out[z <= 0] = np.nan
    return out


def cam(photo):
    """핀홀 변수 (p, k1). 52188 은 기준점으로 푼 것, 나머지는 같은 자리에서 방향 · 초점만 맞춘 어림(정밀한 비춤은 px 가 호모그래피로)"""
    c = CAMS[photo]
    return c['p'], c.get('k1', 0.0)


def _H(photo):
    c = CAMS[photo]
    return (c['via'], np.array(c['H'])) if 'H' in c else (None, None)


def _apply(H, q):
    q = np.atleast_2d(q)
    h = np.concatenate([q, np.ones((len(q), 1))], 1) @ H.T
    return h[:, :2] / h[:, 2:3]


def pxs(photo, X):
    """점들 [(x, y, z)..] -> 화소 (n, 2). 카메라 뒤는 nan.
    52188 이 아닌 사진은 52188 의 화소를 두 사진 사이의 호모그래피(같은 자리에서 찍음, SIFT 짝 0.5 ~ 0.8 px)로 옮김"""
    via, H = _H(photo)
    if via:
        q = pxs(via, X)
        out = np.full(q.shape, np.nan)
        ok = ~np.isnan(q[:, 0])
        out[ok] = _apply(H, q[ok])
        return out
    p, k1 = cam(photo)
    W, Hh = size(photo)
    return project(p, X, W, Hh, k1)


def px(photo, x, y, z):
    q = pxs(photo, [[x, y, z]])[0]
    return None if np.isnan(q[0]) else (float(q[0]), float(q[1]))


def ray(photo, u, v):
    """화소를 지나는 광선: (카메라 자리, 단위 방향)"""
    via, H = _H(photo)
    if via:
        q = _apply(np.linalg.inv(H), [[u, v]])[0]
        return ray(via, q[0], q[1])
    p, k1 = cam(photo)
    W, Hh = size(photo)
    C, d, r, up, f = basis(p)
    a, b = (u - W / 2) / f, -(v - Hh / 2) / f
    w = d + a * r + b * up
    return C, w / np.linalg.norm(w)


def at_z(photo, u, v, z):
    """화소의 광선이 높이 z 의 수평면과 만나는 곳 (x, y)"""
    C, w = ray(photo, u, v)
    t = (z - C[2]) / w[2]
    return float(C[0] + w[0] * t), float(C[1] + w[1] * t)


def at_y(photo, u, v, y):
    """광선이 동서로 선 벽면(y = 상수)과 만나는 곳 (x, z)"""
    C, w = ray(photo, u, v)
    t = (y - C[1]) / w[1]
    return float(C[0] + w[0] * t), float(C[2] + w[2] * t)


def at_x(photo, u, v, x):
    """광선이 남북으로 선 벽면(x = 상수)과 만나는 곳 (y, z)"""
    C, w = ray(photo, u, v)
    t = (x - C[0]) / w[0]
    return float(C[1] + w[1] * t), float(C[2] + w[2] * t)


# ---- 장면 ----
_C = None
_T = None


def campus():
    global _C
    if _C is None:
        _C = json.load(open(WT + '/data/campus.json'))
    return _C


def terrain(x, y):
    global _T
    if _T is None:
        _T = (np.load(WT + '/data/terrain_near.npy').astype(float), np.load(WT + '/data/terrain_south.npy').astype(float))
    n, s = _T
    if y >= -800:
        fx, fy = (x + 800) / 5, (y + 800) / 5
        a = n
    else:
        fx, fy = (x + 600) / 5, (y + 1200) / 5
        a = s
    i, j = int(np.clip(math.floor(fy), 0, a.shape[0] - 2)), int(np.clip(math.floor(fx), 0, a.shape[1] - 2))
    ty, tx = np.clip(fy - i, 0, 1), np.clip(fx - j, 0, 1)
    return float(a[i, j] * (1 - tx) * (1 - ty) + a[i, j + 1] * tx * (1 - ty) + a[i + 1, j] * (1 - tx) * ty + a[i + 1, j + 1] * tx * ty)


def rect(b):
    """town block [cx, cy, L, W, ang, ...] 의 네 귀"""
    cx, cy, L, W, a = b[:5]
    c, s = math.cos(a), math.sin(a)
    return [(cx + c * dx - s * dy, cy + s * dx + c * dy) for dx, dy in ((-L / 2, -W / 2), (L / 2, -W / 2), (L / 2, W / 2), (-L / 2, W / 2))]


def church_uv(u, v):
    """고증 4.8.5 의 OSM 틀 (u 동, v 북) -> 게임 좌표"""
    a = 0.0713
    return (-30.3 + u * math.cos(a) - v * math.sin(a), -533.1 + u * math.sin(a) + v * math.cos(a))
