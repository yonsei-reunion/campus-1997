"""제1공학관 안뜰과 그 남쪽 땅, 공학원 공사장의 땅을 1997년 7월 항공사진 원본 스캔의 높이로 (#189 · #151).
tools/build_campus.py 가 부른다. 근거와 측정한 값은 reference/고증/3.8_제1공학관.md 「안뜰과 남쪽 땅」 · 4.4.

    eng97.north_grade(Hn, X, Y, FIXED, halls, fill)   # 제2공학관 북쪽 길 · 공학관 사이 윗단 (grade 바로 앞)
    eng97.grade(Hn, X, Y, FIXED, halls, fill, site_o, site_rot, pit, slab)   # 땅 (저장 바로 앞, 심기가 끝난 뒤)
    eng97.deck_parts(G, gx, step)        # 서쪽 옹벽 윗단의 데크가 덮을 칸과 그 평면
    eng97.walls(low, up)                 # 옹벽의 줄 [x, y, 발치, 윗단 땅]
    eng97.outline(eng97.NORTH_1997)      # 제1공학관 세 동(EAST_1997 · SOUTH_1997 · NORTH_1997)의 1997년 외곽, 게임 좌표로
    eng97.north_paved()                  # 제2공학관 북쪽 길 · 공학관 사이 윗단 · 골목의 포장
    eng97.move_off(trees, shrubs, props) # 안뜰 건물 자리의 나무는 1997년에 나무가 있던 곳으로(목록 제자리), 관목 · 소품은 뺌
    eng97.south_paint()                  # 제3공학관 남쪽: 걷어 낼 것, 맨땅, 테라스의 포장 (3.8 「제3공학관 남쪽」)
    eng97.garden_paint()                 # 남쪽 동 남동쪽 정원: 잔디, 대각선 길
    eng97.south_walks(paths)             # 그 자리의 뒷날 보행로 · 진입로를 빼고 정원의 대각선 길을 넣음
    eng97.move_off_south(trees, shrubs, props)   # 제3공학관 남쪽의 나무는 정원의 나무 자리로(목록 제자리), 관목 · 소품은 뺌
    eng97.s3_floor(base)                 # 제3공학관: 테라스에서 지붕까지 여섯 층 (levels, fh)
    eng97.ng_paved() · ng_lawn() · ng_paths() · ng_plant(trees, shrubs)   # 현관 북쪽 정원 (3.8.3)

What the scans (26/16 · 26/15 · 27/17, each pair by itself, 1.5 - 3 m windows) and the 2006 survey have:
- The three wings stand on one nearly level platform: the court between them 27.9 m (north alley) to 27.2 m (south
  alley and the west lot's south end; the survey's spot (-197.7, -242.5) 26.0 m), the lane west of the south wing and
  the yard between its two arms 27.1 - 27.4 m, the garden south-east of it 27.5 - 28.1 m, the service road south of
  it 27.2 m, climbing west of the wings to 30.8 m.  The game's ground climbed west across it from 28 m to 32.0 m.
- The "lawn in a bright kerb" in the court (#151) is a one-storey hall's flat roof: its parapet 33.5 m (north, south
  and west edges in three frames within 0.15 m on that plane, 1.3 - 5 m apart on the ground's), the roof 33.1 m, a
  raised strip along its middle 34.7 m, a small porch on its north side; the Kakao skyview of 2008 and 2010 has the
  same roof.  HALL_UV: its outline on the parapet's plane.
- West of the lot a retaining wall, its bright coping at 33.5 m (three frames within 0.15 m), the ground behind it
  31.8 - 32.4 m (제3공학관's terrace): the wall's face 5 - 6 m over the lot.  The 5 m grid cannot hold it: the nodes
  just behind it go down to the lot's level and a deck carries the upper ground to the wall (deck_parts; drawn with
  the wall by blender/landmarks/eng.py eng_hall).
- 공학원's building site: its ground 27.8 - 28.3 m all across (the row along its north hoarding, the slab on its west
  side), the deck in the pit 24.3 - 25.1 m; the game had the site climbing west to 32.1 m and the pit at 28.1 m.
- North of the lot the wall runs on (공학관 사이, between the north block and 제2공학관's upper ground) to v 72: its
  bright line at u -39.7 on the plane 33.2 m (26/16 · 26/15 within 0.05 m, v 33 - 60), a dark planted strip behind it,
  the lane under it level with the court's north alley and the yard (27.6 - 28.6 m), the upper ground behind it 32.0 m
  along the wall (v -21 .. 38), up a ramp to 34.1 m by v 50, where 제2공학관's north road meets it.  The road north of
  제2공학관 falls from 37.0 m (the 2006 · 2024 survey's spot at its west end, 37.15 · 37.18 m) to 34.1 m: the game had
  it and the gap's upper ground 1.4 - 2.7 m higher (the 2006 · 2024 35 m contours across it agree).  The north block's
  west wing ends 2.1 m east of OSM's face (u -28.6) and 2.3 m north of it (v 60.0; the middle wing v 60.4), where the
  cars parked along the lane and nose in to the north wall have it (four frames on the roof's plane, within 0.3 m).
- The three blocks (#201): the 2006 survey's outline fits every roof edge of the 1997 scans once moved u +1.47,
  v -0.78 (the survey's frame against the scans' block here); the faces read on their own above agree with it within
  0.5 m.  EAST_1997 · SOUTH_1997 · NORTH_1997 are that outline.

- 제3공학관 남쪽 (the third round; 26/16 · 26/15 alone reach it): the hall's roof deck 54.5 m (two rows of points along
  it), where the game's five storeys ended at 52.4 m.  South of it a terrace, its tile-paved east part (u -65.5 .. -43,
  v -61.3 .. -42.5) at 31.0 m; a flight 16 m wide (u -92 .. -76) climbs from the yard at v -64.5 to the hall's door
  under a canopy (32.8 m at v -61, 35.3 m at v -55), stepped planters either side, a raised lawn west of it (its kerb
  32.5 - 32.8 m), sunk courts between: only the tile deck's level and the ground round it go into the game.  The yard
  west and south of the hall and the track along it are level at 31.3 - 31.5 m west of u -78 (the game 32.5 - 33.0 m),
  the track falling east to 28.1 m at u -30; bare earth all of it, no tree.  Along 공학원's north hoarding a bench
  3 - 4 m wide at 28.3 - 28.6 m, the yard's edge over it a retaining wall with a bright cap at the yard's own height
  (31.0 - 31.3 m on the cap's plane, the two frames within 0.05 m; v -81.9 .. -82.6 west of u -81, v -77 .. -79.6 east
  of it): 2.9 m at its west end, where a ramp comes down to the bench, nothing by u -40.
- The garden south-east of the south wing (26/16 · 27/17): a lawn u 26.8 .. 51.2, v -58.3 .. -32.6 with trees, one walk
  2 m wide across it from its north-east corner to its south-west one.
- The north block's west court (between its west and middle wings): level with the yard's south road and the lane
  (27.5 - 27.8 m, nine points; sheds and stores on it), where the game had a lawn climbing to 33 m.

All heights written here are above sea level (해발); CTRL is the one table of absolute heights, each taken up to
the working datum the ground is laid on at its own place (datum.up3: tools/datum.py).  Nothing here draws from build_campus.py's `rng`.
"""
import math

import numpy as np
import datum
import shapely
from scipy.interpolate import LinearNDInterpolator, NearestNDInterpolator
from scipy.ndimage import binary_dilation
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import nearest_points, unary_union

# the wings' frame: o, u east-south-east along the wings, v north-north-east
O, ANG = (-163.0, -238.0), math.radians(-15.4)
_C, _S = math.cos(ANG), math.sin(ANG)
HALL_ID = 990070
HALL_UV = (-22.9, 31.3, -12.1, 14.9)        # the low hall in the court: u0, u1, v0, v1 (the parapet's outer edge)
HALL_TOP = 6.1                              # its parapet over the lowest ground at its foot (33.5 m over 27.32 - 27.82 m)
HALL_ROOF = -0.45                           # the roof's deck under the parapet's top
MONITOR_UV = (-18.3, 29.5, -1.0, 4.3, 1.2)  # the raised strip along the roof: u0, u1, v0, v1, its top over the parapet's
PORCH_UV = (0.2, 5.0, 14.9, 19.6, 3.2)      # the porch on the north side: u0, u1, v0, v1, height
# the retaining wall west of the lot (the coping's line; the upper ground west of it): two runs, (u, v) and the top
# over the upper ground (the coping 1.2 m over it where the scans have it; none along 제3공학관's own wall)
NORTH_END_U, NORTH_BANK_V = -43.5, 75.2     # (the coping's return; the bank's deck north to the grid's cells' edge)
NORTH_PATH = [(-47.0, 73.6), (-44.0, 73.4), (-41.0, 74.8), (-38.5, 76.6), (-36.0, 78.2)]     # (the footpath, u v; width 1.4)
# The wall's details (reference/고증/3.8 「서쪽 옹벽의 세부」, 2026-11-17), on the coping's plane of the 1997 scans 26/16 ·
# 27/17 and the leaf-off 1996 26/16 (33.2 m), and on the terrace's of 26/16 · 26/15 · 1998 26/16 (31.4 m):
# - BAY: at v 0 the coping bows out east over v -2.1 .. 3.6, 1.55 - 2.0 m at its apex, the planted strip's ground inside
#   it (no flight): its middle v, half its chord, how far it bows out
# - PLANTER: south of 제3공학관's south face the wall over the lot is the east side of the terrace's long planter, its
#   rims bright on the terrace's plane: u -43.2 .. -38.9 (two years within 0.2 m), v -62.2 .. -43.8, a cross rim at
#   v -56; on the lot's line (u -38.9), not 2 m west of it on the deck's edge (u -40.9) as the game had it.  PLANTER_TOP:
#   its soil over the tile deck's level (S3_DECK_Z); the strip between the hall's south-east corner and its north rim
#   paved at the deck's level
BAY = (0.75, 2.85, 1.75)
PLANTER_UV, PLANTER_CROSS_V, PLANTER_TOP = (-43.2, -38.9, -62.2, -43.8), -56.0, 0.4


def bay_line(n=10):
    """the bay's coping line (u, v), north to south"""
    vc, h, b = BAY
    r = (h * h + b * b) / (2 * b)
    cu = -38.88 + b - r
    a = math.asin(h / r)
    return [(round(cu + r * math.cos(t), 3), round(vc + r * math.sin(t), 3)) for t in np.linspace(a, -a, n + 1)]


