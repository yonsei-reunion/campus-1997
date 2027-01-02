"""서문에서 오늘의 책까지: 성산로 남쪽에서 경의선 철둑 밑 터널을 지나 연세로13길로 드는 길(지금의 성산로22길)과 그 둘레의 집
(reference/고증/3.22.2_굴다리_터널과_하숙집_골목.md).  build_campus.py · sinchon_rotary.py 가 부른다.

    gulda97.grade(Hn, X, Y, keep)            # 땅: 축대 아래 길 · 터널 · 남쪽 길, 철둑 남쪽의 높은 빈터 (다른 땅 고치기 뒤)
    gulda97.resection(secs, rail, sample)    # 철둑 비탈의 발치를 새 땅에 다시 맞춤
    sites, d = gulda97.place(blocks, ground) # 집(표 gulda97_houses.json), 전봇대, 터널 · 축대 · 계단 · 둑의 면
    gulda97.OPEN                             # 걷는 곳
    gulda97.deck(...)                        # 축대 위 성산로 보도 쪽의 덱
    gulda97.walls(ground, houses) · cars() · paint()

Frame: campus metres, x east, y north; heights in this file's tables 해발 (datum.up where read).  No draws from any stream
but its own.

- Plan: orthos of 1997-07-28 26/16 and 1996-12-23 26/16 · 26/17, the houses' roofs on true orthos (every pixel at its own
  height, from the pairs of 1996 · 1998 · 1999); the stair beside the tunnel from 1999-05-31 26/17.
- Looks (the tunnel's section, the stone wall's make, brick, gates): Kakao roadview of 2009-05-19 (4259579 - 4259641) and
  2010-10-22 (1016149822 - 1016149832), seen for their kind.  Their boards (하숙 ...) are of 2009 · 2010 and not hung.
"""
import json
import math
import os
import random

import numpy as np
import shapely
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

from campuskit import smoothstep
import datum

HOUSES = [(n, r, z, [tuple(p) for p in g]) for n, r, z, g in
          json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gulda97_houses.json')))]
# ----------------------------------------------------------------------------- lines (x, y, 해발)
# 성산로22길 under 성산로's retaining wall, down to the tunnel's north mouth
LANE_N = [(-409.0, -377.0, 29.0), (-408.2, -387.5, 28.9), (-397.8, -398.3, 28.3), (-387.6, -408.0, 27.6), (-375.3, -420.4, 26.7), (-363.5, -431.2, 26.0),
          (-350.5, -443.0, 25.4), (-342.0, -451.5, 24.9), (-333.5, -460.0, 24.6), (-329.8, -466.0, 24.5), (-329.0, -470.7, 24.45)]
CN, CS = (-329.0, -470.7), (-322.4, -498.9)         # the tunnel's two mouths, their middles
TUNNEL = [(CN[0], CN[1], 24.45), (CS[0], CS[1], 23.6)]
LANE_S = [(CS[0], CS[1], 23.6), (-320.6, -505.5, 23.2), (-319.3, -513.0, 22.9), (-316.5, -523.0, 22.6), (-313.2, -533.5, 22.3), (-310.5, -540.0, 22.3),
          (-308.0, -546.0, 22.4)]
LANE_13 = [(-310.5, -539.5, 22.3), (-304.0, -538.6, 22.5), (-290.0, -538.5, 22.6), (-283.0, -537.5, 22.6), (-270.0, -536.5, 22.6), (-262.0, -534.8, 22.6),
           (-250.0, -533.0, 22.6), (-238.0, -531.7, 22.5), (-225.0, -530.0, 22.4), (-213.0, -528.8, 22.3), (-199.0, -526.9, 22.2)]
LANE_BANK = [(-341.0, -462.2, 24.9), (-349.0, -461.3, 25.3), (-356.0, -459.8, 25.6), (-365.0, -456.9, 25.8), (-375.0, -454.6, 26.0), (-395.0, -450.3, 26.3),
             (-410.0, -446.6, 26.5), (-425.0, -442.8, 27.1), (-440.0, -438.9, 27.4), (-455.0, -432.8, 27.7)]
LANE_E = [(-455.0, -343.5, 30.2), (-457.5, -356.0, 29.5), (-458.0, -372.0, 29.5), (-457.0, -384.0, 29.5), (-451.7, -393.0, 29.5), (-449.3, -400.5, 29.3)]
LANE_9 = [(-316.5, -523.0, 22.7), (-326.0, -529.3, 24.8), (-338.0, -533.8, 26.0), (-352.0, -540.0, 26.9), (-366.0, -549.0, 27.2)]
LANES = dict(n=LANE_N, t=TUNNEL, s=LANE_S, l13=LANE_13, bank=LANE_BANK, e=LANE_E, l9=LANE_9)
HALF = dict(n=3.0, t=3.1, s=3.3, l13=1.75, bank=1.3, e=1.5, l9=2.3)
# the top of 성산로's retaining wall (1996 · 1997 · 1999, each carried to 29 m: within 0.5 m), west -> east to its prow
# by the stair; its face leans out 0.13 m a metre
WALL = [(-406.0, -384.5), (-395.5, -395.4), (-385.0, -405.1), (-373.0, -416.3), (-361.0, -427.5), (-350.0, -437.9), (-340.0, -448.0), (-326.2, -461.2)]
WALL_TOP = 29.25
STAIR = ((-326.0, -462.3), (-319.0, -460.7), 2.2)   # foot, head (middles), width: 1999-05-31, thirty-odd lines on 7 m
STAIR_Z = (24.75, 29.0)
YARD_W = [(-318.7, -461.9), (-323.0, -466.8), (-323.2, -472.6)]       # the upper yard's edge east of the mouth
# other points the ground is held to (the same pairs, windows of 1.5 - 2 m)
SPOTS = [(-430.0, -392.0, 28.4), (-433.0, -380.0, 27.8), (-426.0, -405.0, 27.8), (-470.0, -424.0, 28.1), (-466.0, -389.0, 30.2), (-345.0, -510.0, 24.9),
         (-365.0, -504.0, 25.7), (-350.0, -503.0, 26.0), (-335.0, -506.0, 24.4)]
REG_N = Polygon([(-479, -350), (-462, -349), (-455, -343), (-447, -350), (-431, -366), (-414, -379), *WALL, (-323, -463), (-323, -474), (-333, -471), (-335, -465.5), (-345, -463.8),
                 (-360, -460.6), (-377, -456.6), (-393, -453.1), (-410, -449.3), (-430, -444.8), (-455, -436.5), (-479, -426)]).buffer(0)
REG_S = Polygon([(-327, -498), (-345, -503), (-372, -501), (-374, -552), (-352, -563), (-310, -551), (-303, -541), (-312, -534), (-317.5, -500)]).buffer(0)
# the made ground south of the rails (1997: bare, white on the scans, cars and sheds on it), 6 - 9 m over 13길
PLATEAU = Polygon([(-304, -500.5), (-212, -503), (-213, -509.5), (-240, -513.5), (-270, -518.5), (-303, -526.5)])
plateau_z = lambda x: float(np.interp(x, [-304, -280, -240, -220], [29.3, 29.7, 31.0, 31.6]))
# the bank between the lanes and it: rows (foot on the lane's wall, top at the plateau), with their heights
EAST = [((-318.4, -499.6, 29.7), (-303.5, -501.0, 29.6)), ((-316.3, -506.6, 25.0), (-302.5, -507.0, 29.3)), ((-315.2, -514.0, 24.8), (-302.5, -514.0, 29.3)),
        ((-312.7, -526.0, 24.3), (-302.5, -522.0, 29.3)), ((-309.6, -536.4, 23.9), (-302.0, -526.7, 29.2)), ((-300.0, -536.9, 24.0), (-297.0, -525.5, 29.3)),
        ((-288.0, -535.0, 24.0), (-286.0, -522.6, 29.5)), ((-280.6, -534.4, 24.0), (-279.0, -521.0, 29.7))]
SWEST = [((-326.3, -498.4, 29.7), (-340.0, -495.5, 30.2)), ((-327.5, -504.0, 24.2), (-340.0, -503.0, 25.6))]
LOWWALL = [(-334.9, -464.9), (-345.0, -463.1), (-360.0, -459.9), (-377.0, -455.9), (-393.0, -452.4), (-410.0, -448.6), (-430.0, -444.1), (-450.0, -437.3)]


def _ls(k):
    return LineString([p[:2] for p in LANES[k]])


def _lane_z(k, pts):
    L, V = _ls(k), np.array(LANES[k])
    cum = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(V[:, :2], axis=0).T))])
    return shapely.distance(L, pts), np.interp(shapely.line_locate_point(L, pts), cum, V[:, 2])


