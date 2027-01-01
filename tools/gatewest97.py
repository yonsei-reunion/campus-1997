"""정문 수위실 서쪽의 낮은 담과 백양로 끝 계단 둘레의 바닥: 1997년 스캔의 선 (reference/고증/4.8.1.1 「서쪽 낮은 담」, 3.18.3
「계단 발치의 연석」 · 「계단 윗머리 앞 찻길」). tools/build_campus.py 가 부른다.

    gatewest97.parts(o, rot)      # 담의 칸: [종류, u0, v0, u1, v1] (정문의 틀, blender/props.py gate 가 지음)
    gatewest97.trees()            # 담 뒤의 늘푸른나무(목록 맨 끝)
    gatewest97.ground(st_xy, v_head)   # 게임의 땅 지도에만 칠하는 면: dict(lawn=[…], asphalt=[…])

Frame: campus metres, x east, y north.  Nothing here draws from build_campus.py's `rng`.

- The low wall west of the lodge does not run on along the gate's line: it bends out along the forecourt's edge, 11 m
  west-south-west and then south-west, and ends at 성산로's sidewalk.  Read on strips straightened along it: 1999-05-31
  27/17 has every pier and bay of it (4.4 m apart, bays 2.7 m, piers 1.65 m: the east low wall's 4.37 and 1.65); the July
  1997 frames have the same line at s 5 - 17 (26/16, 27/17) and s 26 - 35 (27/17), within 0.3 m; the August 1996 photo from
  the rail bridge has the piers and iron bays of the first 30 m.  Between s 17 and 26 July 1997 has the site's stacks behind
  it and nothing read of the wall itself.  Its first bay is taken from the lodge's corner as the game has it (the scans'
  line starts 1.4 m further out).
"""
import math

import numpy as np
from shapely.geometry import Polygon

# the wall's middle line from the lodge's south-west corner
LINE = [(-123.73, -391.75), (-130.14, -394.39), (-134.44, -395.19), (-138.5, -396.29), (-142.17, -397.88), (-145.94, -400.05),
        (-149.81, -403.13), (-153.19, -406.32), (-156.1, -409.45)]
# where its piers begin and end along it (the first against the lodge; m): the bays between them
PIERS = [(0.0, 1.65), (5.35, 7.0), (9.7, 11.35), (14.0, 15.7), (18.4, 20.1), (22.8, 24.5), (27.2, 28.95), (31.7, 33.5), (36.25, 37.9)]

# the evergreens behind it (dark in both the December 1996 and the July 1997 frames, the crowns' middles ± 1.5 m; the August
# 1996 photo has them close behind the wall, a tall cone among them)
EVERGREENS = [('pine', -133.5, -380.5, 0.62), ('pine', -130.0, -376.5, 0.6), ('pine', -135.3, -386.0, 0.55), ('pine', -131.0, -386.8, 0.6),
              ('pine', -127.3, -389.0, 0.5), ('fir', -126.0, -383.0, 0.62), ('pine', -134.6, -391.6, 0.5)]


def trees():
    return [[sp, x, y, sc, round((k * 2.4) % 6.28, 2)] for k, (sp, x, y, sc) in enumerate(EVERGREENS)]


def _along(s):
    P = np.array(LINE)
    c = np.r_[0.0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
    s = min(s, c[-1])
    return float(np.interp(s, c, P[:, 0])), float(np.interp(s, c, P[:, 1]))


def parts(o, rot):
    cs, sn = math.cos(rot), math.sin(rot)
    uv = lambda p: [round((p[0] - o[0]) * cs + (p[1] - o[1]) * sn, 3), round(-(p[0] - o[0]) * sn + (p[1] - o[1]) * cs, 3)]
    out = []
    for k, (a, b) in enumerate(PIERS):
        if k:
            out.append(['fence', *uv(_along(PIERS[k - 1][1])), *uv(_along(a))])
        out.append(['pier', *uv(_along(a)), *uv(_along(b))])
    return out


def ground(st_xy, v_head):
    P = np.array(LINE)
    t = np.gradient(P, axis=0)
    t /= np.hypot(*t.T)[:, None]
    n = np.stack([-t[:, 1], t[:, 0]], 1)                       # (outwards, to the forecourt)
    ring = lambda *runs: Polygon([tuple(map(float, q)) for r in runs for q in r])
    # before the wall the forecourt's asphalt to its foot, behind it the trees' ground: the old forecourt's paving out
    deep = np.r_[np.full(len(P) - 1, 4.0), 1.4][:, None]
    wall_a = ring(P + n * 0.1, (P + n * deep)[::-1])
    wall_l = ring(P[:6] + n[:6] * 0.1, [(-146.5, -396.5), (-142.0, -391.5), (-138.0, -386.5), (-136.8, -373.0), (-120.2, -376.9),
                                        (-119.9, -377.6), (-123.5, -391.6)])
    # 백양로's end steps: the kerb either side of their foot (27/16 · 26/15 of July 1997, a bright line, 0.3 m apart)
    east = [(38.0, 131.3), (40.1, 130.5), (45.1, 129.4), (49.0, 129.2), (51.5, 129.9), (53.5, 130.9), (55.5, 131.7), (57.3, 132.7)]
    west = [(27.9, 133.8), (26.6, 134.0), (24.0, 134.7), (20.5, 136.0), (16.5, 138.3), (14.0, 140.2), (12.3, 142.0), (10.6, 143.8), (9.2, 145.0)]
    foot_l = [ring(east, [(57.3, 135.5), (38.0, 135.5)]), ring(west, [(11.0, 146.0), (16.0, 143.0), (28.3, 138.5)])]
    foot_a = [ring(east, [(57.8, 131.8), (52.0, 126.5), (38.0, 126.5)]),
              ring(west, [(7.2, 144.2), (10.0, 138.4), (15.0, 133.0), (20.0, 130.5), (27.5, 130.0)])]
    # and the drive before their head, west of UW_HEAD_ROAD97: one asphalt up to the benches (the spring 2003 photo; July
    # 1997 a car stands on it at (17.5, 157), the tone one with the drive's)
    head = ring([st_xy(-2.5, v_head + 1.0), st_xy(-17.0, v_head + 1.0), st_xy(-18.5, v_head + 0.6), st_xy(-26.0, v_head + 0.6),
                 st_xy(-26.5, v_head + 5.0), st_xy(-2.5, v_head + 5.0)])
    # (the benches' own strip along the head, either side of the steps: a last half metre of the old paving there out)
    row = [ring([st_xy(a, v_head - 0.4), st_xy(b, v_head - 0.4), st_xy(b, v_head + 1.0), st_xy(a, v_head + 1.0)])
           for a, b in ((-26.5, -5.9), (5.9, 26.5))]
    top = ring([st_xy(u, v_head + v) for u, v in ((-5.9, -0.1), (5.9, -0.1), (5.9, 1.6), (-5.9, 1.6))])      # (before the head's last step)
    return dict(lawn=[wall_l] + foot_l + row, asphalt=[wall_a, head, top] + foot_a)
