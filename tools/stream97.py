"""청송대 개울 (reference/고증/3.23.1_청송대_개울.md).  tools/build_campus.py 가 부른다.

    stream97.trees_aside(out['trees'])        # 심기가 끝난 뒤: 물길 위에 선 나무를 제자리(목록의 같은 칸)에서 둑으로
    out['stream'] = stream97.data(out['paths'])

Frame: campus metres, x east, y north.  No heights here: blender/landmarks.py stream() lays the brook on the ground the
game draws, and web/src/audio.js reads the line for the brook's sound.

- A brook ran through 청송대 from the wood's north-east side down to the east road: on the leafless scans of
  1996-11-28 (27/15 · 27/16) a dark band 4 - 6 m wide lies on the ground along LINE (the same place in frames taken
  from two sides, so on the ground, not in the crowns), the walk beside it 6 - 8 m to its south-east; on Kakao's
  winter skyview of 2008 the same line is a channel some 3 m wide between two edges, snow in its bed, from a dark pool
  under a wall at its head (HEAD) to the east road.  LINE is read on the 2008 skyview (its points lie on the 1996 band
  within 1 - 2 m in both frames); west of (214, 283.5) the 2008 picture is under trees and LINE follows the 1996 band.
- How it looked in 1997 is not known (no ground photo of the 1990s found): the pool under a concrete wall with two
  pipes at the head, and banks of natural stones, are the campus office's photograph of before the 2021 works; the
  stepping stones where the walks cross are from alumni's accounts (entered 2005 and later).  The grated sump at the
  foot is a guess (the band ends at the road).
- Nothing here draws from build_campus.py's `rng`.
"""
import math

from shapely.geometry import LineString, Point

# the brook's middle, from the pool under the head wall down to the top of the bank over the east road's sidewalk (the
# 1996 band runs on to the road's edge, (161 - 164, 274 - 279): the game's ground falls 1.6 m to the sidewalk there)
LINE = [(274.5, 327.0), (270.0, 323.5), (265.0, 320.0), (260.0, 316.5), (255.0, 312.5), (250.0, 309.5), (246.0, 306.0),
        (242.0, 303.0), (238.0, 300.0), (234.0, 297.0), (230.0, 294.0), (226.0, 291.0), (222.0, 288.5), (218.0, 286.0),
        (214.0, 283.5), (205.0, 285.0), (196.0, 284.0), (186.0, 281.0), (175.0, 277.7)]
HALF = 0.85                  # the water's half width (the 2008 channel is some 3 m between its edges' outsides)
POOL = 2.3                   # the pool's radius under the head wall (the dark blob of 1996 and 2008 is some 5 m across)
POOL_LEN = 4.5               # down the line from the wall, the pool narrowing to the brook
HEAD = dict(w=4.4, h=1.05, t=0.35, pipe=0.3, gap=1.1)       # the head wall: width, height over the pool, the two pipes
FOOT = dict(w=1.2)                                          # the grated sump at the foot (a square, its side)
CLEAR = 1.7                  # trees stand this far off the middle at least (HALF + the bank's stones)


def data(paths):
    """for campus.json: the line, the sizes, and where the game's walks cross it (arc lengths: stepping stones)"""
    ls = LineString(LINE)
    fords = []
    for p in paths:
        if p.get('kind') not in ('footway', 'path') or len(p['pts']) < 2:
            continue
        x = LineString(p['pts']).intersection(ls)
        for g in getattr(x, 'geoms', [x]):
            if g.geom_type == 'Point':
                s = ls.project(g)
                if POOL_LEN + 1.0 < s < ls.length - 3.0 and all(abs(s - f) > 4.0 for f in fords):
                    fords.append(round(s, 1))
    return dict(pts=[list(q) for q in LINE], half=HALF, pool=POOL, pool_len=POOL_LEN, head=HEAD, foot=FOOT,
                fords=sorted(fords))


def trees_aside(trees):
    """the trees the random planting put in the brook: each moved in its place in the list straight off the line to
    CLEAR + 0.6 m on its own side.  Returns the moves"""
    ls = LineString(LINE)
    moved = []
    for t in trees:
        q = Point(t[1], t[2])
        d = ls.distance(q)
        if d >= CLEAR:
            continue
        s = ls.project(q)
        a, b = ls.interpolate(max(0.0, s - 0.5)), ls.interpolate(min(ls.length, s + 0.5))
        tx, ty = b.x - a.x, b.y - a.y
        n = math.hypot(tx, ty)
        nx, ny = -ty / n, tx / n
        c = ls.interpolate(s)
        side = 1.0 if (q.x - c.x) * nx + (q.y - c.y) * ny >= 0 else -1.0
        x, y = round(c.x + nx * side * (CLEAR + 0.6), 2), round(c.y + ny * side * (CLEAR + 0.6), 2)
        moved.append((t[0], t[1], t[2], x, y))
        t[1], t[2] = x, y
    return moved