def lane_level(x, y):
    """(how far the nearest lane's middle is, its level there, 해발)"""
    pts = shapely.points(np.stack([np.ravel(x), np.ravel(y)], 1).astype(float))
    R = [_lane_z(k, pts) for k in LANES]
    D, Z = np.array([r[0] - HALF[k] for r, k in zip(R, LANES)]), np.array([r[1] for r in R])
    i = D.argmin(0)
    n = np.arange(D.shape[1])
    return np.maximum(D[i, n], 0).reshape(np.shape(x)), Z[i, n].reshape(np.shape(x))


def stair_poly(pad=0.0):
    (a, b), w = STAIR[:2], STAIR[2]
    return LineString([a, b]).buffer(w / 2 + pad, cap_style='flat')


def upper():
    """the ground over the retaining wall: 성산로's sidewalk side, and the yard east of the tunnel's mouth"""
    off = LineString(WALL).parallel_offset(16.0, 'left')
    far = list(off.coords)
    far = far if Point(far[0]).distance(Point(WALL[0])) < Point(far[-1]).distance(Point(WALL[0])) else far[::-1]
    return Polygon(WALL + YARD_W + [(-318.0, -475.0), (-303.0, -476.0), (-303.0, -455.0)] + far[::-1]).buffer(0).difference(stair_poly(0.02))


def low_area():
    """what lies at the lane's level below it"""
    return unary_union([Polygon([p for p in WALL] + [(-323.2, -466.8), (-323.4, -472.4), (-333.0, -470.5)] + [p[:2] for p in LANE_N[9::-1]]).buffer(0),
                        _ls('n').buffer(HALF['n']), stair_poly()]).difference(upper())


G = {}


