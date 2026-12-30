"""청송대 개울과 그 골 · 찻길 곁의 못 (reference/고증/3.23.1_청송대_개울.md).  tools/build_campus.py 가 부른다.

    took, info = stream97.grade(Hn, X, Y, FIXED, harmonic_fill, TR_E, TR_EN)   # east97.grade 바로 뒤: 골 · 못 둘레의 땅
    stream97.walk_repath(paths_out); stream97.walk_repath(out['paths'])    # 땅 칠 앞: 산책로를 1996년 선으로
    old, new = stream97.walk_strips()                                      # 옛 포장을 걷고(_yg) 새 선을 깖(_yp)
    stream97.clear(out['trees']) ...                                       # 새 산책로 · 못 위에 선 것을 제자리에서 비킴
    stream97.trees_aside(out['trees'])                                     # 물길 위에 선 나무를 제자리에서 둑으로
    out['stream'] = stream97.data(out['paths'])
    down, cells, poly, hfun, info = stream97.pond_grade(Hn, X, Y)          # 맨 끝: 못 바닥의 마디를 내리고 둘레를 판으로

Frame: campus metres, x east, y north.  NODES · PROFILE · POND_Z are 해발 (the 1996 scans' heights above sea level);
the build's working datum is the tilt over it (tools/datum.py), added in grade() and pond_grade().

- The wood's floor was the 1:5000 survey's contours filled smooth (tools/east97.py): level steps at 55.0 and 60.0 m,
  no valley in it.  The leafless scans of 1996 (27/15 x 27/16 of 28 November, 26/14 x 26/15 of 23 December: two
  independent pairs, 1 m lattice, 1,404 points read by both, 27 - 26 median +0.21 m, MAD 0.17 m) have a valley
  there: a terrace on its south-east side with the walk on it (58 - 62 m), a bank 2.5 - 4 m high falling north-west
  from the terrace's edge, the valley's floor at its foot (57.5 m at the head, 55 m in the middle, 53.7 m at
  x 217), ground rising gently beyond it; at the east road a level place at 50.0 m, the road's own height, where
  the game had 55.0 m and a bank down to the sidewalk.  NODES: the 5 m nodes' heights from those points (the median
  of the points within 2.5 m: both pairs', else one pair's), the nodes no point lies near left to a smooth fill.
- The dark band on those scans, read as the brook before (LINE_2008: Kakao's winter skyview of 2008 has the same
  line), is the bank and its shadow (the sun at 29 deg, a 5 m shadow off a 3 m bank): the lowest ground lies 5 - 7 m
  north-west of it (2 - 3 m at the head).  LINE is that valley floor (+- 2 m), down to the pipes under the path.
- At the road (Kakao roadview 2008-08 · 2010-12, Naver 2010-09; positions solved on 성암관's east face, not Kakao's):
  the brook goes under a path through two concrete pipes in a wall of dressed stones (견치돌), a rope rail along
  the path, and out into a pond ringed with natural stones, sunk a metre under the yard beside it (the level place
  of 1996: the west pair reads 1 - 3.5 m under it there, a mirror image: water).  The wall, the pipes and the pond
  are the campus office's photograph of before the 2021 works, which the game had at the brook's head.  No sump:
  where the pond drains was seen in no picture.
- The walk beside the brook: on the four 1996 frames a pale strip 2.9 m wide (2.0 - 3.8), the same place in all
  four within a metre (WALK97): 5.5 - 8.5 m from the old line, 10.5 - 14 m from the valley floor.  OSM's line, the
  game's, was up to 4.6 m north-west and 2.5 m south-east of it.  West of x 219 the scans do not settle it and
  OSM's stays.
- Nothing here draws from build_campus.py's `rng`.
"""
import math

import numpy as np
import shapely
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

import datum

# the brook's middle: the valley floor of the 1996 scans from its head down to the pipes under the path
LINE = [(270.5, 327.5), (265.0, 323.0), (259.0, 319.5), (253.0, 316.5), (247.0, 312.5), (241.0, 309.5), (235.0, 305.5),
        (229.0, 300.5), (223.0, 296.0), (217.0, 292.5), (211.0, 292.3), (205.0, 292.0), (198.0, 291.8), (192.0, 291.5),
        (188.3, 290.2), (186.3, 288.0), (185.6, 286.5)]
# the valley floor's height along it (해발): the scans' lowest ground, made to fall all the way (their own values wander
# by 0.3 - 0.5 m; x 196 - 214 is under crowns in every frame and is drawn straight between its ends)
PROFILE = [57.4, 56.6, 56.2, 55.8, 55.5, 55.2, 55.0, 54.7, 54.2, 53.7, 53.1, 52.5, 51.9, 51.45, 51.2, 51.05, 50.95]
# (where the brook was drawn before: the edge of the bank, Kakao's skyview line of 2008)
LINE_2008 = [(274.5, 327.0), (270.0, 323.5), (265.0, 320.0), (260.0, 316.5), (255.0, 312.5), (250.0, 309.5), (246.0, 306.0),
             (242.0, 303.0), (238.0, 300.0), (234.0, 297.0), (230.0, 294.0), (226.0, 291.0), (222.0, 288.5), (218.0, 286.0),
             (214.0, 283.5)]
