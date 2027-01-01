"""제2 · 제3공학관 사이의 낮은 마당과 정원, 담과 화단 (reference/고증/3.8.2 「제2공학관 남쪽의 낮은 정원」 · 「담 · 화단 · 낮은 마당」).

1997년 7월 스캔(26/16 · 26/15)과 1996년 12월 · 1998년 10월 · 1999년 5월 스캔에서, 제2공학관 남쪽 면을 따라 담을 두른 낮은 정원이
둘, 제3공학관 북쪽 면을 따라 타일 바닥의 낮은 마당이 둘 있다. 바닥이 둘레의 포장보다 2 ~ 5 m 낮고 벽이 곧게 서 있어 5 m 격자의
땅으로는 만들지 못한다. 그래서 그 자리에 닿는 칸의 마디를 바닥 밑으로 내리고, 바닥과 둘레의 포장을 모두 판(땅의 재질)으로
덮고, 담 · 화단 · 계단은 면으로 세운다(jk97 · stream97 과 같은 꼴: build_campus.py 의 med_west top · quads · walk · plates).

틀은 eng97 의 (u, v), 높이는 해발. 사진마다 마당(36.0 m · 35.1 m)을 읽은 값과의 차를 먼저 뺀 값이다.

    engyard97.paint()                       # 땅 칠: lawn · paved (게임의 땅 지도에만)
    engyard97.edges()                       # 연석을 그리지 않을 곳
    engyard97.grade(Hn, X, Y, halls)        # 마디를 내리고, 판 [(이름, 다각형, 높이 함수)]과 칸을 돌려준다
    engyard97.walls()                       # [재질, 네 점], 걷는 면, 막을 곳
    engyard97.plant(trees, shrubs, decals)  # 나무는 제자리에서 정원으로, 새 것은 목록 끝에
"""
import math

import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import datum
import eng97

# 바닥 (해발, 사진마다의 값은 고증 3.8.2)
GARDEN_W, GARDEN_E = 32.9, 32.15        # 제2공학관 남쪽의 정원 둘
LAWN_LOW, COURT = 32.05, 31.1           # 제3공학관 북쪽: 잔디, 타일 마당(동쪽의 작은 마당도 같음)
LAWN_UP = 34.55                         # 그 서쪽의 잔디 띠
BED_W = 35.1                            # 주차 자리 북쪽 화단의 흙
LOT = 34.9                              # 주차 자리 (west_ground.LOT97_Z + CORNER97_DZ)
TOP = eng97.PLAZA_RING_Z
RAMP_U = (-120.0, -106.0)               # 주차 자리에서 마당으로 오르는 포장: 발치와 머리의 u
# 정원의 남쪽 담은 세 동강이 조금씩 어긋나 있음: (u0, u1, 담의 가운데 v)
WALL_W = [(-135.4, -120.0, 12.75), (-120.0, -106.3, 13.1), (-106.3, -94.7, 13.6)]
BACK = 23.4                             # (the halls' faces cut what runs under them)
# (the pits' outlines; the walls stand on their edges)
PIT_W = Polygon([(-135.4, 12.75), (-120.0, 12.75), (-120.0, 13.1), (-106.3, 13.1), (-106.3, 13.6), (-94.2, 13.6), (-94.2, BACK), (-135.4, BACK)])
PIT_E = box(-76.4, 13.95, -56.15, BACK)
PIT_LAWN = Polygon([(-125.1, -7.72), (-107.6, -7.72), (-107.6, -9.42), (-105.5, -9.42), (-105.5, -14.75), (-121.3, -14.75), (-121.3, -19.1), (-125.1, -19.1)])
PIT_COURT = Polygon([(-125.1, -19.1), (-121.3, -19.1), (-121.3, -14.75), (-105.5, -14.75), (-105.5, -13.7), (-88.85, -13.7), (-88.85, -27.5), (-124.2, -27.5),
                     (-124.2, -22.0), (-125.1, -22.0)])