def grade(Hn, X, Y, keep):
    """keep: nodes not to move.  Returns a summary"""
    H0 = G['H0'] = Hn.copy()
    m = (X > -500) & (X < -195) & (Y > -575) & (Y < -335)
    x, y, T = X[m], Y[m], datum.tilt(X[m], Y[m])
    P = shapely.points(np.stack([x, y], 1))
    h = Hn[m].copy()
    d, zl = lane_level(x, y)
    # between the lanes: weighted by nearness to the lanes' points and SPOTS
    ctl = np.array([q for k in ('n', 's', 'bank', 'e', 'l9') for q in LANES[k]] + SPOTS)
    d2 = (x[:, None] - ctl[:, 0]) ** 2 + (y[:, None] - ctl[:, 1]) ** 2
    w = 1.0 / (d2 + 6.0) ** 1.5
    zi = (w * ctl[:, 2]).sum(1) / w.sum(1)
    near = 1.0 - smoothstep((d - 3.5) / 7.0)
    zi = zi * (1 - near) + zl * near
    for R, ease in ((REG_N, 7.0), (REG_S, 9.0)):
        f = 1.0 - smoothstep((shapely.distance(R, P) - 0.5) / ease)
        f = np.where(keep[m], 0.0, f)
        if R is REG_N:                                   # (not up 성산로's side of the wall: the deck's, below)
            f = np.where(shapely.contains_xy(upper().buffer(0.3), x, y) | (shapely.distance(LineString(WALL), P) < 0.2), 0.0, f)
        h = h * (1 - f) + (zi + T) * f
    # 13길's bed and the plateau over it
    d13, z13 = _lane_z('l13', P)
    f = (1.0 - smoothstep((d13 - 5.5) / 5.0)) * (x < -203)
    f = np.where(y > np.interp(x, [-310, -200], [-522, -515]), 0.0, f)
    h = h * (1 - f) + (z13 + T) * f
    pz = np.array([plateau_z(v) for v in x])
    h = np.where(shapely.contains_xy(PLATEAU, x, y), pz + T, h)
    # under the two banks drawn as meshes (EAST, SWEST): well below them
    E = unary_union([Polygon([a[:2] for a, _ in R] + [b[:2] for _, b in R[::-1]]).buffer(0) for R in (EAST, SWEST)])
    G['banks'] = E
    inb = shapely.contains_xy(E.buffer(0.6), x, y)
    h = np.where(inb, np.where(d < 9.0, zl, np.minimum(h - T, zl + 3.0)) + T, h)
    # the lanes' own beds level, a cell's diagonal out, the tunnel's under the bank too
    dt, zt = _lane_z('t', P)
    h = np.where(dt < HALF['t'] + 7.1, zt + T, h)
    for k in ('n', 's'):
        dk, zk = _lane_z(k, P)
        h = np.where((dk < HALF[k] + 3.0) & ~shapely.contains_xy(upper(), x, y), zk + T, h)
    st = shapely.line_locate_point(_ls('t'), P)
    h = np.where((dt < HALF['t'] + 7.1) & (st > 0.0) & (st < _ls('t').length), zt + T, h)
    # the nodes over the wall within a cell's diagonal of the low ground: down with it (the deck carries the walk)
    low = low_area()
    pull = shapely.contains_xy(upper(), x, y) & (shapely.distance(low, P) < 7.1)
    h = np.where(pull, zl + T - 0.15, h)
    jj, ii = np.nonzero(m)
    G['nodes'] = [(int(j), int(i)) for j, i, p in zip(jj, ii, pull) if p]
    Hn[m] = h
    dd = Hn - H0
    return dict(nodes=int((np.abs(dd) > 0.05).sum()), low=round(float(dd.min()), 2), high=round(float(dd.max()), 2), pulled=len(G['nodes']))


def deck(gx, step, half, sample):
    """(cells, outline, height) of the sidewalk's side over the wall, for build_campus dwb_deck: the ground as it was"""
    cells = {(j + a, i + b) for j, i in G['nodes'] for a in (-1, 0) for b in (-1, 0)}
    poly = unary_union([box(gx[i], gx[j], gx[i] + step, gx[j] + step) for j, i in cells]).intersection(upper())
    H0 = G['H0']
    wl = LineString(WALL + YARD_W)

    def h(x, y):
        z = float(sample(H0, half, step, x, y))
        d = wl.distance(Point(x, y))
        zw = min(z, 29.1 + float(datum.tilt(x, y)))           # (at the wall the scans' 29 m, back into the ground as it was)
        return zw + (z - zw) * float(smoothstep((d - 2.5) / 6.0))
    return cells, poly, h


# ----------------------------------------------------------------------------- the rails' bank
def resection(secs, pl, gate_town, ssr97, sample):
    """the banks' sections x -480 .. -205 (gate_town.bank_fix's rows) with their feet on the ground as it now is"""
    n = 0
    for r in secs:
        if not -478 < r[0] < -205:
            continue
        p, nn, hw, top = np.array(r[:2]), np.array(r[2:4]), r[4], r[11]
        for side, i0, dmax in ((1, 5, 20.0), (-1, 8, 14.0)):
            e = p + nn * side * hw
            dd, zz = 0.0, top
            if sample(*e) < top - 0.05:
                for dd in np.arange(0.5, dmax + 0.01, 0.5):
                    zz = top - dd / gate_town.SLOPE
                    if zz <= sample(*(e + nn * side * dd)) + 0.02:
                        break
            r[i0], r[i0 + 1], r[i0 + 2] = round(float(dd), 2), round(float(zz), 2), None
        n += 1
    ssr97.bank_1997(secs, sample)
    return n


# ----------------------------------------------------------------------------- what is built: faces as [material, points]
AX = np.array([CS[0] - CN[0], CS[1] - CN[1]])
RT = np.array([0.988, -0.152])                       # along the rails, east
ARCH_A, ARCH_H = 3.15, 4.2                           # the mouth: half width along the rails, height (2009: 6.6 x 4.5 by the camera's height; the road 5.3 m between kerbs in 1999)
HEAD_N, HEAD_S = 30.8, 29.8                          # the headwalls' tops


def _arch(c, z, k=18):
    return [(c[0] + RT[0] * ARCH_A * math.cos(t), c[1] + RT[1] * ARCH_A * math.cos(t), z + ARCH_H * math.sin(t))
            for t in np.linspace(math.pi, 0.0, k + 1)]