HALF = 0.85                  # the water's half width (a thin brook: 「실개울」 in the alumni's accounts)
SPRING = 1.5                 # the pool's radius at the head, at the foot of the valley's head bank (a 3 m bank at
                             # (272 - 274, 329 - 332) on the scans; no wall: how the head looked is not known)
SPRING_LEN = 3.5             # down the line from the head, the pool narrowing to the brook
FLOOR = 3.6                  # the valley's floor: this far either side of LINE the ground is the profile's
BANK = 0.85                  # beyond it the ground rises no steeper than this (the scans' bank: 2.5 - 4 m in 2 - 4 m)
TRENCH = 1.0                 # the same on the deck by the pond, where the brook runs down to the pipes (pond_grade)
CLEAR = 1.7                  # trees stand this far off the middle at least (HALF + the bank's stones)
# the path over the pipes: Kakao's skyview of 2008 has it from (181.5, 290.5) to (187, 281.5), the 1996 scans level with
# the yard north of it (51.8 - 52.0 m: no bank of its own).  `at`: where it crosses the brook; the water's way under it,
# square to the path; the wall of dressed stones under its west edge (roadview 2010-12: 3 - 4 m wide, 1.8 m over the
# pipes' floors, the pipes 0.9 m across outside and a metre apart)
# (rails: a rope rail along both edges, its posts' places along the path from `at`, + towards the steps: roadview 2010-12,
# four posts a side about 2 m apart, the pond side's from the yard before the wall to the wall's far end)
CULVERT = dict(at=(184.2, 285.6), flow=(-0.853, -0.522), path=3.0, w=4.2, pipe=0.38, gap=1.0, rail=1.0, t=0.4, w_up=4.7,
               rails=dict(pond=(-4.2, -2.1, 0.0, 2.1), brook=(-4.2, -2.1, 0.0, 2.1)))
PATH97 = [(181.2, 290.5), (187.4, 280.4)]         # the path over the pipes, from the yard north of the pond to the steps
# the stone steps from the path's end up to the terrace with the walk: their middle line, bending from east-north-east to
# east-south-east (roadview 2010-12: the treads' ends read on two panoramas, 0.05 - 0.2 m between the rays; sixteen steps,
# the upper seven on one panorama only).  RISERS: where each riser stands along it; the foot and the head (해발: the foot
# as the 1996 scans' ground there, 52.0 - 52.1 m; the head from the elevation read, 55.2 +- 0.3 m)
STEPS97 = [(187.9, 278.9), (189.1, 279.3), (190.3, 279.9), (191.6, 280.6), (193.2, 281.1), (194.8, 281.15), (196.2, 280.85), (197.4, 280.35)]
RISERS = [0.0, 0.5, 1.0, 1.5, 2.05, 2.6, 3.6, 4.85, 5.8, 6.4, 7.0, 7.6, 8.2, 8.8, 9.4, 10.0]
STEPS_Z = (52.1, 55.2)
STEPS_W = 1.5
STEP_DOWN = 0.235            # the ground under the treads: this far under the slope through their nosings (a riser and a little)
# the path's own level over the pipes (해발, along PATH97: the scans 51.95 - 52.0 m over the wall, the yard's ground at its
# north end), and how far the brook's bed goes down under its ground before the upper mouths, so that the pipes lie under it
PATH_Z = [(0.0, 51.7), (2.8, 51.95), (11.9, 52.1)]
MOUTH_DROP, MOUTH_RUN = 0.35, 3.5
# the walks here are bare earth like the yard (roadview 2010-12: 마사토 from the yard over the wall to the steps and along
# the terrace behind it, no blocks), from one paved walk to the other
EARTH97 = [((186.3, 309.1), (181.1, 298.9), (181.2, 290.5), (187.4, 280.4)) + tuple(STEPS97) + ((199.5, 279.6), (206.7, 275.8))]
# (OSM's walks there: the walk down from the north joined the steps 6 - 8 m east of the scans' and the pictures' path)
FOOT_OLD = [[(181.1, 298.9), (184.9, 290.5), (192.3, 286.4), (194.0, 279.1)], [(194.0, 279.1), (199.5, 279.8)]]
FOOT_NEW = [('footway', 2.6, [(181.1, 298.9)] + PATH97), ('steps', STEPS_W, STEPS97), ('footway', 2.6, [STEPS97[-1], (199.5, 279.8)])]
# the pond, from the wall's foot west along the back of the sidewalk: the 1996 scans' level place (the east pair: 50.1 m
# over x 161 - 182, y 279 - 283.5, no pattern to match on south of it to y 276: water) and the roadview's rim of
# natural stones (17 m by 6 - 8 m).  Counter-clockwise from the wall's south end; its first edge is the wall.  Its west
# end stops 2 m short of the game's sidewalk, which lies 2 m east of the one in the pictures
POND = [(183.9, 282.9), (181.7, 286.5), (179.5, 285.6), (176.0, 284.4), (172.0, 283.9), (168.5, 283.6), (166.2, 282.6),
        (165.3, 280.6), (165.4, 278.2), (166.4, 276.4), (168.6, 275.6), (172.0, 275.9), (175.5, 276.6), (178.5, 277.6),
        (181.2, 279.2), (183.0, 281.2)]
