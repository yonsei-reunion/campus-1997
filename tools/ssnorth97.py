"""성산로 북쪽, 동문회관 동쪽에서 이대 후문 육교를 지나 게임의 성산로 끝까지의 집 줄 (1997; #295,
reference/고증/3.28_동문회관.md 「동쪽 성산로 북쪽의 가게」).  tools/build_campus.py 가 부른다.

    town['ssnorth97'], walls = ssnorth97.layout(ground)   # 맨 끝(datum.to_sea 앞): 집(블록 + 앞면) · 판, 걷기 막
    n = ssnorth97.move_off(trees, shrubs, props, cars)     # 집 자리의 나무는 곁으로(목록의 제자리), 관목 · 소품 · 차는 뺌

Frame: 성산로's straight run past the game's old end (tools/ssr97.py EXT_C0, EXT_D): s along the road to the north-east,
o to its north-west (o 0 the middle line, the north kerb o 12.4).  Nothing here draws from any random stream.

- The houses: the plan, the roofs' heights and the ground before and behind them are the 1997-07-28 scans' (27/16 ·
  27/17), checked on the leafless ones of 1996 and on 1998 · 1999 (HOUSES; 고증 3.28 「집의 자리 · 높이」).
- The fronts: the 서울연구원 photos of 1996 from the footbridge (52262 · 52267 · 52269, south-west; 52263 · 52280,
  north-east): the grey house of two storeys by 동문회관 with its rail and vaulted head on the roof, the brown brick
  bay beside it, the house of black glass west of the footbridge, the red brick twins east of it (하늬솔빌딩 A · B,
  their roofs pitched, B's south-west end a gable with a round window).
- The boards: only names the photos show or the articles of 1996 - 97 put on that house and floor (SIGNS):
  石蘭 (석란: the two-character boards on the grey house's band and on the brick bay, 52262; 「동문회관 입구」 in the
  articles), 방비원 (the upright on the black glass house, 52269), 보나미프라자뷔페 (the upright on 하늬솔 A, 52263;
  4 - 5층 in the articles) and the floors of 하늬솔 A · B in the articles (1층 제시카 피자리아, 2층 일미, 3층 동화;
  B 2층 담소원, 3층 명가보쌈).  The boards' colours are not known: plain painted boards.
- Heights written here are 해발; layout() takes them to the working datum the build lays the ground on (datum.up).
"""
import math

import numpy as np
from shapely.geometry import Point, Polygon
from shapely.ops import unary_union

import datum
import ssr97

C0, D, N = np.array(ssr97.EXT_C0), np.array(ssr97.EXT_D), np.array(ssr97.EXT_N)
ANG = math.atan2(N[1], N[0])          # (a block's u: away from the road, so its front, u = -L/2, faces 성산로)


def xy(s, o):
    p = C0 + D * s + N * o
    return float(p[0]), float(p[1])


def so(x, y):
    p = np.array((x, y)) - C0
    return float(p @ D), float(p @ N)


# ---------------------------------------------------------------------------------------------------- the boards
# sign_ssnorth97.png (tools/make_textures.py ssnorth97_signs): 2 x 8 cells of 512 x 128; an upright board ('v') is
# drawn 128 x 512 and turned a quarter anticlockwise into its cell (its top to the cell's left)
# (name, text, 'h' or 'v', ground, letters[, frame])
SIGNS = [
    ('seokran_band', '石蘭', 'h', (138, 140, 143), (30, 30, 34), None),      # (the grey house's band: dark letters on it)
    ('seokran_brick', '石蘭', 'h', (92, 62, 48), (236, 232, 222), None),     # (the brick bay: pale letters on the brick)
    ('bangbiwon', '방비원', 'v', (246, 244, 238), (30, 30, 34), (40, 110, 90)),
    ('bonami', '보나미프라자뷔페', 'v', (248, 246, 242), (170, 30, 34), (200, 36, 40)),
    ('jessica', '제시카 피자리아', 'h', (180, 32, 36), (252, 248, 240), (250, 240, 230)),
    ('ilmi', '일 미', 'h', (250, 248, 242), (30, 70, 140), (30, 70, 140)),
    ('donghwa', '동 화', 'h', (250, 248, 242), (150, 40, 40), (150, 40, 40)),
    ('damsowon', '담 소 원', 'h', (40, 70, 50), (250, 246, 230), (220, 210, 170)),
    ('myeongga', '명가보쌈', 'h', (250, 248, 242), (120, 40, 20), (120, 40, 20)),
]
CELL = {s[0]: i for i, s in enumerate(SIGNS)}


