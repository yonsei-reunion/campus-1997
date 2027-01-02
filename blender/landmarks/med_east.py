"""의료원 and the east side: 외래진료소's west, 동문회관, 한국어학당, 동문, 성산로's footbridges."""
import math
from mathutils import Vector, Matrix
from common import MeshBuilder, ground, ground_top, local_frame, poly_area, CAMPUS, DATUM
from .kit import (bld, arch_points, edge_P, flat_wall, WALK_FACES, local_ground, across, stair_flight, bar, vestibule,
                  shopfront, oface, wall_holes, reveal, glazing, bank_flight, _wall_run, OVER_FACES)


def med_west():
    """의료원 서쪽 (tools/medwest97.py: campus.json `med_west`; reference/고증/3.1.2 「외래진료소 서쪽」): 외래진료소's raised
    forecourt with its two ramps and the walk beside one, 안 · 이비인후과병원's terrace, its flight and the drive along
    the brick wall, as the 1997 scans have them.  The surfaces in the ground's own material (the game's map paints
    them: asphalt, paving), walked on; their walls down to what lies beside each, the parapets and the flight's steps
    as build_campus cut them ([material, points]); the flight's slope walked on only."""
    G = CAMPUS.get('med_west')
    if not G:
        return []
    tk, mb = MeshBuilder('lm_med_west_top'), MeshBuilder('lm_med_west')
    s0_, s1_ = G['top'].get('smooth', (0, 0))            # (the faces lit smooth: 청송대 못 둘레)
    for k_, f in enumerate(G['top']['f']):
        q = [tuple(G['top']['v'][i]) for i in f]
        tk.face(q, 'terrain_drape', smooth='drape' if s0_ <= k_ < s1_ else False)
        WALK_FACES.append(q)
    for q in G['walk']:
        WALK_FACES.append([tuple(c) for c in q])
    for mat, q in G['quads']:
        pts = []
        for c in q:                                   # (a wall that runs out to nothing at one end: a triangle)
            c = tuple(c)
            if not pts or (c != pts[-1] and c != pts[0]):
                pts.append(c)
        if len(pts) >= 3:
            mb.face(pts, mat)
    return [tk, mb]


def alumni_flights():
    """The three flights up the bank before 동문회관's drive from 성산로's sidewalk, where the planted bed breaks (campus.json
    alumni_flights, tools/alumni97.py flights; reference/고증/3.28 「앞 비탈과 세 계단」): as yj_bank_stair, the cheeks'
    copings no lower than the bank beside them (`ctop`)"""
    return [m for k, M in enumerate(CAMPUS.get('alumni_flights', []))
            for m in bank_flight(M, 'lm_alumni_flight_%d' % k, '동문회관 앞 계단 %d' % k)]