POND_Z = 50.1                # the water's level (해발: the 1996 level place)
POND_DEPTH = 0.45            # the water's depth: the floor under it
# the low wall of natural stones behind the yard south of the pond, the terrace over it, up to the steps' foot (roadview:
# two or three courses; its place: where the 1996 scans' ground steps up, x 177 - 188, the east pair on a 1 m lattice;
# west of x 176 it runs on by the pictures).  WALL_Z: along it, at x: the yard's height at its foot, the terrace's on it
BACK_WALL = [(169.5, 268.6), (173.0, 269.8), (177.0, 271.6), (180.0, 273.4), (182.5, 275.0), (184.6, 276.9), (186.4, 278.2)]
WALL_Z = [(169.5, 51.0, 52.0), (177.0, 51.1, 52.6), (180.0, 51.3, 52.95), (183.0, 51.55, 53.25), (185.5, 51.95, 53.4), (188.5, 52.1, 53.2)]
# the big tree by the steps: on their north side in the pictures (the planting had it on their foot)
TREE97 = ((187.8, 277.7), (188.1, 282.0))
# the yard round the pond, bare earth: south of it to the low wall, north of it to the walk down from the wood
# (roadview 2010-12: 마사토, level with the sidewalk; the scans: 51.1 m south, 51.9 m north).  Short of the sidewalk
YARD = [(163.0, 268.0), (169.5, 268.8), (173.0, 270.0), (177.0, 271.8), (180.0, 273.6), (182.5, 275.2), (184.6, 277.1), (186.4, 278.4),
        (188.2, 278.3), (188.6, 279.9), (184.5, 287.0),
        (182.2, 291.2), (180.0, 293.0), (171.5, 292.8), (168.0, 291.0), (165.2, 284.0), (163.2, 276.0)]
# where the scans' heights are laid: weight 1 inside, down to 0 over RAMP m at its north, east and south edges (beyond
# them the survey's ground stays: north of y 350 it is still 1 - 2 m over the scans at x 240 - 275)
ZONE = (165.0, 255.0, 300.0, 350.0)
RAMP = 10.0

# the walk beside the brook as the 1996 scans have it (the pale strip's middle where three or four frames agree within
# a metre), from OSM's point (218.7, 280.9) to OSM's (296.5, 313.8)
WALK97 = [(218.7, 280.9), (221.4, 281.7), (225.4, 282.4), (230.3, 284.3), (235.0, 287.1), (237.9, 290.0), (241.0, 292.5),
          (243.5, 295.8), (250.0, 300.7), (253.1, 303.2), (256.4, 305.5), (259.8, 308.1), (263.8, 310.1), (267.6, 311.2),
          (270.6, 311.9), (275.3, 312.6), (278.4, 312.9), (282.5, 312.8), (286.8, 313.4), (290.8, 314.3), (296.5, 313.8)]
WALK_OLD = [(218.7, 280.9), (235.8, 293.4), (257.8, 305.0), (266.8, 308.7), (296.5, 313.8)]    # (OSM's, the same stretch)
WALK_W = 2.6
# (the walks that met OSM's line: their ends on to the 1996 line)
WALK_JOINS = {(235.8, 293.4): (238.6, 290.6), (266.8, 308.7): (267.3, 311.1)}

