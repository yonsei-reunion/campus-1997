"""비탈에 묻힌 동네 집 (reference/고증/4.8.8_비탈의_동네_집.md).  tools/build_campus.py 가 맨 끝에, 해발로 옮기기 바로 앞에 부른다.

    hillside97.blocks(out['town'], ground)        # 신촌의 집 블록
    hillside97.houses(out['buildings'], ground)   # 서문 · 북문 밖과 연희동의 집

A house of the town had its floor at the lowest corner of its box and its height by its storeys alone (3 m each), so on a
slope its uphill side went under: 119 of 신촌's blocks and ten houses outside 서문 and 북문 had their roofs under the
ground beside them.  Here such a house stands up until its walls' top is CLEAR over the ground on its uphill side.

- 신촌's blocks (campus.json town.blocks): b[5], the floor of the lowest storey, goes up; blender/town.py house() draws what
  shows under it on the downhill side (storeys of the house's own wall, a concrete footing under them).  Left alone: the
  rows with fronts of their own, the landmarks, the church, blocks with a storey height of their own (from the photos).
- The houses of `buildings` whose storeys were a guess (OSM's, tools/muak.py's, tools/seomun.py's): the floor stays at
  the lowest corner and the walls go up, with a storey more for each 3 m.  ROOFS: where the 1997-07-28 scans read the
  roof, that height.  The houses with their roofs from the scans (서문 밖 골목, 서울외국인학교 둘레, 동문) stay as they are.
- SUNK: three blocks south of 성산로 kept their floors on the ground as it was before it was raised to its 1997 height,
  3.6 m under it all round: the floor goes to the ground, the roof stays (or is the scans').

Nothing here draws from a random stream.
"""
import math

import numpy as np
from shapely.geometry import Polygon

import datum

CLEAR = 2.7            # m: the walls' top over the uphill ground: a storey
LEAST = 0.3            # m: less than this is left alone
STOREY = 3.0
COPING = 0.5           # m: a flat roof's edge as the scans read it, over the walls' top (as tools/seomunway97.py houses)
# the roofs on the 1997-07-28 scans, 해발 (two points or more within 1 m, correlation 0.7 and over), of the houses raised here
ROOFS = {1353896207: 69.5, 1353896213: 74.8, 993003: 43.4, 993012: 51.1}
SUNK = {1180118231: 36.2, 1180118232: None, 603454978: None}


def _around(ring, ground, out=0.6, step=1.5):
    """the ground round an outline, `out` metres off its walls"""
    p = list(Polygon(ring).buffer(out, join_style=2).exterior.coords)
    zs = []
    for (x0, y0), (x1, y1) in zip(p, p[1:]):
        n = max(1, int(math.ceil(math.hypot(x1 - x0, y1 - y0) / step)))
        zs += [float(ground(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n)) for k in range(n)]
    return np.array(zs)


def _uphill(zs):
    """the ground on the uphill side (not one corner's tip)"""
    return float(np.percentile(zs, 90))


def _box(b):
    c, s = math.cos(b[4]), math.sin(b[4])
    return [(b[0] + u * c - v * s, b[1] + u * s + v * c)
            for u, v in ((-b[2] / 2, -b[3] / 2), (b[2] / 2, -b[3] / 2), (b[2] / 2, b[3] / 2), (-b[2] / 2, b[3] / 2))]


def blocks(town, ground):
    """raise 신촌's sunk blocks in place; (how many, the median and the most they rose)"""
    own = {d['block'] for d in town['landmarks'] + town['sites'] if 'block' in d} | {i for d in town['sites'] for i in d.get('blocks', [])}
    ups = []
    for i, b in enumerate(town['blocks']):
        if b[6] <= 0 or i in own or b[9] == 2 or len(b) > 12 or b[7] >= 8:
            continue
        up = _uphill(_around(_box(b), ground)) + CLEAR - (b[5] + 0.3 + STOREY * b[6])
        if up > LEAST:
            b[5] = round(b[5] + up, 2)
            ups.append(up)
    return len(ups), round(float(np.median(ups)), 2), round(max(ups), 2)


def _guessed(b):
    return b['style'] == 'city' and (b['id'] >= 1000000 or 992000 <= b['id'] < 992100 or 993000 <= b['id'] < 993100)


def houses(buildings, ground):
    """raise the sunk houses whose height was a guess, and the floors of SUNK; [(id, the walls' top before, after)]"""
    done = []
    for b in buildings:
        sunk = b['id'] in SUNK
        if not sunk and (not _guessed(b) or 'fh' in b):
            continue
        zs, c = _around(b['footprint'], ground), Polygon(b['footprint']).centroid
        fh = STOREY
        over = b['height'] - b['levels'] * fh                 # (what `height` counts over the walls)
        old = top = b['base'] + b['levels'] * fh
        roof = (SUNK if sunk else ROOFS).get(b['id'])
        if sunk:
            hs = [float(ground(*p)) for p in b['footprint']]
            b.update(base=round(min(hs), 2), top_ground=round(max(hs), 2))
        elif _uphill(zs) + CLEAR - top <= LEAST:
            continue
        else:
            top = _uphill(zs) + CLEAR
        if roof is not None:
            top = datum.up(c.x, c.y, roof) - COPING
        h = top - b['base']
        b['levels'] = max(1, int(round(h / STOREY)))
        b['fh'] = round(h / b['levels'], 3)
        b['height'] = round(h + over, 2)
        done.append((b['id'], round(old, 2), round(top, 2)))
    left = (set(ROOFS) | set(SUNK)) - {i for i, *_ in done}
    assert not left, ('hillside97: not raised', left)
    return done