def faces(secs, ground):
    """(baked faces, walked faces, the span of sections whose slopes these replace)"""
    U = lambda p: [round(float(p[0]), 3), round(float(p[1]), 3), round(float(p[2]) + float(datum.tilt(p[0], p[1])), 3)]
    Q, B = [], []
    q = lambda m, *p: Q.append([m, [U(v) for v in p]])
    b = lambda m, *p: B.append([m, [U(v) for v in p]])
    sea = lambda x, y: float(ground(x, y)) - float(datum.tilt(x, y))

    def skirt(m, pts, foot, lean=0.0, cap=None, t=0.35):
        """a wall seen from the right of pts: its top along them, down to foot(x, y); lean: out at the foot, m a metre"""
        for (x0, y0, z0), (x1, y1, z1) in zip(pts, pts[1:]):
            L = math.hypot(x1 - x0, y1 - y0)
            nx, ny = (y1 - y0) / L, -(x1 - x0) / L
            f0, f1 = foot(x0 + nx, y0 + ny) - 0.4, foot(x1 + nx, y1 + ny) - 0.4
            a, c = (x0 + nx * lean * (z0 - f0), y0 + ny * lean * (z0 - f0), f0), (x1 + nx * lean * (z1 - f1), y1 + ny * lean * (z1 - f1), f1)
            q(m, a, c, (x1, y1, z1), (x0, y0, z0))
            if cap:
                o = 0.06
                i0, i1 = (x0 - nx * t, y0 - ny * t), (x1 - nx * t, y1 - ny * t)
                o0, o1 = (x0 + nx * o, y0 + ny * o), (x1 + nx * o, y1 + ny * o)
                h = 0.14
                q(cap, (*o0, z0 + h), (*o1, z1 + h), (*i1, z1 + h), (*i0, z0 + h))
                q(cap, (*o0, z0 - 0.06), (*o1, z1 - 0.06), (*o1, z1 + h), (*o0, z0 + h))
                q(cap, (*i1, z1 - 0.3), (*i0, z0 - 0.3), (*i0, z0 + h), (*i1, z1 + h))
    # ---- the tunnel: a horseshoe of concrete, its two headwalls, a strip of asphalt, two lamps
    ring = [(np.array(CN) + AX * f, 24.45 + (23.6 - 24.45) * f) for f in np.linspace(0, 1, 11)]
    arcs = [_arch(c, z) for c, z in ring]
    for A, C in zip(arcs, arcs[1:]):
        for k in range(len(A) - 1):
            q('concrete~', A[k], A[k + 1], C[k + 1], C[k])                    # (~: its corners shared, shaded round)
        q('asphalt', (*A[0][:2], A[0][2] + 0.04), (*C[0][:2], C[0][2] + 0.04), (*C[-1][:2], C[-1][2] + 0.04), (*A[-1][:2], A[-1][2] + 0.04))
    for A, sg in [(arcs[i], 1) for i in range(1, 10)]:              # (the joints of its rings)
        for k in range(len(A) - 1):
            p0, p1 = np.array(A[k]), np.array(A[k + 1])
            c = np.array([*(np.mean([A[0][:2], A[-1][:2]], 0)), A[0][2]])
            i0, i1 = p0 + (c - p0) * 0.006, p1 + (c - p1) * 0.006
            e = np.array([*(AX / np.linalg.norm(AX)) * 0.05, 0.0])
            q('concrete_dark', i0 - e, i1 - e, i1 + e, i0 + e)
    for f in (0.3, 0.7):
        c, z = np.array(CN) + AX * f, 24.45 - 0.85 * f + ARCH_H - 0.12
        for s in (-1, 1):
            q('light_amber', (c[0] - 0.25, c[1] - 0.12 * s, z), (c[0] - 0.25, c[1] + 0.12 * s, z), (c[0] + 0.25, c[1] + 0.12 * s, z), (c[0] + 0.25, c[1] - 0.12 * s, z))

    def head(A, top, s0, s1, north):
        """the wall round the arch A from s0 to s1 along the rails (0 its middle), up to top"""
        c = np.mean([A[0][:2], A[-1][:2]], 0)
        P = lambda s, z: (c[0] + RT[0] * s, c[1] + RT[1] * s, z)
        zb = A[0][2] - 0.5
        S = [-ARCH_A * math.cos(t) for t in np.linspace(0, math.pi, len(A))]
        F = [(P(s0, zb), P(S[0], zb), P(S[0], top), P(s0, top)), (P(S[-1], zb), P(s1, zb), P(s1, top), P(S[-1], top))]
        F += [(P(S[k], A[k][2]), P(S[k + 1], A[k + 1][2]), P(S[k + 1], top), P(S[k], top)) for k in range(len(A) - 1)]
        for f in F:
            q('concrete', *(f[::-1] if north else f))
        n = np.array([0.152, 0.988]) * (1 if north else -1)
        D = lambda s, z, d: (*(np.array(P(s, z)[:2]) + n * d), z)
        for z0, z1, d0, d1 in ((top - 0.05, top + 0.25, -0.5, 0.1),):
            T_ = [D(s0, z1, d1), D(s1, z1, d1), D(s1, z1, d0), D(s0, z1, d0)]
            q('concrete', *(T_ if not north else T_[::-1]))
            f = [D(s0, z0, d1), D(s1, z0, d1), D(s1, z1, d1), D(s0, z1, d1)]
            q('concrete', *(f[::-1] if north else f))
            f = [D(s0, z0, d0), D(s1, z0, d0), D(s1, z1, d0), D(s0, z1, d0)]
            q('concrete', *(f if north else f[::-1]))
        return P
    PN = head(arcs[0], HEAD_N, -3.7, 7.0, True)
    PS = head(arcs[-1], HEAD_S, -4.0, 4.1, False)
    road = lambda x, y: float(lane_level(np.array([x]), np.array([y]))[1][0])
    # the wings: north-west (the lane on their right going out), south-west, south-east
    nw0, nw1 = PN(-3.7, HEAD_N), (-335.3, -464.7, 25.5)
    skirt('concrete', [nw0, nw1], road, 0.06, 'concrete')
    sw0, sw1 = PS(-4.0, HEAD_S - 0.1), (*SWEST[1][0][:2], 24.3)
    skirt('concrete', [sw1, sw0], road, 0.06, 'concrete')
    se0, se1 = PS(4.1, HEAD_S - 0.1), (*EAST[1][0][:2], 25.1)
    skirt('concrete', [se0, se1], road, 0.06, 'concrete')
    # ---- the bank's slopes round the mouths (on the ground's material), for the sections' own there
    k0 = max(k for k, s in enumerate(secs) if s[0] < -336.5)
    k1 = min(k for k, s in enumerate(secs) if s[0] > -316.0)

    def sec_pt(k, side, o=None):
        s = secs[k]
        i0 = 5 if side > 0 else 8
        o_, z = (s[4], s[11]) if o is None else (s[4] + s[i0] * o, s[11] + (s[i0 + 1] - s[11]) * o)
        x, y = s[0] + s[2] * side * o_, s[1] + s[3] * side * o_
        return (x, y, z - float(datum.tilt(s[0], s[1])))
    def col(k, side):
        return [sec_pt(k, side), sec_pt(k, side, 0.5), sec_pt(k, side, 1.0)]

    def rail_pt(x, side):
        xs = [s[0] for s in secs]
        i = int(np.clip(np.searchsorted(xs, x), 1, len(secs) - 1))
        a, c = sec_pt(i - 1, side), sec_pt(i, side)
        f = (x - a[0]) / (c[0] - a[0])
        return tuple(a[j] + (c[j] - a[j]) * f for j in range(3))
    mid = lambda a, c, f=0.5: tuple(a[j] + (c[j] - a[j]) * f for j in range(3))

    def strip(cols, side):
        for A, C in zip(cols, cols[1:]):
            for u in range(len(A) - 1):
                f = [A[u], A[u + 1], C[u + 1], C[u]]
                b('terrain_drape', *(f if side < 0 else f[::-1]))
    ne = PN(7.0, HEAD_N)
    a_, c_ = rail_pt(nw0[0], 1), rail_pt(ne[0], 1)
    strip([col(k0, 1), [a_, mid(a_, nw0), nw0]], 1)
    b('terrain_drape', nw0, nw1, sec_pt(k0, 1, 1.0))
    strip([[a_, mid(a_, nw0), nw0], [c_, mid(c_, ne), ne]], 1)
    strip([[c_, mid(c_, ne), ne], col(k1, 1)], 1)
    skirt('concrete', [sec_pt(k1, 1, 1.0), ne], sea)
    # (south: the bench by the noise wall's foot, then down to the headwall's top; the two banks beside it)
    sw, se = PS(-4.0, HEAD_S), PS(4.1, HEAD_S)
    a_, c_ = rail_pt(sw[0], -1), rail_pt(se[0], -1)
    down = lambda k, z: sec_pt(k, -1, min(1.0, max(0.1, (sec_pt(k, -1)[2] - z) / max(0.1, sec_pt(k, -1)[2] - sec_pt(k, -1, 1.0)[2]))))
    wa, ea = sec_pt(k0, -1), sec_pt(k1, -1)
    w1, e1 = down(k0, sw[2]), down(k1, se[2])
    strip([[wa, mid(wa, w1), w1], [a_, mid(a_, sw), sw], [c_, mid(c_, se), se], [ea, mid(ea, e1), e1]], -1)
    b('terrain_drape', se, EAST[0][1], e1)
    for R, sg in (([(sw, w1), (SWEST[1][0], sec_pt(k0, -1, 1.0))], -1), (EAST, 1)):
        R = [(tuple(p), tuple(r)) for p, r in R]
        R[0] = ((sw if sg < 0 else se), R[0][1])
        for (p0, r0), (p1, r1) in zip(R, R[1:]):
            n = 3
            for u in range(n):
                f = [mid(p0, r0, u / n), mid(p1, r1, u / n), mid(p1, r1, (u + 1) / n), mid(p0, r0, (u + 1) / n)]
                b('terrain_drape', *(f if sg > 0 else f[::-1]))
    # the stone wall under the east bank along the lanes
    line = [(x, y, z) for (x, y, z), _ in EAST[1:]]
    skirt('stone_rubble_gray', line, lambda x, y: road(x, y), 0.05, 'concrete')
    # the low wall at the bank's foot along the lane west
    lw = [(x, y, road(x, y) + 0.75) for x, y in LOWWALL]
    skirt('concrete', lw, road, 0.0, 'concrete', t=0.3)
    # ---- 성산로's retaining wall: brown granite in cement, a concrete head, a pipe rail; the stair beside the mouth
    top = [(x, y, min(WALL_TOP, 29.25)) for x, y in LineString(WALL).segmentize(6.0).coords]
    skirt('stone_rubble_warm', top, road, 0.13, 'concrete')
    (fx, fy), (hx, hy), w = STAIR
    L = math.hypot(hx - fx, hy - fy)
    tx, ty = (hx - fx) / L, (hy - fy) / L
    n = 26
    S = lambda s, o, z: (fx + tx * s - ty * o, fy + ty * s + tx * o, z)
    z0, z1 = STAIR_Z
    for k in range(n):
        s0, s1 = L * k / n, L * (k + 1) / n
        za, zb = z0 + (z1 - z0) * k / n, z0 + (z1 - z0) * (k + 1) / n
        q('concrete', S(s0, w / 2, za), S(s0, -w / 2, za), S(s0, -w / 2, zb), S(s0, w / 2, zb))
        b('concrete', S(s0, w / 2, zb), S(s0, -w / 2, zb), S(s1, -w / 2, zb), S(s1, w / 2, zb))
    p0, p1 = S(0, w / 2, 0), S(L, w / 2, 0)
    skirt('concrete', [(*p0[:2], WALL_TOP), (*p1[:2], WALL_TOP)], lambda x, y: z0 - 0.3, 0.0, 'concrete')
    yw = [(x, y, z) for (x, y), z in zip(YARD_W, (29.1, 29.1, 29.1))]
    o0, o1 = S(0.3, -w / 2, 0), S(L, -w / 2, 0)
    skirt('concrete', [(*o1[:2], z1 + 0.25), (*o0[:2], z0 + 0.35)], lambda x, y: z0 - 0.3, 0.0, 'concrete')
    skirt('concrete', yw, road, 0.0, 'concrete')
    rail = [(x, y, WALL_TOP + 0.14) for x, y in LineString(WALL).parallel_offset(0.18, 'left').segmentize(2.0).coords]
    if Point(rail[0][:2]).distance(Point(WALL[0])) > 20:
        rail = rail[::-1]
    for (ax, ay, az), (bx, by, bz) in zip(rail, rail[1:]):
        L_ = math.hypot(bx - ax, by - ay)
        nx, ny = -(by - ay) / L_ * 0.03, (bx - ax) / L_ * 0.03
        for h0, h1 in ((0.95, 1.01), (0.5, 0.54), (0.12, 0.16)):
            for s in (1, -1):
                f = [(ax + nx * s, ay + ny * s, az + h0), (bx + nx * s, by + ny * s, bz + h0), (bx + nx * s, by + ny * s, bz + h1), (ax + nx * s, ay + ny * s, az + h1)]
                q('metal_dark', *(f if s < 0 else f[::-1]))
        for s in (1, -1):
            px, py = (bx - ax) / L_ * 0.03, (by - ay) / L_ * 0.03
            f = [(ax - px + nx * s, ay - py + ny * s, az), (ax + px + nx * s, ay + py + ny * s, az), (ax + px + nx * s, ay + py + ny * s, az + 1.0), (ax - px + nx * s, ay - py + ny * s, az + 1.0)]
            q('metal_dark', *(f if s < 0 else f[::-1]))
    # the planter at the mouth's east side: brick, a hand high, its earth
    bed = [(-326.0, -466.6), (-323.3, -467.2), (-323.3, -472.0), (-325.6, -471.6)]
    zb = 25.15
    for a, c in zip(bed, bed[1:] + bed[:1]):
        q('yro_brick_red', (*c, 24.0), (*a, 24.0), (*a, zb), (*c, zb))
    b('terrain_drape', *[(*p, zb - 0.05) for p in bed[::-1]])
    return Q, B, [k0, k1]