PIT_E2 = box(-76.8, -27.5, -68.4, -13.6)
STRIP = box(-128.9, -22.0, -125.1, -7.72)
BED97 = box(-135.4, 10.7, -120.0, 12.75)
# what stands over a step of the ground with no pit by it: the grid pulled under the lower side: (outline, level)
STEPS = [(box(-120.0, 7.15, -105.0, 7.55), 34.6), (box(-106.4, -9.4, -104.6, 7.5), 34.6), (box(-129.1, -22.0, -128.7, -7.6), 33.2)]
WEST97 = box(-138.6, 21.0, -135.5, 38.9)   # 제2공학관 서쪽 면과 찻길 사이의 짙은 띠(1997년 7월 · 1998년 10월): 심은 띠로 봄
TERRACE_V = 20.2                        # 동쪽 정원: 여기서 건물까지는 포장
CLEAR = 0.35                            # the grid under the lowest floor by this much

WHITE, CONC, CAP = 'tile_white', 'concrete', 'stone_trim'
BOT = 0.5                               # (a wall's foot under the floor beside it)


def _xy(g):
    """(u, v) -> campus metres"""
    a, b = eng97.xy(1.0, 0.0), eng97.xy(0.0, 1.0)
    o = eng97.xy(0.0, 0.0)
    return affinity.affine_transform(g, [a[0] - o[0], b[0] - o[0], a[1] - o[1], b[1] - o[1], o[0], o[1]])


