"""The middle of the campus: 중앙도서관, 학생회관 and its annex, 활천대, 광복관, 연세한글탑."""
import math, random
from mathutils import Vector, Matrix
from common import MeshBuilder, ground, ground_top, local_frame, offset_poly, CAMPUS, DATUM
from .kit import (bld, frame_for, arch_fill, edge_P, rect, flat_wall, glass_run, window_grid, rod, WALK_FACES,
                  local_ground, lift_base, stair_flight, bar, vestibule, shopfront, oface, hip_roof)


# ============================================================================= 중앙도서관
def library():
    """중앙도서관 (1979) as in reference/1997_중앙도서관.jpg and 1995_백양로와_중앙도서관.jpg: tall slender piers of pale
    stone panels from the plinth to a deep attic band, each bay closed at the top by a shallow segmental arch;
    deep in the bays, rows of windows between bronze-tan spandrel panels; panel joints over piers and attic."""
    b = bld(163525865)
    cx, cy, L, W, ang, z0 = frame_for(b, (1.0, -0.25))
    # the hall stands on a terrace 9.8 m deep along the 백양로 front and round both ends, its floor level with the
    # arcade's (tools/build_campus.py LIB97, campus.json library_terrace: the vertical aerial photos of July 1997 and
    # the 2008 - 2010 roadview): a rough granite retaining wall under a smooth coping, no parapet, and one broad flight
    # before the three middle bays down to the plaza.  The 1997 photo (from the north-east, over the beds) has the
    # piers' feet a metre over the walk.  g0 (the terrace, the arcade's floor) over z0 as before, so the hall keeps
    # its height over its floor
    TR = CAMPUS.get('library_terrace')
    g0 = 0.3
    z0 = TR['floor'] - g0 if TR else lift_base(z0, cx, cy, ang, W / 2 + 2.5, g0, 0.3)
    mb = MeshBuilder('lm_library')
    mb.xf = local_frame(cx, cy, ang, z0)
    H = 23.0                     # top of attic
    # the arches spring about 5 m under the roof and their crowns come within 4 m of it, the top floor's glazing
    # filling them (the 1997 photo: the arch crown 0.15 - 0.18 of the hall's height under the roofline)
    spring, attic0 = 17.9, 19.3
    inset = 2.4
    fh, nf = 3.75, 5
    # bays about 7 m on centre: eleven along the long fronts and six across the ends (the 1997 photo counts eleven
    # arches along the 백양로 front; the 1997 aerial photo and the 1990 campus map six on the south end), the piers
    # some 1.7 m wide and the corner piers wider, a little under a third of the bay (the 1995 photo, end on)
    BAY, PIER = 7.0, 1.7
    # plinth
    mb.prism(offset_poly(rect(L, W), 0.6), -4, g0, 'stone_granite', 'stone_granite')
    # its top is the floor of the deep arcade between the piers, walked on all round to the glass
    W_ = lambda lx, ly, lz: tuple(mb.xf @ Vector((lx, ly, lz)))
    ring_o, ring_i = offset_poly(rect(L, W), 0.6), rect(L - 2 * (inset + 0.25), W - 2 * (inset + 0.25))
    for i in range(4):
        j = (i + 1) % 4
        WALK_FACES.append([W_(*ring_o[i], g0), W_(*ring_o[j], g0), W_(*ring_i[j], g0), W_(*ring_i[i], g0)])
    # the main door: the middle bay of the 백양로 front (or the two either side of its middle pier), glass doors in
    # bright frames with the lit entrance hall behind (instead of the dark glazing of the other bays)
    nb_f = max(1, int(round(L / BAY)))
    bw_f = (L - PIER) / nb_f
    mid_k = nb_f // 2
    door_bays = [(-L / 2 + k * bw_f + PIER, -L / 2 + (k + 1) * bw_f) for k in ((mid_k,) if nb_f % 2 else (mid_k - 1, mid_k))]
    # recessed wall in the bays: per floor a bronze spandrel band, then glazing split by slim mullions
    core = rect(L - 2 * inset, W - 2 * inset)
    for i in range(4):
        a, bb = core[i], core[(i + 1) % 4]
        P, Le, t, n = edge_P(a, bb)
        gaps = [(x0 - a[0] + 0.15, x1 - a[0] - 0.15) for x0, x1 in door_bays] if i == 0 else []
        cuts = [0.0] + [v for g in gaps for v in g] + [Le]
        mull = [(k + 0.5) * Le / int(Le / 2.0) for k in range(int(Le / 2.0))]
        if i == 0:
            # the 백양로 front's other bays (reference/동문_이중윤/2004-10_어느_건물_출입구.jpg, a bay of the north half seen
            # from the terrace's edge -- its glass mirrors 학생회관's screen in the evening sun; reference/고증/3.2-3.3
            # 「1층 칸」): the back wall of dark green stone, and in the bay's middle a bronze-framed front 4 m wide --
            # four leaves of glass on a low sill (the outer two with a rail half-way up), a bronze band over them and
            # two lights above, under a bronze soffit.  The 1997 photo has the same narrow dark openings in the south
            # half's bays.  At the glazing's old depth, so the arcade is walked as before
            FW, zt = 3.96, g0 + 3.4
            fronts = []
            for k in range(nb_f):
                o0 = (k * bw_f + PIER if k else PIER * 1.4) - inset
                o1 = ((k + 1) * bw_f if k + 1 < nb_f else L - PIER * 1.4) - inset
                c = (o0 + o1) / 2
                if not any(g[0] - 0.5 < c < g[1] + 0.5 for g in gaps):
                    fronts.append((c - FW / 2, c + FW / 2, o0, o1))
            holes = sorted([(f0, f1) for f0, f1, _, _ in fronts] + gaps)
            edges = [0.0] + [v for h in holes for v in h] + [Le]
            for s0_, s1_ in zip(edges[0::2], edges[1::2]):
                flat_wall(mb, P, s0_, s1_, g0, zt, 'stone_verde', d=-0.3)
            for f0, f1, o0, o1 in fronts:
                Q = lambda s, z, d=0.0: P(s, z, -0.3 + d)
                lw = FW / 4
                z1, z2, z3, z4 = g0 + 0.18, g0 + 2.35, g0 + 2.68, g0 + 3.28
                flat_wall(mb, P, f0, f1, g0, z1, 'panel_bronze', d=-0.3)                     # sill
                glass_run(mb, P, f0, f1, z1, z2, -0.3, [f0 + lw * q for q in (1, 2, 3)])    # four leaves
                flat_wall(mb, P, f0, f1, z2, z3, 'panel_bronze', d=-0.3)                     # the band over them
                glass_run(mb, P, f0, f1, z3, z4, -0.3, [(f0 + f1) / 2])                      # two lights above
                flat_wall(mb, P, f0, f1, z4, zt, 'panel_bronze', d=-0.3)
                for q in range(5):                                                           # stiles
                    sq = min(max(f0 + lw * q, f0 + 0.04), f1 - 0.04)
                    mb.quad(Q(sq - 0.04, z1, 0.03), Q(sq + 0.04, z1, 0.03), Q(sq + 0.04, z2, 0.03), Q(sq - 0.04, z2, 0.03), 'panel_bronze')
                for sq in (f0 + 0.04, (f0 + f1) / 2, f1 - 0.04):                             # the lights' frame
                    mb.quad(Q(sq - 0.04, z3, 0.03), Q(sq + 0.04, z3, 0.03), Q(sq + 0.04, z4, 0.03), Q(sq - 0.04, z4, 0.03), 'panel_bronze')
                for r0, r1 in ((f0, f0 + lw), (f1 - lw, f1)):                                # the outer leaves' rail
                    zr = (z1 + z2) / 2
                    mb.quad(Q(r0, zr - 0.03, 0.03), Q(r1, zr - 0.03, 0.03), Q(r1, zr + 0.03, 0.03), Q(r0, zr + 0.03, 0.03), 'panel_bronze')
                mb.quad(P(o0, zt, 0), P(o0, zt, -0.3), P(o1, zt, -0.3), P(o1, zt, 0), 'panel_bronze')   # soffit
        else:
            for s0_, s1_ in zip(cuts[0::2], cuts[1::2]):                      # ground floor: dark glazing, set back
                glass_run(mb, P, s0_, s1_, g0, g0 + 3.4, -0.3, mull[1::2])    # a hall behind every two lights
            for k in range(int(Le / 2.0)):
                s = (k + 0.5) * Le / int(Le / 2.0)
                mb.quad(P(s - 0.06, g0, -0.25), P(s + 0.06, g0, -0.25), P(s + 0.06, g0 + 3.4, -0.25), P(s - 0.06, g0 + 3.4, -0.25), 'frame_dark')
        for s0_, s1_ in gaps:
            shopfront(mb, P, s0_, s1_, g0, g0 + 3.3, -0.3, bays=4, door_h=2.4)
            vestibule(mb, P, s0_ - 0.1, s1_ + 0.1, g0 + 0.002, g0 + 3.25, -0.32, 6.0, lights=3)
            mb.quad(P(s0_ - 0.15, g0 + 3.3, -0.3), P(s1_ + 0.15, g0 + 3.3, -0.3), P(s1_ + 0.15, g0 + 3.4, -0.3),
                    P(s0_ - 0.15, g0 + 3.4, -0.3), 'frame_silver')
        for f in range(1, nf):
            zf = g0 + 3.4 + (f - 1) * fh
            flat_wall(mb, P, 0, Le, zf, zf + 1.35, 'panel_bronze')
            glass_run(mb, P, 0, Le, zf + 1.35, zf + fh, -0.12, [(k + 0.5) * Le / int(Le / 1.4) for k in range(1, int(Le / 1.4), 2)])
            mb.quad(P(0, zf + 1.35, 0), P(Le, zf + 1.35, 0), P(Le, zf + 1.35, -0.12), P(0, zf + 1.35, -0.12), 'panel_bronze')
            for k in range(int(Le / 1.4)):
                s = (k + 0.5) * Le / int(Le / 1.4)
                mb.quad(P(s - 0.05, zf + 1.35, -0.08), P(s + 0.05, zf + 1.35, -0.08), P(s + 0.05, zf + fh, -0.08), P(s - 0.05, zf + fh, -0.08), 'frame_dark')
        flat_wall(mb, P, 0, Le, g0 + 3.4 + (nf - 1) * fh, attic0 + 0.4, 'panel_bronze')
    # pier screen
    pier = PIER
    depth = 2.0
    outer = rect(L, W)

    def joint(P, s0, s1, z):          # a recessed horizontal panel joint
        mb.quad(P(s0, z, 0.015), P(s1, z, 0.015), P(s1, z + 0.05, 0.015), P(s0, z + 0.05, 0.015), 'concrete_dark')

    # every pier reads as two: a dark slot down the middle of its face, on up through the attic band to the roofline
    # (the 1997 photo and reference/2024_겨울_독수리상과_중앙도서관.jpg: one dark line per pier from the roof to the base,
    # darker than the panel joints)
    SLOT_W, SLOT_D = 0.12, 0.3

    def slot(P, sm, z0, z1):          # its two cheeks and its back
        w = SLOT_W / 2
        mb.quad(P(sm - w, z0, 0), P(sm - w, z0, -SLOT_D), P(sm - w, z1, -SLOT_D), P(sm - w, z1, 0), 'concrete_dark')
        mb.quad(P(sm + w, z0, -SLOT_D), P(sm + w, z0, 0), P(sm + w, z1, 0), P(sm + w, z1, -SLOT_D), 'concrete_dark')
        mb.quad(P(sm - w, z0, -SLOT_D), P(sm + w, z0, -SLOT_D), P(sm + w, z1, -SLOT_D), P(sm - w, z1, -SLOT_D), 'trim_black')

    def beside(s0, s1, slots):        # [s0, s1] less the slots
        cuts = [s0] + [v for sm in slots for v in (sm - SLOT_W / 2, sm + SLOT_W / 2)] + [s1]
        return list(zip(cuts[0::2], cuts[1::2]))

    for i in range(4):
        a, bb = outer[i], outer[(i + 1) % 4]
        P, Le, t, n = edge_P(a, bb)
        nb = max(1, int(round(Le / BAY)))
        bw = (Le - pier) / nb
        slots = []
        for k in range(nb + 1):
            s = k * bw
            pw = pier * (1.4 if k in (0, nb) else 1.0)
            s0, s1 = (s, s + pw) if k < nb else (Le - pw, Le)
            if k == 0:
                s1 = pw
            sm = (s0 + s1) / 2
            slots.append(sm)
            for p0, p1 in beside(s0, s1, [sm]):
                mb.quad(P(p0, g0, 0), P(p1, g0, 0), P(p1, attic0, 0), P(p0, attic0, 0), 'stone_panel')
                for zz in [g0 + 1.8 * q for q in range(1, int((attic0 - g0) / 1.8))]:
                    joint(P, p0, p1, zz)
            mb.quad(P(s1, g0, 0), P(s1, g0, -depth), P(s1, attic0, -depth), P(s1, attic0, 0), 'stone_panel')
            mb.quad(P(s0, g0, -depth), P(s0, g0, 0), P(s0, attic0, 0), P(s0, attic0, -depth), 'stone_panel')
            slot(P, sm, g0, H)
            if k < nb:
                a0 = s1
                a1 = (k + 1) * bw if k + 1 < nb else Le - pier * 1.4
                arch_fill(mb, P, a0, a1, spring, attic0, depth, 'stone_panel', 'segment', 10)
        # deep attic band of square panels, cut by the piers' slots
        for p0, p1 in beside(0, Le, slots):
            flat_wall(mb, P, p0, p1, attic0, H, 'stone_panel')
            for zz in (attic0 + (H - attic0) / 3, attic0 + (H - attic0) * 2 / 3):
                joint(P, p0, p1, zz)
        mb.quad(P(0, H, 0), P(Le, H, 0), P(Le, H, -depth), P(0, H, -depth), 'stone_panel')
        mb.quad(P(0, attic0, 0), P(0, attic0, -depth), P(Le, attic0, -depth), P(Le, attic0, 0), 'stone_panel')
        for sa, sb in zip(slots, slots[1:]):        # the panels' vertical joints evenly between two slots
            npn = max(1, int(round((sb - sa) / 2.1)))
            for q in range(1, npn):
                sq = sa + q * (sb - sa) / npn
                mb.quad(P(sq - 0.025, attic0, 0.015), P(sq + 0.025, attic0, 0.015), P(sq + 0.025, H, 0.015),
                        P(sq - 0.025, H, 0.015), 'concrete_dark')
        flat_wall(mb, P, 0, Le, H - 1.2, H, 'concrete', d=-depth)
    mb.face([(p[0], p[1], H - 1.2) for p in offset_poly(rect(L, W), -depth)], 'roof_flat')
    # the storey on the roof (the 1992 extension to six storeys stands behind the attic band; this block is what shows
    # over it): one white storey with a few small lights, its top 2.3 m over the attic, 15.5 m across, a little east of
    # the axis and 6.5 m in from the south end (the 1995 photo, end on: 14.2 m wide, its centre 2.8 m east of the
    # axis, 2.2 m over the attic; the 1994 aerial photo: 13.6 - 17.1 m, 1.6 - 2.0 m east; their two views put its
    # front 5 - 8 m in).  How far back it runs is not seen (reference/고증.md 3.2)
    xf_, dep_, yc_, wd_, top_ = -L / 2 + 6.5, 22.0, -2.2, 15.5, H + 2.3
    mb.box((xf_ + dep_ / 2, yc_, (H - 1.2 + top_) / 2), (dep_, wd_, top_ - H + 1.2), 'plaster_white',
           mats={'top': 'roof_flat'})
    Pr, Lr, _, _ = edge_P((xf_, yc_ + wd_ / 2), (xf_, yc_ - wd_ / 2))        # its south face, from the west corner
    for fr, ww in ((0.18, 1.5), (0.34, 0.8), (0.55, 1.5), (0.75, 1.5)):    # four lights, as in the 1995 photo
        s = fr * Lr
        mb.quad(Pr(s - ww / 2, H + 0.6, 0.02), Pr(s + ww / 2, H + 0.6, 0.02), Pr(s + ww / 2, H + 1.75, 0.02),
                Pr(s - ww / 2, H + 1.75, 0.02), 'glass')
    Pe, Le_, _, _ = edge_P((xf_, yc_ - wd_ / 2), (xf_ + dep_, yc_ - wd_ / 2))  # its east face (lights assumed)
    for k in range(5):
        s = (k + 0.5) * Le_ / 5
        mb.quad(Pe(s - 0.75, H + 0.6, 0.02), Pe(s + 0.75, H + 0.6, 0.02), Pe(s + 0.75, H + 1.75, 0.02),
                Pe(s - 0.75, H + 1.75, 0.02), 'glass')
    if not TR:
        # two broad granite steps along the whole 백양로 front, from the forecourt up onto the base
        stair_flight(mb, 0, -W / 2 - 0.6, L + 1.2, g0, n=2, landing=0.0, tread=0.42, flare=0.0, cheek=0.0, rail=False,
                     gfn=local_ground(mb))
        return [mb]
    # the terrace, in the front's own frame (s along the front from its south-east corner, o out of it)
    inv = mb.xf.inverted()
    o_, t_, n_ = Vector((*TR['o'], z0)), Vector((*TR['t'], 0.0)), Vector((*TR['n'], 0.0))
    Lp = lambda s_, d_: inv @ (o_ + t_ * s_ + n_ * d_)
    gfn = local_ground(mb)
    mid, sw, dep = TR['len'] / 2, TR['stair_w'], TR['depth']
    COPE = 0.16

    def slab(s0, s1, d0, d1):
        """a piece of the terrace: its floor at g0, walked on; rough granite sides under a smooth coping, down past
        the lowest ground along them"""
        c = [Lp(s0, d0), Lp(s1, d0), Lp(s1, d1), Lp(s0, d1)]
        x0, x1 = min(v.x for v in c), max(v.x for v in c)
        y0, y1 = min(v.y for v in c), max(v.y for v in c)
        q = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
        zb = min(gfn(x, y) for x, y in q + [((x0 + x1) / 2, y0), ((x0 + x1) / 2, y1)]) - 0.6
        mb.face([(x, y, g0) for x, y in q], 'stone_granite')
        for (ax, ay), (bx, by) in zip(q, q[1:] + q[:1]):
            mb.quad((ax, ay, zb), (bx, by, zb), (bx, by, g0 - COPE), (ax, ay, g0 - COPE), 'stone_ashlar')
            mb.quad((ax, ay, g0 - COPE), (bx, by, g0 - COPE), (bx, by, g0), (ax, ay, g0), 'stone_trim')
        WALK_FACES.append([W_(x, y, g0) for x, y in q])

    slab(TR['south'], mid - sw / 2, 0.6, dep)                 # along the front, south and north of the flight
    slab(mid + sw / 2, TR['north'], 0.6, dep)
    slab(mid - sw / 2, mid + sw / 2, 0.6, dep - 2.4)          # behind the flight's head (its own landing block: the rest)
    ss_ = TR.get('sstair')
    if ss_:
        # round the south end, the hall's whole depth, with a flight down south through its edge between two planters
        # (reference/고증/3.2-3.3 「테라스의 남 · 북쪽 끝」: the 1996 - 1999 scans)
        so0, so1, s_hd = ss_['o'][0], ss_['o'][1], ss_['head']
        slab(TR['south'], -0.6, TR['south_w'], so0)
        slab(TR['south'], -0.6, so1, 0.6)
        slab(s_hd, -0.6, so0, so1)
        xf0 = mb.xf
        c = o_ + t_ * s_hd + n_ * (so0 + so1) / 2
        mb.xf = local_frame(c.x, c.y, math.atan2(TR['t'][0], -TR['t'][1]) + math.pi, z0)   # (-y: south along the front)
        stair_flight(mb, 0.0, 0.0, so1 - so0, g0, landing=0.0, tread=ss_['tread'], flare=0.0, cheek=0.0, rail=False,
                     gfn=local_ground(mb), risers=ss_['risers'], mat='stone_step')
        mb.xf = xf0
    else:
        slab(TR['south'], -0.6, TR['south_w'], 0.6)           # round the south end, the hall's whole depth
    # the planters along the south end's edge (the scans' row of shrubs behind the coping, 1.9 m deep): soil a hand
    # under the coping, a low kerb on the terrace's side, walked faces set in from the rims for the shrubs to stand on
    for (pa_, pb_, pd0, pd1) in TR.get('planters', ()):
        c = [Lp(pa_, pd0), Lp(pb_, pd0), Lp(pb_, pd1), Lp(pa_, pd1)]
        x0, x1 = min(v.x for v in c), max(v.x for v in c)
        y0, y1 = min(v.y for v in c), max(v.y for v in c)
        mb.face([(x0, y0, g0 + 0.3), (x1, y0, g0 + 0.3), (x1, y1, g0 + 0.3), (x0, y1, g0 + 0.3)], 'soil')
        WALK_FACES.append([W_(x0 + 0.15, y0 + 0.15, g0 + 0.3), W_(x1 - 0.15, y0 + 0.15, g0 + 0.3),
                           W_(x1 - 0.15, y1 - 0.15, g0 + 0.3), W_(x0 + 0.15, y1 - 0.15, g0 + 0.3)])
    for (ka_, kb_, kd0, kd1) in TR.get('kerbs', ()):
        c = [Lp(ka_, kd0), Lp(kb_, kd0), Lp(kb_, kd1), Lp(ka_, kd1)]
        x0, x1 = min(v.x for v in c), max(v.x for v in c)
        y0, y1 = min(v.y for v in c), max(v.y for v in c)
        mb.box(((x0 + x1) / 2, (y0 + y1) / 2, g0 + 0.2), (x1 - x0, y1 - y0, 0.4), 'stone_trim', skip=('bottom',))
    # the seat-high parapet along the terrace's edge (campus.json library_terrace seats; reference/동문_이중윤/
    # 2004_중앙도서관_테라스_난간_턱.jpg: two courses of granite, a smooth cap half a metre broad that people sat on)
    SEAT_H = TR.get('seat_h', 0.45)
    for s0, s1, d0, d1 in TR.get('seats', ()):
        c = [Lp(s0, d0), Lp(s1, d0), Lp(s1, d1), Lp(s0, d1)]
        x0, x1 = min(v.x for v in c), max(v.x for v in c)
        y0, y1 = min(v.y for v in c), max(v.y for v in c)
        mb.box(((x0 + x1) / 2, (y0 + y1) / 2, g0 + (SEAT_H - 0.12) / 2), (x1 - x0, y1 - y0, SEAT_H - 0.12), 'stone_granite',
               skip=('bottom', 'top'))
        mb.box(((x0 + x1) / 2, (y0 + y1) / 2, g0 + SEAT_H - 0.06), (x1 - x0 + 0.04, y1 - y0 + 0.04, 0.12), 'stone_trim')
    # round the north end, 21 m back from the corner (the 1997 photos), and at its west end a flight down north to
    # the drive, let into the band's edge with the terrace's wall on its west (the photos; the 2008 - 2010 roadview:
    # five or six granite risers)
    nw, nsw, nwall = TR['north_w'], TR.get('nstair_w', 0.0), TR.get('nstair_wall', 0.0)
    if nsw:
        n_r, n_land = TR['nstair_risers'], 0.6
        s_head = TR['north'] - n_land - n_r * TR['tread']
        slab(TR['len'] + 0.6, s_head, nw, 0.6)
        slab(s_head, TR['north'], nw + nwall + nsw, 0.6)
        slab(s_head, TR['north'], nw, nw + nwall)
        xf0 = mb.xf
        c = o_ + t_ * s_head + n_ * (nw + nwall + nsw / 2)
        mb.xf = local_frame(c.x, c.y, math.atan2(TR['t'][0], -TR['t'][1]), z0)     # (-y: north along the front)
        stair_flight(mb, 0.0, 0.0, nsw, g0, landing=n_land, tread=TR['tread'], flare=0.0, cheek=0.0, rail=False,
                     gfn=local_ground(mb), risers=n_r, mat='stone_step')
        mb.xf = xf0
    else:
        slab(TR['len'] + 0.6, TR['north'], nw, 0.6)
    # the flight before the three middle bays (the door's and the two beside it): six risers of granite down to the
    # plaza, no cheeks, no rail (the roadview: five or six risers of 0.15 - 0.16 m, 18.8 m across)
    fc = Lp(mid, dep)
    stair_flight(mb, fc.x, fc.y + 1.2, sw, g0, landing=1.2, tread=TR['tread'], flare=0.0, cheek=0.0, rail=False,
                 gfn=gfn, risers=TR['risers'], mat='stone_step')
    return [mb]