# ---------------------------------------------------------------------------------------------------- the houses
# west -> east (고증 3.28 「1996 ~ 1999년 원본 스캔으로 측정한 집」: B1 ...).  s (from, to) along the road and o (front,
# back), or poly: four corners (s, o) from the front's west end round (a house turned to the road); roof: the front's
# top (parapet or eaves, 해발); walk: the ground before the front (해발: the garden or yard a house behind the row stands
# on), else the build's ground there (walk_at (s, o), or 1.2 m before the front's middle); lv: storeys; sp: blender/
# yrofront.py house()'s front (wall, windows, the ground storey's height g, the parapet par, the two ends' openness:
# the north-east end, the south-west one) and what blender/ssnorth.py adds (ground_kind, pitch, rail, vault).
# boards: [sign name, 'h' | 'v', from, to along the front from its west end ('v': where it stands, how far out), the
# floor level it is measured from (0 the walk, 1 the first floor's slab, ...), z0, z1 over that level, standing off]
GREY = dict(wall='yro_grey', glass='glass', frame='frame_dark', g=3.1, par=0.3, win=('band', 1.5, 0.75, 1, 0.4))
BRICK_A = dict(wall='yro_brick_red', glass='glass', frame='frame_dark', g=3.7, par=0.4, head=False,
               win=('punch', 6, 0.95, 2.1, 0.8, 1))
BLACK = dict(wall='frame_dark', glass='glass_bronze', frame='frame_dark', spandrel='frame_dark', g=3.6, par=0.6,
             win=('curtain', 0.35), side_win=('curtain', 0.35), ground_kind='plain', ground_win=('blank',), head=False)