def _s(t):
    t = np.clip(t, 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def ramp_z(u):
    return LOT + (TOP - LOT) * np.clip((np.asarray(u, float) - RAMP_U[0]) / (RAMP_U[1] - RAMP_U[0]), 0.0, 1.0)


def _old(H0, x, y, step=5.0, half=800.0):
    fx, fy = (np.asarray(x, float) + half) / step, (np.asarray(y, float) + half) / step
    i, j = np.floor(fx).astype(int), np.floor(fy).astype(int)
    a, b = fx - i, fy - j
    return H0[j, i] * (1 - a) * (1 - b) + H0[j, i + 1] * a * (1 - b) + H0[j + 1, i] * (1 - a) * b + H0[j + 1, i + 1] * a * b


def _keep(g):
    return unary_union([p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon' and p.area > 0.02])


def regions():
    """the ground either side of the walls: [(name, outline in (u, v))]; the first that holds a place has it"""
    far = box(-160.0, -45.0, -35.0, 40.0)
    upper = Polygon([(-120.0, 7.35), (-105.5, 7.35), (-105.5, -13.7), (-88.85, -13.7), (-88.85, -27.5), (-76.8, -27.5), (-76.8, -13.6), (-68.4, -13.6),
                     (-68.4, -45.0), (-35.0, -45.0), (-35.0, 40.0), (-56.15, 40.0), (-56.15, 13.95), (-76.4, 13.95), (-76.4, 40.0), (-94.2, 40.0),
                     (-94.2, 13.6), (-106.3, 13.6), (-106.3, 13.1), (-120.0, 13.1)])
    out = [('eng_garden_w', PIT_W), ('eng_garden_e', PIT_E), ('eng_low_lawn', PIT_LAWN), ('eng_court', PIT_COURT), ('eng_court_e', PIT_E2),
           ('eng_strip', STRIP), ('eng_bed', BED97), ('eng_upper', upper)]
    return out + [('eng_lot', far.difference(unary_union([g for _, g in out])))]


def grade(Hn, X, Y, halls, step=5.0, half=800.0):
    """마디를 내린 뒤 (칸, 판 [(이름, 다각형, 높이 함수(작업면))], 요약)"""
    H0 = Hn.copy()
    hb = unary_union([h.buffer(0) for h in halls])
    flat = dict(eng_garden_w=GARDEN_W, eng_garden_e=GARDEN_E, eng_low_lawn=LAWN_LOW, eng_court=COURT, eng_court_e=COURT, eng_strip=LAWN_UP, eng_bed=BED_W)

    def old(x, y):
        return _old(H0, x, y) - datum.tilt(x, y)

    def upper(x, y):
        u, v = eng97.uv(x, y)
        sq = np.interp(v, *zip(*eng97.PLAZA_SQ_Z))
        z = TOP + (sq - TOP) * np.clip((u + 70.0) / 3.0, 0.0, 1.0)            # (the step between the two halves as the grid has it)
        z = z + (old(x, y) - z) * _s((u + 54.5) / 2.5)
        return np.where((u < RAMP_U[1]) & (v > 7.0), ramp_z(u), z)

    def lot(x, y):
        u, v = eng97.uv(x, y)
        w = _s((u + 132.0) / 2.0) * (v > -7.72) * (v < 10.7)
        return old(x, y) * (1 - w) + LOT * w

    hs = {k: (lambda x, y, z=z: np.full(np.shape(x), z)) for k, z in flat.items()}
    hs.update(eng_upper=upper, eng_lot=lot)
    regs = [(n, _keep(_xy(g).difference(hb.buffer(0.02)))) for n, g in regions()]
    by = dict(regs)
    cuts = [(by[n], flat[n]) for n in ('eng_garden_w', 'eng_garden_e', 'eng_low_lawn', 'eng_court', 'eng_court_e')] + \
        [(_xy(g).difference(hb), z) for g, z in STEPS]
    # (not on to the upper ground behind the lot's wall, which has a deck of its own)
    U = eng97.uv(X, Y)[0]
    return lay(Hn, X, Y, hb, regs, hs, cuts, U < -46.0, step=step, half=half)


def lay(Hn, X, Y, hb, regs, hs, cuts, more, keep=False, step=5.0, half=800.0):
    """the nodes down under `cuts` [(outline, level)] in the cells they touch, and the regions regs [(name, outline)] laid over those cells
    as decks at their heights hs (name -> f(x, y), 해발).  hb: the halls; more: the nodes whose cells may take one cell more; keep: the nodes round
    the cells that stay as they are.
    Returns grade()'s (cells, decks, what was done)"""
    H0 = Hn.copy()
    tl = datum.tilt(X, Y)
    low = np.full(X.shape, np.inf)
    x0, y0, x1, y1 = unary_union([g for g, _ in cuts]).bounds
    sq = lambda j, i: box(-half + i * step, -half + j * step, -half + (i + 1) * step, -half + (j + 1) * step)
    rj = range(int((y0 + half) // step) - 1, int((y1 + half) // step) + 2)
    ri = range(int((x0 + half) // step) - 1, int((x1 + half) // step) + 2)
    for j in rj:
        for i in ri:
            b = sq(j, i)
            for g, z in cuts:
                if b.intersection(g).area > 1e-3:
                    low[j:j + 2, i:i + 2] = np.minimum(low[j:j + 2, i:i + 2], z - CLEAR)
    down = np.isfinite(low)
    jj, ii = np.nonzero(down)
    cells = {(int(j) + a, int(i) + b) for j, i in zip(jj, ii) for a in (-1, 0) for b in (-1, 0)}
    # (one cell more all round: the grid's normals lean at the nodes beside the pulled ones, and the ground between two decks showed darker)
    cells |= {(j, i) for j, i in {(j + a, i + b) for j, i in cells for a in (-1, 0, 1) for b in (-1, 0, 1)} if more[j:j + 2, i:i + 2].all()}
    Hn[down] = np.minimum(low + tl, H0)[down]
    # the nodes round them on the same surfaces as the decks, so that these meet the grid's own ground
    rim = np.zeros(X.shape, bool)
    for j, i in cells:
        rim[j:j + 2, i:i + 2] = True
    rim &= ~down & ~np.asarray(keep) & ~shapely.contains_xy(hb.buffer(1.0), X, Y)
    for n, g in regs:
        m = rim & shapely.contains_xy(g, X, Y)
        if m.any():
            Hn[m] = hs[n](X[m], Y[m]) + tl[m]
    cu = unary_union([sq(j, i) for j, i in cells])
    decks = []
    for n, g in regs:
        p = _keep(cu.intersection(g))
        if not p.is_empty:
            decks.append((n, p, lambda x, y, f=hs[n]: float(f(np.float64(x), np.float64(y))) + float(datum.tilt(x, y))))
    left = cu.difference(hb.buffer(0.05)).difference(unary_union([p for _, p, _ in decks]).buffer(0.01)).area
    d = (Hn - H0)[rim]
    return cells, decks, dict(down=int(down.sum()), cells=len(cells), rim=int((np.abs(d) > 0.02).sum()), rim_most=round(float(np.abs(d).max()), 2),
                              bare=round(left, 3))


# ---------------------------------------------------------------------------------------------------------------------
# the walls: boxes (u0, u1, v0, v1), their tops a height or f(u, v)
def _rects():
    """(재질, u0, u1, v0, v1, 발치, 윗면): 담과 판"""
    W, E, L, C = GARDEN_W - BOT, GARDEN_E - BOT, LAWN_LOW - BOT, COURT - BOT
    ramp_wall = lambda u, v: float(ramp_z(u)) + 1.0
    t = 0.2
    return [
        # 서쪽 정원의 서쪽 · 남쪽 · 동쪽(현관 통로 쪽) 담, 동쪽 정원의 서쪽 · 동쪽 담
        (WHITE, -94.4, -94.0, 13.4, BACK, W, 36.95),
        (WHITE, -135.4 - t, -135.4 + t, 12.75 - t, BACK, W, 36.35), (WHITE, -135.4 + t, -120.0, 12.75 - t, 12.75 + t, W, 36.3),
        (WHITE, -76.6, -76.2, 12.05, BACK, E, 36.95), (WHITE, -56.35, -55.95, 12.15, BACK, E, 36.2),
        # 주차 자리 북쪽 화단의 연석, 오르는 포장의 남쪽 담
        (CAP, -135.4, -120.0, 10.62, 10.78, 34.4, 35.15), (WHITE, -120.0, -106.4, 7.17, 7.53, 34.2, ramp_wall),
        # 잔디 두 칸의 테: 북쪽, 북동쪽 모서리의 꺾임, 서쪽, 가운데
        (CONC, -129.05, -107.45, -7.88, -7.56, L, 35.2), (CONC, -107.75, -107.45, -9.57, -7.88, L, 35.1), (CONC, -107.45, -106.4, -9.57, -9.27, L, 35.1),
        (CONC, -129.05, -128.75, -22.0, -7.88, 32.6, 34.95), (CONC, -125.27, -124.95, -22.0, -7.88, C, 34.7),
        # 타일 마당의 북쪽 · 서쪽 테
        (CONC, -121.48, -89.4, -14.92, -14.6, C, 32.15), (CONC, -121.48, -121.16, -19.1, -14.92, C, 32.15), (CONC, -124.95, -121.16, -19.25, -18.95, C, 32.15),
        # 서쪽 끝의 단과 그 동쪽 계단참
        (CONC, -131.1, -123.1, -24.0, -22.0, C, 35.2), (CONC, -125.02, -123.1, -27.0, -24.0, C, 35.2),
        # 동쪽의 작은 마당: 동쪽 난간벽, 안의 낮은 테
        (WHITE, -68.6, -68.22, -25.0, -13.5, C, 35.5), (CONC, -75.9, -69.45, -14.75, -14.45, C, 31.7), (CONC, -69.75, -69.45, -21.85, -14.75, C, 31.7),
        (CONC, -75.9, -69.45, -22.1, -21.85, C, 31.7)]


def _planters():
    """(재질, u0, u1, v0, v1, 발치, 테의 윗면): 테를 두른 화단"""
    W, E, L, C = GARDEN_W - BOT, GARDEN_E - BOT, LAWN_LOW - BOT, COURT - BOT
    kerb = lambda u, v: 36.3 + (0.08 * (u + 113.0) if v < 12.0 else 0.0)       # (the front rises with the paving, the back level)
    return [
        (WHITE, -120.0, -106.3, 11.0, 13.3, W, kerb), (WHITE, -106.3, -94.65, 12.05, 13.8, W, 36.95),
        (WHITE, -76.2, -68.45, 12.05, 14.1, E, 36.95), (WHITE, -68.45, -56.35, 12.15, 14.1, E, 36.2),
        (WHITE, -106.4, -104.6, -12.0, 7.53, L, 36.75), (WHITE, -106.4, -88.3, -13.9, -12.0, C, 36.95),
        (WHITE, -76.9, -67.9, -13.7, -12.0, C, 36.95),
        (WHITE, -89.5, -88.2, -23.0, -13.9, C, 35.95), (WHITE, -77.4, -76.15, -23.0, -13.7, C, 36.05),
        (WHITE, -63.0, -58.5, -15.0, -12.0, 34.0, 35.3)]


DISCS = [(-108.6, 19.2), (-107.25, 18.75)]         # 정원 바닥의 둥근 흰 것 둘 (쓰임은 모름): 반지름, 높이
DISC_R, DISC_H = 0.65, 0.15
# 계단: 단에서 북쪽으로 다섯 단, 계단참, 동쪽으로 마당까지. 단 수와 디딤판은 어림
FLIGHT_N = dict(u=(-124.95, -123.1), v=(-22.0, -20.9), z=(35.2, 34.2), n=5)
LANDING = (-124.95, -123.9, -20.9, -19.25)
FLIGHT_E = dict(u=(-123.9, -119.7), v=(-20.9, -19.25), z=(34.2, COURT), n=16)


def kit():
    """what the walls are put together with: the lists they go to, and P · side · flat · ring (u, v, 해발)"""
    quads, walk = [], []
    f = lambda z: z if callable(z) else (lambda u, v: z)

    def P(u, v, z):
        x, y = eng97.xy(u, v)
        return [round(float(x), 3), round(float(y), 3), round(float(datum.up(x, y, z, None)), 3)]

    def side(mat, a, b, z0, z1):
        """a wall's face from a to b (u, v), seen from its right hand; cut every 5 m (each corner goes down by the tilt at its own place)"""
        n = max(1, int(math.ceil(math.hypot(b[0] - a[0], b[1] - a[1]) / 5.0)))
        p = [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(n + 1)]
        for q, r in zip(p, p[1:]):
            quads.append([mat, [P(*q, z0(*q)), P(*r, z0(*r)), P(*r, z1(*r)), P(*q, z1(*q))]])

    def flat(mat, u0, u1, v0, v1, z, to=quads):
        n = max(1, int(math.ceil(max(u1 - u0, v1 - v0) / 5.0)))
        for k in range(n):
            a, b, c, d = (u0 + (u1 - u0) * k / n, u0 + (u1 - u0) * (k + 1) / n, v0, v1) if u1 - u0 >= v1 - v0 else \
                (u0, u1, v0 + (v1 - v0) * k / n, v0 + (v1 - v0) * (k + 1) / n)
            q = [P(a, c, z(a, c)), P(b, c, z(b, c)), P(b, d, z(b, d)), P(a, d, z(a, d))]
            to.append([mat, q] if mat else q)

    def ring(mat, u0, u1, v0, v1, z0, z1, inward=False):
        c = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
        for a, b in zip(c, c[1:] + c[:1]):
            side(mat, *((b, a) if inward else (a, b)), z0, z1)
    return quads, walk, f, P, side, flat, ring


def porch(p, quads, f, P, side, ring):
    """a flat-roofed porch (PORCHES): the white band round its roof, the roof a step down inside it, the soffit, the square columns"""
    a, b = p['front'][0], p['front'][-1]
    sg = 1 if b[0] > a[0] else -1               # (+1: the porch runs north to the hall, -1: south)
    out = p['front'] + [(b[0], p['back']), (a[0], p['back'])]
    t = 0.3
    inn = [(u + sg * (t if k == 0 else -t if k == len(p['front']) - 1 else 0.0), v + sg * t) for k, (u, v) in enumerate(p['front'])] + \
        [(b[0] - sg * t, p['back']), (a[0] + sg * t, p['back'])]
    n = len(out)
    for k in range(n):
        j = (k + 1) % n
        if k != n - 2:                          # (the side against the hall left open)
            side(WHITE, out[k], out[j], f(PORCH_SOFFIT), f(PORCH_RIM))
            side(WHITE, inn[j], inn[k], f(PORCH_DECK), f(PORCH_RIM))
            quads.append([CAP, [P(*q, PORCH_RIM) for q in (out[k], out[j], inn[j], inn[k])]])
    quads.append(['roof_flat', [P(*q, PORCH_DECK) for q in inn]])
    quads.append(['plaster_white', [P(*q, PORCH_SOFFIT) for q in out[::-1]]])
    for u, v in p['cols']:
        ring(WHITE, u - PORCH_COL, u + PORCH_COL, v - PORCH_COL, v + PORCH_COL, f(TOP - 0.3), f(PORCH_SOFFIT))


def walls():
    """[재질, 네 점], 걷는 면(화단의 흙: 관목이 그 위에 섬), 막을 곳"""
    quads, walk, f, P, side, flat, ring = kit()
    for mat, u0, u1, v0, v1, zb, zt in _rects():
        ring(mat, u0, u1, v0, v1, f(zb), f(zt))
        flat(mat if mat == CONC else CAP, u0, u1, v0, v1, f(zt))
    r = 0.22
    for mat, u0, u1, v0, v1, zb, zt in _planters():
        zt = f(zt)
        soil = lambda u, v, zt=zt: zt(u, v) - 0.12
        ring(mat, u0, u1, v0, v1, f(zb), zt)
        for a in ((u0, u1, v0, v0 + r), (u0, u1, v1 - r, v1), (u0, u0 + r, v0 + r, v1 - r), (u1 - r, u1, v0 + r, v1 - r)):
            flat(CAP, *a, zt)
        ring(mat, u0 + r, u1 - r, v0 + r, v1 - r, soil, zt, inward=True)
        flat('grass', u0 + r, u1 - r, v0 + r, v1 - r, soil)
        flat(None, u0 + r, u1 - r, v0 + r, v1 - r, soil, walk)
    for u, v in DISCS:
        c = [(u + DISC_R * math.cos(math.pi * k / 8), v + DISC_R * math.sin(math.pi * k / 8)) for k in range(16)]
        for a, b in zip(c, c[1:] + c[:1]):
            side('stone_white', a, b, f(GARDEN_W - 0.1), f(GARDEN_W + DISC_H))
        quads.append(['stone_white', [P(*q, GARDEN_W + DISC_H) for q in c]])
    for u0, u1, v0, v1 in WELLS:                    # (too narrow for the pits' decks: a dark grating in a low kerb on the court)
        flat('metal_dark', u0, u1, v0, v1, f(COURT + 0.04))
        flat(CONC, u0, u1, v1, v1 + 0.15, f(COURT + 0.1))
        side(CONC, (u1, v1 + 0.15), (u0, v1 + 0.15), f(COURT - 0.1), f(COURT + 0.1))
        side(CONC, (u0, v1), (u1, v1), f(COURT), f(COURT + 0.1))
    for p in PORCHES:
        porch(p, quads, f, P, side, ring)
    # the north door of 제3공학관: four leaves of glass in a dark frame on the bow's middle (seen from the north)
    (u0, u1), v, (z0, z1) = PORCH_DOOR['u'], PORCH_DOOR['v'], PORCH_DOOR['z']
    side('frame_dark', (u1 + 0.1, v), (u0 - 0.1, v), f(z0), f(z1 + 0.1))
    w = (u1 - u0) / 4
    for k in range(4):
        side('glass_door', (u1 - k * w - 0.04, v + 0.03), (u1 - (k + 1) * w + 0.04, v + 0.03), f(z0 + 0.08), f(z1))
    flat('stone_granite', *LANDING, f(FLIGHT_E['z'][0]))
    for F, e in ((FLIGHT_N, 1), (FLIGHT_E, 0)):
        (a0, a1), (b0, b1) = (F['v'], F['u']) if e else (F['u'], F['v'])
        n, (za, zb) = F['n'], F['z']
        for k in range(n):                          # (k: the tread under the k-th riser from the head)
            s0, s1 = a0 + (a1 - a0) * k / n, a0 + (a1 - a0) * (k + 1) / n
            z, zh = za - (za - zb) * (k + 1) / n, za - (za - zb) * k / n
            if e:
                flat('stone_granite', b0, b1, s0, s1, f(z))
                side('stone_granite', (b1, s0), (b0, s0), f(z), f(zh))
            else:
                flat('stone_granite', s0, s1, b0, b1, f(z))
                side('stone_granite', (s0, b0), (s0, b1), f(z), f(zh))
    # (the landing's and the flights' sides down to the court)
    low = f(COURT - 0.1)
    top = lambda u, v: float(np.interp(u, FLIGHT_E['u'], FLIGHT_E['z']))
    nz = lambda u, v: float(np.interp(v, FLIGHT_N['v'], FLIGHT_N['z']))
    side(CONC, (FLIGHT_E['u'][0], -20.9), (FLIGHT_E['u'][1], -20.9), low, top)
    side(CONC, (FLIGHT_E['u'][1], -19.25), (FLIGHT_E['u'][0], -19.25), low, top)
    side(CONC, (LANDING[1], -19.25), (LANDING[0], -19.25), low, f(FLIGHT_E['z'][0]))
    side(CONC, (-123.1, -22.0), (-123.1, -20.9), low, nz)
    side(CONC, (-123.1, -20.9), (LANDING[1], -20.9), top, f(FLIGHT_E['z'][0]))
    side(CONC, (LANDING[0], -20.9), (LANDING[0], -22.0), low, nz)
    return quads, walk, guards() + column_guards()


def column_guards():
    """현관의 기둥"""
    r = PORCH_COL
    return [eng97.outline([(u - r, v - r), (u + r, v - r), (u + r, v + r), (u - r, v + r)]) for p in PORCHES for u, v in p['cols']]


def guards():
    """들어가지 못하게 막는 곳(보이지 않음): 정원 · 낮은 마당과 그 담 · 화단. 모두 사람이 뛰어넘어 들어갈 데가 아니고, 바닥이 2 ~ 5 m 밑임"""
    bx = [(-135.6, -94.0, 12.75, BACK), (-120.0, -106.3, 11.0, 12.75), (-106.3, -94.6, 12.05, 12.75), (-76.6, -55.95, 12.05, BACK), (-120.0, -106.4, 7.17, 7.53),
          (-106.4, -104.6, -13.9, 7.53), (-125.27, -106.4, -14.92, -7.56), (-125.27, -106.4, -27.0, -14.92), (-106.4, -88.2, -27.0, -12.0),
          (-131.1, -125.27, -24.0, -22.0), (-77.4, -68.22, -25.0, -13.7), (-76.9, -67.9, -13.7, -12.0), (-63.0, -58.5, -15.0, -12.0)]
    return [eng97.outline([(a, c), (b, c), (b, d), (a, d)]) for a, b, c, d in bx]


def blocked():
    return unary_union([Polygon(g) for g in guards()])


# 현관의 차양: 두 건물 앞 마당 쪽(고증 3.8.2 「현관」). 평지붕이 흰 띠를 두르고 네모 기둥에 얹혀 밑이 트여 있음(학교 사진 eng2.jpg, 제3공학관은
# 같은 크기 · 높이라 같은 꼴로 봄). front: 앞 테 (u, v), 건물 쪽 끝 v, 기둥의 가운데
PORCHES = [dict(front=[(-90.9, 13.1), (-88.1, 12.75), (-85.3, 12.6), (-82.5, 12.75), (-79.7, 13.1)], back=22.3, cols=[(-90.2, 14.0), (-80.4, 14.0), (-90.2, 20.6), (-80.4, 20.6)]),
           dict(front=[(-77.7, -15.6), (-87.4, -15.6)], back=-22.3, cols=[(-86.7, -16.4), (-78.4, -16.4), (-86.7, -20.6), (-78.4, -20.6)]),
           # (제3공학관의 남쪽 문 앞: 고증 3.8.4. 앞 테가 곧음)
           dict(front=[(-89.1, -49.05), (-79.5, -49.05)], back=-41.2, cols=[(-88.4, -47.1), (-80.2, -47.1), (-88.4, -43.2), (-80.2, -43.2)])]
PORCH_RIM, PORCH_DECK, PORCH_SOFFIT, PORCH_COL = 40.3, 39.85, 39.1, 0.35     # 테의 윗면 · 지붕면 · 밑면(해발), 기둥의 반 폭(어림)
PORCH_DOOR = dict(u=(-83.95, -81.05), v=-21.55, z=(TOP, 38.7))               # 제3공학관 북쪽 문의 유리(어림). 제2공학관의 문은 일반 건물의 것(eng97.late_halls)
# 제3공학관 발치의 채광정 (u0, u1, v0, v1): 1997년 7월 두 장과 1999년 5월(마당 전체가 그늘)에 같은 자리의 짙은 띠. 깊이는 모름
WELLS = [(-122.3, -109.8, -23.4, -22.45), (-93.0, -90.1, -23.2, -22.45)]


def paint():
    """the ground map: the lawns, the paving (campus metres)"""
    lawn = [PIT_W, box(-76.4, 13.95, -56.15, TERRACE_V), PIT_LAWN, STRIP, BED97, WEST97]
    paved = [box(-76.4, TERRACE_V, -56.15, BACK), PIT_COURT, PIT_E2, box(-94.2, 11.4, -76.4, BACK), box(-88.85, -23.0, -76.8, -12.9),
             box(-119.8, 7.5, -94.6, 13.2), box(-76.6, 11.4, -53.5, 14.0), box(-56.2, 11.4, -53.5, BACK)]     # (up to the planters' feet)
    return dict(lawn=[_xy(g) for g in lawn], paved=[_xy(g) for g in paved])


def edges():
    """no kerb along these: the walls are the edge"""
    return unary_union([_xy(g).buffer(0.6) for g in (PIT_W, PIT_E, PIT_LAWN, PIT_COURT, PIT_E2, STRIP, BED97)] + [blocked().buffer(0.3)])


# 나무: 1996년 12월(잎 없음) · 1998년 10월 · 1999년 5월 조각의 수관 자리. 종류는 어림(늘푸른 것 하나만 1996년에도 짙음)
TREES_MOVE = [('cherry', -98.1, -15.4, (-126.0, 17.5), 0.58), ('zelkova', -70.5, -15.0, (-113.2, 17.8), 0.40), ('zelkova', -74.3, -15.0, (-67.6, 17.6), 0.40)]
TREES_NEW = [('cherry', -101.0, 17.8, 0.55), ('cherry', -97.3, 17.0, 0.5), ('zelkova', -74.0, 17.6, 0.38), ('cherry', -64.6, 17.7, 0.5), ('pine', -60.3, 17.5, 0.42)]
# 화단의 둥근 관목 [u, v]: 정원 남쪽 화단 넷은 조각마다의 둥근 덩이, 나머지는 같은 간격으로
ROUNDS = [(u, 12.05, 0.72) for u in (-118.5, -116.2, -113.9, -111.6, -109.3, -107.5)] + [(u, 12.9, 0.72) for u in (-104.3, -99.8, -95.7)] + \
    [(u, 13.05, 0.72) for u in (-75.2, -72.0, -69.6)] + [(u, 13.1, 0.72) for u in (-67.1, -62.7, -58.0)] + \
    [(-105.5, v, 0.66) for v in (5.6, 3.0, 0.4, -2.2, -4.8, -7.4, -10.0)] + [(u, -12.95, 0.68) for u in (-103.5, -101.0, -98.5, -95.8, -93.2, -90.4)] + \
    [(u, -12.85, 0.66) for u in (-75.2, -73.2, -71.2, -69.2)] + [(-88.85, v, 0.55) for v in (-15.2, -17.2, -19.2, -21.2)] + \
    [(-76.8, v, 0.55) for v in (-15.2, -17.2, -19.2, -21.2)] + [(u, -12.8, 0.6) for u in (-62.0, -60.75, -59.5)] + \
    [(u, 11.75, 0.8) for u in (-132.5, -128.2, -123.8, -121.4)]
BUSHES = [(-133.2, 18.8, 0.9), (-132.8, 16.0, 0.85), (-120.5, 18.2, 1.0)]       # (정원 바닥의 낮은 덤불: 수관이 바닥에서 1 m 안)


def plant(trees, shrubs, decals):
    """나무 셋은 낮은 마당 자리에서 정원으로(목록 제자리), 나머지는 목록 끝에. 낮은 마당 자리의 관목은 화단으로. 뽑기 없음"""
    for kind, u, v, to, sc in TREES_MOVE:
        x, y = eng97.xy(u, v)
        t = min((t for t in trees if t[0] == kind), key=lambda t: math.hypot(t[1] - x, t[2] - y))
        assert math.hypot(t[1] - x, t[2] - y) < 0.5, (kind, u, v, t)
        q = eng97.xy(*to)
        t[1], t[2], t[3] = round(float(q[0]), 2), round(float(q[1]), 2), sc
    for k, (kind, u, v, sc) in enumerate(TREES_NEW):
        q = eng97.xy(u, v)
        trees.append([kind, round(float(q[0]), 2), round(float(q[1]), 2), sc, round(1.1 + 1.7 * k, 2)])
    zone = blocked()
    off_ = zone.union(_xy(box(-88.3, -23.0, -77.3, -12.0)))             # (and the way between the two courts)
    off = [s for s in shrubs if off_.contains(Point(s[1], s[2]))]
    rounds = list(ROUNDS)
    for s in off:                                   # (each in its place in the list)
        u, v, sc = rounds.pop(0)
        q = eng97.xy(u, v)
        s[:] = ['topiary_round', round(float(q[0]), 2), round(float(q[1]), 2), sc, s[4]]
    for k, (kind, u, v, sc) in enumerate([('topiary_round', *r) for r in rounds] + [('bush', *b) for b in BUSHES]):
        q = eng97.xy(u, v)
        shrubs.append([kind, round(float(q[0]), 2), round(float(q[1]), 2), sc, round((2.4 * k) % 6.283, 3)])
    n = len(decals)
    decals[:] = [d for d in decals if not zone.contains(Point(d[1], d[2]))]
    return len(TREES_MOVE), len(TREES_NEW), len(off), len(rounds) + len(BUSHES), n - len(decals)