# ============================================================================= 학생회관
def union_deck(mb, b, L, W, u97, x_south=None, x_annex=None):
    """학생회관's deck along its west front (tools/union97.py, reference/고증/3.2-3.3 「학생회관 바닥과 서쪽 앞마당」), in the
    hall's frame (local -y out of the west face, z 0 its base, the floor 0.3 over it): the 1997 scans have its parapet
    6.3 m out from the screen's face, 0.7 m over the floor, and the broad flight in its middle down to the yard; the 1997
    photo a white wall under the parapet over a dark band of the storey beneath at the yard's level.  The deck's top and
    the flight are walked (WALK_FACES), the deck's floor running under the arcade to the glazing.
    Its ends (reference/고증/3.3.3 「게임의 문과 부분」): x_south, the south wing's north face: the deck runs on to it (the
    door of 맛나샘 1층 in that face: the photo of the 2020s, the scans' bright bars of the awning there).  x_annex, 학생회관
    별관's south wall: a bridge of the deck's width over the lane between the two to the door of 고를샘 (the annex's upper
    floor at the deck's level; how the two met in 1997 is not known: the scans have a low strip there)"""
    inv = mb.xf.inverted()
    loc = lambda p: inv @ Vector((p[0], p[1], mb.xf.translation.z))
    da, db = loc(u97['deck'][0]), loc(u97['deck'][1])
    yd = (da.y + db.y) / 2                                  # the parapet's outer face
    # (the 1997 deck runs 2.5 m on past the main block's south face before the low link, 1.4 m past its north face)
    xn, xs = max(-L / 2 - 3.0, min(da.x, db.x)), min(L / 2 + 3.0, max(da.x, db.x))
    if x_south is not None:
        xs = x_south
    sa, sb = loc(u97['stair']['a']), loc(u97['stair']['b'])
    xc, sw = (sa.x + sb.x) / 2, abs(sb.x - sa.x)
    zf, ph, t = 0.3, u97['parapet'], 0.25                  # the floor; the parapet's height and thickness
    cheek = 0.35
    gap0, gap1 = xc - sw / 2 - cheek, xc + sw / 2 + cheek   # (the flight's opening in the parapet)
    yb = -W / 2                                              # the screen's face
    gfn = local_ground(mb)
    # the deck: a solid block from under the yard to the floor, its front wall white up to the parapet's top
    mb.prism([(xn, yd), (xs, yd), (xs, yb + 0.3), (xn, yb + 0.3)], -7.0, zf, 'plaster_white', 'pavers')
    P, Le, tt, nn = edge_P((xn, yd), (xs, yd))
    for s0, s1 in ((0.0, gap0 - xn), (gap1 - xn, Le)):
        if s1 - s0 < 0.3:
            continue
        flat_wall(mb, P, s0, s1, zf, zf + ph, 'plaster_white')                       # parapet, outer face
        mb.quad(P(s0, zf + ph, 0), P(s1, zf + ph, 0), P(s1, zf + ph, -t), P(s0, zf + ph, -t), 'plaster_white')   # top
        mb.quad(P(s1, zf, -t), P(s0, zf, -t), P(s0, zf + ph, -t), P(s1, zf + ph, -t), 'plaster_white')   # inner face
        mb.quad(P(s1, zf, 0), P(s1, zf, -t), P(s1, zf + ph, -t), P(s1, zf + ph, 0), 'plaster_white')     # ends
        mb.quad(P(s0, zf, -t), P(s0, zf, 0), P(s0, zf + ph, 0), P(s0, zf + ph, -t), 'plaster_white')
        # the storey under the deck: one dark band of glass between white piers, its head 0.7 m under the floor (the 1997
        # photo with its camera solved: 33.95 - 35.9 m, piers of 0.5 m at u 82.4, 75.5: every 6.85 m from the north end)
        k = s0
        while k < s1 - 0.8:
            j_ = math.floor((k - 1.85) / 6.85 + 1e-6) + 1                  # (the next pier's number, its two sides)
            pa, pb = 1.35 + 6.85 * j_, 1.85 + 6.85 * j_
            k0, k1 = max(k, s0 + (0.35 if s0 > 0.1 else 0.0)), min(pa, s1 - 0.35)
            if k1 - k0 > 0.8:
                gz = max(gfn(*(P(k0 + (k1 - k0) * f_, 0.0)[:2])) for f_ in (0.0, 0.5, 1.0)) + 0.12
                if zf - 0.7 - gz > 0.8:
                    union_band(mb, P, k0, k1, gz, zf - 0.7)
            k = pb
    # south of the deck the same storey looks out of the plinth onto the forecourt (only where the deck stops short of
    # the block's south end: the 1997 deck runs on past it to the low link)
    P2, Le2, _, _ = edge_P((xs, yb - 0.3), (L / 2, yb - 0.3))
    k = 0.8
    while xs < L / 2 - 1.0 and k < Le2 - 0.8:
        k1 = min(k + 2.4, Le2 - 0.6)
        gz = max(gfn(*(P2(k + (k1 - k) * f_, 0.0)[:2])) for f_ in (0.0, 0.5, 1.0)) + 0.4
        if zf - 0.3 - gz > 0.8:
            glass_run(mb, P2, k, k1, gz, zf - 0.3, 0.06, [], hall=False)
            mb.quad(P2(k, gz, 0.06), P2(k1, gz, 0.06), P2(k1, gz, 0.0), P2(k, gz, 0.0), 'stone_granite')
        k = k1 + 0.3
    for x_ in (xn, xs):                                      # parapets across the deck's ends, back to the screen
        sg = 1 if x_ == xn else -1
        if (x_ == xs and x_south is not None) or (x_ == xn and x_annex is not None):
            continue                                         # (the south wing's wall; the bridge to the annex)
        mb.box((x_ + sg * t / 2, (yd + yb) / 2, zf + ph / 2), (t, yb - yd, ph), 'plaster_white')
    if x_annex is not None:
        # the deck goes on at its own level to the annex's wall, its parapet unbroken (the July 1997 scans: 36.4 - 37.1 m
        # as far as the annex), from there east to the wall of the low link (union(): nlink). Whether one could pass
        # under it is not known: closed like the rest of the deck's front
        ye = yb + (u97['nlink']['v0'] if u97.get('nlink') else 0.3)
        Px, Lx, _, _ = edge_P((x_annex, yd), (xn, yd))
        flat_wall(mb, Px, 0, Lx, -7.0, zf, 'plaster_white')
        gz = max(gfn(*(Px(Lx * f_, 0.0)[:2])) for f_ in (0.0, 0.5, 1.0)) + 0.12
        union_band(mb, Px, 0.1, Lx, gz, zf - 0.7)               # (the photo: the same dark band as far as the annex)
        # (the floor in a grid with its joints clear of the walls: the bake reads a quad this small at its corners only)
        gx = [x_annex, x_annex + 0.5] + [x_annex + 0.5 + (xn - x_annex - 0.5) * k_ / 4 for k_ in range(1, 5)]
        gy = (yd + t, yd + t + 0.6, (yd + ye) / 2, ye - 0.6, ye)
        for x0_, x1_ in zip(gx, gx[1:]):
            for y0_, y1_ in zip(gy, gy[1:]):
                mb.quad((x0_, y0_, zf), (x1_, y0_, zf), (x1_, y1_, zf), (x0_, y1_, zf), 'pavers')
        mb.box(((x_annex + xn) / 2, yd + t / 2, zf + ph / 2), (xn - x_annex, t, ph), 'plaster_white')
    # the flight down to the yard (the 2009 photo: seventeen or eighteen low granite risers between white cheeks)
    stair_flight(mb, xc, yd, sw, zf, landing=u97['stair']['landing'], tread=u97['stair']['tread'], flare=0.0, cheek=cheek,
                 cheek_mat='plaster_white', rail=False, gfn=gfn, risers=u97['stair']['risers'], mat='stone_step')
    # the deck's walked floor, from the parapet to the glazing under the arcade (the flight's landing face meets it), in
    # 3 m strips: the walk faces go down to sea level by the datum at their own place (common.to_sea), the hall by its
    # one value, and by 학생회관 별관's north end the two part by up to 0.2 m: each corner is lifted by the difference
    def W_(lx, ly, lz):
        w = mb.xf @ Vector((lx, ly, lz))
        return (w.x, w.y, w.z + float(DATUM.at(w.x, w.y)) - b.get('tilt', 0.0))
    yg = -W / 2 + 2.0 - 0.05
    nseg = max(1, int(math.ceil((xs - xn) / 3.0)))
    for k in range(nseg):
        xa_, xb_ = xn + (xs - xn) * k / nseg, xn + (xs - xn) * (k + 1) / nseg
        WALK_FACES.append([W_(xa_, yd + t, zf), W_(xb_, yd + t, zf), W_(xb_, yg, zf), W_(xa_, yg, zf)])
    WALK_FACES.append([W_(gap0 + cheek, yd - 0.2, zf), W_(gap1 - cheek, yd - 0.2, zf), W_(gap1 - cheek, yd + t + 0.2, zf),
                       W_(gap0 + cheek, yd + t + 0.2, zf)])
    if x_annex is not None:
        WALK_FACES.append([W_(x_annex + 0.02, yd + t, zf), W_(xn + 0.1, yd + t, zf), W_(xn + 0.1, ye, zf),
                           W_(x_annex + 0.02, ye, zf)])