# 제3공학관's east face on the wall's line (S3_1997 below): just outside it, its north-east and south-east corners
S3_EAST_U, S3_NE_V, S3_SE_V = -37.95, -22.6, -39.9
WALL_RUNS = [(1.2, [(-38.85, 30.0), (-38.88, BAY[0] + BAY[1])]),
             (1.2, bay_line(), (0.8, 0.0), 'bay'),
             (1.2, [(-38.88, BAY[0] - BAY[1]), (-38.9, S3_NE_V)]),
             # (up to 제3공학관's north-east corner, whose east face is the wall on from there: the hall stood 2.7 m west of it, and
             # one fell to the lot through the gap)
             (0.05, [(-38.9, S3_NE_V), (S3_EAST_U, S3_NE_V), (S3_EAST_U, S3_SE_V)]),
             # (the planter's east side and the paved strip north of it: their top over the deck's level)
             (1.2, [(S3_EAST_U, S3_SE_V), (-38.9, S3_SE_V)], (0.0, 0.8), 'deck'),
             (1.2, [(-38.9, S3_SE_V), (PLANTER_UV[1], PLANTER_UV[2])], (0.8, 0.0), 'deck'),
             # (공학관 사이: the wall on north of the lot to the yard; its top in the scans is about level with the planted
             # strip behind it, the parapet is the game's, as the lot's; at its north end a return west along the deck's
             # edge, its low side north: (du, dv) of the low side)
             (1.2, [(-39.7, 72.0), (-39.7, 31.0), (-38.85, 30.0)]),
             # (its north end, 2026-11-17: the 1996-12 and 1997-07 scans have the coping turn west at v 71.5 for the
             # planted strip's width, to u -43.5, and north of it a wooded bank with a footpath down to the yard; the
             # deck carries that bank, NORTH_BANK, over the grid's cells round the nodes pulled down behind the wall,
             # and the wall's toe runs on north along the bank's foot to the cells' edge, flush with it)
             (1.2, [(NORTH_END_U, 72.0), (-39.7, 72.0)], (0.0, 0.8)),
             (0.05, [(-39.7, 72.0), (-39.7, NORTH_BANK_V)], (0.8, 0.0)),
             # (and at the deck's south end, over the service road south of the wings: 제3공학관's terrace edge)
             (1.2, [(PLANTER_UV[1], PLANTER_UV[2]), (-52.0, PLANTER_UV[2])], (0.0, -0.8))]
# (제3공학관 남쪽: the wall along the yard's south edge over the bench, STEP_LINE below: added after it)
WALL_UP = 8.0                               # (how far behind the wall a node may be pulled down)
GAP_N = 72.0                                # (the wall's north end, its return: the deck behind it ends there)
# the lane under it: from the court's north alley (v 30) to the yard (v 66; west_ground.LOT_Z there), 해발 (the scans
# have the lane, the alley and the yard on one level: 27.6 - 28.6 m)
LANE_V, LANE_Z = (30.0, 66.0), (27.9, 28.0)
# the north block's west wing in 1997 (its roof's edges on the roof's plane): the west face, the north ends
NB_ID, NB_WEST_U, NB_NORTH_V, NB_MID_NORTH_V = 1451926793, -28.6, 60.0, 60.4
# The three blocks in 1997 (#201, reference/고증/3.8.1): the 2006 survey's outline of the hall
# (1:5000 「서울078」: before the 2007 storey and the 2014 - 2015 wings) moved onto the 1997 scans' roofs, u +1.47 m,
# v -0.78 m (26/15 · 26/16 · 27/17 on the roofs' plane 47.6 m 해발, within 0.1 m of each other, turned under 0.1°),
# split where the game splits the hall: the east wing (blender/landmarks/eng.py engineering), the south block and the north
# block, each up to the east wing's west face.  OSM had them 1.5 - 2 m west, the north block's south face 3.2 m south
EAST_1997 = [(35.32, -29.52), (34.52, 33.78), (49.67, 33.87), (50.4, -29.33)]
SOUTH_1997 = [(-27.43, -57.13), (-27.43, -21.51), (22.38, -20.84), (22.44, -26.12), (35.28, -25.94), (35.32, -29.52),
              (22.19, -29.69), (22.49, -56.42), (7.56, -56.6), (7.49, -33.76), (8.21, -33.76), (8.2, -30.99), (3.97, -31.01),
              (3.97, -30.16), (-12.11, -30.08), (-12.3, -56.94)]
NORTH_1997 = [(34.56, 30.44), (21.49, 30.26), (21.56, 24.92), (-28.11, 24.23), (-28.55, 59.8), (-13.66, 59.99), (-13.32, 33.1),
              (3.13, 33.34), (3.11, 34.46), (7.65, 34.52), (7.61, 37.46), (6.51, 37.44), (6.41, 59.9), (21.58, 59.99), (21.7, 33.71),
              (34.52, 33.78)]
# the two blocks' doors as first put (on OSM's outlines), on the same faces of the 1997 ones: the north block's on the
# north face of its link to the east wing, the south block's on the south face of its link
NB_DOOR_UV, SW_DOOR_UV = (27.35, 33.74), (28.0, -29.61)
# 제2공학관 북쪽 길 (the road north of 제2공학관, its two rows of cars, from the 체육관 junction at its west end to the gap):
# level across from the hall's north face to v 62, its height along u (해발): the scans' pair 26/16 · 26/15 on the
# aisle (v 47 - 56, 2 m windows, medians), the survey's spot at the west end
NROAD_V = (38.85, 62.0)
NROAD_U = [(-152.0, 37.0), (-140.0, 36.8), (-125.0, 36.7), (-110.0, 36.1), (-100.0, 36.0), (-95.0, 35.7), (-88.0, 35.1),
           (-80.0, 34.9), (-70.0, 34.6), (-62.0, 34.3), (-54.8, 34.1)]
# the gap's upper ground behind the wall (u -48.5 to the wall from v -22, the gap's width from v 40): along v, 해발;
# west of u -48.5 at its south end (the foot of 제2공학관's east face) no lower than GAP_FOOT
GAP_UP_V = [(-22.0, 32.3), (0.0, 32.2), (38.0, 32.1), (41.0, 32.7), (44.0, 33.5), (47.0, 33.8), (50.0, 34.0), (53.0, 34.1),
            (76.0, 34.1)]
GAP_W, GAP_FOOT = -54.8, 33.6
BYEOLDONG = 324328471                       # (별동연구동, north of the road: its floor on the road at its door)
SOUTH_WING, SITE_DROP = 1451926787, 3.0     # (the south wing; the pit under the site's ground)
BOX = Polygon([(-330, -420), (-90, -420), (-90, -180), (-330, -180)])
# The 1997 ground (x, y, z 해발): the court's alleys and the west lot, the lane west of the south wing and the yard
# between its arms, the garden south-east of it, the service road south of the wings (west to east), the site's north
# row and its ground
CTRL = datum.up3([
    (-190.3, -201.4, 27.89), (-184.5, -203.0, 27.86), (-192.9, -211.1, 27.78), (-182.3, -214.0, 27.73), (-167.9, -218.0, 27.72),
    (-148.6, -223.3, 27.63), (-126.4, -229.4, 27.48), (-196.1, -222.7, 27.62), (-185.5, -225.6, 27.58), (-131.2, -246.8, 27.44),
    (-201.3, -241.6, 27.45), (-190.7, -244.5, 27.35), (-202.5, -245.8, 27.36), (-182.2, -251.4, 27.32), (-158.1, -258.0, 27.31),
    (-136.0, -264.1, 27.41), (-205.7, -257.4, 27.36), (-211.0, -276.6, 27.39), (-213.9, -287.2, 27.53), (-178.8, -280.3, 27.48),
    (-182.3, -292.9, 27.38), (-134.0, -283.3, 27.9), (-125.4, -289.8, 27.82), (-137.7, -296.8, 27.8), (-148.9, -300.0, 27.77),
    (-130.2, -307.2, 27.39), (-208.7, -290.8, 27.56), (-179.7, -298.7, 27.38), (-155.6, -305.4, 27.42), (-131.5, -312.0, 27.31),
    (-266.4, -282.1, 31.44), (-258.7, -284.2, 31.3), (-243.3, -288.5, 30.43), (-235.6, -290.6, 30.1), (-224.0, -293.8, 29.25),
    (-220.2, -294.9, 29.13), (-216.3, -295.9, 28.61), (-212.4, -297.0, 28.09), (-200.9, -300.2, 27.74), (-181.6, -305.5, 27.4),
    (-162.3, -310.8, 27.27), (-143.0, -316.1, 27.18), (-127.6, -320.4, 27.31), (-281.1, -292.2, 28.84), (-257.7, -297.6, 28.53),
    (-226.5, -304.8, 28.39), (-203.1, -310.2, 27.98), (-179.7, -315.6, 28.07), (-156.3, -321.0, 27.76), (-144.6, -323.6, 27.21),
    (-291.0, -335.0, 28.8), (-259.8, -342.2, 28.55), (-213.0, -353.0, 28.24), (-166.2, -363.8, 27.92), (-298.6, -368.2, 28.92),
    (-267.4, -375.4, 28.67), (-220.7, -386.2, 28.36), (-173.9, -397.0, 28.04),
])
# where the trees of the court go (the scans' own trees: the clump in the lot's south-west corner, the garden south-east
# of the south wing), (u, v)
TREE_SPOTS = [(-33.0, -13.5), (-36.5, -18.5), (-31.5, -19.5), (33.0, -36.5), (41.0, -34.8), (36.5, -39.5), (49.2, -41.2),
              (48.5, -52.0), (37.5, -54.5)]


# 제3공학관 남쪽 (the third round).  The ground south and west of the hall along u (해발 at (u, v -72)): the yard, level
# west of u -78, and the track along it falling east to the service road south of the wings (CTRL's, east of u -30)
S3 = 224955691
E2 = 256932940                              # (제2공학관)
YARD_U = [(-135.0, 31.4), (-75.0, 31.4), (-72.0, 31.3), (-69.0, 31.0), (-66.0, 30.6), (-63.0, 30.55), (-60.0, 30.3),
          (-57.0, 30.2), (-54.0, 30.0), (-51.0, 29.9), (-48.0, 29.6), (-45.0, 29.5), (-42.0, 29.35), (-39.0, 29.1),
          (-36.0, 28.6), (-33.0, 28.4), (-30.0, 28.1)]
S3_WEST_U, S3_END_U = -133.0, -125.5        # (the zone's west edge; the hall's west end: north of v -46 only east of it)
S3_DECK_Z = 31.0                            # the tile-paved terrace (해발 at (-232, -279)), east of u -76, north of v -61.3
S3_DECK_UV = (-76.0, -61.3)
S3_ROOF, S3_LEVELS = 54.6, 6                # the roof's deck (해발 at (-250, -260)); the storeys from the terrace up to it
# the retaining wall along the yard's south edge over the bench by 공학원's north hoarding: the cap's line (u, v), the
# bench's height along u (해발 at (u, the line's v - 2); level to its west end, its east end the track's own height), the
# wall's top over the yard (the scans' cap is about level with it: a cap, the walker kept off the edge by
# walkguard97), and how far north of the line the yard's nodes may go down to the bench (the deck over them)
# (its west end, #398: the cap bends south-west at (-284, -290.4) and runs on to the corner of the fence at the site's
# west edge, (-292.3, -292.8): the yard 31.3 m right up to it, the bench 29.0 m under it, no ramp.  The last 2.7 m, to the
# grid's line STEP_END_X, is the game's: the wall runs out in the bank there, S3_BANK, the scans' ground at its foot)
STEP_LINE = [(-112.5, -88.66), (-110.1, -87.1), (-108.7, -85.75), (-107.5, -85.05), (-105.1, -83.5), (-103.8, -82.9), (-100.0, -82.5), (-96.0, -82.1), (-93.0, -81.9), (-81.0, -81.9), (-79.5, -79.5), (-76.5, -77.9),
             (-72.0, -77.7), (-66.0, -77.2), (-55.0, -76.9), (-53.5, -77.6), (-51.0, -79.0), (-46.0, -79.6)]