# the ground: the 5 m nodes' heights from the 1996 scans (해발, decimetres; `.`: no point near, filled smooth), rows from
# y NODES_Y1 down, columns from x NODES_X0
NODES_X0, NODES_Y1 = 165.0, 350.0
NODES = """
. . 607 603 602 582 583 583 585 588 592 596 600 602 . 600 608 614 615 625 624 . 648 649 651 652 654 .
619 605 603 600 . 579 578 580 584 586 589 590 591 593 596 600 603 606 612 611 616 . . . . 654 655 656
602 593 592 584 565 . 576 577 582 582 582 581 588 589 593 597 599 600 601 . 610 . . . . 655 656 656
594 581 576 567 565 570 572 575 573 575 576 577 579 586 592 592 594 596 603 . . . . . 649 . 657 658
577 574 . 565 563 566 571 571 571 572 573 576 576 584 585 589 587 587 . 591 . 608 . . 650 649 656 659
569 . 556 557 563 565 565 567 570 . 570 572 576 578 578 581 583 584 585 . 570 575 . . 636 640 . .
549 551 551 556 560 561 563 562 566 564 567 567 569 574 574 575 576 577 567 567 . . . . . 638 642 651
546 547 551 553 557 561 563 559 563 563 564 565 567 564 568 564 553 563 . 618 611 615 622 626 630 635 638 647
541 544 549 552 552 558 . 559 557 . 552 . 556 561 552 550 548 597 603 604 610 614 622 625 628 634 637 .
534 542 546 550 550 549 543 545 . . 550 550 553 553 552 582 595 598 602 605 603 621 621 625 631 633 638 .
531 537 538 542 529 528 530 532 . . . 551 552 548 582 586 588 593 596 606 620 620 . 627 628 . 639 .
529 529 528 518 516 524 519 . . . 538 538 569 572 581 584 586 591 577 604 619 619 . 626 630 . 644 .
521 519 519 518 516 518 520 . . . . . 573 577 578 584 589 598 601 602 618 619 624 . . . . .
516 519 516 515 521 519 511 518 . . . 568 572 576 582 586 590 599 600 618 620 . 625 626 639 644 649 .
495 504 502 500 519 524 . . . . . 567 571 578 583 587 588 599 603 617 621 623 621 . 638 647 . .
. . 511 513 532 534 . 560 558 . 560 574 573 580 584 585 598 599 603 615 618 623 624 634 637 647 . .
. . 512 531 532 . . 559 558 561 . . 576 . 586 589 599 599 606 611 616 621 627 632 638 . . .
516 . . 532 546 553 558 559 564 573 . 582 579 . 587 591 597 598 611 615 617 622 626 632 638 . 658 665
. 526 . 543 546 552 554 559 . 579 . . 583 584 590 591 592 598 607 612 618 621 626 632 633 . 658 666
. . . . . . 564 565 . 580 . . . . 592 593 596 597 609 614 . 618 624 633 . . 657 662
"""


# (under crowns on every scan: the terrace's edge at the steps' head, by the head's height read on the roadview)
HEAD_NODES = {(195.0, 280.0): 54.3, (200.0, 280.0): 55.3}


def _nodes():
    """{(x, y): 해발} of NODES"""
    out = {}
    for j, row in enumerate(r for r in NODES.strip().split('\n') if r.strip()):
        for i, v in enumerate(row.split()):
            if v != '.':
                out[(NODES_X0 + 5.0 * i, NODES_Y1 - 5.0 * j)] = int(v) / 10.0
    out.update(HEAD_NODES)
    return out


def profile(s):
    """the valley floor's height (해발) at arc length s of LINE"""
    cum = [0.0]
    for a, b in zip(LINE, LINE[1:]):
        cum.append(cum[-1] + math.dist(a, b))
    return float(np.interp(s, cum, PROFILE))


def pond_poly():
    return Polygon(POND).buffer(0)