def union_door(mb, P, s0, s1, z0, h, leaves=2, d=0.05, wall=None, canopy=0.0):
    """A glazed door laid on a wall P over [s0, s1] from z0, h high: a panel of the wall's stuff round it (wall: where
    it covers a window band behind), a dark frame, `leaves` glass leaves with a rail at the handles' height, a slab
    of a canopy over it (canopy: how far out)"""
    if wall:
        flat_wall(mb, P, s0 - 0.3, s1 + 0.3, z0, z0 + h + 0.3, wall, d=d)
        mb.quad(P(s0 - 0.3, z0 + h + 0.3, d), P(s1 + 0.3, z0 + h + 0.3, d), P(s1 + 0.3, z0 + h + 0.3, 0.0), P(s0 - 0.3, z0 + h + 0.3, 0.0), wall)
        for s_, sg in ((s0 - 0.3, -1), (s1 + 0.3, 1)):
            q = [P(s_, z0, d), P(s_, z0, 0.0), P(s_, z0 + h + 0.3, 0.0), P(s_, z0 + h + 0.3, d)]
            mb.quad(*(q if sg > 0 else q[::-1]), wall)
    df, dg = d + 0.02, d + 0.012
    flat_wall(mb, P, s0, s1, z0, z0 + h, 'frame_dark', d=dg - 0.004)
    w = (s1 - s0 - 0.12) / leaves
    for k in range(leaves):
        a = s0 + 0.06 + k * w
        glass_run(mb, P, a + 0.05, a + w - 0.05, z0 + 0.12, z0 + h - 0.1, df, [], hall=True)
        flat_wall(mb, P, a + 0.05, a + w - 0.05, z0 + 0.98, z0 + 1.06, 'frame_dark', d=df + 0.004)
    for k in range(1, leaves, 2):                           # (a pull each side of every meeting of two leaves)
        for sg in (-1, 1):
            c = P(s0 + 0.06 + k * w + sg * 0.09, z0 + 1.1, df + 0.04)
            mb.box(c, (0.03, 0.03, 0.4), 'metal')
    if canopy:
        t_ = Vector(P(1.0, 0.0)) - Vector(P(0.0, 0.0))
        mb.box(P((s0 + s1) / 2, z0 + h + 0.42, canopy / 2), (s1 - s0 + 0.8, canopy, 0.12), 'stone_white', rotz=math.atan2(t_.y, t_.x))


def union_band(mb, P, s0, s1, z0, z1, d=0.02, step=1.7):
    """A dark strip of lights laid on a wall: panes of step m behind thin mullions and one rail, a light sill (the storey
    under the deck, the 1997 photo)"""
    n = max(1, int(round((s1 - s0) / step)))
    cuts = [s0 + (s1 - s0) * k / n for k in range(1, n)]
    glass_run(mb, P, s0, s1, z0, z1, d, cuts, glass='glass_dim')
    for c in cuts:
        flat_wall(mb, P, c - 0.03, c + 0.03, z0, z1, 'frame_dark', d=d + 0.015)
    zm = z0 + (z1 - z0) * 0.62
    flat_wall(mb, P, s0, s1, zm - 0.025, zm + 0.025, 'frame_dark', d=d + 0.015)
    mb.quad(P(s0, z0, d + 0.1), P(s1, z0, d + 0.1), P(s1, z0, d), P(s0, z0, d), 'plaster_white')
    flat_wall(mb, P, s0, s1, z0 - 0.1, z0, 'plaster_white', d=d + 0.1)


def union_ground_floor(mb, L, W, sc, g, bay):
    """The glazed storey behind the deck, 2 m in from the screen: a light a bay wide, dark mullions, a transom and a rail;
    a pier of 0.6 m every six bays; white blinds behind most of the lights north of the door (the 1997 photo; the 2025 one
    has the same glazing).  The columns at the four corners stand free under the screen"""
    rnd = random.Random(1997)
    core = rect(L - 4, W - 4)
    for i in range(4):
        P, Le, t, n = edge_P(core[i], core[(i + 1) % 4])
        nb = int(round(Le / bay))
        w = Le / nb
        glass_run(mb, P, 0, Le, 0.3, g, 0.0, [k * w for k in range(1, nb)], hall=False)
        west = n.y < -0.5
        for k in range(nb + 1):
            s = k * w
            flat_wall(mb, P, max(0, s - 0.045), min(Le, s + 0.045), 0.3, g, 'frame_dark', d=0.05)
            # (the piers: the first 5.1 m from the north end, the door's three bays clear of them)
            if k % 6 == 5 and k < nb - 1:
                mb.box((*P(s + w / 2, 0, 0.06)[:2], (g + 0.3) / 2), (0.62, 0.24, g - 0.3), 'plaster_white', rotz=math.atan2(t.y, t.x),
                       skip=('top', 'bottom'))
            elif west and k < nb and s < Le * 0.42 and rnd.random() < 0.8:
                for z0, z1 in ((0.95, 2.02), (2.08, 3.2)):
                    if rnd.random() < 0.9:
                        flat_wall(mb, P, s + 0.045, s + w - 0.045, z0, z1, 'plaster_white', d=0.012)
        for z in (0.9, 2.05, 3.25):
            flat_wall(mb, P, 0, Le, z - 0.035, z + 0.035, 'frame_dark', d=0.045)
    for x in (-L / 2 + 0.75, L / 2 - 0.75):
        for y in (-W / 2 + 0.75, W / 2 - 0.75):
            mb.box((x, y, g / 2 + 0.15), (0.6, 0.6, g - 0.3), 'plaster_white', skip=('top', 'bottom'))
    o = rect(L, W)
    for i in range(4):
        P, Le, t, n = edge_P(o[i], o[(i + 1) % 4])
        mb.quad(P(0.3, g, -0.3), P(2.0, g, -2.0), P(Le - 2.0, g, -2.0), P(Le - 0.3, g, -0.3), 'plaster_white')       # (the soffit)


def union_screen(mb, P, Le, sc, bay, rnd):
    """학생회관's precast screen on one face (the 1997 photo with its camera solved, the 2025 front; reference/고증/3.3
    「외벽 스크린의 짜임」).  Fins run unbroken from the feet of the arches over the ground floor to points standing free over
    the roof's edge; between them, a storey: a thin ledge, a lancet light, two ribs that spring from the fins low down,
    cross over the light's head and meet the next fin high up, and from there a pointed arch up to the next ledge.  The
    lowest course has the arches alone, open below.  There is no parapet: the sky shows between the fins' points"""
    post = 0.3
    n = max(2, int(round((Le - 2 * post) / bay)))
    w = (Le - 2 * post) / n
    DS, DG, DB = -0.24, -0.46, -0.34                 # the panels' face, the glass, the back of the top and the lowest course
    fh = 0.07                                         # half a fin
    l1, l2, l3 = sc['ledges']
    st = l2 - l1
    tip, foot, top = sc['h_tip'], sc['h_foot'], sc['h_top']
    white, panel = 'plaster_white', 'stone_panel'
    el = lambda x: math.sqrt(max(0.0, 1.0 - (1.0 - x) ** 2))
    cross = lambda x, lo: lo + (2.85 - lo) * el(x)                              # a rib from a fin's foot over the light to the next fin
    lanc = lambda x, hi: 2.85 + (hi - 2.85) * el(0.62 * 2 * min(x, 1 - x)) / el(0.62)     # the pointed arch over it
    XC, XL = (0.0, 0.1, 0.28, 0.5, 0.74, 1.0), (0.0, 0.14, 0.5, 0.86, 1.0)

    def rib(s0, pts, r=0.035):
        """a rib along pts (x in bays, z): its face, standing out more towards the fins, and its underside"""
        q = []
        for i, (x, z) in enumerate(pts):
            a, b = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]
            dx, dz = (b[0] - a[0]) * w, b[1] - a[1]
            ln = math.hypot(dx, dz)
            q.append((s0 + x * w, z, -dz / ln * r, dx / ln * r, -0.05 - 0.09 * math.sin(math.pi * x)))
        for (s, z, ns, nz, d), (s2, z2, ns2, nz2, d2) in zip(q, q[1:]):
            mb.quad(P(s - ns, z - nz, d), P(s2 - ns2, z2 - nz2, d2), P(s2 + ns2, z2 + nz2, d2), P(s + ns, z + nz, d), white)
            mb.quad(P(s2 - ns2, z2 - nz2, d2), P(s - ns, z - nz, d), P(s - ns, z - nz, DS), P(s2 - ns2, z2 - nz2, DS), panel)

    # the posts at the corners, and the fins
    for s0, s1 in ((0.0, post - fh), (Le - post + fh, Le)):
        flat_wall(mb, P, s0, s1, foot, tip, white)
        mb.quad(P(s0, tip, 0), P(s1, tip, 0), P(s1, tip, DB), P(s0, tip, DB), white)
        mb.quad(P(s1, foot, 0), P(s0, foot, 0), P(s0, foot, DB), P(s1, foot, DB), panel)
    for k in range(n + 1):
        s = post + k * w
        a, b = s - fh, s + fh
        flat_wall(mb, P, a, b, foot, tip, white)
        mb.quad(P(b, foot, 0), P(b, foot, DB), P(b, tip, DB), P(b, tip, 0), white)
        mb.quad(P(a, foot, DB), P(a, foot, 0), P(a, tip, 0), P(a, tip, DB), white)
        mb.quad(P(a, tip, 0), P(b, tip, 0), P(b, tip, DB), P(a, tip, DB), white)
        mb.quad(P(b, foot, 0), P(a, foot, 0), P(a, foot, DB), P(b, foot, DB), panel)
        mb.quad(P(b, top - 1.0, DB), P(a, top - 1.0, DB), P(a, tip, DB), P(b, tip, DB), white)
    # the ledges
    for z in (l1, l2, l3):
        flat_wall(mb, P, post, Le - post, z - 0.05, z + 0.04, white, d=-0.03)
        mb.quad(P(post, z + 0.04, -0.03), P(Le - post, z + 0.04, -0.03), P(Le - post, z + 0.04, DG), P(post, z + 0.04, DG), white)
        mb.quad(P(Le - post, z - 0.05, -0.03), P(post, z - 0.05, -0.03), P(post, z - 0.05, DS), P(Le - post, z - 0.05, DS), panel)
    for k in range(n):
        s0 = post + k * w
        a0, a1 = s0 + fh, s0 + w - fh
        sm, hw = s0 + w / 2, 0.345 * w
        for f, zl in enumerate((l1, l2, l3)):
            zt = zl + st if f < 2 else top
            za = zl + 0.04
            zs = zl + 1.3                                                       # the light: upright to here, its head a lancet
            head = [(sm - hw + 2 * hw * x, zs + (1.2 / el(0.5)) * el(x)) for x in (0.0, 0.07, 0.24, 0.5)]
            arc = head + [(2 * sm - s, z) for s, z in head[-2::-1]]
            o0, o1 = sm - hw, sm + hw
            up = (lambda s: zt - 0.05) if f < 2 else (lambda s: zl + lanc((s - s0) / w, top - zl) + 0.05)
            # the panel round it
            edge = [(a0, za)] + [(o0, za)] + arc + [(o1, za)] + [(a1, za)]
            for (s, z), (s2, z2) in zip(edge, edge[1:]):
                if s2 - s > 1e-6:
                    mb.quad(P(s, z, DS), P(s2, z2, DS), P(s2, up(s2), DS), P(s, up(s), DS), panel)
                    if f == 2:                                                  # (the top course's edge and back)
                        mb.quad(P(s, up(s), DS), P(s2, up(s2), DS), P(s2, up(s2), DB), P(s, up(s), DB), panel)
                        mb.quad(P(s2, sc['h_roof'], DB), P(s, sc['h_roof'], DB), P(s, up(s), DB), P(s2, up(s2), DB), panel)
            rim = [(o0, za)] + arc + [(o1, za)]
            for p, q in zip(rim, rim[1:]):
                mb.quad(P(*q, DS), P(*p, DS), P(*p, DG), P(*q, DG), panel)
            mb.face([P(o0, za, DG), P(o1, za, DG)] + [P(s, z, DG) for s, z in arc[::-1]], 'glass_green')
            dF = DG + 0.025
            for z, h in ((za + 0.05, 0.05), (za + 0.58, 0.05), (za + 1.1, 0.045), (za + 1.66, 0.03)):       # two vents, two lights
                flat_wall(mb, P, o0, o1, z - h, z + h, 'frame_dark', d=dF)
            for s in (o0 + 0.03, o1 - 0.03):
                flat_wall(mb, P, s - 0.03, s + 0.03, za, za + 1.1, 'frame_dark', d=dF)
            if rnd.random() < 0.035:                                            # a vent pushed open at its foot
                z0, z1 = za + 0.1, za + 0.53
                q = [P(o0 + 0.05, z0, DG + 0.34), P(o1 - 0.05, z0, DG + 0.34), P(o1 - 0.05, z1, DG + 0.03), P(o0 + 0.05, z1, DG + 0.03)]
                mb.quad(*q, 'frame_silver')
                mb.quad(*q[::-1], 'frame_silver')
            rib(s0, [(x, zl + cross(x, 1.2)) for x in XC])
            rib(s0, [(1 - x, zl + cross(x, 1.2)) for x in XC[::-1]])
            rib(s0, [(x, zl + lanc(x, zt - zl - 0.06)) for x in XL])
        # the lowest course: the arches hanging over the ground floor
        zl, lo = l1 - st, foot + 0.2 - (l1 - st)
        low = [(s0 + x * w, zl + cross(min(x, 1 - x), lo)) for x in (fh / w, 0.14, 0.28, 0.5, 0.72, 0.86, 1 - fh / w)]
        for (s, z), (s2, z2) in zip(low, low[1:]):
            mb.quad(P(s, z, DS), P(s2, z2, DS), P(s2, l1 - 0.05, DS), P(s, l1 - 0.05, DS), panel)
            mb.quad(P(s2, z2, DS), P(s, z, DS), P(s, z, DB), P(s2, z2, DB), panel)
            mb.quad(P(s2, z2, DB), P(s, z, DB), P(s, l1 - 0.05, DB), P(s2, l1 - 0.05, DB), panel)
        rib(s0, [(x, zl + cross(x, lo)) for x in XC])
        rib(s0, [(1 - x, zl + cross(x, lo)) for x in XC[::-1]])
        rib(s0, [(x, zl + lanc(x, st - 0.06)) for x in XL])