PLAIN = dict(glass='glass', frame='frame_silver', ground_kind='plain', head=False)
HOUSES = [
    # 석란: the grey house of two storeys on the sidewalk (52262: glass behind planters, a band of windows over it, a
    # rail round the roof), dug into the bank (its roof the garden's level behind: carried back to the houses there)
    dict(name='B1 서', s=(219.6, 232.5), o=(18.6, 34.0), roof=41.5, lv=2, rail=True,
         sp=dict(GREY, ground_kind='glass', open=(False, True)),
         boards=[('seokran_band', 'h', 3.6, 5.6, 1, 0.08, 0.58, 0.1)]),
    dict(name='B1 동', s=(232.5, 247.4), o=(18.6, 31.8), roof=41.0, lv=2, rail=True,
         sp=dict(GREY, ground_kind='glass', open=(False, False)),
         boards=[('seokran_band', 'h', 2.4, 4.4, 1, 0.08, 0.58, 0.1), ('seokran_band', 'h', 9.2, 11.2, 1, 0.08, 0.58, 0.1)]),
    # its brick bay (52262: a round-headed window, 石蘭 in pale letters over it)
    dict(name='B2', s=(247.4, 252.6), o=(18.7, 31.8), roof=41.3, lv=2,
         sp=dict(wall='yro_brick_brown', glass='glass', frame='frame_dark', g=3.6, par=0.4, ground_kind='arch',
                 win=('punch', 1, 2.4, 1.5), open=(False, False)),
         boards=[('seokran_brick', 'h', 0.7, 2.9, 1, 0.06, 0.6, 0.06)]),
    # 방비원: the tall house of black glass on a podium of brown brick (52269: the upright 「방비원」 on it)
    dict(name='B6 받침', s=(252.6, 262.0), o=(18.0, 24.5), roof=41.3, lv=2,
         sp=dict(wall='yro_brick_brown', glass='glass', frame='frame_dark', g=3.6, par=0.4, win=('punch', 3, 1.6, 1.4),
                 open=(False, False))),
    dict(name='B6', s=(253.0, 262.7), o=(24.5, 35.3), roof=55.4, lv=6, walk_at=(257.0, 16.8),
         sp=dict(BLACK, open=(True, True)),
         boards=[('bangbiwon', 'v', 9.1, 0.85, 3, 0.2, 5.6, 0.12)]),
    dict(name='B6 옥탑', s=(253.3, 259.0), o=(27.5, 33.0), roof=57.9, lv=1, walk_at=(257.0, 16.8),
         sp=dict(PLAIN, wall='concrete_dark', ground_win=('blank',), par=0.3)),
    dict(name='B6 북', s=(257.0, 266.0), o=(35.3, 45.5), roof=51.4, lv=5, walk_at=(257.0, 16.8),
         sp=dict(BLACK, open=(True, False))),
    dict(name='B6 곁', s=(263.5, 266.2), o=(22.0, 34.0), roof=42.2, lv=2,
         sp=dict(PLAIN, wall='concrete', par=0.4, ground_win=('punch', 1, 0.9, 1.2), win=('punch', 1, 0.9, 1.2), open=(False, False))),
    # the houses on the garden behind 석란 (its level: 41.0): the head with a vaulted roof and glass end (52262 over the
    # rail) on the L turned to the road, its west wing, the square house behind the pergola terrace
    dict(name='B3 둥근 지붕', poly=((228.9, 32.6), (234.3, 30.9), (236.9, 40.5), (231.0, 42.3)), roof=45.1, walk=41.0, lv=1,
         vault=True, sp=dict(PLAIN, wall='plaster_white', par=0.6, ground_win=('punch', 1, 1.4, 1.3), open=(True, True))),
    dict(name='B3 서', poly=((223.0, 35.5), (229.0, 34.0), (230.6, 42.0), (224.6, 43.6)), roof=45.45, walk=41.0, lv=1,
         sp=dict(PLAIN, wall='yro_cream', par=0.5, ground_win=('punch', 2, 1.2, 1.3), open=(True, True))),
    dict(name='B5', s=(242.0, 253.3), o=(31.8, 43.7), roof=43.75, walk=41.0, lv=1,
         sp=dict(PLAIN, wall='yro_white', par=0.5, ground_win=('punch', 3, 1.4, 1.2), open=(True, True))),
    # the yard behind the row west of the footbridge (37.9): a low house, a house with a pitched roof
    dict(name='B7', s=(268.5, 279.5), o=(31.5, 45.5), roof=40.9, walk=37.9, lv=1,
         sp=dict(PLAIN, wall='yro_cream', par=0.4, ground_win=('punch', 3, 1.2, 1.2), open=(True, True))),
    dict(name='B8', s=(285.5, 301.0), o=(30.0, 45.0), roof=41.3, walk=38.0, lv=1, pitch=dict(rise=2.9, mat='roof_slate'),
         sp=dict(PLAIN, wall='yro_brick_red', par=0.0, cornice=None, ground_win=('punch', 4, 1.2, 1.2), open=(True, True))),
    # the front row on to the footbridge: two houses of two storeys, a tall shop of one
    dict(name='B9 서', s=(266.2, 276.0), o=(18.1, 22.5), roof=43.1, lv=2,
         sp=dict(wall='yro_tile', glass='glass', frame='frame_silver', g=3.6, par=0.5, win=('punch', 3, 1.5, 1.4), open=(False, False))),
    dict(name='B9 동', s=(276.0, 289.7), o=(18.1, 22.5), roof=43.1, lv=2,
         sp=dict(wall='yro_brick_brown', glass='glass', frame='frame_dark', g=3.6, par=0.5, win=('band', 1.4, 0.9, 2), open=(False, False))),
    dict(name='B10', s=(290.2, 316.0), o=(17.4, 23.0), roof=41.5, lv=1,
         sp=dict(wall='yro_white', glass='glass', frame='frame_silver', par=0.5, open=(True, False))),
    # the corner on the west side street (its ground 39.4)
    dict(name='B11 서', s=(301.5, 307.5), o=(36.0, 46.5), roof=47.5, walk=39.4, lv=2,
         sp=dict(PLAIN, wall='yro_cream', par=0.5, g=3.6, ground_win=('punch', 2, 1.2, 1.2), win=('punch', 2, 1.2, 1.3), open=(False, True))),
    dict(name='B11 동', s=(307.5, 313.9), o=(36.0, 46.5), roof=45.8, walk=39.4, lv=2,
         sp=dict(PLAIN, wall='yro_cream', par=0.5, g=3.2, ground_win=('punch', 2, 1.2, 1.2), win=('punch', 2, 1.2, 1.3), open=(False, False))),
    dict(name='B11 모퉁이', s=(313.9, 319.5), o=(29.0, 46.5), roof=45.8, walk=39.4, lv=2,
         sp=dict(PLAIN, wall='yro_cream', par=0.5, g=3.2, ground_win=('punch', 2, 1.2, 1.2), win=('punch', 2, 1.2, 1.3), open=(True, False))),
    dict(name='B11 앞', s=(308.2, 313.9), o=(26.6, 29.7), roof=42.95, walk=39.4, lv=1,
         sp=dict(PLAIN, wall='yro_cream', par=0.4, ground_win=('punch', 2, 1.2, 1.2), open=(False, True))),
    # 하늬솔빌딩 A (1995): red brick, five storeys under a pitched roof along the road (gable ends, a round window in
    # them: 27/18, 52263), a flat-roofed wing before its west part at the eaves' height and a storey lower before its
    # east part, a wing behind, the stair box; a forecourt before it (52263: cars).  Its floors' shops: 경향신문
    # 1997-07-24, 세계일보 1996-12-28; the upright of the buffet on 4 - 5층 in 52263
    dict(name='B12 하늬솔 A', s=(320.5, 356.3), o=(27.5, 36.8), roof=57.5, lv=5, walk_at=(338.0, 21.0),
         pitch=dict(rise=4.1, round='WE'), sp=dict(BRICK_A, par=0.0, cornice=None, open=(True, True))),
    dict(name='B12 앞', s=(324.7, 342.7), o=(22.35, 27.5), roof=57.5, lv=5, walk_at=(338.0, 21.0),
         sp=dict(BRICK_A, awning=('canvas_wine', 0.05, 0.95), open=(False, True)),
         boards=[('jessica', 'h', 1.2, 5.6, 0, 2.8, 3.6, 0.14), ('ilmi', 'h', 1.4, 4.6, 1, 0.04, 0.72, 0.1),
                 ('donghwa', 'h', 1.4, 4.6, 2, 0.04, 0.72, 0.1), ('bonami', 'v', 0.7, 0.95, 3, 0.4, 6.4, 0.12)]),
    dict(name='B12 앞 동', s=(342.7, 350.2), o=(22.5, 27.5), roof=51.5, lv=4, walk_at=(338.0, 21.0),
         sp=dict(BRICK_A, win=('punch', 2, 0.95, 2.1, 0.8, 1), open=(False, False))),
    dict(name='B12 뒤', s=(327.0, 345.0), o=(36.8, 41.3), roof=57.8, lv=5, walk_at=(338.0, 21.0),
         sp=dict(BRICK_A, ground_kind='plain', ground_win=('punch', 4, 1.2, 1.3), open=(True, True))),
    dict(name='B12 계단', s=(344.5, 352.0), o=(37.0, 44.0), roof=63.3, lv=6, walk_at=(338.0, 21.0),
         sp=dict(BRICK_A, ground_kind='plain', ground_win=('blank',), win=('punch', 1, 0.8, 1.2, 1.0, 1), open=(True, True))),
    # the low row before the twins: three storeys flat, three under a low hipped roof
    dict(name='B13', s=(350.2, 370.2), o=(16.8, 26.0), roof=48.7, lv=3,
         sp=dict(wall='yro_pink', glass='glass', frame='frame_silver', g=3.6, par=0.6, win=('punch', 4, 1.2, 1.3), open=(False, True))),
    dict(name='B15', s=(370.5, 389.0), o=(16.8, 25.5), roof=48.5, lv=3, pitch=dict(rise=1.2, mat='roof_slate'),
         sp=dict(wall='yro_brick_brown', glass='glass', frame='frame_dark', g=3.6, par=0.0, cornice=None, head=False,
                 win=('punch', 6, 1.0, 1.6), open=(False, False))),
    dict(name='B15 동', s=(389.0, 400.0), o=(16.8, 20.5), roof=48.5, lv=3,
         sp=dict(wall='yro_brick_brown', glass='glass', frame='frame_dark', g=3.6, par=0.6, win=('punch', 3, 1.0, 1.6), open=(True, False))),
    # 하늬솔빌딩 B: A turned about s 368 (its flat wing before the east part, the stair box at the west end behind);
    # its west gable with the round window and the stair box over it in 52263.  Its floors: the same articles
    dict(name='B16 하늬솔 B', s=(379.7, 416.8), o=(28.2, 37.45), roof=60.1, lv=5, walk_at=(405.0, 21.0),
         pitch=dict(rise=3.9, round='WE'), sp=dict(BRICK_A, par=0.0, cornice=None, open=(True, True))),
    dict(name='B16 앞', s=(398.6, 412.8), o=(22.2, 28.2), roof=60.1, lv=5, walk_at=(405.0, 21.0),
         sp=dict(BRICK_A, win=('punch', 5, 0.95, 2.1, 0.8, 1), open=(True, True)),
         boards=[('damsowon', 'h', 1.6, 4.8, 1, 0.04, 0.72, 0.1), ('myeongga', 'h', 1.6, 4.8, 2, 0.04, 0.72, 0.1)]),
    dict(name='B16 뒤', s=(394.1, 412.5), o=(37.5, 43.5), roof=60.2, lv=5, walk_at=(405.0, 21.0),
         sp=dict(BRICK_A, ground_kind='plain', ground_win=('punch', 4, 1.2, 1.3), open=(True, True))),
    dict(name='B16 계단', s=(384.8, 394.2), o=(36.5, 44.1), roof=65.6, lv=6, walk_at=(405.0, 21.0),
         sp=dict(BRICK_A, ground_kind='plain', ground_win=('blank',), win=('punch', 1, 0.8, 1.2, 1.0, 1), open=(True, True))),
]