# ----------------------------------------------------------------------------- the houses
EYES = [np.array(_ls(k).interpolate(s).coords[0]) for k in LANES if k != 't' for s in np.arange(0.0, _ls(k).length, 5.0)]


def fronts(o, others):
    """per edge of a counter-clockwise outline: how it is seen from the lanes: 2 on a lane, 1 from one, 0 hidden"""
    out = []
    for i in range(len(o)):
        a, b = np.array(o[i]), np.array(o[(i + 1) % len(o)])
        L = np.linalg.norm(b - a)
        n = np.array([(b - a)[1], -(b - a)[0]]) / L
        m = (a + b) / 2
        r = 0
        for p in EYES:                                   # (from a lane, aslant too, any part of it)
            for q in (m, a + (b - a) * 0.15, a + (b - a) * 0.85):
                v = p - q
                dist = math.hypot(*v)
                if r == 0 and dist < 38.0 and v @ n > 0.08 * dist:
                    ray = LineString([tuple(q + n * 0.15), tuple(p)])
                    if not any(g.intersects(ray) for g in others):
                        r = 1
        ray = LineString([tuple(m + n * 0.3), tuple(m + n * 7.5)])
        if L > 2.5 and any(_ls(k).buffer(0.5).intersects(ray) for k in LANES if k != 't') and not any(g.intersects(ray) for g in others):
            r = 2
        out.append(r)
    return out