def union_antenna(mb, A, z0):
    """The short-wave beam on the roof (the 1997 photo): a mast, a boom running away from the camera, the long elements
    across it, a short clamp at each"""
    inv = mb.xf.inverted()
    p = inv @ Vector((*A['at'], mb.xf.translation.z))
    q = inv @ Vector((A['at'][0] + 0.56, A['at'][1] - 0.83, mb.xf.translation.z))       # (the camera's line of sight)
    t = Vector((q.x - p.x, q.y - p.y, 0)).normalized()
    n = Vector((-t.y, t.x, 0))
    z = A['h']
    r = math.atan2(t.y, t.x)
    mid = p + t * (A['boom'] / 2)
    mb.box((mid.x, mid.y, (z0 + z) / 2), (0.09, 0.09, z - z0), 'metal_dark')
    mb.box((mid.x, mid.y, z), (A['boom'], 0.06, 0.06), 'metal_dark', rotz=r)
    for k in range(A['n']):
        c = p + t * (A['boom'] * k / (A['n'] - 1))
        h = A['half'] * (1.0 - 0.035 * k)
        mb.box((c.x, c.y, z + 0.05), (0.025, 2 * h, 0.025), 'metal_dark', rotz=r)
        mb.box((c.x, c.y, z + 0.05), (0.07, 1.1, 0.07), 'metal_dark', rotz=r)


def union_annex():
    """학생회관 별관 as the 1997 photo has it (its camera solved; tools/union97.py ANNEX97, reference/고증/4.5.4 「별관의 벽」): a
    flat-roofed box of two storeys, pale painted panels with open joints; each storey one broad dark light between narrow
    piers, 5.1 m a bay; a lip under the upper lights; the front wall standing 1.3 m out from the roof's own kerb, with
    beams across the gutter between; a conduit under the coping, the downpipe with its square head by the south corner,
    a louvre at the head of the lower lights.  The shops' door in the second bay (where the game had it)"""
    b = bld(1444448646)
    A = b['annex97']
    fp = b['footprint']
    sw, se, ne, nw = (Vector((*p, 0.0)) for p in fp)
    ang = math.atan2(se.y - sw.y, se.x - sw.x)
    c = (sw + ne) / 2
    mb = MeshBuilder('lm_union_annex')
    mb.xf = local_frame(c.x, c.y, ang, b['base'])
    L, W = (se - sw).length, (nw - sw).length
    gfn = local_ground(mb)
    wall, trim = 'paint_grey', 'plaster_white'
    zt, zr = A['h_top'], A['h_roof']
    w1, w2, lip = A['h_w1'], A['h_w2'], A['h_lip']
    poly = rect(L, W)
    for i in range(4):
        P, Le, t, n = edge_P(poly[i], poly[(i + 1) % 4])
        # the bays: on the west face the photo's (from the south corner; this face runs north to south); the others the same width
        if i == 3:
            bays = sorted((Le - q, Le - p) for p, q in A['bays'])
        else:
            nb = max(1, int(round((Le - 0.5) / 5.8)))
            m = (Le - 0.5) / nb
            bays = [(0.25 + m * k + 0.35, 0.25 + m * (k + 1) - 0.35) for k in range(nb)]
        g = [gfn(*P(Le * f, 0.3)[:2]) for f in (0.0, 0.25, 0.5, 0.75, 1.0)]
        zb = min(g) - 1.0
        lights = []
        for p, q in bays:
            gz = max(gfn(*P(p + (q - p) * f, 0.3)[:2]) for f in (0.0, 0.5, 1.0))
            z0 = max(w1[0], gz + 0.15)
            if w1[1] - z0 > 0.7:
                lights.append((p, q, z0, w1[1], 0))
            if w2[0] > gz + 0.3:
                lights.append((p, q, w2[0], w2[1], 1))
        zs = sorted({zb, zt} | {v for l in lights for v in l[2:4]})
        for za, zz in zip(zs, zs[1:]):
            s0 = 0.0
            for p, q in sorted((l[0], l[1]) for l in lights if l[2] <= za + 1e-6 and l[3] >= zz - 1e-6) + [(Le, Le)]:
                if p - s0 > 1e-3:
                    flat_wall(mb, P, s0, p, za, zz, wall)
                s0 = q
        for p, q, z0, z1, up in lights:
            d = -0.22
            n_ = 4 if up else 3
            cuts = [p + (q - p) * k / n_ for k in range(1, n_)]
            glass_run(mb, P, p, q, z0, z1, d, cuts, glass='glass' if up else 'glass_dim', hall=False)
            for a_, b_, c_, e_ in ((p, 0, p, 1), (q, 1, q, 0)):
                mb.quad(P(a_, z0, 0.0 if a_ == p else d), P(a_, z0, d if a_ == p else 0.0), P(a_, z1, d if a_ == p else 0.0),
                        P(a_, z1, 0.0 if a_ == p else d), wall)
            mb.quad(P(p, z0, 0), P(q, z0, 0), P(q, z0, d), P(p, z0, d), trim)
            mb.quad(P(q, z1, 0), P(p, z1, 0), P(p, z1, d), P(q, z1, d), wall)
            for s in cuts:
                flat_wall(mb, P, s - 0.045, s + 0.045, z0, z1, 'frame_dark', d=d + 0.03)
            zm = z1 - (0.52 if up else 0.5)
            flat_wall(mb, P, p, q, zm - 0.03, zm + 0.03, 'frame_dark', d=d + 0.03)
            flat_wall(mb, P, p, q, z0, z0 + 0.06, 'frame_dark', d=d + 0.03)
            if not up and i == 3:                                                      # a louvre at each end of its head
                for s in (p + 0.2, q - 0.2):
                    for k in range(4):
                        flat_wall(mb, P, s - 0.18, s + 0.18, z1 - 0.2 - 0.09 * k, z1 - 0.16 - 0.09 * k, 'frame_silver', d=d + 0.06)
        # the joints between the panels of the two solid bands, the lip under the upper lights, the coping
        k = 1
        while k * A['joint'] < Le - 0.2:
            s = Le - k * A['joint'] if i == 3 else k * A['joint']
            for z0, z1 in ((w1[1], lip[0]), (w2[1], zt)):
                if z0 > max(g):
                    flat_wall(mb, P, s - 0.009, s + 0.009, z0, z1, 'frame_dark', d=0.004)
            k += 1
        if lip[0] > max(g) + 0.2:
            # (on the south face clear of 고를샘's door, which union() lays on it at the deck's end)
            for s0, s1 in (((-0.08, 2.05), (5.55, Le + 0.08)) if i == 0 else ((-0.08, Le + 0.08),)):
                mb.box(P((s0 + s1) / 2, (lip[0] + lip[1]) / 2, 0.04), (s1 - s0, 0.08, lip[1] - lip[0]), trim, rotz=math.atan2(t.y, t.x))
        mb.box(P(Le / 2, zt - 0.05, -0.1), (Le + 0.1, 0.3, 0.1), trim, rotz=math.atan2(t.y, t.x))
        mb.quad(P(Le, zr - 0.6, -0.25), P(0, zr - 0.6, -0.25), P(0, zt - 0.1, -0.25), P(Le, zt - 0.1, -0.25), wall)
        if i == 3:
            # the conduit on its brackets, the downpipe
            z = zt - 0.47
            r = math.atan2(t.y, t.x)
            mb.box(P(Le / 2, z, 0.14), (Le, 0.05, 0.05), 'plaster_cream', rotz=r)
            for k in range(1, int(Le / 1.9)):
                mb.box(P(k * 1.9, z, 0.07), (0.04, 0.14, 0.04), 'metal_dark', rotz=r)
            s = Le - 0.18
            mb.box(P(s - 0.35, zt - 0.95, 0.12), (0.3, 0.22, 0.3), 'metal_dark', rotz=r)
            rod(mb, P(s - 0.35, zt - 1.1, 0.12), P(s, zt - 1.35, 0.12), 0.05, 'metal_dark')
            rod(mb, P(s, zt - 1.35, 0.12), P(s, g[4] - 0.1, 0.12), 0.05, 'metal_dark')
            # the shops' door
            sd = Le - A['door']
            gd = max(gfn(*P(sd + k, 0.4)[:2]) for k in (-1.2, 0.0, 1.2))
            union_door(mb, P, sd - 1.25, sd + 1.25, gd + 0.02, 2.3, leaves=4, wall=wall, canopy=0.0)
    # the roof inside its own kerb, the gutter behind the front wall and the beams across it
    x0 = -L / 2 + A['inset']
    mb.face([(-L / 2 + 0.25, -W / 2 + 0.25, zr - 0.6), (L / 2 - 0.25, -W / 2 + 0.25, zr - 0.6), (L / 2 - 0.25, W / 2 - 0.25, zr - 0.6),
             (-L / 2 + 0.25, W / 2 - 0.25, zr - 0.6)], 'roof_flat')
    mb.prism([(x0, -W / 2 + 0.25), (L / 2 - 0.25, -W / 2 + 0.25), (L / 2 - 0.25, W / 2 - 0.25), (x0, W / 2 - 0.25)], zr - 0.6, zr, wall, 'roof_flat')
    mb.box((x0 + 0.1, 0, zr + 0.25), (0.2, W - 0.5, 0.5), trim)
    for k in range(5):
        y = -W / 2 + 0.3 + (W - 0.6) * k / 4
        mb.box((-L / 2 + 0.25 + (A['inset'] - 0.25) / 2, y, zr + 0.25), (A['inset'] - 0.25, 0.3, 0.35), trim)
    # what stands on it in the July 1997 scans: a pale tank and a group of small units by the west kerb, a row along the south
    for x, y, sx, sy, h in ((4.6, 12.2, 2.5, 1.4, 1.0), (7.0, 8.6, 1.1, 1.1, 0.9), (6.9, 10.3, 1.1, 1.0, 0.9), (6.3, 7.0, 1.1, 1.0, 0.9), (4.0, 7.2, 1.2, 0.7, 0.6),
                            (9.0, 1.3, 0.8, 0.6, 0.8), (10.3, 1.3, 0.8, 0.6, 0.8), (12.0, 1.4, 1.6, 0.8, 0.7)):
        mb.box((-L / 2 + x, -W / 2 + y, zr + h / 2), (sx, sy, h), 'metal' if h < 0.95 else trim, skip=('bottom',))
    # the square concrete vent among the shrubs north of the shops (the scans of 1997 and 1999)
    v = mb.xf.inverted() @ Vector((A['vent'][0], A['vent'][1], mb.xf.translation.z))
    gv, r = gfn(v.x, v.y), A['vent'][2] / 2
    for sx, sy, px, py in ((2 * r, 0.16, 0, r - 0.08), (2 * r, 0.16, 0, -r + 0.08), (0.16, 2 * r, r - 0.08, 0), (0.16, 2 * r, -r + 0.08, 0)):
        mb.box((v.x + px, v.y + py, gv + 0.35), (sx, sy, 1.1), 'concrete')
    mb.box((v.x, v.y, gv + 0.5), (2 * r - 0.3, 2 * r - 0.3, 0.05), 'metal_dark')
    return [mb]


def union_local(mb, pts):
    """World (x, y) corners -> the builder's local frame, wound anticlockwise (edge_P's normals then point out)"""
    inv = mb.xf.inverted()
    q = [tuple((inv @ Vector((p[0], p[1], mb.xf.translation.z)))[:2]) for p in pts]
    a = sum(q[i - 1][0] * q[i][1] - q[i][0] * q[i - 1][1] for i in range(len(q)))
    return q if a > 0 else q[::-1]