STEP_END_X, STEP_CORNER_X = -295.0, -292.3
S3_BANK = (-295.0, -295.0, 30.1)            # (the bank's node of the grid: x, y, 해발)
S3_BANK_TOP = (-300.0, -290.0, 31.4)        # (... and the yard's last one at the bank's head; the scans 31.5 - 31.6 m)
STEP_LEAN = [(-300.0, -290.0), (-295.0, -285.0), (-290.0, -285.0)]     # (level cells by the wall's end whose normals lean to the nodes down there)
BENCH_U = [(-113.0, 29.0), (-107.0, 29.0), (-104.0, 29.3), (-98.0, 28.8), (-92.0, 28.6), (-82.0, 28.5), (-70.0, 28.3),
           (-50.0, 28.3), (-46.0, 28.4), (-42.0, 28.9), (-38.0, 28.95)]
STEP_TOP, STEP_DEEP = 0.15, 7.5
WALL_RUNS.append((STEP_TOP, STEP_LINE, (0.0, -0.8)))
# the garden south-east of the south wing: the lawn (u0, u1, v0, v1), the walk across it (its middle line, width),
# where the six trees from 제3공학관's terrace go (the scans' crowns, off the walk; the court's six: TREE_SPOTS)
GARDEN_UV = (26.8, 51.2, -58.3, -32.6)
GARDEN_WALK, GARDEN_WALK_W = [(28.2, -56.6), (50.9, -35.4)], 2.0
GARDEN_MORE = [(44.8, -36.2), (30.5, -47.5), (45.5, -45.5), (44.5, -50.0), (44.5, -56.3), (31.0, -57.0)]
# the north block's west court (between the west and the middle wing of NORTH_1997, open to the yard's south road): u0,
# u1, v0, v1, its ground (해발: nine points)
NB_COURT_UV, NB_COURT_Z = (-13.5, 6.45, 33.2, 60.0), 27.75
# the strip along the north block's north face (the cars' row nosed in to it, the yard's south road): one level with
# the yard west of the eagle (the scans of 1997-07, 1996-12 and 1998-10 each have the strip at v 58 - 68 and the yard's
# south part at v 75 - 97 within 0.15 m of each other, no slope between; reference/고증/3.8 「북쪽 동」), so the yard's
# level as the game has it (west_ground, at v NB_STRIP_V[1] + NB_STRIP_AT) carried south to the face, NB_STRIP_DZ under
# it at the face (v NB_STRIP_V[0]) and eased back to it by v NB_STRIP_V[1]
NB_STRIP_V, NB_STRIP_DZ, NB_STRIP_AT, NB_STRIP_IN = (64.0, 72.0), 0.15, 4.0, 3.0
# 제3공학관 남쪽, as the ground was first settled (tools/eng3south97.py lays the flight, the courts and the walled lawn over it at the end):
# the raised lawn west of the flight (in truth a wall round a lower lawn), the flight and the landing before the door, the hall's south face west and east of its porch, the
# hall's floor at the landing (해발; 32.8 - 33.0 m at its south end) and its door (u, the porch's middle)
S3_RAISED = [(-124.0, -40.4), (-92.0, -40.4), (-92.0, -64.0), (-103.0, -64.0), (-122.0, -49.4), (-124.0, -49.4)]
S3_PLAZA = [(-92.0, -40.4), (-76.0, -40.4), (-76.0, -64.5), (-92.0, -64.5)]
S3_FACE_V, S3_FLOOR = -40.2, 32.85

# 제2 · 제3공학관 as the scans have them (reference/고증/3.8.2 「두 건물의 외곽」, 2027-01-01): twins, 84.3 x 17.5 m, each read on its
# parapet's plane (63.7 · 55.7 m) in the four years' frames that do not see the face (within 0.2 m of each other), 0.6 - 0.8 degrees
# off the wings' frame.  OSM's outlines stood 2.7 - 3.9 m west and 1.2 - 1.8 m south of them, as the three blocks' (#201).
# Each long face bows out in its middle over 13 - 16 m (1.1 - 1.5 m at most), each end has a half-round stair


def _hall97(west, east, south, north, s_bow, n_bow, w_round, e_round):
    """the outline (u, v), counter-clockwise.  west, east: the end faces' u; south, north: (v at u0, slope, u0); bows: (u0, u1, out);
    rounds: (middle v, half the chord, out)"""
    at = lambda f, u: f[0] + f[1] * (u - f[2])

    def bow(f, b, sg, n=5):
        u0, u1, h = b
        c = (u1 - u0) / 2
        r = (c * c + h * h) / (2 * h)
        out = []
        for k in range(n + 1):
            t = -c + 2 * c * k / n
            u = u0 + c + t
            out.append((u, at(f, u) + sg * (math.sqrt(r * r - t * t) - (r - h))))
        return out

    def round_(u, b, sg, n=4):
        v, c, h = b
        r = (c * c + h * h) / (2 * h)
        return [(u + sg * (math.sqrt(r * r - t * t) - (r - h)), v + t) for t in (-c + 2 * c * k / n for k in range(n + 1))]
    return [(west, at(south, west))] + bow(south, s_bow, -1) + [(east, at(south, east))] + round_(east, e_round, 1) + \
        [(east, at(north, east))] + bow(north, n_bow, 1)[::-1] + [(west, at(north, west))] + round_(west, w_round, -1)[::-1]


E2_1997 = _hall97(-135.95, -51.65, (22.4, 0.0094, -114.0), (39.8, 0.0130, -115.0), (-93.5, -77.5, 1.1), (-94.6, -81.2, 1.5),
                  (30.05, 1.85, 1.05), (31.5, 1.85, 1.05))
S3_1997 = _hall97(-122.4, -38.1, (-40.75, 0.0146, -107.0), (-23.25, 0.0135, -104.5), (-92.4, -76.6, 1.13), (-90.2, -74.8, 1.35),
                  (-32.75, 1.95, 1.3), (-31.6, 1.95, 1.1))
# their storeys: seven of 3.8 m over the plaza up to 제2공학관's roof deck (62.6 m; the school's photo counts seven), one more under it
# down to the gardens; 제3공학관's five over the plaza (지상 5층) and the one under it at the south terrace
E2_ROOF, E2_LEVELS, E2_FH = 62.6, 8, 3.8
S3_FH = 3.72
# the doors, each in its bow's middle: 제2공학관's under the south porch, 제3공학관's over the south landing
E2_DOOR, S3_DOOR = (-85.5, 21.6), (-84.5, -41.5)
# what stands on the roofs (the same frames): u0, u1, v0, v1, height over the deck: the penthouse, the two end stairs, the skylights
E2_PENTS = [(-94.1, -81.0, 31.2, 40.2, 4.0), (-135.7, -131.5, 32.2, 39.3, 2.3), (-56.0, -51.9, 33.2, 40.3, 2.3), (-131.6, -127.2, 30.2, 32.8, 1.5),
            (-123.3, -114.6, 30.2, 32.8, 1.5), (-110.6, -101.9, 30.2, 33.7, 2.0), (-81.0, -72.6, 30.6, 34.4, 2.0), (-64.7, -56.0, 30.8, 34.6, 2.0)]
S3_PENTS = [(-89.0, -75.9, -32.0, -23.5, 4.2), (-122.1, -117.9, -31.0, -23.7, 3.1), (-42.8, -38.4, -29.8, -22.8, 3.1)] + \
    [(u - 3.0, u + 3.0, -34.0, -29.0, 1.85) for u in (-114.0, -105.8, -97.4, -63.2, -54.9, -46.7)]
# 공학원's north hoarding (the site's ring), the bench's south edge: (u, v)
HOARD = [(-99.5, -87.6), (-47.0, -85.4)]

# 제2 · 제3공학관 사이 (2026-11-17, reference/고증/3.8 「제2 · 제3공학관 사이」): the 1997 scans 26/16 · 26/15 resampled on the
# plaza's plane (35.5 m) and on a 2.5 m grid of heights (window 1.25 m, correlation over 0.7), and the school's own photo
# of 1994 - 1995 from the south wing (자료 R, reference/학교홈페이지/eng2.jpg): no lawn but a paved deck over the
# basement.  Its west part laid in rings round a glass dome, level at 36.0 m (40 points within 0.1 m); its east part in
# squares a step down, 35.1 m (34.5 m at its south end by 제3공학관), round a raised planter with a glass pyramid in it;
# a flight 7 m wide down east to the upper ground behind the wall (32.2 m) between stepped planters (OSM's steps there);
# along 제2공학관's south face two walled sunken gardens (tools/engyard97.py).  (u0, u1, v0, v1) in the wings' frame, heights 해발
PLAZA_RING_UV, PLAZA_RING_Z = (-105.3, -68.5, -13.0, 11.7), 36.0
PLAZA_SQ_UV = (-68.5, -53.5, -22.0, 11.7)
PLAZA_SQ_Z = [(-22.0, 34.5), (-17.0, 34.5), (-13.0, 35.1), (11.7, 35.1)]      # (along v)
PLAZA_DOME = (-85.15, 0.3, 4.4, 40.3)                    # its middle u, v, its radius, its top (해발)
PLAZA_PYRAMID = (-70.3, -57.3, -3.3, 4.0, -68.5, -60.3, -1.8, 2.5, 36.3)   # the planter, the glass, the planter's rim (해발)
PLAZA_FLIGHT = (-53.5, -47.0, -3.0, 4.0)                 # its head u, its foot u, v0, v1
# the upper ground between the plaza's east edge and the planted strip behind the wall, south of the gap's asphalt
# (north_paved): the scans' pale surface (26/16 on its plane, as bright as the plaza's squares, no tree) and the school's
# photo's grey deck; the game had a lawn with trees on it
UPPER_PAVE_UV = (-53.5, -42.3, -22.0, 38.85)
# (the 「podium」: misread, two sunken gardens stand there, tools/engyard97.py; only what the list of halls and the ground were settled on)
PODIUM_ID, PODIUM_UV, PODIUM_TOP, PODIUM_BASE = 990071, (-136.5, -56.0, 12.7, 22.5), 41.8, 35.1
# the bridge from 제2공학관's east end over the lane to the north block's west wing (26/16 · 27/17 · 26/15 and the
# school's photo): u0 (제2공학관's round stair), u1 (the north block's west face), v0, v1, its floor and
# its roof (해발; three pairs of the scans on its roof 43.6 - 44.2 m); one storey, a band of windows
BRIDGE = (-51.3, -28.6, 29.3, 32.5, 39.9, 43.9)
# the wall over the lot: a storey's face under the upper ground, white tile, a row of windows and a glazed door under
# the bay (the school's photo); along v, its bays' width
WALL_WINDOWS_V, WALL_BAY = (-18.0, 27.5), 3.6


