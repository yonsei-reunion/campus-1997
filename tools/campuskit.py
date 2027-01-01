"""tools/build_campus.py 가 되풀이해 쓰는 셈: 자리 틀, 부드러운 단계, 높이 격자 읽기, 구역으로 거르기, 자리로 찾기.

- 심은 것 · 소품 · 차 · 바닥 자국은 모두 [종류, x, y, …] 인 목록이다(campus.json 의 trees · shrubs · props · cars · decals).
  in_zone / outside / find_at 은 그 [1], [2] 를 읽는다.
- 여기에는 상태도 난수도 없다. 캠퍼스의 값(자리 · 폭 · 높이)은 build_campus.py 와 tools/*97.py 에 둔다.
- 셈의 차례를 바꾸면 부동소수의 끝자리가 달라져 campus.json 이 바뀐다. 고친 뒤 `python tools/campuskit_test.py` 와
  regen 스킬의 작업면 덤프 비교를 한다.
"""
import math

import numpy as np
from shapely.geometry import Point, Polygon

import datum


class Frame:
    """캠퍼스 위의 직교 틀: 원점 o, 단위 벡터 t(u 쪽)와 n(v 쪽). 만들 때의 값을 담아 두므로 뒤에 o · t · n 을 고쳐도 그대로다"""

    def __init__(self, o, t, n):
        (self.ox, self.oy), (self.tx, self.ty), (self.nx, self.ny) = ((float(a), float(b)) for a, b in (o, t, n))
        for name, (a, b) in (('t', (self.tx, self.ty)), ('n', (self.nx, self.ny))):
            if abs(math.hypot(a, b) - 1.0) > 0.01:
                raise ValueError('Frame: %s = (%.4f, %.4f) is not a unit vector' % (name, a, b))
        if abs(self.tx * self.nx + self.ty * self.ny) > 0.01:
            raise ValueError('Frame: t and n are not at right angles')

    @classmethod
    def turned(cls, o, angle):
        """동쪽 · 북쪽 축을 angle(라디안, 반시계)만큼 돌린 틀"""
        c, s = math.cos(angle), math.sin(angle)
        return cls(o, (c, s), (-s, c))

    def xy(self, u, v):
        """틀의 자리 -> 캠퍼스 (x, y)"""
        return float(self.ox + self.tx * u + self.nx * v), float(self.oy + self.ty * u + self.ny * v)

    def uv(self, x, y):
        """캠퍼스 (x, y) -> 틀의 자리. 격자(배열)도 받는다"""
        dx, dy = x - self.ox, y - self.oy
        return dx * self.tx + dy * self.ty, dx * self.nx + dy * self.ny

    def poly(self, pts):
        return Polygon([self.xy(u, v) for u, v in pts])

    def rect(self, u0, u1, v0, v1):
        return self.poly(((u0, v0), (u1, v0), (u1, v1), (u0, v1)))


def smoothstep(t):
    """0 ~ 1 로 자른 t 의 부드러운 단계 3t² − 2t³. 수 하나도 배열도 받는다. 파이썬 수는 파이썬 수로 돌려준다: np.float64 가 되면
    뒤의 round() 가 다른 셈(10 을 곱하고 나눔)이 되어 경계의 값이 마지막 자리에서 갈린다"""
    t = min(1.0, max(0.0, t)) if isinstance(t, (int, float)) else np.clip(t, 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


class Grid:
    """고르게 놓인 높이 표. values[행][열]: 행은 남 -> 북, 열은 서 -> 동, 첫 마디가 (x0, y0), 간격 step m.

    표에 든 값이 해발인지 작업면(해발 + datum.tilt)인지를 만들 때 holds 로 적고, 읽을 때는 바라는 쪽을 이름으로 부른다:
    sea(x, y) 는 해발, work(x, y) 는 작업면. 마디 사이는 두 방향으로 이어 읽고, 표 밖은 가장 가까운 가장자리의 값이다.
    수 하나를 주면 float, 배열을 주면 같은 꼴의 배열"""

    def __init__(self, values, x0, y0, step, holds):
        if holds not in ('sea', 'work'):
            raise ValueError("Grid: holds is 'sea' or 'work', not %r" % (holds,))
        self.values, self.x0, self.y0, self.step, self.holds = values, x0, y0, step, holds

    def _read(self, x, y, sign):
        from scipy.ndimage import map_coordinates
        x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float))
        at = [(y.ravel() - self.y0) / self.step, (x.ravel() - self.x0) / self.step]
        z = map_coordinates(self.values, at, order=1, mode='nearest')
        if sign:
            z = z + sign * datum.tilt(x.ravel(), y.ravel())
        return z.reshape(x.shape) if x.ndim else float(z[0])

    def sea(self, x, y):
        return self._read(x, y, 0 if self.holds == 'sea' else -1)

    def work(self, x, y):
        return self._read(x, y, 0 if self.holds == 'work' else 1)


def bilinear(H, x0, y0, step):
    """게임의 땅 H(첫 마디 (x0, y0), 간격 step)를 읽는 함수 f(x, y). 값은 H 의 기준면 그대로다.
    Grid 와 뜻은 같지만 셈의 차례가 달라 끝자리가 다르다: 이것으로 읽어 만든 땅이 바이트까지 그대로이도록 따로 둔다"""
    def f(x, y):
        fx = np.clip((np.asarray(x, float) - x0) / step, 0, H.shape[1] - 1.001)
        fy = np.clip((np.asarray(y, float) - y0) / step, 0, H.shape[0] - 1.001)
        i, j = fx.astype(int), fy.astype(int)
        ax, ay = fx - i, fy - j
        return H[j, i] * (1 - ax) * (1 - ay) + H[j, i + 1] * ax * (1 - ay) + H[j + 1, i] * (1 - ax) * ay + H[j + 1, i + 1] * ax * ay
    return f


def unit(v):
    """길이 1 로 줄인 벡터(numpy 배열)"""
    return v / np.linalg.norm(v)


def in_zone(zone, item):
    """목록의 한 항목 [종류, x, y, …] 이 zone 안에 서 있는가"""
    return zone.contains(Point(item[1], item[2]))


def outside(zone, items):
    """items 에서 zone 안에 선 것을 뺀 새 목록(차례는 그대로)"""
    return [it for it in items if not in_zone(zone, it)]


def ring_of(poly, digits=2):
    """다각형의 바깥 테두리를 campus.json 에 적는 꼴로: [[x, y], …], 닫는 점 없이"""
    return [[round(x, digits), round(y, digits)] for x, y in list(poly.exterior.coords)[:-1]]


def find_at(items, x, y, kind=None, within=0.1):
    """(x, y) 에 심었던 항목(kind 이면 그 종류만). 제자리에서 고치려고 찾는 것이라, within m 안에 없으면 멈춘다:
    앞의 심기가 달라졌거나 자리를 잘못 적은 것이다"""
    found = min((it for it in items if kind is None or it[0] == kind),
                key=lambda it: math.hypot(it[1] - x, it[2] - y), default=None)
    if found is None or not math.hypot(found[1] - x, found[2] - y) < within:
        raise LookupError('no %s within %.2f m of (%.2f, %.2f); the nearest: %s' % (kind or 'item', within, x, y, found))
    return found