def place(blocks, ground, rect):
    """the houses as blender/town.py's `sites` of kind gulda97, each with a block for what is solid; the town's own boxes
    inside the two quarters or on a house here go (b[6] < 0, their draws kept)"""
    P = {n: Polygon(g) for n, _, _, g in HOUSES}
    shapely_all = unary_union([p.buffer(0.3) for p in P.values()])
    area = unary_union([REG_N.buffer(1.0), REG_S.buffer(1.0), G['banks'], PLATEAU] + [_ls(k).buffer(HALF[k] + 0.3) for k in LANES] + [stair_poly(1.0)])
    gone = 0
    for b in blocks:
        if b[6] > 0 and -485 < b[0] < -195 and -570 < b[1] < -335 and len(b) <= 12:
            r = rect(b)
            if area.contains(r.centroid) or r.intersection(shapely_all).area > 2.0 or r.buffer(-0.5).intersects(area):
                b[6] = -b[6]
                gone += 1
    sites = []
    for n, roof, top, o in HOUSES:
        rd = random.Random('gulda97' + n)
        fr = fronts(o, [p for k, p in P.items() if k != n and p.distance(P[n]) < 40])
        g = [float(ground(*p)) for p in o]
        # (the floor: the ground before the seen side, a step up; the lowest corner is the foot)
        seen = [i for i, v in enumerate(fr) if v == max(fr)] if max(fr) else range(len(o))
        mids = [float(ground((o[i][0] + o[(i + 1) % len(o)][0]) / 2, (o[i][1] + o[(i + 1) % len(o)][1]) / 2)) for i in seen]
        base = max(min(mids), min(g)) + 0.1
        c = P[n].centroid
        up = float(datum.tilt(c.x, c.y))
        r = P[n].minimum_rotated_rectangle
        q = list(r.exterior.coords)[:4]
        e0, e1 = math.dist(q[0], q[1]), math.dist(q[1], q[2])
        f = P[n].area / r.area
        rc = r.centroid
        b = [round(rc.x, 2), round(rc.y, 2), round(e0 * (0.5 + 0.5 * f), 2), round(e1 * (0.5 + 0.5 * f), 2),
             round(math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0]), 4), round(base - 0.3, 2), 1, 2, 3, 0, 0, 0, round(top + up - base, 3), 1]
        sites.append(dict(kind='gulda97', name=n, roof=roof, seen=fr, blocks=[len(blocks)], base=round(base, 2), top=round(top + up, 2),
                          foot=round(min(g) - 0.4, 2), seed=rd.randrange(1 << 30), outline=[[round(p[0], 2), round(p[1], 2)] for p in o]))
        blocks.append(b)
    print('성산로22길 · 터널 · 13길 서쪽: %d houses, %d of the town\'s boxes gone' % (len(sites), gone))
    return sites