def union_low(mb, poly, zf, ztop, roof, bands=(), door=None, ribbon_edges=None, fascia=False):
    """A low flat-roofed block of the hall in its local frame (tools/union97.py SOUTH97 · LINK97, reference/고증/3.2-3.3
    「본동 · 남쪽 낮은 동 · 옥탑의 외곽과 높이」): white painted walls from under the ground to the parapet's top ztop, a
    flat roof 0.6 m under it, the 2008 roadview's dark brown band under the coping on the windowed faces (fascia; bands:
    (z0, z1) of window ribbons over the base; a ribbon only where the ground stays under its sill; ribbon_edges: the faces
    that have them), a steel double door (door: (edge index, s, ground))"""
    gfn = local_ground(mb)
    n = len(poly)
    for i in range(n):
        a, b = poly[i], poly[(i + 1) % n]
        P, Le, t, nn = edge_P(a, b)
        zb = min(gfn(*P(s, 0.0)[:2]) for s in (0.0, Le / 2, Le)) - 1.0
        # the window ribbons: lights of 3 m between piers of 0.6 m, where the ground stays 0.4 m under the sill
        wins = []
        if ribbon_edges is None or i in ribbon_edges:
            for z0_, z1_ in bands:
                k = 0.9
                while k < Le - 1.2:
                    k1 = min(k + 3.0, Le - 0.9)
                    gz = max(gfn(*P(k + (k1 - k) * f_, 0.0)[:2]) for f_ in (0.0, 0.5, 1.0))
                    if gz + 0.4 < z0_ and k1 - k > 0.8:
                        wins.append((k, k1, z0_, z1_))
                    k = k1 + 0.6
        # the wall, cut round the lights
        zs = sorted({zb, ztop} | {w[2] for w in wins} | {w[3] for w in wins})
        for za, zz in zip(zs, zs[1:]):
            cut = sorted((w[0], w[1]) for w in wins if w[2] <= za + 1e-6 and w[3] >= zz - 1e-6)
            s0 = 0.0
            for c0, c1 in cut + [(Le, Le)]:
                if c0 - s0 > 1e-3:
                    flat_wall(mb, P, s0, c0, za, zz, 'plaster_white')
                s0 = c1
        mb.quad(P(0, ztop, 0), P(Le, ztop, 0), P(Le, ztop, -0.3), P(0, ztop, -0.3), 'stone_white')       # coping
        mb.quad(P(Le, ztop - 0.6, -0.3), P(0, ztop - 0.6, -0.3), P(0, ztop, -0.3), P(Le, ztop, -0.3), 'plaster_white')
        if fascia and (ribbon_edges is None or i in ribbon_edges) and Le > 2.0:
            fz0, fz1 = ztop - 1.15, ztop - 0.45                                 # the brown band under the coping
            mb.quad(P(0, fz0, 0.04), P(Le, fz0, 0.04), P(Le, fz1, 0.04), P(0, fz1, 0.04), 'wood_dark')
            mb.quad(P(0, fz1, 0.04), P(Le, fz1, 0.04), P(Le, fz1, 0.0), P(0, fz1, 0.0), 'wood_dark')
            mb.quad(P(Le, fz0, 0.04), P(0, fz0, 0.04), P(0, fz0, 0.0), P(Le, fz0, 0.0), 'wood_dark')
        for k, k1, z0_, z1_ in wins:          # the light set back 0.12 m: reveals, sill, head, two mullions
            glass_run(mb, P, k, k1, z0_, z1_, -0.12, [k + (k1 - k) * f_ for f_ in (1 / 3, 2 / 3)], hall=False)
            mb.quad(P(k, z0_, 0.0), P(k, z0_, -0.12), P(k, z1_, -0.12), P(k, z1_, 0.0), 'plaster_white')
            mb.quad(P(k1, z0_, -0.12), P(k1, z0_, 0.0), P(k1, z1_, 0.0), P(k1, z1_, -0.12), 'plaster_white')
            mb.quad(P(k, z0_, 0.06), P(k1, z0_, 0.06), P(k1, z0_, -0.12), P(k, z0_, -0.12), 'stone_white')
            mb.quad(P(k1, z1_, 0.0), P(k, z1_, 0.0), P(k, z1_, -0.12), P(k1, z1_, -0.12), 'plaster_white')
            for f_ in (1 / 3, 2 / 3):
                s_ = k + (k1 - k) * f_
                mb.quad(P(s_ - 0.04, z0_, -0.1), P(s_ + 0.04, z0_, -0.1), P(s_ + 0.04, z1_, -0.1), P(s_ - 0.04, z1_, -0.1), 'frame_dark')
    if door:
        i, s, gz = door
        a, b = poly[i], poly[(i + 1) % n]
        P, Le, t, nn = edge_P(a, b)
        mb.quad(P(s - 0.9, gz, 0.02), P(s + 0.9, gz, 0.02), P(s + 0.9, gz + 2.3, 0.02), P(s - 0.9, gz + 2.3, 0.02), 'metal')
        mb.quad(P(s - 0.03, gz, 0.03), P(s + 0.03, gz, 0.03), P(s + 0.03, gz + 2.3, 0.03), P(s - 0.03, gz + 2.3, 0.03), 'frame_dark')
        mb.box(P(s, gz + 2.55, 0.35), (2.6, 0.7, 0.12), 'stone_white', rotz=math.atan2(t.y, t.x))        # its little canopy
    inner = offset_poly(poly, -0.3)
    mb.face([(p[0], p[1], ztop - 0.6) for p in inner], roof)


def union():
    b = bld(1444448640)
    u97 = b.get('union97') or {}
    if u97.get('main'):
        # the main block on the 1997 scans' coping lines (tools/union97.py MAIN97): corners SW, NW, NE, SE; local -y west
        sw, nw, ne, se = (Vector((*p, 0.0)) for p in u97['main'])
        L, W = (nw - sw).length, (se - sw).length
        cx, cy = (sw.x + ne.x) / 2, (sw.y + ne.y) / 2
        un = (nw - sw).normalized()
        ang, z0 = math.atan2(-un.y, -un.x), b['base']
    else:
        cx, cy, L, W, ang, z0 = frame_for(b, (-1.0, 0.25))
        L, W = L - 2, min(W, 24)
    mb = MeshBuilder('lm_union')
    mb.xf = local_frame(cx, cy, ang, z0)
    # the 1997 hall (tools/union97.py, reference/고증/3.2-3.3 「학생회관 바닥과 서쪽 앞마당」): three storeys of the screen
    # over the glazed ground floor (the 1997, 2009 and 2025 photos: three rows of lancets), its floor at the deck along
    # the west front, a storey under the deck at the yard's level
    st = u97.get('storeys', {})
    fh, nf = st.get('fh', 3.9), st.get('n', 4)
    g = st.get('g', 4.6)        # pilotis ground floor
    H = g + nf * fh
    mb.prism(offset_poly(rect(L, W), 0.3), -7 if u97 else -4, 0.3, 'stone_granite', 'stone_granite')
    # the deck's ends: the south wing's north face, 학생회관 별관's south wall (both in the hall's frame; None without them)
    x_south = x_annex = annex = None
    if u97.get('south'):
        x_south = min(p[0] for p in union_local(mb, u97['south']['c'])) - u97['south'].get('step', 0.0)
    try:
        annex = union_local(mb, bld(1444448646)['footprint'])
        # (its south wall: the edge nearest the hall, where the deck's middle line meets it)
        a_, b_ = max(((annex[i], annex[(i + 1) % len(annex)]) for i in range(len(annex))), key=lambda e_: e_[0][0] + e_[1][0])
        x_annex = a_[0] + (b_[0] - a_[0]) * ((-W / 2 - 3.0) - a_[1]) / (b_[1] - a_[1])
        if not -9.0 < x_annex + L / 2 < -1.5:
            x_annex = None
    except Exception:
        annex = None
    if u97:
        union_deck(mb, b, L, W, u97, x_south=x_south, x_annex=x_annex)
    sc = u97['screen']
    union_ground_floor(mb, L, W, sc, g, u97.get('bay', 0.99))
    outer = rect(L, W)
    for i in range(4):
        P, Le, _, _ = edge_P(outer[i], outer[(i + 1) % 4])
        union_screen(mb, P, Le, sc, u97.get('bay', 0.99), random.Random(970 + i))
    mb.face([(p[0], p[1], sc['h_roof']) for p in offset_poly(rect(L, W), -0.34)], 'roof_flat')
    H = sc['h_roof'] - 0.2
    if u97.get('antenna'):
        union_antenna(mb, u97['antenna'], H + 0.2)
    # the plain boxes on the roof (tools/union97.py PENT97: the four 1997 frames at their tops; the 1997, 2009 and 2025
    # photos' bare white box rising behind the screen's parapet over the middle of the front) and the stair house
    for pb in u97.get('pent', []):
        q = union_local(mb, pb['c'])
        mb.prism(q, H + 0.2, pb['top'], 'stone_panel', 'roof_flat')
        for i in range(len(q)):                                     # a coping round each
            a, bb = q[i], q[(i + 1) % len(q)]
            P, Le, t, n = edge_P(a, bb)
            mb.quad(P(0, pb['top'] - 0.12, 0.09), P(Le, pb['top'] - 0.12, 0.09), P(Le, pb['top'], 0.09), P(0, pb['top'], 0.09), 'stone_white')
            # (ribbed sheet from the roof to its coping, a rib every 0.45 m: the 1997 photo)
            nr = max(1, int(round(Le / 0.45)))
            for k in range(nr):
                s_ = (k + 0.5) * Le / nr
                z0_, z1_ = H + 0.2, pb['top'] - 0.12
                mb.quad(P(s_ - 0.06, z0_, 0.07), P(s_ + 0.06, z0_, 0.07), P(s_ + 0.06, z1_, 0.07), P(s_ - 0.06, z1_, 0.07), 'stone_panel')
                mb.quad(P(s_ + 0.06, z0_, 0.07), P(s_ + 0.1, z0_, 0.0), P(s_ + 0.1, z1_, 0.0), P(s_ + 0.06, z1_, 0.07), 'stone_panel')
                mb.quad(P(s_ - 0.1, z0_, 0.0), P(s_ - 0.06, z0_, 0.07), P(s_ - 0.06, z1_, 0.07), P(s_ - 0.1, z1_, 0.0), 'stone_panel')
    # the low south wing and the link between it and the main block (tools/union97.py SOUTH97 · LINK97; the 2008 roadview
    # 2381266 · 2381269 · 2381272: white painted walls, two ribbons of windows over the forecourt and the road south of
    # it, a dark brown band under the coping, a steel double door at the east end; the link one storey with a band of
    # windows towards the east road).  Their walls go down past the ground, which falls 3 m from the east road to the
    # forecourt
    def edge_facing(poly, d):
        """the edge whose outward normal is nearest the local direction d (the hall's frame: -y west, +x south)"""
        best = None
        for i in range(len(poly)):
            a, bb = Vector((*poly[i], 0)), Vector((*poly[(i + 1) % len(poly)], 0))
            tt = (bb - a).normalized()
            sc = tt.y * d[0] - tt.x * d[1]
            best = max(best or (sc, i), (sc, i))
        return best[1]
    if u97.get('south'):
        S = u97['south']
        q = union_local(mb, S['c'])
        zf, hs = S['floor'], S['storey']
        e_w, e_s, e_e, e_n = (edge_facing(q, d) for d in ((0, -1), (1, 0), (0, 1), (-1, 0)))
        a, bb = q[e_e], q[(e_e + 1) % 4]
        Pe, Lee, _, _ = edge_P(a, bb)
        # (the door 3/4 of the way up the east end from its south corner: the 2008 frame from 2381272)
        sd = Lee * (0.72 if (Vector((*bb, 0)) - Vector((*a, 0))).x < 0 else 0.28)    # (a: the south corner when x falls)
        gd = local_ground(mb)(*Pe(sd, 0.0)[:2])
        union_low(mb, q, zf, S['top'], 'roof_slate', bands=((zf + 0.9, zf + 2.3), (zf + hs + 0.9, zf + hs + 2.6)),
                  door=(e_e, sd, gd), ribbon_edges={e_w, e_s}, fascia=True)
        # its two doors to the dining halls (reference/고증/3.3.3 「게임의 문과 부분」; web/src/studenthall.js MDECK · MWEST: v
        # from the screen's face, u from the main block's north end).  맛나샘 1층's in the north face at the deck's end,
        # four glass leaves west of the corner (the photo of the 2020s), under an awning of white bars (the 1997 scans'
        # four bright lines east to west before that face)
        yb_, y_of, x_of = -W / 2, lambda v_: -W / 2 + v_, lambda u_: u_ - L / 2
        # (the west part of that face stands 1.3 m further north than the rest: the scans' coping at u 23.0, v 0.9 - 9.3)
        yw_, ye_ = min(p[1] for p in q), y_of(S['step_v'])
        mb.prism([(x_south, yw_), (x_south + S['step'] + 0.05, yw_), (x_south + S['step'] + 0.05, ye_), (x_south, ye_)],
                 -7.0, S['step_top'], 'plaster_white', 'roof_slate')
        Pn, Ln, tn, _ = edge_P((x_south, ye_), (x_south, yw_))
        sn = lambda v_: ye_ - y_of(v_)
        s0_, s1_ = sorted((sn(-4.7), sn(-1.5)))
        union_door(mb, Pn, s0_, s1_, 0.3, 2.3, leaves=4)
        # the awning (the July 1997 scans, three frames within 0.1 m): one striped sheet sloping out from the wall, four
        # white stripes 0.65 m wide every 1.2 m between darker ones (their colour is not known: the scans are grey)
        A = S['awning']
        cuts = [A['v'][0]] + [v_ for w_ in A['white'] for v_ in w_] + [A['v'][1]]
        aw = lambda v_, f_, dz=0.0: (x_south - 0.02 - A['out'] * f_, y_of(v_), A['z'][0] + (A['z'][1] - A['z'][0]) * f_ + dz)
        for k_, (va, vb) in enumerate(zip(cuts, cuts[1:])):
            if vb - va < 0.02:
                continue
            m_ = 'stone_white' if k_ % 2 else 'metal'
            mb.quad(aw(va, 1), aw(vb, 1), aw(vb, 0), aw(va, 0), m_)                                  # the sheet, from above
            mb.quad(aw(va, 0, -0.04), aw(vb, 0, -0.04), aw(vb, 1, -0.04), aw(va, 1, -0.04), m_)      # and from below
            mb.quad(aw(vb, 1), aw(va, 1), aw(va, 1, -0.22), aw(vb, 1, -0.22), m_)                    # the valance
            mb.quad(aw(va, 1, 0), aw(vb, 1, 0), aw(vb, 1, -0.22), aw(va, 1, -0.22), m_)
        # 맛나샘 (the lower floor)'s in the middle of the west face, from the forecourt (where it stood is not known)
        Pw, Lw, tw, _ = edge_P(q[e_w], q[(e_w + 1) % 4])
        sw_ = lambda u_: (Vector((x_of(u_), q[e_w][1], 0)) - Vector((*q[e_w], 0))).dot(tw)
        s0_, s1_ = sorted((sw_(69.4), sw_(71.8)))
        gw = max(local_ground(mb)(*Pw(s_, 0.0)[:2]) for s_ in (s0_, (s0_ + s1_) / 2, s1_))
        union_door(mb, Pw, s0_, s1_, gw, 2.3, leaves=2, wall='plaster_white', canopy=1.2)
        # the ducts on the roof's south strip (the scans' white runs, u 1 - 8.4)
        a, bb = q[e_s], q[(e_s + 1) % 4]
        Ps, Ls, ts, _ = edge_P(a, bb)
        for s0, s1 in ((0.2, 0.32), (0.42, 0.55), (0.7, 0.86)):
            c = Ps((s0 + s1) / 2 * Ls, S['top'] - 0.6 + 0.45, -3.5)
            mb.box(c, ((s1 - s0) * Ls, 1.0, 0.9), 'metal', rotz=math.atan2(ts.y, ts.x))
    # the link between the main block and the annex, east of the deck (NLINK97: the scans' low roof as far as the annex's
    # east end, the same in 1996, 1998 and 1999; its walls and storeys are not known: plain white ones)
    if u97.get('nlink') and annex and x_annex is not None:
        K = u97['nlink']
        q = union_local(mb, K['c'])
        union_low(mb, q, min(local_ground(mb)(*p) for p in q), K['top'], 'roof_flat', ribbon_edges=set())
    if u97.get('link'):
        K = u97['link']
        q = union_local(mb, K['c'])
        gk = min(local_ground(mb)(*p) for p in q)
        union_low(mb, q, gk, K['top'], 'roof_flat', bands=((K['top'] - 1.9, K['top'] - 1.1),),
                  ribbon_edges={edge_facing(q, (0, 1))})
    # 학생회관 별관's door that its own model has not (reference/고증/3.3.3: the annex is a hall of blender/generic.py with
    # the one door in the middle of its west face): 고를샘's in its south wall at the bridge's end. (한일은행 had no door
    # outside: one went in from the lobby behind the shops' door, one who studied there in 1997)
    if annex and x_annex is not None:
        i_s = max(range(len(annex)), key=lambda i: annex[i][0] + annex[(i + 1) % len(annex)][0])
        Pa, La, ta, _ = edge_P(annex[i_s], annex[(i_s + 1) % len(annex)])
        sa_ = lambda v_: (Vector((x_annex, -W / 2 + v_, 0)) - Vector((*annex[i_s], 0))).dot(ta)
        s0_, s1_ = sorted((sa_(-5.5), sa_(-2.7)))
        # (no awning over it: striped in the winter of 1996, a white sheet in 1998 and 1999, none in the scans of July 1997)
        union_door(mb, Pa, s0_, s1_, 0.3, 2.3, leaves=2, wall='paint_grey')
    # (no banners on the front: the four long coloured ones hang in one photo alone, 1997_학생회관.jpg; the 1997 April
    # marathon's, the 2009 and 2025 photos and 학교연혁_학생회관.jpg show the screen bare, reference/고증 3.3)
    return [mb]