def _frame(h):
    """a house's centre, depth (away from the road), width (along it), the way its front faces (blender/town.py's
    block angle: u away from the road) and its four corners (x, y)"""
    if 'poly' in h:
        P = [np.array(xy(*q)) for q in h['poly']]               # (front west, front east, back east, back west)
        c = sum(P) / 4
        t = (P[1] - P[0] + P[2] - P[3]) / 2                     # (along the front, to the east)
        W = float(np.linalg.norm(t))
        t = t / W
        u = np.array((-t[1], t[0]))                             # (away from the road)
        L = float(np.linalg.norm((P[3] - P[0] + P[2] - P[1]) / 2))
        return (float(c[0]), float(c[1])), L, W, math.atan2(u[1], u[0]), [tuple(map(float, p)) for p in P]
    s0, s1 = h['s']
    o0, o1 = h['o']
    return xy((s0 + s1) / 2, (o0 + o1) / 2), o1 - o0, s1 - s0, ANG, [xy(s0, o0), xy(s1, o0), xy(s1, o1), xy(s0, o1)]


def levels(top, lv, g=3.7, par=0.8):
    """blender/yrofront.py levels(): the floors' levels over the walk"""
    if lv <= 1:
        return [0.0, top - par]
    h = (top - par - g) / (lv - 1)
    if h < 2.75:
        g = max(3.0, top - par - 2.75 * (lv - 1))
        h = (top - par - g) / (lv - 1)
    return [0.0] + [g + h * k for k in range(lv)]