def xy(u, v):
    return O[0] + u * _C - v * _S, O[1] + u * _S + v * _C


def uv(x, y):
    dx, dy = np.asarray(x, float) - O[0], np.asarray(y, float) - O[1]
    return dx * _C + dy * _S, -dx * _S + dy * _C


def poly(pts):
    return Polygon([xy(u, v) for u, v in pts])


def hall_poly():
    u0, u1, v0, v1 = HALL_UV
    return poly([(u0, v0), (u1, v0), (u1, v1), (u0, v1)])


def _west(v):
    """the wall's line: u of the lot's (and north of it the lane's) west edge at v"""
    v = np.asarray(v)
    return np.where(v > 30.5, -39.7, np.where(v > S3_NE_V, -38.9, -40.75))


def surface():
    """the 1997 ground: CTRL's triangles, the nearest point's height outside them"""
    p = np.array(CTRL)
    lin, near = LinearNDInterpolator(p[:, :2], p[:, 2]), NearestNDInterpolator(p[:, :2], p[:, 2])

    def f(x, y):
        z = lin(x, y)
        return np.where(np.isnan(z), near(x, y), z)
    return f


def north_z(U, V):
    """the 1997 upper ground at (u, v) (해발): 제2공학관's north road west of GAP_W, the gap's upper ground east of it"""
    road = np.interp(U, *zip(*NROAD_U))
    gap = np.interp(V, *zip(*GAP_UP_V))
    gap = np.where((U < -48.5) & (V >= 21.0), np.maximum(gap, GAP_FOOT), gap)
    return np.where(U <= GAP_W, road, gap)


def north_zone(U, V, X, Y, byeoldong):
    """the nodes north_grade sets: the road band (not 별동연구동), the gap's upper ground behind the wall (from the hall's
    north face north to the return), the strip along the wall's back south to the lot's south end"""
    road = (U >= NROAD_U[0][0]) & (U <= GAP_W) & (V >= NROAD_V[0]) & (V <= NROAD_V[1])
    road &= ~shapely.contains_xy(byeoldong.buffer(0.5), X, Y)
    gap = (U > GAP_W) & (U <= _west(V)) & (V >= 21.0) & (V <= GAP_N)
    strip = (U > -48.5) & (U <= _west(V)) & (V >= -22.0) & (V < 21.0)
    return road | gap | strip


def north_grade(Hn, X, Y, FIXED, halls, fill, byeoldong):
    """제2공학관 북쪽 길 and the gap's upper ground on the 1997 heights (north_z), before grade: the road band and the
    upper ground behind the wall over FIXED (west_ground.eagle_yard's lane reached behind the wall's line), the ground
    round them 15 m smoothed (fill) into what stays: not the halls' feet, not what is FIXED, not the lot's side of the
    wall.  halls: [(id, outline)]; byeoldong: 별동연구동's outline.  Returns the nodes set and a summary"""
    H0 = Hn.copy()
    U, V = uv(X, Y)
    zone = north_zone(U, V, X, Y, byeoldong)
    Hn[zone] = (north_z(U, V) + datum.tilt(X, Y))[zone]
    # (별동연구동: its floor goes down with the road before its door, so its feet with it, no higher than that)
    bc = byeoldong.centroid
    feet = shapely.contains_xy(byeoldong.buffer(1.5), X, Y) & ~zone
    zd = float(north_z(*uv(bc.x, bc.y))) + float(datum.tilt(bc.x, bc.y))
    Hn[feet] = np.minimum(Hn[feet], zd)
    zone |= feet
    hp = unary_union([p.buffer(1.0) for _, p in halls])
    lot = (U > _west(V)) & (V > -64.0) & (V < GAP_N + 6.0)
    ring = binary_dilation(zone, iterations=3) & ~zone & ~FIXED & ~lot & ~shapely.contains_xy(hp, X, Y)
    ring &= V >= 21.0                   # (south of 제2공학관's face, between it and 제3공학관, as it is: the scans' 34.5 - 36 m)
    if ring.any():
        fill(ring)
    d = Hn - H0
    return zone | ring, dict(nodes=int((np.abs(d) > 0.05).sum()), most=round(float(d.min()), 2), zone=int(zone.sum()),
                             ring=int(ring.sum()), road=round(float(d[zone].mean()), 2))


def upper(h0):
    """the upper ground behind the wall for the deck and the wall's top: north_z where north_grade set it (the strip
    along the wall's back, the gap's), right up to the wall's line (the grid's cells across that line would ease it
    down to the lot's side), h0(x, y) elsewhere"""
    def f(x, y):
        u_, v_ = (float(c) for c in uv(x, y))
        w_ = float(_west(v_))
        if v_ < S3_FACE_V and S3_WEST_U - 5.0 <= u_ <= w_ + 0.6:               # (제3공학관 남쪽: s3_grade's yard and deck,
            # its rim at the old edge too: the paved strip and the planter east of it are walked from the deck; past the
            # corner at the wall's west end down to the bank's own line)
            if x < STEP_CORNER_X and y < S3_BANK[1] + 5.0:
                zy = float(s3_z(u_, v_))
                zb = zy + (S3_BANK[2] - zy) * (S3_BANK[1] + 5.0 - y) / 5.0
                k = max(0.0, (x - STEP_END_X) / (STEP_CORNER_X - STEP_END_X))
                return zb + (zy - zb) * k + float(datum.tilt(x, y))
            return float(s3_z(u_, v_)) + float(datum.tilt(x, y))
        if u_ <= w_ + 0.05 and 21.0 <= v_ <= GAP_N and u_ > GAP_W:             # (the gap: all of it north_grade's)
            return float(north_z(u_, v_)) + float(datum.tilt(x, y))
        if u_ <= w_ + 0.05 and S3_NE_V <= v_ < 21.0 and u_ > -48.5:
            k = min(1.0, max(0.0, (u_ - (w_ - 5.0)) / 2.5))          # (the grid's own within a cell of the wall, eased)
            return h0(x, y) + k * (float(north_z(u_, v_)) + float(datum.tilt(x, y)) - h0(x, y))
        return h0(x, y)
    return f


def outline(uvs):
    """an outline given in the wings' frame (EAST_1997, SOUTH_1997, NORTH_1997) in game coordinates"""
    return [tuple(round(float(c), 2) for c in xy(u_, v_)) for u_, v_ in uvs]


def strip_lawn():
    """the planted strip behind the coping over the lot (the scans' dark band, u -42.3 .. -39.8, the bay in it) and the
    bay's mouth: lawn on the map, over OSM's later walk that ended at the bay"""
    return unary_union([poly([(-42.3, -22.0), (-38.85, -22.0), (-38.85, 30.0), (-42.3, 30.0)]),
                        poly([(-44.5, BAY[0] - BAY[1] - 1.0), (-38.85, BAY[0] - BAY[1] - 1.0), (-38.85, BAY[0] + BAY[1] + 1.0),
                              (-44.5, BAY[0] + BAY[1] + 1.0)])])


def north_path():
    """the footpath down the bank north of the wall's north end (bare earth): its line in game coordinates"""
    return LineString([xy(u, v) for u, v in NORTH_PATH])


def north_paved():
    """the 1997 asphalt here (the scans' pale surface with cars on it): the road band north of 제2공학관 (not 별동연구동's
    outline), the gap's upper ground up to the planted strip behind the wall, the lane under the wall"""
    road = poly([(NROAD_U[0][0], 39.3), (GAP_W, 39.3), (GAP_W, NROAD_V[1]), (NROAD_U[0][0], NROAD_V[1])])
    gap = poly([(GAP_W, 38.85), (-42.3, 38.85), (-42.3, GAP_N), (GAP_W, GAP_N)])
    lane = poly([(-39.6, 30.0), (NB_WEST_U, 30.0), (NB_WEST_U, GAP_N), (-39.6, GAP_N)])
    # (the dead-end alley along 별동연구동's east wall, between it and the kerb at the wood's edge, where a car stood:
    # 26/16 · 26/15, the same grey as the road; game coordinates.  Its ground is the grid's: reference/고증/2.10)
    alley = Polygon([(-246.6, -155.0), (-240.3, -155.0), (-240.0, -147.5), (-244.7, -147.5)])
    return [road, gap, lane, alley]


def grade(Hn, X, Y, FIXED, halls, fill, site_o, site_rot, pit, slab):
    """The platform, the service road south of it and the site on the 1997 ground; the pit SITE_DROP under the site's
    ground and the slab on it, level, as they were made; the nodes just behind the retaining wall down to the lot's
    level (the deck's); the ground round all of it smoothed (fill) into what stays.  halls: [(id, outline)];
    pit, slab: (u0, u1, v0, v1) in the site's frame.  Returns what the deck, the walls and the report ask."""
    H0 = Hn.copy()
    S = surface()(X, Y)
    U, V = uv(X, Y)
    c, s = math.cos(site_rot), math.sin(site_rot)
    US, VS = (X - site_o[0]) * c + (Y - site_o[1]) * s, -(X - site_o[0]) * s + (Y - site_o[1]) * c
    east = np.where(V > -30.6, 40.0, 50.0)
    top = np.where(U > 21.0, 30.5, 30.0)          # (5 - 6 m in under NORTH_1997's bar, up to its link east of it)
    yard = (V >= -64.0) & (V < top) & (U > _west(V)) & (U < east)
    road = (V < -64.0) & (V >= -74.5) & (U >= -88.0) & (U <= 56.0)
    site = (US >= -80.5) & (US <= 54.0) & (VS >= 6.0) & (VS <= 90.0)
    zone = yard | road | site
    Hn[zone] = S[zone]
    # the lane north of the lot under the wall, between it and the north block, up to the yard; the block's nodes 6 m
    # in from its west face with it, so that the row of cars along the face stands level (its floor stays: a plinth)
    lane = (V >= LANE_V[0]) & (V <= GAP_N) & (U > _west(V)) & (U < NB_WEST_U + 6.0)
    Hn[lane] = (np.interp(V, LANE_V, LANE_Z) + datum.tilt(X, Y))[lane]
    zone |= lane
    lv = {}
    for key, (u0, u1, v0, v1), dz in (('pit', pit, -SITE_DROP), ('slab', slab, 0.0)):
        m = (US >= u0) & (US <= u1) & (VS >= v0) & (VS <= v1)
        lv[key] = round(float(np.median(S[m])) + dz, 2)
        Hn[m] = lv[key]
        zone |= m
    # behind the wall: the upper nodes of every cell the lot reaches go down to the lot's level
    up = (U <= _west(V)) & (U > _west(V) - WALL_UP) & (V > -62.0) & (V < GAP_N)
    cell = zone[:-1, :-1] | zone[:-1, 1:] | zone[1:, :-1] | zone[1:, 1:]            # (cells with a node of the zone)
    touch = np.zeros(zone.shape, bool)
    touch[:-1, :-1] |= cell
    touch[:-1, 1:] |= cell
    touch[1:, :-1] |= cell
    touch[1:, 1:] |= cell
    pulled = up & touch & ~zone
    Hn[pulled] = S[pulled]
    # the ring: 15 m round the zone, but not the upper ground behind the wall, the halls' feet or what is fixed
    hp = unary_union([p.buffer(1.0) for _, p in halls])
    keep = shapely.contains_xy(hp, X, Y) | FIXED | ((U <= _west(V)) & (V > -64.0) & (V < GAP_N + 6.0))
    keep |= (VS < -2.0) & (US > -100.0) & (US < 110.0)          # (성산로's side of the site's south hoarding: gate_town's)
    ring = binary_dilation(zone, iterations=3) & ~zone & ~pulled & ~keep
    if ring.any():
        fill(ring)
    FIXED[zone | pulled] = True
    d = Hn - H0
    return dict(H0=H0, zone=zone, pulled=pulled, pit=lv['pit'], slab=lv['slab'], nodes=int((np.abs(d) > 0.05).sum()),
                most=float(d.min()), ring=int(ring.sum()), n_pulled=int(pulled.sum()))