# ============================================================================= 활천대 (독수리상 옆)
# The basin before 백양로 was rebuilt (reference/고증.md 4.3): the old photo in the 2017 blog post (reference/
# 활천대_공사전_연세대블로그.jpg) and a group snapshot of about late 1999 - the early 2000s
# (reference/활천대_단체사진_*.jpg).  One round pool 8.9 m across,
# walled in rounded field stones laid in mortar with a rounded top a little lighter than the faces, the water a few
# centimetres over the ground outside and some 15 cm under the wall's top; a ring of rough flagstones 1.1 m wide round
# the wall; in the middle a low round island of the same stones carrying the sculpture.  (The thin metal ring of jets
# in the water, 6.5 m across, and its bell of water in the 2009 photo came later: none on the rim in 1997.)  Sizes:
# tools/build_campus.py FOUNTAIN, from the old photo's camera (the rings and the column, 4 px rms) and the 2011
# roadview (the column 2.29 / 2.34 m, slab top to the tips, from two solved spots).
# The sculpture, from the old photo, the snapshot and the 2017 photos of it (reference/활천대_2017_연세대블로그_*.jpg;
# the name plate reads 「활천대 기증 전기공학과 동창회 (1974년)」): a stone column of cross section, carved all over with
# abstract figures in low relief, in three drums with a dark joint between them and its four arms ending above in
# upright prongs of different heights; it stands on a square slab with a carved edge, on a lower cross-shaped pedestal
# (letters cut in its faces).  In the old photo the column is 4.14 times narrower than the wall across, its drums
# 0.65 / 0.73 / 0.91 m (with the prongs) and the slab 0.25 m thick on a pedestal 0.66 m high; seen square on (2017)
# the arms span 0.38 and the slab 0.47 of the column's height.  In the snapshot its white stone had gone grey
# with dark streaks (stone_white_old).  A jet rises from its top and falls back round it (there in 1997 too, the
# user remembers; its shape from the 2009 photo).
FOUNTAIN_COL = dict(ped=0.79, slab=1.04, j2=1.69, j1=2.42, top=3.04, tip=0.29, arm=0.43, arm_w=0.27, core=0.23,
                    slab_w=1.08, ped_l=0.74, ped_w=0.33)          # z over the flagstones; web/src/water/fountain.js
FOUNTAIN_CURTAIN = 1.05                                           # where the jet's fall meets the water (web too)


def _relief(mb, c, n, t, w, z0, z1, rnd, mat, depth=0.05):
    """carved low relief on a vertical face: c its centre line foot (x, y), n the outward normal, t the face's own
    horizontal direction, w its width; little blocks and ribs standing a few cm proud, like the 활천대 figures"""
    for _ in range(int(w * (z1 - z0) * 14)):
        u = rnd.uniform(-w / 2 + 0.03, w / 2 - 0.03)
        z = rnd.uniform(z0 + 0.04, z1 - 0.04)
        bw, bh = rnd.uniform(0.03, 0.11), rnd.uniform(0.04, 0.24)
        d = depth * rnd.uniform(0.4, 1.0)
        x, y = c[0] + t[0] * u + n[0] * d / 2, c[1] + t[1] * u + n[1] * d / 2
        mb.box((x, y, z), (bw, d, bh), mat, rotz=math.atan2(t[1], t[0]), skip=('bottom', 'back'))


def _lathe(mb, prof, mats, seg, tag, jit=None, a0=0.0, planar=False):
    """A surface of revolution round the local z axis: prof a list of (radius, z) and mats one material per band
    (prof[i] -> prof[i + 1]).  Ordered so that the side to be seen is on the left going along the profile seen from
    outside (outer face upwards, a top inwards, an inner face downwards).  jit(k, i) -> (dr, dz) roughens point i at
    the k-th of seg angles.  UVs in metres: round the ring by the arc, across it by the length along the profile
    (planar: x, y, for a flat ring)."""
    run = [0.0]
    for (ra, za), (rb, zb) in zip(prof, prof[1:]):
        run.append(run[-1] + math.hypot(rb - ra, zb - za))

    def P(k, i):
        a = a0 + 2 * math.pi * (k % seg) / seg
        dr, dz = jit(k % seg, i) if jit else (0.0, 0.0)
        r, z = prof[i][0] + dr, prof[i][1] + dz
        return (r * math.cos(a), r * math.sin(a), z)
    for k in range(seg):
        for i in range(len(prof) - 1):
            ra, rb = prof[i][0], prof[i + 1][0]
            u0a, u1a = 2 * math.pi * ra * k / seg, 2 * math.pi * ra * (k + 1) / seg
            u0b, u1b = 2 * math.pi * rb * k / seg, 2 * math.pi * rb * (k + 1) / seg
            q = [P(k, i), P(k + 1, i), P(k + 1, i + 1), P(k, i + 1)]
            uv = [(p_[0], p_[1]) for p_ in q] if planar else \
                [(u0a, run[i]), (u1a, run[i]), (u1b, run[i + 1]), (u0b, run[i + 1])]
            mb.face(q, mats[i], uvs=uv, smooth=tag)


def fountain():
    """활천대 (活泉臺, 1974): the electrical engineering alumni's fountain beside the eagle (see FOUNTAIN_COL)."""
    F = CAMPUS.get('statues', {}).get('fountain')
    if not F:
        return []
    r, R, pave = F['r'], F['rim'], F['pave']
    wall, water, floor, isl, isle = F['wall'], F['water'], F['floor'], F['island'], F['isle']
    rnd = random.Random(1974)
    mb = MeshBuilder('lm_fountain')
    mb.xf = local_frame(F['pos'][0], F['pos'][1], F.get('rot', 0.0), F['h'])      # z = 0: the flagstones (level ground)
    face_m, top_m, flag_m = 'stone_rubble_brown', 'stone_rubble_gray', 'stone_rubble'
    # the wall: an outer face from under the ground, a rounded top of lighter stones, the inner face down to the floor;
    # its stones uneven along the top, a lump every 15 - 25 cm
    seg = 160
    bumps = []
    while len(bumps) < seg:
        n_, dr, dz = rnd.randint(1, 2), rnd.uniform(-0.02, 0.02), rnd.uniform(-0.035, 0.02)
        bumps += [(dr, dz)] + [(dr * 0.5, dz * 0.4 - 0.012)] * n_
    bumps = bumps[:seg]
    cz, ch, cw = wall - 0.07, 0.07, (R - r) / 2
    cap = [((R + r) / 2 + cw * math.cos(t), cz + ch * math.sin(t)) for t in (math.pi * j / 5 for j in range(6))]
    prof = [(R, -0.35), (R + 0.01, cz - 0.03)] + cap + [(r - 0.01, cz - 0.03), (r, floor)]
    mats = [face_m, face_m] + [top_m] * (len(cap) - 1) + [face_m, face_m]
    nprof = len(prof)
    _lathe(mb, prof, mats, seg, 'fw_wall', jit=lambda k, i: bumps[k] if 1 <= i <= nprof - 2 else (0.0, 0.0))
    mb.cylinder((0, 0), r, floor - 0.05, floor, 'concrete_dark', seg=seg)          # the floor (drawn by the water's shader)
    # the flagstones: a flat ring round the wall, its outer edge ragged where the stones meet the lawn
    ring_seg = 96
    edge = [pave + rnd.uniform(-0.09, 0.07) for _ in range(ring_seg)]
    _lathe(mb, [(pave, 0.02), (R - 0.02, 0.02)], [flag_m], ring_seg, False,
           jit=lambda k, i: (edge[k] - pave, 0.0) if i == 0 else (0.0, 0.0), planar=True)
    _lathe(mb, [(pave, -0.12), (pave, 0.02)], [flag_m], ring_seg, False,          # (its edge into the turf)
           jit=lambda k, i: (edge[k] - pave, 0.0))
    # the island: the same stones, a low drum a few centimetres over the water with a rounded edge
    ib = [(rnd.uniform(-0.01, 0.01), rnd.uniform(-0.012, 0.012)) for _ in range(48)]
    _lathe(mb, [(isl, floor), (isl, isle - 0.05)] + [(isl - 0.05 + 0.05 * math.cos(t), isle - 0.05 + 0.05 * math.sin(t))
                                                      for t in (math.pi / 6 * j for j in range(4))][1:] + [(0.0, isle)],
           [face_m, top_m, top_m, top_m, top_m], 48, 'fw_isle', jit=lambda k, i: ib[k] if i in (1, 2, 3) else (0.0, 0.0))
    # the water surface (level `water`) is drawn live in the web app: web/src/water/fountain.js (Ultra Water)
    C = FOUNTAIN_COL
    stone = 'stone_white_old'
    # lower pedestal: a cross of two slabs, letters cut in its faces
    for ang in (0.0, math.pi / 2):
        mb.box((0, 0, (isle + C['ped']) / 2), (C['ped_l'], C['ped_w'], C['ped'] - isle + 0.02), stone, rotz=ang)
    for k in range(4):
        a = k * math.pi / 2
        n_, t_ = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
        _relief(mb, (n_[0] * C['ped_l'] / 2, n_[1] * C['ped_l'] / 2), n_, t_, C['ped_w'], isle + 0.08, C['ped'] - 0.06, rnd,
                stone, 0.025)
    # the square slab with a carved (wavy) edge
    sw = C['slab_w']
    mb.box((0, 0, (C['ped'] + C['slab']) / 2), (sw, sw, C['slab'] - C['ped']), stone)
    for k in range(4):
        a = k * math.pi / 2
        n_, t_ = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
        for j in range(9):
            u = -sw * 0.43 + j * sw * 0.86 / 8
            x, y = n_[0] * sw / 2 + t_[0] * u, n_[1] * sw / 2 + t_[1] * u
            mb.box((x, y, C['ped'] + 0.05 + 0.13 * (j % 2)), (0.08, 0.03, 0.08), stone, rotz=a + math.pi / 2, skip=('back',))
    # the column: a core and four arms, in three drums with dark joints
    jt = 0.015
    drums = [(C['slab'], C['j2'] - jt), (C['j2'] + jt, C['j1'] - jt), (C['j1'] + jt, C['top'])]
    for z0, z1 in drums:
        mb.box((0, 0, (z0 + z1) / 2), (C['core'] * 2, C['core'] * 2, z1 - z0), stone)
        for ang in (0.0, math.pi / 2):
            mb.box((0, 0, (z0 + z1) / 2), (C['arm'] * 2, C['arm_w'], z1 - z0), stone, rotz=ang)
        for k in range(4):
            a = k * math.pi / 2
            n_, t_ = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
            _relief(mb, (n_[0] * C['arm'], n_[1] * C['arm']), n_, t_, C['arm_w'], z0, z1, rnd, stone, 0.04)
            for sd in (-1, 1):          # the arm's two side faces and the core's corner faces between the arms
                o = (n_[0] * (C['core'] + (C['arm'] - C['core']) / 2) + t_[0] * sd * C['arm_w'] / 2,
                     n_[1] * (C['core'] + (C['arm'] - C['core']) / 2) + t_[1] * sd * C['arm_w'] / 2)
                _relief(mb, o, (t_[0] * sd, t_[1] * sd), n_, C['arm'] - C['core'], z0, z1, rnd, stone, 0.04)
    for z0, z1 in zip([d[1] for d in drums[:-1]], [d[0] for d in drums[1:]]):            # the dark joints
        mb.box((0, 0, (z0 + z1) / 2), (C['arm'] * 2 - 0.05, C['arm_w'] - 0.05, z1 - z0 + 0.01), 'concrete_dark')
        mb.box((0, 0, (z0 + z1) / 2), (C['arm_w'] - 0.05, C['arm'] * 2 - 0.05, z1 - z0 + 0.01), 'concrete_dark')
    # the prongs: each arm ends above in two upright blades of different heights
    for k in range(4):
        a = k * math.pi / 2
        n_, t_ = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
        for j, (off, h) in enumerate(((-0.07, rnd.uniform(0.6, 1.0) * C['tip']), (0.07, rnd.uniform(0.25, 0.65) * C['tip']))):
            dd = C['arm'] - 0.1
            mb.box((n_[0] * dd + t_[0] * off, n_[1] * dd + t_[1] * off, C['top'] + h / 2), (0.16, 0.12, h), stone,
                   rotz=a, skip=('bottom',))
    mb.cylinder((0, 0), 0.06, C['top'], C['top'] + 0.1, 'metal_dark', seg=8)          # the jet's nozzle
    sp = MeshBuilder('lm_fountain_spray')
    sp.xf = mb.xf
    sp.cylinder((0, 0), 0.12, C['top'] + 0.08, C['top'] + 2.3, 'water_spray', seg=12, r1=0.04)   # the central jet
    # falling back over the column, round the island into the pool
    sp.cylinder((0, 0), FOUNTAIN_CURTAIN, water - 0.02, C['top'] + 0.45, 'water_spray', seg=24, r1=0.2, cap_top=False)
    return [mb, sp]


# ============================================================================= 광복관 (법과대학)
# 1997's 광복관 was neither the red-brick block the generic builder made of it nor today's six-storey granite hall (its
# 2000s rebuilding, reference/학교연혁_광복관.jpg).  The 1990 and 1995 campus maps (reference/1990_캠퍼스_지도.png and
# 1995_캠퍼스_지도.jpg, no. 7) draw an L of three storeys under a hipped roof, the long south front in rows of square
# windows; the 1995 aerial photo (reference/1995_캠퍼스_항공사진_남쪽에서.jpg) shows it pale behind the library under a grey
# hipped roof, a higher block where the two arms meet.  The 1996 graduation-album
# photos of 경영학과 and 법학과 on its front steps (2022 재상봉 기념문집 pp. 194-195; reference/고증.md) give the
# front: speckled grey granite between flat granite pilasters, the main floor raised over a half-sunk basement with
# barred windows, three bays of bronze-framed glass doors and screens between the pilasters, a black lantern on each,
# barred windows beside them, and a broad granite flight of ten or eleven risers the width of the three bays with
# stainless steel handrails, a band of square lattice panels on the basement wall either side.
# Its plan and heights are the 1997-07-28 scans' (tools/kwangbok97.py plan, reference/고증/3.9 「1997년의 평면과 지붕」):
# a south wing 10.8 m deep with a deeper hipped head at its west end, a north wing 10.4 m wide along the yard's east
# side with a head out into the yard at its north end, all under hipped roofs on one eaves line three storeys over the
# yard, and where the wings meet a flat-roofed block a storey higher; in the yard, against the south wing, a low
# flat-roofed annex.  The yard stands at the main floor, the forecourt before the south front a flight below it.
KB = dict(fh=3.7, bay=4.25,
          # the north wing's east wall in law.jpg (camera fitted, tools/photofit/r96/law.json): ten bays of three lights
          grid_bay=3.85, grid=dict(pier=0.9, ww=0.62, sill=1.15, head=0.7))