def houses(ground):
    """HOUSES as blocks of blender/town.py's form [cx, cy, depth, width, the way it faces, floor, storeys, 0, 0, 0, 0,
    0] on the working datum (the floor 0.3 m under the walk) and their fronts' tops over the walk"""
    out = []
    for h in HOUSES:
        (cx, cy), L, W, ang, P = _frame(h)
        if 'walk' in h:
            walk = datum.up(cx, cy, h['walk'])
        else:
            if 'walk_at' in h:
                gx, gy = xy(*h['walk_at'])
            else:
                fm = ((P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2)
                gx, gy = fm[0] - N[0] * 1.2, fm[1] - N[1] * 1.2
            walk = ground(gx, gy)
        top = datum.up(cx, cy, h['roof']) - walk
        out.append(([round(cx, 3), round(cy, 3), round(L, 3), round(W, 3), round(ang, 5), round(walk - 0.3, 3), h['lv'],
                     0, 0, 0, 0, 0], round(top, 3)))
    return out


def outline(h, pad=0.0):
    P = Polygon(_frame(h)[4])
    return P.buffer(pad, join_style=2) if pad else P


def layout(ground):
    """campus.json town.ssnorth97 (the floors on the build's working datum: datum.heights takes the blocks' floors to
    해발, Blender back) and the walls the walker meets"""
    hs = []
    for h, (b, top) in zip(HOUSES, houses(ground)):
        sp = dict(h['sp'], top=top)
        lev = levels(top, h['lv'], sp.get('g', 3.7), sp.get('par', 0.8))
        bd = [[CELL[name], kind, a, c, round(lev[f] + z0, 3), round(lev[f] + z1, 3), d] for name, kind, a, c, f, z0, z1, d in h.get('boards', [])]
        vault = None
        if h.get('vault'):
            vault = [0.0, b[3], 0.0, b[2], sp.get('par', 0.8)]
        hs.append(dict(name=h['name'], b=b, sp=sp, roof=h.get('pitch'), rail=h.get('rail', False), vault=vault, boards=bd))
    walls = [[[round(x, 2), round(y, 2)] for x, y in list(outline(h).exterior.coords)[:-1]] for h in HOUSES]
    return dict(houses=hs), walls


def move_off(trees, shrubs, props, cars):
    """trees on the houses step to the nearest ground behind or beside them, each in its place in the list (the web
    picks each tree's model by it); shrubs, props and parked cars there go.  Returns (trees moved, shrubs, props, cars
    taken out)"""
    zone = unary_union([outline(h, 0.8) for h in HOUSES])
    block = zone.buffer(1.0)
    edge = unary_union([g.exterior for g in (block.geoms if hasattr(block, 'geoms') else [block])])
    moved = []
    for t in trees:
        q = Point(t[1], t[2])
        if zone.contains(q):
            # (to the edge, but never out before the row on to the sidewalk or a forecourt: the nearest point of the
            # edge behind the fronts' line)
            cand = [p for p in (edge.interpolate(k * 0.5) for k in range(int(edge.length / 0.5)))
                    if so(p.x, p.y)[1] > 23.5]
            p = min(cand, key=lambda p: p.distance(q)) if cand else edge.interpolate(edge.project(q))
            moved.append((t[0], t[1], t[2], round(p.x, 2), round(p.y, 2)))
            t[1], t[2] = round(p.x, 2), round(p.y, 2)
    n = (len(shrubs), len(props), len(cars))
    shrubs[:] = [s for s in shrubs if not zone.contains(Point(s[1], s[2]))]
    props[:] = [p for p in props if not zone.contains(Point(p[1], p[2]))]
    cars[:] = [c for c in cars if not zone.contains(Point(c[1], c[2]))]
    return moved, n[0] - len(shrubs), n[1] - len(props), n[2] - len(cars)


# the ground between the houses (the scans: open, cars parked; not lawn): (s0, s1, o0, o1) paved or asphalt.  The
# forecourts before 하늬솔 A and B and the parts before B's west half, the fan between the twins and the cars beside
# it (B14), the yard behind the row west of the footbridge (37.9 m), the two side streets
PAVE = [(324.7, 350.2, 16.5, 22.6), (400.0, 416.8, 16.5, 22.4), (389.0, 398.6, 20.5, 28.2), (356.3, 379.7, 26.0, 45.0),
        (266.2, 290.0, 22.5, 31.0)]
ASPH = [(316.0, 324.7, 16.5, 27.5), (416.8, 425.0, 16.5, 50.0)]


def paint():
    """the polygons to pave and to lay with asphalt on the ground map (tools/build_campus.py _ypaint), late"""
    rect = lambda s0, s1, o0, o1: Polygon([xy(s0, o0), xy(s1, o0), xy(s1, o1), xy(s0, o1)])
    return [rect(*r) for r in ASPH], [rect(*r) for r in PAVE]


def repath(paths):
    """the map's west side street (OSM's service road at s 316 - 318, through the corner house B11 of 1997) on to the
    gap between B11 and 하늬솔 A (s 320); returns how many points moved"""
    n = 0
    for p in paths:
        if p.get('kind') != 'service':
            continue
        for q in p['pts']:
            s, o = so(q[0], q[1])
            if 313.5 < s < 320.0 and 12.0 < o < 52.0:
                q[0], q[1] = (round(v, 2) for v in xy(320.0, o))
                n += 1
    return n