POLES = [(-404.2, -388.0, 10.2, -46.0, 0, 2), (-381.6, -410.3, 10.0, -46.0, 1, 2), (-357.6, -432.6, 10.0, -46.0, 0, 2), (-337.6, -465.6, 11.5, -50.0, 1, 2),
         (-323.6, -506.5, 10.0, -76.0, 0, 2), (-312.2, -529.0, 10.5, -74.0, 1, 2), (-300.5, -536.6, 10.2, 0.0, 0, 2), (-267.0, -537.6, 10.0, 7.0, 1, 2),
         (-236.5, -533.0, 10.0, 7.0, 0, 2)]
SPANS = [(0, 1), (1, 2), (2, 3), (4, 5), (5, 6), (6, 7), (7, 8)]


def site():
    drops = []
    for i, p in enumerate(POLES):
        near = sorted((Polygon(h[3]).distance(Point(p[:2])), h[0], h) for h in HOUSES)[:2]
        for d, _, h in near:
            q = shapely.ops.nearest_points(Polygon(h[3]), Point(p[:2]))[0]
            if 1.0 < d < 16:
                drops.append([i, round(q.x, 2), round(q.y, 2), 2.6 if h[1] == 'h' else 5.4])
    return dict(poles=[list(p) for p in POLES], spans=[list(s) for s in SPANS],
                tails=[[0, -424.0, -366.0, 10.5], [8, -196.0, -526.6, 10.5]], drops=drops)


def walls(ground, run, kinds):
    """the lots' walls and gates along the lanes, where no house stands on them, as 서문 밖 골목's (seomunway97.site): kinds
    made up"""
    rd = random.Random(199722)
    hs = unary_union([Polygon(h[3]) for h in HOUSES])
    beds = unary_union([_ls(k).buffer(HALF[k] + (0.15 if k != 'l13' else 0.0), cap_style='flat') for k in LANES] + [Polygon(OPEN[0]), stair_poly(1.0), G['banks'], PLATEAU, upper()])
    out, gates = [], []
    # (lane, side: + its left, from, to (m along))
    for k, sg, s0, s1 in (('e', 1, 8, 58), ('e', -1, 8, 54), ('bank', -1, 15, 114), ('l13', -1, 30, 98), ('l13', 1, 28, 110), ('l9', 1, 9, 50), ('s', -1, 6, 24)):
        L = _ls(k)
        e = L.parallel_offset(HALF[k] + 0.35, 'left' if sg > 0 else 'right', join_style=2)
        pts = [e.interpolate(e.project(L.interpolate(s))).coords[0] for s in np.arange(s0, min(s1, L.length), 1.0)]
        free = [hs.distance(Point(p)) > 0.5 and not beds.contains(Point(p)) for p in pts]
        i = 0
        while i < len(pts):
            if not free[i]:
                i += 1
                continue
            j = i
            while j + 1 < len(pts) and free[j + 1] and j - i < 13:
                j += 1
            if j - i >= 2:
                kind, h, a = rd.choice(kinds), round(rd.uniform(1.6, 2.1), 2), i
                if j - i >= 6:
                    g = rd.randint(i + 1, j - 4)
                    p, q = pts[g], pts[g + 3]
                    c = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
                    m = L.interpolate(L.project(Point(c)))
                    gates.append(dict(a=[round(v, 2) for v in p], b=[round(v, 2) for v in q], z=round(max(ground(*p), ground(*q), ground(m.x, m.y)), 2),
                                      foot=round(min(ground(*p), ground(*q)) - 0.5, 2), out=[round(m.x - c[0], 3), round(m.y - c[1], 3)],
                                      roof=rd.random() < 0.5, leaf=rd.choice(['metal_dark', 'metal_green', 'wood_red', 'metal_dark'])))
                    out.append(dict(kind=kind, h=h, pts=run(pts[i:g + 1], ground)))
                    a = g + 3
                if j - a >= 1:
                    out.append(dict(kind=kind, h=h, pts=run(pts[a:j + 1], ground)))
            i = max(j, i + 1)
    return out, gates