def kwangbok():
    b = bld(468614722)
    pl = b['plan']
    o = Vector(pl['o'])
    a0 = math.radians(pl['ang'])
    tS = Vector((math.cos(a0), math.sin(a0)))          # along the south front (east-south-east)
    tN = Vector((-tS.y, tS.x))                          # into the yard (north-north-east)
    U = lambda u, v: o + tS * u + tN * v
    mb = MeshBuilder('lm_kwangbok')
    F = KB['fh']
    zm = pl['floor']
    zS, zT = zm + 3 * F, pl['tower']
    W = pl['walls']
    WALL, PIL = 'granite_light', 'stone_granite'

    def lantern(P, s, z, ang):
        c = Vector(P(s, z, 0.44))
        mb.box((c.x, c.y, z), (0.24, 0.24, 0.38), 'globe', rotz=ang)
        for dz in (-0.21, 0.22):
            mb.box((c.x, c.y, z + dz), (0.32, 0.32, 0.07), 'metal_dark', rotz=ang)
        mb.box((c.x, c.y, z + 0.32), (0.1, 0.1, 0.14), 'metal_dark', rotz=ang)
        k = Vector(P(s, z + 0.12, 0.3))
        mb.box((k.x, k.y, z + 0.12), (0.05, 0.3, 0.05), 'metal_dark', rotz=ang)

    def facade(a, b_, ztop, z_from=None, door=None, bars=False, grid=False, blank=False):
        """one wall a -> b (the hall on its left); door: the door's middle along it.  grid: the concrete frame of the
        north wing's east wall, blank: its north end (law.jpg of the school's 1996 site, reference/고증/3.9 「긴 면」)"""
        P, L, t, n = edge_P(a, b_)
        ang = math.atan2(t.y, t.x)
        nb = max(1, int(round(L / (KB['grid_bay'] if grid else KB['bay']))))
        bw = L / nb
        z_lo = zm if z_from is None else z_from
        k0 = max(0, min(nb - 3, int(round(door / bw - 1.5)))) if door is not None else -9
        if z_from is None:
            # the basement storey: granite down into the ground, a pale water table, low barred windows clear of it
            flat_wall(mb, P, 0, L, zm - 5.0, zm - 0.3, PIL)
            bar(mb, P, 0, zm - 0.15, L, zm - 0.15, 0.3, 0.0, 0.08, 'stone_trim', ends=True)
            for k in range(nb):
                sc = (k + 0.5) * bw
                if door is not None and k0 - 2 <= k <= k0 + 4:
                    continue
                w = bw * 0.46
                if max(ground(*P(sc + u, 0, 1.0)[:2]) for u in (-w / 2, w / 2)) > zm - 1.6:
                    continue
                zb0, zb1 = zm - 1.45, zm - 0.55
                mb.quad(P(sc - w / 2, zb0, 0.01), P(sc + w / 2, zb0, 0.01), P(sc + w / 2, zb1, 0.01), P(sc - w / 2, zb1, 0.01), 'glass')
                for j in range(1, 9):
                    s = sc - w / 2 + w * j / 9
                    bar(mb, P, s, zb0, s, zb1, 0.025, 0.02, 0.05, 'metal_dark')
            if door is not None:
                # square lattice panels on the basement wall either side of the flight
                for s0_, s1_ in ((max(0.0, (k0 - 2) * bw), k0 * bw - 0.2), ((k0 + 3) * bw + 0.2, min(L, (k0 + 5) * bw))):
                    za, zb = zm - 1.15, zm - 0.35
                    m = max(1, int((s1_ - s0_) / 0.4))
                    for j in range(m + 1):
                        s = s0_ + (s1_ - s0_) * j / m
                        bar(mb, P, s, za, s, zb, 0.06, 0.0, 0.05, 'stone_trim')
                    for z in (za, (za + zb) / 2, zb):
                        bar(mb, P, s0_, z, s1_, z, 0.06, 0.0, 0.05, 'stone_trim')
        nfl = int(round((ztop - z_lo) / F - 0.2))
        if blank:
            # a plain rendered end wall, no window in it
            flat_wall(mb, P, 0, L, z_lo, ztop, 'concrete')
            bar(mb, P, 0, ztop - 0.22, L, ztop - 0.22, 0.44, 0.0, 0.34, 'stone_trim', ends=True)
            return
        if grid:
            # a concrete frame: per bay three narrow lights between a broad pier at each bay line, slender fins between
            # the lights running on through the panelled band under them, ledges at the sills, heads and mid-band, a
            # downpipe at every other pier (the photo shows one at the corner)
            G = KB['grid']
            pier = G['pier']
            for f in range(nfl):
                zf = z_lo + f * F
                for k in range(nb):
                    s0, s1 = k * bw, (k + 1) * bw
                    sa, sb = s0 + pier / 2, s1 - pier / 2
                    flat_wall(mb, P, s0, sa, zf, zf + F, 'concrete_warm')
                    flat_wall(mb, P, sb, s1, zf, zf + F, 'concrete_warm')
                    window_grid(mb, P, L, zf, 1, F, (sb - sa) / 3, 'concrete_warm', ww=G['ww'], sill=G['sill'],
                                head=G['head'], depth=0.2, frame='frame_dark', mull=0, s_start=sa, s_end=sb)
                    for j in (1, 2):
                        s = sa + (sb - sa) * j / 3
                        bar(mb, P, s, zf, s, zf + F, 0.14, 0.0, 0.07, 'stone_trim')
                for z in (zf + G['sill'], zf + F - G['head'], zf + (G['sill'] - G['head']) / 2):
                    if z > z_lo + 0.3:
                        bar(mb, P, 0, z, L, z, 0.12, 0.0, 0.09, 'stone_trim')
            for k in range(nb + 1):
                s = min(max(k * bw, 0.2), L - 0.2)
                bar(mb, P, s, z_lo, s, ztop - 0.3, 0.4, 0.0, 0.14, 'stone_trim', ends=True)
                if k % 2 == 0:
                    sp = min(max(k * bw, 0.35), L - 0.35)
                    bar(mb, P, sp, z_lo, sp, ztop - 0.3, 0.1, 0.16, 0.26, 'metal_dark', ends=True)
            bar(mb, P, 0, ztop - 0.22, L, ztop - 0.22, 0.44, 0.0, 0.34, 'stone_trim', ends=True)
            return
        for f in range(nfl):
            zf = z_lo + f * F
            for k in range(nb):
                s0, s1 = k * bw, (k + 1) * bw
                if f == 0 and k0 <= k < k0 + 3:
                    continue
                window_grid(mb, P, L, zf, 1, F, bw, WALL, ww=0.6, sill=0.95, head=0.75, depth=0.22, frame='frame_dark',
                            mull=2, s_start=s0, s_end=s1)
                if bars and f == 0 and z_from is None:
                    w = bw * 0.6
                    for j in range(1, 14):
                        s = s0 + (bw - w) / 2 + w * j / 14
                        bar(mb, P, s, zf + 0.95, s, zf + F - 0.75, 0.025, 0.02, 0.05, 'metal_dark')
        if door is not None:
            for k in range(k0, k0 + 3):
                s0, s1 = k * bw, (k + 1) * bw
                o0, o1, zo = s0 + 0.42, s1 - 0.42, zm + 3.3
                flat_wall(mb, P, s0, o0, zm, zm + F, WALL)
                flat_wall(mb, P, o1, s1, zm, zm + F, WALL)
                flat_wall(mb, P, o0, o1, zo, zm + F, WALL)
                mb.quad(P(o1, zo, 0), P(o0, zo, 0), P(o0, zo, -0.4), P(o1, zo, -0.4), PIL)
                mb.quad(P(o0, zm, -0.4), P(o0, zo, -0.4), P(o0, zo, 0), P(o0, zm, 0), PIL)
                mb.quad(P(o1, zm, 0), P(o1, zo, 0), P(o1, zo, -0.4), P(o1, zm, -0.4), PIL)
                shopfront(mb, P, o0, o1, zm, zo, -0.4, bays=3, door_h=2.45, frame='panel_bronze')
                vestibule(mb, P, o0, o1, zm, zo, -0.42, 4.5, lights=2)
            for k in range(k0, k0 + 4):
                lantern(P, k * bw, zm + 2.75, ang)
        # flat granite pilasters at the bay lines, a cornice under the eaves
        for k in range(nb + 1):
            s = min(max(k * bw, 0.35), L - 0.35)
            bar(mb, P, s, (zm - 0.3) if z_from is None else z_from, s, ztop - 0.3, 0.7, 0.0, 0.2, PIL, ends=True)
        bar(mb, P, 0, ztop - 0.22, L, ztop - 0.22, 0.44, 0.0, 0.34, 'stone_trim', ends=True)
        if door is not None:
            # the flight: from the landing in front of the glass down to the forecourt, stainless rails both sides
            sc = (k0 + 1.5) * bw
            o_ = P(sc, zm, 0)
            mb.xf = Matrix.Translation(Vector(o_)) @ Matrix.Rotation(ang, 4, 'Z')
            # (the landing stands 1.6 m over the forecourt beside it: low granite walls along its sides and the flight's,
            # so that nobody steps off; the 1996 photo shows the flight and its rails, not the landing's sides)
            stair_flight(mb, 0.0, 0.0, 3 * bw - 0.3, 0.0, mat='stone_step', landing=2.4, tread=0.33, flare=0.0, rail=True,
                         rail_mat='frame_silver', gfn=local_ground(mb), maxrise=0.165, cheek=0.3, cheek_mat=PIL)
            mb.xf = Matrix.Identity(4)

    hw, so, no, hn, tw = W['head_w'], W['south'], W['north'], W['head_n'], W['tower']
    # the walls, round the outline with the hall on the left (tools/kwangbok97.py KB_OUTLINE_UV)
    facade(U(hw[0], hw[2]), U(so[1], so[2]), zS, door=pl['door_u'] - hw[0], bars=True)     # the south front
    facade(U(so[1], so[2]), U(so[1], tw[2]), zS)
    facade(U(so[1], tw[2]), U(tw[1], tw[2]), zT)                                           # the corner block, from the ground
    facade(U(tw[1], tw[2]), U(tw[1], tw[3]), zT)
    facade(U(tw[1], tw[3]), U(no[1], tw[3]), zT)
    facade(U(no[1], tw[3]), U(no[1], no[3]), zS, grid=True)                                # the north wing's east wall
    facade(U(no[1], no[3]), U(no[0], no[3]), zS, blank=True)                               # its north end
    facade(U(no[0], no[3]), U(hn[0], hn[3]), zS)                                           # the north head's
    facade(U(hn[0], hn[3]), U(hn[0], hn[2]), zS)
    facade(U(hn[0], hn[2]), U(no[0], hn[2]), zS)
    facade(U(no[0], hn[2]), U(no[0], so[3]), zS)                                           # the yard's east side
    facade(U(no[0], so[3]), U(hw[1], so[3]), zS)                                           # the yard's south side
    facade(U(hw[1], so[3]), U(hw[1], hw[3]), zS)
    facade(U(hw[1], hw[3]), U(hw[0], hw[3]), zS)
    facade(U(hw[0], hw[3]), U(hw[0], hw[2]), zS)                                           # the west end
    # (the corner block over the wings' roofs)
    facade(U(tw[0], tw[3]), U(tw[0], tw[2]), zT, z_from=zS)
    facade(U(tw[0], tw[2]), U(so[1], tw[2]), zT, z_from=zS)
    facade(U(no[1], tw[3]), U(tw[0], tw[3]), zT, z_from=zS)
    q = [tuple(U(tw[0], tw[2])), tuple(U(tw[1], tw[2])), tuple(U(tw[1], tw[3])), tuple(U(tw[0], tw[3]))]
    mb.face([(p[0], p[1], zT - 0.55) for p in q], 'roof_flat')
    c = U((tw[0] + tw[1]) / 2 - 2.0, (tw[2] + tw[3]) / 2 + 1.5)                             # a chimney on it
    mb.box((c.x, c.y, zT + 0.9), (1.1, 0.8, 2.6), PIL, rotz=a0)
    # hipped grey roofs on one eaves line, soffits under the eaves
    for (u0, u1, v0, v1), rise in (((hw[0], hw[1], hw[2], hw[3]), 2.5), ((hw[1] - 3.8, so[1], so[2], so[3]), 2.7),
                                   ((no[0], no[1], tw[2] + 2.0, no[3]), 2.9), ((hn[0], hn[1] + 3.5, hn[2], hn[3]), 2.3)):
        poly = [tuple(U(u0, v0)), tuple(U(u1, v0)), tuple(U(u1, v1)), tuple(U(u0, v1))]
        hip_roof(mb, poly, zS, rise, 'roof_slate', eave=0.55)
        mb.face([(p[0], p[1], zS) for p in offset_poly(poly, 0.55)][::-1], 'stone_trim')
    # the low annex in the yard: one storey of the same granite, a flat roof behind a low parapet
    ax = pl['annex']
    zy, za = pl['yard'], pl['annex_top']
    for a_, b_ in ((U(ax[1], ax[2]), U(ax[1], ax[3])), (U(ax[1], ax[3]), U(ax[0], ax[3])), (U(ax[0], ax[3]), U(ax[0], ax[2]))):
        P, L, t, n = edge_P(a_, b_)
        nb = max(1, int(round(L / KB['bay'])))
        flat_wall(mb, P, 0, L, zy - 1.0, zy + 0.05, PIL)
        window_grid(mb, P, L, zy, 1, za - zy - 0.35, L / nb, WALL, ww=0.5, sill=0.95, head=0.5, depth=0.2, frame='frame_dark', mull=2)
        flat_wall(mb, P, 0, L, za - 0.35, za, WALL)
        bar(mb, P, 0, za - 0.1, L, za - 0.1, 0.2, 0.0, 0.12, 'stone_trim', ends=True)
    q = [tuple(U(ax[0], ax[2])), tuple(U(ax[1], ax[2])), tuple(U(ax[1], ax[3])), tuple(U(ax[0], ax[3]))]
    mb.face([(p[0], p[1], za - 0.3) for p in q], 'roof_flat')
    # the bank over the road west of the hall, behind the cars parked along its west edge: a deck over the grid's cells
    # kept at the road's level under them (tools/kwangbok97.py bank_deck, reference/고증/3.9 「서쪽 찻길 위 둑」)
    kd = CAMPUS.get('kb_bank', {}).get('deck')
    if not kd:
        return [mb]
    dk = MeshBuilder('lm_kwangbok_bank')
    for f in kd['f']:
        q = [tuple(kd['v'][i]) for i in f]
        dk.face(q, 'terrain_drape')
        WALK_FACES.append(q)
    return [mb, dk]