def upper_poly():
    """the ground behind the wall (the deck's side of the line), north to the return at GAP_N and over it the bank as far
    as the cells round the pulled nodes reach (NORTH_BANK_V)"""
    return poly([(-39.7, NORTH_BANK_V + 6.0), (-39.7, 31.0), (-38.85, 30.0), (-38.9, S3_NE_V - 0.2), (-40.6, S3_NE_V - 0.2), (-40.6, S3_SE_V), (-40.9, -62.0),
                 (-60.0, -62.0), (-60.0, NORTH_BANK_V + 6.0)])


def step_poly():
    """the yard's side of the wall over the bench (제3공학관 남쪽), as deep as the nodes s3_grade pulls down and a cell"""
    d = STEP_DEEP + 5.5
    # (its west side on the grid's line: a cell left open there fell to the bench beside the deck's end)
    return Polygon([xy(u, v) for u, v in STEP_LINE + [(STEP_LINE[-1][0], STEP_LINE[-1][1] + d), (-104.0, -82.6 + d)]] +
                   [(STEP_END_X, S3_BANK[1] + 15.0), (STEP_END_X, S3_BANK[1] + 10.0), (STEP_END_X - 5.0, S3_BANK[1] + 10.0),
                    (STEP_END_X - 5.0, S3_BANK[1] + 5.0), (STEP_END_X, S3_BANK[1] + 5.0), xy(*STEP_LINE[0])])


def deck_side():
    """where a deck may lie: behind the west wall (upper_poly), and north of the wall over the bench (step_poly)"""
    return upper_poly().union(step_poly())