# ----------------------------------------------------------------------------- walked
OPEN = [
    # the lane under the wall, from 성산로's walk to the mouth
    [(-416.5, -371.0), (-407.0, -369.5), (-404.5, -383.5), (-396.3, -396.4), (-385.9, -406.2), (-373.9, -417.5), (-361.9, -428.7), (-350.9, -439.1), (-341.0, -449.2),
     (-327.5, -462.2), (-326.4, -465.6), (-326.3, -471.2), (-331.6, -470.2), (-334.3, -464.3), (-341.0, -463.0), (-349.5, -462.1), (-349.5, -460.0), (-341.3, -461.4), (-339.2, -458.9),
     (-349.5, -450.6), (-356.8, -445.0), (-364.0, -439.6), (-364.0, -436.7), (-370.7, -429.6), (-373.7, -427.5), (-380.9, -421.2), (-382.8, -417.1), (-389.7, -411.6), (-396.0, -408.6),
     (-397.3, -403.0), (-405.2, -395.8), (-410.9, -390.0), (-414.0, -388.2), (-416.0, -385.0)],
    [(-325.8, -470.9), (-331.9, -470.0), (-325.3, -498.6), (-319.4, -499.4)],                 # the tunnel, 2.9 m either side
    [(-325.6, -498.0), (-319.3, -498.4), (-316.9, -506.6), (-315.9, -514.0), (-313.4, -526.0), (-310.0, -537.1), (-300.0, -537.6), (-300.0, -541.0), (-306.0, -549.0),
     (-311.2, -548.6), (-313.3, -543.0), (-319.0, -528.5), (-322.0, -523.5), (-323.5, -519.5), (-324.1, -517.0), (-325.5, -512.0), (-326.7, -504.0)],
]
OPEN += [list(LineString([p[:2] for p in LANES[k]]).buffer(HALF[k] - 0.05, cap_style='flat').exterior.coords)[:-1] for k in ('l13', 'bank', 'e', 'l9')]
OPEN += [list(LineString([(-341.0, -462.2), (-337.0, -461.0)]).buffer(1.25).exterior.coords)[:-1],
         list(LineString([(-202.0, -527.2), (-196.0, -526.4)]).buffer(1.7).exterior.coords)[:-1],
         list(LineString([(-455.0, -345.5), (-449.0, -336.5)]).buffer(1.5).exterior.coords)[:-1],
         # up the stair and over the yard to 성산로's walk
         [(-328.0, -463.7), (-318.0, -461.5), (-312.0, -460.5), (-310.0, -447.0), (-318.0, -447.0), (-318.6, -459.4), (-327.5, -461.5)]]


def paint():
    """(grass, asphalt, the railway bank's ground, bare earth) for the ground map"""
    grass = unary_union([Polygon([p[:2] for p, _ in EAST] + [r[:2] for _, r in EAST[::-1]]).buffer(0),
                         Polygon([(-280.6, -534.2), (-279.0, -521.0), (-270, -519.5), (-240, -514.5), (-213, -510.5), (-211, -526.0), (-238, -529.2), (-262, -532.5)]),
                         Polygon([(-323, -467), (-326.4, -466.4), (-326, -472), (-322, -473)])])
    bank = unary_union([Polygon([(-335.5, -464.9), *LOWWALL, (-452, -452), (-400, -466), (-345, -482), (-303, -490), (-303, -474.5), (-318, -475), (-333, -471)]).buffer(0),
                        Polygon([p[:2] for p, _ in SWEST] + [(-330, -504.5), (-375, -500), (-375, -487), (-330, -494)]).buffer(0)])
    roads = unary_union([Polygon(p).buffer(0.5) for i, p in enumerate(OPEN[:7]) if i != 1] + [low_area().buffer(0.2)]).difference(upper())
    return grass.difference(roads), roads, bank.difference(roads), PLATEAU


def repaint(paints, no_holes):
    """gate_town's paint of the town's ground (in place): the banks grass, the lanes asphalt, the made ground bare earth"""
    grass, roads, bank, earth = paint()
    off = unary_union([grass, earth, bank]).buffer(0)
    for k in ('asphalt', 'pavers'):
        paints[k] = [no_holes(g.difference(off)) if g.intersects(off) else g for g in paints[k]]
    paints['clear'] = list(paints['clear']) + [g for g in getattr(off, 'geoms', [off])]
    paints['asphalt'] = paints['asphalt'] + [no_holes(g) for g in getattr(roads, 'geoms', [roads])]
    paints['dirt'] = list(paints.get('dirt', [])) + [earth, bank]


def cars():
    """those on the scans of July 1997 (26/16): on the lane, before the tunnel, on the made ground"""
    a = lambda d: round(math.radians(d) % (2 * math.pi), 3)
    return [['sedan', -361.2, -429.9, a(-43), 1], ['sedan2', -344.5, -447.0, a(-45), 1], ['van', -317.9, -508.8, a(-80), 1], ['sedan', -318.7, -502.6, a(-77), 4],
            ['hatch', -317.1, -517.0, a(-75), 1], ['sedan2', -296.0, -508.0, a(2), 4],
            ['van', -298.5, -503.5, a(90), 1], ['sedan', -291.5, -516.5, a(5), 4]]


def paths():
    """the map's ways (none through the bank: what walks them stands on the ground from above)"""
    f = lambda P: [[round(p[0], 1), round(p[1], 1)] for p in P]
    return [dict(kind='residential', w=5.0, pts=f(LANE_N)), dict(kind='residential', w=5.0, pts=f(LANE_S)), dict(kind='residential', w=3.5, pts=f(LANE_13))]


def taken():
    return unary_union([Polygon(h[3]).buffer(0.8) for h in HOUSES] + [Polygon(p).buffer(0.3) for p in OPEN] +
                       [stair_poly(0.5), low_area().buffer(0.6), LineString(YARD_W).buffer(1.5)])