# ============================================================================= 연세한글탑 (1992)
def hangeul_tower():
    """연세한글탑 (1992, 전뢰진; granite) on the round paving south of 중앙도서관, where it stood until the 백양로
    rebuilding (tools/build_campus.py HANGEUL_TOWER, reference/고증/4.14): four legs on a cross plan, north and south
    an upright slab that runs out into a boot, east and west a sloping wing (the 人 seen from the gate), and on them a
    barrel on its side with a bore through it (the 원 of 천 · 지 · 인), grooves and 자모 strokes round its belt.  Local
    +x looks at 백양로 (the bore's way, the roadview of 2010 and 2011: seen straight through from azimuth 107), -y at
    the eagle and the gate: 「연세한글탑」 is cut in that leg's face (han.jpg of the school's 1996 site, the unveiling
    photographs of 1992), a framed panel high on the east leg's south flank.  The dark plate low on the north leg's
    east flank is from the roadview.  Its top 7.2 m over the paving in the 1997 scans (four frames); the head 2.65 m
    across by the roadview, the legs' reach and profiles after photographs, an approximation.  It stands on its round
    stepped foot (the 「땅」, hangeul_base)."""
    T = CAMPUS.get('hangeul_tower')
    if not T:
        return []
    x, y = T['pos']
    k = T['h'] / 7.2
    base, top = hangeul_base(T.get('base'))
    mb = MeshBuilder('lm_hangeul_tower')
    mb.xf = local_frame(x, y, T['rot'], ground(x, y) if top is None else top)
    S = 'stone_granite'

    def out_face(pts, n, mat=S, **kw):
        """pts wound so that the face looks along n"""
        a, b, c = (Vector(p) for p in pts[:3])
        mb.face(pts if (b - a).cross(c - b).dot(Vector(n)) > 0 else pts[::-1], mat, **kw)

    w = 0.75 * k                                                                            # the slabs' half width
    mb.box((0, 0, 2.15 * k), (2 * w, 2 * w, 4.9 * k), S, skip=('bottom',))
    # a leg's outer line, (out, up).  North and south (the 1990s photographs from the south-south-east, the school's
    # 1996 photo han.jpg, 2022 after the move; reference/고증/4.14 「생김새와 방향」): an upright slab from the shoulder
    # down to 1.85 m (the joint under 「연세한글탑」), then the boot's rounded top running out to the toe's blunt end,
    # 1.4 m high at the end.  East and west, the 人 seen from the gate: the outer line slopes from the shoulder in a
    # concave sweep to the toe (the east flank in the photograph from the south-south-east), the boot bulging under it.
    prof_ns = [(3.0, -0.3), (3.0, 1.05), (2.9, 1.3), (2.65, 1.45), (2.2, 1.58), (1.7, 1.68), (1.3, 1.78), (1.12, 1.95),
               (1.08, 3.0), (1.05, 4.2), (0.9, 4.5), (0.6, 4.6)]
    prof_ew = [(2.95, -0.3), (2.95, 0.6), (2.9, 0.95), (2.75, 1.25), (2.45, 1.8), (2.05, 2.7), (1.55, 3.75), (1.2, 4.2),
               (0.85, 4.48), (0.6, 4.6)]
    for q in range(4):
        c_, s_ = math.cos(q * math.pi / 2), math.sin(q * math.pi / 2)
        W = lambda r, t, z: (r * k * c_ - t * s_, r * k * s_ + t * c_, z * k)
        prof = prof_ew if q % 2 == 0 else prof_ns
        for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
            for sg in (-1, 1):                                                              # the flanks, in level bands
                out_face([W(0.6, sg * w, z0), W(r0, sg * w, z0), W(r1, sg * w, z1), W(0.6, sg * w, z1)], (-sg * s_, sg * c_, 0))
            out_face([W(r0, -w, z0), W(r0, w, z0), W(r1, w, z1), W(r1, -w, z1)], (c_ * (z1 - z0), s_ * (z1 - z0), r0 - r1 + 1e-6))
    # the plate on the north leg's east flank
    mb.box((w + 0.02 * k, 1.5 * k, 0.8 * k), (0.05 * k, 0.8 * k, 0.55 * k), 'bronze', skip=('bottom',))
    # 「연세한글탑」 cut down the south slab's face over its joint (han.jpg, 1992 · 1990s photographs): one decal of the
    # incised letters (tools/make_textures.py hangeul_tower, the left half), 0.44 m wide, 2.1 - 4.2 m
    rz = lambda z: 1.12 + (1.05 - 1.12) * (z - 1.95) / (4.2 - 1.95)                      # the slab's face, out at height z
    zl, zh, hw = 2.1, 4.2, 0.22
    mb.face([(-hw * k, -(rz(zl) + 0.008) * k, zl * k), (hw * k, -(rz(zl) + 0.008) * k, zl * k),
             (hw * k, -(rz(zh) + 0.008) * k, zh * k), (-hw * k, -(rz(zh) + 0.008) * k, zh * k)],
            'hangeul_letters', uvs=[(0, 0), (0.5, 0), (0.5, 1), (0, 1)])
    # the framed panel high on the east leg's south flank (the photograph from the south-south-east; the right half)
    pr0, pr1, pz0, pz1, py = 0.95, 1.5, 2.75, 3.7, -(w + 0.006)
    mb.face([(pr0 * k, py, pz0 * k), (pr1 * k, py, pz0 * k), (pr1 * k, py, pz1 * k), (pr0 * k, py, pz1 * k)],
            'hangeul_letters', uvs=[(0.5, 0), (1, 0), (1, 0.3125), (0.5, 0.3125)])
    # the head: a barrel on its side, the bore along x
    zc, R0, hl, ri, n, ns = 5.875 * k, 1.325 * k, 0.95 * k, 0.58 * k, 24, 6
    Rs = lambda s: R0 * math.sqrt(1.0 - (0.6 * s / hl) ** 2)                                # 0.8 R0 at the ends
    P = lambda s, r, a: (s, r * math.cos(a), zc + r * math.sin(a))
    for i in range(n):
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        am = (a0 + a1) / 2
        rad = (0, math.cos(am), math.sin(am))
        for j in range(ns):
            s0, s1 = -hl + 2 * hl * j / ns, -hl + 2 * hl * (j + 1) / ns
            out_face([P(s0, Rs(s0), a0), P(s1, Rs(s1), a0), P(s1, Rs(s1), a1), P(s0, Rs(s0), a1)], rad, smooth='ht_head')
        out_face([P(-hl, ri, a0), P(hl, ri, a0), P(hl, ri, a1), P(-hl, ri, a1)], tuple(-v for v in rad), smooth='ht_bore')
        for sg in (-1, 1):
            out_face([P(sg * hl, ri, a0), P(sg * hl, Rs(hl), a0), P(sg * hl, Rs(hl), a1), P(sg * hl, ri, a1)], (sg, 0, 0))
    # the grooves round the head's middle belt, north and south alike (han.jpg; the 1992 · 1990s photographs; 2022):
    # three running the barrel's length at 40, 8 and -35 degrees over level, upright ones across the belt at five
    # places, two with a short stroke off them (the 자모: ㅏ, ㅓ); an approximation of the pattern
    e, gw = 0.006 * k, 0.016 * k

    def groove_s(a_, s0, s1, m=8):                       # along the barrel at angle a_
        da = gw / R0
        for i in range(m):
            sa, sb = s0 + (s1 - s0) * i / m, s0 + (s1 - s0) * (i + 1) / m
            out_face([P(sa, Rs(sa) + e, a_ - da), P(sb, Rs(sb) + e, a_ - da), P(sb, Rs(sb) + e, a_ + da),
                      P(sa, Rs(sa) + e, a_ + da)], (0, math.cos(a_), math.sin(a_)), mat='stone_haetae')

    def groove_a(s_, a0_, a1_, m=6):                     # round the barrel at s_
        for i in range(m):
            aa, ab = a0_ + (a1_ - a0_) * i / m, a0_ + (a1_ - a0_) * (i + 1) / m
            r_ = Rs(s_) + e
            out_face([P(s_ - gw, r_, aa), P(s_ + gw, r_, aa), P(s_ + gw, r_, ab), P(s_ - gw, r_, ab)],
                     (0, math.cos((aa + ab) / 2), math.sin((aa + ab) / 2)), mat='stone_haetae')

    th_top, th_mid, th_bot = (math.radians(d) for d in (40, 8, -35))
    for side in (lambda th: math.pi - th, lambda th: th):                          # south, north
        for th in (th_top, th_mid, th_bot):
            groove_s(side(th), -hl * 0.97, hl * 0.97)
        for f, (t0, t1) in ((-0.78, (th_bot, th_top)), (-0.42, (th_mid, th_top)), (-0.05, (th_bot, th_top)),
                            (0.33, (th_bot, th_top)), (0.7, (th_bot, th_mid))):
            groove_a(f * hl, side(t0), side(t1))
        groove_s(side(math.radians(24)), -0.78 * hl, -0.78 * hl + 0.14 * k, m=2)      # ㅏ
        groove_s(side(math.radians(-14)), 0.33 * hl - 0.14 * k, 0.33 * hl, m=2)       # ㅓ
    return [mb] + base


def hangeul_base(B, seg=120):
    """연세한글탑's round stepped foot (tools/build_campus.py HANGEUL_TOWER base, reference/고증/4.14): a level top of
    small paving blocks and granite steps round it, n tiers of circles inside the outline (centre c, radius r) that
    all touch it at azimuth az (the library's side): tier m from the top is r - (n - m) d across, its centre (n - m) d
    from c towards az, its tread rise m down from the top (top = the ground at c + up).  The steps are widest on the
    south and come to nothing at the north; where the ground is over a tier it goes down into it (a skirt under the
    lowest one).  foot: the ground round it as the scans have it, over the 5 m grid's (hangeul_foot).  Walked on: the
    top and one ramp through the nosings.  Returns ([meshes], the top's height)."""
    if not B:
        return [], None
    cx, cy = B['c']
    R, n, rise, d = B['r'], B['n'], B['rise'], B['d']
    top = ground(cx, cy) + B['up']
    a = math.radians(90.0 - B['az'])
    ux, uy = math.cos(a), math.sin(a)
    zb = top - n * rise - 0.8                                  # the skirt's foot: under the lowest ground round it

    def ring(m):                                               # tier m (0 = the top): its edge, from the touching point on
        s, rr = (n - m) * d, R - (n - m) * d
        return [(cx + s * ux + rr * math.cos(a + 2 * math.pi * i / seg), cy + s * uy + rr * math.sin(a + 2 * math.pi * i / seg))
                for i in range(seg)]

    rings = [ring(m) for m in range(n + 1)]
    zs = [top - m * rise for m in range(n + 1)]
    mb = MeshBuilder('lm_hangeul_base')
    c0 = (cx + n * d * ux, cy + n * d * uy)
    for i in range(seg):                                       # the top: small blocks
        j = (i + 1) % seg
        p, q = rings[0][i], rings[0][j]
        mb.face([(c0[0], c0[1], top), (p[0], p[1], top), (q[0], q[1], top)], 'pavers')
    for m in range(n + 1):
        lo = zs[m + 1] if m < n else zb
        for i in range(seg):
            j = (i + 1) % seg
            p, q = rings[m][i], rings[m][j]
            mb.face([(p[0], p[1], lo), (q[0], q[1], lo), (q[0], q[1], zs[m]), (p[0], p[1], zs[m])], 'stone_step')   # riser
            if m:
                pi_, qi = rings[m - 1][i], rings[m - 1][j]
                if math.hypot(p[0] - pi_[0], p[1] - pi_[1]) + math.hypot(q[0] - qi[0], q[1] - qi[1]) > 0.01:
                    mb.face([(p[0], p[1], zs[m]), (q[0], q[1], zs[m]), (qi[0], qi[1], zs[m]), (pi_[0], pi_[1], zs[m])], 'stone_step')
    for i in range(seg):
        j = (i + 1) % seg
        p, q = rings[0][i], rings[0][j]
        WALK_FACES.append([(c0[0], c0[1], top), (p[0], p[1], top), (q[0], q[1], top)])
        P, Q = rings[n][i], rings[n][j]
        if math.hypot(P[0] - p[0], P[1] - p[1]) > 0.05:          # (at the touching point the steps are one upright face)
            WALK_FACES.append([(p[0], p[1], top), (P[0], P[1], zs[n]), (Q[0], Q[1], zs[n]), (q[0], q[1], top)])
    if B.get('foot'):
        hangeul_foot(mb, B['foot'], (cx, cy), R, a, seg, rings, top, rise, n)
    return [mb], top


def hangeul_foot(mb, F, c, R, a, seg, rings, top, rise, n):
    """The ground round 연세한글탑's foot (reference/고증/4.14 「둥근 계단 단」): the scans have the rim of the paving
    0 - 0.64 m under the top by azimuth (F az / drop; None: the bed as it is), 0.3 - 0.45 m over the 5 m grid's ground,
    which cannot carry it.  A band in the ground's own material (the splat paints it): at the rim's height from the
    lowest tier still over it out to F flat m past the outline, then down to the ground by F out m; the tiers under it
    go into it.  Where the scans give no height it comes down to the ground over the listed azimuths.  Walked on."""
    cx, cy = c
    AZ, DR = F['az'], F['drop']

    def height(az, g):                                         # the band's height at the outline, None: none there
        az = (az + 180.0 - AZ[0]) % 360.0 - 180.0 + AZ[0]      # into the list's range when it can be
        if az < AZ[0] or az > AZ[-1]:
            return None
        k = max(i for i in range(len(AZ) - 1) if AZ[i] <= az)
        w = (az - AZ[k]) / (AZ[k + 1] - AZ[k])
        d0, d1 = DR[k], DR[k + 1]
        if d0 is None and d1 is None:
            return None
        if d0 is None or d1 is None:                           # towards the game's ground: the rise over it fades
            rs = top - (d1 if d0 is None else d0) - g
            return g + rs * (w if d0 is None else 1.0 - w)
        return top - (d0 * (1.0 - w) + d1 * w)

    cols = []
    for i in range(seg):
        ang = a + 2 * math.pi * i / seg
        ux, uy = math.cos(ang), math.sin(ang)
        ex, ey = cx + R * ux, cy + R * uy
        h = height((90.0 - math.degrees(ang)) % 360.0, ground_top(ex, ey))
        if h is None or h < ground_top(ex, ey) + 0.03:
            cols.append(None)
            continue
        k = max(0, min(n, math.ceil((top - h) / rise - 1e-6) - 1))        # the lowest tier seen over the band
        fx, fy = cx + (R + F['flat']) * ux, cy + (R + F['flat']) * uy
        ox, oy = cx + (R + F['out']) * ux, cy + (R + F['out']) * uy
        cols.append((k, h, (fx, fy, max(h, ground_top(fx, fy) + 0.02)), (ox, oy, ground_top(ox, oy) + 0.02)))
    # the inner edge at each point: the lowest tier seen there or beside it (under a tier seen on one side, not over
    # it), so that the strips on both sides of a point share it and no gap opens where the tier changes
    kv = [None if cols[i] is None else min(cols[m][0] for m in ((i - 1) % seg, i, (i + 1) % seg) if cols[m] is not None)
          for i in range(seg)]
    for i in range(seg):
        j = (i + 1) % seg
        if cols[i] is None or cols[j] is None:
            continue
        Ei, Ej = rings[kv[i]][i], rings[kv[j]][j]
        for q in ([(Ei[0], Ei[1], cols[i][1]), (Ej[0], Ej[1], cols[j][1]), cols[j][2], cols[i][2]],
                  [cols[i][2], cols[j][2], cols[j][3], cols[i][3]]):
            oface(mb, q, 'terrain_drape', (0, 0, 1))
            WALK_FACES.append(q)