def deck_parts(G, gx, step):
    """the cells with a node pulled down behind the wall, and the part of them behind the wall: build_campus.py's
    dwb_deck lays the upper ground over it"""
    jj, ii = np.nonzero(G['pulled'])
    n = len(gx) - 1
    cells = {(j + a, i + b) for j, i in zip(jj, ii) for a in (-1, 0) for b in (-1, 0) if 0 <= j + a < n and 0 <= i + b < n}
    # (and every cell across the wall's line: one whose nodes behind the wall all lie north of the return at GAP_N
    # was left out, a hole down to the lane's level by the deck's north-east corner)
    side = deck_side()
    band = LineString([xy(u, v) for u, v in ((-39.7, GAP_N), (-39.7, 31.0), (-38.85, 30.0), (-38.9, S3_NE_V), (-40.6, S3_NE_V),
                                             (-40.6, S3_SE_V), (-40.9, -62.0))]).buffer(2.0).intersection(upper_poly())
    band = band.union(LineString([xy(u, v) for u, v in STEP_LINE]).buffer(2.0).intersection(step_poly()))
    x0, y0, x1, y1 = band.bounds
    for j in range(max(0, int((y0 - gx[0]) // step)), min(n, int((y1 - gx[0]) // step) + 1)):
        for i in range(max(0, int((x0 - gx[0]) // step)), min(n, int((x1 - gx[0]) // step) + 1)):
            if box(gx[i], gx[j], gx[i] + step, gx[j] + step).intersection(band).area > 0.05:
                cells.add((j, i))
    # (and the level cells by the wall's west end: they showed lighter than the deck beside them)
    cells |= {(int(round((y - gx[0]) / step)), int(round((x - gx[0]) / step))) for x, y in STEP_LEAN}
    # (their neighbours wholly off the deck's side, the lane's and north of the return, count as the deck's for dwb_deck:
    # along an edge shared with a cell that is not, it takes the ground's height, here the lane's or the bank's, not
    # the upper ground's; they get no triangles.  Not west of the wall's end, where the deck runs out on the ground
    # itself: 2.5 cm over it, its skirt showed as a dark line)
    up_ = side
    for j, i in list(cells):
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                q = (j + a, i + b)
                if gx[q[1]] < STEP_END_X - 0.1 and S3_BANK[1] - 5.1 < gx[q[0]] < S3_BANK[1] + 20.0:
                    continue
                if q not in cells and 0 <= q[0] < n and 0 <= q[1] < n and \
                        box(gx[q[1]], gx[q[0]], gx[q[1]] + step, gx[q[0]] + step).intersection(up_).area < 0.05:
                    cells.add(q)
    area = unary_union([box(gx[i], gx[j], gx[i] + step, gx[j] + step) for j, i in cells]).intersection(side)
    area = unary_union([g for g in getattr(area, 'geoms', [area]) if g.geom_type == 'Polygon' and g.area > 0.05])
    return cells, area


def walls(low, up):
    """the retaining wall's runs for blender/landmarks/kit.py _wall_run: [top over the upper ground, [[x, y, foot, the upper
    ground], ...]] every metre; low(x, y), up(x, y): the ground as saved, the ground as it was"""
    out = []
    for run in WALL_RUNS:
        top, pts = run[:2]
        du, dv = run[2] if len(run) > 2 else (0.8, 0.0)
        kind = run[3] if len(run) > 3 else None
        ls = LineString([xy(u, v) for u, v in pts])
        n = max(1, int(round(ls.length)))
        row = []
        for k in range(n + 1):
            q = ls.interpolate(k / n, normalized=True)
            u_, v_ = uv(q.x, q.y)
            e, w = xy(float(u_) + du, float(v_) + dv), xy(float(u_) - du, float(v_) - dv)
            if kind == 'bay':                       # (the upper ground at the straight line's back)
                w = xy(-39.7, float(v_))
            elif kind == 'deck':                    # (the tile deck's level on the deck behind the old edge)
                w = xy(-41.8, max(min(float(v_) - 1.0, -42.0), -61.0))
            row.append([round(q.x, 2), round(q.y, 2), round(float(low(*e)) - 0.5, 2), round(float(up(*w)), 2)])
        out.append([top, row])
    return out


def bay_top(up):
    """the bay's ground (the planted strip's, at the straight line's back): its outline [x, y, z] (z working datum)"""
    ring = bay_line() + [(-38.88, BAY[0] - BAY[1])]
    return [[round(float(c), 2) for c in xy(u, v)] + [round(float(up(*xy(-39.7, v))), 3)] for u, v in ring]


def planter(up):
    """the terrace's planter and the paved strip north of it: [outline [x, y], top z], the cross rim's ends, the strip's
    outline and z (z working datum; up(x, y): the deck's ground)"""
    u0, u1, v0, v1 = PLANTER_UV
    zd = float(up(*xy(-41.8, -52.0)))
    box = [[round(float(c), 2) for c in xy(u, v)] for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
    strip = [[round(float(c), 2) for c in xy(u, v)] for u, v in ((-40.9, v1), (u1, v1), (u1, S3_SE_V), (-40.9, S3_SE_V))]
    cross = [[round(float(c), 2) for c in xy(u, PLANTER_CROSS_V)] for u in (u0, u1)]
    return dict(box=box, top=round(zd + PLANTER_TOP, 3), deck=round(zd, 3), cross=cross, strip=strip)


def move_off_north(trees, shrubs, props):
    """what the planting put on north_paved: trees step aside to the nearest edge (in their places in the list), shrubs
    and props go.  Returns (trees moved, shrubs out, props out)"""
    zone = unary_union(north_paved()).buffer(0.6)
    n0 = (len(shrubs), len(props))
    shrubs[:] = [s for s in shrubs if not zone.contains(Point(s[1], s[2]))]
    props[:] = [p for p in props if not zone.contains(Point(p[1], p[2]))]
    edge = zone.buffer(1.0).boundary
    moved = []
    for t in trees:
        if zone.contains(Point(t[1], t[2])):
            q = nearest_points(edge, Point(t[1], t[2]))[0]
            moved.append((t[0], t[1], t[2], round(q.x, 2), round(q.y, 2)))
            t[1], t[2] = round(q.x, 2), round(q.y, 2)
    return moved, n0[0] - len(shrubs), n0[1] - len(props)


def move_off(trees, shrubs, props):
    """what stood where the hall is: the trees go, each in its place in the list, to where the scans have trees
    (TREE_SPOTS, the nearest free one); shrubs and props go.  A tree in the lot's drive by the hall's corner too."""
    zone = hall_poly().buffer(3.0)
    spots = [xy(u, v) for u, v in TREE_SPOTS]
    moved = []
    for t in trees:
        if zone.contains(Point(t[1], t[2])) and spots:
            q = min(spots, key=lambda q_: math.hypot(q_[0] - t[1], q_[1] - t[2]))
            spots.remove(q)
            moved.append((t[0], t[1], t[2]))
            t[1], t[2] = round(q[0], 2), round(q[1], 2)
    n0 = (len(shrubs), len(props))
    hz = hall_poly().buffer(1.5)
    shrubs[:] = [s for s in shrubs if not hz.contains(Point(s[1], s[2]))]
    props[:] = [p for p in props if not hz.contains(Point(p[1], p[2]))]
    return moved, n0[0] - len(shrubs), n0[1] - len(props)


# ----------------------------------------------------------------------------------------- 제3공학관 남쪽 (the third round)
def step_v(U):
    """the wall's line over the bench: its v at u"""
    return np.interp(U, *zip(*STEP_LINE))


def bench_z(U):
    """the bench along 공학원's north hoarding (해발) at u"""
    return np.interp(U, *zip(*BENCH_U))


def s3_z(U, V):
    """the 1997 ground south and west of 제3공학관 (해발): the yard and the track along it (YARD_U along u), the tile deck"""
    yard = np.interp(U, *zip(*YARD_U))
    return np.where((U >= S3_DECK_UV[0]) & (V >= S3_DECK_UV[1]), S3_DECK_Z, yard)


def _hoard_v(U):
    return np.where(U < HOARD[0][0], -90.0, np.interp(U, *zip(*HOARD)))


def s3_region():
    """the ground s3_grade lays (the hall, the raised lawn and the landing taken out by the caller): from the hall's west
    end to the lane west of the south wing, the hall's south face down to the wall over the bench, the bench to the
    hoarding"""
    south = [(-46.0, -79.6), (-46.0, -85.4)] + [(u, float(_hoard_v(u))) for u in (-60.0, -80.0, -99.5)] + \
        [(-113.5, -86.0), (S3_WEST_U, -86.0)]       # (south of it west_ground.site_edges' band, and the yard as it is)
    return poly([(S3_WEST_U, S3_FACE_V), (-40.9, S3_FACE_V), (-40.9, -64.0), (-46.0, -64.0)] + south)


def s3_grade(Hn, X, Y, FIXED, G, hall, fill, avoid):
    """제3공학관 남쪽, after grade (the planting has read the ground as it was): the yard west and south of the hall and the
    track along it on the 1997 heights (s3_z), the tile deck at S3_DECK_Z, the bench along 공학원's hoarding (bench_z);
    the yard's nodes in the cells across the wall over the bench down to the bench (deck_parts lays the yard over them);
    the raised lawn and the landing before the door as they are; the ground round it smoothed (fill) into what stays.
    hall: 제3공학관's outline.  G: grade's (zone and pulled grow).  avoid: nodes another block keeps (the site's west band)"""
    H0 = Hn.copy()
    U, V = uv(X, Y)
    T = datum.tilt(X, Y)
    keep = shapely.contains_xy(poly(S3_RAISED), X, Y) | shapely.contains_xy(poly(S3_PLAZA), X, Y) | G['pulled'] | avoid
    inr = shapely.contains_xy(s3_region(), X, Y) & ~keep
    inh = shapely.contains_xy(hall, X, Y)
    sv = step_v(U)
    wall = (U >= STEP_LINE[0][0]) & (U <= STEP_LINE[-1][0])
    bench = inr & (U >= BENCH_U[0][0]) & (U <= STEP_LINE[-1][0]) & (V < np.where(wall, sv, -82.6)) & (V > _hoard_v(U) - 1.0)
    yard = inr & ~bench & ~inh
    Hn[yard] = (s3_z(U, V) + T)[yard]
    Hn[bench] = (bench_z(U) + T)[bench]
    # (under the hall within a cell of its south face: the deck's level east of the landing, so that the ground meets
    # the face level)
    under = inh & (V < S3_FACE_V + 5.5) & (U >= S3_DECK_UV[0]) & (U <= -40.9) & ~keep
    Hn[under] = (S3_DECK_Z + T)[under]
    zone = yard | bench | under
    # (the bank the wall's west end runs out in: a node of the site's west band, and the yard's at its head)
    bank = np.zeros(zone.shape, bool)
    for x, y, z in (S3_BANK, S3_BANK_TOP):
        m = (np.abs(X - x) < 0.1) & (np.abs(Y - y) < 0.1)
        Hn[m] = z + T[m]
        bank |= m
    # the wall over the bench: the yard's nodes in a cell with a bench node, within STEP_DEEP of the line, go down (at
    # its west end the low nodes are the site's west band's, outside the region)
    low = bench | (wall & (U < -102.0) & (V < sv) & (V > sv - 7.0))
    cell = low[:-1, :-1] | low[:-1, 1:] | low[1:, :-1] | low[1:, 1:]
    touch = np.zeros(bench.shape, bool)
    touch[:-1, :-1] |= cell
    touch[:-1, 1:] |= cell
    touch[1:, :-1] |= cell
    touch[1:, 1:] |= cell
    pulled = yard & wall & touch & (V >= sv) & (V < sv + STEP_DEEP)
    Hn[pulled] = (bench_z(U) + T)[pulled]
    # the ring: 15 m round it, not the raised lawn, the landing, the hall, the other halls' feet or what is fixed
    ring = binary_dilation(zone, iterations=3) & ~zone & ~keep & ~inh & ~FIXED & ~bank
    if ring.any():
        fill(ring)
    FIXED[zone] = True
    G['zone'] = G['zone'] | zone
    G['pulled'] = G['pulled'] | pulled
    d = Hn - H0
    return dict(nodes=int((np.abs(d) > 0.05).sum()), most=round(float(d.min()), 2), up=round(float(d.max()), 2),
                yard=int(yard.sum()), bench=int(bench.sum()), pulled=int(pulled.sum()), ring=int(ring.sum()))


def nb_grade(Hn, X, Y, FIXED, nb):
    """the north block's west court at its 1997 ground (NB_COURT_Z: the game had a lawn climbing to 33 m in it), the
    nodes under the wings within a cell of it with it; the strip along the block's north face on the level of the yard
    west of the eagle as the game has it (NB_STRIP_*).  nb: the block's outline"""
    H0 = Hn.copy()
    U, V = uv(X, Y)
    T = datum.tilt(X, Y)
    u0, u1, v0, v1 = NB_COURT_UV
    court = (U >= u0 - 5.0) & (U <= u1 + 5.0) & (V >= v0 - 5.0) & (V <= v1)
    court &= shapely.contains_xy(nb.buffer(0.5), X, Y) | shapely.contains_xy(poly([(u0, v0), (u1, v0), (u1, v1), (u0, v1)]), X, Y)
    court &= (U > NB_WEST_U + 6.0)                  # (the lane's, west of it: grade)
    Hn[court] = NB_COURT_Z + T[court]
    # (and the nodes under the block within a cell of its north face, which eagle_yard left at its old floor, 29.1 m: the
    # cars nosed in to the face stood on their cells, 8 - 10 degrees up)
    north = (V > v1 - NB_STRIP_IN) & (V <= NB_STRIP_V[1]) & (U > NB_WEST_U + 6.0) & (U < 21.0) & ~court
    from scipy.ndimage import map_coordinates
    gx, gy = X[0, :], Y[:, 0]
    st = gx[1] - gx[0]
    yx, yy = xy(U, np.full(U.shape, NB_STRIP_V[1] + NB_STRIP_AT))
    zy = map_coordinates(H0 - T, [(yy - gy[0]) / st, (yx - gx[0]) / st], order=1, mode='nearest')   # (the yard, 해발)
    zn = zy - NB_STRIP_DZ * np.clip((NB_STRIP_V[1] - V) / (NB_STRIP_V[1] - NB_STRIP_V[0]), 0.0, 1.0)
    Hn[north] = (zn + T)[north]
    FIXED[court | north] = True
    d = Hn - H0
    return dict(court=int(court.sum()), north=int(north.sum()), most=round(float(d.min()), 2))


def s3_paint():
    """제3공학관 남쪽 in 1997: bare earth all round (the yard, the track, the bench), the tile deck and the landing paved;
    and the area to clear first (OSM's later lawn, walks and asphalt there).  Returns (clear, bare, paved)"""
    deck = poly([(S3_DECK_UV[0], S3_FACE_V), (-40.9, S3_FACE_V), (-40.9, S3_DECK_UV[1]), (S3_DECK_UV[0], S3_DECK_UV[1])])
    plaza = poly(S3_PLAZA)
    region = s3_region()
    # (cut through the region's north edge under the hall, so that the bare ground has no hole: _ypaint draws outlines)
    cut = unary_union([deck, plaza, poly(S3_RAISED), poly([(-124.0, -41.0), (-40.9, -41.0), (-40.9, -39.5), (-124.0, -39.5)])])
    bare = region.difference(cut)
    assert all(not g.interiors for g in getattr(bare, 'geoms', [bare])), 's3_paint: a hole'
    return region, bare, deck.union(plaza)


def garden():
    """the garden south-east of the south wing: its lawn and the walk across it"""
    u0, u1, v0, v1 = GARDEN_UV
    return poly([(u0, v0), (u1, v0), (u1, v1), (u0, v1)]), [xy(u, v) for u, v in GARDEN_WALK]


def south_walks(paths):
    """the map's walks: the later ones across the yard south of 제3공학관 and across the garden out (OSM's paths there:
    the terrace's walks and flights, the garden's; the drives down into 공학원's site across the wall), the walk across
    the garden in (the flight to the hall's door stays).  Returns (out, in)"""
    lawn, walk = garden()
    clear = s3_region().union(poly(S3_RAISED)).buffer(0.5)
    wall = LineString([xy(u, v) for u, v in STEP_LINE])
    n0 = len(paths)
    keep = []
    for p in paths:
        if p['kind'] == 'service' and len(p['pts']) > 1 and LineString([q[:2] for q in p['pts']]).crosses(wall):
            continue
        if p['kind'] in ('footway', 'path', 'steps', 'pedestrian') and len(p['pts']) > 1:
            ls = LineString([q[:2] for q in p['pts']])
            if clear.contains(ls) or lawn.buffer(0.3).contains(ls):
                continue
            if lawn.buffer(-1.0).intersection(ls).length > 1.0:          # (one crossing the lawn: cut where it does)
                parts = ls.difference(lawn.buffer(-0.5))
                for g in getattr(parts, 'geoms', [parts]):
                    if g.length > 1.0:
                        keep.append({**p, 'pts': [[round(x, 2), round(y, 2)] for x, y in g.coords]})
                continue
        keep.append(p)
    paths[:] = keep
    w = dict(kind='footway', w=GARDEN_WALK_W, pts=[[round(x, 2), round(y, 2)] for x, y in walk])
    paths.append(w)
    return n0 - len(paths) + 1, 1


def move_off_south(trees, shrubs, props):
    """what the planting put on the yard, the terrace and the landing south of 제3공학관 (bare earth and paving in the
    scans, no tree): trees go, each in its place in the list, to the garden's crowns (GARDEN_MORE, the nearest free one);
    shrubs and props go.  On the garden's lawn the motorbikes of photo A (its depth along the view is loose) stand at
    its east edge, on the paving.  Returns (trees moved, shrubs out, props out, motorbikes moved)"""
    zone = s3_region().union(poly(S3_RAISED)).union(poly(S3_PLAZA))
    spots = [xy(u, v) for u, v in GARDEN_MORE]
    moved = []
    for t in trees:
        if zone.contains(Point(t[1], t[2])) and spots:
            q = min(spots, key=lambda q_: math.hypot(q_[0] - t[1], q_[1] - t[2]))
            spots.remove(q)
            moved.append((t[0], t[1], t[2]))
            t[1], t[2] = round(q[0], 2), round(q[1], 2)
    n0 = (len(shrubs), len(props))
    shrubs[:] = [s for s in shrubs if not zone.contains(Point(s[1], s[2]))]
    props[:] = [p for p in props if not zone.contains(Point(p[1], p[2]))]
    lawn, _ = garden()
    mb = 0
    # (the moved ones stand across the lawn's edge, fronts to the west as the rest of the row, side by side: along
    # the edge they are 0.78 m apart, a scooter's bars 0.70 m wide, so each keeps only a part of its own turn)
    bikes = [p for p in props if p[0] == 'motorbike']
    head = sum(p[3] for p in bikes) / max(1, len(bikes))
    west = math.atan2(-_S, -_C)                         # (the frame's -u)
    for p in bikes:
        if lawn.buffer(0.4).contains(Point(p[1], p[2])):
            u_, v_ = (float(c) for c in uv(p[1], p[2]))
            p[1], p[2] = (round(c, 2) for c in xy(GARDEN_UV[1] + 0.9, v_))
            p[3] = round(west + 0.3 * (p[3] - head), 3)
            mb += 1
        else:
            # (the rest, along the island's kerb east of the lane: 0.7 m forward, off the kerb and its grass, which a
            # scooter standing across the row had its rear half over)
            p[1], p[2] = round(p[1] + 0.7 * math.cos(p[3]), 2), round(p[2] + 0.7 * math.sin(p[3]), 2)
    return moved, n0[0] - len(shrubs), n0[1] - len(props), mb


def s3_hall(b):
    """제3공학관 as the scans have it: its roof's deck at S3_ROOF, a floor on the plaza's level (PLAZA_RING_Z), five storeys over it
    (지상 5층 in the record) and one under it.  b: its campus.json entry (work-datum heights)"""
    return _storeys(b, S3_ROOF, S3_LEVELS, S3_FH)


def _storeys(b, roof, levels, fh):
    c = Polygon(outline(E2_1997 if b['id'] == E2 else S3_1997)).centroid
    base = round(float(datum.up(c.x, c.y, roof - levels * fh)), 3)
    b.update(base=base, levels=levels, fh=fh, height=round(levels * fh + 1.2, 2))
    return base, fh


def late_halls(b):
    """제2 · 제3공학관 once their 1997 outlines are in (build_campus.py LATE_FOOTPRINT_1997): their storeys, the door in the south bow's
    middle and what stands on the roof (blender/generic.py `pents`: its own clutter still draws as before)"""
    first = b['id'] == E2
    _storeys(b, *((E2_ROOF, E2_LEVELS, E2_FH) if first else (S3_ROOF, S3_LEVELS, S3_FH)))
    tilt = math.atan(0.0112 if first else 0.014)
    b['entry'] = dict(p=[round(float(c), 2) for c in xy(*(E2_DOOR if first else S3_DOOR))], n=[round(_S, 4), round(-_C, 4)], canopy=0.05)     # (each under its porch: no slab of its own)
    b['entry']['floor'] = 1                         # (the plaza's storey: 제3공학관's south door is at the head of its flight, tools/eng3south97.py)
    if first:                                       # (its walls and windows from the school's photo: blender/eng2hall.py)
        b.update(facade='eng2', wall='tile_white', plain=True)
    b['pents'] = []
    for u0, u1, v0, v1, h in (E2_PENTS if first else S3_PENTS):
        x, y = xy((u0 + u1) / 2, (v0 + v1) / 2)
        b['pents'].append([round(float(x), 2), round(float(y), 2), round(u1 - u0, 2), round(v1 - v0, 2), round(ANG + tilt, 4), h])


# ----------------------------------------------------------------------------- 제2 · 제3공학관 사이 (the seventh round)
def plaza_z(U, V):
    """the 1997 plaza between 제2 · 제3공학관 (해발): the ring-paved west part, the square-paved east part a step down"""
    sq = np.interp(V, *zip(*PLAZA_SQ_Z))
    return np.where(np.asarray(U) <= PLAZA_RING_UV[1], PLAZA_RING_Z, sq)


def plaza_poly():
    """the plaza's outline in game coordinates (both parts)"""
    a, b = PLAZA_RING_UV, PLAZA_SQ_UV
    return poly([(a[0], a[2]), (a[1], a[2]), (b[0], b[2]), (b[1], b[2]), (b[1], b[3]), (a[0], a[3])])


def podium_poly():
    u0, u1, v0, v1 = PODIUM_UV
    return poly([(u0, v0), (u1, v0), (u1, v1), (u0, v1)])


def drop_podium(halls, ghosts):
    """the podium's halls out of the list, a ghost making each one's draws at its place (blender/build.py generic_halls)"""
    n = 0
    for k in range(len(halls) - 1, -1, -1):
        if halls[k]['id'] in (PODIUM_ID, PODIUM_ID + 1):
            assert all(g['at'] not in (k, k + 1) or g['id'] == PODIUM_ID + 1 for g in ghosts), k
            for g in ghosts:
                g['at'] -= g['at'] > k
            ghosts.insert(0, {**{k_: v_ for k_, v_ in halls.pop(k).items() if k_ != 'entry'}, 'at': k})    # (the first of them before the second)
            n += 1
    return n


def upper_paved():
    """the upper ground behind the wall south of the gap's asphalt, paved (UPPER_PAVE_UV)"""
    u0, u1, v0, v1 = UPPER_PAVE_UV
    return poly([(u0, v0), (u1, v0), (u1, v1), (u0, v1)])


def plaza_grade(Hn, X, Y, FIXED, halls, fill):
    """the plaza on the scans' heights (plaza_z), and under the podium the east part's level; the ground round it (two
    cells) smoothed (fill) into what stays: not the halls' feet, not what is fixed, not the strip behind the wall
    (north_grade's).  Before grade, so that the deck's upper ground (grade's H0) has it.  halls: [(id, outline)]"""
    H0 = Hn.copy()
    U, V = uv(X, Y)
    T = datum.tilt(X, Y)
    hp = unary_union([p.buffer(1.0) for _, p in halls])
    feet = shapely.contains_xy(hp, X, Y)
    zone = shapely.contains_xy(plaza_poly(), X, Y) & ~FIXED & ~feet
    Hn[zone] = (plaza_z(U, V) + T)[zone]
    pod = shapely.contains_xy(podium_poly(), X, Y) & ~FIXED & ~zone
    Hn[pod] = (PODIUM_BASE + T)[pod]
    zone |= pod
    strip = (U > -48.5) & (V >= -22.0) & (V < 21.0)
    ring = binary_dilation(zone, iterations=2) & ~zone & ~FIXED & ~feet & ~strip
    if ring.any():
        fill(ring)
    FIXED[zone | ring] = True
    d = Hn - H0
    return dict(nodes=int(zone.sum()), ring=int(ring.sum()), up=round(float(d.max()), 2), most=round(float(d.min()), 2))


def plaza_walks(paths):
    """OSM's later walks across the plaza out (cut where they leave it); the flight down east to the upper ground in,
    on the scans' line (OSM's steps there go).  Returns (out, in)"""
    clear = plaza_poly().buffer(0.5)
    u0, u1, v0, v1 = PLAZA_FLIGHT
    fl = LineString([xy(u0 - 1.0, (v0 + v1) / 2), xy(u1, (v0 + v1) / 2)])
    n0 = len(paths)
    keep = []
    for p in paths:
        if p['kind'] in ('footway', 'path', 'steps', 'pedestrian') and len(p['pts']) > 1:
            ls = LineString([q[:2] for q in p['pts']])
            if p['kind'] == 'steps' and ls.distance(fl) < 4.0:
                continue
            if clear.intersects(ls):
                parts = ls.difference(clear)
                for g in getattr(parts, 'geoms', [parts]):
                    if g.length > 2.0:
                        keep.append({**p, 'pts': [[round(x, 2), round(y, 2)] for x, y in g.coords]})
                continue
        keep.append(p)
    paths[:] = keep
    paths.append(dict(kind='steps', w=round(v1 - v0, 1), pts=[[round(c, 2) for c in q] for q in fl.coords]))
    return n0 + 1 - len(paths), 1


def move_off_plaza(trees, shrubs, props):
    """what the planting put on the plaza, under the podium and on the paved upper ground behind the wall (paving in
    the scans, no tree): trees, shrubs and props
    step aside to the plaza's nearest edge outside it, each in its place in its list.  Returns what moved"""
    zone = plaza_poly().union(podium_poly()).union(upper_paved())
    edge = zone.buffer(2.0).boundary
    moved = []
    for lst, r in ((trees, 1.0), (shrubs, 0.5), (props, 0.5)):
        n = 0
        for t in lst:
            if zone.buffer(r).contains(Point(t[1], t[2])):
                q = nearest_points(edge, Point(t[1], t[2]))[0]
                t[1], t[2] = round(q.x, 2), round(q.y, 2)
                n += 1
        moved.append(n)
    return moved


def plaza_colliders():
    """the dome's curb and the pyramid's planter keep the walker off (game coordinates)"""
    cu, cv, r, _ = PLAZA_DOME
    dome = Point(*xy(cu, cv)).buffer(r + 0.3, 8)
    p = PLAZA_PYRAMID
    pyr = poly([(p[0], p[2]), (p[1], p[2]), (p[1], p[3]), (p[0], p[3])])
    return [[[round(x, 2), round(y, 2)] for x, y in g.exterior.coords[:-1]] for g in (dome, pyr)]


def plaza_parts():
    """what blender/landmarks/eng.py eng_hall draws on and by the plaza (z working datum): the dome, the pyramid's planter,
    the flight down east (its treads), the bridge to the north block, the windows in the wall over the lot"""
    def T(u, v, z):
        return round(float(datum.up(*xy(u, v), z)), 3)
    cu, cv, r, top = PLAZA_DOME
    p = PLAZA_PYRAMID
    pc = ((p[0] + p[1]) / 2, (p[2] + p[3]) / 2)
    out = dict(dome=[round(float(c), 2) for c in xy(cu, cv)] + [r, T(cu, cv, PLAZA_RING_Z), T(cu, cv, top)],
               pyramid=dict(rim=outline([(p[0], p[2]), (p[1], p[2]), (p[1], p[3]), (p[0], p[3])]),
                            glass=outline([(p[4], p[6]), (p[5], p[6]), (p[5], p[7]), (p[4], p[7])]),
                            z=T(*pc, float(plaza_z(p[1], 0.0))), top=T(*pc, p[8])))
    # the flight: risers from the plaza's level at its head down to the upper ground's at its foot
    u0, u1, v0, v1 = PLAZA_FLIGHT
    vm = (v0 + v1) / 2
    zh, zf = float(plaza_z(u0, vm)), float(north_z(np.array(u1 + 1.0), np.array(vm)))
    n = max(2, int(round((zh - zf) / 0.16)))
    run = (u1 - u0) / n
    treads = []
    for k in range(n):
        ua, ub = u0 + k * run, u0 + (k + 1) * run
        treads.append(dict(q=outline([(ua, v0), (ub, v0), (ub, v1), (ua, v1)]),
                           z=T((ua + ub) / 2, vm, zh - (k + 1) * (zh - zf) / n)))
    out['flight'] = dict(treads=treads)
    b = BRIDGE
    bc = ((b[0] + b[1]) / 2, (b[2] + b[3]) / 2)
    out['bridge'] = dict(q=outline([(b[0], b[2]), (b[1], b[2]), (b[1], b[3]), (b[0], b[3])]), z0=T(*bc, b[4]), z1=T(*bc, b[5]))
    # the windows in the wall over the lot (on its face on the lot's side): bays of WALL_BAY either side of the bay, none
    # where its curve meets the straight wall; in the bay's front, at its apex, its glazed door
    w0, w1 = WALL_WINDOWS_V
    wins = [dict(a=outline([(-38.88 + BAY[2] + 0.2, BAY[0] - 1.0)])[0], b=outline([(-38.88 + BAY[2] + 0.2, BAY[0] + 1.0)])[0],
                 door=True)]
    for v_edge, sg in ((BAY[0] - BAY[1] - 0.5, -1), (BAY[0] + BAY[1] + 0.5, 1)):
        k = 0
        while True:
            va, vb = sorted((v_edge + sg * (k * WALL_BAY + 0.45), v_edge + sg * ((k + 1) * WALL_BAY - 0.45)))
            if va < w0 or vb > w1:
                break
            wins.append(dict(a=outline([(-38.66, va)])[0], b=outline([(-38.66, vb)])[0], door=False))
            k += 1
    out['wall_windows'] = wins
    out['tile_runs'] = [0, 1, 2]                 # (WALL_RUNS: the lot's three runs, the bay between)
    return out


# ---------------------------------------------------------------------------
# 현관 북쪽 정원 (reference/고증/3.8.3_현관_북쪽_정원.md, 2026-11-22). Campus metres (x east, y north), not
# the court's frame: read off the 1996 winter · 1997-07 · 1998 · 1999 scans on the ground's plane (27.75 m).
#
# - Its west kerb x = -92.7 + 0.239 (y + 206.1) (six stations within 0.2 m of the line, ten frames within 0.3 - 0.5 m),
#   the south kerb y = -242.83 - 0.262 (x + 100.14) (+-0.2 m), the low hedge along its east side x = -77.7 +
#   0.244 (y + 246) (the game's hedge within 0.3 m).  The game's lawn ran 6.4 m further west (a 5 m band of paving before
#   the hall where the scans have 9 - 11 m, motorbikes and a lorry standing on it) and stopped 1 m short of the south kerb.
# - A foot-worn path 0.9 m wide from the west kerb south-south-east to the south kerb (four frames of 1997 and two of
#   1998 within 0.15 - 0.35 m; as bright as paving in summer, not to be told from the dry lawn in the 1996 winter
#   frames: taken as bare earth), and a branch north-east from its fork, lost under the crowns after 4 m.
# - The south half is planted in rows 4.5 - 5 m apart, parallel to the south kerb: clipped cones and domes (the dark
#   visual hull of the six winter frames a metre over the ground; heights by the shadows' tips where they are free), a
#   pine with a bare stem, a row of small round shrubs 2.5 m apart just inside the south kerb, a low hedge inside the
#   west kerb's south half (the roadview of 2010 - 2011 has it too).
# - The north half is under one closed canopy in July 1997 (7 - 8 m over the ground; the pairs' correlation under 0.6):
#   the trunks are only candidates, where the trunk's shadow of 1996-12-23 and that of 1996-11-28 start at one point
#   (within 0.1 - 0.4 m; the shadows 20 m long: trees 9 - 10 m high).  Their kind is not known: zelkovas here.
NG_FOUNTAIN_N = -199.0                      # (y: where the west kerb's line meets the walk to 활천대; read to y -206.1)
NG_PATH = [(-98.2, -229.2), (-97.4, -229.6), (-96.5, -230.0), (-95.5, -231.8), (-94.5, -233.5), (-93.9, -235.4),
           (-93.4, -237.4), (-93.1, -238.3), (-92.1, -240.1), (-90.9, -241.7), (-90.0, -243.5), (-89.4, -245.0)]
NG_BRANCH = [(-96.5, -230.0), (-95.3, -229.9), (-94.4, -229.4), (-93.5, -229.0), (-92.6, -228.6)]
# (the path's head is read (-97.8, -228.2) -> (-97.4, -228.7), the frames 0.9 m apart there: laid 0.9 m south of that,
# clear of the clipped tree E1 beside it)
NG_PATH_W = 1.2                             # (0.6 - 0.9 m at half height in 1997, 1.0 - 1.2 m in 1998; the ground map is 0.5 m a pixel)
# shrubs (kind, x, y, scale): E1 - E3, E6 - E17 of the reading (E4 is the fir behind the stone, E5 the pine below).
# topiary_egg 2.6 x 3.4 m, topiary_cone 1.5 x 2.5 m, topiary_round 1.5 x 1.1 m, topiary_dome 2.2 x 1.0 m at scale 1
NG_EVERGREENS = [
    ('topiary_egg', -96.7, -228.0, 0.9),    # E1: a rounded cone 3.1 m across, 2.6 m high
    ('topiary_cone', -97.3, -232.1, 1.4),   # E2: a narrow cone 1.9 m across, 3.2 - 4.4 m
    ('topiary_egg', -97.7, -236.5, 1.05),   # E3: a broad cone 3.4 m across, 3.3 m
    ('topiary_round', -94.6, -223.2, 1.5),  # E6: a low mass 2.4 m across
    ('topiary_round', -85.9, -229.4, 1.05),  # E7
    ('topiary_round', -90.5, -230.1, 0.9),  # E8
    ('topiary_cone', -87.4, -235.0, 1.4),   # E9: 2.0 m across, 3.7 m by one shadow
    ('topiary_round', -92.9, -233.9, 0.75),  # E10
    ('topiary_dome', -80.8, -235.4, 1.9),   # E11: a spreading evergreen mass 4.1 m across, 2.5 m
    ('topiary_round', -82.2, -232.7, 0.9),  # E12
    ('topiary_round', -91.3, -238.3, 0.8),  # E13
    ('topiary_round', -87.1, -239.9, 0.95),  # E14
    ('topiary_cone', -92.2, -242.6, 1.2),   # E15: narrow cones 1.5 - 1.8 m across, 2.5 - 4 m
    ('topiary_cone', -87.6, -243.8, 1.2),   # E16
    ('topiary_cone', -82.9, -244.9, 1.15),  # E17
]
NG_ROW = [(-98.6, -241.7), (-96.0, -242.9), (-93.3, -243.4), (-91.0, -244.4), (-88.5, -244.8), (-86.1, -245.7),
          (-83.7, -245.9), (-81.7, -246.9), (-80.5, -247.2), (-79.6, -247.3)]     # (small round shrubs inside the south kerb)
NG_HEDGE_Y = (-241.4, -231.6)               # (the low hedge inside the west kerb: y from, to, short of the path's mouth; 0.7 m inside it)
NG_PINE = ('pine', -95.0, -235.3, 0.5)      # E5: a crown 2.6 m across on a stem bare to 2.5 m, some 6 m high
# the trunks' candidates D1 - D7: the two young zelkovas the planting put here (one of them on what is now the paved
# band) go to D5 and D7 in their places in the list, the rest are new (the list's end)
NG_TREES_MOVE = [((-99.41, -229.78), (-91.3, -225.6)), ((-91.67, -217.48), (-91.7, -216.2))]
NG_TREES_NEW = [('zelkova', -78.9, -221.6, 0.7), ('zelkova', -77.5, -229.9, 0.66), ('zelkova', -84.8, -220.3, 0.68),
                ('zelkova', -80.8, -241.3, 0.72), ('zelkova', -85.6, -227.3, 0.64)]


def ng_west(y):
    return -92.7 + 0.239 * (np.asarray(y, float) + 206.1)


def ng_south(x):
    return -242.83 - 0.262 * (np.asarray(x, float) + 100.14)


def ng_east(y):
    return -77.7 + 0.244 * (np.asarray(y, float) + 246.0)


NG_SW, NG_SE = (-101.40, -242.50), (-78.32, -248.55)        # (where the kerbs' lines meet)


def ng_garden():
    """the garden between its three kerbs up to NG_FOUNTAIN_N, its south-west corner rounded (as the scans have it)"""
    g = Polygon([NG_SW, NG_SE, (float(ng_east(NG_FOUNTAIN_N)), NG_FOUNTAIN_N), (float(ng_west(NG_FOUNTAIN_N)), NG_FOUNTAIN_N)])
    return g.buffer(-1.5).buffer(1.5).union(g.difference(Point(*NG_SW).buffer(4.0)))


def ng_paved():
    """the paved band before the hall as far east as the 1997 west kerb (over the game's lawn; 8 m west of the kerb
    beside the hall, 7 m north of its end, where the next lawn begins beyond the walk) and the rounded corner's sliver"""
    ys = [NG_SW[1], -216.0, -216.0, NG_FOUNTAIN_N]
    off = [8.0, 8.0, 7.0, 7.0]
    east = [(float(ng_west(y)), y) for y in ys]
    west = [(float(ng_west(y)) - o, y) for y, o in zip(ys, off)]
    band = Polygon(east + west[::-1])
    corner = Point(*NG_SW).buffer(4.0).intersection(Polygon([NG_SW, (NG_SW[0] + 5, float(ng_south(NG_SW[0] + 5))),
                                                             (float(ng_west(-237.0)), -237.0)])).difference(ng_garden())
    return unary_union([band, corner])


def ng_lawn():
    """the lawn's strip along the 1997 south kerb (the forecourt's asphalt lay 1 m over it): to the kerb's line"""
    xs = np.linspace(NG_SW[0], NG_SE[0], 12)
    strip = Polygon([(float(x), float(ng_south(x))) for x in xs] + [(float(x), float(ng_south(x)) + 2.5) for x in xs[::-1]])
    return strip.intersection(ng_garden())


def ng_paths():
    """the foot-worn path and its branch (polygons)"""
    return [LineString(NG_PATH).buffer(NG_PATH_W / 2, cap_style="flat"), LineString(NG_BRANCH).buffer(NG_PATH_W / 2 - 0.1, cap_style="flat")]


def ng_plant(trees, shrubs):
    """The garden's planting as the scans have it.  The trees of NG_TREES_MOVE go to their candidates in their places in
    the list; shrubs standing on the new paved band give their places in the list to shrubs of the south kerb's row.
    Returns (trees to append at the list's very end, shrubs to append, how many shrubs went)"""
    for (x0, y0), (x1, y1) in NG_TREES_MOVE:
        t = min(trees, key=lambda q: math.hypot(q[1] - x0, q[2] - y0))
        assert t[0] == 'zelkova_young' and math.hypot(t[1] - x0, t[2] - y0) < 0.1, t
        t[1], t[2] = x1, y1
    band = ng_paved().buffer(0.3)
    on = [t for t in trees if band.contains(Point(t[1], t[2]))]
    assert not on, on
    rot = lambda k: round((0.7 + 2.399 * k) % 6.283, 3)
    new_s = [[k_, x, y, s, rot(i)] for i, (k_, x, y, s) in enumerate(NG_EVERGREENS)]
    row = [['topiary_round', x, y, 0.55, 0] for x, y in NG_ROW]
    gone = [s for s in shrubs if band.contains(Point(s[1], s[2]))]
    assert len(gone) <= len(row), gone
    for s in gone:                                             # (their places in the list go to shrubs of the kerb's row)
        s[:] = row.pop()
    new_s += row
    step = 1.84 / math.hypot(1.0, 0.239)                       # (hedge_low pieces 1.84 m long, along the kerb)
    ang = round(math.atan2(1.0, 0.239), 3)
    y = NG_HEDGE_Y[0]
    while y <= NG_HEDGE_Y[1] + 1e-6:
        new_s.append(['hedge_low', round(float(ng_west(y)) + 0.7, 2), round(y, 2), 1.0, ang])
        y += step
    new_t = [[NG_PINE[0], NG_PINE[1], NG_PINE[2], NG_PINE[3], 1.9]]
    new_t += [[k_, x, y, s, rot(i + 3)] for i, (k_, x, y, s) in enumerate(NG_TREES_NEW)]
    return new_t, new_s, len(gone)