def dongmun():
    """동문 (55 on the 1990 · 1995 maps; tools/dongmun.py, reference/고증/3.26): two white concrete piers either side of
    청송길, each a ㄇ in plan open to the road with its dark iron leaf folded inside and a globe lamp on top (Kakao
    roadview 2010-12 1016786208; the 1997 scans: white tops 2.7 - 2.9 m over the road where the three frames agree);
    the toll island 30 m inside with the booth on it and a lowered bar across each lane at its ends (the 1997 scans:
    the island's hatched ends and the booth's white roof; the booth's look after 백양로's of autumn 1997, as 북문's);
    the granite-block wall at the foot of the knoll along the road's north edge (2010)."""
    G = CAMPUS.get('dongmun')
    if not G:
        return []
    mb = MeshBuilder('lm_dongmun')
    L, W, H = G['L'], G['W'], G['H']
    for p in G['piers']:
        (cx, cy), (tx, ty), (nx, ny) = p['c'], p['t'], p['n']
        Wp = lambda u, v: (cx + tx * u + nx * v, cy + ty * u + ny * v)
        g = min(ground(*Wp(u, v)) for u in (-L / 2, L / 2) for v in (-W / 2, W / 2))
        z0, top = g - 0.3, g + H
        ang = math.atan2(ty, tx)
        box = lambda ua, ub, va, vb, za, zb, mat: mb.box((*Wp((ua + ub) / 2, (va + vb) / 2), (za + zb) / 2),
                                                         (ub - ua, vb - va, zb - za), mat, rotz=ang, skip=('bottom',))
        T = 0.35
        box(-L / 2, -L / 2 + T, -W / 2, W / 2 - 0.05, z0, top, 'plaster_white')         # (the end walls)
        box(L / 2 - T, L / 2, -W / 2, W / 2 - 0.05, z0, top, 'plaster_white')
        box(-L / 2 + T, L / 2 - T, -W / 2, -W / 2 + T, z0, top, 'plaster_white')        # (the back wall, away from the road)
        box(-L / 2 + T, L / 2 - T, -W / 2 + T, W / 2 - 0.05, top - 0.45, top, 'plaster_white')    # (the lintel over the leaf)
        box(-L / 2 - 0.05, L / 2 + 0.05, -W / 2 - 0.05, W / 2 + 0.05, top, top + 0.12, 'stone_trim')
        # the leaf folded in panels inside the open side: rails and close bars
        zg, hl, va = g + 0.03, H - 0.55, W / 2 - 0.35
        for zz in (zg + 0.1, zg + hl / 2, zg + hl - 0.06):
            box(-L / 2 + T, L / 2 - T, va - 0.03, va + 0.03, zz - 0.04, zz + 0.04, 'metal_green')
        n = int((L - 2 * T) / 0.13)
        for k in range(n + 1):
            u = -L / 2 + T + 0.02 + k * (L - 2 * T - 0.04) / n
            box(u - 0.015, u + 0.015, va - 0.015, va + 0.015, zg, zg + hl, 'metal_green')
        # the globe lamp on top, at the end towards the town
        lx, ly = Wp(L / 2 - 0.45, 0.0)
        mb.cylinder((lx, ly), 0.07, top + 0.12, top + 0.4, 'metal_dark', seg=8)
        mb.sphere((lx, ly, top + 0.62), 0.26, 'plaster_white', seg=12, rings=8)
    T = G['toll']
    x, y = T['pos']
    c, s = math.cos(T['rot']), math.sin(T['rot'])
    Wt = lambda u, v: (x + u * c - v * s, y + u * s + v * c)
    IL, IW = T['island']
    gi = min(ground(*Wt(u, v)) for u in (-IL / 2, IL / 2) for v in (-IW / 2, IW / 2))
    zi = max(ground(*Wt(u, v)) for u in (-IL / 2, IL / 2) for v in (-IW / 2, IW / 2)) + 0.15
    bx = lambda u, v, z, su, sv, sz, mat, **kw: mb.box((*Wt(u, v), z), (su, sv, sz), mat, rotz=T['rot'], **kw)
    bx(0, 0, (gi - 0.3 + zi) / 2, IL - 4.0, IW, zi - gi + 0.3, 'concrete', skip=('bottom',))       # (the kerbed middle)
    for sg in (-1, 1):                                                  # (the tapered noses)
        bx(sg * (IL / 2 - 1.3), 0, (gi - 0.3 + zi - 0.05) / 2, 1.4, IW * 0.6, zi - gi + 0.25, 'concrete', skip=('bottom',))
    BL, BW = T['size']
    zt = zi + T['height']
    bx(0, 0, zi + 0.45, BL, BW, 0.9, 'paint_yellow', skip=('bottom', 'top'))
    for sg in (-1, 1):
        bx(0, sg * (BW / 2 - 0.02), zi + 1.45, BL - 0.3, 0.04, 1.1, 'glass_car')
        bx(sg * (BL / 2 - 0.02), 0, zi + 1.45, 0.04, BW - 0.3, 1.1, 'glass_car')
        for k in (-1, 1):
            bx(sg * (BL / 2 - 0.08), k * (BW / 2 - 0.08), zi + 1.45, 0.16, 0.16, 1.1, 'paint_yellow', skip=('bottom', 'top'))
    bx(0, 0, (zi + 2.0 + zt) / 2, BL, BW, zt - zi - 2.0, 'paint_yellow', skip=('bottom',))
    bx(0, 0, zt + 0.08, BL + 0.3, BW + 0.3, 0.16, 'paint_white')
    # the bars: one across each lane, at the island's two ends (the lane on its left at the far end, its right at the near)
    for u, sg in ((BL / 2 + 0.6, 1), (-BL / 2 - 0.6, -1)):
        bx(u, sg * (IW / 2 - 0.25), zi + 0.45, 0.3, 0.3, 0.9, 'paint_yellow', skip=('bottom',))
        for k in range(6):
            v0 = sg * (IW / 2 + k * T['bar'] / 6 + T['bar'] / 12)
            bx(u, v0, zi + 0.85, 0.07, T['bar'] / 6, 0.07, 'paint_white' if k % 2 == 0 else 'light_red')
    # 봉원고가차도 (tools/dongmun.py FLY): the deck where it stands 0.6 m over the ground, a parapet each side; walled
    # down to the ground on the ramp, a 1.2 m slab on pairs of piers where it stands 5.2 m and more over the junction
    D = G.get('deck', [])
    hw = G.get('deck_w', 16.0) / 2

    def tan(k):
        a, b = D[max(k - 1, 0)], D[min(k + 1, len(D) - 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        n = math.hypot(dx, dy) or 1.0
        return dx / n, dy / n

    def side(P0, P1, lo0, lo1, hi0, hi1, plus, mat):
        f = [(*P0, lo0), (*P1, lo1), (*P1, hi1), (*P0, hi0)]
        mb.face(f[::-1] if plus else f, mat)
    for k in range(len(D) - 1):
        p0, p1 = D[k], D[k + 1]
        g0, g1 = ground(p0[0], p0[1]), ground(p1[0], p1[1])
        r0, r1 = p0[2] - g0, p1[2] - g1
        if min(r0, r1) < 0.6:
            continue
        (ax, ay), (bx_, by_) = tan(k), tan(k + 1)
        E = {}
        for sg in (1, -1):
            for o, key in ((hw, 'e'), (hw - 0.3, 'i')):
                E[(sg, key)] = ((p0[0] - ay * o * sg, p0[1] + ax * o * sg), (p1[0] - by_ * o * sg, p1[1] + bx_ * o * sg))
        (A0, A1), (D0, D1) = E[(1, 'e')], E[(-1, 'e')]
        mb.face([(*A0, p0[2]), (*A1, p1[2]), (*D1, p1[2]), (*D0, p0[2])][::-1], 'asphalt')
        bridge = min(r0, r1) >= 5.2
        for sg in (1, -1):
            (e0, e1), (i0, i1) = E[(sg, 'e')], E[(sg, 'i')]
            side(e0, e1, p0[2] - (1.2 if bridge else r0 + 0.3), p1[2] - (1.2 if bridge else r1 + 0.3), p0[2] + 1.0, p1[2] + 1.0,
                 sg > 0, 'concrete')
            side(i0, i1, p0[2], p1[2], p0[2] + 1.0, p1[2] + 1.0, sg < 0, 'concrete')
            mb.face([(*e0, p0[2] + 1.0), (*e1, p1[2] + 1.0), (*i1, p1[2] + 1.0), (*i0, p0[2] + 1.0)][::-1 if sg > 0 else 1], 'concrete')
        if bridge:
            mb.face([(*A0, p0[2] - 1.2), (*A1, p1[2] - 1.2), (*D1, p1[2] - 1.2), (*D0, p0[2] - 1.2)], 'concrete_dark')
            if k % 10 == 5:
                for o in (-hw / 2, hw / 2):
                    cx, cy = p0[0] - ay * o, p0[1] + ax * o
                    mb.box((cx, cy, (g0 - 0.3 + p0[2] - 1.2) / 2), (1.4, 1.4, p0[2] - 1.2 - g0 + 0.3), 'concrete',
                           rotz=math.atan2(ay, ax), skip=('bottom', 'top'))
    pts = []
    for qx, qy in G['wall']:
        pts.append([qx, qy, ground(qx, qy) - 0.4, ground(qx, qy)])
    _wall_run(mb, pts, 0.45, 0.45, 'stone_rubble_gray', 'stone_trim', cap_t=0.1)      # (granite blocks, weathered grey)
    return [mb]


# ============================================================================= 한국어학당 (언어연구교육원, 1991)
def footbridges():
    """육교 둘 over 성산로 (campus.json town.footbridges, tools/ssr97.py FOOTBRIDGES; the 1997 scans, 고증 4.8.4): a concrete deck
    from sidewalk to sidewalk under a parapet, at each end a landing with a flight down each way along the sidewalk (an
    H in plan), a pier under each landing and one mid-way.  Walked on (OVER_FACES: what stands or drives under the deck
    keeps to the ground); the parapets and cheeks are walls by their own faces.  Each flight is closed down to the
    ground where there is less than HEAD under it, so that nobody walks into it from below."""
    return [_footbridge(fb, 'lm_footbridge_%d' % k) for k, fb in enumerate(CAMPUS.get('town', {}).get('footbridges', []))]


FB_RISE, FB_PAR, FB_T, FB_HEAD = 0.165, 1.1, 0.16, 2.1      # a riser, the parapets over the deck and their thickness, HEAD


def _footbridge(fb, name):
    MAT = 'concrete'
    mb = MeshBuilder(name)
    V2 = lambda p: Vector((p[0], p[1]))
    a, b, w, fw, deep = V2(fb['a']), V2(fb['b']), fb['w'], fb['fw'], fb['deep']
    d = (b - a).normalized()
    n = Vector((-d.y, d.x))
    sea = fb['top'][0] - float(DATUM.at(a.x, a.y))
    top = lambda p: sea + float(DATUM.at(p.x, p.y))         # (level once it is at sea level)
    P = lambda p, z: (p.x, p.y, z)

    def wall(p, q, off, zb, zt, ends=(True, True), out=None):
        """an upright slab FB_T thick along p -> q, its middle `off` to the left of the line; zb, zt: at p and at q.
        out 'r' / 'l': a parapet standing on a slab's edge, that face in one with the slab's side down to its underside (a
        seam there bakes dark)"""
        m = (q - p).normalized()
        m = Vector((-m.y, m.x))
        r0, r1, l0, l1 = (c + m * (off + s * FB_T / 2) for s in (-1, 1) for c in (p, q))
        zr, zl = ([z - (deep if out == k else 0.0) for z in zb] for k in 'rl')
        mb.face([P(r0, zr[0]), P(r1, zr[1]), P(r1, zt[1]), P(r0, zt[0])], MAT)
        mb.face([P(l1, zl[1]), P(l0, zl[0]), P(l0, zt[0]), P(l1, zt[1])], MAT)
        mb.face([P(r0, zt[0]), P(r1, zt[1]), P(l1, zt[1]), P(l0, zt[0])], MAT)
        if not out:
            mb.face([P(l0, zb[0]), P(l1, zb[1]), P(r1, zb[1]), P(r0, zb[0])], MAT)
        if ends[0]:
            mb.face([P(l0, zb[0]), P(r0, zb[0]), P(r0, zt[0]), P(l0, zt[0])], MAT)
        if ends[1]:
            mb.face([P(r1, zb[1]), P(l1, zb[1]), P(l1, zt[1]), P(r1, zt[1])], MAT)

    def plate(c, side=lambda p, q: True):
        """a slab `deep` thick under its top, c: its corners counter-clockwise; side: which of its sides are drawn"""
        mb.face([P(p, top(p)) for p in c], MAT)
        mb.face([P(p, top(p) - deep) for p in c[::-1]], MAT)
        for p, q in zip(c, c[1:] + c[:1]):
            if side(p, q):
                mb.face([P(p, top(p) - deep), P(q, top(q) - deep), P(q, top(q)), P(p, top(p))], MAT)

    def pier(c, s):
        g = min(ground(c.x + i * s / 2, c.y + j * s / 2) for i in (-1, 1) for j in (-1, 1)) - 0.3
        mb.box((c.x, c.y, (g + top(c) - deep) / 2), (s, s, top(c) - deep - g), MAT, rotz=math.atan2(d.y, d.x), skip=('top', 'bottom'))

    heads = {0: [], 1: []}
    for p, q in fb['flights']:
        p, q = V2(p), V2(q)
        heads[0 if (q - a).length < (q - b).length else 1].append((p, q))
    near = []                                               # (at each end: where the deck's two sides meet its landing)
    for k, e in ((0, a), (1, b)):
        out = -d if k == 0 else d                           # (off the road)
        (p0, q0), (p1, q1) = sorted(heads[k], key=lambda f: (f[1] - e).dot(n))
        m = (q1 - q0).normalized()                          # (along the landing, n's way)
        o = Vector((m.y, -m.x))
        o = o if o.dot(out) > 0 else -o
        half = fw / 2 + FB_T
        ring = [q0 - o * half, q1 - o * half, q1 + o * half, q0 + o * half]
        plate(ring if k == 0 else ring[::-1], lambda p, q: min((p - q0).dot(o), (q - q0).dot(o)) < 0)
        h0, h1 = q0 + o * (fw + FB_T) / 2, q1 + o * (fw + FB_T) / 2
        wall(h0, h1, 0.0, (top(h0), top(h1)), (top(h0) + FB_PAR, top(h1) + FB_PAR), ends=(False, False),
             out='l' if o.dot(Vector((-m.y, m.x))) > 0 else 'r')
        side = []
        for s in (-1, 1):                                   # the deck's side run on to the landing's edge
            c = e + n * (s * w / 2)
            f = (q0 - o * half - c).dot(o) / d.dot(o)
            side.append(c + d * f)
        near.append((side, o))
        for (p, q), c, s in (((p0, q0), side[0], 1), ((p1, q1), side[1], -1)):     # the landing's road side, head to deck
            h = q - o * (fw + FB_T) / 2
            t = c + o * (FB_T / 2)
            if (t - h).dot(m) * s > 0.02:
                wall(h, t, 0.0, (top(h), top(t)), (top(h) + FB_PAR, top(t) + FB_PAR), ends=(False, True))
        OVER_FACES.append([P(c, top(c)) for c in (q0 - o * fw / 2, q1 - o * fw / 2, q1 + o * fw / 2, q0 + o * fw / 2)])
        pier((q0 + q1) / 2, 0.7)
        for p, q in heads[k]:
            _fb_flight(mb, p, q, fw, top(q), wall, MAT)
    (A, oa), (B, ob) = near
    plate([A[0], B[0], B[1], A[1]], lambda p, q: False)
    for s, i in ((1, 0), (-1, 1)):                          # its parapets, in over the landings' edges
        p, q = A[i] + n * (s * FB_T / 2) - d * FB_T, B[i] + n * (s * FB_T / 2) + d * FB_T
        wall(p, q, 0.0, (top(p), top(q)), (top(p) + FB_PAR, top(q) + FB_PAR), out='r' if s > 0 else 'l')
    c = [A[0] + n * FB_T - d * 0.5, B[0] + n * FB_T + d * 0.5, B[1] - n * FB_T + d * 0.5, A[1] - n * FB_T - d * 0.5]
    OVER_FACES.append([P(v, top(v)) for v in c])
    pier((a + b) / 2, 0.8)
    return mb


def _fb_flight(mb, p, q, fw, zt, wall, MAT):
    """a footbridge's flight from p on the sidewalk up to its head q at zt"""
    m = (q - p).normalized()
    nn = Vector((-m.y, m.x))
    L = (q - p).length
    gnd = lambda s, v: ground_top(p.x + m.x * s + nn.x * v, p.y + m.y * s + nn.y * v)
    zg = max(gnd(0.0, v) for v in (-fw / 2, 0.0, fw / 2))
    k = max(2, int(round((zt - zg) / FB_RISE)))
    r, t = (zt - zg) / k, L / k
    X = lambda s, v, z: (p.x + m.x * s + nn.x * v, p.y + m.y * s + nn.y * v, z)
    h = fw / 2
    for i in range(k):
        z0, z1 = zg + r * i - (0.3 if i == 0 else 0.0), zg + r * (i + 1)
        mb.face([X(t * i, h, z0), X(t * i, -h, z0), X(t * i, -h, z1), X(t * i, h, z1)], MAT)
        mb.face([X(t * i, -h, z1), X(t * (i + 1), -h, z1), X(t * (i + 1), h, z1), X(t * i, h, z1)], MAT)
    under = lambda s: zg - 0.3 + (zt - zg) * s / L          # (the slab under the steps)
    sh = next((L * i / 60 for i in range(61) if under(L * i / 60) - min(gnd(L * i / 60, -h), gnd(L * i / 60, h)) >= FB_HEAD), L)
    mb.face([X(sh, h, under(sh)), X(L, h, under(L)), X(L, -h, under(L)), X(sh, -h, under(sh))], MAT)
    g0, g1 = (min(gnd(s, -h), gnd(s, h)) - 0.3 for s in (0.0, sh))
    mb.face([X(sh, -h, g1), X(sh, h, g1), X(sh, h, under(sh)), X(sh, -h, under(sh))], MAT)      # (the closed part's back)
    c = p + m * sh
    up = lambda s: zg + 1.0 + (zt + FB_PAR - zg - 1.0) * s / L
    for s in (1, -1):                                       # the cheeks: to the ground as far as it is closed
        o = s * (h + FB_T / 2)
        wall(p, c, o, (g0, g1), (up(0.0), up(sh)), ends=(True, True))
        wall(c, q, o, (under(sh) - 0.1, under(L) - 0.1), (up(sh), up(L)), ends=(False, True))
    # walked: one slope over the steps' edges from the ground a tread before the first, and the last tread on to the landing
    OVER_FACES.append([X(-t, -h, zg), X(L - t, -h, zt), X(L - t, h, zt), X(-t, h, zg)])
    OVER_FACES.append([X(L - t, -h, zt), X(L + 0.3, -h, zt), X(L + 0.3, h, zt), X(L - t, h, zt)])


def kli():
    """한국어학당 (언어연구교육원 건물, 1991.4; tools/kli97.py, reference/고증/3.27).  The 1996 - 1999
    scans and the 1:5000 survey give the plan, the roofs and their heights and the ground; 이중윤 동문's photos of 2004
    (reference/동문_이중윤/2004-09_한국어학당_정면.jpg, 2004_한국어학당_남동쪽_끝에서.jpg) the long south-west front: a
    red-brick hall under a pale green metal roof between coped gables, brick wall dormers along both eaves and a brick
    stair tower through the front slope; three brick storeys (the top one's windows with pointed heads) over a granite
    storey of broad windows between piers, and under that the storeys the falling ground bares; off the middle a gabled
    granite frame full of canted glass over a gabled granite porch, a paved terrace before it over the car park.  The
    back repeats the front's storeys round the scans' rear wing and bays, as Kakao's roadview of 2010-12 shows its
    south-east half: the bays (the stairs') glazed up their faces over closed granite vestibules; the two ends a
    balcony each storey over granite piers and windows (the same roadview, both ends).
    The frame: o the front wall's north-west corner, u south-east along it, v north-east into the hall; heights over
    the entrance floor (plan['floor'])."""
    b = bld(371403603)
    pl = b.get('plan')
    if not pl:
        return []
    L, W = pl['L'], pl['W']
    F1, FU, FB, FB2 = pl['f1'], pl['fu'], pl['fb'], pl['fb2']
    ze, zr, zrm = pl['z_eaves'], pl['z_ridge'], pl['z_ridge_mid']
    vr = W / 2
    mb = MeshBuilder('lm_kli')
    XF = local_frame(pl['o'][0], pl['o'][1], math.radians(pl['ang']), pl['floor'])
    mb.xf = XF
    gl = local_ground(mb)
    W_ = lambda lx, ly, lz: tuple(XF @ Vector((lx, ly, lz)))
    BR, GR, CP, FRM, ROOF = 'brick_red', 'granite_light', 'stone_trim', 'metal_green', 'roof_patina'
    zband = ze - 0.95                                   # the granite band under the eaves
    zbot = -FB - FB2 - 2.0
    Pf = lambda s, z, d=0.0: (s, -d, z)
    Pb = lambda s, z, d=0.0: (L - s, W + d, z)
    Pe = lambda s, z, d=0.0: (L + d, s, z)
    Pw = lambda s, z, d=0.0: (-d, W - s, z)

    def along(P):
        return tuple(Vector(P(1, 0, 0)) - Vector(P(0, 0, 0)))

    def out(P):
        return tuple(Vector(P(0, 0, 1)) - Vector(P(0, 0, 0)))

    def sface(P, s, d0, d1, z0, z1, mat, sg):
        """a face across the wall P at s, from depth d0 to d1, facing sg along the wall"""
        t = along(P)
        oface(mb, [P(s, z0, d0), P(s, z0, d1), P(s, z1, d1), P(s, z1, d0)], mat, (t[0] * sg, t[1] * sg, 0))

    def hface(P, s0, s1, d0, d1, z, mat, up=1):
        oface(mb, [P(s0, z, d0), P(s1, z, d0), P(s1, z, d1), P(s0, z, d1)], mat, (0, 0, up))

    def window(P, sc, w, zs, zh, rise=0.0, rows=3, cols=1, d=-0.2, wall=BR, glass='glass'):
        """a window in a dark green frame at depth d of the wall P: `rows` lights one over the other; rise: a pointed head"""
        a, c = sc - w / 2, sc + w / 2
        mb.quad(P(a, zs, d), P(c, zs, d), P(c, zh, d), P(a, zh, d), glass, panes=(max(1, round(w / 3.0)), 1))
        mb.quad(P(a, zs, 0), P(a, zs, d), P(c, zs, d), P(c, zs, 0), wall)                       # the reveals
        mb.quad(P(a, zh, 0), P(a, zh, d), P(a, zs, d), P(a, zs, 0), wall)
        mb.quad(P(c, zs, 0), P(c, zs, d), P(c, zh, d), P(c, zh, 0), wall)
        fw, f1 = 0.06, d + 0.05
        for s in (a + fw / 2, c - fw / 2):
            bar(mb, P, s, zs, s, zh, fw, d, f1, FRM)
        for k in range(1, cols):
            s = a + (c - a) * k / cols
            bar(mb, P, s, zs, s, zh, fw, d, f1, FRM)
        for r in range(rows + 1):
            z = zs + (zh - zs) * r / rows
            bar(mb, P, a, z, c, z, fw, d, f1, FRM)
        if rise:
            zt = zh + rise
            mb.face([P(a, zh, d), P(c, zh, d), P(sc, zt, d)], 'glass_green')
            mb.quad(P(c, zh, 0), P(c, zh, d), P(sc, zt, d), P(sc, zt, 0), wall)
            mb.quad(P(sc, zt, 0), P(sc, zt, d), P(a, zh, d), P(a, zh, 0), wall)
            bar(mb, P, a, zh - 0.02, sc, zt - 0.03, fw, d, f1, FRM)
            bar(mb, P, sc, zt - 0.03, c, zh - 0.02, fw, d, f1, FRM)
            mb.face([P(a, zh), P(sc, zt), P(a, zt)], wall)                                       # the wall's corners over it
            mb.face([P(c, zh), P(c, zt), P(sc, zt)], wall)
        else:
            mb.quad(P(c, zh, 0), P(c, zh, d), P(a, zh, d), P(a, zh, 0), wall)

    def band(P, s0, s1, ends=(False, False)):
        """the granite band under the eaves, its top running in to the roof"""
        e = 0.25
        flat_wall(mb, P, s0, s1, zband, ze, GR, d=e)
        hface(P, s0, s1, e, 0.0, zband, GR, up=-1)
        hface(P, s0, s1, e, -0.3, ze, GR)
        for s, on, sg in ((s0, ends[0], -1), (s1, ends[1], 1)):
            if on:
                sface(P, s, 0.0, e, zband, ze, GR, sg)

    def upper(P, s0, s1, n, band_on=True, mats=(BR, BR, BR), ends=(False, False)):
        """the three brick storeys over [s0, s1] of the wall P, n windows; the top storey's with pointed heads"""
        p = (s1 - s0) / n
        w = min(p * 0.62, 1.4)
        for f in range(3):
            zf = F1 + f * FU
            last = f == 2
            zs = zf + 1.0
            zh = zs + (1.6 if last else 1.8)
            rise = w * 0.42 if last else 0.0
            wall_holes(mb, P, s0, s1, zf, zband if last else zf + FU, mats[f],
                       [(s0 + (k + 0.5) * p - w / 2, s0 + (k + 0.5) * p + w / 2, zs, zh + rise) for k in range(n)])
            for k in range(n):
                window(P, s0 + (k + 0.5) * p, w, zs, zh, rise, wall=mats[f])
            if mats[f] != BR:                            # (a granite storey: its coping)
                hface(P, s0, s1, 0.0, 0.06, zf + FU + 0.02, CP)
                flat_wall(mb, P, s0, s1, zf + FU - 0.14, zf + FU + 0.02, CP, d=0.06)
        if band_on:
            band(P, s0, s1, ends)

    def lower(P, edges, plain=()):
        """the storeys under the brick along the wall P between the piers at `edges`: in each bay a broad window of the
        entrance storey under a granite lintel, a brick spandrel, and the windows of the storeys under it where the
        ground lies low enough to bare them.  plain: the bays without windows"""
        s0, s1 = edges[0], edges[-1]
        pier, rec = 0.9, 0.2
        zl = F1 - 1.3                                    # the lintel's underside
        flat_wall(mb, P, s0, s1, zl, F1, GR)
        hface(P, s0, s1, 0.0, 0.06, F1 + 0.02, CP)
        flat_wall(mb, P, s0, s1, F1 - 0.14, F1 + 0.02, CP, d=0.06)
        hface(P, s0, s1, 0.0, 0.06, F1 - 0.14, CP, up=-1)
        Q = lambda s, z, d=0.0: P(s, z, d - rec)
        for k, e in enumerate(edges):
            a, c = max(s0, e - pier / 2), min(s1, e + pier / 2)
            flat_wall(mb, P, a, c, zbot, zl, GR)
        for k, (ea, ec) in enumerate(zip(edges, edges[1:])):
            a, c = ea + pier / 2, ec - pier / 2
            sface(P, a, 0.0, -rec, zbot, zl, GR, 1)
            sface(P, c, 0.0, -rec, zbot, zl, GR, -1)
            hface(P, a, c, 0.0, -rec, zl, GR, up=-1)
            g = max(gl(*P((a + c) / 2, 0, 1.5)[:2]), gl(*P(a, 0, 1.0)[:2]), gl(*P(c, 0, 1.0)[:2]))
            zs = 0.45
            cols = max(1, int(round((c - a) / 1.15)))
            if k in plain or g > zs - 0.2:               # (plain, or the ground over the sill)
                flat_wall(mb, Q, a, c, zbot, zl, GR if k in plain else BR)
                continue
            window(Q, (a + c) / 2, c - a, zs, zl, rows=3, cols=cols, d=-0.06, wall=GR)
            z = zs
            for zw0, zw1 in ((-FB + 1.0, -1.9), (-FB - FB2 + 1.0, -FB - 1.3)):     # the two storeys under it
                if g > zw0 - 0.25:
                    break
                flat_wall(mb, Q, a, c, zw1, z, BR)
                window(Q, (a + c) / 2, c - a, zw0, zw1, rows=2, cols=cols, d=-0.06, wall=BR)
                z = zw0
            flat_wall(mb, Q, a, c, zbot, z, BR)

    def pipe(P, s, z0, z1):
        bar(mb, P, s, z0, s, z1, 0.11, 0.05, 0.16, 'metal_dark')
        c = P(s, z1, 0.14)
        mb.box((c[0], c[1], z1 + 0.12), (0.26, 0.26, 0.3), 'metal_dark')

    sl = (zr - ze) / vr                                   # the roof's slope
    slm = (zrm - ze) / vr                                 # (the middle block's)

    def roof_v(z, sg, s=sl):
        """where the slope facing sg (-1 the front, 1 the back) stands at the height z (never past the ridge)"""
        t = max(0.0, min(vr, (z - ze) / s))
        return t if sg < 0 else W - t

    def gable_glass(P, w, zg0, sh, top, d=0.03):
        """the dormers' and the tower's glazing: a band of lights and a triangle over it with a fan of bars"""
        g = w / 2 - 0.45
        zg1 = sh - 0.05
        mb.quad(P(-g, zg0, d), P(g, zg0, d), P(g, zg1, d), P(-g, zg1, d), 'glass', panes=(2, 1))
        zt0 = sh + 0.12
        zt1 = top - 0.5
        mb.face([P(-g, zt0, d), P(g, zt0, d), P(0, zt1, d)], 'glass_green')
        f0, f1 = d, d + 0.05
        for s in (-g, 0.0, g):
            bar(mb, P, s, zg0, s, zg1, 0.07, f0, f1, FRM)
        for z in (zg0, (zg0 + zg1) / 2, zg1 + 0.03, zt0):
            bar(mb, P, -g, z, g, z, 0.08, f0, f1, FRM)
        bar(mb, P, -g, zt0, 0, zt1, 0.08, f0, f1, FRM)
        bar(mb, P, 0, zt1, g, zt0, 0.08, f0, f1, FRM)
        bar(mb, P, 0, zt0, 0, zt1, 0.06, f0, f1, FRM)
        for sg in (-1, 1):
            bar(mb, P, 0, zt0, sg * g * 0.5, zt0 + (zt1 - zt0) * 0.5, 0.05, f0, f1, FRM)

    def gable_top(P, w, zb, sh, top, vf, sg, glass=True, zg0=None):
        """a brick gable standing on a wall's head, w wide (the dormers, the rear bays, the tower's faces): P its face
        (s from its middle), vf where the face stands, sg the way it looks (-1 the front); its two slopes run back into
        the main roof"""
        h = w / 2
        mb.face([P(-h, zb), P(h, zb), P(h, sh), P(0, top), P(-h, sh)], BR)
        if glass:
            gable_glass(P, w, (ze + 0.3) if zg0 is None else zg0, sh, top)
        bar(mb, P, -h - 0.05, sh - 0.04, 0, top + 0.02, 0.14, -0.1, 0.1, CP)               # the copings down the gable
        bar(mb, P, 0, top + 0.02, h + 0.05, sh - 0.04, 0.14, -0.1, 0.1, CP)
        vs, vt = roof_v(sh, sg), roof_v(top, sg)
        o = Vector(P(0, 0, 0))
        t = Vector(along(P))
        for s in (-1, 1):
            e0 = o + t * (s * h)
            oface(mb, [(e0.x, vf, zb), (e0.x, vf, sh), (e0.x, vs, sh)], BR, tuple(t * s))
            oface(mb, [(e0.x, vf, sh), (o.x, vf, top), (o.x, vt, top), (e0.x, vs, sh)], BR, (t.x * s * 0.5, 0, 1))

    # ----- the front: the middle block (the frame's flanks) and the walls either side of it
    m0, m1, md = pl['mid']
    uc, B = pl['uc'], pl['bay']
    hb = B['w'] / 2
    ua, ub = uc - hb, uc + hb                             # the granite frame's outer edges
    nw_, se_ = pl['nwin']
    pw, pe_ = m0 / nw_, (L - m1) / se_                    # the windows' pitch north-west and south-east of the middle block
    k0, k1, pd_ = pl['proj']                              # the bay standing out of the south-east wall
    a_, c_ = m1 + k0 * pe_, m1 + k1 * pe_
    upper(Pf, 0.0, m0, nw_)
    upper(Pf, m1, a_, k0)
    upper(Pf, c_, L, se_ - k1)
    Pj = lambda s, z, d=0.0: Pf(s, z, d + pd_)
    upper(Pj, a_, c_, k1 - k0, ends=(True, True))
    for s, sg in ((a_, -1), (c_, 1)):
        sface(Pj, s, 0.0, -pd_, F1, zband, BR, sg)
    hface(Pj, a_, c_, 0.0, -pd_, F1, GR, up=-1)
    lower(Pf, [k * 2 * pw for k in range(nw_ // 2 + 1)] + [m0])
    lower(Pf, [m1] + [L - k * 2 * pe_ for k in range(se_ // 2, -1, -1)])
    if pl.get('glass_box'):
        # the glazed box under the bay (web1127; the 1996 - 1999 scans' plinth and plan, the 2004 photo): glass on a
        # granite plinth, its ends canted back to the wall, its roof up to the bay's granite band
        g0, g1, gd, ga0, ga1, zp0, zp1, zr_ = pl['glass_box']
        prof = [(ga0, 0.0), (g0, gd), (g1, gd), (ga1, 0.0)]
        for (sa, da), (sb_, db) in zip(prof, prof[1:]):
            mb.quad(Pf(sa, zp0, da), Pf(sb_, zp0, db), Pf(sb_, zp1, db), Pf(sa, zp1, da), GR)
            mb.quad(Pf(sa, zp1, da), Pf(sb_, zp1, db), Pf(sb_, zr_ - 0.25, db), Pf(sa, zr_ - 0.25, da), 'glass',
                    panes=(max(1, round(math.hypot(sb_ - sa, db - da) / 3.0)), 1))
            mb.quad(Pf(sa, zr_ - 0.25, da), Pf(sb_, zr_ - 0.25, db), Pf(sb_, zr_, db), Pf(sa, zr_, da), FRM)
            n_ = max(1, round(math.hypot(sb_ - sa, db - da) / 0.9))
            for k in range(n_ + 1):
                t_ = k / n_
                s_, d_ = sa + (sb_ - sa) * t_, da + (db - da) * t_
                bar(mb, Pf, s_, zp1, s_, zr_ - 0.25, 0.07, d_, d_ + 0.05, FRM)
            for z_ in (zp1 + 0.05, zp1 + (zr_ - 0.25 - zp1) * 0.62):
                bar(mb, lambda s, z, dd=0.0, sa=sa, da=da, sb_=sb_, db=db: Pf(sa + (sb_ - sa) * s, z, da + (db - da) * s + dd),
                    0.0, z_, 1.0, z_, 0.07, 0.0, 0.05, FRM)
        oface(mb, [Pf(s_, zr_, d_) for s_, d_ in prof], FRM, (0, 0, 1))
        oface(mb, [Pf(s_, zp0, d_) for s_, d_ in prof], GR, (0, 0, -1))
    for k in pl['pipes']:                                 # the downpipes, counted in windows from the middle block
        for s in (m0 - k * pw, m1 + k * pe_):
            if 0.3 < s < L - 0.3:
                pipe(Pf, s, F1 + 0.3, zband - 0.1)
    for s in (0.25, L - 0.25):
        pipe(Pf, s, -FB + 0.5, zband - 0.1)
    Pm = lambda s, z, d=0.0: Pf(s, z, d + md)
    for s0, s1 in ((m0, ua), (ub, m1)):
        upper(Pm, s0, s1, 1, mats=(GR, BR, BR))
        sm = (s0 + s1) / 2
        wall_holes(mb, Pm, s0, s1, zbot, F1, GR, [(sm - 0.65, sm + 0.65, 0.45, F1 - 1.3)])
        window(Pm, sm, 1.3, 0.45, F1 - 1.3, rows=3, wall=GR)
        hface(Pm, s0, s1, 0.0, 0.06, F1 + 0.02, CP)
    for s, sg in ((m0, -1), (m1, 1)):
        sface(Pm, s, 0.0, -md, zbot, ze, BR, sg)
        sface(Pm, s, 0.0, -md, zbot, F1, GR, sg)
    # ----- the back: the same storeys between the rear wing and the two rear bays
    R = pl['rear']
    bays = pl['rear_bays']
    cuts = [0.0] + [x for q in sorted(bays + [R[:2] + [0.0]]) for x in q[:2]] + [L]
    for u0, u1 in zip(cuts[0::2], cuts[1::2]):
        n = max(2, 2 * int(round((u1 - u0) / (2 * 2.2))))
        upper(Pb, L - u1, L - u0, n)
        p = (u1 - u0) / n
        lower(Pb, [L - u1 + k * 2 * p for k in range(n // 2 + 1)])
        pipe(Pb, L - (u0 + u1) / 2, F1 + 0.3, zband - 0.1)
    zc, zt = pl['dormers'][0][3], pl['dormers'][0][4]     # (the dormers' cheeks and ridges)
    rnd = pl.get('round', {})
    for kb, (u0, u1, d) in enumerate(bays):               # the rear bays (the stairs'): glazed up their faces, a gable over
        Pq = lambda s, z, dd=0.0, u1=u1, d=d: (u1 - s, W + d + dd, z)
        w = u1 - u0
        zd = rnd['rear_floor'][kb] if rnd else -FB       # (the porches' floors: the stairs' landing, web1127)
        pw_, pdp, pz0, pz1 = pl['rear_porch']
        # the face (web1127; Kakao roadview 2010-12 of the south-east bay, the north-west one taken to match it):
        # brick cheeks either side of glazing canted out of it from the porch's roof up to under the eaves' band, the
        # walls' granite lintel band across it at the entrance storey's head; under it, inside the porch, the door
        ga, gc, go, ct = 0.5, w - 0.5, 0.45, 0.45
        gz0, gz1, zl_ = pz1 + 0.15, zband - 0.35, F1 - 1.3
        wall_holes(mb, Pq, 0.0, w, zbot, ze, BR, [(ga, gc, gz0, zl_), (ga, gc, F1, gz1), (w / 2 - 0.9, w / 2 + 0.9, zd, zd + 2.4)])
        mb.quad(Pq(w / 2 - 0.9, zd, -0.15), Pq(w / 2 + 0.9, zd, -0.15), Pq(w / 2 + 0.9, zd + 2.4, -0.15), Pq(w / 2 - 0.9, zd + 2.4, -0.15), 'glass_door')
        for s_ in (w / 2 - 0.9, w / 2, w / 2 + 0.9):
            bar(mb, Pq, s_, zd, s_, zd + 2.4, 0.07, -0.15, -0.08, 'frame_dark')
        prof = [(ga, 0.0), (ga + ct, go), (gc - ct, go), (gc, 0.0)]      # (the glazing's plan: along the face, out of it)
        for z0_, z1_ in ((gz0, zl_), (F1, gz1)):
            for (sa, da), (sb_, db) in zip(prof, prof[1:]):
                mb.quad(Pq(sa, z0_, da), Pq(sb_, z0_, db), Pq(sb_, z1_, db), Pq(sa, z1_, da), 'glass', panes=(1, max(1, round((z1_ - z0_) / 3.6))))
            nz = max(1, round((z1_ - z0_) / 1.3))
            for k in range(nz + 1):
                z_ = z0_ + (z1_ - z0_) * k / nz
                for (sa, da), (sb_, db) in zip(prof, prof[1:]):
                    bar(mb, lambda s, z, dd=0.0, sa=sa, da=da, sb_=sb_, db=db: Pq(sa + (sb_ - sa) * s, z, da + (db - da) * s + dd),
                        0.0, z_, 1.0, z_, 0.07, 0.0, 0.05, FRM)
            for sa, da in prof:
                bar(mb, Pq, sa, z0_, sa, z1_, 0.08, da, da + 0.05, FRM)
            oface(mb, [Pq(sa, z0_, da) for sa, da in prof], CP, (0, 0, 1))
            oface(mb, [Pq(sa, z1_, da) for sa, da in prof], GR, (0, 0, -1))
        oface(mb, [Pq(sa, zl_, da) for sa, da in prof], GR, (0, 0, -1))      # (the lintel band across, standing out with the glass)
        oface(mb, [Pq(sa, F1, da) for sa, da in prof], CP, (0, 0, 1))
        for (sa, da), (sb_, db) in zip(prof, prof[1:]):
            mb.quad(Pq(sa, zl_, da), Pq(sb_, zl_, db), Pq(sb_, F1, db), Pq(sa, F1, da), GR)
        for s_, sg in ((0.0, -1), (w, 1)):
            sface(Pq, s_, 0.0, -d, zbot, ze, BR, sg)
        Pg = lambda s, z, dd=0.0, u0=u0, u1=u1, d=d: ((u0 + u1) / 2 - s, W + d + dd, z)
        gable_top(Pg, w, ze, zc, zt, W + d, 1)
        # the porch behind it (web1127, the same roadview): a closed granite vestibule under a gabled roof, its face's
        # opening glazed full height under a gabled head, the door in the glazing at the floor (the landing)
        um = (u0 + u1) / 2
        va, vb = W + d, W + d + pdp
        h = pw_ / 2
        oh, zo1, zo2, rc = 0.55 * h, pz0 - 0.3, pz1 - 0.8, 0.5
        gab = lambda x: pz0 + (pz1 - pz0) * (1.0 - abs(x - um) / h)
        for su in (-1, 1):
            x = um + su * h
            oface(mb, [(x, va, zbot), (x, vb, zbot), (x, vb, pz0), (x, va, pz0)], GR, (su, 0, 0))
            oface(mb, [(x + su * 0.1, va, pz0), (um, va, pz1), (um, vb + 0.1, pz1), (x + su * 0.1, vb + 0.1, pz0)], ROOF, (su * 0.5, 0, 1))
            xo = um + su * oh
            oface(mb, [(x, vb, zbot), (xo, vb, zbot), (xo, vb, gab(xo)), (x, vb, pz0)], GR, (0, 1, 0))
            oface(mb, [(xo, vb, zd), (xo, vb - rc, zd), (xo, vb - rc, zo1), (xo, vb, zo1)], GR, (-su, 0, 0))     # (the jambs)
            oface(mb, [(xo, vb, zo1), (xo, vb - rc, zo1), (um, vb - rc, zo2), (um, vb, zo2)], GR, (0, 0, -1))
            Pfr = lambda s, z, dd=0.0, su=su: (um + su * s, vb + dd, z)
            bar(mb, Pfr, h + 0.12, pz0 - 0.06, 0.0, pz1 + 0.06, 0.24, -0.12, 0.12, CP, ends=True)
        oface(mb, [(um - oh, vb, zbot), (um + oh, vb, zbot), (um + oh, vb, zd), (um - oh, vb, zd)], GR, (0, 1, 0))
        oface(mb, [(um - oh, vb, zo1), (um, vb, zo2), (um + oh, vb, zo1), (um + oh, vb, gab(um + oh)), (um, vb, pz1), (um - oh, vb, gab(um - oh))], GR, (0, 1, 0))
        gp = [(um - oh, zd), (um + oh, zd), (um + oh, zo1), (um, zo2), (um - oh, zo1)]
        oface(mb, [(x_, vb - rc, z_) for x_, z_ in gp], 'glass', (0, 1, 0))
        Pgl = lambda s, z, dd=0.0: (um + s, vb - rc + dd, z)
        for s_ in (-oh, -oh / 3, oh / 3, oh):
            bar(mb, Pgl, s_, zd, s_, zo1 if abs(s_) > oh * 0.9 else zo1 + (zo2 - zo1) * (1 - abs(s_) / oh), 0.08, 0.0, 0.06, 'frame_dark')
        for z_ in (zd + 2.4, zd + 2.4 + (zo1 - zd - 2.4) / 2, zo1):
            bar(mb, Pgl, -oh, z_, oh, z_, 0.08, 0.0, 0.06, 'frame_dark')
        mb.quad(Pgl(-0.9, zd, 0.03), Pgl(0.9, zd, 0.03), Pgl(0.9, zd + 2.3, 0.03), Pgl(-0.9, zd + 2.3, 0.03), 'glass_door')
    # the rear wing: a storey over the eaves, its roof's far end hipped; windows as the back's
    r0, r1, rv0, rv1, rze, rzr = R
    um = (r0 + r1) / 2
    Pr = lambda s, z, d=0.0: (r1 - s, rv1 + d, z)
    upper(Pr, 0.0, r1 - r0, 4, band_on=False)
    flat_wall(mb, Pr, 0.0, r1 - r0, zband, rze, BR)
    lower(Pr, [0.0, (r1 - r0) / 2, r1 - r0])
    for x, s in ((r0, -1), (r1, 1)):
        oface(mb, [(x, W, zbot), (x, rv1, zbot), (x, rv1, rze), (x, W, rze)], BR, (s, 0, 0))
        oface(mb, [(x, rv0, ze - 0.5), (x, W, ze - 0.5), (x, W, rze), (x, rv0, rze)], BR, (s, 0, 0))
        hl = 3.0                                          # (the hip's length)
        oface(mb, [(x, rv0, rze), (x, rv1, rze), (um, rv1 - hl, rzr), (um, rv0, rzr)], ROOF, (s * 0.5, 0, 1))
        bar(mb, lambda s_, z, d=0.0, x=x, s=s: (x + d * s, rv0 + s_, z), 0.0, rze - 0.12, rv1 - rv0, rze - 0.12, 0.24, 0.0, 0.18, CP)
    oface(mb, [(r0, rv1, rze), (r1, rv1, rze), (um, rv1 - 3.0, rzr)], ROOF, (0, 0.5, 1))
    oface(mb, [(r0, rv0, ze), (r1, rv0, ze), (r1, rv0, rze), (um, rv0, rzr), (r0, rv0, rze)], BR, (0, -1, 0))
    bar(mb, Pr, 0.0, rze - 0.12, r1 - r0, rze - 0.12, 0.24, 0.0, 0.18, CP, ends=True)
    # ----- the gable ends: brick up to a coped gable over the roof; a balcony each storey in the middle
    bv, bw_, bo = pl['balcony']
    for P, zg in ((Pe, pl['z_gables'][1]), (Pw, pl['z_gables'][0])):
        sm = bv if P is Pe else W - bv
        za = zr + (zg - zr)
        for f in range(3):
            zf = F1 + f * FU
            wall_holes(mb, P, 0.0, W, zf, zband if f == 2 else zf + FU, BR, [(sm - 0.8, sm + 0.8, zf + 0.05, zf + 2.35)])
            mb.quad(P(sm - 0.8, zf + 0.05, -0.15), P(sm + 0.8, zf + 0.05, -0.15), P(sm + 0.8, zf + 2.35, -0.15), P(sm - 0.8, zf + 2.35, -0.15), 'glass')
            for s in (sm - 0.8, sm, sm + 0.8):
                bar(mb, P, s, zf + 0.05, s, zf + 2.35, 0.07, -0.15, -0.08, FRM)
            reveal(mb, P, sm - 0.8, sm + 0.8, zf + 0.05, zf + 2.35, 0.15, BR)
            # the balcony: a white tub with canted corners, a steel rail on it
            h = bw_ / 2
            tub = [(sm - h, 0.0), (sm - h, bo * 0.5), (sm - h + bo * 0.5, bo), (sm + h - bo * 0.5, bo), (sm + h, bo * 0.5), (sm + h, 0.0)]
            for (sa, da), (sb_, db) in zip(tub, tub[1:]):
                oface(mb, [P(sa, zf - 0.3, da), P(sb_, zf - 0.3, db), P(sb_, zf + 0.75, db), P(sa, zf + 0.75, da)], 'plaster_white',
                      tuple(Vector(P((sa + sb_) / 2, 0, (da + db) / 2 + 0.01)) - Vector(P(sm, 0, bo * 0.3))))
                oface(mb, [P(sa, zf + 1.05, da), P(sb_, zf + 1.05, db), P(sb_, zf + 1.1, db), P(sa, zf + 1.1, da)], 'frame_silver',
                      tuple(Vector(P((sa + sb_) / 2, 0, (da + db) / 2 + 0.01)) - Vector(P(sm, 0, bo * 0.3))))
            oface(mb, [P(s, zf - 0.3, d) for s, d in tub], 'plaster_white', (0, 0, -1))
            oface(mb, [P(s, zf, d) for s, d in tub], 'concrete', (0, 0, 1))
            oface(mb, [P(s, zf + 0.75, d) for s, d in tub], 'plaster_white', (0, 0, 1))
        # the storeys under the balconies (web1127; Kakao roadview 2010-12 of both ends, reference/고증/3.27 「뒷면과 끝
        # 면」): granite corner piers and a granite pilaster either side of the middle bay (their outer faces in line
        # with the balconies'), a granite lintel band over them; a window in the middle bay and one by each corner pier
        # in each storey the ground bares
        cpw, ppw, zl_ = 0.9, 0.6, F1 - 0.9
        pa, pb = sm - bw_ / 2, sm + bw_ / 2
        ww = 1.5
        flat_wall(mb, P, 0.0, W, zl_, F1, GR)
        hface(P, 0.0, W, 0.0, 0.06, zl_, CP, up=-1)
        flat_wall(mb, P, 0.0, W, zl_ - 0.06, zl_, CP, d=0.06)
        for a, c in ((0.0, cpw), (pa, pa + ppw), (pb - ppw, pb), (W - cpw, W)):
            flat_wall(mb, P, a, c, zbot, zl_, GR)
        for a, c, sc in ((cpw, pa, cpw + 0.35 + ww / 2), (pa + ppw, pb - ppw, sm), (pb, W - cpw, W - cpw - 0.35 - ww / 2)):
            rows_ = []
            for zw0, zw1 in ((0.9, zl_ - 0.25), (-FB + 1.0, -1.9), (-FB - FB2 + 1.0, -FB - 1.3)):
                g = max(gl(*P(sc - ww / 2, 0, 1.0)[:2]), gl(*P(sc + ww / 2, 0, 1.0)[:2]))
                if g > zw0 - 0.25:
                    break
                rows_.append((zw0, zw1))
            wall_holes(mb, P, a, c, zbot, zl_, BR, [(sc - ww / 2, sc + ww / 2, z0_, z1_) for z0_, z1_ in rows_])
            for z0_, z1_ in rows_:
                window(P, sc, ww, z0_, z1_, rows=2, d=-0.12, wall=BR)
        hface(P, 0.0, W, 0.0, 0.06, F1 + 0.02, CP)
        flat_wall(mb, P, 0.0, W, F1 - 0.14, F1 + 0.02, CP, d=0.06)
        zgs = ze + 0.45
        mb.face([P(0, zband), P(W, zband), P(W, zgs), P(vr, zg), P(0, zgs)], BR)
        o_ = out(P)
        oface(mb, [P(0, ze - 0.1, -0.3), P(W, ze - 0.1, -0.3), P(W, zgs, -0.3), P(vr, zg, -0.3), P(0, zgs, -0.3)], BR, (-o_[0], -o_[1], 0))
        bar(mb, P, -0.3, zgs - 0.02, vr, zg + 0.13, 0.22, -0.36, 0.1, CP, ends=True)
        bar(mb, P, vr, zg + 0.13, W + 0.3, zgs - 0.02, 0.22, -0.36, 0.1, CP, ends=True)
        mb.quad(P(vr - 0.6, ze + 0.6, 0.02), P(vr + 0.6, ze + 0.6, 0.02), P(vr + 0.6, ze + 1.6, 0.02), P(vr - 0.6, ze + 1.6, 0.02), 'glass')
        apts = arch_points(vr - 0.6, vr + 0.6, ze + 1.6, 'round', 8)
        oface(mb, [P(s, z, 0.02) for s, z in apts], 'glass', o_)
    # ----- the roof: two slopes of seamed metal between the gables, the middle block's ridge half a metre over them
    e = 0.3
    for u0, u1, zrr in ((e, m0, zr), (m0, m1, zrm), (m1, L - e, zr)):
        for sg in (-1, 1):
            v0 = (0.0 if zrr == zr else -md) if sg < 0 else W
            z0 = ze if (sg > 0 or zrr == zr) else ze - md * slm
            oface(mb, [(u0, v0, z0), (u1, v0, z0), (u1, vr, zrr), (u0, vr, zrr)], ROOF, (0, sg * 0.3, 1))
        mb.box(((u0 + u1) / 2, vr, zrr + 0.05), (u1 - u0, 0.4, 0.14), ROOF)
        ns = int((u1 - u0) / 1.2)
        for k in range(1, ns):                            # the seams
            u = u0 + (u1 - u0) * k / ns
            for sg in (-1, 1):
                v0 = 0.0 if sg < 0 else W
                oface(mb, [(u - 0.02, v0, ze + 0.05), (u + 0.02, v0, ze + 0.05), (u + 0.02, vr, zrr + 0.05), (u - 0.02, vr, zrr + 0.05)],
                      ROOF, (0, sg * 0.3, 1))
    for u, s in ((m0, -1), (m1, 1)):                      # (the steps between the two ridges)
        oface(mb, [(u, 0.0, ze), (u, vr, zr), (u, vr, zrm)], ROOF, (s, 0, 0))
        oface(mb, [(u, W, ze), (u, vr, zr), (u, vr, zrm)], ROOF, (s, 0, 0))
    # the dormers and the tower
    for u, w, v0, sh, top, side in pl['dormers']:
        if side == 'f':
            gable_top(lambda s, z, d=0.0, u=u, v0=v0: (u + s, v0 - d, z), w, ze, sh, top, v0, -1)
        else:
            gable_top(lambda s, z, d=0.0, u=u, v0=v0: (u - s, v0 + d, z), w, ze, sh, top, v0, 1)
    u0, u1, v0, v1, sh, top = pl['stair']
    um = (u0 + u1) / 2
    zb = ze - 0.2
    for P, glz in ((lambda s, z, d=0.0: (um + s, v0 - d, z), True), (lambda s, z, d=0.0: (um - s, v1 + d, z), False)):
        h = (u1 - u0) / 2
        mb.face([P(-h, zb), P(h, zb), P(h, sh), P(0, top), P(-h, sh)], BR)
        if glz:
            gable_glass(P, u1 - u0, sh - 1.5, sh, top)
            mb.quad(P(0.6, zb + 2.2, 0.03), P(1.3, zb + 2.2, 0.03), P(1.3, zb + 3.2, 0.03), P(0.6, zb + 3.2, 0.03), 'glass')
        bar(mb, P, -h - 0.05, sh - 0.04, 0, top + 0.02, 0.14, -0.1, 0.1, CP)
        bar(mb, P, 0, top + 0.02, h + 0.05, sh - 0.04, 0.14, -0.1, 0.1, CP)
    for x, s in ((u0, -1), (u1, 1)):
        oface(mb, [(x, v0, zb), (x, v1, zb), (x, v1, sh), (x, v0, sh)], BR, (s, 0, 0))
        oface(mb, [(x, v0, sh), (x, v1, sh), (um, v1, top), (um, v0, top)], BR, (s * 0.5, 0, 1))
    # ----- the bay in the middle: a gabled granite frame standing out of the wall, glass canted out of it
    bd, sh, ap, zcr = B['d'], B['sh'], B['apex'], B['ridge']
    m = 0.9                                               # the frame's members
    ft = 0.5                                              # (and its thickness)
    tn = (ap - sh) / hb                                   # the gable's slope
    tv = m * math.hypot(1.0, tn)                          # a rafter's depth, straight down
    Fq = lambda s, z, d=0.0: Pf(uc + s, z, d + bd)        # the frame's face
    Pp = pl['porch']
    z0f = Pp['top']
    zi = sh + m * tn - tv
    for sg in (-1, 1):
        j = [(sg * hb, z0f), (sg * (hb - m), z0f), (sg * (hb - m), zi), (sg * hb, sh)]
        r = [(sg * hb, sh), (sg * (hb - m), zi), (0.0, ap - tv), (0.0, ap)]
        for q in (j, r):
            oface(mb, [Fq(s, z) for s, z in q], GR, (0, -1, 0))
        # the jamb's and the rafter's inner faces, back to the glass's foot; the outer side back to the middle block
        oface(mb, [Fq(sg * (hb - m), z0f), Fq(sg * (hb - m), z0f, -ft), Fq(sg * (hb - m), zi, -ft), Fq(sg * (hb - m), zi)], GR, (-sg, 0, 0))
        oface(mb, [Fq(sg * (hb - m), zi), Fq(sg * (hb - m), zi, -ft), Fq(0.0, ap - tv, -ft), Fq(0.0, ap - tv)], GR, (-sg * 0.5, 0, -1))
        oface(mb, [Fq(sg * hb, zbot), Fq(sg * hb, zbot, md - bd), Fq(sg * hb, sh, md - bd), Fq(sg * hb, sh)], GR, (sg, 0, 0))
        # the rafter's top and its back over the roof behind it
        oface(mb, [Fq(sg * hb, sh), Fq(0.0, ap), Fq(0.0, ap, -ft), Fq(sg * hb, sh, -ft)], CP, (sg * 0.5, 0, 1))
        oface(mb, [Fq(sg * hb, sh, -ft), Fq(0.0, zcr, -ft), Fq(0.0, ap, -ft)], GR, (0, 1, 0))
        # the roof behind it: a cross gable back into the middle block's roof
        vs, vt = roof_v(sh, -1, slm), roof_v(zcr, -1, slm)
        oface(mb, [(uc + sg * hb, -bd + ft, sh), (uc, -bd + ft, zcr), (uc, vt, zcr), (uc + sg * hb, vs, sh)], ROOF, (sg * 0.5, 0, 1))
        oface(mb, [(uc + sg * hb, -md, ze), (uc + sg * hb, vs, sh), (uc + sg * hb, -md, sh)], GR, (sg, 0, 0))
    flat_wall(mb, Pm, ua, ub, z0f, sh, GR)                # (the wall behind the glass)
    # the glass: three faces canted out between the jambs, up to the rafters; bars up it
    gw, gd = hb - m, 0.7                                  # (half its width, how far its middle face stands out of the frame)
    gm = gw * 0.56
    ztop = lambda s: ap - tv - abs(s) * tn - 0.02
    pts = [(-gw, -0.3), (-gm, gd), (gm, gd), (gw, -0.3)]
    for (sa, da), (sb_, db) in zip(pts, pts[1:]):
        A_, B_ = Fq(sa, 0.0, da), Fq(sb_, 0.0, db)
        Pg, Lg, tg, ng = edge_P(A_[:2], B_[:2])
        za_, zb_ = ztop(sa), ztop(sb_)
        zc_ = ztop(0.0)
        mid = sa < 0 < sb_
        poly = [Pg(0, z0f), Pg(Lg, z0f), Pg(Lg, zb_)] + ([Pg(Lg / 2, zc_)] if mid else []) + [Pg(0, za_)]
        mb.face(poly, 'glass_green', panes=(2, 4) if mid else (1, 4))
        nv = 4 if mid else 2
        for k in range(nv + 1):
            s = Lg * k / nv
            zt_ = (zc_ - abs(s - Lg / 2) / (Lg / 2) * (zc_ - za_)) if mid else za_ + (zb_ - za_) * k / nv
            bar(mb, Pg, s, z0f, s, zt_, 0.09 if k in (0, nv) else 0.06, 0.0, 0.06, FRM)
        z, k = z0f, 0
        while z < min(za_, zb_):
            bar(mb, Pg, 0, z, Lg, z, 0.09, 0.0, 0.06, FRM)
            z += 0.6 if k % 2 else 1.25
            k += 1
        if mid:
            bar(mb, Pg, 0, za_, Lg / 2, zc_, 0.08, 0.0, 0.06, FRM)
            bar(mb, Pg, Lg / 2, zc_, Lg, zb_, 0.08, 0.0, 0.06, FRM)
            # (its crown: glass from the middle face's head back under the rafters)
            oface(mb, [Fq(sa, za_, da), Fq(0.0, zc_, da), Fq(0.0, zc_, -0.3), Fq(sa, za_, -0.3)], 'glass_green', (-0.5, 0, 1))
            oface(mb, [Fq(0.0, zc_, db), Fq(sb_, zb_, db), Fq(sb_, zb_, -0.3), Fq(0.0, zc_, -0.3)], 'glass_green', (0.5, 0, 1))
        else:
            bar(mb, Pg, 0, za_, Lg, zb_, 0.08, 0.0, 0.06, FRM)
    # ----- the porch: granite, three openings, a gable over the middle one; the doors in the wall behind it
    hw_, pd, pt, pr, pa = Pp['w'] / 2, Pp['d'], Pp['top'], Pp['ridge'], Pp['apex']
    Q = lambda s, z, d=0.0: Pf(uc + s, z, d + pd)         # the porch's front
    k = hw_ / 5.9                                         # (the openings as the photo has them across the front)
    o1, o2, o3 = 2.2 * k, 3.2 * k, 4.85 * k               # the middle opening's half-width, the side openings
    zo, zs_, za_ = pt * 0.66, pt * 0.8, pt * 1.04         # the side openings' head; the middle one's shoulders and apex
    og = o2 + 0.15                                        # (the gable's foot)
    zf_ = -1.2                                            # (the piers' feet, under the floor)
    for a, c in ((-hw_, -o3), (-o2, -o1), (o1, o2), (o3, hw_)):          # (strips between the openings)
        flat_wall(mb, Q, a, c, zf_, pt, GR)
    for a, c in ((-o3, -o2), (o2, o3)):
        flat_wall(mb, Q, a, c, zo, pt, GR)
    mb.face([Q(-o1, pt), Q(o1, pt), Q(o1, zs_), Q(0.0, za_), Q(-o1, zs_)][::-1], GR)
    mb.face([Q(-og, pt), Q(og, pt), Q(0.0, pa)], GR)
    mb.face([Q(-o1, pt), Q(0.0, za_), Q(o1, pt)], GR)     # (the gable's field over the opening's point)
    td = 0.8                                              # the piers' depth
    for s, sg in ((-o3, 1), (-o2, -1), (-o1, 1), (o1, -1), (o2, 1), (o3, -1)):
        zt_ = zo if abs(s) > o1 + 0.1 else zs_
        oface(mb, [Q(s, zf_), Q(s, zf_, -td), Q(s, zt_, -td), Q(s, zt_)], GR, (sg, 0, 0))
    for a, c in ((-o3, -o2), (o2, o3)):
        hface(Q, a, c, 0.0, -td, zo, GR, up=-1)
    for sg in (-1, 1):
        oface(mb, [Q(sg * o1, zs_), Q(sg * o1, zs_, -td), Q(0.0, za_, -td), Q(0.0, za_)], GR, (-sg * 0.5, 0, -1))
    for a, c in ((-hw_, -o3), (-o2, -o1), (o1, o2), (o3, hw_)):          # the piers' backs (up to the band's below)
        oface(mb, [Q(a, zf_, -td), Q(c, zf_, -td), Q(c, zo, -td), Q(a, zo, -td)], GR, (0, 1, 0))
    oface(mb, [Q(-hw_, zo, -td), Q(hw_, zo, -td), Q(hw_, pt - 0.25, -td), Q(-hw_, pt - 0.25, -td)], GR, (0, 1, 0))
    for sg in (-1, 1):                                    # the porch's sides: a pier at the front, open behind it
        oface(mb, [Q(sg * hw_, zf_), Q(sg * hw_, zf_, -td), Q(sg * hw_, pt, -td), Q(sg * hw_, pt)], GR, (sg, 0, 0))
        oface(mb, [Q(sg * hw_, zo, -td), Q(sg * hw_, zo, bd - pd), Q(sg * hw_, pt, bd - pd), Q(sg * hw_, pt, -td)], GR, (sg, 0, 0))
        oface(mb, [Q(sg * hw_, zo, -td), Q(sg * hw_, zo, bd - pd), Q(sg * (hw_ - 0.5), zo, bd - pd), Q(sg * (hw_ - 0.5), zo, -td)], GR, (0, 0, -1))
        oface(mb, [Q(sg * (hw_ - 0.5), zo, -td), Q(sg * (hw_ - 0.5), zo, bd - pd), Q(sg * (hw_ - 0.5), pt - 0.25, bd - pd), Q(sg * (hw_ - 0.5), pt - 0.25, -td)], GR, (-sg, 0, 0))
        # its roof: a low gable over its whole width back to the frame, the front gable standing over it
        oface(mb, [Q(sg * hw_, pt), Q(0.0, pr), Q(0.0, pr, bd - pd), Q(sg * hw_, pt, bd - pd)], GR, (sg * 0.2, 0, 1))
        oface(mb, [Q(sg * og, pt, -0.3), Q(0.0, pr, -0.3), Q(0.0, pa, -0.3)], GR, (0, 1, 0))
        oface(mb, [Q(sg * og, pt), Q(0.0, pa), Q(0.0, pa, -0.3), Q(sg * og, pt, -0.3)], CP, (sg * 0.5, 0, 1))
        bar(mb, Q, sg * (og + 0.1), pt - 0.03, 0.0, pa + 0.04, 0.16, -0.05, 0.06, CP)
    oface(mb, [Q(-hw_, pt - 0.25, -td), Q(hw_, pt - 0.25, -td), Q(hw_, pt - 0.25, bd - pd), Q(-hw_, pt - 0.25, bd - pd)], 'plaster_white', (0, 0, -1))
    # the school's badge in the gable, plaques and lanterns on the piers
    c = Q(0.0, pt + (pa - pt) * 0.42, 0.03)
    mb.xf = XF @ Matrix.Translation(Vector(c)) @ Matrix.Rotation(math.pi / 2, 4, 'X')
    mb.cylinder((0.0, 0.0), 0.34, -0.03, 0.03, 'bronze', seg=20)
    mb.xf = XF
    for sg in (-1, 1):
        s = sg * (o1 + o2) / 2
        mb.quad(Q(s - 0.26, 1.55, 0.03), Q(s + 0.26, 1.55, 0.03), Q(s + 0.26, 1.95, 0.03), Q(s - 0.26, 1.95, 0.03), 'bronze_patina')
        lx = Q(sg * (o1 - 0.22), 2.25, 0.2)
        mb.box((lx[0], lx[1], 2.25), (0.2, 0.2, 0.34), 'globe')
        mb.box((lx[0], lx[1], 2.46), (0.26, 0.26, 0.08), 'metal_dark')
        mb.box((lx[0], lx[1], 2.05), (0.26, 0.26, 0.06), 'metal_dark')
    # the wall in the porch: glass doors in the middle, granite either side
    dw, dh = 2.4, 3.0
    Pd = lambda s, z, d=0.0: Pf(s, z, d + bd - ft)        # (under the frame's back)
    flat_wall(mb, Pd, ua, uc - dw, zbot, z0f, GR)
    flat_wall(mb, Pd, uc + dw, ub, zbot, z0f, GR)
    flat_wall(mb, Pd, uc - dw, uc + dw, dh, z0f, GR)
    shopfront(mb, Pd, uc - dw, uc + dw, 0.0, dh, -0.25, bays=6, door_h=2.3, frame='frame_dark')
    for s, sg in ((uc - dw, 1), (uc + dw, -1)):
        sface(Pd, s, 0.0, -0.25, 0.0, dh, GR, sg)
    hface(Pd, uc - dw, uc + dw, 0.0, -0.25, dh, GR, up=-1)
    vestibule(mb, Pd, uc - dw, uc + dw, 0.0, dh, -0.27, 5.0, lights=2)
    # ----- the terrace before it: a paved slab over the car park's level, a planter along its retaining wall; the
    # porch's floor and the flight down to it
    Tr = pl['terrace']
    t0, t1, tw, tv0, zt, zlo = Tr['u0'], Tr['u1'], Tr['wall'], Tr['v0'], Tr['z'], Tr['low'] - 1.5
    mb.face([(t0, tv0, zt), (t1, tv0, zt), (t1, 0.0, zt), (t0, 0.0, zt)], 'pavers')
    WALK_FACES.append([W_(t0, tv0, zt), W_(t1, tv0, zt), W_(t1, 0.0, zt), W_(t0, 0.0, zt)])
    zp = zt + 0.9                                         # the planter's rim and the parapet's top
    for (a, c), mat in (((t1, t1 + 0.3), CP), ((tw - 0.3, tw), CP)):       # the planter's two walls along u
        mb.box(((a + c) / 2, tv0 / 2, (zp + zt - 0.3) / 2), (c - a, -tv0, zp - zt + 0.3), 'stone_granite', mats={'top': mat})
    mb.box(((t1 + tw) / 2, tv0 + 0.15, (zp + zt - 0.3) / 2), (tw - t1, 0.3, zp - zt + 0.3), 'stone_granite', mats={'top': CP})
    mb.face([(t1 + 0.3, tv0 + 0.3, zp - 0.15), (tw - 0.3, tv0 + 0.3, zp - 0.15), (tw - 0.3, 0.0, zp - 0.15), (t1 + 0.3, 0.0, zp - 0.15)], 'grass')
    oface(mb, [(tw, tv0, zlo), (tw, 0.0, zlo), (tw, 0.0, zt - 0.3), (tw, tv0, zt - 0.3)], 'stone_granite', (1, 0, 0))   # the retaining wall (the planter's wall over it)
    oface(mb, [(t0 - 0.3, tv0, zlo), (tw, tv0, zlo), (tw, tv0, zt), (t0 - 0.3, tv0, zt)], 'stone_granite', (0, -1, 0))
    mb.box((t0 - 0.15, tv0 / 2, (zp + zt - 1.5) / 2), (0.3, -tv0, zp - zt + 1.5), 'stone_granite', mats={'top': CP})   # the north-west parapet
    for x in (t0 - 0.15, tw - 0.15):                      # steel rails on the parapet and on the planter's outer wall
        mb.box((x, tv0 / 2, zp + 0.28), (0.05, -tv0 - 0.3, 0.05), 'frame_silver')
        n = int(-tv0 / 2.0)
        for k in range(n + 1):
            mb.box((x, tv0 + 0.2 + (-tv0 - 0.4) * k / n, zp + 0.14), (0.04, 0.04, 0.28), 'frame_silver')
    # (the porch's floor: 2 cm in from the piers' faces, only up to the vestibule's floor behind the doors and 1 cm
    # under the flight's landing, which runs 1.2 m on into it -- faces in one plane flickered, a player's note of
    # 2026-11-30)
    vb_ = -(bd - ft) + 0.27
    mb.box((uc, (vb_ - pd + 0.02) / 2, (zt - 0.5 - 0.01) / 2), (2 * hw_ - 0.04, vb_ + pd - 0.02, -zt + 0.5 - 0.01), 'stone_step',
           mats={'top': 'stone_step'})
    WALK_FACES.append([W_(uc - hw_, -pd, 0.0), W_(uc + hw_, -pd, 0.0), W_(uc + hw_, -(bd - ft) + 0.3, 0.0), W_(uc - hw_, -(bd - ft) + 0.3, 0.0)])
    stair_flight(mb, uc, -pd, 2 * hw_ - 0.7, 0.0, mat='stone_step', landing=0.3, tread=0.44, flare=0.0, rail=True,
                 rail_mat='frame_silver', gfn=lambda x, y: zt, risers=5)
    rnd = pl.get('round')
    if not rnd:
        return [mb]
    # ----- round it (#233; tools/kli97.py plan_round, reference/고증/3.27): the retaining wall on past the slab to the
    # yard's end, its coping 0.25 m over the yard
    we, yv, yz = rnd['wall_end'], rnd['yard_v'], rnd['yard_z']
    ywall = lambda v: (zt - 0.05) + (yz - zt + 0.05) * min(1.0, max(0.0, (tv0 - v) / (tv0 - yv)))
    def lowv(v):                                          # (the island's ground east of it, 1 m under)
        bv, bz = rnd['bank_v'], rnd['bank_z']
        for k in range(len(bv) - 1):
            if bv[k + 1] <= v <= bv[k]:
                return bz[k] + (bz[k + 1] - bz[k]) * (bv[k] - v) / (bv[k] - bv[k + 1]) - 1.0
        return (bz[0] if v > bv[0] else bz[-1]) - 1.0
    vs = [tv0, yv, we] if we < yv else [tv0, we]
    for va_, vb_ in zip(vs[:-1], vs[1:]):
        za, zb = ywall(va_) + 0.25, ywall(vb_) + 0.25
        la, lb = min(zlo, lowv(va_)), min(zlo, lowv(vb_))
        oface(mb, [(tw, va_, la), (tw, vb_, lb), (tw, vb_, zb), (tw, va_, za)], 'stone_granite', (1, 0, 0))
        oface(mb, [(tw - 0.3, va_, za - 0.6), (tw - 0.3, vb_, zb - 0.6), (tw - 0.3, vb_, zb), (tw - 0.3, va_, za)], 'stone_granite', (-1, 0, 0))
        oface(mb, [(tw - 0.3, va_, za), (tw - 0.3, vb_, zb), (tw, vb_, zb), (tw, va_, za)], CP, (0, 0, 1))
    oface(mb, [(tw - 0.3, we, ywall(we) - 0.35), (tw, we, lowv(we)), (tw, we, ywall(we) + 0.25), (tw - 0.3, we, ywall(we) + 0.25)], 'stone_granite', (0, -1, 0))
    # the rear porches (web1127): their floors at the stairs' landing.  The south-east one on a paved step of the yard
    # (rear_base), a flight of its own in front between low granite cheeks; the north-west one's down a flight from the
    # lane between two retaining walls to its floor
    pw_, pdp = pl['rear_porch'][0], pl['rear_porch'][1]
    for kb, (u0, u1, d) in enumerate(bays):
        um, zf = (u0 + u1) / 2, rnd['rear_floor'][kb]
        if kb == 1:
            va, vb = W + d, W + d + pdp
            tr, sw = 0.32, 0.55 * pw_ + 0.6
            # (down to the ground at its foot: the yard's step falls on to the lane, the scans' 49.7 - 50.2 m at v 23.0,
            # 49.1 - 49.5 m at 26.0; the lower risers stand for the yard's own steps there)
            for n_s in range(4, 17):
                zb_ = across(gl, um - sw / 2, um + sw / 2, vb + n_s * tr + 0.1) - 0.03
                if (zf - zb_) / n_s <= 0.175:
                    break
            mb.box((um, (va + vb) / 2, (zf + zb_ - 0.6) / 2), (pw_ - 0.02, vb - va - 0.02, zf - zb_ + 0.6), 'stone_step', mats={'top': 'stone_step'})
            rs = (zf - zb_) / n_s
            for k in range(1, n_s + 1):
                top = zf - k * rs
                y0 = vb + (k - 1) * tr
                mb.box((um, y0 + tr / 2 + 0.01, (top + zb_ - 0.6) / 2), (sw, tr + 0.02, top - zb_ + 0.6), 'stone_step')
            yf = vb + n_s * tr
            for su in (-1, 1):                            # (the cheeks, sloping down with the flight)
                xa, xb = um + su * sw / 2, um + su * (sw / 2 + 0.3)
                for xx, nx in ((xa, -su), (xb, su)):
                    oface(mb, [(xx, vb, zb_ - 0.3), (xx, yf, zb_ - 0.3), (xx, yf, zb_ + 0.35), (xx, vb, zf + 0.45)], 'stone_granite', (nx, 0, 0))
                oface(mb, [(xa, vb, zf + 0.45), (xb, vb, zf + 0.45), (xb, yf, zb_ + 0.35), (xa, yf, zb_ + 0.35)], CP, (0, 0.3, 1))
                oface(mb, [(xa, yf, zb_ - 0.3), (xb, yf, zb_ - 0.3), (xb, yf, zb_ + 0.35), (xa, yf, zb_ + 0.35)], 'stone_granite', (0, 1, 0))
            WALK_FACES.append([W_(um - pw_ / 2, va, zf), W_(um + pw_ / 2, va, zf), W_(um + pw_ / 2, vb, zf), W_(um - pw_ / 2, vb, zf)])
            WALK_FACES.append([W_(um - sw / 2, vb, zf), W_(um + sw / 2, vb, zf), W_(um + sw / 2, yf, zb_), W_(um - sw / 2, yf, zb_)])
    P_ = rnd['pit']
    w0, w1, t_ = P_['walls'][0], P_['walls'][1], P_['t']
    zf, ztop = P_['floor'], P_['top_z']
    n_r = int(round((ztop - zf) / 0.155))
    yface = P_['end_v'] - 1.2
    y_foot = yface - n_r * P_['tread']
    xm, wid = (w0 + w1) / 2, w1 - w0 - t_
    stair_flight(mb, xm, yface, wid, ztop, n=n_r, mat='stone_step', landing=0.0, tread=P_['tread'], flare=0.0,
                 zbot=zf, ground=zf - 0.5)
    mb.face([(w0 + t_ / 2, W, zf), (w1 - t_ / 2, W, zf), (w1 - t_ / 2, y_foot, zf), (w0 + t_ / 2, y_foot, zf)][::-1], 'stone_step')
    WALK_FACES.append([W_(w0 + t_ / 2, W, zf), W_(w1 - t_ / 2, W, zf), W_(w1 - t_ / 2, y_foot, zf), W_(w0 + t_ / 2, y_foot, zf)])
    ztw = P_['wall_top']
    wtop = lambda v: ztw if v <= P_['end_v'] - 1.0 else ztw + (ztop + 0.1 - ztw) * (v - P_['end_v'] + 1.0)
    for uw in (w0, w1):
        a, b = uw - t_ / 2, uw + t_ / 2
        for va_, vb_ in ((W, P_['end_v'] - 1.0), (P_['end_v'] - 1.0, P_['end_v'])):
            for uu, nx in ((a, -1), (b, 1)):
                oface(mb, [(uu, va_, zf - 0.3), (uu, vb_, zf - 0.3), (uu, vb_, wtop(vb_)), (uu, va_, wtop(va_))], 'stone_granite', (nx, 0, 0))
            oface(mb, [(a, va_, wtop(va_)), (b, va_, wtop(va_)), (b, vb_, wtop(vb_)), (a, vb_, wtop(vb_))], CP, (0, 0, 1))
        oface(mb, [(a, P_['end_v'], zf - 0.3), (b, P_['end_v'], zf - 0.3), (b, P_['end_v'], wtop(P_['end_v'])), (a, P_['end_v'], wtop(P_['end_v']))],
              'stone_granite', (0, 1, 0))
    # the plant yard off the north-west end: a walled yard, two round cooling towers in it (their fans' grilles on top)
    Pl = rnd['plant']
    a0, a1, b0, b1 = Pl['yard']
    zp, zw = Pl['floor'], Pl['floor'] + Pl['wall']
    mb.face([(a0, b0, zp), (a1, b0, zp), (a1, b1, zp), (a0, b1, zp)], 'concrete')
    for (q0, q1, r0, r1) in ((a0, a1, b0, b0 + 0.2), (a0, a1, b1 - 0.2, b1), (a0, a0 + 0.2, b0, b1), (a1 - 0.2, a1, b0, b1)):
        mb.box(((q0 + q1) / 2, (r0 + r1) / 2, (zw + zp - 2.5) / 2), (q1 - q0, r1 - r0, zw - zp + 2.5), 'concrete', mats={'top': CP})
    for cu, cv, r in Pl['towers']:
        mb.cylinder((cu, cv), r, zp, Pl['top'] - 0.35, 'paint_white', seg=24, cap_top=False)
        mb.cylinder((cu, cv), r + 0.05, Pl['top'] - 0.35, Pl['top'], 'paint_white', seg=24, cap_top=False)
        mb.cylinder((cu, cv), r * 0.8, Pl['top'] - 0.6, Pl['top'] - 0.1, 'metal_dark', seg=24)
        mb.cylinder((cu, cv), 0.25, Pl['top'] - 0.1, Pl['top'] + 0.05, 'metal', seg=12)
    out_ = [mb]
    # the decks over the cells whose nodes went down (tools/kli97.py grade, deck_polys): the ground's own look, walked on
    for key in ('yard', 'back'):
        kd = CAMPUS.get('kli97', {}).get(key)
        if kd:
            dk = MeshBuilder('lm_kli_' + key)
            for f in kd['f']:
                q = [tuple(kd['v'][i]) for i in f]
                dk.face(q, 'terrain_drape')
                WALK_FACES.append(q)
            out_.append(dk)
    return out_


def alumni():
    """동문회관 (1993.5; tools/alumni97.py, reference/고증/3.28)."""
    b = bld(473014385)
    pl = b.get('plan')
    if not pl:
        return []
    L, W = pl['L'], pl['W']
    mb = MeshBuilder('lm_alumni')
    XF = local_frame(pl['o'][0], pl['o'][1], math.radians(pl['ang']), pl['floor'])
    mb.xf = XF
    gl = local_ground(mb)
    WH, TR, RF, GL, GT, FR, CAN = 'stone_panel_white', 'stone_trim', 'roof_tile_red', 'glass', 'glass_bronze', 'frame_dark', 'metal_dark'
    F2, F3, ZC, ZP, ZR = pl['f2'], pl['f3'], pl['z_cornice'], pl['z_parapet'], pl['z_ridge']
    zbot = -1.5
    zback = pl['z_back'] - 1.2                            # (the walls' feet where the ground behind stands a storey up)
    SILL, WHT = 0.95, 1.85
    Pf = lambda s, z, d=0.0: (s, -d, z)
    Pb = lambda s, z, d=0.0: (L - s, W + d, z)
    Pe = lambda s, z, d=0.0: (L + d, s, z)
    Pw = lambda s, z, d=0.0: (-d, W - s, z)

    def along(P):
        return tuple(Vector(P(1, 0, 0)) - Vector(P(0, 0, 0)))

    def sface(P, s, d0, d1, z0, z1, mat, sg):
        """a face across the wall P at s, from depth d0 to d1, facing sg along the wall"""
        t = along(P)
        oface(mb, [P(s, z0, d0), P(s, z0, d1), P(s, z1, d1), P(s, z1, d0)], mat, (t[0] * sg, t[1] * sg, 0))

    def hface(P, s0, s1, d0, d1, z, mat, up=1):
        oface(mb, [P(s0, z, d0), P(s1, z, d0), P(s1, z, d1), P(s0, z, d1)], mat, (0, 0, up))

    def course(P, s0, s1, z0, z1, out, mat=TR, ends=(True, True)):
        """a band standing `out` off the wall P over [z0, z1]"""
        flat_wall(mb, P, s0, s1, z0, z1, mat, d=out)
        hface(P, s0, s1, 0.0, out, z0, mat, up=-1)
        hface(P, s0, s1, 0.0, out, z1, mat)
        for s, on, sg in ((s0, ends[0], -1), (s1, ends[1], 1)):
            if on:
                sface(P, s, 0.0, out, z0, z1, mat, sg)

    def window(P, sc, w, zs, zh, cols=1, rows=2, d=0.22, wall=WH, glass=GL):
        a, c = sc - w / 2, sc + w / 2
        reveal(mb, P, a, c, zs, zh, d, wall)
        glazing(mb, P, a, c, zs, zh, -d, cols, rows, FR, glass=glass, fw=0.06)
        course(P, a - 0.1, c + 0.1, zs - 0.12, zs, 0.07)

    def arch_at(pts, s):
        for (s0, z0), (s1, z1) in zip(pts, pts[1:]):
            if s0 - 1e-9 <= s <= s1 + 1e-9:
                return z0 + (z1 - z0) * (s - s0) / max(1e-9, s1 - s0)
        return pts[0][1]

    def arch_glass(P, a, c, z0, zs, kind, d, cols, rows, glass, wall, fw=0.07):
        """the jambs, sill, glass and bars of an arched opening [a, c] from z0, its arch springing at zs"""
        pts = arch_points(a, c, zs, kind, 12)
        top = max(z for _, z in pts)
        mb.quad(P(a, z0, 0), P(a, z0, -d), P(c, z0, -d), P(c, z0, 0), wall)
        mb.quad(P(a, zs, 0), P(a, zs, -d), P(a, z0, -d), P(a, z0, 0), wall)
        mb.quad(P(c, z0, 0), P(c, z0, -d), P(c, zs, -d), P(c, zs, 0), wall)
        mb.face([P(a, z0, -d), P(c, z0, -d)] + [P(s, z, -d) for s, z in reversed(pts)], glass,
                panes=(max(1, round((c - a) / 3.0)), max(1, round((top - z0) / 3.6))))
        f0, f1 = -d, -d + 0.06
        for k in range(cols + 1):
            s = a + (c - a) * k / cols
            bar(mb, P, s, z0, s, max(z0 + 0.05, arch_at(pts, s) - 0.01), fw if 0 < k < cols else fw * 1.4, f0, f1, FR)
        for z in rows:
            sa, sb = a, c
            if z > zs:
                ins = [s for s, zz in ((a + (c - a) * i / 80, arch_at(pts, a + (c - a) * i / 80)) for i in range(81)) if zz >= z]
                if len(ins) < 2:
                    continue
                sa, sb = ins[0], ins[-1]
            bar(mb, P, sa, z, sb, z, fw, f0, f1, FR)
        bar(mb, P, a, z0 + fw * 0.7, c, z0 + fw * 0.7, fw * 1.4, f0, f1, FR)
        for (s0, za), (s1, zb_) in zip(pts, pts[1:]):
            bar(mb, P, s0, za - 0.03, s1, zb_ - 0.03, fw * 1.3, f0, f1, FR)
        return pts, top

    def arch_spandrel(P, pts, ztop, d, mat):
        for (sa, za), (sb, zb_) in zip(pts, pts[1:]):
            mb.quad(P(sa, za, 0), P(sb, zb_, 0), P(sb, ztop, 0), P(sa, ztop, 0), mat)
            mb.quad(P(sb, zb_, 0), P(sa, za, 0), P(sa, za, -d), P(sb, zb_, -d), mat)

    def gable_face(P, sc, hw, zb, zsh, zpk, ww, z0, zs, kind='round', d=0.25, cols=1, rows=(), glass=GL, wall=WH):
        """a gabled wall on P: sc its middle, hw its half width, from zb, its shoulders at zsh, its peak at zpk; in it
        an arched opening ww wide from z0, springing at zs"""
        a, c = sc - ww / 2, sc + ww / 2
        pts, top = arch_glass(P, a, c, z0, zs, kind, d, cols, rows, glass, wall)
        zc = top + 0.02
        ge = lambda z: hw if z <= zsh else hw * (zpk - z) / (zpk - zsh)        # the gable's half width at z
        if z0 > zb:
            flat_wall(mb, P, sc - hw, sc + hw, zb, z0, wall)
        zw = max(z0, zb)
        for sg in (-1, 1):
            e, i = sc + sg * hw, sc + sg * ww / 2
            poly = [P(e, zw), P(i, zw), P(i, zc)]
            poly += [P(sc + sg * ge(zc), zc), P(e, zsh)] if zc > zsh else [P(e, zc)]
            oface(mb, poly, wall, tuple(Vector(P(0, 0, 1)) - Vector(P(0, 0, 0))))
        arch_spandrel(P, pts, zc, d, wall)
        if zc > zsh:
            mb.face([P(sc - ge(zc), zc), P(sc + ge(zc), zc), P(sc, zpk)], wall)
        else:
            mb.face([P(sc - hw, zc), P(sc + hw, zc), P(sc + hw, zsh), P(sc, zpk), P(sc - hw, zsh)], wall)

    def arch_window(P, sc, w, z0, zs, ztop, kind='segment', d=0.3, cols=3, rows=(), glass=GL, wall=WH):
        """an arched opening in a wall whose hole runs to ztop (wall_holes): the wall over the arch"""
        pts, top = arch_glass(P, sc - w / 2, sc + w / 2, z0, zs, kind, d, cols, rows, glass, wall)
        arch_spandrel(P, pts, ztop, d, wall)

    # ----- the roof: two slopes between the gabled ends, behind the parapets
    PT = 0.35                                              # the parapet's thickness
    ZE = ZP - 0.3
    sl = (ZR - ZE) / (W / 2 - PT)
    roof_z = lambda v: ZE + (min(v, W - v) - PT) * sl

    def roof_v(z, sg):
        """where the slope facing sg (-1 the front) stands at the height z"""
        t = PT + max(0.0, min(W / 2 - PT, (z - ZE) / sl))
        return t if sg < 0 else W - t

    oface(mb, [(PT, PT, ZE), (L - PT, PT, ZE), (L - PT, W / 2, ZR), (PT, W / 2, ZR)], RF, (0, -0.5, 1))
    oface(mb, [(PT, W - PT, ZE), (L - PT, W - PT, ZE), (L - PT, W / 2, ZR), (PT, W / 2, ZR)], RF, (0, 0.5, 1))
    for u in pl['firewalls']:                              # the walls standing through the roof inside the two ends
        for sg in (-1, 1):
            oface(mb, [(u + sg * 0.15, PT, ZE - 0.1), (u + sg * 0.15, W - PT, ZE - 0.1), (u + sg * 0.15, W - PT, ZE + 0.45),
                       (u + sg * 0.15, W / 2, ZR + 0.45), (u + sg * 0.15, PT, ZE + 0.45)], WH, (sg, 0, 0))
        oface(mb, [(u - 0.15, PT, ZE + 0.45), (u + 0.15, PT, ZE + 0.45), (u + 0.15, W / 2, ZR + 0.45), (u - 0.15, W / 2, ZR + 0.45)], TR, (0, -0.5, 1))
        oface(mb, [(u - 0.15, W - PT, ZE + 0.45), (u + 0.15, W - PT, ZE + 0.45), (u + 0.15, W / 2, ZR + 0.45), (u - 0.15, W / 2, ZR + 0.45)], TR, (0, 0.5, 1))

    def parapet(P, s0, s1):
        hface(P, s0, s1, 0.0, -PT, ZP, TR)
        t = Vector(P(0, 0, 1)) - Vector(P(0, 0, 0))
        oface(mb, [P(s0, ZE - 0.1, -PT), P(s1, ZE - 0.1, -PT), P(s1, ZP, -PT), P(s0, ZP, -PT)], WH, tuple(-t))

    D = pl['dormer']

    def dormer(P, sc, sg):
        """a wall dormer standing on the parapet: a gabled front with an arched window, its roof running back"""
        hw, zsh, zpk = D['w'] / 2, ZP + D['sh'], ZP + D['pk']
        gable_face(P, sc, hw, ZP, zsh, zpk, D['ww'], ZP + D['sill'], ZP + D['spring'], d=0.18, rows=(ZP + D['spring'],))
        bar(mb, P, sc - hw - 0.04, zsh - 0.03, sc, zpk + 0.03, 0.14, -0.2, 0.08, TR)               # the copings
        bar(mb, P, sc, zpk + 0.03, sc + hw + 0.04, zsh - 0.03, 0.14, -0.2, 0.08, TR)
        course(P, sc - hw - 0.06, sc - hw + 0.3, zsh - 0.28, zsh, 0.08)                            # the kneelers
        course(P, sc + hw - 0.3, sc + hw + 0.06, zsh - 0.28, zsh, 0.08)
        # (a shallow house on the eaves, D['depth'] deep in the scans: its back a gabled wall over the roof)
        vf = 0.0 if sg < 0 else W
        v0 = PT if sg < 0 else W - PT
        vd = vf - sg * D['depth']
        zd = roof_z(vd)
        o, t = Vector(P(sc, 0, 0)), Vector(along(P))
        ea, eb = o - t * hw, o + t * hw
        for s, e in ((-1, ea), (1, eb)):
            oface(mb, [(e.x, vf, ZE), (e.x, vf, zsh), (e.x, vd, zsh), (e.x, vd, zd), (e.x, v0, ZE)], WH, tuple(t * s))
            oface(mb, [(e.x, vf, zsh), (o.x, vf, zpk), (o.x, vd, zpk), (e.x, vd, zsh)], RF, (t.x * s * 0.5, 0, 1))
        oface(mb, [(ea.x, vd, zd), (eb.x, vd, zd), (eb.x, vd, zsh), (o.x, vd, zpk), (ea.x, vd, zsh)], WH, (0, -sg, 0))

    def storeys(P, s0, s1, wins, arches=(), zlow=0.0, ends=(False, False), sg=-1, dormers=(), blocks=True):
        """a run of wall over [s0, s1]: arched openings in the ground storey, the windows of the two storeys over it
        (wins: (middle, width)), the string courses, the cornice and the parapet with its wall dormers"""
        A = pl['arch']
        holes = [(sc - w / 2, sc + w / 2, A['z0'], A['top']) for sc, w in arches]
        holes += [(sc - w / 2, sc + w / 2, f + SILL, f + SILL + WHT) for f in (F2, F3) for sc, w in wins]
        holes += [(sc - D['ww'] / 2, sc + D['ww'] / 2, ZP + D['sill'], ZP) for sc in dormers]
        wall_holes(mb, P, s0, s1, zlow, ZP, WH, holes)
        for sc, w in arches:
            arch_window(P, sc, w, A['z0'], A['spring'], A['top'], cols=3, rows=(A['spring'] - 0.3,))
            course(P, sc - w / 2 - 0.25, sc + w / 2 + 0.25, A['top'] + 0.12, A['top'] + 0.34, 0.3)       # the brow over it
        for f in (F2, F3):
            for sc, w in wins:
                window(P, sc, w, f + SILL, f + SILL + WHT, cols=2 if w > 1.6 else 1)
        course(P, s0, s1, F2 - 0.3, F2, 0.12, ends=ends)
        course(P, s0, s1, F3 - 0.16, F3, 0.06, ends=ends)
        course(P, s0, s1, ZC, ZC + 0.4, 0.3, ends=ends)                                          # the cornice
        if blocks:
            n = max(1, int(round((s1 - s0) / 0.9)))
            for k in range(n):                                                                 # (its blocks)
                s = s0 + (k + 0.5) * (s1 - s0) / n
                course(P, s - 0.16, s + 0.16, ZC - 0.22, ZC, 0.18)
        parapet(P, s0, s1)
        for sc in dormers:
            dormer(P, sc, sg)

    # ----- the front: the cross block's gabled end (the stair tower) in the middle, a wing either side
    T = pl['cross']
    ta, tb, tp, fw, fp = T['u0'], T['u1'], T['p'], T['fw'], T['fp']
    tc, tw = (ta + tb) / 2, T['u1'] - T['u0']
    WN, WW = pl['win'], pl['wide']
    zft = T['flank_top']
    for sgn in (-1, 1):
        mid = lambda u: tc + sgn * (tc - u)                    # (the north-east wing mirrors the south-west one)
        end = 0.0 if sgn < 0 else L
        ds = sorted(d for d in pl['dormers'] if (d - tc) * sgn > 0)
        s0, s1 = sorted((end, mid(ta - fw)))
        wide = end - sgn * pl['wide_c']
        wins = [(c + o, WN) for c in ds for o in (-pl['pair_d'], pl['pair_d'])] + [(wide, WW)]
        arches = [(c, pl['arch']['w']) for c in ds + [wide]]
        storeys(Pf, s0, s1, wins, arches, dormers=ds)
        # the pier at the end, a little over the parapet
        e0, e1 = sorted((end, end - sgn * pl['pier']))
        flat_wall(mb, Pf, e0, e1, 0.0, ZP + 0.5, WH, d=0.2)
        sface(Pf, end - sgn * pl['pier'], 0.0, 0.2, 0.0, ZP + 0.5, WH, -sgn)
        sface(Pf, end, 0.0, 0.2, 0.0, ZP + 0.5, WH, sgn)
        hface(Pf, e0, e1, 0.2, -PT, ZP + 0.5, TR)
        oface(mb, [(e0, PT, ZP - 0.4), (e1, PT, ZP - 0.4), (e1, PT, ZP + 0.5), (e0, PT, ZP + 0.5)], WH, (0, 1, 0))
        sface(Pf, end - sgn * pl['pier'], 0.0, -PT, ZP, ZP + 0.5, WH, -sgn)
        course(Pf, e0, e1, ZC, ZC + 0.4, 0.5)
        # the tower's flank: a storey higher than the wings, flat-topped
        f0, f1 = sorted((mid(ta - fw), mid(ta)))
        Pq = lambda s, z, d=0.0: Pf(s, z, d + fp)
        fc = (f0 + f1) / 2
        fwin = [(fc - 0.55, fc + 0.55, f + SILL, f + SILL + WHT) for f in (F2, F3)] + [(fc - 0.55, fc + 0.55, ZC + 1.0, ZC + 2.7),
                                                                                       (fc - 0.55, fc + 0.55, 1.0, 3.0)]
        wall_holes(mb, Pq, f0, f1, 0.0, zft, WH, fwin)
        for h in fwin:
            window(Pq, fc, 1.1, h[2], h[3], wall=WH)
        en = (sgn < 0, sgn > 0)
        course(Pq, f0, f1, F2 - 0.3, F2, 0.12, ends=en)
        course(Pq, f0, f1, ZC, ZC + 0.4, 0.3, ends=en)
        course(Pq, f0, f1, zft - 0.3, zft, 0.1, ends=en)
        so = mid(ta - fw)
        sface(Pq, so, 0.0, -fp, 0.0, ZP, WH, -sgn)
        sface(Pq, so, 0.0, -fp - T['fd'], ZP - 0.4, zft, WH, -sgn)
        hface(Pq, f0, f1, 0.0, -fp - T['fd'], zft, TR)
        oface(mb, [(f0, T['fd'], ZP), (f1, T['fd'], ZP), (f1, T['fd'], zft), (f0, T['fd'], zft)], WH, (0, 1, 0))

    # the tower's front: a gabled wall, in it an arched recess of dark glass over a canted bay
    Pt = lambda s, z, d=0.0: Pf(s, z, d + tp)
    zsh, zap = T['sh'], T['apex']
    gw, gz0 = T['gw'], T['g0']
    zsp = zsh - 0.4 - gw / 2
    zbay = T['bay_top']
    a, c = tc - gw / 2, tc + gw / 2
    rows = [gz0 + k * 1.08 for k in range(1, int((zsp + gw / 2 - gz0) / 1.08) + 1)]
    pts = arch_points(a, c, zsp, 'round', 16)
    rd = T['rd']                                             # the recess's depth
    flat_wall(mb, Pt, ta, a, 0.0, zsh, WH)
    flat_wall(mb, Pt, c, tb, 0.0, zsh, WH)
    dw_, dh_ = T['door_w'], T['door_h']
    wall_holes(mb, Pt, a, c, 0.0, gz0, WH, [(tc - dw_ / 2, tc + dw_ / 2, 0.0, dh_)])
    reveal(mb, Pt, tc - dw_ / 2, tc + dw_ / 2, 0.0, dh_, 0.5, WH)
    glazing(mb, Pt, tc - dw_ / 2, tc + dw_ / 2, 0.0, dh_, -0.5, 4, 2, 'door_frame', glass='glass_door', fw=0.07)
    for (sa, za), (sb, zb_) in zip(pts, pts[1:]):
        mb.quad(Pt(sa, za, 0), Pt(sb, zb_, 0), Pt(sb, zsh, 0), Pt(sa, zsh, 0), WH)
        mb.quad(Pt(sb, zb_, 0), Pt(sa, za, 0), Pt(sa, za, -rd), Pt(sb, zb_, -rd), WH)
    # (the gable in rows of small faces: one triangle's three corners all lie under the copings, and the baked light
    # read there would darken the whole of it)
    gh_ = lambda z: (tb - ta) / 2 * (zap - z) / (zap - zsh)
    for k in range(4):
        z0_, z1_ = zsh + (zap - zsh) * k / 5, zsh + (zap - zsh) * (k + 1) / 5
        for i in range(4):
            f0_, f1_ = -1 + i / 2, -1 + (i + 1) / 2
            mb.face([Pt(tc + gh_(z0_) * f0_, z0_), Pt(tc + gh_(z0_) * f1_, z0_), Pt(tc + gh_(z1_) * f1_, z1_), Pt(tc + gh_(z1_) * f0_, z1_)], WH)
    z0_ = zsh + (zap - zsh) * 0.8
    mb.face([Pt(tc - gh_(z0_), z0_), Pt(tc + gh_(z0_), z0_), Pt(tc, zap)], WH)
    mb.quad(Pt(a, zsp, 0), Pt(a, zsp, -rd), Pt(a, gz0, -rd), Pt(a, gz0, 0), WH)
    mb.quad(Pt(c, gz0, 0), Pt(c, gz0, -rd), Pt(c, zsp, -rd), Pt(c, zsp, 0), WH)
    mb.quad(Pt(a, gz0, 0), Pt(a, gz0, -rd), Pt(c, gz0, -rd), Pt(c, gz0, 0), WH)
    mb.face([Pt(a, zbay, -rd), Pt(c, zbay, -rd)] + [Pt(s, z, -rd) for s, z in reversed(pts)], GT, panes=(2, 2))
    mb.quad(Pt(a, gz0, -rd), Pt(c, gz0, -rd), Pt(c, zbay, -rd), Pt(a, zbay, -rd), 'void_black')
    f0, f1 = -rd, -rd + 0.07
    nc = T['cols']
    for k in range(nc + 1):
        s = a + (c - a) * k / nc
        bar(mb, Pt, s, zbay, s, max(zbay + 0.05, arch_at(pts, s) - 0.01), 0.08 if 0 < k < nc else 0.12, f0, f1, FR)
    for z in rows:
        if z <= zbay + 0.2:
            continue
        ins = [s for s in (a + (c - a) * i / 100 for i in range(101)) if arch_at(pts, s) >= z or z <= zsp]
        if len(ins) > 1:
            bar(mb, Pt, ins[0], z, ins[-1], z, 0.08, f0, f1, FR)
    for (s0, za), (s1, zb_) in zip(pts, pts[1:]):
        bar(mb, Pt, s0, za - 0.04, s1, zb_ - 0.04, 0.11, f0, f1, FR)
    bp, bi = T['bay_p'], T['bay_in']
    bay = [(a + 0.12, -tp + rd * 0.5), (a + bi, -tp - bp), (c - bi, -tp - bp), (c - 0.12, -tp + rd * 0.5)]
    for (p, q) in zip(bay, bay[1:]):
        Pg, Lg, tg, ng = edge_P(p, q)
        ncol = max(1, round(Lg / 1.2))
        mb.quad(Pg(0, gz0), Pg(Lg, gz0), Pg(Lg, zbay), Pg(0, zbay), GT, panes=(1, max(1, round((zbay - gz0) / 3.7))))
        for k in range(ncol + 1):
            bar(mb, Pg, Lg * k / ncol, gz0, Lg * k / ncol, zbay, 0.08, 0.0, 0.06, FR)
        for z in [gz0 + 0.05] + [r for r in rows if r < zbay - 0.3] + [zbay - 0.05]:
            bar(mb, Pg, 0, z, Lg, z, 0.09, 0.0, 0.07, FR)
        for z0_, z1_ in ((F2 - 0.45, F2 + 0.1), (F3 - 0.45, F3 + 0.1), (ZC - 0.25, ZC + 0.3)):          # the spandrels at the floors
            mb.quad(Pg(0, z0_, 0.02), Pg(Lg, z0_, 0.02), Pg(Lg, z1_, 0.02), Pg(0, z1_, 0.02), 'trim_black')
    mb.face([(p[0], p[1], zbay) for p in bay], CAN)
    mb.face([(p[0], p[1], gz0) for p in reversed(bay)], CAN)
    ez, er = zap - T['emblem'][0], T['emblem'][1]
    ring = [(tc + er * math.cos(2 * math.pi * k / 20), ez + er * math.sin(2 * math.pi * k / 20)) for k in range(20)]
    mb.face([Pt(s, z, 0.06) for s, z in ring], TR)
    for (s0, z0_), (s1, z1_) in zip(ring, ring[1:] + ring[:1]):
        mb.quad(Pt(s0, z0_, 0.0), Pt(s1, z1_, 0.0), Pt(s1, z1_, 0.06), Pt(s0, z0_, 0.06), TR)
    # (the cross block: its sides over the wings' roof, its roof, its gable to the back, the copings)
    vb = W + T['back']
    for s, sg in ((ta, -1), (tb, 1)):
        oface(mb, [(s, -tp, 0.0), (s, 0.0, 0.0), (s, 0.0, zsh), (s, -tp, zsh)], WH, (sg, 0, 0))
        oface(mb, [(s, 0.0, ZP - 0.4), (s, W, ZP - 0.4), (s, W, zsh), (s, 0.0, zsh)], WH, (sg, 0, 0))
        oface(mb, [(s, W, zback), (s, vb, zback), (s, vb, zsh), (s, W, zsh)], WH, (sg, 0, 0))
        oface(mb, [(s - sg * 0.0, -tp - 0.25, zsh), (tc, -tp - 0.25, zap), (tc, vb + 0.25, zap), (s, vb + 0.25, zsh)], RF, (sg * 0.5, 0, 1))
        course(lambda s_, z, d=0.0, x=s, g=sg: (x + g * d, (-tp + s_) if g > 0 else (vb - s_), z), 0.0, vb + tp, zsh - 0.3, zsh, 0.12, ends=(False, False))
    Pr = lambda s, z, d=0.0: (tb - s, vb + d, z)
    gable_face(Pr, tw / 2, tw / 2, zback, zsh, zap, 2.2, zsh - 3.6, zsh - 1.6, d=0.25, cols=2, rows=(zsh - 1.6,), glass=GT)
    for P_ in (Pt, lambda s, z, d=0.0: (tb + ta - s, vb + d, z)):
        bar(mb, P_, ta - 0.1, zsh - 0.06, tc, zap + 0.06, 0.26, -0.5, 0.14, TR)
        bar(mb, P_, tc, zap + 0.06, tb + 0.1, zsh - 0.06, 0.26, -0.5, 0.14, TR)
        for s0, s1 in ((ta - 0.14, ta + T['knee']), (tb - T['knee'], tb + 0.14)):                # the kneelers
            course(P_, s0, s1, zsh - 0.45, zsh + 0.1, 0.14)
    course(Pt, ta, a - 0.3, ZC, ZC + 0.4, 0.3)
    course(Pt, c + 0.3, tb, ZC, ZC + 0.4, 0.3)
    course(Pt, ta, a - 0.3, F2 - 0.3, F2, 0.12)
    course(Pt, c + 0.3, tb, F2 - 0.3, F2, 0.12)

    def zigzag(s0, s1, yw, proj, z, h, n, mat=CAN, fascia=0.25):
        """a canopy of n small gables side by side over [s0, s1], standing proj out of the plane y = yw: ridges at z"""
        y1_ = yw - proj
        for k in range(n):
            sa, sb = s0 + (s1 - s0) * k / n, s0 + (s1 - s0) * (k + 1) / n
            sm = (sa + sb) / 2
            mb.face([(sa, y1_, z - h), (sb, y1_, z - h), (sm, y1_, z)], mat)
            oface(mb, [(sa, y1_, z - h), (sm, y1_, z), (sm, yw, z), (sa, yw, z - h)], mat, (-0.5, 0, 1))
            oface(mb, [(sb, y1_, z - h), (sm, y1_, z), (sm, yw, z), (sb, yw, z - h)], mat, (0.5, 0, 1))
        oface(mb, [(s0, y1_, z - h), (s1, y1_, z - h), (s1, yw, z - h), (s0, yw, z - h)], 'trim_black', (0, 0, -1))
        oface(mb, [(s0, y1_, z - h - fascia), (s1, y1_, z - h - fascia), (s1, y1_, z - h), (s0, y1_, z - h)], mat, (0, -1, 0))
        for s, sg in ((s0, -1), (s1, 1)):
            oface(mb, [(s, y1_, z - h - fascia), (s, yw, z - h - fascia), (s, yw, z - h), (s, y1_, z - h)], mat, (sg, 0, 0))

    cw, cd, ct = T['canopy']
    zigzag(tc - cw / 2, tc + cw / 2, -tp, cd, ct, 0.9, 3)
    for s in (tc - cw / 2 + 0.2, tc + cw / 2 - 0.2):                                          # (its two posts)
        mb.box((s, -tp - cd + 0.2, (ct - 1.1) / 2), (0.16, 0.16, ct - 1.1), CAN)

    # ----- the gabled ends: a tall arched window of dark glass in each, three arched openings in the ground storey
    G = pl['gable']
    zg = ZR + G['over']
    A = pl['arch']
    for P in (Pw, Pe):
        zsp_ = G['crown'] - G['w'] / 2
        grows = [G['sill'] + k * 1.1 for k in range(1, int((G['crown'] - G['sill']) / 1.1) + 1)]
        ar = [(W / 2 + o, A['w']) for o in G['arches']]
        wall_holes(mb, P, 0.0, W, zbot, G['sill'], WH, [(sc - w / 2, sc + w / 2, A['z0'], A['top']) for sc, w in ar])
        for sc, w in ar:
            arch_window(P, sc, w, A['z0'], A['spring'], A['top'], cols=3, rows=(A['spring'] - 0.3,))
            course(P, sc - w / 2 - 0.25, sc + w / 2 + 0.25, A['top'] + 0.12, A['top'] + 0.34, 0.3)
        gable_face(P, W / 2, W / 2, G['sill'], ZP + 0.35, zg, G['w'], G['sill'], zsp_, d=0.3, cols=G['cols'], rows=grows, glass=GT)
        bar(mb, P, -0.1, ZP + 0.3, W / 2, zg + 0.05, 0.26, -0.45, 0.14, TR)
        bar(mb, P, W / 2, zg + 0.05, W + 0.1, ZP + 0.3, 0.26, -0.45, 0.14, TR)
        for s0, s1 in ((0.0, W / 2 - G['w'] / 2 - 0.4), (W / 2 + G['w'] / 2 + 0.4, W)):
            course(P, s0, s1, F2 - 0.3, F2, 0.12, ends=(True, True))
            course(P, s0, s1, ZC, ZC + 0.4, 0.3, ends=(True, True))
        course(P, W / 2 - G['w'] / 2 - 0.3, W / 2 + G['w'] / 2 + 0.3, G['sill'] - 0.25, G['sill'], 0.15)
        t = Vector(P(0, 0, 1)) - Vector(P(0, 0, 0))
        oface(mb, [P(0, ZE, -PT), P(W, ZE, -PT), P(W, ZP + 0.35, -PT), P(W / 2, zg, -PT), P(0, ZP + 0.35, -PT)], WH, tuple(-t))

    # ----- the back: the two storeys over the ground behind, no dormers; two half-round stairs on the wall, two
    # flat-roofed boxes on the slope
    hr = pl['half_rounds']
    for s0, s1 in ((0.0, L - tb), (L - ta, L)):
        cs = [L - d for d in pl['dormers'] if s0 < L - d < s1]
        wins = [(c_ + o, WN) for c_ in cs for o in (-pl['pair_d'], pl['pair_d'])
                if all(abs((L - (c_ + o)) - h[0]) > 2.6 for h in hr)]
        storeys(Pb, s0, s1, wins, zlow=zback, sg=1, blocks=False)
    zrb = pl['roof_box_z']
    for hu, hv in hr:
        n = 12
        arc = [(hu + 1.9 * math.cos(math.pi * k / n), W + 1.9 * math.sin(math.pi * k / n)) for k in range(n + 1)]
        for k, (p, q) in enumerate(zip(arc, arc[1:])):
            mb.face([(p[0], p[1], zback), (p[0], p[1], zrb), (q[0], q[1], zrb), (q[0], q[1], zback)], WH, smooth='dmhr%d' % round(hu))
            if k in (3, 5, 8):
                Pg, Lg, tg, ng = edge_P(q, p)
                for f in (F2, F3):
                    mb.quad(Pg(0.1, f + 0.6, 0.02), Pg(Lg - 0.1, f + 0.6, 0.02), Pg(Lg - 0.1, f + 2.6, 0.02), Pg(0.1, f + 2.6, 0.02), GL)
        mb.face([(p[0], p[1], zrb) for p in arc], 'roof_flat')
        mb.face([(hu - 1.9, W - 3.2, zrb), (hu + 1.9, W - 3.2, zrb), (hu + 1.9, W, zrb), (hu - 1.9, W, zrb)], 'roof_flat')
        for x, sg in ((hu - 1.9, -1), (hu + 1.9, 1)):
            oface(mb, [(x, W - 3.2, ZE), (x, W, ZE), (x, W, zrb), (x, W - 3.2, zrb)], WH, (sg, 0, 0))
        oface(mb, [(hu - 1.9, W - 3.2, ZE + 1.0), (hu + 1.9, W - 3.2, ZE + 1.0), (hu + 1.9, W - 3.2, zrb), (hu - 1.9, W - 3.2, zrb)], WH, (0, -1, 0))
    for u0, v0, u1, v1 in pl['roof_boxes']:
        u0, u1, v0, v1 = min(u0, u1), max(u0, u1), min(v0, v1), max(v0, v1)
        mb.box(((u0 + u1) / 2, (v0 + v1) / 2, (ZE + zrb) / 2), (u1 - u0, v1 - v0, zrb - ZE), WH, mats=dict(top='roof_flat'), skip=('bottom',))

    # ----- the low roofs between the block and the hall behind, the drum on them
    def prism(poly, z0, z1, wall=WH, top='roof_flat', cope=True):
        if poly_area(poly) < 0:
            poly = poly[::-1]
        for q, r in zip(poly, poly[1:] + poly[:1]):
            Ph, Lh, th, nh = edge_P(q, r)
            flat_wall(mb, Ph, 0.0, Lh, z0, z1, wall)
            if cope:
                course(Ph, 0.0, Lh, z1 - 0.25, z1, 0.06, ends=(False, False))
                oface(mb, [Ph(0, z1 - 0.35, -0.3), Ph(Lh, z1 - 0.35, -0.3), Ph(Lh, z1, -0.3), Ph(0, z1, -0.3)], wall, tuple(-nh))
                hface(Ph, 0.0, Lh, 0.0, -0.3, z1, TR)
        mb.face([(p[0], p[1], z1 - (0.35 if cope else 0.0)) for p in poly], top)
        return poly

    for q in pl['link']:
        prism([tuple(p) for p in q['poly']], zback, q['top'])
    du, dv, dr, dz = pl['drum']
    mb.cylinder((du, dv), dr, min(q['top'] for q in pl['link'][:1]) - 0.5, dz, WH, seg=20, mat_cap='roof_flat')

    # ----- the hall behind: white tile banded with cream, sloped tile bands round a flat roof on three sides
    Hh = pl['hall']
    E, Fl = [tuple(p) for p in Hh['eaves']], [tuple(p) for p in Hh['flat']]
    hg, ze_, zt_ = Hh['ground'], Hh['eave_z'], Hh['top']
    zs_ = [min(hg - 1.5, zback)]                           # (its south-east end stands on the road under the wall)
    nb = 4
    wh = (ze_ - 0.35 - hg - nb * 0.8) / (nb + 1)
    for k in range(nb):
        zs_ += [hg + wh * (k + 1) + 0.8 * k, hg + wh * (k + 1) + 0.8 * (k + 1)]
    zs_.append(ze_ - 0.35)
    for i, (q, r) in enumerate(zip(E, E[1:] + E[:1])):
        Ph, Lh, th, nh = edge_P(q, r)
        wins = [(Lh * f, 0.8, hg + 2.6, hg + 6.2) for f in ((0.42, 0.5, 0.58) if i in (1, 3) else ())]
        for k, (za, zb_) in enumerate(zip(zs_, zs_[1:])):
            holes = [(c_ - w / 2, c_ + w / 2, max(za, z0_), min(zb_, z1_)) for c_, w, z0_, z1_ in wins if z0_ < zb_ and z1_ > za]
            wall_holes(mb, Ph, 0.0, Lh, za, zb_, 'tile_cream' if k % 2 else 'tile_white', holes)
        for c_, w, z0_, z1_ in wins:
            reveal(mb, Ph, c_ - w / 2, c_ + w / 2, z0_, z1_, 0.2, 'tile_white')
            glazing(mb, Ph, c_ - w / 2, c_ + w / 2, z0_, z1_, -0.2, 1, 3, FR, glass=GL)
        course(Ph, -0.2, Lh + 0.2, ze_ - 0.35, ze_, 0.2, ends=(False, False))
        if i == 0:                                         # (no slope to the south-east: a wall up to the flat roof)
            oface(mb, [(*E[0], ze_), (*E[1], ze_), (*Fl[1], zt_), (*Fl[0], zt_)], 'tile_white', tuple(nh))
        else:
            j = (i + 1) % 4
            oface(mb, [(*E[i], ze_), (*E[j], ze_), (*Fl[j], zt_), (*Fl[i], zt_)], RF, (nh.x * 0.7, nh.y * 0.7, 0.7))
    mb.face([(*p, zt_) for p in Fl], 'roof_flat')

    # ----- round the hall (tools/alumni97.py plan_round, grade): the paved podium the block stands on with the flight
    # on the porch's axis and its planted beds, the walls between the levels, the decks over the cells whose nodes
    # went down at the walls.  A vertex farther than the datum's pad from the hall goes down to sea level by the
    # datum at its own place (common.to_sea), the hall by its one value: such a vertex is lifted by the difference
    import datum
    import numpy as np
    R = pl['round']
    fp = np.asarray(b['footprint'], float)

    def lean(u, v):
        w = XF @ Vector((u, v, 0.0))
        return float(DATUM.at(w.x, w.y)) - b.get('tilt', 0.0)

    def G(u, v, z):
        w = XF @ Vector((u, v, 0.0))
        far_ = float(np.ravel(datum.poly_dist(np.array([w.x]), np.array([w.y]), fp))[0]) > datum.PAD
        return (u, v, z + (lean(u, v) if far_ else 0.0))

    def Wk(u, v, z):
        w = XF @ Vector((u, v, z))
        return (w.x, w.y, w.z + lean(u, v))

    PV, KB = 'pavers', 'stone_granite'
    pz = R['pod_z']
    St = R['steps']
    su0, su1, sv0, sn, stp, sft = St['u0'], St['u1'], St['v0'], St['n'], St['tread'], St['foot']
    sv1 = sv0 + sn * stp

    def slab(u0, u1, v0, v1):
        nu, nv = max(1, int(math.ceil((u1 - u0) / 6.0))), max(1, int(math.ceil((v1 - v0) / 6.0)))
        for a in range(nu):
            for c in range(nv):
                ua, ub = u0 + (u1 - u0) * a / nu, u0 + (u1 - u0) * (a + 1) / nu
                va, vb = v0 + (v1 - v0) * c / nv, v0 + (v1 - v0) * (c + 1) / nv
                oface(mb, [(ua, va, pz), (ub, va, pz), (ub, vb, pz), (ua, vb, pz)], PV, (0, 0, 1))
                WALK_FACES.append([Wk(ua, va, pz), Wk(ub, va, pz), Wk(ub, vb, pz), Wk(ua, vb, pz)])

    def kerb(ua, va, ub, vb, nrm):
        n = max(1, int(math.ceil(math.hypot(ub - ua, vb - va) / 4.0)))
        for k in range(n):
            a = (ua + (ub - ua) * k / n, va + (vb - va) * k / n)
            c = (ua + (ub - ua) * (k + 1) / n, va + (vb - va) * (k + 1) / n)
            oface(mb, [(*a, min(gl(*a), pz) - 0.6), (*c, min(gl(*c), pz) - 0.6), (*c, pz), (*a, pz)], KB, nrm)

    for u0, u1, v0, v1 in R['pod']:
        if u0 < su0 < su1 < u1:                             # (the piece before the porch: the flight cut into it)
            slab(u0, su0, v0, v1)
            slab(su1, u1, v0, v1)
            slab(su0, su1, sv1, v1)
            kerb(u0, v0, su0, v0, (0, -1, 0))
            kerb(su1, v0, u1, v0, (0, -1, 0))
        else:
            slab(u0, u1, v0, v1)
            if v1 <= 0.01:
                kerb(u0, v0, u1, v0, (0, -1, 0))
    pe = R['pod']
    kerb(pe[0][0], pe[3][3], pe[0][0], pe[0][2], (-1, 0, 0))
    kerb(pe[2][1], pe[2][2], pe[2][1], pe[4][3], (1, 0, 0))
    rise = (pz - sft) / sn
    for k in range(sn):
        va, vb, zt = sv0 + k * stp, sv0 + (k + 1) * stp, sft + (k + 1) * rise
        oface(mb, [(su0, va, zt - rise - (0.5 if k == 0 else 0.0)), (su1, va, zt - rise - (0.5 if k == 0 else 0.0)), (su1, va, zt), (su0, va, zt)],
              'stone_step', (0, -1, 0))
        oface(mb, [(su0, va, zt), (su1, va, zt), (su1, vb, zt), (su0, vb, zt)], 'stone_step', (0, 0, 1))
    for s, sg in ((su0, 1), (su1, -1)):                      # (the flight's cheeks: the podium's cut faces)
        oface(mb, [(s, sv0, sft - 0.5), (s, sv1, sft - 0.5), (s, sv1, pz), (s, sv0, pz)], KB, (sg, 0, 0))
    WALK_FACES.append([Wk(su0, sv0 - stp, sft), Wk(su1, sv0 - stp, sft), Wk(su1, sv1 - stp, pz), Wk(su0, sv1 - stp, pz)])
    WALK_FACES.append([Wk(su0, sv1 - stp - 0.05, pz), Wk(su1, sv1 - stp - 0.05, pz), Wk(su1, sv1 + 0.05, pz), Wk(su0, sv1 + 0.05, pz)])
    for u0, u1, v0, v1 in R['beds']:                        # (kerbed beds of clipped shrubs)
        cu, cv = (u0 + u1) / 2, (v0 + v1) / 2
        mb.box((cu, cv, pz + 0.16), (u1 - u0, v1 - v0, 0.32), TR, skip=('bottom',))
        mb.box((cu, cv, pz + 0.36), (u1 - u0 - 0.36, v1 - v0 - 0.36, 0.1), 'dirt', skip=('bottom',))
        mb.box((cu, cv, pz + 0.75), (u1 - u0 - 0.7, v1 - v0 - 0.7, 0.7), 'hedge_boxwood', skip=('bottom',))
    # the walls: concrete under a coping, the top following the level over it
    for wl in R['walls']:
        ps, tops, feet = wl['pts'], wl['top'], wl['foot']
        for i in range(len(ps) - 1):
            (ua, va), (ub, vb) = ps[i], ps[i + 1]
            t = Vector((ub - ua, vb - va, 0.0)).normalized()
            n = Vector((-t.y, t.x, 0.0))
            ea = 0.2 if i == 0 or (Vector((ua - ps[i - 1][0], va - ps[i - 1][1], 0.0)).normalized() - t).length > 0.1 else 0.0
            eb = 0.2 if i == len(ps) - 2 or (Vector((ps[i + 2][0] - ub, ps[i + 2][1] - vb, 0.0)).normalized() - t).length > 0.1 else 0.0
            a, c = Vector((ua, va, 0.0)) - t * ea, Vector((ub, vb, 0.0)) + t * eb
            za, zc, fa, fc = tops[i], tops[i + 1], feet[i], feet[i + 1]
            for sg in (-1, 1):
                p, q = a + n * (0.2 * sg), c + n * (0.2 * sg)
                oface(mb, [G(p.x, p.y, fa), G(q.x, q.y, fc), G(q.x, q.y, zc - 0.14), G(p.x, p.y, za - 0.14)], 'concrete', tuple(n * sg))
                p2, q2 = a + n * (0.27 * sg), c + n * (0.27 * sg)
                oface(mb, [G(p2.x, p2.y, za - 0.14), G(q2.x, q2.y, zc - 0.14), G(q2.x, q2.y, zc), G(p2.x, p2.y, za)], TR, tuple(n * sg))
            pl_, ql_, pr_, qr_ = a - n * 0.27, c - n * 0.27, a + n * 0.27, c + n * 0.27
            oface(mb, [G(pl_.x, pl_.y, za), G(ql_.x, ql_.y, zc), G(qr_.x, qr_.y, zc), G(pr_.x, pr_.y, za)], TR, (0, 0, 1))
            oface(mb, [G(pl_.x, pl_.y, za - 0.14), G(ql_.x, ql_.y, zc - 0.14), G(qr_.x, qr_.y, zc - 0.14), G(pr_.x, pr_.y, za - 0.14)], TR, (0, 0, -1))
            for e, z, f, sg in ((a, za, fa, -1), (c, zc, fc, 1)):
                oface(mb, [G(*(e - n * 0.27)[:2], f), G(*(e + n * 0.27)[:2], f), G(*(e + n * 0.27)[:2], z), G(*(e - n * 0.27)[:2], z)],
                      'concrete', tuple(t * sg))
    out_ = [mb]
    XFi = XF.inverted()

    def seg_dist(p, a_, c_):
        dx, dy = c_[0] - a_[0], c_[1] - a_[1]
        t_ = max(0.0, min(1.0, ((p[0] - a_[0]) * dx + (p[1] - a_[1]) * dy) / ((dx * dx + dy * dy) or 1.0)))
        return math.hypot(p[0] - a_[0] - dx * t_, p[1] - a_[1] - dy * t_)

    # the decks (campus.json alumni97): the ground's own look, walked on; their rims closed down to the ground
    for key, kd in CAMPUS.get('alumni97', {}).items():
        dk = MeshBuilder('lm_alumni_' + key)
        for f in kd['f']:
            q = [tuple(kd['v'][i]) for i in f]
            dk.face(q, 'terrain_drape')
            WALK_FACES.append(q)
        tris = [[kd['v'][i][:2] for i in f] for f in kd['f']]

        def inside(x, y):
            for (ax, ay), (bx, by), (cx, cy) in tris:
                d1 = (x - bx) * (ay - by) - (ax - bx) * (y - by)
                d2 = (x - cx) * (by - cy) - (bx - cx) * (y - cy)
                d3 = (x - ax) * (cy - ay) - (cx - ax) * (y - ay)
                if not ((d1 < 0 or d2 < 0 or d3 < 0) and (d1 > 0 or d2 > 0 or d3 > 0)):
                    return True
            return False

        def foot(p, nx, ny):
            """where a bank of 1 in 1.5 from the rim's point p meets the ground"""
            h = 0.5
            for _ in range(6):
                h = max(0.3, p[2] - ground_top(p[0] + nx * 1.5 * h, p[1] + ny * 1.5 * h) + 0.25)
            return (p[0] + nx * 1.5 * h, p[1] + ny * 1.5 * h, p[2] - h)

        for r in kd.get('rim', []):
            last = None
            for p, q in zip(r, r[1:]):
                if abs(p[2] - ground_top(p[0], p[1])) < 0.08 and abs(q[2] - ground_top(q[0], q[1])) < 0.08:
                    last = None
                    continue
                w = XFi @ Vector(((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0.0))
                if key != 'bank' or any(seg_dist((w.x, w.y), a_, c_) < 0.3 for wl in R['walls'] for a_, c_ in zip(wl['pts'], wl['pts'][1:])):
                    # (along a wall, or under the hall: closed straight down)
                    dk.face([(p[0], p[1], p[2] - 6.0), (q[0], q[1], q[2] - 6.0), (q[0], q[1], q[2]), (p[0], p[1], p[2])], 'concrete')
                    dk.face([(q[0], q[1], q[2] - 6.0), (p[0], p[1], p[2] - 6.0), (p[0], p[1], p[2]), (q[0], q[1], q[2])], 'concrete')
                    last = None
                    continue
                # (the high ground's open sides: a planted bank down to the ground, the ground's own look)
                L_ = math.hypot(q[0] - p[0], q[1] - p[1]) or 1.0
                nx, ny = (q[1] - p[1]) / L_, -(q[0] - p[0]) / L_
                if inside((p[0] + q[0]) / 2 + nx * 0.2, (p[1] + q[1]) / 2 + ny * 0.2):
                    nx, ny = -nx, -ny
                pa, qa = foot(p, nx, ny), foot(q, nx, ny)
                quad = [tuple(p), pa, qa, tuple(q)]
                if (qa[0] - pa[0]) * (p[1] - pa[1]) - (qa[1] - pa[1]) * (p[0] - pa[0]) < 0:
                    quad = quad[::-1]
                dk.face(quad, 'terrain_drape')
                WALK_FACES.append(quad)
                if last is not None and math.dist(last[0], pa) > 0.05:      # (round a corner)
                    tri = [tuple(p), last[0], pa]
                    if (tri[1][0] - tri[0][0]) * (tri[2][1] - tri[0][1]) - (tri[1][1] - tri[0][1]) * (tri[2][0] - tri[0][0]) < 0:
                        tri = tri[::-1]
                    dk.face(tri, 'terrain_drape')
                    WALK_FACES.append(tri)
                last = (qa,)
        out_.append(dk)
    return out_