def grade(Hn, X, Y, FIXED, fill, tr_pts, tr_n, step=5.0, half=800.0):
    """The valley and the level place by the road on the 1996 scans' heights: NODES where the scans see the ground,
    a smooth fill (fill: harmonic_fill) between them and across the pond's place (level with the yard beside it: the
    pond itself is pond_grade's, at the end); then the valley's floor cut along LINE (the profile within FLOOR m of
    it, no steeper than BANK beyond: only ever down).  East of the east road only, and not the road's own nodes
    (tr_pts, tr_n: the cells its wheels cross, as east97.grade).  Returns the nodes set (to be FIXED) and a summary"""
    H0 = Hn.copy()
    T = datum.tilt(X, Y)
    x0, y0, x1, y1 = ZONE
    box = (X >= x0) & (X <= x1) & (Y >= y0) & (Y <= y1)
    ks = [k for k in range(len(tr_pts)) if x0 - 30.0 < tr_pts[k][0] < x1 and y0 - 30.0 < tr_pts[k][1] < y1 + 30.0]
    road = LineString([tuple(tr_pts[k]) for k in ks])
    east = np.array(tr_n[ks[len(ks) // 2]])
    east = east if east[0] > 0 else -east                       # (the road runs north here: its east side)
    hold = np.zeros(X.shape, bool)
    for j, i in zip(*np.nonzero(box)):
        q = Point(X[j, i], Y[j, i])
        r = road.interpolate(road.project(q))
        d = (q.x - r.x) * east[0] + (q.y - r.y) * east[1]
        hold[j, i] = d < 5.0 or (road.distance(q) < 5.0)       # (west of the road's east edge, and the cells its wheels cross)
    wgt = np.clip(np.minimum(np.minimum(Y - y0, y1 - Y), x1 - X) / RAMP, 0.0, 1.0)
    pond = shapely.contains_xy(pond_poly().buffer(2.0), X, Y)
    known = np.zeros(X.shape, bool)
    for (x, y), z in _nodes().items():
        j, i = int(round((y + half) / step)), int(round((x + half) / step))
        if hold[j, i] or wgt[j, i] <= 0.0 or pond[j, i]:
            continue
        Hn[j, i] = z + T[j, i]
        known[j, i] = True
    # (a node no point lies near: free between the known ones, if known nodes stand on two sides of it at least)
    near = np.zeros(X.shape, int)
    for dj, di in ((0, 1), (0, -1), (1, 0), (-1, 0), (0, 2), (0, -2), (2, 0), (-2, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
        near += np.roll(np.roll(known, dj, 0), di, 1)
    free = box & ~known & ((near >= 2) | pond) & ~hold & (wgt > 0.0)
    if free.any():
        fill(free)
    laid = known | free
    Hn[laid] = H0[laid] + wgt[laid] * (Hn[laid] - H0[laid])
    # the valley's floor along LINE (at its head: round the pool too, at the foot of the head's bank; not past its
    # foot, where the path goes over the pipes)
    ls = LineString(LINE)
    cut = np.zeros(X.shape, bool)
    for j, i in zip(*np.nonzero(box & ~hold & (shapely.distance(ls, shapely.points(X, Y)) < 14.0))):
        p = Point(X[j, i], Y[j, i])
        s, d = ls.project(p), ls.distance(p)
        if s >= ls.length or (s <= 0.0 and d > FLOOR + 2 * SPRING):
            continue
        z = profile(s) + max(0.0, d - FLOOR - (SPRING if s <= 0.0 else 0.0)) * BANK + T[j, i]
        if z < Hn[j, i]:
            Hn[j, i] = z
            cut[j, i] = True
    took = laid | cut
    d = (Hn - H0)[took]
    return took, dict(known=int(known.sum()), filled=int(free.sum()), cut=int(cut.sum()), held=int((hold & box).sum()),
                      down=round(float(d.min()), 1), up=round(float(d.max()), 1), median=round(float(np.median(d)), 1))


def _side(line, p):
    """(arc length, distance, side) of a point by a LineString: side + on its left"""
    s, d = line.project(p), line.distance(p)
    a, b = line.interpolate(max(0.0, min(s, line.length - 1e-3) - 0.05)), line.interpolate(min(line.length, max(s, 1e-3) + 0.05))
    c = line.interpolate(s)
    return s, d, 1.0 if (b.x - a.x) * (p.y - c.y) - (b.y - a.y) * (p.x - c.x) >= 0.0 else -1.0


def _ease(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3 - 2 * t)


def step_z(s):
    """the steps' surface through their nosings (해발) at arc length s of STEPS97"""
    r = (STEPS_Z[1] - STEPS_Z[0]) / len(RISERS)
    return float(np.interp(s, [-0.5] + RISERS, [STEPS_Z[0]] + [STEPS_Z[0] + r * (i + 1) for i in range(len(RISERS))]))


def rim_line():
    """The line where the ground stands higher on the south side: BACK_WALL and on along the steps' right edge.  Points
    (x, y, the ground at its foot, the ground on it; 해발), a point every 0.5 m or so"""
    out = []
    bw = LineString(BACK_WALL)
    xs, lo, hi = zip(*WALL_Z)
    n = int(round(bw.length / 0.5))
    for i in range(n + 1):
        p = bw.interpolate(bw.length * i / n)
        k = _ease(bw.length * i / n / 2.0)               # (no step at its west end)
        a, b = float(np.interp(p.x, xs, lo)), float(np.interp(p.x, xs, hi))
        out.append((p.x, p.y, a, a + (b - a) * k))
    st = LineString(STEPS97)
    for i in range(0, 20):
        s = 0.5 * i
        p, q = st.interpolate(s), st.interpolate(s + 0.05)
        l = math.hypot(q.x - p.x, q.y - p.y)
        off = STEPS_W / 2 + 0.5                         # (the stones stand before the line, up to the treads' ends)
        z = max(STEPS_Z[0], step_z(s) - STEP_DOWN)
        up_ = max(53.2, step_z(s) + 0.45)
        out.append((p.x + (q.y - p.y) / l * off, p.y - (q.x - p.x) / l * off, z, z + (up_ - z) * (1.0 - _ease((s - 6.0) / 3.2))))
    return out


def slope_h(x, y, z, rim, line, cum, st):
    """The ground (해발) at (x, y) about the wall behind the yard and the steps, over z, the ground without them"""
    q = Point(x, y)
    s, d, side = _side(line, q)
    if d < 4.0:
        lo, hi = float(np.interp(s, cum, [r[2] for r in rim])), float(np.interp(s, cum, [r[3] for r in rim]))
        w = (1.0 - _ease((d - 1.2) / 2.6)) * _ease(s / 2.0)
        z += ((lo if side > 0 else hi) - z) * w
    s, d, side = _side(st, q)
    hw = STEPS_W / 2 + 0.1
    if side < 0 and 0.0 < s and hw < d < STEPS_W / 2 + 0.5:       # (up to the stones on their right)
        return max(STEPS_Z[0], step_z(s) - STEP_DOWN)
    if d < 5.0 and (side > 0 or d <= hw) and (0.0 < s or d < 1.6):
        # (under every tread; from the head on level with it)
        t = STEPS_Z[1] - 0.06 if s > RISERS[-1] + 0.03 else max(STEPS_Z[0], step_z(s) - STEP_DOWN) if s > 0.0 else STEPS_Z[0]
        if d <= hw + 0.15:
            z = t
        else:                                            # (their north side: the bank down to the valley)
            z = max(z, t - (d - hw - 0.15) * 1.1) if s > 0.0 else z + (t - z) * (1.0 - _ease((d - hw) / 0.8))
    return z


def pond_grade(Hn, X, Y, step=5.0, half=800.0):
    """The pond, sunk under the yard: the nodes of every 5 m cell the pond reaches into go down to its floor, and
    the yard round it is a deck over those cells at the ground's own surface as it was (build_campus.py dwb_deck),
    cut to the pond's outline.  Returns the nodes pulled down, the deck's cells, its outline, its surface (work datum)
    and a summary"""
    pond = pond_poly()
    H0 = Hn.copy()
    down = set()
    for j in range(X.shape[0] - 1):
        for i in range(X.shape[1] - 1):
            if abs(X[j, i] - 172.0) > 30.0 or abs(Y[j, i] - 282.0) > 30.0:
                continue
            if shapely.geometry.box(X[j, i], Y[j, i], X[j, i] + step, Y[j, i] + step).intersects(pond):
                down |= {(j, i), (j, i + 1), (j + 1, i), (j + 1, i + 1)}
    # the wall behind the yard and the steps: the nodes of the cells they shape go down under the deck too
    rim = rim_line()
    rl, st = LineString([r[:2] for r in rim]), LineString(STEPS97)
    cum = [0.0]
    for a, b in zip(rim, rim[1:]):
        cum.append(cum[-1] + math.dist(a[:2], b[:2]))
    works = unary_union([rl.buffer(3.8), st.buffer(5.0)])
    wdown = {}
    for j, i in zip(*np.nonzero((abs(X - 187.0) < 35.0) & (abs(Y - 277.0) < 25.0))):
        if works.intersects(shapely.geometry.box(X[j, i], Y[j, i], X[j, i] + step, Y[j, i] + step)) and X[j, i] >= 165.0:
            for n_ in ((j, i), (j, i + 1), (j + 1, i), (j + 1, i + 1)):
                if n_ not in down and X[n_] > 165.0:
                    wdown[n_] = min(float(H0[n_]), min((r[2] + float(datum.tilt(r[0], r[1])) for r in rim
                                                       if math.dist(r[:2], (X[n_], Y[n_])) < 7.5), default=1e9)) - 0.9
    down |= set(wdown)
    cells = set()
    for j, i in down:
        cells |= {(j - 1, i - 1), (j - 1, i), (j, i - 1), (j, i)}
    # (one ring of cells more, away from the road: the terrain's normals at the first ring's outer nodes lean towards the
    # nodes pulled down, and the cells beyond them were drawn darker, a straight seam across the ground)
    cells |= {(j + a, i + b) for j, i in cells for a in (-1, 0, 1) for b in (-1, 0, 1) if X[0, i + b] >= 165.0}
    for j, i in down:
        Hn[j, i] = wdown.get((j, i), POND_Z - POND_DEPTH + float(datum.tilt(X[j, i], Y[j, i])))
    poly = unary_union([shapely.geometry.box(X[j, i], Y[j, i], X[j, i] + step, Y[j, i] + step) for j, i in cells]).difference(pond)

    # the brook's last metres down to the pipes' upper mouths, which the 5 m nodes cannot hold beside the path: a
    # trench in the deck along LINE's end (the profile within TRENCH m of it, a slope beyond), up to the path's edge
    ls = LineString(LINE)
    fl = np.array(CULVERT['flow'])
    at = np.array(CULVERT['at'])
    ac = np.array((-fl[1], fl[0]))
    cut = CULVERT['path'] / 2 + 0.09                     # (the deck breaks here, under the upper headwall's top)
    # a slit along the break: no triangle of the deck runs from the path's edge down into the trench
    a_ = CULVERT['w_up'] / 2 - 0.05
    poly = poly.difference(Polygon([tuple(at - fl * (cut + o_) + ac * s_) for o_, s_ in ((-0.04, -a_), (0.04, -a_), (0.04, a_), (-0.04, a_))]))
    # (and one along the wall's foot and the steps' right edge: the ground stands up there at once, behind the stones)
    poly = poly.difference(shapely.ops.substring(rl, 0.6, rl.length - 0.6).buffer(0.03, cap_style='flat'))
    path = LineString(PATH97)
    ps, pz = zip(*PATH_Z)

    def hfun(x, y):
        fx, fy = (x + half) / step, (y + half) / step
        i, j = min(int(fx), H0.shape[1] - 2), min(int(fy), H0.shape[0] - 2)
        a, b = fx - i, fy - j
        z = float(H0[j, i] * (1 - a) * (1 - b) + H0[j, i + 1] * a * (1 - b) + H0[j + 1, i] * (1 - a) * b + H0[j + 1, i + 1] * a * b)
        q = Point(x, y)
        if works.contains(q):
            z = slope_h(x, y, z - float(datum.tilt(x, y)), rim, rl, cum, st) + float(datum.tilt(x, y))
        d = path.distance(q)
        if d < 2.4 and st.distance(q) > 1.0:                                      # (the path over the pipes: level across)
            w = min(1.0, (2.4 - d) / 0.8)
            z += (float(np.interp(path.project(q), ps, pz)) + float(datum.tilt(x, y)) - z) * w * w * (3 - 2 * w)
        if (x - at[0]) * fl[0] + (y - at[1]) * fl[1] < -cut:
            # (at the mouths the trench runs square to their wall, though LINE comes to it askew: else its south slope ran on
            # past the wall's end, a dark triangle beside it)
            d = ls.distance(q)
            o = -((x - at[0]) * fl[0] + (y - at[1]) * fl[1]) - cut
            d = max(d, abs((x - at[0]) * ac[0] + (y - at[1]) * ac[1]) * (1.0 - _ease((o - 0.8) / 1.6)))
            if d < TRENCH + 2.5:
                s = ls.project(q)
                t = min(1.0, max(0.0, (s - ls.length + MOUTH_RUN) / (MOUTH_RUN - 0.8)))
                z = min(z, profile(s) - MOUTH_DROP * t * t * (3 - 2 * t) + max(0.0, d - TRENCH) * 1.7 + float(datum.tilt(x, y)))
        return z
    lips = [hfun(x, y) - float(datum.tilt(x, y)) for x, y in POND]
    return down, cells, poly, hfun, dict(nodes=len(down), cells=len(cells), deck=round(poly.area, 1), pond=round(pond.area, 1),
                                         rim=(round(min(lips), 2), round(max(lips), 2)), water=POND_Z)


def yard_poly(walks=()):
    """the bare yard round the pond and the earth walks out of it, in one (the pond itself and the paved walks' lines out
    of it: walks, [(points, width)])"""
    earth = [LineString(l) for l in EARTH97]
    y = Polygon(YARD).buffer(0)
    for pts, w in walks:
        if not any(l.buffer(0.2).contains(LineString(pts)) for l in earth):
            y = y.difference(LineString(pts).buffer(w / 2 + 0.6))
    cut = [shapely.ops.substring(l, WALK_W / 2, l.length - WALK_W / 2) for l in earth]       # (short of the paved walks they meet)
    return unary_union([y] + [l.buffer(WALK_W / 2 + 0.1, cap_style='flat') for l in cut]).difference(pond_poly().buffer(0.05))


def walk_repath(paths):
    """The walk's entry in a list of paths ({kind, w, pts}) on the 1996 line between OSM's points (218.7, 280.9) and
    (296.5, 313.8), and the two walks that met it on to it.  Returns how many entries were changed"""
    n = 0
    a, b = WALK_OLD[0], WALK_OLD[-1]
    for p in paths:
        pts = [tuple(q[:2]) for q in p['pts']]
        if p.get('kind') not in ('footway', 'path', 'steps'):
            continue
        if a in pts and b in pts and (235.8, 293.4) in pts:
            i, j = pts.index(a), pts.index(b)
            mid = [list(q) for q in (WALK97 if i < j else WALK97[::-1])]
            i, j = min(i, j), max(i, j)
            p['pts'] = [list(q) for q in p['pts'][:i]] + mid + [list(q) for q in p['pts'][j + 1:]]
            n += 1
        elif pts[0] in WALK_JOINS or pts[-1] in WALK_JOINS:
            k = 0 if pts[0] in WALK_JOINS else len(pts) - 1
            p['pts'] = [list(q) for q in p['pts']]
            p['pts'][k] = list(WALK_JOINS[pts[k]])
            n += 1
        elif (184.9, 290.5) in pts and (194.0, 279.1) in pts:       # the walk down from the north: on to the path over the pipes
            i, j = sorted((pts.index((184.9, 290.5)), pts.index((194.0, 279.1))))
            mid = PATH97 if pts.index((184.9, 290.5)) < pts.index((194.0, 279.1)) else PATH97[::-1]
            p['pts'] = [list(q) for q in p['pts'][:i]] + [list(q) for q in mid] + [list(q) for q in p['pts'][j + 1:]]
            n += 1
        elif p.get('kind') == 'steps' and set(pts) == {(194.0, 279.1), (199.5, 279.8)}:      # the steps: at the path's end
            p['w'] = STEPS_W
            p['pts'] = [list(q) for q in (STEPS97[::-1] if pts[0] == (199.5, 279.8) else STEPS97)]
            n += 1
        elif (199.5, 279.8) in (pts[0], pts[-1]) and (206.7, 275.8) in pts:                  # the walk on from their head
            k = 0 if pts[0] == (199.5, 279.8) else len(pts)
            p['pts'] = [list(q) for q in p['pts']]
            p['pts'].insert(k, list(STEPS97[-1]))
            n += 1
    return n


def walk_strips():
    """(OSM's paving off the 1996 walk and the walks at the pond, to be taken up; the lines to pave: [(points, width)])"""
    lines = [(WALK97, WALK_W)] + [([a, b], WALK_W) for a, b in WALK_JOINS.items()] + [(pts, w) for _, w, pts in FOOT_NEW]
    new = unary_union([LineString(pts).buffer(w / 2 + 0.1) for pts, w in lines])
    old = unary_union([LineString(WALK_OLD).buffer(WALK_W / 2 + 0.6, cap_style='flat')] +
                      [LineString(pts).buffer(1.5 + 0.6, cap_style='flat') for pts in FOOT_OLD]).difference(new)
    return old, lines


def clear(items, pad=0.4):
    """List items ([kind, x, y, ...]) standing on the 1996 walk step off it across its nearer edge, and those in the
    pond out past its rim, in their places in the list.  Returns those moved (kind, x, y before)"""
    moved = []
    for it in items:
        if it[0] in ('zelkova',) and math.dist(it[1:3], TREE97[0]) < 0.3:
            moved.append((it[0], it[1], it[2]))
            it[1], it[2] = TREE97[1]
    for zone_p, off in ((LineString(WALK97).buffer(WALK_W / 2), pad + 0.5), (pond_poly(), 1.2)):
        zone = zone_p.buffer(pad)
        edge = zone_p.buffer(off).exterior
        for it in items:
            q = Point(it[1], it[2])
            if not zone.contains(q):
                continue
            p = edge.interpolate(edge.project(q))
            moved.append((it[0], it[1], it[2]))
            it[1], it[2] = round(p.x, 2), round(p.y, 2)
    return moved


def decals_follow(decals):
    """The pavement's stains and cracks that lay on OSM's walk ([kind, x, y, ...]) on to the 1996 line, in their places
    in the list.  Returns how many were moved"""
    old, new = LineString(WALK_OLD), LineString(WALK97)
    n = 0
    for d in decals:
        q = Point(d[1], d[2])
        if old.distance(q) < WALK_W / 2 + 0.3 and new.distance(q) > WALK_W / 2 - 0.5:
            p = new.interpolate(new.project(q))
            d[1], d[2] = round(p.x, 2), round(p.y, 2)
            n += 1
    return n


def data(paths):
    """for campus.json: the line, the sizes, where the game's walks cross it (arc lengths: stepping stones), the path
    over the pipes and the pond.  No absolute heights: blender/landmarks.py
    stream() reads the ground, and rim's and steps' are over the pond's water"""
    ls = LineString(LINE)
    fords = []
    for p in paths:
        if p.get('kind') not in ('footway', 'path') or len(p['pts']) < 2:
            continue
        x = LineString(p['pts']).intersection(ls)
        for g in getattr(x, 'geoms', [x]):
            if g.geom_type == 'Point':
                s = ls.project(g)
                if SPRING_LEN + 1.0 < s < ls.length - 4.0 and all(abs(s - f) > 4.0 for f in fords):
                    fords.append(round(s, 1))
    return dict(pts=[list(q) for q in LINE], half=HALF, pool=SPRING, pool_len=SPRING_LEN, fords=sorted(fords),
                culvert=dict(CULVERT, at=list(CULVERT['at']), flow=list(CULVERT['flow']),
                             rails={k: list(v) for k, v in CULVERT['rails'].items()}),
                pond=dict(poly=[list(q) for q in POND], depth=POND_DEPTH), 
                rim=[[round(x, 3), round(y, 3), round(a - POND_Z, 3), round(b - POND_Z, 3)] for x, y, a, b in rim_line()],
                steps=dict(pts=[list(q) for q in STEPS97], at=list(RISERS), w=STEPS_W, foot=round(STEPS_Z[0] - POND_Z, 3), head=round(STEPS_Z[1] - POND_Z, 3)))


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
