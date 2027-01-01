"""Hand-modelled 1997 landmarks.  Every builder returns a list of MeshBuilders in
world coordinates (local frames are applied through MeshBuilder.xf)."""
import math, random
from mathutils import Vector, Matrix
import common
from common import MeshBuilder, ground, ground_top, ground_drawn, min_area_rect, local_frame, offset_poly, poly_area, CAMPUS, _odz, DATUM
import generic

rnd = random.Random(97)


def bld(id_):
    return next(b for b in CAMPUS['buildings'] if b['id'] == id_)


def frame_for(b, front_dir, z=None):
    """OBB frame whose local -Y axis points along front_dir (world 2D)."""
    cx, cy, L, W, ang = min_area_rect([tuple(p) for p in b['footprint']])
    fy = Vector((math.sin(ang), -math.cos(ang)))
    if fy.dot(Vector(front_dir)) < 0:
        ang += math.pi
    return cx, cy, L, W, ang, (b['base'] if z is None else z)


# ----------------------------------------------------------------------------- shared pieces
def arch_points(s0, s1, zs, kind='round', seg=10):
    """Points of an arch from left springing to right springing (s, z)."""
    w = s1 - s0
    pts = []
    if kind == 'round':
        r = w / 2
        for i in range(seg + 1):
            a = math.pi - math.pi * i / seg
            pts.append((s0 + r + r * math.cos(a), zs + r * math.sin(a)))
    elif kind == 'segment':   # shallow segmental arch: rise a quarter of the span
        w = s1 - s0
        rise = w * 0.16
        r = (w * w / 4 + rise * rise) / (2 * rise)
        a0 = math.asin((w / 2) / r)
        for i in range(seg + 1):
            a = -a0 + 2 * a0 * i / seg
            pts.append((s0 + w / 2 + r * math.sin(a), zs + r * math.cos(a) - (r - rise)))
        pts.sort(key=lambda p: p[0])
        return pts
    elif kind == 'tudor':     # four-centred: tight arcs at the springings, then nearly straight to a low point
        a = w / 2
        r1, th = 0.36 * a, math.radians(66)
        na = max(3, seg // 3)
        left = [(s0 + r1 - r1 * math.cos(th * i / na), zs + r1 * math.sin(th * i / na)) for i in range(na + 1)]
        ex, ez = left[-1]
        apex = ez + (s0 + a - ex) / math.tan(th)
        nl_ = max(2, seg // 2 - na)
        for i in range(1, nl_ + 1):            # a slightly bellied line to the apex (a large-radius arc)
            t = i / nl_
            bell = 0.06 * a * math.sin(math.pi * t) * (1 - t)
            left.append((ex + (s0 + a - ex) * t, ez + (apex - ez) * t + bell))
        right = [(2 * (s0 + a) - s, z) for s, z in reversed(left[:-1])]
        return left + right
    else:   # pointed (equilateral gothic)
        r = w
        half = seg // 2
        for i in range(half + 1):          # left arc centred at s1
            a = math.pi - (math.pi / 3) * i / half
            pts.append((s1 + r * math.cos(a), zs + r * math.sin(a)))
        for i in range(1, half + 1):       # right arc centred at s0
            a = math.pi / 3 - (math.pi / 3) * i / half
            pts.append((s0 + r * math.cos(a), zs + r * math.sin(a)))
    return pts


def arch_fill(mb, P, s0, s1, zs, ztop, depth, mat, kind='round', seg=10, intrados_mat=None):
    """Fill the area between an arch and the horizontal line ztop over [s0,s1].
    P(s, z, d) -> local 3D point (d = offset along outward normal, negative = inward)."""
    pts = arch_points(s0, s1, zs, kind, seg)
    for i in range(len(pts) - 1):
        (sa, za), (sb, zb) = pts[i], pts[i + 1]
        mb.quad(P(sa, za, 0), P(sb, zb, 0), P(sb, ztop, 0), P(sa, ztop, 0), mat)                  # front
        mb.quad(P(sb, zb, -depth), P(sa, za, -depth), P(sa, ztop, -depth), P(sb, ztop, -depth), mat)  # back
        mb.quad(P(sb, zb, 0), P(sa, za, 0), P(sa, za, -depth), P(sb, zb, -depth), intrados_mat or mat)  # soffit


def edge_P(a, b, base_z=0.0):
    a, b = Vector((*a, 0)), Vector((*b, 0))
    t = (b - a)
    L = t.length
    t.normalize()
    n = Vector((t.y, -t.x, 0))

    def P(s, z, d=0.0):
        p = a + t * s + n * d
        return (p.x, p.y, base_z + z)
    return P, L, t, n


def rect(L, W):
    return [(-L / 2, -W / 2), (L / 2, -W / 2), (L / 2, W / 2), (-L / 2, W / 2)]


def flat_wall(mb, P, s0, s1, z0, z1, mat, d=0.0, **kw):
    mb.quad(P(s0, z0, d), P(s1, z0, d), P(s1, z1, d), P(s0, z1, d), mat, **kw)


def glass_run(mb, P, s0, s1, z0, z1, d, cuts, glass='glass', hall=None):
    """Glass over [s0, s1] x [z0, z1] at depth d of a wall P, one pane (a room or a hall seen through it, common.py
    pane_uv) between each two cuts (mullions), so that the rooms change behind a mullion, not in mid-pane."""
    edges = [s0] + [c for c in cuts if s0 + 0.3 < c < s1 - 0.3] + [s1]
    for a, b in zip(edges, edges[1:]):
        mb.quad(P(a, z0, d), P(b, z0, d), P(b, z1, d), P(a, z1, d), glass, panes=(1, 1) if hall is None else (1, 1, hall))


def pane_count(n, size, target):
    """How many panes of whole bays: n bays over size metres grouped into panes about target metres (dividing n)."""
    k = max(1, min(n, round(target * n / max(size, 1e-3))))
    while n % k:
        k -= 1
    return n // k


def window_grid(mb, P, L, z0, nfl, fh, bay, mat_wall, ww=0.6, sill=0.9, head=0.6, depth=0.25,
                glass='glass', frame='frame_dark', trim=None, mull=1, s_start=0.0, s_end=None, d=0.0, low=None):
    """Punched windows on an edge segment [s_start, s_end] (local wall plane offset d).  low(w0, w1): the lowest
    a window spanning [w0, w1] may start (something built in front of the wall below it), or None; a window left
    shorter than 0.6 m is plain wall."""
    s_end = L if s_end is None else s_end
    span = s_end - s_start
    nb = max(1, int(round(span / bay)))
    bw = span / nb
    for f in range(nfl):
        zf = z0 + f * fh
        for k in range(nb):
            s0 = s_start + k * bw
            s1 = s0 + bw
            w = bw * ww
            w0, w1 = s0 + (bw - w) / 2, s0 + (bw + w) / 2
            zs, zh = zf + sill, zf + fh - head
            Q = lambda s, z, dd=0.0: P(s, z, d + dd)
            zl = low(w0, w1) if low else None
            if zl is not None and zl > zs:
                if zh - zl < 0.6:
                    mb.quad(Q(s0, zf), Q(s1, zf), Q(s1, zf + fh), Q(s0, zf + fh), mat_wall)
                    continue
                zs = zl
            mb.quad(Q(s0, zf), Q(s1, zf), Q(s1, zs), Q(s0, zs), mat_wall)
            mb.quad(Q(s0, zh), Q(s1, zh), Q(s1, zf + fh), Q(s0, zf + fh), mat_wall)
            mb.quad(Q(s0, zs), Q(w0, zs), Q(w0, zh), Q(s0, zh), mat_wall)
            mb.quad(Q(w1, zs), Q(s1, zs), Q(s1, zh), Q(w1, zh), mat_wall)
            rv = trim or mat_wall
            mb.quad(Q(w0, zs), Q(w0, zs, -depth), Q(w1, zs, -depth), Q(w1, zs), rv)
            mb.quad(Q(w1, zh), Q(w1, zh, -depth), Q(w0, zh, -depth), Q(w0, zh), rv)
            mb.quad(Q(w0, zh), Q(w0, zh, -depth), Q(w0, zs, -depth), Q(w0, zs), rv)
            mb.quad(Q(w1, zs), Q(w1, zs, -depth), Q(w1, zh, -depth), Q(w1, zh), rv)
            mb.quad(Q(w0, zs, -depth), Q(w1, zs, -depth), Q(w1, zh, -depth), Q(w0, zh, -depth), glass)
            for m in range(mull):
                sm = w0 + (w1 - w0) * (m + 1) / (mull + 1)
                mb.quad(Q(sm - 0.04, zs, -depth + 0.06), Q(sm + 0.04, zs, -depth + 0.06),
                        Q(sm + 0.04, zh, -depth + 0.06), Q(sm - 0.04, zh, -depth + 0.06), frame)
            zt = zs + (zh - zs) * 0.7
            mb.quad(Q(w0, zt - 0.04, -depth + 0.06), Q(w1, zt - 0.04, -depth + 0.06),
                    Q(w1, zt + 0.04, -depth + 0.06), Q(w0, zt + 0.04, -depth + 0.06), frame)
            if trim:
                # protruding stone sill + hood moulding
                mb.quad(Q(w0 - 0.12, zs - 0.12, 0.1), Q(w1 + 0.12, zs - 0.12, 0.1), Q(w1 + 0.12, zs, 0.1), Q(w0 - 0.12, zs, 0.1), trim)
                mb.quad(Q(w0 - 0.12, zs, 0.1), Q(w1 + 0.12, zs, 0.1), Q(w1 + 0.12, zs, 0), Q(w0 - 0.12, zs, 0), trim)
                mb.quad(Q(w0 - 0.15, zh, 0.1), Q(w1 + 0.15, zh, 0.1), Q(w1 + 0.15, zh + 0.18, 0.1), Q(w0 - 0.15, zh + 0.18, 0.1), trim)
                mb.quad(Q(w0 - 0.15, zh + 0.18, 0.1), Q(w1 + 0.15, zh + 0.18, 0.1), Q(w1 + 0.15, zh + 0.18, 0), Q(w0 - 0.15, zh + 0.18, 0), trim)
                mb.quad(Q(w0 - 0.15, zh, 0), Q(w1 + 0.15, zh, 0), Q(w1 + 0.15, zh, 0.1), Q(w0 - 0.15, zh, 0.1), trim)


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


# ============================================================================= 백주년기념관
def circle_cross(c, r, p, q):
    """Where the segment p -> q (one end inside the circle (c, r), the other outside) crosses the circle."""
    p, q, c = Vector(p).to_2d(), Vector(q).to_2d(), Vector(c).to_2d()
    d = q - p
    f = p - c
    a, b, cc = d.dot(d), 2 * f.dot(d), f.dot(f) - r * r
    disc = math.sqrt(max(0.0, b * b - 4 * a * cc))
    ts = [u for u in ((-b - disc) / (2 * a), (-b + disc) / (2 * a)) if -1e-6 <= u <= 1 + 1e-6]
    return p + d * (ts[0] if ts else 0.5)


def inside_poly(pt, poly):
    x, y = pt
    ins = False
    for i in range(len(poly)):
        (x1, y1), (x2, y2) = poly[i], poly[i - 1]
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
            ins = not ins
    return ins


def seg_dist(pt, a, b):
    p, a, b = Vector(pt), Vector(a), Vector(b)
    ab = b - a
    u = max(0.0, min(1.0, (p - a).dot(ab) / max(ab.dot(ab), 1e-9)))
    return (p - (a + ab * u)).length


def planter(mb, poly, z0):
    """A raised granite planter of clipped box filling the polygon poly (2D, either winding) over the ground."""
    area = sum(poly[i - 1][0] * poly[i][1] - poly[i][0] * poly[i - 1][1] for i in range(len(poly))) / 2
    poly = [tuple(p) for p in (poly if area > 0 else poly[::-1])]
    zp = max(ground_top(*p) for p in poly) - z0 + 0.45
    mb.prism(poly, z0 - 1.0, z0 + zp, 'stone_granite')
    mb.face([(x, y, z0 + zp - 0.06) for x, y in poly], 'soil')
    edges = list(zip(poly, poly[1:] + poly[:1]))
    xs, ys = [p[0] for p in poly], [p[1] for p in poly]
    gx = min(xs) + 0.4
    while gx < max(xs):
        gy = min(ys) + 0.4
        while gy < max(ys):
            if inside_poly((gx, gy), poly) and min(seg_dist((gx, gy), a_, b_) for a_, b_ in edges) > 0.45:
                mb.sphere((gx, gy, z0 + zp + 0.25), 0.55, 'hedge_boxwood', seg=10, rings=7, sz=0.75)
            gy += 0.8
        gx += 0.8


def nw_lobby(mb, pts, nrm, z0, HP, pockets=(), top=None):
    """백주년기념관's low curved wall of glass round the drum's west foot (issues #32, #164), south of the museum's
    entrance in the 백양로 porch, along the line `pts` with outward normals `nrm` (an arc about the drum's centre running
    into a straight wall): the 1996 side photo of the entrance shows the big curved wall going down past the low wall
    to tall curved glass in dark upright mullions and a transom, under a band of white panels with a rough granite
    course, trees before it; today's photo of the 백양로 side the same curved row of glass by the porch.  The lobby
    behind it lit like the other halls' (window glass in hall mode, common.py pane_uv).  The sill clears the ground
    along the wall; in the outline's pockets outside it (pockets: polygons) raised granite planters of clipped box."""
    n = len(pts)
    off = lambda k, d: (pts[k].x + nrm[k].x * d, pts[k].y + nrm[k].y * d)
    gmax = max(ground_top(*off(k, 0.6)) for k in range(n))
    # the as-built 백양로 elevation (월간 건축문화 1988년 4월): the glass stands on the lobby floor (2.6 m over the hall's
    # datum) on a granite base, its head 0.9 m under the coping (reference/고증/3.4 「1988년 준공 도면」)
    zs = max(2.9, gmax - z0 + 0.2)                  # the glass's sill
    top = HP + 0.9 if top is None else top          # the white band's top (the coping)
    zh = top - 0.9                                  # its head
    ztr = zs + (zh - zs) * 0.62                     # the transom: tall lights below, short ones above
    zg0, zg1 = top - 0.5, top - 0.2                 # the rough granite course in the white band
    dg, df = -0.25, 0.05                            # the glass set back under the band
    W = 'stone_panel_white'
    for k in range(n - 1):
        A0, B0 = off(k, dg), off(k + 1, dg)
        # the glass, one lobby view per mullion bay; the white band and its granite course over it; the base below
        # (faces wound outward for the line running anticlockwise round the drum)
        mb.quad((*A0, z0 + zs), (*B0, z0 + zs), (*B0, z0 + zh), (*A0, z0 + zh), 'glass', panes=(1, 1, True))
        Af, Bf = off(k, df), off(k + 1, df)
        mb.quad((*Af, z0 + zh), (*Bf, z0 + zh), (*Bf, z0 + top), (*Af, z0 + top), W)
        mb.quad((*A0, z0 + zh), (*B0, z0 + zh), (*Bf, z0 + zh), (*Af, z0 + zh), W)               # the soffit
        mb.quad((*Af, z0 + top), (*Bf, z0 + top), (*off(k + 1, -0.1), z0 + top), (*off(k, -0.1), z0 + top), W)
        Ag, Bg = off(k, df + 0.07), off(k + 1, df + 0.07)
        mb.quad((*Ag, z0 + zg0), (*Bg, z0 + zg0), (*Bg, z0 + zg1), (*Ag, z0 + zg1), 'stone_granite')
        mb.quad((*Af, z0 + zg0), (*Bf, z0 + zg0), (*Bg, z0 + zg0), (*Ag, z0 + zg0), 'stone_granite')
        mb.quad((*Ag, z0 + zg1), (*Bg, z0 + zg1), (*Bf, z0 + zg1), (*Af, z0 + zg1), 'stone_granite')
        Ab, Bb = off(k, 0.2), off(k + 1, 0.2)
        mb.quad((*Ab, z0 - 0.5), (*Bb, z0 - 0.5), (*Bb, z0 + zs), (*Ab, z0 + zs), 'stone_granite')
        mb.quad((*Ab, z0 + zs), (*Bb, z0 + zs), (*B0, z0 + zs), (*A0, z0 + zs), 'stone_granite')
        # the frame: sill, transom and head rails in front of the glass
        for zz, w in ((zs + 0.05, 0.1), (ztr, 0.12), (zh - 0.05, 0.1)):
            A1, B1 = off(k, dg + 0.08), off(k + 1, dg + 0.08)
            mb.quad((*A1, z0 + zz - w / 2), (*B1, z0 + zz - w / 2), (*B1, z0 + zz + w / 2), (*A1, z0 + zz + w / 2), 'frame_dark')
            mb.quad((*A1, z0 + zz + w / 2), (*B1, z0 + zz + w / 2), (*B0, z0 + zz + w / 2), (*A0, z0 + zz + w / 2), 'frame_dark')
    for k in range(n):                              # the upright mullions on the bay lines
        p = Vector(off(k, dg + 0.05))
        tg = Vector((-nrm[k].y, nrm[k].x))
        if k in (0, n - 1):                         # the ends: the glass returns to the walls beside it
            e0, e1 = Vector(off(k, dg)), Vector(off(k, df + 0.07))
            if k:
                e0, e1 = e1, e0
            mb.quad((*e0, z0 + zs), (*e1, z0 + zs), (*e1, z0 + top), (*e0, z0 + top), W)
            continue
        mb.box((p.x, p.y, z0 + (zs + zh) / 2), (0.1, 0.16, zh - zs), 'frame_dark', rotz=math.atan2(tg.y, tg.x))
    for poly in pockets:
        planter(mb, poly, z0)


def drum_outline(c, r, arc=None, seg=192):
    """The drum's ring of radius r, angle increasing (like MeshBuilder.cylinder), with points at the ends of `arc`
    (a0, a1 in radians, a0 < a1) and, for each point, whether the segment from it to the next lies on that arc (where
    the drum's wall stops above the lobby glass at its foot: drum_band's `flat`)."""
    angs = [2 * math.pi * i / seg for i in range(seg)]
    if arc:
        a0, a1 = (a % (2 * math.pi) for a in arc)
        angs = sorted(set(round(a, 9) for a in angs + [a0, a1]))
    pts, on = [], []
    for k, a in enumerate(angs):
        pts.append(Vector((c[0] + r * math.cos(a), c[1] + r * math.sin(a))))
        if arc:
            m = (a + angs[(k + 1) % len(angs)] + (2 * math.pi if k == len(angs) - 1 else 0)) / 2
            on.append(a0 <= m % (2 * math.pi) <= a1 if a0 <= a1 else (m % (2 * math.pi) >= a0 or m % (2 * math.pi) <= a1))
        else:
            on.append(False)
    return pts, on


def drum_band(mb, pts, flat, za, zb, mat, zflat=None, tag=None):
    """Walls along the outline from za to zb; on the segments flagged in `flat` (drum_outline: from point i to the next)
    only from zflat up (the lobby glass under it)."""
    n = len(pts)
    per = sum((pts[(i + 1) % n] - pts[i]).length for i in range(n))
    u = 0.0
    for i in range(n):
        j = (i + 1) % n
        L = (pts[j] - pts[i]).length
        on_flat = flat[i]
        z1 = max(za, zflat) if (on_flat and zflat is not None) else za
        if z1 < zb:
            mb.face([(*pts[i], z1), (*pts[j], z1), (*pts[j], zb), (*pts[i], zb)], mat,
                    uvs=[(u, z1 + _odz(zb)), (u + L, z1 + _odz(zb)), (u + L, zb + _odz(zb)), (u, zb + _odz(zb))], smooth=tag)
        u += L
    return per


# 백주년기념관's drum (the concert hall, reference/고증.md 3.4, issue #101): a 34 m drum at the south of the hall, at the
# 백양로 face, from the 2011 roadview (its silhouette from nine panoramas along 백양로, every heading solved on
# 백주년기념관's north-west corner and the eagle / 활천대 pillars: (-8.8, -240.8) ± 1.6 m, d 35.7 ± 3.1 m; with d 34 m:
# (-9.2, -241.7), or (-7.0, -243.2) with that corner where Kakao's base map has it), the 1994 photo (the roof rim's line
# of centres, d 31 - 33 m) and the skyview's ring less its lean (-8, -244.6): (-8.6, -241.8) ± 1.2 m, 0.7 m out past the
# outline's face line (the roadview shows the face running smoothly into it).  North of it a flat-topped box (the 1994
# photo, the 2010 north road).  Heights: the 1997 scans (CENT_SEA below; photo A through PHOTO_A had the box's
# north-west corner 17.2 m over the hall's floor, the drum's rim 0.2 m higher, 18.4 - 18.9 m through the other
# refitted cameras).
# Moved with the hall (tools/build_campus.py BLD_MOVE, #162): 3.2 m out of the 백양로 face, where the 1997 vertical
# aerial photos have the hall (their drum's rim (-5.0, -242.8) ± (0.8, 0.7) from three frames, 1.0 m from this).
CENT_DRUM = dict(c=(-8.6 + 3.11, -241.8 - 0.73), r=17.0)
CENT_FACE_DRUM = 54.0             # where the box's 백양로 face meets the drum, m from the north-west corner (2011 roadview)
# The heights as the 1997-07-28 scans have them, 해발 (reference/고증/3.4 「북쪽 상자 · 원통 · 무대 탑의 높이와 모양」): the four
# frames (both flight lines) meet on the box's roof at 48.3 - 48.4 m over its whole north part (as the 2010 north road
# frame 1016786960 does from the paving at its foot), on the drum's rim at 50.0 m (its ring on the same circle in all
# four) and its roof inside at 49.3 - 49.6 m; photo A's 17.2 m (PHOTO_A's depth: the box 16.7 m and its coping, the
# drum 17.4 m) stood 3.3 m short.  centennial() takes them over the hall's floor 해발 (its base less its tilt)
CENT_SEA = dict(box=48.5, drum=50.0, drum_roof=49.4,
                rows=(35.5, 40.1, 44.7))      # (north_box's window rows' sills: the 2010 frame, 3.0 / 7.6 / 12.2 m over the paving)
# the stage house (the same scans, at their tops): a box over a lower body, both square to the hall's north-east face
# (bearing 143 deg along a; b across it, north-east), and a stair shaft at the box's south corner
CENT_STAGE97 = dict(c=(19.5, -209.9), bearing=143.0, upper=dict(a=(-5.75, 5.75), b=(-4.25, 4.25), top=56.0),
                    lower=dict(a=(-5.75, 5.75), b=(-12.5, 10.5), top=52.5), shaft=dict(c=(11.4, -223.3), w=2.5, top=56.2))
# the box's roof (the scans at 48.4 m): a round light well (its rim's ring, four frames within 0.3 m; the glass dome at
# its bottom some 4 m down) and two glazed strips, one along the 백양로 face and one square to it
CENT_WELL97 = dict(c=(3.9, -208.4), r=7.0)
CENT_SKY97 = [((-9.0, -200.4), (-11.4, -210.5)), ((-12.8, -217.8), (4.0, -223.2))]


def centennial():
    """The 1994 · 1997 aerial photos and the 2008 · 2010 · 2011 roadview (reference/고증.md 3.4): a stone drum (the
    concert hall) at the hall's south end, a flat-topped stone box over the north part, both about as high as the
    building's four storeys, a stage house standing over them north-east of the drum.  Light granite with incised
    horizontal courses.  The 백양로 face is the box's: flat, about 17 m, over a deep porch with the museum's glass entrance
    (museum_porch), running at its south end into the drum, round whose west foot a low wall of glass curves (nw_lobby); the north end has
    three rows of strip windows (north_box); the low block at the south-west corner (tools/build_campus.py CENT_BLOCK)
    stands before the drum's south-west quarter, and on the east the drum comes down to the ground."""
    b = bld(324328422)
    z0 = b['base']
    fp = [tuple(p) for p in b['footprint']]
    F = [Vector(p) for p in fp]
    mb = MeshBuilder('lm_centennial')
    HP = 7.0                                       # the old podium's height: joint bands, the lobby glass's band
    c, R = CENT_DRUM['c'], CENT_DRUM['r']
    sea0 = z0 - b.get('tilt', 0.0)                 # (the hall's floor 해발: the 1997 scans' heights over it)
    HB, HD = CENT_SEA['box'] - 0.5 - sea0, CENT_SEA['drum'] - sea0
    A_, B_ = F[3], F[4]                            # the 백양로 (west) face, north to south
    tw = (B_ - A_).normalized()
    nw = Vector((-tw.y, tw.x))                     # into the building
    # The porch under the box's face (2011 roadview: from 6.4 m south of the north-west corner, the white wall to 14.3 m,
    # glass to 29.3 m, a white cylinder, a low wall to 38.1 m; the recess 5 m deep; museum_porch)
    PD = 5.0
    HR = CAMPUS['centennial_terrace']['porch'] - z0 + 8.6   # keep the height of the glass above the porch floor
    X_n, X_s = A_ + tw * 6.4, A_ + tw * 38.1
    N1, N2 = X_n + nw * PD, X_s + nw * PD
    # the box: the outline north of the drum, its 백양로 face to where the drum meets it, then in under the drum and
    # across to the outline's east side (the outline's south-east vertices follow the drum's leaning roof ring in the
    # skyview, not its foot)
    sc_, dc_ = (Vector(c) - A_).dot(tw), (Vector(c) - A_).dot(nw)     # the drum's centre along / into the face
    J = A_ + tw * min(CENT_FACE_DRUM, sc_ - math.sqrt(max(R * R - dc_ * dc_, 0.0)) - 0.05)   # (where the ring crosses it)
    Jin = J + nw * 4.0
    box = [F[0], F[1], F[2], F[3], X_n, X_s, J, Jin] + F[10:]
    low = [F[0], F[1], F[2], F[3], X_n, N1, N2, X_s, J, Jin] + F[10:]          # below the porch's soffit
    nb = len(box)
    ground_walls = {2, 3, 5, 6, 7} | set(range(8, nb))                           # (0, 1: north_box; 4: over the porch)
    mb.prism(offset_poly([tuple(p) for p in low], 0.3), z0 - 4, z0 + 0.4, 'stone_granite', 'stone_granite')
    for i in range(2, nb):
        p, q = box[i], box[(i + 1) % nb]
        zb_ = HR if i == 4 else 0.4
        mb.face([(p.x, p.y, z0 + zb_), (q.x, q.y, z0 + zb_), (q.x, q.y, z0 + HB), (p.x, p.y, z0 + HB)], 'stone_ashlar')
        if i in ground_walls:
            d = (q - p).normalized()
            o = Vector((d.y, -d.x)) * 0.04
            for zz in (3.2, 6.0):
                mb.face([(*(p + o), z0 + zz), (*(q + o), z0 + zz), (*(q + o), z0 + zz + 0.14), (*(p + o), z0 + zz + 0.14)],
                        'concrete_dark')
    rim = [Vector(p) for p in offset_poly([tuple(p) for p in box], 0.12)]
    for i in range(2, nb):
        p, q = rim[i], rim[(i + 1) % nb]
        mb.quad((p.x, p.y, z0 + HB), (q.x, q.y, z0 + HB), (q.x, q.y, z0 + HB + 0.5), (p.x, p.y, z0 + HB + 0.5), 'stone_ashlar')
    mb.face([(p.x, p.y, z0 + HB + 0.5) for p in rim], 'roof_flat')
    # the low volume round the drum's west foot (tools/build_campus.py CENT_BLOCK, reference/고증.md 3.4 「낮은 몸체의
    # 윤곽」): from the hall's face an arc about the drum's centre, 2.1 m outside the drum, then a straight wall parallel
    # to the face down to the corner block; glass at its foot (nw_lobby), its flat roof at the band's top running in to
    # the drum
    K = CAMPUS.get('centennial_block')
    LT = K['h'] + 0.4 if K else HP + 0.9                                      # the low volume's coping (7.3 m)
    ring = lambda r, a: Vector((c[0] + r * math.cos(a), c[1] + r * math.sin(a)))
    a_w = a_k = None
    if K:
        c0, tf, tsd = Vector(K['corner']), Vector(K['t_front']), Vector(K['t_side'])
    if K and K.get('tier'):
        T_ = K['tier']
        Rt = T_['r']
        Jt = A_ + tw * T_['face_s']                                           # the arc's north end, on the face
        a_w = math.atan2(Jt.y - c[1], Jt.x - c[0])
        a_k = math.atan2(-nw.y, -nw.x)                                        # where it turns into the straight wall
        # the mullions: equal bays of 1.54 m along the arc and the straight wall, counted from the south end, whose bay
        # is 1.65 m (the as-built 백양로 elevation, 월간 건축문화 1988년 4월: sixteen mullions on this arc and line,
        # rms 0.04 m; reference/고증/3.4 「1988년 준공 도면」); the face cuts the last bay short (the glass runs on
        # into the porch under the box)
        Tk, Ws = ring(Rt, a_k), Vector(T_['south'])
        La, Ls = Rt * (a_k - a_w), (Ws - Tk).length
        marks, m_ = [0.0], 1.65
        while m_ < La + Ls - 0.3:
            marks.append(m_)
            m_ += 1.54
        marks.append(La + Ls)
        lp, ln = [], []
        for m_ in reversed(marks):                                            # north (the face) to south
            q_ = La + Ls - m_
            if q_ <= La:
                lp.append(ring(Rt, a_w + q_ / Rt))
                ln.append((lp[-1] - Vector(c)).normalized())
            else:
                lp.append(Tk + (Ws - Tk) * ((q_ - La) / Ls))
                ln.append(-nw)
        nw_lobby(mb, lp, ln, z0, HP, top=LT)
        # over the band the same face goes on up to the line of the front's taller part (LT2, 10.8 m): the 2008 · 2010
        # roadview from 백양로 (2381234, 1016785994) shows the white face between the dark line at the band's top (LT)
        # and the upper line standing free of the drum, its rounded north end flush with the band below, the porch's
        # shadow and the drum behind its top; the as-built 백양로 elevation draws that upper line on through to the
        # front's taller part (reference/고증/3.4 「로드뷰로 본 곡면 벽 위 띠」).  Along the straight wall's line it goes
        # on south over the corner block to the taller part, 1.7 m in from the block's west side (whose coping the 1997
        # and 1996 - 1999 frames read at 35.2 m)
        LT2 = max(K['tall'][2], LT) if K.get('tall') else LT
        W_ = 'stone_panel_white'
        Wt_ = Ws - tsd * (K['side'] - K['tall'][1]) if K.get('tall') else Ws  # where it meets the taller part
        up_p = lp + ([Wt_] if (Wt_ - Ws).length > 0.1 else [])
        up_n = ln + ([ln[-1]] if len(up_p) > len(lp) else [])
        zt = z0 + LT2 - 0.3                                                   # its roof, inside a 0.3 m parapet
        for k in range(len(up_p) - 1):
            A0, B0 = up_p[k] + up_n[k] * 0.05, up_p[k + 1] + up_n[k + 1] * 0.05
            Ai, Bi = up_p[k] - up_n[k] * 0.35, up_p[k + 1] - up_n[k + 1] * 0.35
            zb_ = LT if k < len(lp) - 1 else K['h'] + 0.4                      # (over the block: from its coping)
            mb.quad((*A0, z0 + zb_), (*B0, z0 + zb_), (*B0, z0 + LT2), (*A0, z0 + LT2), W_)
            mb.quad((*A0, z0 + LT2), (*B0, z0 + LT2), (*Bi, z0 + LT2), (*Ai, z0 + LT2), W_)   # its cap
            mb.quad((*Ai, z0 + LT2), (*Bi, z0 + LT2), (*Bi, zt), (*Ai, zt), W_)
            if k < len(lp) - 1:                                               # the dark line at the band's top
                Aj, Bj = up_p[k] + up_n[k] * 0.07, up_p[k + 1] + up_n[k + 1] * 0.07
                mb.quad((*Aj, z0 + LT), (*Bj, z0 + LT), (*Bj, z0 + LT + 0.08), (*Aj, z0 + LT + 0.08), 'concrete_dark')
                q0, q1 = up_p[k] - up_n[k] * 4.0, up_p[k + 1] - up_n[k + 1] * 4.0   # the roof, in under the drum's wall
                mb.quad((*Ai, zt), (*Bi, zt), (*q1, zt), (*q0, zt), 'roof_flat')
        if len(up_p) > len(lp):                                               # its roof over the block, in to the drum
            def to_drum(p):
                v_ = p - Vector(c)
                b_ = v_.dot(nw)
                return -b_ - math.sqrt(max(b_ * b_ - (v_.length_squared - R * R), 0.0))
            dr_ = max(to_drum(Ws), to_drum(Wt_)) + 1.0
            pa, pb = Ws + nw * 0.35, Wt_ + nw * 0.35
            mb.quad((*pa, zt), (*pb, zt), (*(Wt_ + nw * dr_), zt), (*(Ws + nw * dr_), zt), 'roof_flat')
        e0 = up_p[0] + up_n[0] * 0.05                                         # its north end against the hall's face
        e1 = up_p[0] - up_n[0] * 0.35
        mb.quad((*e1, z0 + LT), (*e0, z0 + LT), (*e0, z0 + LT2), (*e1, z0 + LT2), W_)
        if len(up_p) == len(lp):
            e0, e1 = lp[-1] + ln[-1] * 0.12, lp[-1] - ln[-1] * 4.0            # its south end, over the corner block
            mb.quad((e0.x, e0.y, z0 + K['h']), (e1.x, e1.y, z0 + K['h']), (e1.x, e1.y, zt), (e0.x, e0.y, zt), W_)
        LT = LT2 - 0.3                                                        # (the drum's wall from its roof up)
    # the drum, with incised horizontal joints, from the ground (inside the box and the block it is hidden), above the
    # lobby glass only from the glass's band up
    joints = [j for j in (3.2, 6.0, HP + 0.9, HP + 3.9, HP + 6.9, HP + 9.9, HP + 12.9) if j < HD - 1.5]
    o0, f0 = drum_outline(c, R, (a_w, a_k) if a_w is not None else None)
    oj, fj = drum_outline(c, R - 0.1, (a_w, a_k) if a_w is not None else None)
    z = z0 - 3.0
    tag = 'drum'
    for zj in joints + [HD - 1.2]:
        drum_band(mb, o0, f0, z, z0 + zj, 'stone_ashlar', zflat=z0 + LT, tag=tag)
        drum_band(mb, oj, fj, z0 + zj, z0 + zj + 0.12, 'concrete_dark', zflat=z0 + LT, tag=tag + 'j')
        z = z0 + zj + 0.12
    oc, fc = drum_outline(c, R + 0.3)
    drum_band(mb, oc, fc, z0 + HD - 1.2, z0 + HD, 'stone_ashlar', tag=tag + 'c')
    oi, _ = drum_outline(c, R - 0.5)
    zr = max(CENT_SEA['drum_roof'] - sea0, HB + 0.55)   # its roof inside the parapet (over the box's, which runs in under it)
    n_ = len(oc)
    for i in range(n_):
        j = (i + 1) % n_
        mb.quad((*oc[i], z0 + HD), (*oc[j], z0 + HD), (*oi[j], z0 + HD), (*oi[i], z0 + HD), 'stone_ashlar')
        mb.quad((*oi[j], z0 + HD), (*oi[j], z0 + zr), (*oi[i], z0 + zr), (*oi[i], z0 + HD), 'concrete')
    mb.face([(*p, z0 + zr) for p in oi], 'roof_flat')
    # the box's roof (CENT_WELL97, CENT_SKY97): the light well's ring and the glass dome in it, two low glazed strips
    zroof = HB + 0.5
    wc, wr = CENT_WELL97['c'], CENT_WELL97['r']
    mb.cylinder(wc, wr, z0 + zroof, z0 + zroof + 0.6, 'stone_ashlar', seg=48, cap_top=False)
    mb.cylinder(wc, wr - 0.5, z0 + zroof + 0.6, z0 + zroof, 'stone_ashlar', seg=48, cap_top=False)   # (its inner face)
    for k in range(48):                                                         # (the ring's top)
        a, a1 = 2 * math.pi * k / 48, 2 * math.pi * (k + 1) / 48
        mb.quad(*[(wc[0] + r_ * math.cos(t_), wc[1] + r_ * math.sin(t_), z0 + zroof + 0.6)
                  for r_, t_ in ((wr - 0.5, a), (wr, a), (wr, a1), (wr - 0.5, a1))], 'stone_ashlar')
    mb.cylinder(wc, wr - 0.5, z0 + zroof + 0.1, z0 + zroof + 1.2, 'glass_car', seg=24, r1=0.6, mat_cap='glass_car')
    for p, q in CENT_SKY97:
        p, q = Vector(p), Vector(q)
        d = (q - p).normalized()
        mb.box(((p.x + q.x) / 2, (p.y + q.y) / 2, z0 + zroof + 0.2), ((q - p).length, 0.8, 0.4), 'glass_car',
               rotz=math.atan2(d.y, d.x), skip=('bottom',))
    # stage house (CENT_STAGE97, the 1997 scans: the box 56.0 m and its lower body 52.5 m square to the north-east face,
    # the shaft 56.2 m; photo A x 1735 - 1910 and the 1994 photo had it standing over the drum's east half), plain
    # stone with a slot window
    S7 = CENT_STAGE97
    sh = MeshBuilder('lm_centennial_stage')
    sh.xf = local_frame(*S7['c'], math.radians(90.0 - S7['bearing']), z0)
    for part, cap in ((S7['lower'], 0.6), (S7['upper'], 0.9)):
        a0, a1 = part['a']
        b0, b1 = part['b']
        zt = part['top'] - sea0
        sh.box(((a0 + a1) / 2, (b0 + b1) / 2, (HB + zt) / 2), (a1 - a0, b1 - b0, zt - HB), 'stone_ashlar',
               mats={'top': 'roof_flat'}, skip=('bottom',))
        sh.box(((a0 + a1) / 2, (b0 + b1) / 2, zt + cap / 2 - 0.3), (a1 - a0 + 0.3, b1 - b0 + 0.3, cap), 'stone_ashlar',
               skip=('bottom',))
    zt = S7['upper']['top'] - sea0
    a0, a1 = S7['upper']['a']
    sh.face([(-3.0, S7['upper']['b'][1] + 0.03, zt - 3.0), (3.0, S7['upper']['b'][1] + 0.03, zt - 3.0),
             (3.0, S7['upper']['b'][1] + 0.03, zt - 1.8), (-3.0, S7['upper']['b'][1] + 0.03, zt - 1.8)][::-1], 'glass')
    sx = MeshBuilder('lm_centennial_shaft')
    sx.xf = local_frame(*S7['shaft']['c'], math.radians(90.0 - S7['bearing']), z0)
    w_ = S7['shaft']['w']
    sx.box((0, 0, (HB + S7['shaft']['top'] - sea0) / 2), (w_, w_, S7['shaft']['top'] - sea0 - HB), 'concrete',
           mats={'top': 'roof_flat'}, skip=('bottom',))
    out = [mb, sh, sx, museum_porch(tuple(X_n), tuple(X_s), z0, HR, PD),
           north_box(fp[0], fp[1], fp[2], z0, HB, rows=tuple(z - sea0 for z in CENT_SEA['rows']))] + centennial_terrace() + centennial_sw(z0)
    # the low front block before the podium's south-west corner (tools/build_campus.py CENT_BLOCK, issue #9)
    if K:
        bk = MeshBuilder('lm_centennial_block')
        Hb = K['h']

        def Q(e, a, z, out_f=0.0, out_s=0.0):
            # e along the front (east), a along the side (north), out_f out of the front (south), out_s out of the side
            p = c0 + tf * e + tsd * a - tsd * out_f - tf * out_s
            return (p.x, p.y, z0 + z)
        F, S = K['front'], K['side']
        e0, e1, he = K['entrance']
        d0, d1, hd = K['door'] or (S, S, 0.0)       # (no side door: the wall whole)
        PT = K.get('portal')
        if PT:
            # front face (south): the portal (2010-12 roadview 1016763194, 자료 R 100-1.jpg; tools/centsw97.py PORTAL):
            # a tall shallow opening up ten granite risers, lined with stone; at its west end the doors (a glass door
            # between wooden leaves, a transom) under a window band, at its east end two square piers
            dp, fl, ht = PT['depth'], PT['risers'] * PT['rise'], PT['top']
            zo = fl + ht
            bk.quad(Q(0, 0, -3), Q(e0, 0, -3), Q(e0, 0, Hb), Q(0, 0, Hb), 'stone_ashlar')
            bk.quad(Q(e1, 0, -3), Q(F, 0, -3), Q(F, 0, Hb), Q(e1, 0, Hb), 'stone_ashlar')
            bk.quad(Q(e0, 0, zo), Q(e1, 0, zo), Q(e1, 0, Hb), Q(e0, 0, Hb), 'stone_ashlar')
            bk.quad(Q(e0, 0, -3), Q(e1, 0, -3), Q(e1, 0, fl), Q(e0, 0, fl), 'stone_ashlar')
            bk.quad(Q(e0, dp, fl), Q(e1, dp, fl), Q(e1, dp, zo), Q(e0, dp, zo), 'stone_ashlar')        # its back
            bk.quad(Q(e1, 0, fl), Q(e1, dp, fl), Q(e1, dp, zo), Q(e1, 0, zo), 'stone_ashlar')
            bk.quad(Q(e0, dp, fl), Q(e0, 0, fl), Q(e0, 0, zo), Q(e0, dp, zo), 'stone_ashlar')
            bk.quad(Q(e0, 0, zo), Q(e0, dp, zo), Q(e1, dp, zo), Q(e1, 0, zo), 'stone_ashlar')          # its soffit
            bk.quad(Q(e0, 0, fl), Q(e1, 0, fl), Q(e1, dp, fl), Q(e0, dp, fl), 'stone_step')            # its floor
            d0_, d1_ = PT['doors']
            wd = (d1_ - d0_) / 3
            fb = dp - 0.04
            bk.quad(Q(d0_, fb, fl), Q(d0_ + wd, fb, fl), Q(d0_ + wd, fb, fl + PT['door_h']), Q(d0_, fb, fl + PT['door_h']), 'wood_dark')
            bk.quad(Q(d1_ - wd, fb, fl), Q(d1_, fb, fl), Q(d1_, fb, fl + PT['door_h']), Q(d1_ - wd, fb, fl + PT['door_h']), 'wood_dark')
            bk.quad(Q(d0_ + wd, fb, fl), Q(d1_ - wd, fb, fl), Q(d1_ - wd, fb, fl + PT['door_h']), Q(d0_ + wd, fb, fl + PT['door_h']), 'glass_door')
            bk.quad(Q(d0_, fb, fl + PT['door_h'] + 0.06), Q(d1_, fb, fl + PT['door_h'] + 0.06), Q(d1_, fb, fl + PT['transom']),
                    Q(d0_, fb, fl + PT['transom']), 'glass', panes=(3, 1, True))
            w0_, w1_ = PT['window']
            bk.quad(Q(d0_, fb, fl + w0_), Q(d1_, fb, fl + w0_), Q(d1_, fb, fl + w1_ - 0.05), Q(d0_, fb, fl + w1_ - 0.05), 'glass',
                    panes=(3, 1, True))
            for u0_, u1_ in ((d0_ - 0.08, d0_), (d1_, d1_ + 0.08), (d0_ + wd - 0.04, d0_ + wd + 0.04), (d1_ - wd - 0.04, d1_ - wd + 0.04)):
                bk.quad(Q(u0_, fb - 0.02, fl), Q(u1_, fb - 0.02, fl), Q(u1_, fb - 0.02, fl + PT['transom']),
                        Q(u0_, fb - 0.02, fl + PT['transom']), 'door_frame')
            for p0_, p1_ in PT['piers']:                                                  # the square piers
                pa_, pb_ = Q(p0_, dp - PT['pier_d'], 0), Q(p1_, dp, 0)          # (standing out of the back wall)
                bk.box(((pa_[0] + pb_[0]) / 2, (pa_[1] + pb_[1]) / 2, z0 + fl + ht / 2),
                       ((Vector(Q(p1_, 0, 0)[:2]) - Vector(Q(p0_, 0, 0)[:2])).length, PT['pier_d'], ht), 'stone_ashlar',
                       rotz=math.atan2(tf.y, tf.x), skip=('bottom',))
            # the flight: each tread a granite block, coped cheeks at its ends, walked as one ramp
            n_, r_, t_ = PT['risers'], PT['rise'], PT['tread']
            s0_, s1_ = PT['stairs']
            for k in range(1, n_ + 1):
                o1, o0 = (n_ - k + 1) * t_, (n_ - k) * t_ - (0.03 if k < n_ else 0.0)
                q_ = [Q(s0_, 0, k * r_, o1), Q(s1_, 0, k * r_, o1), Q(s1_, 0, k * r_, o0), Q(s0_, 0, k * r_, o0)]
                oface(bk, q_, 'stone_step', (0, 0, 1))
                oface(bk, [Q(s0_, 0, -0.6, o1), Q(s1_, 0, -0.6, o1), Q(s1_, 0, k * r_, o1), Q(s0_, 0, k * r_, o1)], 'stone_step',
                      (-tsd.x, -tsd.y, 0.0))
            L_ = n_ * t_
            for c0_, c1_ in ((s0_ - 0.3, s0_), (s1_, s1_ + 0.3)):
                for (oa, za), (ob, zb) in (((L_ + 0.1, 0.35), (0.0, fl + 0.35)),):
                    for e_a, e_b in ((c0_, c0_), (c1_, c1_)):
                        oface(bk, [Q(e_a, 0, -0.6, oa), Q(e_b, 0, -0.6, ob), Q(e_b, 0, zb, ob), Q(e_a, 0, za, oa)], 'stone_granite',
                              (tf.x * (-1 if e_a == c0_ else 1), tf.y * (-1 if e_a == c0_ else 1), 0.0))
                    oface(bk, [Q(c0_, 0, za, oa), Q(c1_, 0, za, oa), Q(c1_, 0, zb, ob), Q(c0_, 0, zb, ob)], 'stone_trim', (0, 0, 1))
                    oface(bk, [Q(c0_, 0, -0.6, oa), Q(c1_, 0, -0.6, oa), Q(c1_, 0, za, oa), Q(c0_, 0, za, oa)], 'stone_granite', (-tsd.x, -tsd.y, 0.0))
            # (through the nosings: a tread before the first riser to the top riser's nosing, then the top tread flat)
            WALK_FACES.append([Q(s0_, 0, 0.0, L_ + t_), Q(s1_, 0, 0.0, L_ + t_), Q(s1_, 0, fl, t_), Q(s0_, 0, fl, t_)])
            WALK_FACES.append([Q(s0_, 0, fl, t_ + 0.05), Q(s1_, 0, fl, t_ + 0.05), Q(s1_, dp, fl), Q(s0_, dp, fl)])
            hc_ = Vector(Q((s0_ + s1_) / 2, 0, 0)[:2])
            ENTRANCES.append(dict(o=[round(hc_.x, 2), round(hc_.y, 2)], u=[round(tf.x, 4), round(tf.y, 4)], v=[round(-tsd.x, 4), round(-tsd.y, 4)],
                                  hw=round((s1_ - s0_) / 2 + 0.6, 2), len=round(L_ + 0.8, 2)))
        else:
            # front face (south) with the wide dark entrance, recessed 2.5 m
            bk.quad(Q(0, 0, -3), Q(e0, 0, -3), Q(e0, 0, Hb), Q(0, 0, Hb), 'stone_ashlar')
            bk.quad(Q(e1, 0, -3), Q(F, 0, -3), Q(F, 0, Hb), Q(e1, 0, Hb), 'stone_ashlar')
            bk.quad(Q(e0, 0, he), Q(e1, 0, he), Q(e1, 0, Hb), Q(e0, 0, Hb), 'stone_ashlar')
            bk.quad(Q(e0, 2.5, 0), Q(e1, 2.5, 0), Q(e1, 2.5, he), Q(e0, 2.5, he), 'void_black')        # its dark back
            bk.quad(Q(e1, 0, 0), Q(e1, 2.5, 0), Q(e1, 2.5, he), Q(e1, 0, he), 'void_black')
            bk.quad(Q(e0, 2.5, 0), Q(e0, 0, 0), Q(e0, 0, he), Q(e0, 2.5, he), 'void_black')
            bk.quad(Q(e0, 0, he), Q(e0, 2.5, he), Q(e1, 2.5, he), Q(e1, 0, he), 'void_black')          # its soffit
            bk.quad(Q(e0, 0, 0.02), Q(e1, 0, 0.02), Q(e1, 2.5, 0.02), Q(e0, 2.5, 0.02), 'stone_granite')
            bk.quad(Q(e0 + 0.4, 2.45, 0.05), Q(e1 - 0.4, 2.45, 0.05), Q(e1 - 0.4, 2.45, he - 0.3), Q(e0 + 0.4, 2.45, he - 0.3), 'glass',
                    panes=(1, 1, True))
        # west side with its dark door
        bk.quad(Q(0, d0, -3), Q(0, 0, -3), Q(0, 0, Hb), Q(0, d0, Hb), 'stone_ashlar')
        if K['door']:
            bk.quad(Q(0, S, -3), Q(0, d1, -3), Q(0, d1, Hb), Q(0, S, Hb), 'stone_ashlar')
            bk.quad(Q(0, d1, hd), Q(0, d0, hd), Q(0, d0, Hb), Q(0, d1, Hb), 'stone_ashlar')
            bk.quad(Q(0.6, d1, 0), Q(0.6, d0, 0), Q(0.6, d0, hd), Q(0.6, d1, hd), 'void_black')
            bk.quad(Q(0, d0, 0), Q(0.6, d0, 0), Q(0.6, d0, hd), Q(0, d0, hd), 'void_black')
            bk.quad(Q(0.6, d1, 0), Q(0, d1, 0), Q(0, d1, hd), Q(0.6, d1, hd), 'void_black')
            bk.quad(Q(0, d0, hd), Q(0.6, d0, hd), Q(0.6, d1, hd), Q(0, d1, hd), 'void_black')
        # north side (against the podium), the roof with a coping, and a band of joints like the podium's
        bk.quad(Q(0, S, -3), Q(F, S, -3), Q(F, S, Hb), Q(0, S, Hb), 'stone_ashlar')
        bk.quad(Q(F, 0, -3), Q(F, S, -3), Q(F, S, Hb), Q(F, 0, Hb), 'stone_ashlar')
        bk.face([Q(0, 0, Hb), Q(F, 0, Hb), Q(F, S, Hb), Q(0, S, Hb)], 'roof_flat')
        for (a0, a1, b0, b1) in ((0, F, 0, 0), (0, 0, 0, S)):
            bk.box(((Q(a0, b0, 0)[0] + Q(a1, b1, 0)[0]) / 2, (Q(a0, b0, 0)[1] + Q(a1, b1, 0)[1]) / 2, z0 + Hb + 0.2),
                   (math.hypot(Q(a1, b1, 0)[0] - Q(a0, b0, 0)[0], Q(a1, b1, 0)[1] - Q(a0, b0, 0)[1]) + 0.3, 0.45, 0.4),
                   'stone_ashlar', rotz=math.atan2(Q(a1, b1, 0)[1] - Q(a0, b0, 0)[1], Q(a1, b1, 0)[0] - Q(a0, b0, 0)[0]))
        bk.quad(Q(e1, 0, 2.9, 0.04), Q(F, 0, 2.9, 0.04), Q(F, 0, 3.02, 0.04), Q(e1, 0, 3.02, 0.04), 'concrete_dark')
        # the taller part along the front (as-built 백양로 and south elevations, the 1996 - 1999 frames): its front face
        # flush with the block's, its own coping
        if K.get('tall'):
            t0, td, tt = K['tall']
            Ht = tt - 0.4
            bk.quad(Q(t0, 0, Hb), Q(F, 0, Hb), Q(F, 0, Ht), Q(t0, 0, Ht), 'stone_ashlar')
            bk.quad(Q(F, td, Hb), Q(t0, td, Hb), Q(t0, td, Ht), Q(F, td, Ht), 'stone_ashlar')
            bk.quad(Q(t0, td, Hb), Q(t0, 0, Hb), Q(t0, 0, Ht), Q(t0, td, Ht), 'stone_ashlar')
            bk.quad(Q(F, 0, Hb), Q(F, td, Hb), Q(F, td, Ht), Q(F, 0, Ht), 'stone_ashlar')
            bk.face([Q(t0, 0, Ht), Q(F, 0, Ht), Q(F, td, Ht), Q(t0, td, Ht)], 'roof_flat')
            for (a0, a1, b0, b1) in ((t0, F, 0, 0), (t0, F, td, td), (t0, t0, 0, td)):
                pa_, pb_ = Q(a0, b0, 0), Q(a1, b1, 0)
                bk.box(((pa_[0] + pb_[0]) / 2, (pa_[1] + pb_[1]) / 2, z0 + Ht + 0.2),
                       (math.hypot(pb_[0] - pa_[0], pb_[1] - pa_[1]) + 0.3, 0.45, 0.4), 'stone_ashlar',
                       rotz=math.atan2(pb_[1] - pa_[1], pb_[0] - pa_[0]))
        # the light wall stepping up from the block's west side towards the porch (photo x 1500 - 1562)
        for (a0, a1, top) in K['parapet']:
            pa_, pb_ = Q(0, a0, 0), Q(0, a1, 0)
            bk.box(((pa_[0] + pb_[0]) / 2, (pa_[1] + pb_[1]) / 2, z0 + top / 2 - 1.5), (math.hypot(pb_[0] - pa_[0], pb_[1] - pa_[1]), 0.5, top + 3.0),
                   'stone_ashlar', rotz=math.atan2(pb_[1] - pa_[1], pb_[0] - pa_[0]))
        out.append(bk)
    return out


def rod(mb, p0, p1, r, mat, seg=8, caps=False):
    """a round tube from p0 to p1 (3D, any direction)"""
    p0, p1 = Vector(p0), Vector(p1)
    ax = (p1 - p0).normalized()
    u = ax.cross(Vector((0, 0, 1)) if abs(ax.z) < 0.9 else Vector((1, 0, 0))).normalized()
    v = ax.cross(u)
    ring = lambda c: [c + (u * math.cos(2 * math.pi * k / seg) + v * math.sin(2 * math.pi * k / seg)) * r for k in range(seg)]
    a, b = ring(p0), ring(p1)
    for k in range(seg):
        j = (k + 1) % seg
        mb.quad(tuple(a[k]), tuple(a[j]), tuple(b[j]), tuple(b[k]), mat, smooth=True)
    if caps:
        mb.face([tuple(q) for q in b], mat)
        mb.face([tuple(q) for q in reversed(a)], mat)


def museum_porch(A, B, z0, HR, PD):
    """백주년기념관's museum entrance in the 백양로 porch (A north end, B south end of the porch on the face; HR the
    porch's height under the drum's flat face, PD its depth), from the 1996 graduation-album photos of 화학공학 · 전기 ·
    전파 · 전자 · 건축공학 · 기계설계 · 컴퓨터과학과 taken on its steps (2022 재상봉 기념문집; reference/백주년기념관_박물관입구_
    1996_*.jpg) and the 2008 · 2010 · 2011 roadview of the same frontage (reference/고증.md 3.4): between a tall white wall
    (left, north) and a white cylinder (right, south), both in large white panels on a square grid, glass in grey
    mullions leaning out towards its top, white tubes slanting up in front of it, the museum's long white banners
    hanging there; under it a deep dark canopy on two round dark columns over a row of aluminium-framed glass doors,
    and a broad granite flight down to the forecourt.  Right of the glass the glass runs on behind the cylinder, whose
    head stands below the glass's, over a lower white wall with a rough granite band at the canopy's height and a row of
    windows at the lobby floor, to the drum's curved foot (centennial, nw_lobby)."""
    mb = MeshBuilder('lm_centennial_museum')
    P, Le, t, n = edge_P(A, B, z0)                 # s from the north end, d > 0 out of the face (west)
    zf = CAMPUS['centennial_terrace']['porch'] - z0
    # the glass between the white wall and the cylinder: from 14.3 m south of the north-west corner, the cylinder's
    # middle at 32.2 m (2011 roadview 172 - 175 with their headings solved, residuals 0.1 - 0.4 m; first 13 m, 33.7 m)
    S0, S1 = 7.9, 22.9
    zcb, zct = zf + 3.7, zf + 4.5                   # canopy underside / top
    g0, g1 = zct, HR                                # the leaning glass: foot (behind the canopy) and head
    dg0, dg1 = -2.4, -0.6
    dr = -3.2                                       # the doors' plane under the canopy
    # Keep the cylinder and the adjoining low wall at their own levels (1988 elevation, 3.4.3).
    ZL, ZC = 8.8, 10.0
    zw0, zw1 = 3.5, 6.3
    zb0, zb1 = 7.35, 7.7
    W, D = 'stone_panel_white', 'concrete_dark'
    # the white wall left of the glass, the full height of the porch; the drum's soffit over the porch and its ends
    flat_wall(mb, P, 0.0, S0, -3.0, HR, W)
    mb.quad(P(0.0, HR, 0), P(0.0, HR, -PD), P(Le, HR, -PD), P(Le, HR, 0), D)
    for s_ in (0.0, Le):
        mb.face([P(s_, HR, 0), P(s_, HR, -PD), P(s_, 7.0, -PD), P(s_, 7.0, 0)], W)
    # the recess: its sides under the canopy, the leaning sides beside the glass
    lean = lambda s_, f: P(s_, g0 + (g1 - g0) * f, dg0 + (dg1 - dg0) * f)
    fL = (ZL - g0) / (g1 - g0)                                              # the glass where the low wall meets it
    for s_, sg in ((S0, 1), (S1, -1)):
        q = [P(s_, zf, 0), P(s_, zf, dr), P(s_, zcb, dr), P(s_, zcb, 0)]
        mb.face(q if sg > 0 else q[::-1], W)
    mb.face([P(S0, zct, 0), P(S0, g0, dg0), P(S0, g1, dg1), P(S0, g1, 0)], W)
    mb.face([P(S1, ZL, 0), lean(S1, fL), P(S1, g0, dg0), P(S1, zct, 0)], W)  # (right of it the low wall's end)
    mb.face([P(Le, ZL, 0), P(Le, g1, 0), P(Le, g1, dg1), lean(Le, fL)], W)  # the glass's end over the low wall
    # the glass: 6 x 3 large lights in grey mullions, leaning out towards the head, and on in the same bays behind the
    # cylinder and over the low wall to the drum's foot
    mb.quad(lean(S0, 0), lean(S1, 0), lean(S1, 1), lean(S0, 1), 'glass', panes=(3, 1, True))    # the museum's hall
    mb.quad(lean(S1, fL), lean(Le, fL), lean(Le, 1), lean(S1, 1), 'glass', panes=(2, 1, True))
    bay = (S1 - S0) / 6
    for k in range(7):
        s_ = S0 + bay * k
        rod(mb, lean(s_, 0), lean(s_, 1), 0.06, 'frame_silver', seg=4)
    s_ = S1 + bay
    while s_ < Le - 0.6:
        rod(mb, lean(s_, fL), lean(s_, 1), 0.06, 'frame_silver', seg=4)
        s_ += bay
    for j in range(4):
        rod(mb, lean(S0, j / 3), lean(Le if j / 3 > fL else S1, j / 3), 0.06, 'frame_silver', seg=4)
    rod(mb, lean(S1, fL + 0.01), lean(Le, fL + 0.01), 0.06, 'frame_silver', seg=4)
    # the low wall from the glass's right edge to the drum's foot: white panels, the granite band, a row of windows
    # (behind the cylinder too), a coping, and its top back to the glass
    lw = [(S1 + 0.5, Le - 0.5, zw0, zw1)]
    wall_holes(mb, P, S1, Le, -3.0, ZL, W, lw)
    for a_, b_, za_, zb_ in lw:
        reveal(mb, P, a_, b_, za_, zb_, 0.25, W)
        glazing(mb, P, a_, b_, za_, zb_, -0.25, max(2, round((b_ - a_) / 1.6)), 1, 'frame_dark', transom=zw0 + 2.1)
    bar(mb, P, S1, (zb0 + zb1) / 2, Le, (zb0 + zb1) / 2, zb1 - zb0, 0.0, 0.06, 'stone_granite')
    bar(mb, P, S1, ZL - 0.15, Le, ZL - 0.15, 0.3, 0.0, 0.12, W)
    mb.quad(P(S1, ZL, 0), P(Le, ZL, 0), lean(Le, fL), lean(S1, fL), W)
    # the lit floors seen through it: a dark room behind, a slab edge
    mb.quad(P(S0, zct, -7.0), P(S1, zct, -7.0), P(S1, g1, -7.0), P(S0, g1, -7.0), 'hall_wall')
    zz = zf + 6.0
    mb.box(P((S0 + S1) / 2, zz, (dg0 - 7.0) / 2 + (dg1 - dg0) * ((zz - g0) / (g1 - g0)) / 2), (S1 - S0, 7.0 - 1.6, 0.3), D,
           rotz=math.atan2(t.y, t.x))
    # the white tubes slanting up in front of the glass, and the museum's banners hanging between them: six, one in
    # every bay (the three front photos), 「YONSEI UNIVERSITY MUSEUM」 down each (banner_halls: its first row lying down,
    # the image's top along the banner's right edge), the cloth's back plain
    for k in range(1, 6):
        s_ = S0 + (S1 - S0) * k / 6
        rod(mb, P(s_, zct, -1.6), P(s_, HR - 0.3, 0.55), 0.2, 'paint_white', seg=10, caps=True)
    Va, Vb = 1 - 1 / 1024, 1 - 300 / 1024                     # (make_textures.py HALL_BANNERS['museum'])
    for k in range(6):
        s_ = S0 + (S1 - S0) * (k + 0.5) / 6
        zt_, zb_ = g1 - 0.2, zct + 0.5
        mb.quad(P(s_ - 0.5, zb_, 0.3), P(s_ + 0.5, zb_, 0.3), P(s_ + 0.5, zt_, 0.3), P(s_ - 0.5, zt_, 0.3), 'banner_halls',
                uvs=[(1.0, Vb), (1.0, Va), (0.0, Va), (0.0, Vb)])
        mb.quad(P(s_ + 0.5, zb_, 0.3), P(s_ - 0.5, zb_, 0.3), P(s_ - 0.5, zt_, 0.3), P(s_ + 0.5, zt_, 0.3), 'flag_cloth')
        bar(mb, P, s_ - 0.55, zt_ + 0.03, s_ + 0.55, zt_ + 0.03, 0.06, 0.25, 0.36, 'metal_dark', ends=True)
    # the lecture's banner hung under the canopy's edge, in front of the doors (박물관 강좌 「민요의 현장을 찾아서」, three
    # of the four photos: about half the canopy's width, its foot over the doors' heads), and the exhibition's round the
    # cylinder's west side from the granite band up to the cap (「예학명과 중국 양자강 유역 석각」, all four photos)
    Va, Vb = 1 - 377 / 1024, 1 - 506 / 1024                   # (HALL_BANNERS['lecture'])
    sm, zl = (S0 + S1) / 2, zcb - 0.03
    mb.quad(P(sm - 3.7, zl - 0.95, 0.56), P(sm + 3.7, zl - 0.95, 0.56), P(sm + 3.7, zl, 0.56), P(sm - 3.7, zl, 0.56), 'banner_halls',
            uvs=[(0.0, Vb), (1.0, Vb), (1.0, Va), (0.0, Va)])
    mb.quad(P(sm + 3.7, zl - 0.95, 0.55), P(sm - 3.7, zl - 0.95, 0.55), P(sm - 3.7, zl, 0.55), P(sm + 3.7, zl, 0.55), 'flag_cloth')
    # the canopy: a deep dark slab over the doors, its fascia the whole width
    ang = math.atan2(t.y, t.x)
    mb.box(P((S0 + S1) / 2, (zcb + zct) / 2, (dr + 0.5) / 2), (S1 - S0, 0.5 - dr, zct - zcb), D, rotz=ang)
    for sx in (S0 + 2.3, S1 - 2.3):                                          # the two round dark columns
        x_, y_, _ = P(sx, 0, -0.3)
        mb.cylinder((x_, y_), 0.45, z0 + zf, z0 + zcb, 'metal_dark', seg=18)
    # the doors and the lit lobby
    mb.quad(P(S0, zf, 0), P(S1, zf, 0), P(S1, zf, dr), P(S0, zf, dr), 'stone_granite')
    shopfront(mb, P, S0 + 0.3, S1 - 0.3, zf, zcb - 0.05, dr, bays=10, door_h=2.5)
    vestibule(mb, P, S0 + 0.3, S1 - 0.3, zf, zcb - 0.05, dr - 0.03, 5.0, lights=2)
    WALK_FACES.append([P(S0, zf, dr), P(S1, zf, dr), P(S1, zf, 0.2), P(S0, zf, 0.2)])
    # the cylinder, standing half out of the face right of the glass, a cap ring at its head (the glass rises on
    # behind it, front photos), a rough granite band at the canopy's height like the low wall's
    cx, cy, _ = P(S1 + 2.9, 0, 1.2)
    mb.cylinder((cx, cy), 2.6, z0 + zf - 1.5, z0 + ZC - 0.7, W, seg=28, cap_top=False)
    mb.cylinder((cx, cy), 2.75, z0 + ZC - 0.7, z0 + ZC, W, seg=28)
    mb.cylinder((cx, cy), 2.66, z0 + zb0, z0 + zb1, 'stone_granite', seg=28, cap_top=False)
    for k in range(1, int((ZC - 0.7 - zf) / 1.2)):
        zk = zf + k * 1.2
        if not zb0 - 0.2 < zk < zb1 + 0.2:
            mb.cylinder((cx, cy), 2.62, z0 + zk, z0 + zk + 0.04, 'stone_ashlar', seg=28, cap_top=False)
    # its banner (HALL_BANNERS['show']): 100 degrees of it facing 백양로, from over the granite band to under the cap,
    # read from the left
    Va, Vb = 1 - 513 / 1024, 1 - 822 / 1024
    a0, rb, za_, zb_, N = math.atan2(n.y, n.x), 2.68, z0 + zb1 + 0.1, z0 + ZC - 0.8, 16
    ring = [(cx + rb * math.cos(a0 + math.radians(100 * (i / N - 0.5))), cy + rb * math.sin(a0 + math.radians(100 * (i / N - 0.5))))
            for i in range(N + 1)]
    for i, (p_, q_) in enumerate(zip(ring, ring[1:])):
        mb.quad((*p_, za_), (*q_, za_), (*q_, zb_), (*p_, zb_), 'banner_halls', smooth='mu_show',
                uvs=[(i / N, Vb), ((i + 1) / N, Vb), ((i + 1) / N, Va), (i / N, Va)])
    return mb


def centennial_sw(z0):
    """The stepped beds before 백주년기념관's curved lobby glass and the walk climbing beside them (tools/build_campus.py
    centennial_sw, tools/centsw97.py; 자료 R 100-1.jpg, the 1997 scans, reference/고증/3.4): four granite beds, each a
    solid block with a coping, its soil on top (the shrubs stand on it); the walk north-west of them a paved deck in the
    ground's own material with four short granite flights, a coped side wall towards the lawn and a coped kerb along the
    beds.  Heights over the hall's floor z0."""
    C = CAMPUS.get('centennial_sw')
    if not C:
        return []
    mb = MeshBuilder('lm_centennial_sw')
    G, TRIM, STEP = 'stone_granite', 'stone_trim', 'stone_step'

    def prism(poly, zt, zb, top, side, walk=False):
        pts = [Vector((x, y, 0.0)) for x, y in poly]
        if _area2(pts) < 0:
            pts = pts[::-1]
        q = [(p.x, p.y, zt) for p in pts]
        if top:
            oface(mb, q, top, (0, 0, 1))
            if walk:
                WALK_FACES.append(q)
        for a, b in zip(pts, pts[1:] + pts[:1]):
            za = min(zb, ground_top(a.x, a.y) - 0.3)
            zb_ = min(zb, ground_top(b.x, b.y) - 0.3)
            oface(mb, [(a.x, a.y, za), (b.x, b.y, zb_), (b.x, b.y, zt), (a.x, a.y, zt)], side, (b.y - a.y, a.x - b.x, 0))
    # the beds: a granite block to the coping's foot, the coping round its edge, the soil inset (walked: the shrubs)
    for t in C['tiers']:
        zt = z0 + t['top']
        prism(t['poly'], zt + 0.1, zt - 1.0, None, G)
        rim = offset_poly([tuple(p) for p in t['poly']], 0.04)
        prism(rim, zt + 0.16, zt + 0.02, 'stone_trim', TRIM)
        soil = offset_poly([tuple(p) for p in t['poly']], -0.25)
        prism(soil, zt + 0.17, zt + 0.0, 'dirt', 'dirt', walk=True)
    # the walk: strip frame (s along it north-east, w across towards the beds)
    S = C['strip']
    p0, u = Vector((*S['p0'], 0.0)), Vector((*S['u'], 0.0))
    n = Vector((u.y, -u.x, 0.0))
    P = lambda s, w, z: tuple(p0 + u * s + n * w + Vector((0.0, 0.0, z)))
    t, end, ramp = S['tread'], S['end'], S['ramp']
    F = S['flights']

    def walk_z(s):
        z = S['plaza']
        for f in F:
            if s < f['s0']:
                return z
            k = min(f['n'], int((s - f['s0']) / t) + 1)
            if k < f['n']:
                return z + k * f['rise']
            z += f['n'] * f['rise']
        return z
    se = S['se']
    sw_ = lambda s: min(se, key=lambda q: abs(q[0] - s))[1]
    zl = walk_z(end)
    # landings: flat plates between the flights, in the ground's own material (the splat paints the walk)
    for f in F:
        a, b = f['s0'], f['s0'] + (f['n'] - 1) * t
        for k in range(1, f['n'] + 1):                                       # each tread a block down into the ground
            sk = f['s0'] + (k - 1) * t
            dd = t
            zk = z0 + f['z0'] + k * f['rise']
            w1 = min(sw_(sk), sw_(sk + dd))
            q = [P(sk, 0.0, zk), P(sk + dd, 0.0, zk), P(sk + dd, w1, zk), P(sk, w1, zk)]
            oface(mb, q, STEP, (0, 0, 1))
            lo = ground_top(*P(sk, w1 / 2, 0)[:2]) - 0.4
            oface(mb, [P(sk, 0.0, lo), P(sk, w1, lo), P(sk, w1, zk), P(sk, 0.0, zk)], STEP, tuple(-u))
        # walked as one ramp through the nosings (a tread before the first riser to the top riser's nosing), then
        # its top tread flat
        w1 = min(sw_(a), sw_(b + t))
        zt_ = z0 + f['z0'] + f['n'] * f['rise']
        WALK_FACES.append([P(a - t, 0.0, z0 + f['z0']), P(b, 0.0, zt_), P(b, w1, zt_), P(a - t, w1, z0 + f['z0'])])
        WALK_FACES.append([P(b - 0.05, 0.0, zt_), P(b + t + 0.1, 0.0, zt_), P(b + t + 0.1, w1, zt_), P(b - 0.05, w1, zt_)])
    # the landings (and the head beyond the last flight, then down to the ground the game has there)
    lands = [(F[k]['s0'] + F[k]['n'] * t, F[k + 1]['s0']) for k in range(len(F) - 1)] + [(F[-1]['s0'] + F[-1]['n'] * t, end)]
    for a, b in lands:
        zz = z0 + walk_z(a + 0.01)
        ss = [a] + [q[0] for q in se if a < q[0] < b] + [b]
        for sa, sb in zip(ss[:-1], ss[1:]):
            wa, wb = sw_(sa), sw_(sb)
            q = [P(sa, 0.0, zz), P(sb, 0.0, zz), P(sb, wb, zz), P(sa, wa, zz)]
            oface(mb, q, 'terrain_drape', (0, 0, 1))
            WALK_FACES.append(q)
    ss = [end + ramp * k / 6 for k in range(7)]
    for sa, sb in zip(ss[:-1], ss[1:]):
        za = z0 + zl + (ground_top(*P(end + ramp, 2.5, 0)[:2]) - z0 - zl) * (sa - end) / ramp
        zb = z0 + zl + (ground_top(*P(end + ramp, 2.5, 0)[:2]) - z0 - zl) * (sb - end) / ramp
        q = [P(sa, 0.0, za), P(sb, 0.0, zb), P(sb, sw_(sb), zb), P(sa, sw_(sa), za)]
        oface(mb, q, 'terrain_drape', (0, 0, 1))
        WALK_FACES.append(q)
    # the side wall towards the lawn (w 0) and the kerb along the beds: coped, 0.25 m over the walk, stepping with it
    ss = [F[0]['s0'] - 0.3] + [F[0]['s0'] + 0.25 * k for k in range(int((end + ramp - F[0]['s0']) / 0.25) + 1)]
    for side in (0, 1):
        for sa, sb in zip(ss[:-1], ss[1:]):
            za_, zb_ = walk_z(sa), walk_z(sb)
            if sa >= end:
                frac = lambda s_: min(1.0, (s_ - end) / ramp)
                gz = ground_top(*P(end + ramp, 2.5, 0)[:2]) - z0
                za_, zb_ = zl + (gz - zl) * frac(sa), zl + (gz - zl) * frac(sb)
            wa, wb = (0.0, 0.0) if side == 0 else (sw_(sa), sw_(sb))
            o = -0.3 if side == 0 else 0.2
            qa, qb = P(sa, wa + o, 0), P(sb, wb + o, 0)
            ra, rb = P(sa, wa, 0), P(sb, wb, 0)
            zt_a, zt_b = z0 + za_ + 0.25, z0 + zb_ + 0.25
            lo = min(ground_top(*qa[:2]), ground_top(*qb[:2])) - 0.4
            for (x0, y0), (x1, y1) in (((ra[0], ra[1]), (rb[0], rb[1])), ((qa[0], qa[1]), (qb[0], qb[1]))):
                mb.quad((x0, y0, lo), (x1, y1, lo), (x1, y1, zt_b), (x0, y0, zt_a), G)
                mb.quad((x1, y1, lo), (x0, y0, lo), (x0, y0, zt_a), (x1, y1, zt_b), G)
            mb.quad((ra[0], ra[1], zt_a + 0.06), (rb[0], rb[1], zt_b + 0.06), (qb[0], qb[1], zt_b + 0.06), (qa[0], qa[1], zt_a + 0.06), TRIM)
            mb.quad((qa[0], qa[1], zt_a + 0.06), (qb[0], qb[1], zt_b + 0.06), (rb[0], rb[1], zt_b + 0.06), (ra[0], ra[1], zt_a + 0.06), TRIM)
    return [mb]


def centennial_terrace():
    """The terrace before 백주년기념관's 백양로 face (tools/build_campus.py CENT_TERRACE; Kakao roadview 2008-08 ·
    2010-12, reference/고증.md 3.4): from the paved apron behind the sidewalk's ginkgo row (the trees in round pits with
    a low kerb) three broad granite flights up to the museum porch's level -- six risers (five north of the doors' axis),
    a deep landing, five between two planters of clipped shrubs, a landing, five more between two planters -- with
    a granite wall retaining the lawn south of them. North of them the second landing opens onto a round court,
    seven steps above the asphalt and five below the porch (1997 scans and 2001 photo, 3.4.1).
    Laid out in the face frame: s along the face from its north-west corner (south), d out of it (west)."""
    T = CAMPUS.get('centennial_terrace')
    if not T:
        return []
    o, tv, nv = Vector((*T['o'], 0.0)), Vector((*T['t'], 0.0)), Vector((*T['n'], 0.0))
    P = lambda s, d, z: tuple(o + tv * s + nv * d + Vector((0.0, 0.0, z)))
    r, t = T['rise'], T['tread']
    mb = MeshBuilder('lm_centennial_terrace')
    G, TRIM, STEP = 'stone_granite', 'stone_trim', 'stone_step'

    def block(sd, zt, zb, top, side, walk=False, cells=False):
        """a solid block on the (s, d) quad sd (any winding), its top at zt (one value or four), sides down to zb"""
        zt = list(zt) if isinstance(zt, (list, tuple)) else [zt] * 4
        q = [P(s, d, z) for (s, d), z in zip(sd, zt)]
        if _area2([Vector(c) for c in q]) < 0:
            q = q[::-1]
        if cells:
            uw_block(mb, q, zb, top, side, walk=walk)
            return
        oface(mb, q, top, (0, 0, 1))
        for a, b in zip(q, q[1:] + q[:1]):
            oface(mb, [(a[0], a[1], zb), (b[0], b[1], zb), (b[0], b[1], b[2]), (a[0], a[1], a[2])], side, (b[1] - a[1], a[0] - b[0], 0))
        if walk:
            WALK_FACES.append(q)

    def ramp(s0, s1, d0, z0, d1, z1):
        WALK_FACES.append([P(s0, d0, z0), P(s1, d0, z0), P(s1, d1, z1), P(s0, d1, z1)])

    def zone(s0, s1, d_top, d_foot):
        """the flight's zone for the web app (main.js clearEntrances): origin at its head, u along the face, v down it"""
        c = Vector(P((s0 + s1) / 2, d_top, 0.0))
        ENTRANCES.append(dict(o=[round(c.x, 2), round(c.y, 2)], u=[round(tv.x, 4), round(tv.y, 4)], v=[round(nv.x, 4), round(nv.y, 4)],
                              hw=round((s1 - s0) / 2, 2), len=round(d_foot - d_top + 0.6, 2)))
    F = T['flights']
    pl = T['planters']
    for fi, f in enumerate(F):
        s0, s1, d0, n, z0 = f['s0'], f['s1'], f['d0'], f['n'], f['z0']
        d_top = d0 - (n - 1) * t
        for k in range(1, n + 1):
            a, b = (f['low'] if (k == 1 and f.get('low')) else (s0, s1))
            dk = d0 - (k - 1) * t
            dd = t if k == n else t + 0.03                                    # (the top one meets the landing)
            block([(a, dk), (b, dk), (b, dk - dd), (a, dk - dd)], z0 + k * r, z0 - 0.8, STEP, STEP)
        # its walked surface (north of the doors' axis the lower flight starts a riser up) and its zones between the
        # planters: one ramp through the nosings, from a tread before the first riser (from the risers' feet it left
        # every riser standing up to a rise over it, and the walker's ankle ray met the first one with no step behind
        # it: no walker got up the upper flight)
        if f.get('low'):
            lo0 = f['low'][0]
            ramp(lo0, s1, d0 + t, z0, d_top, z0 + n * r)
            ramp(s0, lo0, d0, z0 + r, d_top, z0 + n * r)
        else:
            ramp(s0, s1, d0 + t, z0, d_top, z0 + n * r)
        ramp(s0, s1, d_top, z0 + n * r, d_top - t - 0.02, z0 + n * r)       # (its top tread, up to the landing)
        cuts = sorted(p['s'] for p in pl if p['f'] == fi)
        edges = [s0] + [v for c in cuts for v in c] + [s1]
        for a, b in zip(edges[::2], edges[1::2]):
            if b - a > 0.6:
                zone(a + 0.1, b - 0.1, d_top - 0.3, d0 + 0.3)
        # the planters: granite boxes from the flight's foot to its head, their tops sloping with it, shrubs on them
        for p in pl:
            if p['f'] != fi:
                continue
            a, b = p['s']
            block([(a, d0 + 0.02), (b, d0 + 0.02), (b, d_top - 0.5), (a, d_top - 0.5)],
                  [z0 + 0.5, z0 + 0.5, z0 + n * r + 0.45, z0 + n * r + 0.45], z0 - 0.5, 'dirt', G, walk=True)
            for (u0, u1) in ((a - 0.06, a + 0.12), (b - 0.12, b + 0.06)):        # the coped rims along their sides
                block([(u0, d0 + 0.05), (u1, d0 + 0.05), (u1, d_top - 0.53), (u0, d_top - 0.53)],
                      [z0 + 0.58, z0 + 0.58, z0 + n * r + 0.53, z0 + n * r + 0.53], z0 + 0.3, TRIM, TRIM)
            block([(a - 0.06, d0 + 0.08), (b + 0.06, d0 + 0.08), (b + 0.06, d0 - 0.1), (a - 0.06, d0 - 0.1)], z0 + 0.58, z0 - 0.3,
                  TRIM, TRIM)
    # the landings and the porch's level (granite in cells), the first between the lower and the middle flight
    l1, l2, zp = T['l1'], T['l2'], T['porch']
    fL, fM, fU = F
    dl1 = fL['d0'] - (fL['n'] - 1) * t
    dm1 = fM['d0'] - (fM['n'] - 1) * t
    du1 = fU['d0'] - (fU['n'] - 1) * t
    block([(fL['s0'], dl1 - t), (fL['s1'], dl1 - t), (fL['s1'], fM['d0']), (fL['s0'], fM['d0'])], l1, l1 - 0.8, STEP, STEP, walk=True, cells=True)
    block([(fU['s0'], dm1 - t), (fM['s1'], dm1 - t), (fM['s1'], fU['d0']), (fU['s0'], fU['d0'])], l2, l2 - 0.8, STEP, STEP, walk=True, cells=True)
    block([(fU['s0'], du1 - t), (fL['s1'], du1 - t), (fL['s1'], 0.0), (fU['s0'], 0.0)], zp, zp - 0.8, STEP, STEP, walk=True, cells=True)
    # Coped side wall south of all three flights. The second landing opens north onto the court.
    sS = fL['s1']
    prof = [(fL['d0'], l1 + 0.08), (fM['d0'] + 0.3, l1 + 0.35), (dm1, l2 + 0.4), (fU['d0'] + 0.3, l2 + 0.4), (du1, zp + 0.4), (0.0, zp + 0.4)]
    sa, sb = sS, sS + 0.4
    for (da, za), (db, zb) in zip(prof[:-1], prof[1:]):
        block([(sa, da), (sb, da), (sb, db), (sa, db)], [za - 0.1, za - 0.1, zb - 0.1, zb - 0.1], l1 - 2.2, G, G)
        block([(sa - 0.04, da), (sb + 0.04, da), (sb + 0.04, db), (sa - 0.04, db)], [za, za, zb, zb], min(za, zb) - 0.14, TRIM, TRIM)
    # the retaining wall along the apron south of the flights: dressed granite, a coping, its face on the foot line;
    # stepping down by the drum's foot, and turning back into the lawn at its south end
    dW = fL['d0']
    W = T['wall']
    for w in W:
        zb = min(T['foot'], w['top'] - 0.9) - 0.4
        block([(w['s0'], dW), (w['s1'], dW), (w['s1'], dW - 0.45), (w['s0'], dW - 0.45)], w['top'] - 0.1, zb, G, G)
        block([(w['s0'], dW + 0.05), (w['s1'], dW + 0.05), (w['s1'], dW - 0.5), (w['s0'], dW - 0.5)], w['top'], w['top'] - 0.14, TRIM, TRIM)
    we = W[-1]
    block([(we['s1'] - 0.45, dW), (we['s1'], dW), (we['s1'], dW - 4.0), (we['s1'] - 0.45, dW - 4.0)], we['top'], we['top'] - 1.4, G, TRIM)
    # the lawn on the wall: a band in the ground's own material from the coping's back down to the terrain 5 m in (the
    # 5 m grid cannot step up at the wall), walked on
    BAND = (dW - 0.5, dW - 2.5, dW - 5.5)
    for w in W:
        ss = [w['s0'] + 0.4 + k * (w['s1'] - w['s0'] - 0.4) / max(1, int(w['s1'] - w['s0'])) for k in range(int(w['s1'] - w['s0']) + 1)]
        prev = None
        for s_ in ss:
            gx, gy, _ = P(s_, BAND[2], 0.0)
            zg = ground_top(gx, gy) + 0.02
            zt_ = w['top'] - 0.1
            cur = [P(s_, BAND[0], zt_), P(s_, BAND[1], max(zg, zt_ - 0.25) if zg < zt_ else zg), P(s_, BAND[2], zg)]
            if prev:
                for a0, a1, b0, b1 in zip(prev[:-1], prev[1:], cur[:-1], cur[1:]):
                    q = [a0, b0, b1, a1]
                    oface(mb, q, 'terrain_drape', (0, 0, 1))
                    WALK_FACES.append(q)
            prev = cur
    # North court (3.4.1). Three quadrants of a disc, open south-east to the second landing.
    # The new porch flight sits further in than the main one, with a planter between them.
    C = T['court']
    sc, dc, rad = C['s'], C['d'], C['radius']
    count, run = C['n'], C['tread']
    foot = l2 - count * r
    side, div = C['side'], C['divider']
    ds = dc - rad
    head = ds - (fU['n'] - 1) * t
    edge = fU['s0']

    def rect(a, b, d0, d1):
        return [(a, d0), (b, d0), (b, d1), (a, d1)]

    def at(direction, radius):
        return sc + radius * direction[0], dc + radius * direction[1]

    def sector(a, b, inner, outer):
        return [at(a, inner), at(b, inner), at(b, outer), at(a, outer)]

    for a, b in zip(C['arc'], C['arc'][1:]):
        # One walk ramp through the seven nosings in each sector, as for the straight flights.
        for k in range(count):
            rho = rad + k * run
            block(sector(a, b, rho - run, rho), l2 - k * r, foot - 0.6, STEP, STEP)
        q = sector(a, b, rad, rad + count * run)
        WALK_FACES.append([P(*p, z) for p, z in zip(q, (l2, l2, foot, foot))])
        for u, v, radius in ((a, b, rad - run), ((a[0], -a[1]), (b[0], -b[1]), rad),
                             ((-a[0], a[1]), (-b[0], b[1]), rad)):
            top = [P(sc, dc, l2), P(*at(u, radius), l2), P(*at(v, radius), l2)]
            oface(mb, top, STEP, (0, 0, 1))
            WALK_FACES.append(top)
        WALK_FACES.append([P(*p, l2) for p in sector(a, b, rad - run, rad)])

    # The 2001 view shows a continuous pale cap. Split the wall below its lip and near
    # the paving so the occlusion at those joints doesn't spread over the granite.
    def bed_wall(ring, z, bottom):
        points = [Vector(P(s, d, z)) for s, d in ring]
        if _area2(points) < 0:
            points.reverse()
        rows = [z - h for h in (0, 0.23, 0.65, 1.15, 1.4, 1.65) if z - h > bottom] + [bottom]
        for a, b in zip(points, points[1:] + points[:1]):
            n = Vector((b.y - a.y, a.x - b.x, 0)).normalized()
            cols = max(1, math.ceil((b - a).length / 0.8))
            for i in range(cols):
                p, q = a.lerp(b, i / cols), a.lerp(b, (i + 1) / cols)
                for hi, lo in zip(rows, rows[1:]):
                    oface(mb, [(p.x, p.y, lo), (q.x, q.y, lo), (q.x, q.y, hi), (p.x, p.y, hi)], G, n)
            cap = [tuple(v) for v in (a + 0.1 * n, b + 0.1 * n, b - 0.14 * n, a - 0.14 * n)]
            uw_block(mb, cap, z - 0.14, TRIM, TRIM)

    for bed in C['beds']:
        for (a, b), (c, e) in zip(bed, bed[1:]):
            soil = [P(*p, l2 + 0.28) for p in (a, c, e, b)]
            oface(mb, soil, 'dirt', (0, 0, 1))
            WALK_FACES.append(soil)
        bed_wall([a for a, b in bed] + [b for a, b in reversed(bed)], l2 + 0.38, foot - 0.8)

    # The sloping apron between the circular flight and the lower straight one.
    _, outer = C['beds'][1][0][1]   # outside corner at the western end of the arc
    zn = T['foot'] + r
    A = T['apron']
    for (sa, ca), (sb, cb) in zip(A, A[1:]):
        if sa >= fL['s0']:
            break
        da, za = ca[-1]
        db, zb = cb[-1]
        if sb > fL['s0']:
            sb, db, zb = fL['s0'], da, za
        block([(sa, outer), (sb, outer), (sb, db), (sa, da)], [za, zb, zb, za], zn - 0.9, 'terrain_drape', G, walk=True, cells=True)
    block(rect(fL['s0'] - 0.3, fL['s0'], outer, T['box']['d'][0]), l1 + 0.2, zn - 0.5, TRIM, G)

    for quad, z in ((rect(sc, div, ds, dc), l2), (rect(div, edge, fU['d0'], dc), l2),
                    (rect(side, div, 0, head - t), zp), (rect(div, edge, 0, head - 0.5), zp)):
        block(quad, z, foot - 0.5, STEP, G, walk=True, cells=True)
    for k in range(fU['n']):
        dk = ds - k * t
        block(rect(side, div, dk, dk - t), l2 + (k + 1) * r, foot, STEP, STEP)
    ramp(side, div, ds + t, l2, head, zp)
    ramp(side, div, head, zp, head - t, zp)
    zone(side + 0.1, div - 0.1, head - 0.3, ds + 0.3)
    block(rect(side - 0.35, side, 0, head), zp + 0.32, foot, TRIM, G)
    divider = rect(div, edge, head - 0.5, fU['d0'])
    soil = [P(*p, zp + 0.22) for p in divider]
    oface(mb, soil, 'dirt', (0, 0, 1))
    WALK_FACES.append(soil)
    bed_wall(divider, zp + 0.32, l2 - 0.1)

    # The low box beside the first straight flight.
    (sa, sb), (da, db) = T['box']['s'], T['box']['d']
    zt = zn + T['box']['h']
    block(rect(sa, sb, da, db), zt - 0.12, zn - 1.0, 'dirt', G, walk=True)
    for u0, u1, v0, v1 in ((sa, sb, db - 0.25, db), (sa, sb, da, da + 0.25), (sa, sa + 0.25, da, db), (sb - 0.25, sb, da, db)):
        block(rect(u0 - 0.04, u1 + 0.04, v0 - 0.04, v1 + 0.04), zt, zt - 0.4, TRIM, TRIM)
    # the apron: its paving in the ground's own material (the splat paints it), walked on; the tree pits on it
    for (sa, ca), (sb, cb) in zip(A[:-1], A[1:]):
        for (dA0, zA0), (dA1, zA1), (dB0, zB0), (dB1, zB1) in zip(ca[:-1], ca[1:], cb[:-1], cb[1:]):
            q = [P(sa, dA0, zA0), P(sb, dB0, zB0), P(sb, dB1, zB1), P(sa, dA1, zA1)]
            oface(mb, q, 'terrain_drape', (0, 0, 1))
            WALK_FACES.append(q)
    for (sa, ca) in (A[0], A[-1]):
        lo = min(z for _, z in ca) - 0.6
        for (dA0, zA0), (dA1, zA1) in zip(ca[:-1], ca[1:]):
            oface(mb, [P(sa, dA0, lo), P(sa, dA1, lo), P(sa, dA1, zA1), P(sa, dA0, zA0)], G, tuple(tv * (-1 if sa == A[0][0] else 1)))

    def lerp_xp(x, xp, fp):
        if x <= xp[0]:
            return fp[0]
        for (x0, f0), (x1, f1) in zip(zip(xp, fp), zip(xp[1:], fp[1:])):
            if x <= x1:
                return f0 + (f1 - f0) * (x - x0) / max(x1 - x0, 1e-9)
        return fp[-1]

    def apron_z(x, y):
        q = Vector((x, y, 0.0)) - o
        s, d = q.dot(tv), q.dot(nv)
        k = max(0, min(len(A) - 2, int(s - A[0][0])))
        (sa, ca), (sb, cb) = A[k], A[k + 1]
        za = lerp_xp(-d, [-v for v, _ in ca], [z for _, z in ca])
        zb_ = lerp_xp(-d, [-v for v, _ in cb], [z for _, z in cb])
        f_ = min(1.0, max(0.0, s - sa))
        return za + (zb_ - za) * f_
    for (x, y) in T.get('pits', []):
        z = apron_z(x, y)
        mb.cylinder((x, y), 0.68, z - 0.3, z + 0.08, 'curb', seg=24, cap_top=False)
        ring = [(x + rr * math.cos(2 * math.pi * k / 24), y + rr * math.sin(2 * math.pi * k / 24)) for k in range(24) for rr in (0.68,)]
        inner = [(x + 0.56 * math.cos(2 * math.pi * k / 24), y + 0.56 * math.sin(2 * math.pi * k / 24)) for k in range(24)]
        for k in range(24):
            j = (k + 1) % 24
            oface(mb, [(*ring[k], z + 0.08), (*ring[j], z + 0.08), (*inner[j], z + 0.08), (*inner[k], z + 0.08)], 'curb', (0, 0, 1))
        oface(mb, [(*p, z + 0.03) for p in inner], 'dirt', (0, 0, 1))
    return [mb]


def north_box(A, B, C, z0, ZB=10.8, rows=None):
    """백주년기념관's north end (2010 roadview from the road along its north side, reference/고증.md 3.4): the north-east
    face (A -> B, towards 광혜원) and the north-north-west side (B -> C) of the box (centennial), ZB high, three rows of
    strip windows in its lower part in the same grey panels as the podium, the plain wall above."""
    mb = MeshBuilder('lm_centennial_north')
    A, B, C = Vector(A), Vector(B), Vector(C)
    W = 'stone_ashlar'
    # sills over the hall's datum: the 2010-12 roadview from the north road (1016786960, zoom 0, the north-north-west face
    # between the paving at its foot and its coping, reference/고증/3.4 「북쪽 면의 창 띠와 발치」) has the lowest row's
    # sill 3.0 m over the paving (32.5 m 해발 in the 1997 scans, 4.7 m over the hall's datum), the rows 4.6 m apart and
    # 0.65 m high (rows: their sills over the hall's datum; the box now stands at the scans' roof, CENT_SEA, so the rows
    # are the frame's own; without them, three closed up under a lower coping)
    rows = rows or (7.7, 11.8, 15.9)
    for p, q in ((A, B), (B, C)):
        P, L, t, n = edge_P(tuple(p), tuple(q), z0)
        holes = []
        nb = max(1, int((L - 2.0) / 4.4))
        w_ = (L - 2.0) / nb
        for zs_ in rows:
            for k in range(nb):
                holes.append((1.0 + w_ * k + 0.5, 1.0 + w_ * (k + 1) - 0.5, zs_, zs_ + 0.65))
        wall_holes(mb, P, 0.0, L, -3.0, ZB, W, holes)
        for a_, b_, za_, zb_ in holes:
            reveal(mb, P, a_, b_, za_, zb_, 0.25, W)
            glazing(mb, P, a_, b_, za_, zb_, -0.25, max(2, round((b_ - a_) / 1.4)), 1, 'frame_dark')
        for zz in (3.2, 6.0):                                               # the podium's joint bands carried on
            bar(mb, P, 0.0, zz + 0.07, L, zz + 0.07, 0.14, 0.0, 0.04, 'concrete_dark')
        bar(mb, P, -0.1, ZB + 0.25, L + 0.1, ZB + 0.25, 0.5, 0.0, 0.12, W)  # the coping (the box's roof: centennial)
    return mb


# ============================================================================= gothic stone halls
def win_holes(L, z0, nfl, fh, bay, ww=0.6, sill=0.9, head=0.6, s_start=0.0, s_end=None):
    """Window openings of window_grid() with the same arguments, as (s0, s1, z0, z1) rectangles."""
    s_end = L if s_end is None else s_end
    nb = max(1, int(round((s_end - s_start) / bay)))
    bw = (s_end - s_start) / nb
    out = []
    for f in range(nfl):
        zf = z0 + f * fh
        for k in range(nb):
            w = bw * ww
            w0 = s_start + k * bw + (bw - w) / 2
            out.append((w0, w0 + w, zf + sill, zf + fh - head))
    return out


def ivy_patch(iv, P, s0, s1, z0, z1, density, seedoff=0, holes=(), top=None, cover=1.0, mask=None):
    """Boston ivy (담쟁이) on a wall rectangle, as leaf cards.

    As in the photos of 언더우드관 (1990s - 2023): the vines climb from the foot of the wall in broad vertical
    strands that merge into an almost continuous mat; each strand reaches its own height (most of them the
    eaves), and the window openings stay clear (the leaves only lap over their edges).
    holes: (s0, s1, z0, z1) openings to keep clear; top(s): wall top for gables; cover: 0..1 how much of the
    wall the strands cover; mask(s, z): False where the wall stays bare (_stone_ivy_spec).

    Two layers.  The mat: upright cards edge over edge flat on the stone, all with the wall's own normal, so a wall
    is one even dark green whatever cards it is made of; cut straight at the openings and the wall's edges (UVs cut
    with them).  Over it a thinner cover of smaller cards standing a little off the wall, their tops leaning in as
    hanging leaves do, lighter the farther out; and a row of small ones along the edges of the openings and of the
    cover, where a mat would end in a line.  Where the cover thins (between two strands, at their tips) the mat stops
    and the small cards scatter on.

    Every corner of a card carries its wind and shade (corner colour, which blender/bake.py keeps for the leaves; read
    by web/src/materials.js wallLeaf): R the card's phase, G 1 - how far the corner hangs below the card's stalk (m),
    times how loose the card is: the stalk sits a quarter of the card above its middle, so the lower corners
    flutter and the upper ones stay on the vine; cards farther off the wall, at the loose tips of the strands and
    higher up the wall move more; the mat lies still.  B the card's shade under the leaves in front of it."""
    if s1 - s0 < 0.05 or z1 - z0 < 0.05:
        return
    r = random.Random(int(s0 * 13 + z0 * 7 + seedoff * 101))
    H = z1 - z0
    ph = r.uniform(0, 6.283)

    def reach(s):      # how high the strand rooted at s has climbed (fraction of the wall)
        return (0.62 + 0.55 * cover + 0.22 * math.sin(s * 0.23 + ph) + 0.12 * math.sin(s * 0.71 + 2 * ph)
                + 0.08 * math.sin(s * 1.9 + ph))

    def grown(s, z):   # how thick the leaves are at (s, z), 0 .. 1.2: strands with thinner growth between, thin tips
        if z < z0 or z > (z1 if top is None else min(z1, top(s))) or s < s0 or s > s1:
            return 0.0
        if mask is not None and not mask(s, z):
            return 0.0
        g = 0.5 + 0.5 * math.sin(s * 1.15 + ph + 0.6 * math.sin(z * 0.3 + s * 0.2))
        f, rf = (z - z0) / H, reach(s)
        if f > rf:
            return 0.0
        return cover * (0.62 + 0.38 * g) * (1.0 - max(0.0, (f - (rf - 0.18)) / 0.18))

    LAP = 0.05         # m: how far the leaves lap over the edge of an opening
    op = [(a + LAP, b_ - LAP, c + LAP, d - LAP) for a, b_, c, d in holes if b_ - a > 3 * LAP and d - c > 3 * LAP]

    def cell_uv():
        cell = r.randrange(4)
        return (cell % 2) * 0.5, (cell // 2) * 0.5, r.random() < 0.5

    # --- the mat
    PITCH, SZ = 0.82, 1.12
    ns, nz = max(1, int(math.ceil((s1 - s0) / PITCH))), max(1, int(math.ceil(H / PITCH)))
    for i in range(ns):
        for j in range(nz):
            cs, cz = s0 + (i + 0.5) * (s1 - s0) / ns, z0 + (j + 0.5) * H / nz
            js, jz, u = r.uniform(-0.07, 0.07), r.uniform(-0.07, 0.07), r.random()
            u0, v0, flip = cell_uv()
            if any(a < cs < b_ and c < cz < d for a, b_, c, d in op) or grown(cs, cz) < 0.40 + 0.22 * u:
                continue
            a0, a1, b0, b1 = cs + js - SZ / 2, cs + js + SZ / 2, cz + jz - SZ / 2, cz + jz + SZ / 2
            x0, x1, y0, y1 = max(a0, s0), min(a1, s1), max(b0, z0), min(b1, z1)
            if top is not None:
                y1 = min(y1, top(x0), top(x1))
            for a, b_, c, d in op:                         # cut back to the opening's edge, on the side it reaches least over
                if x0 < b_ and x1 > a and y0 < d and y1 > c:
                    k = min(((x1 - a, 0), (b_ - x0, 1), (y1 - c, 2), (d - y0, 3)))[1]
                    x1, x0 = (a, x0) if k == 0 else (x1, b_) if k == 1 else (x1, x0)
                    y1, y0 = (c, y0) if k == 2 else (y1, d) if k == 3 else (y1, y0)
            if x1 - x0 < 0.12 or y1 - y0 < 0.12:
                continue
            fu = lambda x: u0 + 0.5 * ((a1 - x) if flip else (x - a0)) / SZ
            fv = lambda y: v0 + 0.5 * (y - b0) / SZ
            off = 0.03 + 0.012 * ((i + j) % 2) + 0.008 * u
            iv.face([P(x0, y0, off), P(x1, y0, off), P(x1, y1, off), P(x0, y1, off)], 'leaf_ivy',
                    uvs=[(fu(x0), fv(y0)), (fu(x1), fv(y0)), (fu(x1), fv(y1)), (fu(x0), fv(y1))],
                    col=[(0.0, 1.0, 0.64 + 0.06 * u, 1.0)] * 4)

    # --- the leaves in front
    def card(s, z, sz, off, loose, shade):
        t = r.uniform(-0.35, 0.35)
        ca, sa = math.cos(t) * sz / 2, math.sin(t) * sz / 2
        lean = 0.10 * sz                                   # the lower edge stands off, the upper lies on the vine
        u0, v0, flip = cell_uv()
        pts = [(-ca + sa, -sa - ca), (ca + sa, sa - ca), (ca - sa, sa + ca), (-ca - sa, -sa + ca)]
        uv = [(u0, v0), (u0 + .5, v0), (u0 + .5, v0 + .5), (u0, v0 + .5)]
        if flip:
            uv = [uv[1], uv[0], uv[3], uv[2]]
        loose *= (0.75 + 1.5 * max(0.0, off - 0.04)) * (0.6 + 0.4 * min(1.0, max(0.0, z / 10.0)))
        stalk, phase = 0.25 * sz, r.random()
        iv.face([P(s + x, z + y, max(0.025, off - lean * y / sz)) for x, y in pts], 'leaf_ivy', uvs=uv,
                col=[(phase, 1.0 - min(1.0, max(0.0, stalk - y) * loose), shade, 1.0) for x, y in pts])

    clear = lambda s, z, m: not any(a - m < s < b_ + m and c - m < z < d + m for a, b_, c, d in op)
    for k in range(int((s1 - s0) * H * density * 0.30)):
        s, z = r.uniform(s0, s1), z0 + H * r.random() ** 0.92
        sz, off, u = r.uniform(0.34, 0.60), r.uniform(0.06, 0.18), r.random()
        g = grown(s, z)
        if u > g or not clear(s, z, 0.36 * sz):
            continue
        card(s, z, sz, off, 1.0 + 0.6 * (g < 0.45), 0.66 + 1.1 * (off - 0.06) + (0.05 if g < 0.45 else 0.0))
    for a, b_, c, d in op:                                 # along the openings
        for p0, p1, q0, q1, ds, dz in ((a, a, c, d, -1, 0), (b_, b_, c, d, 1, 0), (a, b_, d, d, 0, 1), (a, b_, c, c, 0, -1)):
            L = (p1 - p0) + (q1 - q0)
            m = int(L / 0.52)
            for k in range(m):
                t = (k + r.uniform(0.2, 0.8)) / m
                sz = r.uniform(0.32, 0.50)
                s, z = p0 + (p1 - p0) * t + ds * 0.36 * sz, q0 + (q1 - q0) * t + dz * 0.36 * sz
                if grown(s, z) > 0.42 and clear(s, z, 0.2 * sz):
                    card(s, z, sz, r.uniform(0.05, 0.10), 0.7, r.uniform(0.66, 0.78))


WALK_FACES = []       # world-space quads (4 points each): the smoothed surface of every flight, exported as the invisible
                      # 'walk_stairs' mesh the walker is raycast against (web/src/main.js)


def local_ground(mb):
    """Terrain height in a builder's local frame (relative to its z origin): ground_local(lx, ly).  The top of the
    bilinear and the drawn (triangulated) surface, so that what is placed on it is never buried."""
    def g(lx, ly):
        w = mb.xf @ Vector((lx, ly, 0.0))
        return ground_top(w.x, w.y) - mb.xf.translation.z
    return g


def across(gfn, x0, x1, y, n=6):
    """Highest ground along the line y from x0 to x1: a flight's foot has to clear the whole width, not just its middle
    (on a cross slope the uphill end of the bottom tread went under the grass)."""
    return max(gfn(x0 + (x1 - x0) * k / n, y) for k in range(n + 1))


def lift_base(z0, cx, cy, ang, d, zl, rise):
    """Raise a building's floor so the landing zl stands `rise` m above the ground d m in front of its wall."""
    g = ground(cx + math.sin(ang) * d, cy - math.cos(ang) * d)
    return max(z0, g - zl + rise)


WALK_PAD = 0.05      # m every walk face is pushed out in its own plane (pad_walk_face)


def pad_walk_face(q, e=WALK_PAD):
    """A walk face pushed out by e at every edge, in its own plane.  Faces that only meet at an edge (the chords of one
    arc cut at different steps, a landing clipped along a flight's top riser, a deck's plates) leave slits of a few
    millimetres to two centimetres between them, and the walker's ground ray (web/src/player.js groundAt) falls through
    them to the ground under a deck or a terrace: the walker drops 1 - 7 m and is shut in underneath.  Padded, the
    faces overlap.  The faces are never drawn; a planter's soil (inset 0.2 m from its edges so the walker does not step
    onto it) keeps 0.15 m.  Each corner moves along its bisector (miter at most 3 e); its height follows the two edges
    that meet there."""
    pts = []
    for p in q:
        if not pts or (abs(p[0] - pts[-1][0]) + abs(p[1] - pts[-1][1]) + abs(p[2] - pts[-1][2])) > 1e-6:
            pts.append(tuple(p))
    if len(pts) > 1 and (abs(pts[0][0] - pts[-1][0]) + abs(pts[0][1] - pts[-1][1]) + abs(pts[0][2] - pts[-1][2])) <= 1e-6:
        pts.pop()
    n = len(pts)
    if n < 3:
        return q
    ar = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n)) / 2
    if abs(ar) < 1e-4:                                    # (upright or degenerate: as it is)
        return q
    sg = 1.0 if ar > 0 else -1.0
    out = []
    for i in range(n):
        (px, py, pz), (cx, cy, cz), (nx, ny, nz) = pts[i - 1], pts[i], pts[(i + 1) % n]
        e1x, e1y, e2x, e2y = cx - px, cy - py, nx - cx, ny - cy
        l1, l2 = math.hypot(e1x, e1y), math.hypot(e2x, e2y)
        if l1 < 1e-6 or l2 < 1e-6:
            out.append((cx, cy, cz))
            continue
        n1x, n1y = sg * e1y / l1, -sg * e1x / l1             # outward normals of the two edges
        n2x, n2y = sg * e2y / l2, -sg * e2x / l2
        mx, my = n1x + n2x, n1y + n2y
        ml = math.hypot(mx, my)
        if ml < 1e-6:
            out.append((cx, cy, cz))
            continue
        mx, my = mx / ml, my / ml
        k = e / max(mx * n1x + my * n1y, 1.0 / 3.0)
        dx, dy = mx * k, my * k
        # the height along (dx, dy) from the corner's two edges: (dx, dy) = a * e1 + b * e2
        det = e1x * e2y - e1y * e2x
        if abs(det) > 1e-9:
            a = (dx * e2y - dy * e2x) / det
            b = (e1x * dy - e1y * dx) / det
            dz = a * (cz - pz) + b * (nz - cz)
        else:
            dz = 0.0
        out.append((cx + dx, cy + dy, cz + dz))
    return out


def walk_mesh():
    mb = MeshBuilder('walk_stairs')
    for q in WALK_FACES:
        q = pad_walk_face(q)
        mb.face(q, 'concrete')
        mb.face(q[::-1], 'concrete')
    WALK_FACES.clear()
    return mb


def step_walk(mb, width, t_end, gfn, rise=0.15, tread_min=0.32, mat='stone_step', kerb_mat='concrete', kerb=0.15):
    """Steps that go down a bank with the ground, in a builder's local frame: from the origin (on the level ground, z 0)
    along -y to t_end.  A riser wherever the highest ground across the walk has fallen one rise under the tread (never
    two closer than tread_min), so that every tread sits on the bank, at most a rise over it; each tread a solid block
    down into the ground; a low kerb either side stepping down with the treads; walked on as one ramp through the
    nosings.  gfn: local_ground(mb)."""
    hw = width / 2
    g = lambda t: across(gfn, -hw - kerb, hw + kerb, -t)
    z, t, last = 0.0, 0.0, 0.0
    nose = [(0.0, 0.0)]                                  # (t, z) of each riser's top edge
    while t < t_end:
        t += 0.05
        if g(t) <= z - rise and t - last >= tread_min:
            nose.append((t, z))
            z -= rise
            last = t
    if len(nose) < 2:
        return 0
    ends = [n_[0] for n_ in nose[1:]] + [t_end]
    zs = [0.0] + [n_[1] - rise for n_ in nose[1:]]
    for (t0, _), t1, zt in zip(nose, ends, zs):
        if t0 == 0.0 and zt == 0.0 and t1 - t0 > 0.0:
            t0 = max(0.0, t1 - 1.2)                      # (on the level ground: only the head tread)
        lo = min(min(gfn(x_, -tt) for x_ in (-hw - kerb, 0.0, hw + kerb) for tt in (t0, t1)), zt) - 0.6
        mb.box((0.0, -(t0 + t1) / 2, (zt + lo) / 2), (width, t1 - t0 + 0.02, zt - lo), mat)
        for sg in (-1, 1):                               # the kerbs, a step down with each tread
            mb.box((sg * (hw + kerb / 2), -(t0 + t1) / 2, (zt + 0.12 + lo) / 2), (kerb, t1 - t0 + 0.02, zt + 0.12 - lo), kerb_mat)
    W_ = lambda lx, ly, lz: tuple(mb.xf @ Vector((lx, ly, lz)))
    pts = nose + [(t_end, zs[-1])]
    for (ta, za), (tb, zb) in zip(pts, pts[1:]):
        WALK_FACES.append([W_(-hw, -ta + 0.05, za), W_(hw, -ta + 0.05, za), W_(hw, -tb - 0.05, zb), W_(-hw, -tb - 0.05, zb)])
    print('용재관 진달래동산 계단: %d risers over %.1f m, %.2f m down' % (len(nose) - 1, t_end, -zs[-1]))
    return len(nose) - 1


def stair_flight(mb, x, y_face, width, zl, n=8, mat='stone_granite', landing=1.8, tread=0.36, flare=0.35,
                 cheek=0.0, cheek_mat=None, newel=False, rail=False, ground=-1.2, zbot=-0.15, gfn=None, maxrise=0.18,
                 rail_mat='metal_dark', risers=None, recess=1.2, foot_slab=True):
    """A straight entrance flight in a builder's local frame, going down towards -y from the wall at y_face.
    zl: top of the landing in front of the door; n risers (rise = (zl - ground_level) / n, ground_level ~ -0.15);
    each tread is a solid block down to `ground`, the lowest ones a little wider (flare) like the real granite steps.
    cheek: thickness of the low sloped side walls (0 = none); newel: a squared post with a cap at the foot of each;
    rail: slim metal handrails along the flight.  risers: a counted number of risers (with gfn), whatever their rise.
    foot_slab: the n-th block, a slab at the ground's level one tread out beyond the last riser (False: the last
    riser stands on the ground itself, as where the flight's foot meets a road)."""
    cheek_mat = cheek_mat or mat
    if gfn is not None:
        # as many risers as the ground in front needs: the foot of the flight stands on the terrain, all across it
        hf0 = width / 2 + flare
        for n in ([risers] if risers else range(2, 19)):
            zbot = across(gfn, x - hf0, x + hf0, y_face - landing - n * tread) - 0.04
            if (zl - zbot) / n <= maxrise:
                break
        zbot = min(zbot, zl - 0.2)
        ground = min(ground, zbot - 1.0)
    rise = (zl - zbot) / n
    mb.box((x, y_face - landing / 2 + recess / 2, (zl + ground) / 2), (width, landing + recess, zl - ground), mat,
           mats={'top': mat})                                               # landing, running into the recess
    for k in range(1, n + 1 if foot_slab else n):
        top = zl - k * rise
        y1 = y_face - landing - (k - 1) * tread
        w = width + 2 * flare * (k / n)
        mb.box((x, y1 - tread / 2 + 0.02, (top + ground) / 2), (w, tread + 0.04, top - ground), mat)
    y_foot = y_face - landing - n * tread
    # walkable surface: the landing and one smooth ramp through the middle of the treads
    hw = width / 2
    W_ = lambda lx, ly, lz: tuple(mb.xf @ Vector((lx, ly, lz)))
    # (the landing runs 1.2 m on into a recessed doorway, e.g. 대우관 별관's: walked on all the way to the door)
    WALK_FACES.append([W_(x - hw, y_face + recess - 0.05, zl), W_(x + hw, y_face + recess - 0.05, zl), W_(x + hw, y_face - landing, zl), W_(x - hw, y_face - landing, zl)])
    hf_ = hw + flare
    WALK_FACES.append([W_(x - hw, y_face - landing, zl), W_(x + hw, y_face - landing, zl), W_(x + hf_, y_foot, zbot), W_(x - hf_, y_foot, zbot)])
    if cheek:
        for sg in (-1, 1):
            xo = x + sg * (width / 2 + flare * 0.6 + cheek / 2)
            hz0, hz1 = zl + 0.55, zbot + 0.35
            # coping wall: level beside the landing (so that its top stays over the landing's edge: 2026-11-15, the
            # walker stepped off a high landing's sides where the wedge from the wall had already sunk under it), then
            # a wedge down to the foot of the flight
            ya, yl, yb = y_face + 0.4, y_face - landing, y_foot - 0.1
            xa, xb = xo - cheek / 2, xo + cheek / 2
            # (both faces: the walker on the landing feels the inner one; with the flare the outer one is beyond its reach)
            for xf_, out_ in ((xa, -1), (xb, 1)):
                if out_ > 0:                                  # (facing +x)
                    mb.quad((xf_, yb, ground), (xf_, yl, ground), (xf_, yl, hz0), (xf_, yb, hz1), cheek_mat)
                    mb.quad((xf_, yl, ground), (xf_, ya, ground), (xf_, ya, hz0), (xf_, yl, hz0), cheek_mat)
                else:                                         # (facing -x)
                    mb.quad((xf_, yl, ground), (xf_, yb, ground), (xf_, yb, hz1), (xf_, yl, hz0), cheek_mat)
                    mb.quad((xf_, ya, ground), (xf_, yl, ground), (xf_, yl, hz0), (xf_, ya, hz0), cheek_mat)
            mb.quad((xa, yb, hz1), (xb, yb, hz1), (xb, yl, hz0), (xa, yl, hz0), cheek_mat)       # sloping top
            mb.quad((xa, yl, hz0), (xb, yl, hz0), (xb, ya, hz0), (xa, ya, hz0), cheek_mat)       # level top
            mb.quad((xa, yb, ground), (xa, yb, hz1), (xb, yb, hz1), (xb, yb, ground), cheek_mat)  # foot end
            mb.quad((xb, ya, ground), (xb, ya, hz0), (xa, ya, hz0), (xa, ya, ground), cheek_mat)  # wall end
            if newel:
                mb.box((xo, yb + 0.1, hz1 + 0.35), (cheek + 0.2, cheek + 0.2, 0.9), cheek_mat)
                mb.box((xo, yb + 0.1, hz1 + 0.85), (cheek + 0.35, cheek + 0.35, 0.18), 'stone_trim')
    if rail:
        for sg in (-1, 1):
            xr = x + sg * (width / 2 + 0.05)
            yb, ya = y_foot + 0.2, y_face - landing + 0.3
            hb, ha = zbot + 0.95, zl + 0.95
            nr = 12
            for j in range(nr):
                t0, t1 = j / nr, (j + 1) / nr
                mb.quad((xr - 0.025, yb + (ya - yb) * t0, hb + (ha - hb) * t0), (xr + 0.025, yb + (ya - yb) * t0, hb + (ha - hb) * t0),
                        (xr + 0.025, yb + (ya - yb) * t1, hb + (ha - hb) * t1), (xr - 0.025, yb + (ya - yb) * t1, hb + (ha - hb) * t1), rail_mat)
            for yy in (yb, ya):
                zz = hb + (ha - hb) * ((yy - yb) / (ya - yb))
                mb.box((xr, yy, zz - 0.45), (0.06, 0.06, 0.9), rail_mat)
    note_entrance(mb, width / 2 + flare + cheek + 0.6, y_face + 1.2, y_foot - 1.0, x)
    return y_foot


def lamp_post(mb, x, y, h=3.6, globe='plaster_white', z=0.0):
    """A cast-iron post with a white globe lamp, like those beside the 대우관 별관 steps (standing on z)."""
    mb.cylinder((x, y), 0.09, z - 0.6, z + h, 'metal_dark', seg=8, cap_top=False)
    mb.cylinder((x, y), 0.17, z - 0.6, z + 0.3, 'metal_dark', seg=8, cap_top=False)
    mb.cylinder((x, y), 0.2, z + h, z + h + 0.22, globe, seg=12, r1=0.3)
    mb.cylinder((x, y), 0.3, z + h + 0.22, z + h + 0.5, globe, seg=12, r1=0.2)
    mb.cylinder((x, y), 0.22, z + h + 0.5, z + h + 0.6, 'metal_dark', seg=10)


ENTRANCES = []        # world-space zones over every entrance flight (web/public/data/entrances.json): the web app
                      # moves the clipped shrubs of the building aprons off the steps


def note_entrance(mb, hw, y0, y1, x=0.0):
    """Record the zone |x' - x| <= hw, y1 <= y <= y0 (local frame, the flight going down towards -y) of a flight."""
    o = mb.xf @ Vector((x, y0, 0.0))
    u = (mb.xf.to_3x3() @ Vector((1.0, 0.0, 0.0))).normalized()
    v = (mb.xf.to_3x3() @ Vector((0.0, -1.0, 0.0))).normalized()
    ENTRANCES.append(dict(o=[round(o.x, 2), round(o.y, 2)], u=[round(u.x, 4), round(u.y, 4)], v=[round(v.x, 4), round(v.y, 4)],
                          hw=round(hw, 2), len=round(y0 - y1, 2)))


def bar(mb, P, sa, za, sb, zb, w, d0, d1, mat, ends=False):
    """A square-section member in a wall plane P(s, z, d) from (sa, za) to (sb, zb), w wide, from depth d0 to d1."""
    ds, dz = sb - sa, zb - za
    L = math.hypot(ds, dz) or 1e-6
    ns, nz = -dz / L * w / 2, ds / L * w / 2
    A, B, C, D = (sa + ns, za + nz), (sb + ns, zb + nz), (sb - ns, zb - nz), (sa - ns, za - nz)
    mb.quad(P(*D, d1), P(*C, d1), P(*B, d1), P(*A, d1), mat)
    mb.quad(P(*A, d1), P(*B, d1), P(*B, d0), P(*A, d0), mat)
    mb.quad(P(*C, d1), P(*D, d1), P(*D, d0), P(*C, d0), mat)
    if ends:
        mb.quad(P(*D, d0), P(*D, d1), P(*A, d1), P(*A, d0), mat)
        mb.quad(P(*B, d0), P(*B, d1), P(*C, d1), P(*C, d0), mat)


# glazing of the old halls' front doors, from the photos: 언더우드관 a pair of leaves of small square panes under a
# glazed transom (reference/언더우드관_정면_2016.jpg, 언더우드관_2024_여름_정원.jpg), 스팀슨관 and 아펜젤러관 dark leaves
# glazed above a solid lower panel (reference/스팀슨관_정면_2016.jpg, 아펜젤러관_정면_2016.jpg), 연희관 four glazed
# leaves under a transom of upright panes (reference/연희관_정면_2023.jpg),
# 대우관 plain dark-framed glass (reference/대우관_정면_전경.jpg).  All black-painted steel, none of them wooden.
DOOR_STYLES = {
    #          leaves, panes across x up per leaf (0 = one pane), solid lower panel, members, transom panes
    'grid':   dict(leaves=2, cols=3, rows=5, panel=0.22, fw=0.09, mw=0.035, tcols=3),
    'panel':  dict(leaves=2, cols=2, rows=3, panel=0.95, fw=0.1, mw=0.04, tcols=2),
    'four':   dict(leaves=4, cols=2, rows=5, panel=0.2, fw=0.08, mw=0.035, tcols=2, plain_inner=True),
    'modern': dict(leaves=4, cols=0, rows=0, panel=0.12, fw=0.07, mw=0.0, tcols=1),
}


def glazed_door(mb, P, s0, s1, zd, zs, kind, d, style='grid'):
    """Black steel-framed glass doors and transom filling an arched opening [s0, s1] at depth d of a wall P."""
    st = DOOR_STYLES[style]
    apts = arch_points(s0, s1, zs, kind, 14)

    def arch_z(s):
        for (sa, za), (sb, zb) in zip(apts, apts[1:]):
            if sa <= s <= sb:
                return za + (zb - za) * (s - sa) / max(sb - sa, 1e-6)
        return zs
    F, G, H = 'door_frame', 'glass_door', 'frame_silver'
    fw, mw = st['fw'], st['mw']
    f0, f1 = d, d + 0.07                    # frame depth: glass at the back, members standing in front
    m1 = d + 0.04
    zt = min(zd + 2.45, zs - 0.08)          # head of the leaves = transom bar
    mb.quad(P(s0, zd, d), P(s1, zd, d), P(s1, zs, d), P(s0, zs, d), G)
    for (sa, za), (sb, zb) in zip(apts, apts[1:]):
        mb.quad(P(sa, zs, d), P(sb, zs, d), P(sb, zb, d), P(sa, za, d), G)
    # outer frame: jambs, the arch, the transom bar
    bar(mb, P, s0 + fw / 2, zd, s0 + fw / 2, zs, fw, f0, f1, F)
    bar(mb, P, s1 - fw / 2, zd, s1 - fw / 2, zs, fw, f0, f1, F)
    for (sa, za), (sb, zb) in zip(apts, apts[1:]):
        bar(mb, P, sa, za - fw / 2, sb, zb - fw / 2, fw, f0, f1, F)
    bar(mb, P, s0, zt, s1, zt, fw * 1.3, f0, f1 + 0.01, F)
    nlv = st['leaves']
    lw = (s1 - s0) / nlv
    lines = []
    for k in range(nlv):
        a, b = s0 + k * lw, s0 + (k + 1) * lw
        if k:
            bar(mb, P, a, zd, a, zt, fw * 1.2, f0, f1 + 0.01, F)          # meeting stiles
        lines.append(a)
        ia, ib = a + fw / 2, b - fw / 2
        zp = zd + st['panel']
        if st['panel'] > 0.3:            # solid lower panel with a raised field
            mb.quad(P(ia, zd, m1), P(ib, zd, m1), P(ib, zp, m1), P(ia, zp, m1), F)
            mb.quad(P(ia + 0.12, zd + 0.12, m1 + 0.015), P(ib - 0.12, zd + 0.12, m1 + 0.015), P(ib - 0.12, zp - 0.12, m1 + 0.015),
                    P(ia + 0.12, zp - 0.12, m1 + 0.015), F)
        bar(mb, P, ia, zp, ib, zp, fw, f0, f1, F)                           # bottom rail
        if st['panel'] <= 0.3:
            mb.quad(P(ia, zd, m1), P(ib, zd, m1), P(ib, zp - fw / 2, m1), P(ia, zp - fw / 2, m1), F)
        cols, rows = st['cols'], st['rows']
        if st.get('plain_inner') and 0 < k < nlv - 1:
            cols, rows = 1, 2
        for c in range(1, cols):
            s = ia + (ib - ia) * c / cols
            bar(mb, P, s, zp, s, zt, mw, f0, m1 + 0.02, F)
        for r in range(1, rows):
            z = zp + (zt - zp) * r / rows
            bar(mb, P, ia, z, ib, z, mw if cols > 1 else fw, f0, m1 + 0.02, F)
        if k in (nlv // 2 - 1, nlv // 2):
            hs = b - 0.16 if k == nlv // 2 - 1 else a + 0.16
            bar(mb, P, hs, zd + 0.95, hs, zd + 1.3, 0.03, f1, f1 + 0.06, H, ends=True)   # pull handles
    lines.append(s1)
    # transom: upright bars under the arch on the leaf lines (and between them)
    tc = max(1, st['tcols'])
    for k in range(nlv):
        for c in range(tc):
            s = lines[k] + (lines[k + 1] - lines[k]) * c / tc
            if s0 + 0.05 < s < s1 - 0.05:
                bar(mb, P, s, zt, s, arch_z(s) - 0.03, mw * 1.4 if c else fw, f0, m1 + 0.02, F)


def vestibule(mb, P, s0, s1, zf, zc, d0, depth, lights=2):
    """The entrance hall behind a glazed front door (issue #5; reference/언더우드관_정면_2016.jpg and
    언더우드관_2024_여름_정원.jpg show a bright hall and its far windows through the panes, 연희관_정면_2023.jpg the lit
    lobby through an open leaf): a shallow room [s0, s1] x [zf, zc] reaching `depth` m in from the door plane d0 of the
    wall P(s, z, d) (d < 0 inwards).  Pale stone floor, plastered walls with a stone dado, a coffered ceiling with
    lamps, and a pair of dark inner doors in the back wall.  The surfaces glow a little of their own, as no sunlight
    reaches in."""
    d1 = d0 - depth
    mb.quad(P(s0, zf, d0), P(s1, zf, d0), P(s1, zf, d1), P(s0, zf, d1), 'hall_floor')
    mb.quad(P(s0, zc, d1), P(s1, zc, d1), P(s1, zc, d0), P(s0, zc, d0), 'hall_wall')
    zw = zf + 1.0                                                  # stone dado below the plaster
    for s, sg in ((s0, 1), (s1, -1)):
        a, b = (d0, d1) if sg > 0 else (d1, d0)
        mb.quad(P(s, zf, a), P(s, zf, b), P(s, zw, b), P(s, zw, a), 'hall_floor')
        mb.quad(P(s, zw, a), P(s, zw, b), P(s, zc, b), P(s, zc, a), 'hall_wall')
    mb.quad(P(s0, zf, d1), P(s1, zf, d1), P(s1, zw, d1), P(s0, zw, d1), 'hall_floor')
    mb.quad(P(s0, zw, d1), P(s1, zw, d1), P(s1, zc, d1), P(s0, zc, d1), 'hall_wall')
    sm, dw = (s0 + s1) / 2, min(1.8, (s1 - s0) * 0.45)            # inner doors further in
    zt = min(zf + 2.4, zc - 0.25)
    mb.quad(P(sm - dw / 2, zf + 0.01, d1 + 0.02), P(sm + dw / 2, zf + 0.01, d1 + 0.02), P(sm + dw / 2, zt, d1 + 0.02),
            P(sm - dw / 2, zt, d1 + 0.02), 'wood_dark')
    bar(mb, P, sm, zf, sm, zt, 0.04, d1 + 0.02, d1 + 0.05, 'door_frame')
    bar(mb, P, sm - dw / 2 - 0.06, zt + 0.03, sm + dw / 2 + 0.06, zt + 0.03, 0.12, d1 + 0.02, d1 + 0.08, 'stone_trim', ends=True)
    for k in range(lights):                                        # ceiling lamps
        dd = d0 - depth * (k + 0.5) / lights
        mb.quad(P(sm - 0.35, zc - 0.03, dd - 0.35), P(sm + 0.35, zc - 0.03, dd - 0.35), P(sm + 0.35, zc - 0.03, dd + 0.35),
                P(sm - 0.35, zc - 0.03, dd + 0.35), 'hall_light')


def shopfront(mb, P, s0, s1, z0, z1, d, bays=6, door_h=2.35, frame='frame_silver'):
    """A modern aluminium-framed glass screen filling [s0, s1] x [z0, z1] at depth d of a wall P: fixed lights, a pair
    of glass doors in the middle bay(s), a transom bar over them (대우관's door under its podium arch)."""
    G, F = 'glass_door', frame
    mb.quad(P(s0, z0, d), P(s1, z0, d), P(s1, z1, d), P(s0, z1, d), G)
    f0, f1 = d, d + 0.08
    zt = z0 + door_h
    for k in range(bays + 1):
        s = s0 + (s1 - s0) * k / bays
        bar(mb, P, s, z0, s, z1, 0.09, f0, f1, F)
    for z in (z0 + 0.05, zt, z1 - 0.05):
        bar(mb, P, s0, z, s1, z, 0.1, f0, f1, F)
    mid = [(s0 + (s1 - s0) * k / bays) for k in (bays // 2 - 1, bays // 2, bays // 2 + 1)]
    for a, b in zip(mid, mid[1:]):                                  # the two door leaves: handles and kick rails
        hs = b - 0.18 if a == mid[0] else a + 0.18
        bar(mb, P, hs, z0 + 0.85, hs, z0 + 1.5, 0.035, f1, f1 + 0.07, F, ends=True)
        bar(mb, P, a, z0 + 0.22, b, z0 + 0.22, 0.2, f0, f1, F)


def sloped_wall(mb, x0, x1, prof, gnd, wall, cap='stone_trim', ct=0.14):
    """A solid side wall between x0 < x1 whose top follows prof [(y, z), ...] (y decreasing), down to gnd, with a pale
    stone coping ct deep along its top."""
    for (ya, za), (yb, zb) in zip(prof, prof[1:]):
        for x, sg in ((x0, -1), (x1, 1)):
            q = [(x, ya, gnd), (x, yb, gnd), (x, yb, zb - ct), (x, ya, za - ct)]
            c = [(x, ya, za - ct), (x, yb, zb - ct), (x, yb, zb), (x, ya, za)]
            if sg > 0:
                q, c = q[::-1], c[::-1]
            mb.face(q, wall)
            mb.face(c, cap)
        mb.quad((x0, ya, za), (x0, yb, zb), (x1, yb, zb), (x1, ya, za), cap)
    (ya, za), (yb, zb) = prof[0], prof[-1]
    mb.quad((x1, ya, gnd), (x0, ya, gnd), (x0, ya, za), (x1, ya, za), wall)
    mb.quad((x0, yb, gnd), (x1, yb, gnd), (x1, yb, zb), (x0, yb, zb), wall)


def pedestal(mb, x, y, top, gnd, wall, w=0.64):
    """A square stone post at the ends of a flight: rubble shaft, pale cap with a low hipped top."""
    mb.box((x, y, (gnd + top - 0.3) / 2), (w, w, top - 0.3 - gnd), wall, skip=('bottom',))
    mb.box((x, y, top - 0.21), (w + 0.12, w + 0.12, 0.18), 'stone_trim', skip=('bottom',))
    h0, h1, a, b = top - 0.12, top, (w + 0.06) / 2, 0.14
    for (p, q) in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))):
        mb.face([(x + p[0] * a, y + p[1] * a, h0), (x + q[0] * a, y + q[1] * a, h0),
                 (x + q[0] * b, y + q[1] * b, h1), (x + p[0] * b, y + p[1] * b, h1)], 'stone_trim')
    mb.face([(x - b, y - b, h1), (x + b, y - b, h1), (x + b, y + b, h1), (x - b, y + b, h1)], 'stone_trim')


def hall_steps(mb, y_face, zl, wu, gfn, wall='stone_rubble', mat='stone_step', rec=0.9, porch=1.3, tread=0.35,
               maxrise=0.16, wl=None, cheeks=True, lamps=False, zone_hw=0.0, split_at=9):
    """The entrance steps of the old stone halls, as in reference/언더우드관_정면_2016.jpg, 스팀슨관_정면_2016.jpg and
    아펜젤러관_정면_2016.jpg:
    a porch from the door out past the arch, then granite treads of ~15 cm risers and 35 cm goings; flights of nine
    risers or more break at a landing, the lower flight a little wider.  Low rubble side walls with a pale coping
    follow the flights and end in square capped posts at the porch, at the landing and at the foot.
    Local frame: the door wall faces -y at y_face (the door itself rec m back), the porch top is zl.  split_at: from
    how many risers on the flight breaks at a landing (연희관's seventeen run in one).  Returns the y of the foot."""
    wl = wl or wu + 1.4
    T = tread
    y_p = y_face - porch
    for n in range(2, 31):
        split = n >= split_at
        nl = max(3, round(n * 0.36)) if split else 0
        nu = n - nl
        mid = 1.6 if split else 0.0
        y_foot = y_p - (nu - 1) * T - mid - (nl - 1) * T if split else y_p - (n - 1) * T
        hx = (wl if split else wu) / 2 + (0.5 if cheeks else 0.0)
        zbot = across(gfn, -hx, hx, y_foot - 0.6) - 0.03
        if (zl - zbot) / n <= maxrise:
            break
    zbot = min(zbot, zl - 0.3)
    rise = (zl - zbot) / n
    gnd = min(-1.2, zbot - 1.0)
    ct = 0.5 if cheeks else 0.0
    hu, hl = wu / 2, wl / 2
    yw = y_face + rec
    mb.box((0, (yw + y_p) / 2, (zl + gnd) / 2), (wu + 2 * ct, yw - y_p, zl - gnd), mat, skip=('bottom',))   # porch
    nup = nu if split else n
    for k in range(1, nup):
        top = zl - k * rise
        mb.box((0, y_p - (k - 0.5) * T + 0.01, (top + gnd) / 2), (wu, T + 0.02, top - gnd), mat, skip=('bottom',))
    W_ = lambda lx, ly, lz: tuple(mb.xf @ Vector((lx, ly, lz)))

    def walk(x0, x1, ya, za, yb, zb):
        WALK_FACES.append([W_(x0, ya, za), W_(x1, ya, za), W_(x1, yb, zb), W_(x0, yb, zb)])
    walk(-hu, hu, yw - 0.05, zl, y_p, zl)
    xu, xl = hu + ct / 2, hl + ct / 2
    if split:
        zm = zl - nu * rise
        yb_ = y_p - (nu - 1) * T                 # back edge of the landing
        y_m = yb_ - mid                          # its nosing
        mb.box((0, (yb_ + y_m) / 2, (zm + gnd) / 2), (wl, mid, zm - gnd), mat, skip=('bottom',))
        for j in range(1, nl):
            top = zm - j * rise
            mb.box((0, y_m - (j - 0.5) * T + 0.01, (top + gnd) / 2), (wl, T + 0.02, top - gnd), mat, skip=('bottom',))
        walk(-hu, hu, y_p, zl, y_p - nu * T, zm)
        walk(-hl, hl, yb_, zm, y_m, zm)
        walk(-hl, hl, y_m, zm, y_m - nl * T, zbot)
        if cheeks:
            for sg in (-1, 1):
                x0, x1 = sorted((sg * hu, sg * (hu + ct)))
                sloped_wall(mb, x0, x1, [(y_face, zl + 0.78), (y_p, zl + 0.78), (yb_ + 0.2, zm + rise + 0.78)], gnd, wall)
                pedestal(mb, sg * xu, y_p + 0.25, zl + 1.08, gnd, wall)
                pedestal(mb, sg * xu, yb_ + 0.05, zm + 1.0, gnd, wall)
                x0, x1 = sorted((sg * hl, sg * (hl + ct)))
                sloped_wall(mb, x0, x1, [(yb_ + 0.3, zm + 0.72), (y_m, zm + 0.72), (y_foot + 0.1, zbot + rise + 0.68)], gnd, wall)
                pedestal(mb, sg * xl, y_m + 0.25, zm + 0.98, gnd, wall)
                pedestal(mb, sg * xl, y_foot + 0.25, zbot + 0.95, gnd, wall)
    else:
        walk(-hu, hu, y_p, zl, y_p - n * T, zbot)
        if cheeks:
            for sg in (-1, 1):
                x0, x1 = sorted((sg * hu, sg * (hu + ct)))
                sloped_wall(mb, x0, x1, [(y_face, zl + 0.78), (y_p, zl + 0.78), (y_foot + 0.1, zbot + rise + 0.7)], gnd, wall)
                pedestal(mb, sg * xu, y_p + 0.25, zl + 1.08, gnd, wall)
                pedestal(mb, sg * xu, y_foot + 0.25, zbot + 0.97, gnd, wall)
    if lamps:
        for sg in (-1, 1):
            lamp_post(mb, sg * (max(hu, hl if split else hu) + 1.9), y_foot - 0.5)
    note_entrance(mb, max(zone_hw, (hl if split else hu) + ct + 0.6), y_face + 0.5, y_foot - 1.0)
    return y_foot


def lerp_table(tab, x):
    """y at x of [(x0, y0), (x1, y1), ...] (x rising), held past its ends"""
    if x <= tab[0][0]:
        return tab[0][1]
    for (xa, ya), (xb, yb) in zip(tab, tab[1:]):
        if x <= xb:
            return ya + (yb - ya) * (x - xa) / (xb - xa)
    return tab[-1][1]


def terrace_steps(mb, y_face, zl, wu, tr, y_wall, wall='stone_rubble', mat='stone_step', rec=0.5):
    """스팀슨관's and 아펜젤러관's steps (reference/고증/3.5.3 · 3.5.4: 학교연혁_스팀슨관.jpg, the 2016 front photos, the
    original scans of the vertical aerial photos of July 1997): not one flight but two, with the road along the hall's
    front between them (스팀슨관 has one more flight through its bank by the garden's south-west corner, 아펜젤러관 one by
    the south-east corner).  A short flight from the
    door, low coped kerbs at its sides, down to the road on its terrace; across the road a second flight between coped
    rubble walls with capped posts at its foot, cut into the bank down to the garden.  The terrace and the bank are
    the deck tools/build_campus.py ST_FRONT lays over the ground (drawn by stimson()); the lower flight stands in the
    notch left in it.  tr: campus.json stimson_front (zr0, zg0: the road's and the garden's height at the door's axis
    in the hall's local frame; road: its near and far edge from the wall y_wall; up, low: n risers, T going, w width).
    Local frame of stone_hall: the door's wall faces -y at y_face, the porch's top zl."""
    zr, zg = tr['zr0'], tr['zg0']
    gnd = min(-1.2, zg - 1.0)
    W_ = lambda lx, ly, lz: tuple(mb.xf @ Vector((lx, ly, lz)))

    def walk(x0, x1, ya, za, yb, zb):
        WALK_FACES.append([W_(x0, ya, za), W_(x1, ya, za), W_(x1, yb, zb), W_(x0, yb, zb)])
    # --- the door's flight
    nu, T = tr['up']['n'], tr['up']['T']
    hu, ru = wu / 2, (zl - zr) / tr['up']['n']
    yw, y_p = y_face + rec, y_face - 0.8         # (the porch: room to stand before the door's sill)
    mb.box((0, (yw + y_p) / 2, (zl + gnd) / 2), (wu + 0.7, yw - y_p, zl - gnd), mat, skip=('bottom',))
    for k in range(1, nu):
        top = zl - k * ru
        mb.box((0, y_p - (k - 0.5) * T + 0.01, (top + gnd) / 2), (wu, T + 0.02, top - gnd), mat, skip=('bottom',))
    y_uf = y_p - (nu - 1) * T
    walk(-hu, hu, yw - 0.05, zl, y_p, zl)
    walk(-hu, hu, y_p, zl, y_p - nu * T, zr)
    for sg in (-1, 1):                                    # (the low stone kerbs down its sides)
        x0, x1 = sorted((sg * hu, sg * (hu + 0.35)))
        sloped_wall(mb, x0, x1, [(y_p, zl + 0.2), (y_uf + 0.1, zr + ru + 0.2)], gnd, wall, ct=0.1)
    note_entrance(mb, hu + 0.95, y_face + 0.5, y_uf - 1.0)
    # --- the flights down the bank (tools/build_campus.py TERR flights: s of the axis, w between the cheeks, ct the
    # cheeks, n risers, T going, head the top riser's d, road the bank's top there, zr / zg the road and the walk): a
    # landing at the road's level from the bank's top to the top riser, the treads down to the walk, coped rubble
    # cheeks along both, capped posts at the foot
    def flight(lx, wl, ct, nl, T, y_r, y_h, zrf, zgf):
        hl = wl / 2
        rl = (zrf - zgf) / nl
        y_lf = y_h - (nl - 1) * T
        g_ = min(gnd, zgf - 1.0)
        mb.box((lx, (y_r + 0.3 + y_h) / 2, (zrf + 0.015 + g_) / 2), (wl, y_r + 0.3 - y_h, zrf + 0.015 - g_), mat, skip=('bottom',))
        for k in range(1, nl):
            top = zrf - k * rl
            mb.box((lx, y_h - (k - 0.5) * T + 0.01, (top + g_) / 2), (wl, T + 0.02, top - g_), mat, skip=('bottom',))
        walk(lx - hl, lx + hl, y_r + 0.3, zrf, y_h, zrf)
        walk(lx - hl, lx + hl, y_h, zrf, y_h - nl * T, zgf)
        for sg in (-1, 1):
            x0, x1 = sorted((lx + sg * hl, lx + sg * (hl + ct)))
            sloped_wall(mb, x0, x1, [(y_r + 0.15, zrf + 0.6), (y_h - 0.1, zrf + 0.6), (y_lf + 0.1, zgf + rl + 0.62)], g_, wall)
            pedestal(mb, lx + sg * (hl + ct / 2), y_lf - 0.05, zgf + 1.0, g_, wall)
        return y_lf

    y_lf = None
    for fl in tr['flights']:
        y_lf = flight(fl['s'], fl['w'], fl['ct'], fl['n'], fl['T'], y_wall - fl['road'], y_wall - fl['head'], fl['zr'], fl['zg'])
    # --- 스팀슨관's flight off the terrace's south end down to the plaza (tools/build_campus.py TERR south: s of the top
    # riser, d of the axis), the same make, going down along the front (-x): built in a frame turned a quarter, x' = d out
    # of the wall, y' = s
    sf = tr.get('south')
    if sf:
        xf0 = mb.xf
        mb.xf = xf0 @ Matrix(((0, 1, 0, 0), (-1, 0, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1)))
        flight(sf['d'] - y_wall, sf['w'], sf['ct'], sf['n'], sf['T'], sf['s'], sf['s'], sf['zr'], sf['zg'])
        mb.xf = xf0
    return y_lf


def side_steps(mb, y_face, zl, gfn, sg, hw, y_wall, wall='stone_rubble', mat='stone_step', rec=0.5, fw=2.0, land=1.6,
               T=0.32, maxrise=0.16):
    """The front steps of a hall that stands close to the road before it (교육관's east front over the drive, seen from
    its porch in reference/2003_봄_교육관에서_본_연희관앞정원과_성암관.jpg: the coped side wall of the flight runs down
    along the wall to the north): a landing land m deep before the door, from beyond the door's other side to hw m
    past it on the side sg (+1: +x), then one flight fw m wide down along the wall that way, a solid wall between it and
    the hall's wall at y_wall, a coped side wall on the open side round the landing and the flight, capped posts.
    Local frame of stone_hall: the door's wall faces -y at y_face, the landing's top zl."""
    yo = y_face - land                              # the landing's outer edge
    yw = y_face + rec
    ya, yb = yo, yo + fw                            # the flight, between its open side and the inner wall
    x0 = sg * hw                                    # its head
    for n in range(2, 31):
        x_foot = x0 + sg * (n - 1) * T
        zbot = max(gfn(x_foot + sg * 0.6, ya + (yb - ya) * k / 4) for k in range(5)) - 0.03
        if (zl - zbot) / n <= maxrise:
            break
    zbot = min(zbot, zl - 0.3)
    rise = (zl - zbot) / n
    gnd = min(-1.2, zbot - 1.0)
    xl0 = -sg * (hw + 0.2)                          # the landing's far end
    xa, xb = sorted((xl0, x0))
    mb.box(((xa + xb) / 2, (yw + yo) / 2, (zl + gnd) / 2), (xb - xa, yw - yo, zl - gnd), mat, skip=('bottom',))
    for k in range(1, n):
        top = zl - k * rise
        mb.box((x0 + sg * (k - 0.5) * T, (ya + yb) / 2, (top + gnd) / 2), (T + 0.02, fw, top - gnd), mat, skip=('bottom',))
    x_end = x0 + sg * (n - 1) * T
    W_ = lambda lx, ly, lz: tuple(mb.xf @ Vector((lx, ly, lz)))
    WALK_FACES.append([W_(xa, yw - 0.05, zl), W_(xb, yw - 0.05, zl), W_(xb, yo, zl), W_(xa, yo, zl)])
    WALK_FACES.append([W_(x0, ya, zl), W_(x0, yb, zl), W_(x0 + sg * n * T, yb, zbot), W_(x0 + sg * n * T, ya, zbot)])
    if yb < y_wall - 0.05:                          # the solid wall between the flight and the hall
        xi = sg * (hw - 0.45)                       # (from the porch's side, closing the corner by it)
        uw_wall(mb, (xi, (yb + y_wall) / 2), (x_end + sg * 0.1, (yb + y_wall) / 2),
                lambda f: zl + 0.45 + (zbot + rise + 0.4 - zl - 0.45) * max(0.0, (abs(xi + (x_end - xi) * f) - abs(x0)) / max(1e-3, abs(x_end - x0))),
                gnd, gfn, t=y_wall - yb, wall=wall, clear=-9, n=6)
    xs0, xs1 = xl0 - sg * 0.16, x_end + sg * 0.15         # the open side: round the landing, then down beside the flight
    span = abs(xs1 - xs0)
    def outer_top(f):
        x = xs0 + (xs1 - xs0) * f
        g = sg * (x - x0) / max(1e-3, abs(x_end - x0))
        return zl + 0.85 if g <= 0 else zl + 0.85 + (zbot + rise + 0.8 - zl - 0.85) * min(1.0, g)
    uw_wall(mb, (xs0, yo - 0.16), (xs1, yo - 0.16), outer_top, gnd, gfn, t=0.32, wall=wall, clear=-9, n=10)
    uw_wall(mb, (xl0 - sg * 0.16, yo - 0.32), (xl0 - sg * 0.16, y_wall), lambda f: zl + 0.85, gnd, gfn, t=0.32, wall=wall, clear=-9, n=2)
    for x_, top in ((xl0 - sg * 0.16, zl + 1.15), (x0, zl + 1.15), (x_end + sg * 0.25, zbot + rise + 1.1)):
        pedestal(mb, x_, yo - 0.16, top, gnd, wall, w=0.5)
    note_entrance(mb, span / 2 + 0.6, y_face + 0.5, yo - 1.0, x=(xs0 + xs1) / 2)
    return yo


def flat_portal(mb, W, plinth, fh, wall, bw=7.4, gfn=None, pier=None):
    """대우관 별관's front door (reference/대우관_별관_정면_현관.jpg): a squared, slightly projecting central bay
    in pale stone, a rectangular glass double door deep in a recess under a flat lintel carrying a round medallion,
    stepped pilasters, red diamond tiles beside it, rusticated blocks on the wall corners, and two flights of steps with
    stone planters and round shrubs.  Local frame: front is -y, the wall plane is y = -W/2."""
    y0, pj = -W / 2, 1.3
    yf = y0 - pj
    zb = plinth + fh + 1.4                      # top of the bay
    ow, zo = 3.5, plinth + 3.7                  # opening width / top
    zd = plinth - 0.1                           # threshold
    for sg in (-1, 1):                          # piers either side of the opening
        xc = sg * (ow + (bw - ow) / 2) / 2 + sg * ow / 4 * 0
        mb.box((sg * (ow / 2 + (bw - ow) / 4), y0 - pj / 2, (zb - 0.5) / 2), ((bw - ow) / 2, pj, zb + 0.5), wall)
        mb.box((sg * (bw / 2 - 0.2), yf - 0.1, (zb + zd) / 2), (0.4, 0.2, zb - zd), 'stone_trim')       # stepped pilaster
    mb.box((0, y0 - pj / 2, (zb + zo) / 2), (ow, pj, zb - zo), wall)                                 # lintel
    mb.box((0, yf - 0.1, zb + 0.12), (bw + 0.5, pj + 0.25, 0.26), 'stone_trim')                       # cornice
    mb.box((0, yf - 0.05, zo - 0.08), (ow + 0.3, 0.12, 0.16), 'stone_trim')
    # back of the recess with the glass double door and a glazed transom
    yb = y0 - 0.03
    mb.quad((-ow / 2, yb, zd), (ow / 2, yb, zd), (ow / 2, yb, zo), (-ow / 2, yb, zo), wall)
    dw, dh = 2.9, 3.0
    mb.quad((-dw / 2, yb - 0.02, zd), (dw / 2, yb - 0.02, zd), (dw / 2, yb - 0.02, zd + dh), (-dw / 2, yb - 0.02, zd + dh), 'glass', panes=(1, 1, True))
    mb.quad((-dw / 2, yb - 0.02, zd + dh + 0.1), (dw / 2, yb - 0.02, zd + dh + 0.1), (dw / 2, yb - 0.02, zo - 0.15), (-dw / 2, yb - 0.02, zo - 0.15), 'glass', panes=(1, 1, True))
    for x in (-dw / 2, 0.0, dw / 2):
        mb.box((x, yb - 0.05, (zd + zo - 0.15) / 2), (0.1, 0.06, zo - 0.15 - zd), 'frame_dark')
    for z in (zd + dh + 0.05, zd + 0.05, zo - 0.15):
        mb.box((0, yb - 0.05, z), (dw + 0.1, 0.06, 0.1), 'frame_dark')
    for sg in (-1, 1):
        mb.box((sg * (ow / 2 - 0.05), y0 - pj / 2, (zd + zo) / 2), (0.1, pj, zo - zd), 'stone_trim')    # reveals
    # round medallion over the door
    cz, r = (zo + zb) / 2 + 0.02, 0.5
    ring = [(r * math.cos(2 * math.pi * i / 16), cz + r * math.sin(2 * math.pi * i / 16)) for i in range(16)]
    mb.face([(x, yf - 0.02, z) for x, z in ring][::-1], 'stone_trim')
    ring2 = [(0.72 * x, cz + 0.72 * (z - cz)) for x, z in ring]
    mb.face([(x, yf - 0.05, z) for x, z in ring2][::-1], 'plaster_cream')
    # dull red diamond tiles and rusticated blocks on the wall either side of the bay, one column in the photo: the
    # blocks up the ground floor in the pier beyond the first window out from the bay, the tile over them in the band
    # between the ground floor's heads and the next floor's sills.  pier: that column's distance from the door
    # (gothic(): the middle of the plain wall between the window and the next buttress).  Before: the tile 2.1 m
    # beside the bay at the next floor's mid-height, in front of that floor's window and facing into the wall, and
    # the blocks between the bay and the first window
    pier = pier or bw / 2 + 4.5
    for sg in (-1, 1):
        dx, dz, r = sg * pier, plinth + fh + 0.15, 0.3
        mb.face([(dx, y0 - 0.03, dz - r), (dx + r, y0 - 0.03, dz), (dx, y0 - 0.03, dz + r), (dx - r, y0 - 0.03, dz)], 'tile_red_dull')
        for k in range(5):
            mb.box((dx, y0 - 0.05, plinth + 0.5 + k * 0.62), (0.8 if k % 2 else 0.55, 0.12, 0.5), 'stone_trim')
    # two flights with the road between them (reference/고증/3.6.6 「두 계단과 찻길」: the 1997 aerial photos' original
    # scans, 26/15 · 26/14 seeing the wall's foot): the upper one from the door between the planters down to the road,
    # eight risers (the photos' riser lines 1.80 - 4.49 m off the wall, 0.38 m apart, after a 0.5 m landing); across the
    # road, 11.45 m off the wall, the lower one down to the 상뜰's walk, seven risers 0.31 m apart and as wide as the
    # walk's mouth between its kerbs (4.5 m).  Before: the upper flight four risers to a landing, then a 9.5 m flight of
    # five out onto the road, and the 상뜰's walk running up to the road.
    # The last riser (the photos' 4.49 m) stands on the road itself and the planters' fronts are flush with it (the
    # scans' planters end at 4.5 m; the 2020s photo has the road up to both), the road's asphalt up to them
    # (tools/build_campus.py 「상대별관 현관 앞」).  Before: a ground-level slab one tread farther out across the drive's
    # kerb, the planters ending 0.25 m short of it with lawn, paving and two kerb ends between, and a 0.1 m slit
    # between the flight and the planters
    zl = plinth - 0.1
    zm = zl / 2 + 0.05
    y1 = yf - 1.2 - 4 * 0.38                     # (the planters' soil level and back as before)
    yp = yf - 0.5 - 7 * 0.384                    # (the last riser: the planters' fronts)
    stair_flight(mb, 0, yf, ow + 1.3, zl, n=8, landing=0.5, tread=0.384, flare=0.0, gfn=gfn, risers=8,
                 foot_slab=False)
    for sg in (-1, 1):
        px = sg * (ow / 2 + 0.55 + 0.9)
        ph = zl - zm + 0.85
        pb = min(zm - 0.15, gfn(px, yp) - 0.3, gfn(px, yf) - 0.3)             # (down into the ground the road gives)
        mb.box((px, (yf + 0.6 + yp) / 2, (pb + zm - 0.15 + ph) / 2), (1.6, yf + 0.6 - yp, zm - 0.15 + ph - pb),
               'stone_trim', mats={'top': 'soil'})
        # (what grows in them -- a clipped pine in one, pointed conifers in the other -- is the campus' shrubs,
        # tools/build_campus.py DW_ANNEX_BEDS: the soil before the bay is ground for them, set in from the planter's
        # edges so that the walker on the steps cannot step up onto it, as daewoo_front's `bed`)
        zs = zm - 0.15 + ph
        W_ = lambda lx, ly: tuple(mb.xf @ Vector((lx, ly, zs)))
        WALK_FACES.append([W_(px - 0.6, y1 - 0.4), W_(px + 0.6, y1 - 0.4), W_(px + 0.6, yf - 0.05), W_(px - 0.6, yf - 0.05)])
    # the lower flight: its head a granite edge 0.3 m into the road (the road climbs 12 % along the front, so no level
    # landing can sit on it: stair_flight's runs 1.2 m back into a doorway), seven treads down to the walk's paving
    # (campus.json annex_flight, tools/sangeast97.py: its head at the drive's level as it was, its seven risers down to the
    # 상뜰's level, the 1997 scans' 1.05 m; the ground's nodes there went down under a deck, so not read off the ground.
    # Before: from the ground at its head down to the ground at its foot, 0.6 m up the slope to the 상뜰: 6 cm risers)
    yt, hw2, tr2, n2 = y0 - 11.7, 2.25, 0.31, 7
    yb2 = yt - n2 * tr2
    AF = CAMPUS.get('annex_flight')
    if AF:
        zt = AF['z0'] - mb.xf.translation.z
        zb2 = zt - n2 * AF['rise']
    else:
        zt = gfn(0.0, yt + 0.15)
        zb2 = min(across(gfn, -hw2, hw2, yb2 - 0.1) - 0.04, zt - 0.2)
    r2, gb = (zt - zb2) / n2, zb2 - 1.0
    mb.box((0.0, yt + 0.15, (zt + gb) / 2), (2 * hw2, 0.3, zt - gb), 'stone_granite')
    for k in range(1, n2 + 1):
        top = zt - k * r2
        mb.box((0.0, yt - (k - 0.5) * tr2 + 0.02, (top + gb) / 2), (2 * hw2, tr2 + 0.04, top - gb), 'stone_granite')
    W2 = lambda lx, ly, lz: tuple(mb.xf @ Vector((lx, ly, lz)))
    WALK_FACES.append([W2(-hw2, yt + 0.3, zt), W2(hw2, yt + 0.3, zt), W2(hw2, yt, zt), W2(-hw2, yt, zt)])
    WALK_FACES.append([W2(-hw2, yt, zt), W2(hw2, yt, zt), W2(hw2, yb2, zb2), W2(-hw2, yb2, zb2)])
    # handrails either side (the 2020s photo): pale steel tubes standing on the ends of the treads, a post on the head's
    # granite edge, one halfway down and one on the last tread, the rail 0.9 m over the nosings' line.  (Before: a flat
    # dark strip 5 cm wide on two posts just outside the treads, on the lawn's bank, seen end on as a black wire)
    def nose_z(y):                              # the nosings' line, run on over the head
        return zt - r2 - (yt - y) / tr2 * r2
    for sg in (-1, 1):
        xr = sg * (hw2 - 0.15)
        ya_, yb_ = yt + 0.15, yt - (n2 - 1) * tr2 - tr2 / 2
        ym_ = yt - (n2 // 2) * tr2 + tr2 / 2
        rod(mb, (xr, ya_, nose_z(ya_) + 0.9), (xr, yb_, nose_z(yb_) + 0.9), 0.024, 'metal', seg=8, caps=True)
        for yy in (ya_, ym_, yb_):
            k_ = 0 if yy > yt else math.ceil((yt - yy) / tr2 - 1e-6)
            zf_ = zt - k_ * r2                  # (the tread it stands on)
            rod(mb, (xr, yy, zf_ - 0.05), (xr, yy, nose_z(yy) + 0.9), 0.02, 'metal', seg=8)
    note_entrance(mb, hw2 + 0.6, yt + 0.3, yb2 - 1.0)
    return yb2


def stone_base(mb, poly, plinth, wall, gap=None):
    """The basement storey of the stone halls: the wall's own stone down into the ground (dark granite under the white
    halls), and a pale water table where the ground floor starts.  gap: (side, s0, s1, z) a doorway cut through both
    from z up, on the side poly[side] -> poly[side + 1] (s along it; a rectangle's)."""
    if wall == 'stone_white':
        # (the white stone carried on down where the ground falls away -- 대우관's wings, reference/대우관_측면_2012.jpg
        # -- over a granite course at the foot of the ground floor)
        mb.prism(offset_poly(poly, 0.25), -4, plinth - 0.35, 'stone_white')
        mb.prism(offset_poly(poly, 0.3), plinth - 0.35, plinth, 'stone_granite', 'stone_granite')
        return
    if gap is None:
        mb.prism(offset_poly(poly, 0.25), -4, plinth - 0.3, wall)
        mb.prism(offset_poly(poly, 0.33), plinth - 0.3, plinth, 'stone_trim', 'stone_trim')
        return
    k, s0, s1, zg = gap
    for off, za, zb, mat, top in ((0.25, -4, plinth - 0.3, wall, None), (0.33, plinth - 0.3, plinth, 'stone_trim', 'stone_trim')):
        q = offset_poly(poly, off)
        cap = []
        for i in range(len(q)):
            a, b = q[i], q[(i + 1) % len(q)]
            cap.append(a)
            if i != k:
                mb.face([(a[0], a[1], za), (b[0], b[1], za), (b[0], b[1], zb), (a[0], a[1], zb)], mat)
                continue
            P, Le, t, n = edge_P(a, b)
            g0, g1, z_ = s0 + off, s1 + off, max(za, zg)    # (the mitred corner adds off at each end of the side)
            mb.quad(P(0, za), P(g0, za), P(g0, zb), P(0, zb), mat)
            mb.quad(P(g1, za), P(Le, za), P(Le, zb), P(g1, zb), mat)
            if z_ > za:
                mb.quad(P(g0, za), P(g1, za), P(g1, z_), P(g0, z_), mat)
            cap += [P(g0, 0)[:2], P(g0, 0, -off)[:2], P(g1, 0, -off)[:2], P(g1, 0)[:2]]
        if top:
            mb.face([(p[0], p[1], zb) for p in cap], top)


def basement_windows(mb, P, s0, s1, bay, plinth, gfn, wall, ww=0.5, sunk=False):
    """Low windows of the half-sunk basement (반지하층 of 스팀슨관, 지하층 of 언더우드관 and 아펜젤러관), one under each
    ground-floor window, wherever the ground leaves them clear.  sunk: where the ground stands over their sills, what
    shows over it (스팀슨관's front on its terrace: the low lights at the wall's foot in reference/학교연혁_스팀슨관.jpg)."""
    if wall == 'stone_white' or s1 - s0 < 1.0:
        return
    nb = max(1, int(round((s1 - s0) / bay)))
    bw = (s1 - s0) / nb
    zs, z1, d = plinth - 1.15, plinth - 0.45, 0.27
    for k in range(nb):
        sc, w = s0 + (k + 0.5) * bw, bw * ww
        g = [gfn(*P(sc + o, 0, 1.0)[:2]) for o in (-w / 2, w / 2)]
        z0 = zs
        if max(g) > zs - 0.12:
            if not sunk or z1 - max(g) < 0.3:
                continue
            z0 = max(g) + 0.05
        mb.quad(P(sc - w / 2, z0, d), P(sc + w / 2, z0, d), P(sc + w / 2, z1, d), P(sc - w / 2, z1, d), 'glass')
        bar(mb, P, sc, z0, sc, z1, 0.07, d, d + 0.05, 'frame_dark')
        bar(mb, P, sc - w / 2 - 0.1, z0 - 0.06, sc + w / 2 + 0.1, z0 - 0.06, 0.12, 0.25, d + 0.08, 'stone_trim', ends=True)
        bar(mb, P, sc - w / 2 - 0.06, z1 + 0.07, sc + w / 2 + 0.06, z1 + 0.07, 0.14, 0.25, d + 0.05, 'stone_trim', ends=True)


def gablet(mb, P, n, sm, z, w, h, wall, back, zq):
    """A small gable standing on a wall's head (대우관's eaves, the heads of its pavilions' bays): a stone triangle w
    wide and h high centred on sm in the wall plane P (outward normal n), a dark slate field in it, copings down its
    two slopes, and its little roof running back to the point `back` m behind the wall at the height zq."""
    a, b, c = P(sm - w / 2, z, 0.06), P(sm + w / 2, z, 0.06), P(sm, z + h, 0.06)
    oface(mb, [a, b, c], wall, n)
    k = 0.6
    oface(mb, [P(sm - w / 2 * k, z + h * 0.14, 0.09), P(sm + w / 2 * k, z + h * 0.14, 0.09), P(sm, z + h * (0.14 + k * 0.82), 0.09)],
          'roof_slate', n)
    bar(mb, P, sm - w / 2 - 0.1, z - 0.06, sm, z + h + 0.1, 0.22, 0.0, 0.16, 'stone_trim', ends=True)
    bar(mb, P, sm, z + h + 0.1, sm + w / 2 + 0.1, z - 0.06, 0.22, 0.0, 0.16, 'stone_trim', ends=True)
    q = P(sm, zq, -back)
    oface(mb, [a, c, q], 'roof_slate', (0, 0, 1))
    oface(mb, [c, b, q], 'roof_slate', (0, 0, 1))


def gothic(name, b, front, floors, tower_w=8.5, tower_extra=8.0, ivy=1.0, wings=True, fh=4.1, wall='stone_rubble',
           dormers=True, stairs=None, portal=None, door=None, z_floor=None, rear=None, tower_floors=None, pitch=0.9,
           modern=None):
    # tower_floors: the tower's storeys when it has more than the hall (연희관: one in the hall's roof); default floors
    # pitch: the main roof's.  modern (대우관, 1996: the old halls' outline in smooth pale stone, reference/고증/3.6.5):
    # dict(bay, ww, mull) of the front's windows; no buttresses or battlements but a coped parapet with a small gablet
    # over each window bay; the tower's head plain and coped, stepped up at the corners, a round emblem on its front
    # and the white drum of a lantern over it
    cx, cy, L, W, ang, z0 = frame_for(b, front)
    stairs = dict(dict(width=None, wl=None, rise=1.3, cheeks=True, lamps=False, none=False, split=9, maxrise=0.16),
                  **(stairs or {}))
    door = dict(dict(w=3.0, arch='tudor', spring=2.55, style='grid'), **(door or {}))
    # the floor stands on the ground in front of the door, not at the lowest corner of the footprint (the halls sit on
    # slopes: 대우관 별관's front is ~3 m above that corner and would bury the whole flight); `rise` is how high the
    # porch stands over the ground just in front of the hall.  z_floor: the door threshold given outright (대우관, whose
    # front ground build_campus.py has reshaped round its podium)
    if z_floor is None:
        z0 = lift_base(z0, cx, cy, ang, W / 2 + (1.8 if portal == 'flat' else 3.3), 1.2, stairs['rise'])
    else:
        z0 = z_floor - 1.2
    mb = MeshBuilder('lm_' + name)
    iv = MeshBuilder('lm_' + name + '_ivy')
    mb.xf = iv.xf = local_frame(cx, cy, ang, z0)
    plinth = 1.3
    Hw = plinth + floors * fh + 0.6
    gl = local_ground(mb)
    fbay, fww, fmull = (modern['bay'], modern['ww'], modern.get('mull', 2)) if modern else (3.3, 0.5, 2)
    # --- main block walls
    body = rect(L, W)
    stone_base(mb, body, plinth, wall)
    for i in range(4):
        a, bb = body[i], body[(i + 1) % 4]
        P, Le, t, n = edge_P(a, bb)
        if Le < W + 0.1:          # gable ends
            window_grid(mb, P, Le, plinth, floors, fh, 3.4, wall, ww=0.42, trim='stone_trim', mull=1)
            basement_windows(mb, P, 0, Le, 3.4, plinth, gl, wall, ww=0.42)
            flat_wall(mb, P, 0, Le, plinth + floors * fh, Hw, wall)
            # gable triangle + coping
            hz = Hw + (Le / 2) * pitch
            mb.face([P(0, Hw), P(Le, Hw), P(Le / 2, hz)], wall)
            mb.quad(P(-0.2, Hw, 0.25), P(Le / 2, hz + 0.35, 0.25), P(Le / 2, hz + 0.35, -0.2), P(-0.2, Hw, -0.2), 'stone_trim')
            mb.quad(P(Le / 2, hz + 0.35, 0.25), P(Le + 0.2, Hw, 0.25), P(Le + 0.2, Hw, -0.2), P(Le / 2, hz + 0.35, -0.2), 'stone_trim')
            if ivy:
                ivy_patch(iv, P, 0, Le, 0, hz - 0.4, 5.5, i, cover=ivy,
                          holes=win_holes(Le, plinth, floors, fh, 3.4, ww=0.42),
                          top=lambda s, Le=Le: Hw + (Le / 2 - abs(s - Le / 2)) * pitch - 0.4)
        else:
            front_side = (i == 0)
            if not front_side and rear is not None:
                rear(mb, P, Le, plinth, floors, fh, Hw, wall)      # a back of its own (대우관), no buttresses
                continue
            if front_side:
                tw = tower_w
                s_t0, s_t1 = Le / 2 - tw / 2, Le / 2 + tw / 2
                if portal == 'flat':
                    # the door's bay (flat_portal: tower_w + 0.4 wide, its cornice 0.25 m wider, topped at
                    # plinth + fh + 1.65) stands in front of the windows it overlaps: plain wall beside it below
                    # that (the door photo), short windows over it.  Before: a 0.5 m sliver of a window beside the
                    # bay on the ground floor and a notch under the cornice
                    hb, zt = (tower_w + 0.4) / 2 + 0.25, plinth + fh + 1.65 + 0.1
                    window_grid(mb, P, Le, plinth, floors, fh, 3.3, wall, ww=0.55, trim='stone_trim', mull=2,
                                low=lambda w0, w1: zt if w0 - Le / 2 < hb and w1 - Le / 2 > -hb else None)
                else:
                    window_grid(mb, P, Le, plinth, floors, fh, fbay, wall, ww=fww, trim='stone_trim', mull=fmull, s_start=0, s_end=s_t0)
                    window_grid(mb, P, Le, plinth, floors, fh, fbay, wall, ww=fww, trim='stone_trim', mull=fmull, s_start=s_t1, s_end=Le)
                    flat_wall(mb, P, s_t0, s_t1, plinth, Hw, wall)
                    for (a_, b_) in ((0, s_t0), (s_t1, Le)):
                        if wings:      # the end pavilions stand in front of the outer bays
                            a_, b_ = max(a_, 8.0 if a_ == 0 else a_), min(b_, Le - 8.0 if b_ == Le else b_)
                        basement_windows(mb, P, a_, b_, 3.3, plinth, gl, wall)
            else:
                window_grid(mb, P, Le, plinth, floors, fh, 3.3, wall, ww=0.5, trim='stone_trim', mull=2)
                basement_windows(mb, P, 0, Le, 3.3, plinth, gl, wall)
            flat_wall(mb, P, 0, Le, plinth + floors * fh, Hw, wall)
            # buttresses
            nbut = 0 if modern else int(round(Le / 6.6))
            for k in range(1, nbut):
                s = k * Le / nbut
                if front_side and abs(s - Le / 2) < tower_w / 2 + 1:
                    continue
                c = P(s, 0, 0.3)
                mb.box((c[0], c[1], plinth + (Hw - plinth - 1.5) / 2), (0.7, 0.6, Hw - plinth - 1.5), wall,
                       rotz=math.atan2(t.y, t.x), mats={'top': 'stone_trim'})
                if ivy:        # the vines climb the buttress fronts too
                    ivy_patch(iv, lambda ss, zz, dd=0.0: P(ss, zz, dd + 0.6), s - 0.4, s + 0.4, 0, Hw - 1.2, 5.5,
                              i * 3 + k * 17, cover=ivy)
            if modern:
                bar(mb, P, -0.15, Hw + 0.25, Le + 0.15, Hw + 0.25, 0.5, -0.3, 0.12, 'stone_trim', ends=True)
                for (ga, gb) in (((0.0, s_t0), (s_t1, Le)) if front_side else ()):
                    ng = max(1, int(round((gb - ga) / fbay)))
                    for k in range(ng):
                        gablet(mb, P, n, ga + (k + 0.5) * (gb - ga) / ng, Hw + 0.5, 3.0, 1.7, wall, 3.0, Hw + pitch * 3.0)
            # parapet with battlements along the eaves
            nm = 0 if modern else int(Le / 1.6)
            for k in range(nm):
                if k % 2 == 0:
                    c = P((k + 0.5) * Le / nm, Hw + 0.45, 0.0)
                    mb.box(c, (Le / nm, 0.45, 0.9), 'stone_trim', rotz=math.atan2(t.y, t.x), skip=('bottom',))
            if ivy:
                if front_side:
                    # (none behind the tower: hidden there anyway, and it would grow into the entrance hall)
                    holes = (win_holes(Le, plinth, floors, fh, 3.3, ww=0.5, s_end=s_t0)
                             + win_holes(Le, plinth, floors, fh, 3.3, ww=0.5, s_start=s_t1)
                             + ([(s_t0 - 0.3, s_t1 + 0.3, -1.0, Hw + 1.0)] if portal != 'flat' else []))
                else:
                    holes = win_holes(Le, plinth, floors, fh, 3.3, ww=0.5)
                ivy_patch(iv, P, 0, Le, 0, Hw + 0.3, 5.5, i * 3, cover=ivy, holes=holes)
    # --- slate roof (gable along L)
    hz = Hw + (W / 2) * pitch
    A, B, C, D = (-L / 2, -W / 2 - 0.3, Hw - 0.3 * pitch), (L / 2, -W / 2 - 0.3, Hw - 0.3 * pitch), (L / 2, W / 2 + 0.3, Hw - 0.3 * pitch), (-L / 2, W / 2 + 0.3, Hw - 0.3 * pitch)
    R1, R2 = (-L / 2, 0, hz), (L / 2, 0, hz)
    mb.face([A, B, R2, R1], 'roof_slate')
    mb.face([C, D, R1, R2], 'roof_slate')
    mb.box((0, 0, hz + 0.1), (L, 0.35, 0.3), 'metal_dark')
    # dormers on the front roof slope
    for k in (range(-2, 3) if dormers else ()):
        if k == 0:
            continue
        x = k * L / 6
        zb_ = Hw + 0.8
        mb.box((x, -W / 4 + 0.4, zb_ + 1.0), (1.8, 1.6, 2.0), wall, mats={'front': 'glass'})
        mb.face([(x - 1.0, -W / 4 - 0.5, zb_ + 2.0), (x + 1.0, -W / 4 - 0.5, zb_ + 2.0), (x, -W / 4 - 0.5, zb_ + 3.0)], 'stone_trim')
        mb.face([(x - 1.0, -W / 4 - 0.5, zb_ + 2.0), (x, -W / 4 - 0.5, zb_ + 3.0), (x, -W / 4 + 1.2, zb_ + 3.0), (x - 1.0, -W / 4 + 1.2, zb_ + 2.0)][::-1], 'roof_slate')
        mb.face([(x + 1.0, -W / 4 - 0.5, zb_ + 2.0), (x + 1.0, -W / 4 + 1.2, zb_ + 2.0), (x, -W / 4 + 1.2, zb_ + 3.0), (x, -W / 4 - 0.5, zb_ + 3.0)][::-1], 'roof_slate')
    # --- end pavilions projecting forward with front gables
    if wings:
        for sgn in (-1, 1):
            pw = 8.0
            x0 = sgn * (L / 2 - pw / 2)
            proj = 1.6
            yb = -W / 2 - proj
            P, Le, t, n = edge_P((x0 - pw / 2, yb), (x0 + pw / 2, yb))
            window_grid(mb, P, Le, plinth, floors, fh, 4.0, wall, ww=0.55, trim='stone_trim', mull=2)
            basement_windows(mb, P, 0, Le, 4.0, plinth, gl, wall, ww=0.55)
            flat_wall(mb, P, 0, Le, plinth + floors * fh, Hw, wall)
            ghz = Hw + pw / 2 * 1.1
            mb.face([P(0, Hw), P(Le, Hw), P(Le / 2, ghz)], wall)
            mb.quad(P(-0.2, Hw, 0.25), P(Le / 2, ghz + 0.35, 0.25), P(Le / 2, ghz + 0.35, -0.2), P(-0.2, Hw, -0.2), 'stone_trim')
            mb.quad(P(Le / 2, ghz + 0.35, 0.25), P(Le + 0.2, Hw, 0.25), P(Le + 0.2, Hw, -0.2), P(Le / 2, ghz + 0.35, -0.2), 'stone_trim')
            # sides of the projection
            for (sx, ex) in ((x0 - pw / 2, -1), (x0 + pw / 2, 1)):
                pa, pb = ((sx, -W / 2), (sx, yb)) if ex < 0 else ((sx, yb), (sx, -W / 2))
                P2, Le2, _, _ = edge_P(pa, pb)
                flat_wall(mb, P2, 0, Le2, -4, Hw, wall)
            stone_base(mb, [(x0 - pw / 2, yb), (x0 + pw / 2, yb), (x0 + pw / 2, -W / 2), (x0 - pw / 2, -W / 2)], plinth, wall)
            # little gable roof over the projection
            mb.face([(x0 - pw / 2 - 0.3, yb - 0.3, Hw - 0.2), (x0, yb - 0.3, ghz), (x0, -W / 4, ghz), (x0 - pw / 2 - 0.3, -W / 4, Hw - 0.2)][::-1], 'roof_slate')
            mb.face([(x0 + pw / 2 + 0.3, yb - 0.3, Hw - 0.2), (x0 + pw / 2 + 0.3, -W / 4, Hw - 0.2), (x0, -W / 4, ghz), (x0, yb - 0.3, ghz)][::-1], 'roof_slate')
            if ivy:
                ivy_patch(iv, P, 0, Le, 0, ghz - 0.4, 5.5, sgn * 7, cover=ivy,
                          holes=win_holes(Le, plinth, floors, fh, 4.0, ww=0.55),
                          top=lambda s, Le=Le: Hw + (Le / 2 - abs(s - Le / 2)) * 1.1 - 0.4)
    if portal == 'flat':
        wb, nbut = L / max(1, round(L / 3.3)), int(round(L / 6.6))      # the front's window bay and buttresses
        w_out = 2 * wb + 0.55 * wb / 2                                       # outer jamb of the first window out
        b_in = min((abs(k * L / nbut - L / 2) for k in range(1, nbut) if abs(k * L / nbut - L / 2) > w_out),
                   default=w_out + 1.7) - 0.35
        flat_portal(mb, W, plinth, fh, wall, bw=tower_w + 0.4, gfn=local_ground(mb), pier=(w_out + b_in) / 2)
        mb.z_base = z0
        return [mb, iv]
    # --- central tower
    tw = tower_w
    tproj = 3.0
    Ht = Hw + tower_extra
    ty0 = -W / 2 - tproj
    tower = [(-tw / 2, ty0), (tw / 2, ty0), (tw / 2, ty0 + tw), (-tw / 2, ty0 + tw)]
    stone_base(mb, tower, plinth, wall)
    for i in range(4):
        a, bb = tower[i], tower[(i + 1) % 4]
        P, Le, t, n = edge_P(a, bb)
        if i == 0:
            # entrance: a moulded four-centred (Tudor) arch over glazed steel doors set back in the reveal, then a
            # mullioned window for each floor above, as on the tower fronts in the photos; clock-less belfry openings
            ow = door['w']
            e0, e1 = Le / 2 - ow / 2, Le / 2 + ow / 2
            zd = plinth - 0.1
            kind = door['arch']
            zs = zd + door['spring']
            apts = arch_points(e0, e1, zs, kind, 14)
            zap = max(z for _, z in apts)
            rec, band = 0.9, 0.3
            zt = zap + band + 0.15
            flat_wall(mb, P, 0, e0 - band, -0.5, Ht, wall)
            flat_wall(mb, P, e1 + band, Le, -0.5, Ht, wall)
            flat_wall(mb, P, e0 - band, e1 + band, zt, Ht, wall)
            flat_wall(mb, P, e0, e1, -0.5, zd, wall)
            for (a_, b_) in ((e0 - band, e0), (e1, e1 + band)):              # stone jambs of the surround
                flat_wall(mb, P, a_, b_, -0.5, zt, 'stone_trim', d=0.05)
                mb.quad(P(a_, -0.5, 0), P(a_, -0.5, 0.05), P(a_, zt, 0.05), P(a_, zt, 0), 'stone_trim')
                mb.quad(P(b_, -0.5, 0.05), P(b_, -0.5, 0), P(b_, zt, 0), P(b_, zt, 0.05), 'stone_trim')
            arch_fill(mb, lambda s_, z_, d_=0.0: P(s_, z_, d_ + 0.05), e0 - band, e1 + band, zs, zt, 0.05, 'stone_trim', kind, 14)
            arch_fill(mb, lambda s_, z_, d_=0.0: P(s_, z_, d_ + 0.08), e0 - band, e1 + band, zs + band * 0.2, zt, 0.001, wall, kind, 14)
            mb.quad(P(e0 - band, zt, 0.05), P(e1 + band, zt, 0.05), P(e1 + band, zt, 0), P(e0 - band, zt, 0), 'stone_trim')
            arch_fill(mb, P, e0, e1, zs, zt, rec, 'stone_trim', kind, 14)     # soffit of the deep reveal
            mb.quad(P(e0, zd, 0), P(e0, zd, -rec), P(e0, zs, -rec), P(e0, zs, 0), 'stone_trim')
            mb.quad(P(e1, zd, -rec), P(e1, zd, 0), P(e1, zs, 0), P(e1, zs, -rec), 'stone_trim')
            glazed_door(mb, P, e0, e1, zd, zs, kind, -rec + 0.02, door['style'])
            # the entrance hall seen through the glass: as deep as the tower stands out from the main wall
            vestibule(mb, P, e0 - 0.5, e1 + 0.5, zd, min(zap + 0.3, zd + 4.4), -rec - 0.01, tproj - rec - 0.05)
            wins = []
            for f in range(1, tower_floors or floors):
                w0, w1 = Le / 2 - min(1.3, tw * 0.15), Le / 2 + min(1.3, tw * 0.15)
                zw0, zw1 = plinth + f * fh + 0.9, plinth + (f + 1) * fh - 0.6
                if zw0 < zt + 0.3:          # a tall door (대우관's pointed arch) takes the first window's place
                    continue
                wins.append((w0, w1, zw0, zw1))
                mb.quad(P(w0, zw0, 0.02), P(w1, zw0, 0.02), P(w1, zw1, 0.02), P(w0, zw1, 0.02), 'glass')
                nl_ = 4 if modern else 3        # (대우관: four lights, and a narrow light and a single one either side,
                for k_ in range(1, nl_):         # as the 1995 - 96 winter photo of its front has them: reference/고증/3.6.5)
                    sm = w0 + (w1 - w0) * k_ / nl_
                    bar(mb, P, sm, zw0, sm, zw1, 0.14, 0.02, 0.1, 'stone_trim')
                if modern:
                    for sg_ in (-1, 1):
                        for c_, hw_ in ((1.67, 0.18), (3.45, 0.31)):
                            a_, b_ = Le / 2 + sg_ * c_ - hw_, Le / 2 + sg_ * c_ + hw_
                            mb.quad(P(a_, zw0, 0.02), P(b_, zw0, 0.02), P(b_, zw1, 0.02), P(a_, zw1, 0.02), 'glass')
                            for (p_, q_, za_, zb_) in ((a_ - 0.12, a_, zw0 - 0.12, zw1 + 0.12), (b_, b_ + 0.12, zw0 - 0.12, zw1 + 0.12),
                                                       (a_ - 0.12, b_ + 0.12, zw0 - 0.14, zw0), (a_ - 0.12, b_ + 0.12, zw1, zw1 + 0.14)):
                                bar(mb, P, p_, (za_ + zb_) / 2, q_, (za_ + zb_) / 2, zb_ - za_, 0.0, 0.1, 'stone_trim', ends=True)
                bar(mb, P, w0, zw0 + (zw1 - zw0) * 0.7, w1, zw0 + (zw1 - zw0) * 0.7, 0.1, 0.02, 0.08, 'stone_trim')
                for (a_, b_, za_, zb_) in ((w0 - 0.18, w0, zw0 - 0.18, zw1 + 0.2), (w1, w1 + 0.18, zw0 - 0.18, zw1 + 0.2),
                                          (w0 - 0.18, w1 + 0.18, zw0 - 0.18, zw0), (w0 - 0.28, w1 + 0.28, zw1, zw1 + 0.22)):
                    bar(mb, P, a_, (za_ + zb_) / 2, b_, (za_ + zb_) / 2, zb_ - za_, 0.0, 0.12, 'stone_trim', ends=True)
        else:
            flat_wall(mb, P, 0, Le, -0.5 if i != 2 else Hw, Ht, wall)
        # belfry louvres
        bw0, bw1 = Le / 2 - 0.9, Le / 2 + 0.9
        if not modern:
            mb.quad(P(bw0, Ht - 4.5, 0.03), P(bw1, Ht - 4.5, 0.03), P(bw1, Ht - 1.5, 0.03), P(bw0, Ht - 1.5, 0.03), 'metal_dark')
            arch_fill(mb, P, bw0, bw1, Ht - 1.5, Ht - 0.4, 0.0001, 'stone_trim', 'pointed', 6)
        else:
            bar(mb, P, -0.12, Ht + 0.2, Le + 0.12, Ht + 0.2, 0.4, -0.3, 0.12, 'stone_trim', ends=True)      # coping
            if i == 0:                                                                              # the emblem
                oface(mb, [P(Le / 2 + 0.62 * math.cos(2 * math.pi * k_ / 16), Ht - 1.9 + 0.62 * math.sin(2 * math.pi * k_ / 16), 0.05)
                           for k_ in range(16)], 'stone_trim', n)
        # string course
        mb.quad(P(-0.15, Hw, 0.18), P(Le + 0.15, Hw, 0.18), P(Le + 0.15, Hw + 0.3, 0.18), P(-0.15, Hw + 0.3, 0.18), 'stone_trim')
        # battlements
        nm = 0 if modern else 5
        for k in range(nm):
            if k % 2 == 0:
                c = P((k + 0.5) * Le / nm, Ht + 0.55, 0.05)
                mb.box(c, (Le / nm, 0.55, 1.1), 'stone_trim', rotz=math.atan2(t.y, t.x), skip=('bottom',))
        if ivy:
            holes = [(bw0, bw1, Ht - 4.5, Ht - 0.4)]
            if i == 0:
                holes += [(e0 - band - 0.25, e1 + band + 0.25, -1.0, zt + 0.3)] + [(a_ - 0.35, b_ + 0.35, za_ - 0.3, zb_ + 0.35) for a_, b_, za_, zb_ in wins]
            ivy_patch(iv, P, 0, Le, Hw if i == 2 else 0, Ht - 0.5, 5.5, 11 + i, cover=ivy * 0.95, holes=holes)
    mb.face([(p[0], p[1], Ht) for p in tower], 'roof_flat')
    if modern:
        for (px_, py_) in tower:                    # the head steps up at the corners
            mb.box((px_ - math.copysign(0.65, px_), py_ + (0.65 if py_ < ty0 + 1.0 else -0.65), Ht + 0.45), (1.5, 1.5, 0.9), wall,
                   mats={'top': 'stone_trim'}, skip=('bottom',))
        mb.cylinder((0.0, ty0 + tw / 2), 1.5, Ht, Ht + 1.9, 'paint_white', seg=20, mat_cap='roof_flat')
    # corner pinnacles
    for (px_, py_) in (() if modern else tower):
        mb.box((px_, py_, Ht + 0.9), (0.9, 0.9, 1.8), 'stone_trim', skip=('bottom',))
        mb.face([(px_ - .45, py_ - .45, Ht + 1.8), (px_ + .45, py_ - .45, Ht + 1.8), (px_, py_, Ht + 3.2)], 'stone_trim')
        mb.face([(px_ + .45, py_ - .45, Ht + 1.8), (px_ + .45, py_ + .45, Ht + 1.8), (px_, py_, Ht + 3.2)], 'stone_trim')
        mb.face([(px_ + .45, py_ + .45, Ht + 1.8), (px_ - .45, py_ + .45, Ht + 1.8), (px_, py_, Ht + 3.2)], 'stone_trim')
        mb.face([(px_ - .45, py_ + .45, Ht + 1.8), (px_ - .45, py_ - .45, Ht + 1.8), (px_, py_, Ht + 3.2)], 'stone_trim')
    # entrance steps: porch, granite flights with a landing, rubble side walls and capped posts
    sw = stairs['width'] or min(tw * 0.5, 4.4)
    if not stairs['none']:
        hall_steps(mb, ty0, plinth - 0.1, sw, local_ground(mb), wall=wall, wl=stairs['wl'], cheeks=stairs['cheeks'],
                   lamps=stairs['lamps'], split_at=stairs['split'], maxrise=stairs['maxrise'])
    mb.tower_front = ty0
    mb.tower_info = (ty0, tw, Ht)
    mb.z_base = z0
    return [mb, iv]


# ============================================================================= 언더우드관 (1924)
# Two storeys over a half-sunk basement under one long slate roof with coped gable ends, and a square battlemented tower
# through the middle of it (reference/언더우드관_정면_2016.jpg, 학교연혁_언더우드관.jpg; the west end behind the statue in
# 언더우드동상_2009.jpg; the roof, the tower and their heights from the scans of 1997-07-28: reference/고증/3.5 「언더우드관의
# 지붕과 탑」).  No end pavilions, dormers, buttresses or battlements along the eaves: those were 연희관's, whose builder
# this hall shared until 2026-11-23, a storey too many.
# Over the door's threshold (47.1 m above the sea): the eaves 8.9 m (56.0), the ridge 13.2 m (60.3), the tower's parapet
# 19.0 m (66.05) round a flat roof at 17.5 m, the stair tower behind it 20.25 m (67.35); the lights 1.1 - 3.75 m and
# 5.0 - 7.55 m (the 2016 photo's, in the scans' eaves).  Each wing: two lights 4 m from its end, then two groups of four.
# The tower fills the hall's depth and stands only half a metre before the front wall.
UW_TOWER = dict(w=9.5, proj=0.5, back=0.45, top=19.0, roof=17.5, stair=20.25)


def uw_tower(mb, iv, f):
    """언더우드관's tower over its entrance bay (stone_hall's porch, which carries the door and the wall up to the
    eaves): the shaft on through the roof to a battlemented head with a taller block for the school's roundel in the
    middle of the front, three lights under it, the two-storey oriel of dressed stone over the door; behind, at its
    north-east corner, the stair tower that tops it, and the chimney by its north-west corner.  Local frame of the
    hall; heights over the threshold (the 2016 photo's proportions on the scans' heights)."""
    L, W, plinth, Hw, hz, wall, ivy = f['L'], f['W'], f['plinth'], f['Hw'], f['hz'], f['wall'], f['ivy']
    zd = plinth - 0.1
    tw, pp = UW_TOWER['w'], UW_TOWER['proj']
    yf, yk, zt0 = -W / 2 - pp, W / 2 + UW_TOWER['back'], Hw + 0.8        # (front, back; the porch's top)
    zm, zr = zd + UW_TOWER['top'], zd + UW_TOWER['roof']                # the parapet's top; the flat roof
    Ht = zm - 0.4                                                        # the crenels between the merlons
    T = [(-tw / 2, yf), (tw / 2, yf), (tw / 2, yk), (-tw / 2, yk)]
    rz = lambda t: math.atan2(t.y, t.x)
    zw = (zd + 14.6, zd + 16.0)                                          # the lights high in the shaft
    for i in range(4):
        P, Le, t, n = edge_P(T[i], T[(i + 1) % 4])
        holes, ivh = [], []
        c = Le / 2
        if i == 0:
            light_group(mb, P, c - 1.7, c + 1.7, *zw, 3)
            holes.append((c - 1.7, c + 1.7, *zw))
            ivh.append((c - 3.0, c + 3.0, -1.0, zd + 13.9))               # (the oriel and its hood)
            wall_holes(mb, P, 0, Le, zt0, Ht, wall, holes)
            # the middle block with the roundel, the parapet stepping up to it
            zk = zm + 0.35
            flat_wall(mb, P, c - 1.6, c + 1.6, Ht, zk, wall)
            mb.quad(P(c + 1.6, Ht, -0.4), P(c - 1.6, Ht, -0.4), P(c - 1.6, zk, -0.4), P(c + 1.6, zk, -0.4), wall)
            for s_ in (c - 1.6, c + 1.6):
                sg = 1 if s_ > c else -1
                oface(mb, [P(s_, Ht, 0), P(s_, Ht, -0.4), P(s_, zk, -0.4), P(s_, zk, 0)], wall, tuple(t * sg))
            bar(mb, P, c - 1.7, zk + 0.07, c + 1.7, zk + 0.07, 0.14, -0.46, 0.08, 'stone_trim', ends=True)
            for r_, d_, m_ in ((0.64, 0.06, 'stone_trim'), (0.44, 0.075, 'bronze')):
                oface(mb, [P(c + r_ * math.cos(2 * math.pi * k / 20), zm - 1.05 + r_ * math.sin(2 * math.pi * k / 20), d_)
                           for k in range(20)], m_, tuple(n))
        elif i in (1, 3):
            # (the sides stand on the porch's before the front wall, then on the roof, and behind the back wall on the ground)
            light_group(mb, P, c - 0.6, c + 0.6, *zw, 2, mw=0.14)
            holes.append((c - 0.6, c + 0.6, *zw))
            a_, b_ = (0.0, pp) if i == 1 else (Le - pp, Le)              # before the front wall
            wall_holes(mb, P, a_, b_, zt0, Ht, wall, [])
            a2, b2 = (pp, Le - UW_TOWER['back']) if i == 1 else (UW_TOWER['back'], Le - pp)
            wall_holes(mb, P, a2, b2, Hw - 0.3, Ht, wall, holes)
            a3, b3 = (Le - UW_TOWER['back'], Le) if i == 1 else (0.0, UW_TOWER['back'])
            flat_wall(mb, P, a3, b3, plinth - 1.0, Ht, wall)
        else:
            for fl_ in f['fl']:                                          # (the back: a pair of lights a floor)
                light_group(mb, P, c - 1.1, c + 1.1, fl_[0], fl_[1], 2)
                holes.append((c - 1.1, c + 1.1, fl_[0], fl_[1]))
            wall_holes(mb, P, 0, Le, plinth - 1.0, Ht, wall, holes)
        mb.quad(P(Le, zr, -0.4), P(0, zr, -0.4), P(0, Ht, -0.4), P(Le, Ht, -0.4), wall)            # the parapet's inside
        bar(mb, P, -0.1, zm - 1.95, Le + 0.1, zm - 1.95, 0.22, 0.0, 0.12, 'stone_trim')           # string course
        # battlements (the 2016 photo's front): a merlon 2.3 m broad at each corner, a 0.65 m crenel, then on the front
        # the middle block with a low shoulder either side; the other sides in merlons about 2 m broad
        if i == 0:
            mer = [(0.0, 2.3), (Le - 2.3, Le)]
            for a_, b_ in ((c - 1.9, c - 1.6), (c + 1.6, c + 1.9)):                          # the block's shoulders
                mb.box(P((a_ + b_) / 2, Ht + 0.12, -0.2), (b_ - a_, 0.4, 0.24), wall, rotz=rz(t), mats={'top': 'stone_trim'},
                       skip=('bottom',))
            gaps = [(2.3, c - 1.9), (c + 1.9, Le - 2.3)]
        else:
            n_ = max(1, int(round((Le - 4.6 - 0.65) / 2.65)))
            w_ = (Le - 4.6 - 0.65 * (n_ + 1)) / n_
            mer = [(0.0, 2.3)] + [(2.3 + 0.65 + k * (w_ + 0.65), 2.3 + 0.65 + k * (w_ + 0.65) + w_) for k in range(n_)] + [(Le - 2.3, Le)]
            gaps = [(a_[1], b_[0]) for a_, b_ in zip(mer, mer[1:])]
        for a_, b_ in mer:
            a_, b_ = a_ - (0.02 if a_ == 0 else 0), b_ + (0.02 if b_ == Le else 0)
            mb.box(P((a_ + b_) / 2, (Ht + zm) / 2, -0.2), (b_ - a_, 0.4, zm - Ht), wall, rotz=rz(t),
                   mats={'top': 'stone_trim'}, skip=('bottom',))
        for a_, b_ in gaps:
            bar(mb, P, a_, Ht + 0.05, b_, Ht + 0.05, 0.1, -0.42, 0.04, 'stone_trim')            # a crenel's coping
        if ivy:
            z_lo = plinth - 0.5 if i == 2 else zt0
            ivy_patch(iv, P, 0, Le, z_lo, Ht - 0.3, 5.5, 71 + i, cover=ivy * (0.95 if i != 2 else 0.5),
                      holes=[(a - 0.3, b + 0.3, za_ - 0.3, zb_ + 0.35) for a, b, za_, zb_ in holes] + ivh
                      + ([(c - 0.95, c + 0.95, zm - 2.0, zm)] if i == 0 else []))
    stone_base(mb, [(-tw / 2, W / 2), (tw / 2, W / 2), (tw / 2, yk), (-tw / 2, yk)], plinth, wall)
    mb.face([(x_ + (0.4 if x_ < 0 else -0.4), y_ + (0.4 if y_ < 0 else -0.4), zr) for x_, y_ in T], 'roof_flat')
    for sx in (-1.6, 1.6):                                # the two flagstaffs (the 2016 photo)
        mb.cylinder((sx, yf + 1.2), 0.045, zr, zm + 4.6, 'paint_white', seg=6)
    # --- the oriel over the door: canted, of dressed stone, two tiers of lights (three in front, one in each side),
    # a moulded foot tapering to the wall over the arch and a sloped hood
    fw, ow, pj = 3.2, 5.15, 0.8
    z0_, z1_ = zd + 5.05, zd + 12.55
    Q = [(-ow / 2, yf), (-fw / 2, yf - pj), (fw / 2, yf - pj), (ow / 2, yf)]
    tiers = [(zd + 5.35, zd + 8.05), (zd + 9.6, zd + 12.3)]
    for k in range(3):
        P, Le, t, n = edge_P(Q[k], Q[k + 1])
        holes = []
        for za, zb in tiers:
            m_ = 0.14 if k == 1 else 0.22
            light_group(mb, P, m_, Le - m_, za, zb, 3 if k == 1 else 1, mw=0.16, depth=0.2)
            holes.append((m_, Le - m_, za, zb))
        wall_holes(mb, P, 0, Le, z0_, z1_, 'stone_trim', holes)
        for z_ in (z0_ + 0.12, (tiers[0][1] + tiers[1][0]) / 2, z1_ - 0.1):                       # its moulded bands
            bar(mb, P, -0.03, z_, Le + 0.03, z_, 0.2, 0.0, 0.07, 'stone_trim')
        # the foot (down to a line on the wall) and the hood (up to one)
        a_, b_ = Q[k], Q[k + 1]
        fa, fb = (a_[0] * 0.55, yf), (b_[0] * 0.55, yf)
        oface(mb, [(*fa, z0_ - 1.0), (*fb, z0_ - 1.0), (*b_, z0_), (*a_, z0_)], 'stone_trim', (n.x, n.y, -1.0))
        ha, hb = (a_[0] * 0.92, yf), (b_[0] * 0.92, yf)
        oface(mb, [(*a_, z1_), (*b_, z1_), (*hb, z1_ + 0.95), (*ha, z1_ + 0.95)], 'roof_slate', (n.x, n.y, 1.0))
    # --- the stair tower at the tower's north-east corner (the scans: 3.7 x 4.25 m, its rim 1.3 m over the tower's;
    # the higher block behind the tower's right shoulder in the 2016 photo): a plain shaft with a coped parapet
    x0, x1, ya, yb_ = tw / 2 - 0.35, tw / 2 + 3.35, W / 2 - 3.65, W / 2 + 0.6
    zq = zd + UW_TOWER['stair']
    R = [(x0, ya), (x1, ya), (x1, yb_), (x0, yb_)]
    for i in range(4):
        P, Le, t, n = edge_P(R[i], R[(i + 1) % 4])
        z_lo = plinth - 1.0 if i == 2 else Hw - 0.3
        if i == 1:                                         # (the part of its east side behind the back wall)
            flat_wall(mb, P, Le - 0.6, Le, plinth - 1.0, Hw - 0.3, wall)
        flat_wall(mb, P, 0, Le, z_lo, zq, wall)
        mb.quad(P(Le, zq - 1.2, -0.35), P(0, zq - 1.2, -0.35), P(0, zq, -0.35), P(Le, zq, -0.35), wall)
        bar(mb, P, -0.05, zq - 0.9, Le + 0.05, zq - 0.9, 0.18, 0.0, 0.09, 'stone_trim')
        bar(mb, P, -0.04, zq + 0.06, Le + 0.04, zq + 0.06, 0.12, -0.39, 0.06, 'stone_trim')
        if i in (0, 2):
            for z_ in (zd + 14.9, zd + 17.6):                                                       # slit lights
                mb.quad(P(Le / 2 - 0.14, z_, 0.012), P(Le / 2 + 0.14, z_, 0.012), P(Le / 2 + 0.14, z_ + 1.1, 0.012),
                        P(Le / 2 - 0.14, z_ + 1.1, 0.012), 'glass')
                bar(mb, P, Le / 2 - 0.24, z_ - 0.05, Le / 2 + 0.24, z_ - 0.05, 0.1, 0.0, 0.05, 'stone_trim', ends=True)
        if ivy and i != 3:
            ivy_patch(iv, P, 0, Le, z_lo, zq - 0.5, 5.5, 81 + i, cover=ivy * 0.6)
    mb.face([(x_ + (0.35 if x_ < x1 - 1 else -0.35), y_ + (0.35 if y_ < yb_ - 1 else -0.35), zq - 1.2) for x_, y_ in R], 'roof_flat')
    # --- the chimney behind the tower's north-west corner (the scans of four years: a square flue about 1.3 m across
    # outside the back wall, its top 67 - 69 m above the sea)
    cx_, cy_, zc_ = -tw / 2 + 0.75, yk + 0.65, zd + 20.9
    mb.box((cx_, cy_, (plinth - 1.0 + zc_) / 2), (1.3, 1.3, zc_ - plinth + 1.0), wall, skip=('bottom',), mats={'top': 'metal_dark'})
    mb.box((cx_, cy_, zc_ - 0.25), (1.5, 1.5, 0.22), 'stone_trim', skip=('bottom',))


def underwood():
    b = bld(246156115)
    front = (0.27, -1.0)
    L, W = frame_for(b, front)[2:4]
    tw = UW_TOWER['w']
    wing = (L - tw) / 2
    groups = []
    for c_, w_, n_ in ((4.0, 2.25, 2), (10.8, 4.65, 4), (17.3, 4.7, 4)):         # from each end: centre, width, lights
        c_ *= wing / 20.35                                 # (read where the front photo's wing was 20.35 m)
        groups += [(c_ - w_ / 2, c_ + w_ / 2, n_), (L - c_ - w_ / 2, L - c_ + w_ / 2, n_)]
    groups.sort()
    # the porch stands ~2.5 m over the garden walk (about 16 risers in the 2016 photo: five, a landing, then the rest).
    # fh: what brings the eaves to 56.0 m above the sea over the floor the flight gives (8.9 m over the threshold)
    out = stone_hall('underwood', b, front, groups, ivy=1.0, fh=4.12, pitch=0.61, lights=((1.02, 3.65), (0.77, 3.35)),
                     porch=dict(s0=wing, s1=wing + tw, proj=UW_TOWER['proj'], parapet=0.8, win=(1.6, [1.0, 1.0]), hump=False),
                     stairs=dict(width=4.2, wl=5.8, rise=2.45), door=dict(w=2.3, spring=1.8, style='grid', rec=0.9),
                     extra=uw_tower)
    out[0].tower_front = -W / 2 - UW_TOWER['proj']
    return out


# ============================================================================= 스팀슨관 (1920) · 아펜젤러관 (1924)
# Two storeys over a half-sunk basement under a long slate roof with coped gable ends: no tower, battlements, buttresses
# or dormers (reference/스팀슨관_정면_2016.jpg, 아펜젤러관_정면_2016.jpg, 학교연혁_*.jpg; in the 1994 aerial photo both are
# low halls beside 언더우드관's garden showing it their gable ends).  Tall double-hung lights side by side in threes
# between stone mullions, a stone sill under each group and a flat lintel over it, rubble wall between the groups.
# Heights read off the two photos (~37 - 40 px/m at the walls): the ground-floor lights 0.8 - 2.75 m over the floor,
# the upper ones 0.75 - 3.15 m, 3.3 m storeys, the wall top ~7.4 m over the water table; the roof rises ~3.6 m over
# its 7.3 m half width (pitch ~0.5, from where the coped gables' tops fall in the photos' perspective).
LIGHTS = ((0.8, 2.75), (0.75, 3.15))      # sill and head of the lights over each floor


def oface(mb, pts, mat, nrm):
    """A planar face whose winding is chosen so that it faces nrm (local coordinates)."""
    n = Vector()
    for p, q in zip(pts, pts[1:] + pts[:1]):
        n += Vector(((p[1] - q[1]) * (p[2] + q[2]), (p[2] - q[2]) * (p[0] + q[0]), (p[0] - q[0]) * (p[1] + q[1])))
    mb.face(pts if n.dot(Vector(nrm)) >= 0 else pts[::-1], mat)


def split_lights(g0, g1, n, mw=0.2, ratios=None):
    """n lights over [g0, g1] between mullions mw wide, as (s0, s1); ratios: their relative widths."""
    ratios = ratios or [1.0] * n
    w = (g1 - g0 - mw * (len(ratios) - 1)) / sum(ratios)
    out, s = [], g0
    for r in ratios:
        out.append((s, s + w * r))
        s += w * r + mw
    return out


def light_group(mb, P, g0, g1, zs, zh, n, mw=0.2, ratios=None, depth=0.3, trim='stone_trim', frame='frame_dark'):
    """n tall lights side by side in one opening [g0, g1] x [zs, zh] of a wall P(s, z, d) (the wall round it is
    wall_holes'): stone mullions and reveals, a projecting sill under the group, a flat lintel over it and slim stone
    jambs; dark frames, a row of three small panes under the lintel and a double-hung sash below it, each half three
    panes wide and two high (reference/언더우드관_정면_2016.jpg, 스팀슨관_정면_2016.jpg; the narrow vertical bars
    are there in the 1990s too: 학교홈페이지/1-16.jpg).  One glass pane behind the whole group: one room
    seen through its lights (common.py pane_uv)."""
    lights = split_lights(g0, g1, n, mw, ratios)
    reveal(mb, P, g0, g1, zs, zh, depth, trim)
    mb.quad(P(g0, zs, -depth), P(g1, zs, -depth), P(g1, zh, -depth), P(g0, zh, -depth), 'glass', panes=(1, 1))
    for (_, b), (c, _) in zip(lights, lights[1:]):
        bar(mb, P, (b + c) / 2, zs, (b + c) / 2, zh, c - b, -depth, 0.0, trim)
    f0, f1 = -depth + 0.005, -depth + 0.06
    H = zh - zs
    zm, zt = zs + H * 0.38, zs + H * 0.77                         # the sashes' meeting rails; the transom bar
    for a, b in lights:
        fw = min(0.06, (b - a) * 0.12)
        for s in (a + fw / 2, b - fw / 2):
            bar(mb, P, s, zs, s, zh, fw, f0, f1, frame)
        for z in (zs + fw / 2, zh - fw / 2):
            bar(mb, P, a, z, b, z, fw, f0, f1, frame)
        bar(mb, P, a, zm, b, zm, 0.06, f0, f1 + 0.02, frame)
        bar(mb, P, a, zt, b, zt, 0.09, f0, f1 + 0.03, frame)
        for k in (1, 2):
            s = a + (b - a) * k / 3
            bar(mb, P, s, zs, s, zh, 0.04, f0, f1 - 0.015, frame)
        for z in ((zs + zm) / 2, (zm + zt) / 2):
            bar(mb, P, a, z, b, z, 0.04, f0, f1 - 0.015, frame)
    bar(mb, P, g0 - 0.14, zs - 0.08, g1 + 0.14, zs - 0.08, 0.16, 0.0, 0.12, trim, ends=True)       # sill
    bar(mb, P, g0 - 0.12, zh + 0.14, g1 + 0.12, zh + 0.14, 0.28, 0.0, 0.035, trim, ends=True)      # lintel
    for s in (g0 - 0.06, g1 + 0.06):
        bar(mb, P, s, zs, s, zh, 0.12, 0.0, 0.035, trim)


def hall_door(mb, P, sc, zd, door, depth, wall='stone_rubble'):
    """A Tudor-arched doorway centred at sc in a wall P, as in reference/스팀슨관_정면_2016.jpg: ashlar jambs and an
    arch ring standing a little proud of the rubble, a deep reveal, the black steel glazed doors (glazed_door) and the
    lit hall behind (vestibule, depth m in).  Returns the opening to leave out of the wall, (s0, s1, top), and the
    ivy's hole."""
    ow = door['w']
    e0, e1 = sc - ow / 2, sc + ow / 2
    kind, zs = door['arch'], zd + door['spring']
    zap = max(z for _, z in arch_points(e0, e1, zs, kind, 14))
    rec, band = door['rec'], 0.35
    zt = zap + band + 0.15
    for (a_, b_) in ((e0 - band, e0), (e1, e1 + band)):              # stone jambs of the surround
        flat_wall(mb, P, a_, b_, zd - 0.2, zt, 'stone_trim', d=0.05)
        mb.quad(P(a_, zd - 0.2, 0), P(a_, zd - 0.2, 0.05), P(a_, zt, 0.05), P(a_, zt, 0), 'stone_trim')
        mb.quad(P(b_, zd - 0.2, 0.05), P(b_, zd - 0.2, 0), P(b_, zt, 0), P(b_, zt, 0.05), 'stone_trim')
    arch_fill(mb, lambda s_, z_, d_=0.0: P(s_, z_, d_ + 0.05), e0 - band, e1 + band, zs, zt, 0.05, 'stone_trim', kind, 14)
    arch_fill(mb, lambda s_, z_, d_=0.0: P(s_, z_, d_ + 0.08), e0 - band, e1 + band, zs + band * 0.2, zt, 0.001, wall, kind,
              14)                                              # (the rubble spandrels over the arch ring)
    mb.quad(P(e0 - band, zt, 0.05), P(e1 + band, zt, 0.05), P(e1 + band, zt, 0), P(e0 - band, zt, 0), 'stone_trim')
    arch_fill(mb, P, e0, e1, zs, zt, rec, 'stone_trim', kind, 14)      # soffit of the reveal
    mb.quad(P(e0, zd, 0), P(e0, zd, -rec), P(e0, zs, -rec), P(e0, zs, 0), 'stone_trim')
    mb.quad(P(e1, zd, -rec), P(e1, zd, 0), P(e1, zs, 0), P(e1, zs, -rec), 'stone_trim')
    glazed_door(mb, P, e0, e1, zd, zs, kind, -rec + 0.02, door['style'])
    vestibule(mb, P, e0 - 0.5, e1 + 0.5, zd, min(zap + 0.3, zd + 4.4), -rec - 0.01, depth)
    return (e0 - band, e1 + band, zt), (e0 - band - 0.25, e1 + band + 0.25, -1.0, zt + 0.3)


def _stone_ivy_spec(ivy, walls, w):
    """The ivy of one wall of a stone_hall, (cover, z top, mask), as the photos of each wall show it (reference/
    고증.md 3.5): walls {key: cover, or dict(cover=, zmax=, ends=(a, b))}, key 0 the front, 1 / 3 the ends (1 the +x
    one), 2 the back, 'porch', 'bays', 'end_bay'; walls not named take the hall's ivy.  zmax: the strands climb only
    that high over the plinth's foot (their tips thinning as on a full wall), ends: they grow only within a m of the
    wall's first corner and b m of its last, the edge wavering by ~0.5 m; ends_z: (za, zb) how high each of those two
    strips climbs (None: as the wall), as zmax does for the whole wall.  w: (key, the wall's length)."""
    if not ivy:
        return 0.0, None, None
    key, Le = w if w else (None, 0.0)
    spec = (walls or {}).get(key, ivy)
    if not isinstance(spec, dict):
        return spec, None, None
    ends = spec.get('ends')
    ez = spec.get('ends_z') or (None, None)
    mask = None
    if ends:
        def mask(s, z):
            d = 0.35 * math.sin(z * 1.3 + s) + 0.2 * math.sin(z * 3.7)
            dz = 0.3 * math.sin(s * 2.1) + 0.2 * math.sin(s * 5.3)
            return ((s < ends[0] + d and (ez[0] is None or z < ez[0] + dz))
                    or (s > Le - ends[1] - d and (ez[1] is None or z < ez[1] + dz)))
    return spec.get('cover', ivy), spec.get('zmax'), mask


def stone_hall(name, b, front, groups, ivy=1.0, fh=3.3, wall='stone_rubble', pitch=0.5, door_group=None, porch=None,
               bays=None, back=(), chimney=None, door=None, stairs=None, floors=2, plinth=1.3, basement=True,
               dormers=(), end_wins=None, z0=None, rect_fp=None, extra=None, attic=None, end_bay=None, rear=None,
               ivy_walls=None, lights=None, top=0.8):
    """스팀슨관 · 아펜젤러관 (see above), 성암관 and 교육관.  groups: the front's window groups (s0, s1, lights) on every
    floor, s along the front from its left end seen from outside; door_group: the one whose ground-floor place the front
    door takes; porch: a central entrance bay standing forward to a flat parapet a little over the eaves (스팀슨관,
    성암관), or, with top under the eaves, a lower one the wall above it carries on over (교육관); bays: canted bays
    standing forward through both floors to curved coped parapets (아펜젤러관); back: extra groups of the back wall
    (in the place of the porch or bays); chimney: dict(at=(x, y) local, h=its top over the ridge, sky=(x, y): a
    skylight on the back slope).  floors over a
    plinth (basement: a half-sunk storey with low windows under it), dormers: long shed dormers (x0, x1, lights) in
    the local x on both slopes, end_wins: {edge: [(g0, g1, lights, floor)]} for the gable ends (1: the +x end, 3: the
    -x end; g along the edge from its first corner), attic: {edge: (g, width, z0, z1)} a single light in the gable
    (z over the wall top), end_bay: a canted bay standing out of a gable end (스팀슨관's south end), rear: the stair
    window over the back door in the middle of the back wall (스팀슨관, 아펜젤러관), z0: the floor level, rect_fp: the
    main block's corners when the outline takes in a bay, extra(mb, iv, frame): further parts in the local frame,
    ivy_walls: the ivy of single walls (_stone_ivy_spec), lights: the sill and head of the lights over each floor
    (LIGHTS), top: the wall over the top floor (its height less the lights' sills)."""
    cx, cy, L, W, ang, z0_ = frame_for(dict(b, footprint=rect_fp) if rect_fp else b, front)
    stairs = dict(dict(width=3.6, wl=None, rise=1.3, cheeks=True, lamps=False, terrace=None), **(stairs or {}))
    door = dict(dict(w=2.2, arch='tudor', spring=1.9, style='panel', rec=0.6), **(door or {}))
    z0 = lift_base(z0_ if z0 is None else z0, cx, cy, ang, W / 2 + 3.3, plinth - 0.1, stairs['rise'])
    mb = MeshBuilder('lm_' + name)
    iv = MeshBuilder('lm_' + name + '_ivy')
    mb.xf = iv.xf = local_frame(cx, cy, ang, z0)
    gl = local_ground(mb)
    if stairs['terrace']:
        # (스팀슨관: the road along its front runs on a terrace, a deck over ground pulled down under it -- campus.json
        # stimson_front.  What stands at the front wall's foot stands on the deck)
        tr_, gl0_ = stairs['terrace'], gl

        def gl(lx, ly):
            if -W / 2 - tr_['road'][1] < ly < -W / 2 + 0.5 and abs(lx) < L / 2 + 1.0:
                return max(gl0_(lx, ly), lerp_table(tr_['zr'], lx) - z0)
            return gl0_(lx, ly)
    zd = plinth - 0.1                          # door threshold = top of the entrance porch
    Hw = plinth + floors * fh + top            # wall top
    hz = Hw + W / 2 * pitch                    # ridge
    eave = 0.4
    lights = lights or LIGHTS
    fl = [(plinth + f * fh + lights[min(f, 1)][0], plinth + f * fh + lights[min(f, 1)][1]) for f in range(floors)]
    body = rect(L, W)
    rd = None
    if rear:
        # the back door, in the middle of the back wall (s from its +x end), at the stair's landing half a storey
        # under the ground floor, a riser or two over the yard behind
        P2 = edge_P(body[2], body[3])[0]
        dw, dh = rear['door']
        g = max(gl(*P2(L / 2 + o, 0, 1.0)[:2]) for o in (-dw / 2 - 0.4, 0.0, dw / 2 + 0.4))
        zr0 = min(max(plinth + rear['zd'], g + 0.03), plinth - 0.35)
        rd = (L / 2 - dw / 2, L / 2 + dw / 2, zr0, zr0 + dh, g)
    stone_base(mb, body, plinth, wall, gap=(2, rd[0], rd[1], rd[2]) if rd else None)
    rz = lambda t: math.atan2(t.y, t.x)

    def windows(P, wins, holes, s0=-1e9, s1=1e9):
        """wins: (g0, g1, lights, floor[, ratios, mullion]); adds their openings (and the ivy's) to holes"""
        for w in wins:
            g0, g1, nl, f = w[:4]
            if g1 <= s0 or g0 >= s1:
                continue
            ratios = w[4] if len(w) > 4 else None
            mw = w[5] if len(w) > 5 else 0.2
            light_group(mb, P, g0, g1, fl[f][0], fl[f][1], nl, mw=mw, ratios=ratios)
            if f == 0 and basement:
                basement_windows(mb, P, g0, g1, (g1 - g0) / nl, plinth, gl, wall, ww=0.62, sunk=bool(stairs['terrace']))
            holes.append((g0, g1, fl[f][0], fl[f][1]))

    def profile_wall(P, prof, zb, d=0.0, inner=None, cope=True):
        """A wall face over zb whose top follows prof [(s, z), ...]; inner: the depth of its back face (a parapet),
        cope: a stone coping along the top"""
        for (sa, za), (sb, zb_) in zip(prof, prof[1:]):
            for dd, sg in ((d, 1), (inner, -1)):
                if dd is None:
                    continue
                pts = [P(sa, zb, dd), P(sb, zb, dd)] + [P(s_, z_, dd) for s_, z_ in ((sb, zb_), (sa, za)) if z_ > zb + 1e-4]
                if len(pts) > 2:
                    mb.face(pts if sg > 0 else pts[::-1], wall)
            if cope:
                bar(mb, P, sa, za + 0.05, sb, zb_ + 0.05, 0.14, (inner if inner is not None else -0.3) - 0.04, d + 0.08,
                    'stone_trim')

    def ivy_wall(P, s0, s1, z1, holes, seed, top=None, w=None):
        cover, zmax, mask = _stone_ivy_spec(ivy, ivy_walls, w)
        if cover:
            ivy_patch(iv, P, s0, s1, 0, min(z1, zmax or z1), 5.5, seed, cover=cover, holes=holes, top=top, mask=mask)

    def rear_middle(P, holes, ivh):
        """The middle of the back wall (the 2013 survey's rear elevations, in 안대환 2016): the stair's lights, three
        tall ones at the landing between the floors (and on 아펜젤러관 three low ones under the eaves at the next),
        over the back door; a small window either side of the door under one lintel; steps down to the yard."""
        a, b, zr0, zr1, g = rd
        c, hw = (a + b) / 2, rear['w'] / 2
        for zs, zh in rear['lights']:
            light_group(mb, P, c - hw, c + hw, plinth + zs, plinth + zh, 3)
            holes.append((c - hw, c + hw, plinth + zs, plinth + zh))
        sw, sh = rear['side']
        for s in (a - 0.3 - sw, b + 0.3):
            light_group(mb, P, s, s + sw, zr1 - sh, zr1, 1, depth=0.25)
            holes.append((s, s + sw, max(zr1 - sh, plinth), zr1))
        holes.append((a, b, plinth, zr1))
        ivh.append((c - hw - 0.3, c + hw + 0.3, -1.0, plinth + rear['lights'][-1][1] + 0.3))
        reveal(mb, lambda s, z, d=0.0: P(s, z, d + 0.33), a, b, zr0, zr1, 0.63, 'stone_trim')
        for s0_, s1_ in ((a - 0.2, a - 0.002), (b + 0.002, b + 0.2)):           # the door's stone jambs
            bar(mb, P, (s0_ + s1_) / 2, zr0 - 0.05, (s0_ + s1_) / 2, zr1, s1_ - s0_, 0.0, 0.34, 'stone_trim')
        bar(mb, P, a - 0.45 - sw, zr1 + 0.16, b + 0.45 + sw, zr1 + 0.16, 0.3, 0.0, 0.36, 'stone_trim', ends=True)
        zt = zr1 - 0.42                                     # a boarded door under a transom light
        mb.quad(P(a, zr0, -0.3), P(b, zr0, -0.3), P(b, zt, -0.3), P(a, zt, -0.3), 'wood_dark')
        mb.quad(P(a, zt, -0.3), P(b, zt, -0.3), P(b, zr1, -0.3), P(a, zr1, -0.3), 'glass', panes=(1, 1))
        bar(mb, P, a, zt, b, zt, 0.08, -0.3, -0.24, 'frame_dark')
        for k in range(1, 4):
            s = a + (b - a) * k / 4
            bar(mb, P, s, zr0 + 0.05, s, zt - 0.04, 0.025, -0.3, -0.285, 'frame_dark')
        n = int(math.ceil((zr0 - g - 0.08) / 0.17))
        ang_ = rz(Vector(P(1, 0)) - Vector(P(0, 0)))
        for k in range(n):                                  # (granite steps, each one tread further out)
            zt_, zb_ = zr0 - k * (zr0 - g) / n, g - 0.25
            dd = 0.34 + 0.32 * (k + 1)
            mb.box(P(c, (zt_ + zb_) / 2, dd / 2), (b - a + 0.7, dd, zt_ - zb_), 'stone_step', rotz=ang_, skip=('bottom',))

    # --- the four walls
    hidden = []                                # front spans the porch or the bays stand in front of
    low_porch = bool(porch) and porch.get('top') is not None and porch['top'] < Hw
    if porch and not low_porch:
        hidden.append((porch['s0'], porch['s1']))
    for s0, s1 in (bays or {}).get('at', ()):
        hidden.append((s0, s1))
    for i in range(4):
        P, Le, t, n = edge_P(body[i], body[(i + 1) % 4])
        holes, ivh = [], []
        if Le < W + 0.1:                       # gable ends: two pairs of lights a floor, a coped gable over the roof
            wins = (end_wins or {}).get(i) or [(Le / 2 + a, Le / 2 + b, 2, f) for a, b in ((-4.4, -2.2), (2.2, 4.4))
                                               for f in range(floors)]
            windows(P, wins, holes)
            wall_holes(mb, P, 0, Le, plinth, Hw, wall, holes)
            rl = lambda s, Le=Le: Hw + (Le / 2 - abs(s - Le / 2)) * pitch        # the roof's top over the wall line
            pr = 0.32                                                            # the parapet over the roof
            if (attic or {}).get(i):
                # a single light high in the gable (the attic storey's, or a vent), the gable round it in pieces
                g, aw, za, zb = attic[i]
                a_, b_, za, zb = g - aw / 2, g + aw / 2, Hw + za, Hw + zb
                sl = lambda z: (z - Hw - pr) / pitch                             # where the coping line is at z
                light_group(mb, P, a_, b_, za, zb, 1)
                holes.append((a_, b_, za, zb))
                mb.face([P(0, Hw), P(Le, Hw), P(Le, Hw + pr), P(Le - sl(za), za), P(sl(za), za), P(0, Hw + pr)], wall)
                mb.face([P(sl(za), za), P(a_, za), P(a_, zb), P(sl(zb), zb)], wall)
                mb.face([P(b_, za), P(Le - sl(za), za), P(Le - sl(zb), zb), P(b_, zb)], wall)
                mb.face([P(sl(zb), zb), P(Le - sl(zb), zb), P(Le / 2, hz + pr)], wall)
            else:
                mb.face([P(0, Hw), P(Le, Hw), P(Le, Hw + pr), P(Le / 2, hz + pr), P(0, Hw + pr)], wall)
            mb.quad(P(Le / 2, hz, -0.42), P(0, Hw, -0.42), P(0, Hw + pr, -0.42), P(Le / 2, hz + pr, -0.42), wall)
            mb.quad(P(Le, Hw, -0.42), P(Le / 2, hz, -0.42), P(Le / 2, hz + pr, -0.42), P(Le, Hw + pr, -0.42), wall)
            ce = eave * pitch
            bar(mb, P, -0.45, Hw + pr + 0.07 - 0.45 * pitch, Le / 2, hz + pr + 0.07, 0.2, -0.5, 0.1, 'stone_trim')
            bar(mb, P, Le / 2, hz + pr + 0.07, Le + 0.45, Hw + pr + 0.07 - 0.45 * pitch, 0.2, -0.5, 0.1, 'stone_trim')
            for s in (-0.15, Le + 0.15):       # kneelers at the foot of the copings, over the ends of the eaves
                kb, kt = Hw - ce - 0.1, Hw + pr + 0.12
                mb.box(P(s, (kb + kt) / 2, -0.2), (0.55, 0.5, kt - kb), 'stone_trim', rotz=rz(t))
            ivy_wall(P, 0, Le, hz - 0.4, holes, i, top=lambda s, rl=rl: rl(s) - 0.4, w=(i, Le))
            continue
        front_side = (i == 0)
        if front_side:
            wins = [(g0, g1, nl, f) for k, (g0, g1, nl) in enumerate(groups) for f in range(floors)
                    if not (f == 0 and k == door_group)]
            spans, s = [], 0.0
            for a, b_ in sorted(hidden):
                spans.append((s, a))
                s = b_
            spans.append((s, Le))
            if door_group is not None:         # the door in the front wall itself (아펜젤러관)
                g0, g1, _ = groups[door_group]
                dh, dhole = hall_door(mb, P, (g0 + g1) / 2, zd, door, 3.0, wall)
                holes.append((dh[0], dh[1], -1.0, dh[2]))
                ivh.append(dhole)
        else:
            wins = [(g0, g1, nl, f) for g0, g1, nl in list(groups) + list(back) for f in range(floors)
                    if not (rd and i == 2 and g1 > rd[0] - 0.5 and g0 < rd[1] + 0.5)]
            spans = [(0.0, Le)]
            if rd and i == 2:
                rear_middle(P, holes, ivh)
        for s0, s1 in spans:
            windows(P, wins, holes, s0, s1)
        for s0, s1 in spans:
            wall_holes(mb, P, s0, s1, plinth, Hw, wall, [h for h in holes if h[1] > s0 and h[0] < s1])
            ivy_wall(P, s0, s1, Hw + 0.3, holes + ivh, i * 3 + int(s0), w=(i, Le))
        bar(mb, P, -0.05, Hw - 0.15, Le + 0.05, Hw - 0.15, 0.3, 0.0, 0.12, 'stone_trim', ends=True)   # cornice
    # --- slate roof (gable along L), plain eaves with a gutter
    ze = Hw - eave * pitch
    A, B, C, D = (-L / 2, -W / 2 - eave, ze), (L / 2, -W / 2 - eave, ze), (L / 2, W / 2 + eave, ze), (-L / 2, W / 2 + eave, ze)
    R1, R2 = (-L / 2, 0, hz), (L / 2, 0, hz)
    mb.face([A, B, R2, R1], 'roof_slate')
    mb.face([C, D, R1, R2], 'roof_slate')
    mb.box((0, 0, hz + 0.05), (L, 0.32, 0.16), 'roof_slate', skip=('bottom',))       # ridge tiles
    for sg in (-1, 1):
        mb.box((0, sg * (W / 2 + eave - 0.04), ze - 0.05), (L, 0.08, 0.12), 'roof_slate')      # fascia
        oface(mb, [(-L / 2, sg * W / 2, ze - 0.02), (L / 2, sg * W / 2, ze - 0.02), (L / 2, sg * (W / 2 + eave), ze - 0.02),
                   (-L / 2, sg * (W / 2 + eave), ze - 0.02)], 'stone_trim', (0, 0, -1))         # soffit
    if chimney:
        # 스팀슨관's dressed-stone chimney astride the ridge, left of the porch (reference/스팀슨관_정면_2016.jpg and
        # 스팀슨관_측면_2016.jpg; from the back road its foot meets the ridge, the 2010 / 2011 roadview; 10.5 m from the
        # south end in the 2013 survey's attic plan): a broad base on the ridge, a square shaft, a moulded cap and a
        # low domed top, its top ~3 m over the ridge
        x, y = chimney['at']
        zt_ = hz + chimney['h']
        zb_ = hz - (0.6 + abs(y)) * pitch - 0.15
        z1, z2 = hz + 0.45, zt_ - 0.85
        mb.box((x, y, (zb_ + z1) / 2), (1.2, 1.2, z1 - zb_), 'stone_trim', skip=('bottom',))
        mb.box((x, y, (z1 + z2) / 2), (0.8, 0.8, z2 - z1), 'stone_trim', skip=('bottom', 'top'))
        mb.box((x, y, z2 + 0.06), (0.92, 0.92, 0.12), 'stone_trim', skip=('bottom',))
        mb.box((x, y, z2 + 0.25), (1.05, 1.05, 0.26), 'stone_trim', skip=('bottom',))
        ring = [(0.0, 0.46), (0.17, 0.42), (0.33, 0.3), (0.43, 0.14), (0.48, 0.0)]     # the dome: (rise, radius)
        oc = [(math.cos(math.pi / 8 + math.pi / 4 * k), math.sin(math.pi / 8 + math.pi / 4 * k)) for k in range(8)]
        zd_ = z2 + 0.38
        for (h0_, r0_), (h1_, r1_) in zip(ring, ring[1:]):
            for (c0, s0_), (c1, s1_) in zip(oc, oc[1:] + oc[:1]):
                mb.face([(x + r0_ * c0, y + r0_ * s0_, zd_ + h0_), (x + r0_ * c1, y + r0_ * s1_, zd_ + h0_),
                         (x + r1_ * c1, y + r1_ * s1_, zd_ + h1_), (x + r1_ * c0, y + r1_ * s0_, zd_ + h1_)][:4 if r1_ else 3],
                        'stone_trim', smooth='chimney_dome')
        if chimney.get('sky'):                 # a small skylight on the back slope below it
            sx, sy = chimney['sky']
            zr_ = lambda yy: hz - yy * pitch + 0.06
            mb.face([(sx - 0.35, sy - 0.45, zr_(sy - 0.45)), (sx + 0.35, sy - 0.45, zr_(sy - 0.45)),
                     (sx + 0.35, sy + 0.45, zr_(sy + 0.45)), (sx - 0.35, sy + 0.45, zr_(sy + 0.45))], 'metal_dark')
            mb.face([(sx - 0.28, sy - 0.38, zr_(sy - 0.38) + 0.01), (sx + 0.28, sy - 0.38, zr_(sy - 0.38) + 0.01),
                     (sx + 0.28, sy + 0.38, zr_(sy + 0.38) + 0.01), (sx - 0.28, sy + 0.38, zr_(sy + 0.38) + 0.01)],
                    'glass_reflect')
    y_face = -W / 2
    if porch:
        # 스팀슨관's entrance bay: rubble, the door in an ashlar surround, three lights over it (a wide one between two
        # narrow), a flat parapet ~0.9 m over the eaves with a low rise in the middle of its coping
        # 성암관's: wider and deeper, five lights over the door (its oriel seen from the garden); 교육관's: a narrow
        # bay of pale dressed stone, two storeys, the wall carrying on over it (top under the eaves)
        p0, p1, pp = porch['s0'] - L / 2, porch['s1'] - L / 2, porch['proj']
        pwall = porch.get('wall', wall)
        yf = -W / 2 - pp
        y_face = yf
        ztp = porch['top'] if porch.get('top') is not None else Hw + porch.get('parapet', 0.8)
        zr = (ztp - 0.45) if low_porch else Hw + 0.4                # its flat roof
        y_r = -W / 2 if low_porch else -W / 2 + (zr - Hw) / pitch + 0.05   # where the main roof comes up to it
        stone_base(mb, [(p0, yf), (p1, yf), (p1, -W / 2), (p0, -W / 2)], plinth, wall)
        P, Le, t, n = edge_P((p0, yf), (p1, yf))
        sc = Le / 2
        dh, dhole = hall_door(mb, P, sc, zd, door, pp + 2.4, pwall)
        holes = [(dh[0], dh[1], -1.0, dh[2])]
        ww_, rat = porch['win']
        windows(P, [(sc - ww_ / 2, sc + ww_ / 2, len(rat), 1, rat, 0.18)], holes)
        wall_holes(mb, P, 0, Le, plinth, ztp, pwall, holes)
        mb.quad(P(Le, zr, -0.35), P(0, zr, -0.35), P(0, ztp, -0.35), P(Le, ztp, -0.35), pwall)
        if porch.get('hump', True):
            hump = [(0, ztp), (sc - 1.25, ztp), (sc - 0.75, ztp + 0.2), (sc + 0.75, ztp + 0.2), (sc + 1.25, ztp), (Le, ztp)]
            profile_wall(P, hump[1:5], ztp, inner=-0.35)
            for a_, b_ in ((-0.04, sc - 1.25), (sc + 1.25, Le + 0.04)):
                bar(mb, P, a_, ztp + 0.05, b_, ztp + 0.05, 0.14, -0.39, 0.08, 'stone_trim', ends=True)
        else:
            bar(mb, P, -0.04, ztp + 0.05, Le + 0.04, ztp + 0.05, 0.14, -0.39, 0.08, 'stone_trim', ends=True)
        for s in (0.22, Le - 0.22):                                 # the raised ends of the coping
            bar(mb, P, s - 0.25, ztp + 0.16, s + 0.25, ztp + 0.16, 0.16, -0.39, 0.1, 'stone_trim', ends=True)
        if pwall == wall:
            ivy_wall(P, 0, Le, ztp - 0.15, holes + [dhole], 41, w=('porch', Le))
        for pa, pb, sg in (((p1, yf), (p1, -W / 2), 1), ((p0, -W / 2), (p0, yf), -1)):   # its sides
            P2, Le2, t2, _ = edge_P(pa, pb)
            flat_wall(mb, P2, 0, Le2, plinth, ztp, pwall)
            mb.quad(P2(Le2, zr, -0.35), P2(0, zr, -0.35), P2(0, ztp, -0.35), P2(Le2, ztp, -0.35), pwall)
            bar(mb, P2, -0.04, ztp + 0.05, Le2 + 0.04, ztp + 0.05, 0.14, -0.39, 0.08, 'stone_trim', ends=True)
            if pwall == wall:
                ivy_wall(P2, 0, Le2, ztp - 0.15, [], 43 + sg, w=('porch', Le2))
            if low_porch:
                continue
            xi = (p1 - 0.35) if sg > 0 else (p0 + 0.35)
            xo = p1 if sg > 0 else p0
            oface(mb, [(xi, -W / 2, Hw), (xo, -W / 2, Hw), (xo, -W / 2, ztp), (xi, -W / 2, ztp)], wall, (0, 1, 0))
            oface(mb, [(xi, -W / 2, Hw), (xi, -W / 2, zr), (xi, y_r, zr)], wall, (sg, 0, 0))
        mb.face([(p0 + 0.35, yf + 0.35, zr), (p1 - 0.35, yf + 0.35, zr), (p1 - 0.35, y_r, zr), (p0 + 0.35, y_r, zr)], 'roof_flat')
    for s0, s1 in (bays or {}).get('at', ()):
        # 아펜젤러관's end bays: canted, a pair of lights in front and one in each angled side on both floors, standing
        # through the eaves to a coped parapet that rises in a low curve over the front (reference/아펜젤러관_정면_2016.jpg)
        x0, x1 = s0 - L / 2, s1 - L / 2
        xc, fw, pj = (x0 + x1) / 2, bays['front'], bays['proj']
        ztf, ztw, zr = Hw + 0.8, Hw + 0.45, Hw + 0.3
        y_r = -W / 2 + (zr - Hw) / pitch + 0.05
        Q = [(x0, -W / 2), (xc - fw / 2, -W / 2 - pj), (xc + fw / 2, -W / 2 - pj), (x1, -W / 2)]
        stone_base(mb, Q, plinth, wall)
        for k in range(3):
            P, Le, t, n = edge_P(Q[k], Q[k + 1])
            holes = []
            if k == 1:
                m_ = (Le - 2 * 0.95 - 0.45) / 2
                windows(P, [(m_, Le - m_, 2, f, None, 0.45) for f in (0, 1)], holes)
                prof = [(Le * j / 8, ztf + 0.18 * math.sin(math.pi * j / 8)) for j in range(9)]
            else:
                windows(P, [(Le / 2 - 0.26, Le / 2 + 0.26, 1, f) for f in (0, 1)], holes)
                prof = [(0, ztw), (Le, ztf)] if k == 0 else [(0, ztf), (Le, ztw)]
            zlo = min(z for _, z in prof)
            wall_holes(mb, P, 0, Le, plinth, zlo, wall, holes)
            profile_wall(P, prof, zlo, inner=-0.3)
            mb.quad(P(Le, zr, -0.3), P(0, zr, -0.3), P(0, zlo, -0.3), P(Le, zlo, -0.3), wall)
            ivy_wall(P, 0, Le, ztf, holes, 51 + k + int(x0), w=('bays', Le),
                     top=lambda s, prof=prof: prof[0][1] + (prof[-1][1] - prof[0][1]) * s / max(prof[-1][0], 1e-3) - 0.25)
        inset = offset_poly(Q, -0.3)
        inset[0] = (inset[0][0], y_r)
        inset[3] = (inset[3][0], y_r)
        mb.face([(p[0], p[1], zr) for p in inset], 'roof_flat')
        for xi, xo, sg in ((inset[0][0], x0, -1), (inset[3][0], x1, 1)):
            oface(mb, [(xi, -W / 2, Hw), (xo, -W / 2, Hw), (xo, -W / 2, ztw), (xi, -W / 2, ztw)], wall, (0, 1, 0))
            oface(mb, [(xi, -W / 2, Hw), (xi, -W / 2, zr), (xi, y_r, zr)], wall, (sg, 0, 0))
    if end_bay:
        # 스팀슨관's south end (reference/스팀슨관_측면_2016.jpg, the 2010 roadview, the 2013 survey's plans): a canted
        # bay in the middle of the gable through both floors, two lights in front and one in each angled side, a
        # moulded band over the upper lights and a coped parapet about the height of the eaves, a carved shield on
        # its front; the flat roof behind it runs back to the gable
        eb = end_bay
        sg = 1 if eb['edge'] == 1 else -1
        xw, h0, h1, fw, pj = sg * L / 2, -eb['span'] / 2, eb['span'] / 2, eb['front'] / 2, eb['proj']
        Q = ([(xw, h0), (xw + pj, -fw), (xw + pj, fw), (xw, h1)] if sg > 0 else
             [(xw, h1), (xw - pj, fw), (xw - pj, -fw), (xw, h0)])
        zt, zr, zb = Hw + eb.get('top', 0.1), Hw - 0.45, Hw - 0.8
        stone_base(mb, Q, plinth, wall)
        for k in range(3):
            P, Le, t, n = edge_P(Q[k], Q[k + 1])
            holes = []
            if k == 1:
                m_ = (Le - 2 * eb['light'] - 0.3) / 2
                windows(P, [(m_, Le - m_, 2, f, None, 0.3) for f in range(floors)], holes)
            else:
                windows(P, [(Le / 2 - eb['side'] / 2, Le / 2 + eb['side'] / 2, 1, f) for f in range(floors)], holes)
            wall_holes(mb, P, 0, Le, plinth, zt, wall, holes)
            mb.quad(P(Le, zr, -0.3), P(0, zr, -0.3), P(0, zt, -0.3), P(Le, zt, -0.3), wall)     # (the parapet's inside)
            bar(mb, P, -0.06, zt + 0.06, Le + 0.06, zt + 0.06, 0.16, -0.36, 0.08, 'stone_trim')  # coping
            bar(mb, P, -0.06, zb, Le + 0.06, zb, 0.24, 0.0, 0.12, 'stone_trim')                  # the band
            if k == 1:                                      # the shield
                sh = [(-0.24, -0.05), (0.0, -0.32), (0.24, -0.05), (0.24, 0.28), (-0.24, 0.28)]   # (anticlockwise)
                zc_ = (zb + zt) / 2 + 0.03
                mb.face([P(Le / 2 + u, zc_ + v, 0.07) for u, v in sh], 'stone_trim')
                for p, q in zip(sh, sh[1:] + sh[:1]):
                    mb.quad(P(Le / 2 + q[0], zc_ + q[1], 0.07), P(Le / 2 + p[0], zc_ + p[1], 0.07),
                            P(Le / 2 + p[0], zc_ + p[1], 0.0), P(Le / 2 + q[0], zc_ + q[1], 0.0), 'stone_trim')
            ivy_wall(P, 0, Le, zb, holes, 61 + k, w=('end_bay', Le))
        inset = offset_poly(Q, -0.3)
        inset[0], inset[3] = (xw, inset[0][1]), (xw, inset[3][1])
        mb.face([(p[0], p[1], zr) for p in inset], 'roof_flat')
    # entrance steps: porch, granite flights with a landing, rubble side walls and capped posts
    if stairs.get('side'):                     # a landing before the door and one flight down along the wall
        side_steps(mb, y_face, zd, gl, stairs['side'], (porch['s1'] - porch['s0']) / 2 + 0.4 if porch else stairs['width'] / 2 + 0.6,
                   -W / 2, wall=wall, rec=door['rec'], fw=stairs['width'])
    elif stairs['terrace']:                    # two flights, the road between them (스팀슨관)
        tr_ = stairs['terrace']
        terrace_steps(mb, y_face, zd, stairs['width'], dict(tr_, zr0=tr_['zr0'] - z0, zg0=tr_['zg0'] - z0,
                                                             flights=[dict(f_, zr=f_['zr'] - z0, zg=f_['zg'] - z0) for f_ in tr_['flights']],
                                                             south=dict(tr_['south'], zr=tr_['south']['zr'] - z0, zg=tr_['south']['zg'] - z0)
                                                             if tr_.get('south') else None),
                      -W / 2, wall=wall, rec=door['rec'])
    else:
        hall_steps(mb, y_face, zd, stairs['width'], gl, wall=wall, wl=stairs['wl'], cheeks=stairs['cheeks'],
                   lamps=stairs['lamps'], rec=door['rec'])
    for x0, x1, nl in dormers:
        for sg in (-1, 1):
            shed_dormer(mb, x0, x1, nl, sg, W, hz, pitch)
    if extra:
        extra(mb, iv, dict(L=L, W=W, plinth=plinth, fh=fh, Hw=Hw, hz=hz, pitch=pitch, wall=wall, gl=gl, ivy=ivy, fl=fl))
    mb.z_base = z0
    return [mb, iv]


def shed_dormer(mb, x0, x1, nl, sg, W, hz, pitch, hd=1.15, p2=0.12, inset=0.9):
    """A long shed dormer on the slope facing sg (-1: the front, -y), as on 교육관 (reference/학교연혁_유억겸기념관_옛
    교육관.jpg, two on the front slope; 2003_가을_교육관_서쪽면.jpg, a row on the back): its front set back `inset` from
    the wall line, nl small lights in a dark frame, slate cheeks and a flatter slate roof back up into the main roof."""
    a0 = W / 2 - inset
    zf0 = hz - a0 * pitch                         # the main roof at the dormer's front
    zf1 = zf0 + hd
    am = a0 - hd / (pitch - p2)                   # where the dormer's roof meets the main roof
    zm = hz - am * pitch
    yd, ym = sg * a0, sg * am
    oface(mb, [(x0, yd, zf0 - 0.05), (x1, yd, zf0 - 0.05), (x1, yd, zf1), (x0, yd, zf1)], 'frame_dark', (0, sg, 0))
    lw = (x1 - x0) / nl
    for k in range(nl):
        a, b = x0 + k * lw + lw * 0.16, x0 + (k + 1) * lw - lw * 0.16
        oface(mb, [(a, yd + sg * 0.02, zf0 + 0.22), (b, yd + sg * 0.02, zf0 + 0.22), (b, yd + sg * 0.02, zf1 - 0.2),
                   (a, yd + sg * 0.02, zf1 - 0.2)], 'glass', (0, sg, 0))
        mb.box(((a + b) / 2, yd + sg * 0.04, (zf0 + zf1) / 2 + 0.02), (0.05, 0.04, zf1 - zf0 - 0.42), 'frame_white')
    mb.box(((x0 + x1) / 2, yd + sg * 0.05, zf0 + 0.15), (x1 - x0 + 0.1, 0.1, 0.08), 'stone_trim')     # its sill
    for x, nx in ((x0, -1), (x1, 1)):                                                          # the cheeks
        oface(mb, [(x, yd, zf0 - 0.05), (x, yd, zf1), (x, ym, zm)], 'roof_slate', (nx, 0, 0))
    oface(mb, [(x0 - 0.12, yd + sg * 0.14, zf1 + 0.06), (x1 + 0.12, yd + sg * 0.14, zf1 + 0.06), (x1 + 0.12, ym, zm + 0.03),
               (x0 - 0.12, ym, zm + 0.03)], 'roof_slate', (0, sg * p2, 1))


def profile_wall(mb, ya, yb, xs, tops, bots, wall, cap='stone_trim', ct=0.14):
    """A wall between ya < yb across a builder's local x stations xs (increasing), its top following tops and its
    underside bots (z at each station), the top ct m in a pale coping, closed at both ends: the parapets of a flight
    that stands free over open ground (교육관's north flight)."""
    for i in range(len(xs) - 1):
        xa, xb, ta, tb, ba, bb = xs[i], xs[i + 1], tops[i], tops[i + 1], bots[i], bots[i + 1]
        ma, mbz = max(ba, ta - ct), max(bb, tb - ct)
        for y, out in ((ya, False), (yb, True)):
            q = [(xa, y, ba), (xb, y, bb), (xb, y, mbz), (xa, y, ma)]
            c = [(xa, y, ma), (xb, y, mbz), (xb, y, tb), (xa, y, ta)]
            if out:
                q, c = q[::-1], c[::-1]
            mb.face(q, wall)
            mb.face(c, cap)
        mb.quad((xa, ya, ta), (xb, ya, tb), (xb, yb, tb), (xa, yb, ta), cap)
        mb.quad((xa, yb, ba), (xb, yb, bb), (xb, ya, bb), (xa, ya, ba), wall)
    for i, sg in ((0, -1), (len(xs) - 1, 1)):
        x, t, bt = xs[i], tops[i], bots[i]
        q = [(x, yb, bt), (x, ya, bt), (x, ya, t), (x, yb, t)]
        mb.face(q if sg < 0 else q[::-1], wall)


def gyoyuk_north_flight(mb, iv, f, s0, s1, bd=2.4, fw=2.3, pt=0.35, ld=2.0, T=0.3, maxrise=0.21):
    """교육관's north end: a square stone bay standing out from the middle of the gable, a pointed-arched door
    in its north face a storey up and a plain door under it at the ground; before the upper door a landing, and from
    it a straight granite flight down to the yard, square to the gable (out along +x, the bay's axis), between solid
    parapets of the wall's stone with a pale coping that end at the foot in square capped posts.  The landing and the
    upper flight stand free, the ground running on under them to the lower door; lower down, where its underside
    comes within 1.4 m of the ground, it is walled in down to it.  The west parapet runs on past the foot as a low wall to a lower post.
    reference/2003_가을_연희관앞정원과_교육관_북쪽계단.jpg (from the north-west, above: the flight coming down towards the
    yard, grass and leaves under it, the lower door under the landing), 2003_가을_교육관_서쪽면.jpg (the landing's west
    side flush with the bay's, the lower door straight under the upper one) and the Kakao roadview from the yard
    (Aug. 2008 pano 2381727, June 2026 1212397962: the same flight, its side parapets and the posts at its foot).  It
    had been drawn running east along the gable from a landing beside the bay, over a solid wedge of wall.
    Local frame of stone_hall: the end at x = L/2, s along it from the front corner (y = s - W/2)."""
    L, W, plinth, fh, wall, gl = f['L'], f['W'], f['plinth'], f['fh'], f['wall'], f['gl']
    xe = L / 2
    y0, y1 = s0 - W / 2, s1 - W / 2
    yc = (y0 + y1) / 2
    zl = plinth + fh - 0.1                        # the landing: the first floor's threshold
    zt = plinth + 2 * fh - 0.25                   # the bay's top, under the second floor's lights
    xf, xs = xe + bd, xe + bd + ld                # the bay's north face, the landing's edge (the flight's head)
    ya, yb = yc - fw / 2, yc + fw / 2             # the flight between its parapets
    yA, yB = ya - pt, yb + pt
    gnd_at = lambda x: max(gl(x, yA + (yB - yA) * k / 6) for k in range(7))
    zb = gnd_at(xf + 0.6) - 0.02                  # the ground under the landing, at the lower door
    gnd = min(gl(xf + 0.5, yc), gl(xs + 5.0, yc), zb) - 0.6     # footings
    # the bay, its base opened for the lower door
    dl = 1.1                                      # the lower door
    stone_base(mb, [(xe - 0.2, y0), (xf, y0), (xf, y1), (xe - 0.2, y1)], plinth, wall,
               gap=(1, (y1 - y0) / 2 - dl / 2, (y1 - y0) / 2 + dl / 2, zb))
    faces = (((xf, y0), (xf, y1)), ((xf, y1), (xe, y1)), ((xe, y0), (xf, y0)))
    for k, (pa, pb) in enumerate(faces):
        P, Le, t, n = edge_P(pa, pb)
        holes = []
        if k == 0:                                # the upper door, in the north face
            dw, rw = 1.2, 0.25                     # (its apex and the ring's stay under the bay's top)
            e0, e1 = Le / 2 - dw / 2, Le / 2 + dw / 2
            zs = zl + 1.5
            for (a_, b_) in ((e0 - rw, e0), (e1, e1 + rw)):
                flat_wall(mb, P, a_, b_, zl, zs + 0.2, 'stone_trim', d=0.04)
            arch_fill(mb, lambda s_, z_, d_=0.0: P(s_, z_, d_ + 0.04), e0 - rw, e1 + rw, zs, zs + dw + 0.3, 0.04,
                      'stone_trim', 'pointed', 12)
            arch_fill(mb, P, e0, e1, zs, zs + dw + 0.3, 0.4, 'stone_trim', 'pointed', 12)
            mb.quad(P(e0, zl, -0.4), P(e1, zl, -0.4), P(e1, zs, -0.4), P(e0, zs, -0.4), 'frame_dark')
            pts = [(s_, z_) for s_, z_ in arch_points(e0, e1, zs, 'pointed', 12)]
            mb.face([P(e0, zs, -0.39)] + [P(s_, z_, -0.39) for s_, z_ in pts[1:-1]] + [P(e1, zs, -0.39)], 'glass', panes=(2, 1))
            for s_ in (e0, e1):                   # the reveal's sides
                mb.quad(P(s_, zl, 0), P(s_, zl, -0.4), P(s_, zs, -0.4), P(s_, zs, 0), 'stone_trim')
            holes.append((e0 - rw, e1 + rw, zl, zs + dw + 0.3))
            # the lower door, straight under it in the shade of the landing: a plain opening with a dark leaf
            a_, b_, zh = Le / 2 - dl / 2, Le / 2 + dl / 2, zl - 0.75
            mb.quad(P(a_, zb, -0.3), P(b_, zb, -0.3), P(b_, zh, -0.3), P(a_, zh, -0.3), 'frame_dark')
            reveal(mb, P, a_, b_, zb, zh, 0.3, 'stone_trim')
            holes.append((a_, b_, -2.0, zh))
        wall_holes(mb, P, 0, Le, plinth, zt, wall, holes)
        bar(mb, P, -0.05, zt + 0.12, Le + 0.05, zt + 0.12, 0.24, -0.1, 0.12, 'stone_trim', ends=True)
        if f['ivy']:
            ivy_patch(iv, P, 0, Le, 0, zt, 5.5, 71 + k, cover=f['ivy'] * 0.9, holes=holes)
    # its cap: a low pyramid of slate over a coping
    xc = xe + bd / 2
    hb, hy = bd / 2 + 0.12, (y1 - y0) / 2 + 0.12
    for (p, q) in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))):
        mb.face([(xc + p[0] * hb, yc + p[1] * hy, zt + 0.24), (xc + q[0] * hb, yc + q[1] * hy, zt + 0.24),
                 (xc, yc, zt + 1.1)], 'roof_slate')
    # the flight: as many risers as reach the yard at its foot, none over maxrise
    for n in range(4, 40):
        x_end = xs + (n - 1) * T                  # the last nosing; the ground beyond it
        zbot = gnd_at(x_end + 0.5) - 0.03
        if (zl - zbot) / n <= maxrise:
            break
    rise = (zl - zbot) / n
    ts, hp, hs = 0.5, 0.95, 1.4                   # the slab's depth, the parapets over the nosings, the open height
    soffit = lambda x: zl - ts - (x - xs) * rise / T
    x_p = xs + (zl - ts - (zb + hs)) * T / rise   # from here on the flight is walled in down to the ground
    # the landing slab, the treads (each down to the soffit, or to the ground where it is walled in) and the soffit.
    # Their tops and fronts are cut in three across: the bake shades a face from its corners, and a tread's four all
    # stand in the angle of a parapet (blender/bake.py), which left the whole flight dark
    cuts = [ya, ya + 0.45, yb - 0.45, yb]

    def across_(x0, x1, z0, z1, up):
        for y_a, y_b in zip(cuts, cuts[1:]):
            if up:
                mb.quad((x0, y_a, z0), (x1, y_a, z0), (x1, y_b, z0), (x0, y_b, z0), 'stone_step')
            else:
                mb.quad((x1, y_a, z0), (x1, y_b, z0), (x1, y_b, z1), (x1, y_a, z1), 'stone_step')
    # (each riser from the tread below it up: a corner buried in the next tread bakes black)
    for x0, x1 in ((xf, (xf + xs) / 2), ((xf + xs) / 2, xs)):
        across_(x0, x1, zl, zl, True)
        mb.quad((x0, yb, zl - ts), (x1, yb, zl - ts), (x1, ya, zl - ts), (x0, ya, zl - ts), 'stone_step')
    across_(xf, xs, zl - rise, zl, False)
    for k in range(1, n):
        top, xa_ = zl - k * rise, xs + (k - 1) * T
        across_(xa_, xa_ + T, top, top, True)
        across_(xa_, xa_ + T, top - rise, top, False)
    xg = min(x_p, x_end)
    mb.quad((xs, yb, zl - ts), (xg, yb, soffit(xg)), (xg, ya, soffit(xg)), (xs, ya, zl - ts), 'stone_step')
    mb.quad((xg, ya, soffit(xg)), (xg, yb, soffit(xg)), (xg, yb, gnd), (xg, ya, gnd), wall)
    # the parapets, round the landing and down the flight: free over the open ground, then walled to the ground
    xst = [xf, xs] + [xs + (xg - xs) * k / 4 for k in range(1, 5)]
    tops = [zl + hp, zl + hp] + [zl + hp - (x - xs) * rise / T for x in xst[2:]]
    bots = [zl - ts, zl - ts] + [soffit(x) for x in xst[2:]]
    wp = 0.55                                     # the posts at the foot (the parapets stop at their faces)
    x_q = x_end + 0.12 - wp / 2
    for (p0, p1) in ((yA, ya), (yb, yB)):
        profile_wall(mb, p0, p1, xst, tops, bots, wall)
        if x_q > xg:
            xw = [xg, (xg + x_q) / 2, x_q]
            profile_wall(mb, p0, p1, xw, [zl + hp - (x - xs) * rise / T for x in xw], [gnd] * 3, wall)
    for y in ((yA + ya) / 2, (yb + yB) / 2):
        pedestal(mb, x_end + 0.12, y, zbot + rise + hp + 0.3, gnd, wall, w=wp)
    # the west parapet runs on past the foot as a low coped wall to a lower post
    ym = (yb + yB) / 2
    gw = gl(x_end + 1.0, ym) - 0.03
    gx = min(gl(x_end + 0.35 + 0.4 * k, ym) for k in range(6)) - 0.4      # (the yard falls away past the foot)
    xw = [x_end + 0.12 + wp / 2, x_end + 1.2, x_end + 2.1 - 0.25]           # (post face to post face)
    profile_wall(mb, yb + 0.03, yB - 0.03, xw, [gw + 0.75] * 3, [gx] * 3, wall)
    pedestal(mb, x_end + 2.1, ym, gw + 1.0, gx, wall, w=0.5)
    W_ = lambda lx, ly, lz: tuple(mb.xf @ Vector((lx, ly, lz)))
    WALK_FACES.append([W_(xf, ya, zl), W_(xs, ya, zl), W_(xs, yb, zl), W_(xf, yb, zl)])
    WALK_FACES.append([W_(xs, ya, zl), W_(xs + n * T, ya, zbot), W_(xs + n * T, yb, zbot), W_(xs, yb, zl)])
    # (the upper door's reveal, 0.4 m into the bay to its dark leaf: a floor at the threshold, run 0.1 m onto the landing,
    # or the walker's feet drop through the opening to the ground inside the bay, 3.9 m down)
    ym_, dh_ = (y0 + y1) / 2, 0.6
    WALK_FACES.append([W_(xf - 0.42, ym_ - dh_, zl), W_(xf + 0.1, ym_ - dh_, zl), W_(xf + 0.1, ym_ + dh_, zl), W_(xf - 0.42, ym_ + dh_, zl)])
    # the zone over the flight (note_entrance takes flights going down towards -y: this one goes out along +x)
    o = mb.xf @ Vector((xf, yc, 0.0))
    u = (mb.xf.to_3x3() @ Vector((0.0, 1.0, 0.0))).normalized()
    v = (mb.xf.to_3x3() @ Vector((1.0, 0.0, 0.0))).normalized()
    ENTRANCES.append(dict(o=[round(o.x, 2), round(o.y, 2)], u=[round(u.x, 4), round(u.y, 4)], v=[round(v.x, 4), round(v.y, 4)],
                          hw=round((yB - yA) / 2 + 0.6, 2), len=round(x_end + 2.4 - xf, 2)))
    print('교육관 north flight: %d risers of %.3f m, landing %.2f m over the yard, foot %.1f m out of the gable'
          % (n, rise, zl - zbot, x_end - xe))


def seongam():
    """성암관, from reference/학교연혁_성암관.jpg (its front, towards the garden: a wide centre standing forward to a
    parapet over the eaves, the pointed-arched door at the head of a short flight, an oriel over it) and the 2003 photos
    across 연희관 앞 정원 (2003_가을_연희관앞정원과_교육관_북쪽계단.jpg, 2003_봄_교육관에서_본_연희관앞정원과_성암관.jpg:
    two storeys over a half-sunk basement under a long grey-tiled roof, coped gable ends, red ivy).  The OSM outline
    takes in the centre bay (11.3 m wide, 3.6 m out); the hall itself is the 33.3 x 13.2 m block behind it.  Its floor
    puts the porch a short flight over the drive before it (tools/build_campus.py SEONGAM_FLOOR)."""
    b = bld(246156117)
    main = [(116.69, 289.28), (129.55, 286.12), (137.57, 318.39), (124.32, 321.63)]
    front = (-0.97, 0.24)
    L = frame_for(dict(b, footprint=main), front)[2]
    groups = []
    for sc in (2.0, 5.2, 8.4, L - 8.4, L - 5.2, L - 2.0):
        groups.append((sc - 1.0, sc + 1.0, 2))
    return stone_hall('seongam', b, front, groups, ivy=0.7, pitch=0.62, rect_fp=main, z0=CAMPUS.get('seongam_floor'),
                      porch=dict(s0=10.2, s1=21.5, proj=3.6, parapet=1.0, win=(4.8, [1.0] * 5)),
                      back=[(L / 2 - 1.6, L / 2 + 1.6, 3), (L / 2 - 4.8, L / 2 - 3.0, 2), (L / 2 + 3.0, L / 2 + 4.8, 2)],
                      stairs=dict(width=3.2, wl=4.2, rise=0.0 if 'seongam_floor' in CAMPUS else 1.3),
                      door=dict(w=2.0, arch='pointed', spring=1.7, style='panel', rec=0.6))


def gyoyuk():
    """교육관 (지금 유억겸기념관), from reference/학교연혁_유억겸기념관_옛교육관.jpg (its front to the east, over 연희관
    앞 정원: three storeys of paired lights in pale grey rubble, a narrow bay of white dressed stone in the middle with
    the pointed-arched door at the ground and a parapet under the top floor's lights, a slate roof with coped gable
    ends and two long shed dormers) and the 2003 photos: the west side (2003_가을_교육관_서쪽면.jpg) three full storeys
    over the drive and a row of dormers on the back slope, the north end (2003_가을_연희관앞정원과_교육관_북쪽계단.jpg)
    a stone bay with an outside flight up to its first-floor door (gyoyuk_north_flight).  The floor stands at the drive
    to the west and the yard to the north (tools/build_campus.py levels both, GYOYUK_FLOOR)."""
    b = bld(246156111)
    front = (0.97, -0.25)
    L = frame_for(b, front)[2]
    groups = [(sc - 0.95, sc + 0.95, 2) for sc in (2.7, 6.4, 10.1, 13.8, L / 2, L - 13.8, L - 10.1, L - 6.4, L - 2.7)]
    plinth, fh = 0.6, 3.4
    ends = {1: [(2.4, 4.4, 2, 0), (2.4, 4.4, 2, 1), (2.4, 4.4, 2, 2), (7.6, 9.6, 2, 2), (13.1, 15.1, 2, 2)],
            3: [(Le_ + a, Le_ + b_, 2, f_) for Le_ in (8.95,) for a, b_ in ((-5.4, -3.2), (3.2, 5.4)) for f_ in range(3)]}
    # (the roof's pitch: on the 1997 and the leafless 1996 scans, west against east frames, the eaves 65.5 m both sides
    # (the wall top, floor + 11.6 m) and the ridge 68.9 - 69.2 m along its length: 3.6 m over the eaves on a 17.9 m
    # span, 0.41.  It was 0.72, the ridge 2.8 m over the scans': reference/고증/3.5.1 「교육관 지붕」)
    return stone_hall('gyoyuk', b, front, groups, ivy=0.9, fh=fh, wall='stone_rubble_gray', pitch=0.41, floors=3,
                      plinth=plinth, basement=False, z0=GYOYUK_FLOOR, end_wins=ends,
                      porch=dict(s0=L / 2 - 2.2, s1=L / 2 + 2.2, proj=1.3, top=plinth + 2 * fh + 0.35, hump=False,
                                 wall='stone_trim', win=(1.6, [1.0, 1.0])),
                      dormers=[(-13.7, -5.9, 5), (5.9, 13.7, 5)],
                      stairs=dict(width=2.0, wl=3.4, rise=0.5, side=1),
                      door=dict(w=1.7, arch='pointed', spring=1.6, style='panel', rec=0.5),
                      # (the north flight's risers no higher than 0.18 m: the 2003 photo counts 15 - 17 treads down to the
                      # yard, which the 1997 scans have a metre over the floor, tools/gyoyuk97.py.  The bay and the flight
                      # in the middle of the gable, under its one column of lights: the scans of Dec. 1996, July 1997,
                      # Oct. 1998 and May 1999 put the flight's treads there, both courses, its middle 8.9 +- 0.3 m from
                      # the east corner; it had been drawn 5.4 m to the west, s 12.4 - 16.2: reference/고증/3.18)
                      extra=lambda mb, iv, f: gyoyuk_north_flight(mb, iv, f, f['W'] / 2 - 1.9, f['W'] / 2 + 1.9,
                                                                  maxrise=0.18))


GYOYUK_FLOOR = CAMPUS.get('gyoyuk_floor', 51.0)     # 교육관's floor: the drive along its west side and the yard north of it
# (tools/build_campus.py GYOYUK_FLOOR)


def stimson():
    """스팀슨관 (1920), from reference/스팀슨관_정면_2016.jpg (~36.7 px/m along its 32.5 m front): three groups of three
    lights either side of a 5.6 m entrance bay standing 0.9 m forward, 1.15 m of wall between the groups.  The back
    and the ends from reference/스팀슨관_측면_2016.jpg, the Dec. 2010 / Apr. 2011 roadview (panoramas 1016786678 -
    1016786685 on the walk past the front and the ends, 1016786048 - 1016786051 on the road behind) and the 2013
    survey's plans and rear elevation (in 안대환 2016, reference/고증.md 3.5): the back has the front's groups and, in
    the porch's place, the stair's tall lights over the back door; the south end a canted bay in the middle with a
    single light either side on both floors and a vent over the bay, the north end a light in the middle and one
    2.6 m from each corner on the ground floor (two on the upper, the hall's) and a tall narrow light in the gable;
    the chimney astride the ridge 10.5 m from the south end, ~3 m over it."""
    b = bld(246156118)
    L, W = frame_for(b, (1.0, -0.27))[2:4]
    # (reference/고증/3.5.3: the 1997 scans and Kakao's base map have the hall 35.1 m long where OSM's outline, to which the
    # 2016 front photo's widths were scaled, has 32.5 m; the porch's parapet 5.85 m wide in the scans)
    k_ = L / 32.5
    gw, pier, gap, pw = 3.15 * k_, 1.15 * k_, 0.35 * k_, 5.6 * k_
    groups = []
    for sg in (-1, 1):
        for k in range(3):
            a = pw / 2 + gap + k * (gw + pier)
            g = sorted((L / 2 + sg * a, L / 2 + sg * (a + gw)))
            groups.append((g[0], g[1], 3))
    groups.sort()
    one = lambda g, f: (g - 0.5, g + 0.5, 1, f)                    # a single light, 1 m wide
    ends = {1: [one(2.6, 0), one(W / 2, 0), one(W - 2.6, 0), one(2.6, 1), one(W - 2.6, 1)],
            3: [one(g, f) for g in (2.5, W - 2.5) for f in (0, 1)]}
    # the ivy (reference/고증/3.5 「담쟁이 범위」): the front and the porch a mat to the eaves and its parapet (the
    # school's homepage photo grad6.jpg, before 1997-05, from the south-east; a 1996 - 2000 summer photo), the north
    # end covered to its gable (2010); the south end in grad6.jpg: its bay and its east half covered to the coping, the
    # gable's west half bare over a low growth at the west corner (that corner from 2003 - 2016: grad6.jpg has trees
    # before it), the back only up to the ground floor (the Aug. 2008 roadview).  Wall 3 runs from the back (west)
    # corner to the front (east) one
    ivy_walls = {'porch': 1.15, 1: 1.0, 3: dict(cover=1.0, ends=(1.2, W / 2), ends_z=(3.3, None)), 'end_bay': 1.0,
                 2: dict(cover=0.6, zmax=4.3)}
    # (the front: the door's flight, the road on its terrace, the flight down the bank -- tools/build_campus.py ST_FRONT,
    # reference/고증/3.5.3; the floor stays where the level apron had it)
    # (the walls' height: the 2016 front photos (scaled by the gables' kneelers, 35.1 / 35.55 m) have the eaves'
    # edge 8.1 m over the sill, the upper lights' sills and heads 4.3 - 4.4 and 6.7 - 6.85 m over it; the 1996 - 1999
    # scans the eaves' edge at 53.0 m in both halls (reference/고증/3.5.3 「스팀슨관의 방향 · 처마 높이 · 폭」).  The
    # upper storey 0.2 m taller and the wall over its lights 0.4 m more: the eaves 0.8 m higher, the sill kept)
    sf = CAMPUS.get('stimson_front')
    # (the ridge 56.7 m in the scans: on the 13.0 m deep outline the roof's pitch 0.54)
    out = stone_hall('stimson', b, (1.0, -0.27), groups, ivy=1.15, ivy_walls=ivy_walls, fh=3.5, top=1.2, pitch=0.54,
                     porch=dict(s0=L / 2 - pw / 2, s1=L / 2 + pw / 2, proj=0.9, parapet=0.8, win=(2.3, [0.45, 1.0, 0.45])),
                     chimney=dict(at=(-5.8 * k_, 0.0), h=3.0, sky=(-5.8 * k_, 2.3)), end_wins=ends,
                     attic={1: (W / 2, 0.7, 0.4, 1.75), 3: (W / 2, 0.75, 0.35, 1.2)},
                     end_bay=dict(edge=3, span=4.9, front=3.0, proj=0.95, light=0.95, side=0.62, top=0.1),
                     rear=dict(w=3.3, lights=[(3.05, 6.45)], door=(0.95, 2.4), zd=-0.94, side=(0.85, 1.15)),
                     z0=sf['z0'] if sf else None,
                     stairs=dict(width=4.3, wl=4.8, **(dict(terrace=sf, rise=0.0) if sf else {})),
                     door=dict(w=2.2, spring=1.9, style='panel', rec=0.5))
    out += terrace_deck('stimson', sf)
    return out


def terrace_deck(name, sf):
    """the road's terrace and the bank before a hall (tools/build_campus.py TERR deck): ground-coloured walk faces"""
    if not (sf and sf.get('deck')):
        return []
    tk = MeshBuilder('lm_%s_terrace' % name)
    for f in sf['deck']['f']:
        q = [tuple(sf['deck']['v'][i]) for i in f]
        tk.face(q, 'terrain_drape')
        WALK_FACES.append(q)
    return [tk]


def appenzeller():
    """아펜젤러관 (1924), from reference/아펜젤러관_정면_2016.jpg (~40 px/m along its 34.6 m front): five groups of three
    lights 0.6 m apart in the middle, the front door under the middle one; canted bays 4.3 m wide, 2.3 m in from the
    ends.  The back and the ends from the Dec. 2010 roadview (panoramas 1016786661 - 1016786668 and 1016786076,
    reference/아펜젤러관_측면_2016.jpg) and the 2013 survey's plans and rear elevation (in 안대환 2016, reference/고증.md
    3.5): the back has the front's five groups with the stair's lights and the back door in the middle one's place,
    and a group 4 m from each end; each end two lights, three and two on both floors and a tall light in the gable
    (the attic storey's)."""
    b = bld(246156116)
    L, W = frame_for(b, (-1.0, 0.27))[2:4]
    k_ = L / 34.65                             # (the 1997 scans' 35.6 m on OSM's 34.65, as at 스팀슨관)
    gw, pier = 3.2 * k_, 0.6 * k_
    s0 = L / 2 - (5 * gw + 4 * pier) / 2
    groups = [(s0 + k * (gw + pier), s0 + k * (gw + pier) + gw, 3) for k in range(5)]
    at = [(2.3 * k_, 6.6 * k_), (L - 6.6 * k_, L - 2.3 * k_)]
    # (the end walls' groups were read in the roadview with the corners where OSM's 14.49 m outline had them; the scans
    # have the hall 12.9 m deep (reference/고증/3.5.4), so the widths and margins shrink with it)
    kw = W / 14.49
    end = [w for f in (0, 1) for w in ((W / 2 - 5.05 * kw, W / 2 - 2.95 * kw, 2, f), (W / 2 - 1.6 * kw, W / 2 + 1.6 * kw, 3, f),
                                        (W / 2 + 2.95 * kw, W / 2 + 5.05 * kw, 2, f))]
    # the ivy (reference/고증/3.5 「담쟁이 범위」): the front a mat to the eaves and over the bays' parapets, the north
    # end to its gable (the school's homepage photos before 1997-05: grad.jpg from the north-west, sin.jpg from the
    # south-west; a 1996 group photo, 2010, 2016); the south end (1: the +x one) strands up the piers and a band under
    # the upper lights (a 1996 - 2000 autumn photo, the telephone box at its corner; sin.jpg: its west half covered);
    # the back bare but near its north end (the Dec. 2010 roadview)
    ivy_walls = {1: 1.0, 2: dict(cover=0.6, ends=(0.0, 3.5))}
    # (the front: the door's flight, the road on its terrace, the flight down the bank -- tools/build_campus.py TERR,
    # reference/고증/3.5.4; the floor 0.55 m higher than the level apron had it, from the eaves' height in the scans)
    af = CAMPUS.get('appenzeller_front')
    out = stone_hall('appenzeller', b, (-1.0, 0.27), groups, ivy=1.15, door_group=2, ivy_walls=ivy_walls,
                     fh=3.5, top=1.2,     # (the walls' height: as at 스팀슨관)
                     bays=dict(at=at, front=3.0, proj=0.75),
                     back=[(c - gw / 2, c + gw / 2, 3) for c in (4.0, L - 4.0)], end_wins={1: end, 3: end},
                     attic={1: (W / 2, 0.9, 0.4, 2.0), 3: (W / 2, 0.9, 0.4, 2.0)},
                     rear=dict(w=3.2, lights=[(2.55, 4.65), (5.6, 6.5)], door=(0.97, 2.5), zd=-1.08, side=(0.84, 0.65)),
                     z0=af['z0'] if af else None,
                     stairs=dict(width=3.3 if af else 3.8, wl=5.0, **(dict(terrace=af, rise=0.0) if af else {})),
                     door=dict(w=2.2, spring=1.9, style='panel', rec=0.6))
    out += terrace_deck('appenzeller', af)
    return out


# ============================================================================= 대강당
def wall_holes(mb, P, s0, s1, z0, z1, mat, holes, d=0.0):
    """A wall P(s, z, d) over [s0, s1] x [z0, z1] with the rectangular openings holes [(a, b, za, zb), ...] left out."""
    zs = sorted({z0, z1} | {z for h in holes for z in (h[2], h[3]) if z0 < z < z1})
    for za, zb in zip(zs, zs[1:]):
        zm = (za + zb) / 2
        s = s0
        for a, b in sorted((h[0], h[1]) for h in holes if h[2] <= zm <= h[3]):
            if a > s:
                flat_wall(mb, P, s, a, za, zb, mat, d=d)
            s = max(s, b)
        if s < s1:
            flat_wall(mb, P, s, s1, za, zb, mat, d=d)


def reveal(mb, P, a, b, za, zb, depth, mat):
    """The sill, head and jambs of an opening [a, b] x [za, zb] in a wall plane P, depth m deep."""
    mb.quad(P(a, za, 0), P(a, za, -depth), P(b, za, -depth), P(b, za, 0), mat)
    mb.quad(P(b, zb, 0), P(b, zb, -depth), P(a, zb, -depth), P(a, zb, 0), mat)
    mb.quad(P(a, zb, 0), P(a, zb, -depth), P(a, za, -depth), P(a, za, 0), mat)
    mb.quad(P(b, za, 0), P(b, za, -depth), P(b, zb, -depth), P(b, zb, 0), mat)


def glazing(mb, P, a, b, za, zb, d, cols, rows, frame, glass='glass', fw=0.07, transom=None):
    """A pane over [a, b] x [za, zb] at depth d of a wall P, divided cols x rows by slim bars (and a transom bar)."""
    # the rooms behind it change at bars, about a bay wide and a storey tall (common.py pane_uv)
    mb.quad(P(a, za, d), P(b, za, d), P(b, zb, d), P(a, zb, d), glass,
            panes=(pane_count(cols, b - a, 3.4), pane_count(rows, zb - za, 3.6)))
    for k in range(cols + 1):
        x = a + (b - a) * k / cols
        bar(mb, P, x, za, x, zb, fw if 0 < k < cols else fw * 1.5, d, d + 0.06, frame)
    for k in range(rows + 1):
        z = za + (zb - za) * k / rows
        bar(mb, P, a, z, b, z, fw if 0 < k < rows else fw * 1.5, d, d + 0.06, frame)
    if transom is not None:
        bar(mb, P, a, transom, b, transom, fw * 1.6, d, d + 0.08, frame)


def fret_rail(mb, pts, h=0.9, flip=False, mat='frame_silver', top='chrome', span=1.0, ends=(True, True)):
    """A steel railing along the line pts (local 3D: the feet of its posts, on a floor's edge or down the ends of a
    flight's treads), as the 대강당's porch and its flight have in the 2009 photos (자료 L): flat posts every `span` or so and at the line's bends, a bright round tube over them, a
    slim rail a hand over the floor, and in each panel between a fret of two rectangles that overlap corner to
    corner, tied by short bars to the tube, the rail and the posts.  Down a flight the panel leans with the line (its
    uprights upright).  flip: the fret's mirror image (the two sides of the flight mirror each other).  ends: a post
    at the line's first / last point (False where it meets a wall or another run's post)."""
    pts = [Vector(p) for p in pts]
    ZB, ZT, R = 0.13, h - 0.03, 0.026               # the low rail, the tube's axis, its radius: over the feet
    feet = []                                       # the posts' feet, run by run
    for A, B in zip(pts, pts[1:]):
        n_ = max(1, int(round((B - A).length / span)))
        feet.append([A + (B - A) * k / n_ for k in range(n_ + 1)])
    up = lambda p, z: (p.x, p.y, p.z + z)
    for k, run in enumerate(feet):
        A, B = run[0], run[-1]
        rz = math.atan2(B.y - A.y, B.x - A.x)
        rod(mb, up(A, ZT), up(B, ZT), R, top, seg=8, caps=True)
        rod(mb, up(A, ZB), up(B, ZB), 0.011, mat, seg=4)
        for j, p in enumerate(run):
            if (j == 0 and k > 0) or (j == 0 and not ends[0]) or (j == len(run) - 1 and k == len(feet) - 1 and not ends[1]):
                continue                            # (a bend's post belongs to the run before it)
            mb.box((p.x, p.y, p.z + (ZT - R) / 2), (0.05, 0.024, ZT - R), mat, rotz=rz, skip=('bottom', 'top'))
        for a_, b_ in zip(run, run[1:]):            # the fret of a panel: s along it, t from the low rail to the tube
            P = lambda s_, t_: tuple(a_ + (b_ - a_) * (1 - s_ if flip else s_)) [:2] + (
                (a_.z + (b_.z - a_.z) * (1 - s_ if flip else s_)) + ZB + t_ * (ZT - R - ZB),)
            bars = []
            for s0, s1, t0, t1 in ((0.10, 0.62, 0.42, 0.86), (0.38, 0.90, 0.14, 0.58)):
                bars += [((s0, t0), (s1, t0)), ((s1, t0), (s1, t1)), ((s1, t1), (s0, t1)), ((s0, t1), (s0, t0))]
            bars += [((0.36, 0.86), (0.36, 1.0)), ((0.64, 0.14), (0.64, 0.0)), ((0.10, 0.64), (0.0, 0.64)), ((0.90, 0.36), (1.0, 0.36))]
            for q0, q1 in bars:
                rod(mb, P(*q0), P(*q1), 0.009, mat, seg=4)


def hip_roof(mb, poly, z, rise, mat, eave=0.5):
    """A hipped roof over a rectangle poly (4 corners, CCW) at eaves height z: the ridge along its long axis."""
    pts = [Vector((*p, 0)) for p in poly]
    e0, e1 = pts[1] - pts[0], pts[2] - pts[1]
    if e0.length < e1.length:
        pts = pts[1:] + pts[:1]
        e0, e1 = e1, e0
    c = sum(pts, Vector()) / 4
    la, lb = e0.normalized(), e1.normalized()
    A, B = e0.length / 2 + eave, e1.length / 2 + eave
    q = [c - la * A - lb * B, c + la * A - lb * B, c + la * A + lb * B, c - la * A + lb * B]
    r0, r1 = c - la * max(0.1, A - B), c + la * max(0.1, A - B)
    zr = z + rise
    P3 = lambda v, zz: (v.x, v.y, zz)
    mb.face([P3(q[0], z), P3(q[1], z), P3(r1, zr), P3(r0, zr)], mat)
    mb.face([P3(q[1], z), P3(q[2], z), P3(r1, zr)], mat)
    mb.face([P3(q[2], z), P3(q[3], z), P3(r0, zr), P3(r1, zr)], mat)
    mb.face([P3(q[3], z), P3(q[0], z), P3(r0, zr)], mat)


def grid_window(mb, P, a, b, za, zb, d, cols, rows, frame='frame_dark', glass='glass_reflect', vents=(), vent_glass='glass',
                fw=0.06, hall=False):
    """A steel window over [a, b] x [za, zb] at depth d of a wall P: a grid of cols x rows lights on slim bars, the rows
    in `vents` (counted from the top) hopper sashes whose glass reads darker (대강당: the first and fourth rows of its
    tall windows in the 2009 front photo, 자료 L)."""
    rh = (zb - za) / rows
    k = 0
    while k < rows:                                    # one glass face per run of rows of the same kind
        vent = k in vents
        j = k
        while j + 1 < rows and ((j + 1) in vents) == vent:
            j += 1
        z1, z0 = zb - k * rh, zb - (j + 1) * rh
        mb.quad(P(a, z0, d), P(b, z0, d), P(b, z1, d), P(a, z1, d), vent_glass if vent else glass,
                panes=(max(1, round((b - a) / 1.5)), max(1, round((z1 - z0) / 2.6)), hall))
        k = j + 1
    for c in range(cols + 1):
        x = a + (b - a) * c / cols
        bar(mb, P, x, za, x, zb, fw if 0 < c < cols else fw * 1.6, d, d + 0.06, frame)
    for r in range(rows + 1):
        heavy = r in (0, rows) or (rows - r) in vents or (rows - r - 1) in vents
        bar(mb, P, a, za + rh * r, b, za + rh * r, fw * 1.6 if heavy else fw, d, d + 0.06, frame)


def diamond_grille(mb, P, a, b, za, zb, d, pitch=0.32, w=0.022, mat='frame_dark'):
    """A lattice of diagonal bars over [a, b] x [za, zb] in front of a window at depth d (대강당's lobby windows)."""
    H = zb - za
    s0 = a - H
    while s0 < b:
        sa_, sb_ = max(a, s0), min(b, s0 + H)
        if sb_ - sa_ > 0.03:
            bar(mb, P, sa_, za + sa_ - s0, sb_, za + sb_ - s0, w, d, d + 0.03, mat)
            bar(mb, P, sa_, zb - (sa_ - s0), sb_, zb - (sb_ - s0), w, d, d + 0.03, mat)
        s0 += pitch


def auditorium():
    """대강당 (finished December 1958 as a hall of 2,300 seats, four storeys of reinforced concrete: 연세대학교 건물의
    역사, 자료 G), from the 2009 photos (자료 L) and
    the school's own photo (reference/학교연혁_대강당.jpg).  A hall clad in pale granite courses whose gable faces
    백양로, a wall of panels with a small cross near the top; the gable's shoulders stand 1.6 m in from the outer faces
    of the end towers, over a knee of wall above their tops.  Under it a clerestory of small windows, one over each
    tall window, a deep band, and five bays of 3.7 m between broad pilasters: in each a recessed frame holding a pair of
    tall steel windows (2 x 10 lights of pale green glass on dark bars, a darker row of hoppers) parted by a strip of
    stone.  At the foot the lobby: three bays of glass doors in brass frames, a grilled window in each outer bay,
    lanterns on the pilasters.  The end towers, two bays wide, stand a little forward with stepped returns, each with a
    recessed panel of two tall windows (2 x 16 lights).
    Proportions: the widths share the OSM front (34 m) out as the school's frontal photo does (towers 7.7 m, bays
    3.7 m); the heights are that photo's times 0.765: a camera fitted to the 2009 front photo (17 corners, 6 px rms)
    finds the school's image stretched upright by 1.3, and so do its stone courses (0.5 m) and window shapes.
    The lobby floor is a porch 3.5 m over the forecourt, a shelf 2 m deep between the towers: a broad flight of 25
    risers before the three door bays, a fretted steel railing down both its sides and along the porch's edge.  Lower
    wings fill the rest of the OSM outline: two storeys with hipped roofs at the front, flat-roofed blocks at the back."""
    b = bld(371403811)
    fp = b['footprint']
    fa, fb = Vector(fp[1]), Vector(fp[0])            # the main hall's 34 m front, south -> north
    v = (fb - fa).normalized()
    u = Vector((v.y, -v.x))                          # into the hall (east, away from 백양로)
    m = (fa + fb) / 2
    # local frame: x along the front from north to south, y into the hall: the gable plane at y = 0, the porch at -y
    ang = math.atan2(-v.y, -v.x)
    zf = max(ground(*(m - u * 4.0 + v * s_)) for s_ in (-14.0, -7.0, 0.0, 7.0, 14.0))     # the forecourt
    mb = MeshBuilder('lm_auditorium')
    mb.xf = local_frame(m.x, m.y, ang, zf)
    gl = local_ground(mb)
    loc = lambda p: ((Vector(p) - m).dot(-v), (Vector(p) - m).dot(u))
    W_ = lambda lx, ly, lz: tuple(mb.xf @ Vector((lx, ly, lz)))

    def bx(xa, xb, ya, yb, za, zb_, mat, **kw):
        mb.box(((xa + xb) / 2, (ya + yb) / 2, (za + zb_) / 2), (xb - xa, yb - ya, zb_ - za), mat, **kw)

    def courses(P, s0, s1, z0, z1, head=None, holes=(), d=0.012, jw=0.012):
        """joints of the granite cladding on a wall P: beds every 0.5 m (from the porch), heads every `head` m from
        s0 (stack bond), round the openings `holes`"""
        def runs(a, b, cuts):
            for c0, c1 in sorted(cuts):
                if c0 > a:
                    yield a, min(c0, b)
                a = max(a, c1)
            if a < b:
                yield a, b
        z = Zp + 0.5
        while z < z1 - 0.1:
            if z > z0 + 0.1:
                for a_, b_ in runs(s0, s1, [(h[0], h[1]) for h in holes if h[2] < z < h[3]]):
                    mb.quad(P(a_, z - jw, d), P(b_, z - jw, d), P(b_, z + jw, d), P(a_, z + jw, d), 'concrete_dark')
            z += 0.5
        if head:
            n_ = max(1, round((s1 - s0) / head))
            for k in range(1, n_):
                x = s0 + (s1 - s0) * k / n_
                for a_, b_ in runs(z0, z1, [(h[2], h[3]) for h in holes if h[0] < x < h[1]]):
                    mb.quad(P(x - jw, a_, d), P(x + jw, a_, d), P(x + jw, b_, d), P(x - jw, b_, d), 'concrete_dark')

    def side(x, ya, yb, za, zb_, facing):
        """a wall in the plane x = const from y = ya to yb, facing +x (facing > 0) or -x"""
        P, L, _, _ = edge_P((x, ya), (x, yb)) if facing > 0 else edge_P((x, yb), (x, ya))
        flat_wall(mb, P, 0, L, za, zb_, wall)
    wall = 'stone_panel_wide'
    hx = (fb - fa).length / 2
    D = max(loc(p)[1] for p in fp)
    Zp = 3.5                     # the porch and lobby floor over the forecourt (the scans of 1996 - 99: 3.5 m, 고증 3.7)
    He = Zp + 11.75              # the cornice under the gable, the tops of the end towers
    Hk = Zp + 12.42              # the hall's eaves: a knee of gable wall over the towers
    Hr = Zp + 16.9               # its ridge
    hb = hx - 1.6                # the gable's half width (the hall's upper walls stand in from the towers)
    T, pp = 7.72, 0.9            # end towers: width, how far their face stands out of the gable plane
    x0 = -hx + T                 # the recessed middle between the towers: five bays (x0 < 0, mirrored at -x0)
    pb = (2 * hx - 2 * T) / 5    # bay pitch (3.72 m)
    pl = 0.86                    # pilaster face
    yP_, yB = -0.45, -0.2        # the faces of the pilasters and the band; the wall of the bays behind them
    zL, zS, zW0, zW1 = Zp + 2.45, Zp + 3.2, Zp + 3.8, Zp + 9.5     # lobby top, its lintel band, the tall windows
    zH, zC0, zC1 = Zp + 9.95, Zp + 10.75, Zp + 11.58               # bay heads, the band over them, the clerestory
    zb = -9.0                    # the walls go on down into the slope (the back stands ~11 m higher)
    cs = [x0 + (k + 0.5) * pb for k in range(5)]                   # bay centres
    ww, ws = 1.03, 0.55          # tall window width, the stone strip between a pair
    wins = [(c + sg * (ws + ww) / 2 - ww / 2, c + sg * (ws + ww) / 2 + ww / 2) for c in cs for sg in (-1, 1)]
    ret = [(0.30, -pp), (0.15, -0.72), (0.0, -0.58)]               # tower returns: (how far out from the bays a
    X0 = -x0                                                       #  face's inner edge is, its y)
    XR = X0 + ret[0][0]                                            # the towers' faces end at x = -XR and XR
    xr = -XR
    # --- side and back walls up to the cornice: a row of small clerestory windows high up the long sides
    body = [(-hx, 0.0), (hx, 0.0), (hx, D), (-hx, D)]
    for i in (1, 2, 3):
        P, Le, t, n = edge_P(body[i], body[(i + 1) % 4])
        holes = []
        if i in (1, 3):
            for k in range(int((Le - 16.0) / 3.4)):
                s_ = 12.0 + k * 3.4
                s_ = s_ if i == 1 else Le - s_
                holes.append((s_ - 0.6, s_ + 0.6, He - 2.2, He - 1.3))
        wall_holes(mb, P, 0, Le, zb, He, wall, holes)
        for a_, b_, za_, zb_ in holes:
            reveal(mb, P, a_, b_, za_, zb_, 0.2, wall)
            glazing(mb, P, a_, b_, za_, zb_, -0.2, 1, 1, 'frame_dark')
        bar(mb, P, -0.2, He - 0.1, Le + 0.2, He - 0.1, 0.2, 0.0, 0.2, 'stone_trim', ends=True)
    for sg in (-1, 1):
        # the flat strip over each side wall outside the gable, the stone cap of each tower in front of it
        xa, xb = sorted((sg * hb, sg * hx))
        mb.quad((xa, 0.0, He), (xb, 0.0, He), (xb, D, He), (xa, D, He), 'roof_flat')
        xa, xb = sorted((sg * hx, sg * XR))
        mb.quad((xa, -pp, He), (xb, -pp, He), (xb, 0.0, He), (xa, 0.0, He), 'stone_trim')
        # --- the end towers: a recessed panel with two tall windows (offset outwards a little, as in the photos)
        xa, xb = sorted((sg * hx, sg * XR))
        Pt, Lt, _, _ = edge_P((xa, -pp), (xb, -pp))                # s from the north end, d outwards
        out = (lambda off: off) if sg < 0 else (lambda off, Lt=Lt: Lt - off)
        pa_, pb2 = sorted((out(1.38), out(5.75)))
        pz0, pz1 = Zp + 0.88, zH
        wall_holes(mb, Pt, 0, Lt, zb, He, wall, [(pa_, pb2, pz0, pz1)])
        reveal(mb, Pt, pa_, pb2, pz0, pz1, 0.12, wall)
        Pr = lambda s, z, d=0.0, Pt=Pt: Pt(s, z, d - 0.12)
        pc = (pa_ + pb2) / 2
        tw = [(pc + q * 1.2 - 0.64, pc + q * 1.2 + 0.64, Zp + 1.17, zW1) for q in (-1, 1)]
        wall_holes(mb, Pr, pa_, pb2, pz0, pz1, wall, tw)
        for a_, b_, za_, zb_ in tw:
            reveal(mb, Pr, a_, b_, za_, zb_, 0.15, wall)
            grid_window(mb, Pr, a_, b_, za_, zb_, -0.15, 2, 16, vents=(0, 6, 15))
        bar(mb, Pt, pa_ - 0.04, pz0, pb2 + 0.04, pz0, 0.08, -0.12, 0.06, 'stone_trim', ends=True)   # the panel's sill
        courses(Pt, 0.05, Lt - 0.05, Zp, He - 0.05, head=Lt / 7, holes=[(pa_ - 0.03, pb2 + 0.03, pz0 - 0.1, pz1 + 0.03)])
        side(sg * hx, -pp, 0.0, zb, He, sg)                        # the outer side back to the side wall
        # the inner return: two steps back to the pilasters' face up to the band, then plain to the gable plane
        for k, (off, yf) in enumerate(ret):
            yn = ret[k + 1][1] if k + 1 < len(ret) else yP_
            side(sg * (X0 + off), yf, yn, zb, zC0, -sg)
            if k + 1 < len(ret):                                   # the next step's face and its top at the band
                xa, xb = sorted((sg * (X0 + off), sg * (X0 + ret[k + 1][0])))
                Pq, Lq, _, _ = edge_P((xa, yn), (xb, yn))
                flat_wall(mb, Pq, 0, Lq, zb, zC0, wall)
                mb.quad((xa, yn, zC0), (xb, yn, zC0), (xb, 0.0, zC0), (xa, 0.0, zC0), wall)
        side(sg * XR, -pp, 0.0, zC0, He, -sg)
    # --- the middle: the clerestory in the gable plane, the band, pilasters, the bays' wall and windows, the lobby
    Pg, _, _, _ = edge_P((-hx, 0.0), (hx, 0.0))                    # s = x + hx, d outwards
    Pb, _, _, _ = edge_P((-hx, yB), (hx, yB))
    S = lambda x: x + hx
    clere = [(S(a_), S(b_), zC0 + 0.2, zC1 - 0.02) for a_, b_ in wins]
    wall_holes(mb, Pg, S(xr), S(-xr), zC0, He, wall, clere)
    for a_, b_, za_, zb_ in clere:
        reveal(mb, Pg, a_, b_, za_, zb_, 0.15, wall)
        grid_window(mb, Pg, a_, b_, za_, zb_, -0.15, 3, 1)
    for k in range(6):                                             # two thin fins at each pilaster over the band
        x = x0 + k * pb
        for sf in (-1, 1):
            if (k == 0 and sf < 0) or (k == 5 and sf > 0):
                continue
            bx(x + sf * 0.36 - 0.06, x + sf * 0.36 + 0.06, -0.2, 0.0, zC0, zC1, wall, skip=('bottom', 'back'))
    bx(xr, -xr, -0.12, 0.0, zC1, He, 'stone_trim', skip=('back',))                # the cornice under the gable
    bx(x0, -x0, yP_, 0.0, zH + 0.12, zC0, wall, skip=('back',))                    # the deep band over the bays
    bx(x0, -x0, yP_ - 0.06, yB, zH, zH + 0.12, 'stone_trim', skip=('back',))     # its drip ledge
    holes = [(S(a_), S(b_), zW0, zW1) for a_, b_ in wins]                        # the bays' wall and the windows
    wall_holes(mb, Pb, S(x0), S(-x0), zS, zH, wall, holes)
    for a_, b_, za_, zb_ in holes:
        reveal(mb, Pb, a_, b_, za_, zb_, 0.15, wall)
        grid_window(mb, Pb, a_, b_, za_, zb_, -0.15, 2, 10, vents=(0, 3))
    for c in cs:                                                   # a sill under each pair
        bar(mb, Pb, S(c - pb / 2 + pl / 2), zW0, S(c + pb / 2 - pl / 2), zW0, 0.07, -0.02, 0.09, 'stone_trim')
    bx(x0, -x0, -0.38, yB, zL, zS, wall, skip=('back',))                        # the lintel band over the lobby
    Pp, _, _, _ = edge_P((-hx, yP_), (hx, yP_))
    for k in range(6):                                             # pilasters from the porch to the band
        x = x0 + k * pb
        bx(x - pl / 2, x + pl / 2, yP_, yB, Zp - 0.2, zH, wall, skip=('bottom', 'back'))
        courses(Pp, S(max(x - pl / 2, x0)) + 0.02, S(min(x + pl / 2, -x0)) - 0.02, Zp, zH)
    # the lobby: brass-framed glass doors in the three middle bays, a grilled window in each outer bay
    for k, c in enumerate(cs):
        sa, sb = S(c - pb / 2 + pl / 2), S(c + pb / 2 - pl / 2)
        door = 0 < k < 4
        za_ = Zp if door else Zp + 0.7
        wall_holes(mb, Pb, sa, sb, Zp - 0.2, zL, wall, [(sa, sb, za_, zL)])
        reveal(mb, Pb, sa, sb, za_, zL, 0.2, wall)
        if door:
            # (dark glass mirroring the trees in the photos: the lobby behind it unlit)
            grid_window(mb, Pb, sa, sb, za_, zL, -0.2, 4, 1, frame='bronze', fw=0.07, hall=True)
            for zz in (Zp + 1.95, Zp + 0.92):                       # transom, and a rail over the handles
                bar(mb, Pb, sa, zz, sb, zz, 0.08 if zz > Zp + 1.5 else 0.05, -0.2, -0.13, 'bronze')
            hs = (sa + sb) / 2
            for sg in (-1, 1):
                bar(mb, Pb, hs + sg * 0.1, Zp + 0.8, hs + sg * 0.1, Zp + 1.4, 0.03, -0.13, -0.08, 'bronze', ends=True)
        else:
            glazing(mb, Pb, sa, sb, za_, zL, -0.2, 6, 3, 'frame_dark', glass='glass_reflect')
            diamond_grille(mb, Pb, sa, sb, za_, zL, -0.12)
    for k in range(1, 5):                                          # lanterns on the inner pilasters
        x = x0 + k * pb
        mb.box((x, yP_ - 0.1, zL + 0.15), (0.2, 0.2, 0.4), 'metal_green')
        mb.box((x, yP_ - 0.12, zL + 0.12), (0.14, 0.14, 0.24), 'light_amber')
    # --- the gable: a knee of wall over the cornice and the triangle, front and back; the small cross near the top
    for yg, sgn in ((-0.02, 1), (D + 0.02, -1)):
        xa, xb = (-hb, hb) if sgn > 0 else (hb, -hb)
        mb.quad((xa, yg, He), (xb, yg, He), (xb, yg, Hk), (xa, yg, Hk), wall)
        mb.face([(xa, yg, Hk), (xb, yg, Hk), (0.0, yg, Hr)], wall)
    for sg in (-1, 1):                                             # the knee walls along the sides, under the eaves
        side(sg * hb, 0.0, D, He, Hk, sg)
    jy, jw = -0.035, 0.017                                         # the front gable's joints: panels 0.8 x 0.5 m
    rake = lambda x: Hk + (Hr - Hk) * (1 - abs(x) / hb)
    z = He + 0.5
    while z < Hr - 0.25:
        hw_ = (hb if z <= Hk else hb * (1 - (z - Hk) / (Hr - Hk))) - 0.06
        mb.quad((-hw_, jy, z - jw), (hw_, jy, z - jw), (hw_, jy, z + jw), (-hw_, jy, z + jw), 'concrete_dark')
        z += 0.5
    for k in range(1, int(hb / 0.8) + 1):
        for x in (-k * 0.8 + 0.4, k * 0.8 - 0.4):
            if abs(x) < hb - 0.1:
                mb.quad((x - jw, jy, He + 0.12), (x + jw, jy, He + 0.12), (x + jw, jy, rake(x) - 0.1),
                        (x - jw, jy, rake(x) - 0.1), 'concrete_dark')
    zc = Hr - 1.68                                                 # the cross: a ring over a T
    mb.box((0.0, -0.07, zc - 0.25), (0.07, 0.07, 1.15), 'metal_dark')
    mb.box((0.0, -0.07, zc + 0.12), (0.66, 0.07, 0.06), 'metal_dark')
    for k in range(12):
        a_ = 2 * math.pi * k / 12
        mb.box((0.16 * math.cos(a_), -0.07, zc + 0.5 + 0.16 * math.sin(a_)), (0.08, 0.07, 0.05), 'metal_dark',
               rotz=0.0)
    # --- the roof, its ridge front to back: grey standing-seam metal, green flashing along the eaves and the rakes
    e = hb + 0.45
    mb.face([(-e, -0.45, Hk - 0.15), (0.0, -0.45, Hr + 0.1), (0.0, D + 0.45, Hr + 0.1), (-e, D + 0.45, Hk - 0.15)], 'roof_metal')
    mb.face([(e, D + 0.45, Hk - 0.15), (0.0, D + 0.45, Hr + 0.1), (0.0, -0.45, Hr + 0.1), (e, -0.45, Hk - 0.15)], 'roof_metal')
    for sg in (-1, 1):
        mb.box((sg * e, D / 2, Hk - 0.25), (0.14, D + 0.9, 0.22), 'metal_green')
    mb.box((0.0, D / 2, Hr + 0.18), (0.3, D + 0.9, 0.18), 'metal_green')
    Pfr, _, _, _ = edge_P((-hx, -0.45), (hx, -0.45))
    Pbk, _, _, _ = edge_P((hx, D + 0.45), (-hx, D + 0.45))
    for P_, Sx in ((Pfr, lambda x: x + hx), (Pbk, lambda x: hx - x)):
        for sg in (-1, 1):
            bar(mb, P_, Sx(sg * e), Hk - 0.18, Sx(0.0), Hr + 0.08, 0.16, -0.02, 0.05, 'metal_green', ends=True)
    # --- the porch and its flight (reference/고증/3.7 「현관」; the vertical scans of July 1997, with those of 1996, 1998
    # and 1999, and the 2009 photos).  The porch: a shelf 2 m deep between the towers, the lobby's floor.  The flight:
    # as wide as the three door bays, 25 risers of 0.14 m and treads of 0.30 m down to the forecourt, the 13th tread
    # from the foot 0.47 m deep (where the railing breaks its line in the 2009 side photo).  Before the towers the
    # forecourt's own level, and the hall's base up to the porch's level in dark coursed stone (the 2009 side photo).
    yP, NR, TR, TW, KW = -2.0, 25, 0.30, 0.47, 13
    fw = 3 * pb
    hw = fw / 2
    ys = [yP]                                                      # the nosings from the porch's edge down
    for i in range(1, NR):
        ys.append(ys[-1] - (TW if i == NR - KW else TR))
    y_foot = ys[-1]
    zbot = min(across(gl, -hw, hw, y_foot - 0.3) - 0.04, Zp - 3.0)  # (the foot stands on the forecourt as it lies)
    rr = (Zp - zbot) / NR
    zs = [Zp - i * rr for i in range(NR)]                          # the porch, then each tread's top
    base = min(zbot, gl(-XR, yP), gl(XR, yP)) - 1.5
    bx(-XR, XR, yP, -pp, base, Zp, 'stone_rubble_gray', mats={'top': 'stone_step'}, skip=('bottom',))
    bx(xr, -xr, -pp, 0.0, base, Zp, 'stone_rubble_gray', mats={'top': 'stone_step'}, skip=('bottom',))
    for sg in (-1, 1):                                             # nosing along the edge, either side of the flight
        bx(*sorted((sg * hw, sg * (XR + 0.03))), yP - 0.03, yP + 0.27, Zp - 0.02, Zp + 0.04, 'stone_trim')
        # the base of the towers: a plinth of that stone up to the porch's level, a pale band on it
        xa, xb = sorted((sg * XR, sg * hx))
        bx(xa - 0.04 * (sg < 0), xb + 0.04 * (sg > 0), -pp - 0.05, -pp, base, Zp - 0.1, 'stone_rubble_gray', skip=('bottom', 'back'))
        bx(xa - 0.06 * (sg < 0), xb + 0.06 * (sg > 0), -pp - 0.07, -pp, Zp - 0.1, Zp, 'stone_trim', skip=('back',))
    WALK_FACES.append([W_(-XR, yP, Zp), W_(XR, yP, Zp), W_(XR, -pp, Zp), W_(-XR, -pp, Zp)])
    WALK_FACES.append([W_(x0, -pp, Zp), W_(-x0, -pp, Zp), W_(-x0, 0.3, Zp), W_(x0, 0.3, Zp)])
    cuts = [-hw, -hw + 0.45, hw - 0.45, hw]                        # (tops and fronts in three across: the bake reads corners)
    for i in range(NR):
        zt = zs[i]                                                 # the riser under nosing i, the tread below it
        zl_ = zs[i + 1] if i + 1 < NR else base                     # (the lowest riser on down into the ground)
        for xa, xb in zip(cuts, cuts[1:]):
            mb.quad((xa, ys[i], zl_), (xb, ys[i], zl_), (xb, ys[i], zt), (xa, ys[i], zt), 'stone_step')
            if i + 1 < NR:
                mb.quad((xa, ys[i + 1], zl_), (xb, ys[i + 1], zl_), (xb, ys[i], zl_), (xa, ys[i], zl_), 'stone_step')
    # walked: one ramp through the nosings of each run, the deep tread between, a tread's depth out onto the forecourt
    kq = NR - KW                                                   # (the deep tread: between nosings kq - 1 and kq)
    walk = [(ys[0], zs[0]), (ys[kq - 1], zs[kq - 1]), (ys[kq], zs[kq]), (ys[-1] - TR, zbot)]
    for (ya_, za_), (yb_, zb_) in zip(walk, walk[1:]):
        WALK_FACES.append([W_(-hw, ya_, za_), W_(hw, ya_, za_), W_(hw, yb_, zb_), W_(-hw, yb_, zb_)])
    # a raking string of the steps' granite along either side under a pale top, the railing's posts on it; the
    # railing: from the tower's corner along the porch's edge to the flight's head, and down the flight (lower than
    # a rail of today: 0.75 m)
    line = [(ys[0], zs[0]), (ys[kq - 1], zs[kq - 1]), (ys[kq], zs[kq]), (ys[-1], zs[-1])]
    SW, SU = 0.22, 0.05                                            # the string's width, its top over the nosings' line
    for sg in (-1, 1):
        xa, xb = sorted((sg * hw, sg * (hw + SW)))
        for (ya_, za_), (yb_, zb_) in zip(line, line[1:]):
            mb.quad((xa, yb_, zb_ + SU), (xb, yb_, zb_ + SU), (xb, ya_, za_ + SU), (xa, ya_, za_ + SU), 'stone_trim')
            for xf_, out_ in ((xa, -1), (xb, 1)):
                q = [(xf_, yb_, base), (xf_, ya_, base), (xf_, ya_, za_ + SU), (xf_, yb_, zb_ + SU)]
                mb.quad(*(q if out_ > 0 else q[::-1]), 'stone_step')
        mb.quad((xa, y_foot, base), (xb, y_foot, base), (xb, y_foot, zs[-1] + SU), (xa, y_foot, zs[-1] + SU), 'stone_step')
        xs_ = sg * (hw + SW / 2)
        xe_ = sg * (XR - 0.09)
        fret_rail(mb, [(xe_, -pp - 0.03, Zp), (xe_, yP + 0.09, Zp), (xs_, yP + 0.09, Zp)]
                  + [(xs_, y_, z_ + SU) for y_, z_ in line[1:]], h=0.75, span=0.9, ends=(False, True))
    note_entrance(mb, hw + SW + 0.6, yP + 1.2, y_foot - 1.3, 0.0)
    print('대강당 현관 계단: %d risers of %.3f m, foot %.2f m out of the gable plane, deep tread %.2f m over the foot; ground'
          % (NR, rr, -y_foot, zs[kq] - zbot), [round(gl(x_, y_), 2) for y_ in (-1.5, -4.0, y_foot - 0.3) for x_ in (-14.0, -hw, 0.0, hw, 14.0)])
    # --- the lower wings round the hall (the rest of the OSM outline)
    lp = [loc(p) for p in fp]
    wings = [[lp[2], lp[3], lp[4], lp[5]], [lp[15], lp[14], lp[13], lp[12]],
             [lp[6], lp[7], lp[8], (lp[6][0], D)], [lp[11], lp[10], lp[9], (lp[11][0], D)]]
    for wi, wp in enumerate(wings):
        area = sum(wp[i][0] * wp[(i + 1) % 4][1] - wp[(i + 1) % 4][0] * wp[i][1] for i in range(4))
        if area < 0:
            wp = wp[::-1]
        gs = [gl(*p) for p in wp]
        top = max(min(9.85, max(gs) + 7.8), max(gs) + 1.2)         # (the blocks at the back stand up the slope)
        base = min(gs) - 1.5
        for i in range(4):
            a2, b2 = wp[i], wp[(i + 1) % 4]
            mx, my = (a2[0] + b2[0]) / 2, (a2[1] + b2[1]) / 2
            if abs(mx) < hx + 0.8 and -0.4 < my < D + 0.4:
                continue                                           # against the hall's own wall
            P, Le, t, n = edge_P(a2, b2)
            zg = max(gl(*a2), gl(*b2), gl(mx, my))
            nfl = max(0, min(2, int((top - zg - 0.6) / 3.6)))
            flat_wall(mb, P, 0, Le, base, zg + 0.3, wall)
            if nfl:
                window_grid(mb, P, Le, zg + 0.3, nfl, 3.6, 3.2, wall, ww=0.5, trim='stone_trim', mull=1)
            flat_wall(mb, P, 0, Le, zg + 0.3 + nfl * 3.6, top, wall)
        if wi < 2:
            mb.face([(p[0], p[1], top) for p in wp], 'roof_flat')
            hip_roof(mb, wp, top, 2.4, 'roof_slate', eave=0.6)
        else:
            mb.face([(p[0], p[1], top) for p in wp], 'roof_flat')
            for i in range(4):
                P, Le, t, n = edge_P(wp[i], wp[(i + 1) % 4])
                mb.quad(P(0, top, 0), P(Le, top, 0), P(Le, top + 0.8, 0), P(0, top + 0.8, 0), wall)
                mb.quad(P(Le, top + 0.8, 0), P(0, top + 0.8, 0), P(0, top + 0.8, -0.3), P(Le, top + 0.8, -0.3), 'stone_trim')
    return [mb]


# ============================================================================= 루스채플
def chapel():
    """루스채플 as the 1997-07-28 and 1996 winter scans have it (tools/chapel97.py, reference/고증/3.25; campus.json
    'chapel97'): the hall under a flat roof 9.25 m over its floor, its parapet a dark band round the striped roof of four
    bays, its underside sloping down and in to brick walls 12 m (east, west) and 7 m (south, north) within; a lower strip along its north face, a block against its east face and a low wing north of the strip with four
    skylights, all flat-roofed; the floor on the south porch's level, a granite plinth down to the ground, which falls
    to the west road; the porch before the south face with a walled planter at its west end and the doors on the axis
    of the flight that goes down in two runs between the round lawns (garden_flight).  No tower: the scans have none"""
    b = bld(429249499)
    P = CAMPUS['chapel97']
    o, t = P['o'], P['t']
    mb = MeshBuilder('lm_chapel')
    mb.xf = local_frame(o[0], o[1], math.atan2(t[1], t[0]), b['base'])       # (local x = u, y = v, z over the floor)
    gl = local_ground(mb)
    W_ = lambda lx, ly, lz: tuple(mb.xf @ Vector((lx, ly, lz)))

    def ring(u0, u1, v0, v1):
        return [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]

    def low(poly, step=1.0):
        zs = []
        for a, c in zip(poly, poly[1:] + poly[:1]):
            n = max(1, int(math.hypot(c[0] - a[0], c[1] - a[1]) / step))
            zs += [gl(a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n) for k in range(n)]
        return min(zs)

    pu0, pu1, pv0, pv1 = P['porch']
    door0, door1 = -8.0, -3.0                                     # (the doors: on the flight's axis)
    # the hall's roof is a wide slab whose underside slopes down and in, an upturned hipped soffit of dark boards, to the
    # walls far in under it (the school-site photo chapel.jpg from the south-west, its camera tools/photofit/r96/
    # chapel.json, and today's photo 학교연혁_루스채플.jpg: the hip from the south-west corner and the brick pier at the
    # inner corner; reference/고증/3.25 「처마 밑 경사면과 안쪽 벽」)
    FASCIA, IN_U, IN_V, RIM = 0.8, 12.0, 7.0, 4.85                 # (rim 46.5 m 해발 = floor 41.65 + 4.85)
    for name in ('hall', 'north', 'east', 'wing'):
        u0, u1, v0, v1 = P['parts'][name]['uv']
        top = P['parts'][name]['top']
        poly = ring(u0, u1, v0, v1)
        zb = min(0.0, low(poly)) - 0.5
        if name == 'hall':
            # the granite podium up to the floor (the floor under the eave); the fascia; the soffit; the walls within
            mb.prism(offset_poly(poly, 0.12), zb, 0.0, 'stone_granite', 'stone_step')
            inner = ring(u0 + IN_U, u1 - IN_U, v0 + IN_V, v1 - IN_V)
            for i in range(4):
                a, c, ai, ci = poly[i], poly[(i + 1) % 4], inner[i], inner[(i + 1) % 4]
                Pw, Le, tw, nw = edge_P(a, c)
                flat_wall(mb, Pw, 0, Le, top - FASCIA, top, 'concrete_dark')
                mb.quad((*ai, RIM), (*ci, RIM), (*c, top - FASCIA), (*a, top - FASCIA), 'wood_soffit')
                Pi, Li, ti, ni = edge_P(ai, ci)
                if i == 0:                                          # (south: the doors on the flight's axis)
                    sd0, sd1 = door0 - ai[0], door1 - ai[0]
                    flat_wall(mb, Pi, sd0, sd1, 2.8, RIM, 'brick_red')
                    for s0_, s1_ in ((0, sd0), (sd1, Li)):
                        window_grid(mb, Pi, s1_ - s0_, 0.0, 1, RIM, 2.6, 'brick_red', ww=0.3, sill=0.9, head=0.5,
                                    trim='stone_trim', s_start=s0_, s_end=s1_)
                else:
                    window_grid(mb, Pi, Li, 0.0, 1, RIM, 2.6, 'brick_red', ww=0.3, sill=0.9, head=0.5, trim='stone_trim')
            for (ua, va), su, sv in (((u0 + IN_U, v0 + IN_V), 1, 1), ((u1 - IN_U, v0 + IN_V), -1, 1),
                                     ((u1 - IN_U, v1 - IN_V), -1, -1), ((u0 + IN_U, v1 - IN_V), 1, -1)):
                mb.box((ua - su * 0.45, va - sv * 0.45, RIM / 2), (1.1, 1.1, RIM), 'brick_red')   # (corner piers)
        else:
            mb.prism(offset_poly(poly, 0.12), zb, zb + 0.5, 'stone_granite', 'stone_granite')
        zw = zb + 0.5
        for i in range(4 if name != 'hall' else 0):
            a, c = poly[i], poly[(i + 1) % 4]
            Pw, Le, tw, nw = edge_P(a, c)
            flat_wall(mb, Pw, 0, Le, top - 0.7, top, 'stone_trim')   # (the parapet band)
            if Le > 6.0 and top > 3.0:
                # a row of windows on the floor's level (the low parts' walls are not in the scans: brick as the hall's)
                flat_wall(mb, Pw, 0, Le, zw, 0.6, 'brick_red')
                for s0_, s1_ in ((0, 1.0), (Le - 1.0, Le)):
                    flat_wall(mb, Pw, s0_, s1_, 0.6, top - 0.7, 'brick_red')
                window_grid(mb, Pw, Le, 0.6, 1, top - 1.3, 3.2, 'brick_red', ww=0.5, sill=0.9, head=0.4, trim='stone_trim',
                            s_start=1.0, s_end=Le - 1.0)
                continue
            flat_wall(mb, Pw, 0, Le, zw, top - 0.7, 'brick_red')
        # the roof inside its parapet
        rin = offset_poly(poly, -0.7 if name == 'hall' else -0.3)
        zr = top - (0.45 if name == 'hall' else 0.25)
        mb.face([(x_, y_, zr) for x_, y_ in rin], 'roof_cement' if name == 'hall' else 'roof_flat')
        for i in range(4):                                        # (the parapet's top and inner face)
            a, c, ai, ci = poly[i], poly[(i + 1) % 4], rin[i], rin[(i + 1) % 4]
            mb.quad((*a, top), (*c, top), (*ci, top), (*ai, top), 'concrete_dark' if name == 'hall' else 'stone_trim')
            mb.quad((*ai, top), (*ci, top), (*ci, zr), (*ai, zr), 'concrete_dark' if name == 'hall' else 'stone_trim')
        if name == 'hall':                                        # (the three ribs between the four bays)
            for k in (1, 2, 3):
                uk = u0 + (u1 - u0) * k / 4
                mb.box((uk, (v0 + v1) / 2, zr + 0.08), (0.35, v1 - v0 - 1.4, 0.16), 'concrete_dark')
        if name == 'wing':                                        # (four skylights on its roof)
            for du in (0.3, 0.7):
                for dv in (0.3, 0.7):
                    mb.box((u0 + (u1 - u0) * du, v0 + (v1 - v0) * dv, zr + 0.3), (3.6, 3.6, 0.6), 'glass_car', mats={'top': 'glass_car'})
    # the porch at the floor's level, before the south face
    porch = ring(pu0, pu1, pv0, pv1)
    zpb = min(-0.3, low(porch) - 0.4)
    mb.prism(porch, zpb, 0.0, 'stone_granite', 'stone_step')
    WALK_FACES.append([W_(pu0, pv0, 0.0), W_(pu1, pv0, 0.0), W_(pu1, pv1 + 0.3, 0.0), W_(pu0, pv1 + 0.3, 0.0)])
    # the walled planter at its west end
    qu0, qu1, qv0, qv1 = P['planter']
    for c_, s_ in (((qu0 + qu1) / 2, qv0 + 0.12), ((qu0 + qu1) / 2, qv1 - 0.12)):
        mb.box((c_, s_, 0.2), (qu1 - qu0, 0.24, 0.4), 'stone_trim')
    for c_ in (qu0 + 0.12, qu1 - 0.12):
        mb.box((c_, (qv0 + qv1) / 2, 0.2), (0.24, qv1 - qv0 - 0.48, 0.4), 'stone_trim')
    mb.quad((qu0 + 0.24, qv0 + 0.24, 0.25), (qu1 - 0.24, qv0 + 0.24, 0.25), (qu1 - 0.24, qv1 - 0.24, 0.25), (qu0 + 0.24, qv1 - 0.24, 0.25), 'soil')
    # the doors on the flight's axis
    hall_v0 = P['parts']['hall']['uv'][2] + IN_V                  # (the south wall within the eave)
    mb.quad((door0, hall_v0 - 0.03, 0.0), (door1, hall_v0 - 0.03, 0.0), (door1, hall_v0 - 0.03, 2.8), (door0, hall_v0 - 0.03, 2.8), 'glass_door')
    mb.box(((door0 + door1) / 2, hall_v0 - 0.05, 2.9), (door1 - door0 + 0.3, 0.1, 0.2), 'frame_dark')
    for u_ in (door0, door0 + 1.25, (door0 + door1) / 2, door1 - 1.25, door1):
        mb.box((u_, hall_v0 - 0.05, 1.4), (0.1, 0.1, 2.8), 'frame_dark')
    return [mb] + [garden_flight(f, wall='stone_trim', mat='stone_step', apron=False) for f in P.get('flights', [])]


# ============================================================================= 제1공학관 (front slab on 백양로)
def engineering():
    b = bld(205583531)
    cx, cy, L, W, ang, z0 = frame_for(b, (1.0, -0.25))
    z0 = lift_base(z0, cx, cy, ang, max(W, 13) / 2 + 2.5, 0.4, 0.6)
    mb = MeshBuilder('lm_engineering')
    mb.xf = local_frame(cx, cy, ang, z0)
    W = max(W, 13)
    fh, nf = 3.7, 5
    H = nf * fh + 0.6
    body = rect(L, W)
    mb.prism(offset_poly(body, 0.2), -4, 0.4, 'stone_granite')
    st = dict(generic.STYLE['modern'])
    # windows as in the 1997 aerial photo (reference/1997_백양로_항공사진.jpg): five rows on the 백양로 front, 14 wide
    # sliding windows a row across the 64 m (a 4.6 m bay, narrow piers between them), and deep plain spandrels: the
    # glass is under half the storey height
    st.update(wall='plaster_white', alt='plaster_white', ww=0.88, bay=L / 14.0, sill=1.0, head=1.05, mull=1)
    for i in range(4):
        a, bb = body[i], body[(i + 1) % 4]
        P, Le, t, n = edge_P(a, bb)
        if Le < W + 0.1:
            # grey rubble-granite end walls (1997 photo).  Both have a column of windows down their middle, one a floor
            # from the ground floor up, each in a pale stone surround: the 1996 · 1997 · 1999 scans unfolded on the two
            # walls' planes (the south one 26/17 · 27/18 of 1996, five rows, 0.49 - 0.54 of its width from the west
            # corner; the north one 26/15 · 27/16 of 1997 and of 1996, five rows, 0.51), and on the south one the August
            # 1996 photo from the rail bank (reference/1996_정문_철둑에서_북쪽으로.jpg) and reference/동문_이중윤/
            # 2003-12_제1공학관_남동_모서리.jpg (reference/고증/3.8 「남쪽 끝 벽의 창」)
            sc = Le * 0.5
            holes = [(sc - 1.0, sc + 1.0, 0.4 + k * fh + 1.0, 0.4 + k * fh + 2.75) for k in range(0, nf)]
            # (the holes' column in a strip of its own: the baked AO, read at the vertices, darkens whole quads round a
            # reveal, and a quad running to the wall's corner smeared it far over the stone)
            flat_wall(mb, P, 0, sc - 1.4, 0.4, H + 0.9, 'stone_rubble_gray')
            flat_wall(mb, P, sc + 1.4, Le, 0.4, H + 0.9, 'stone_rubble_gray')
            wall_holes(mb, P, sc - 1.4, sc + 1.4, 0.4, H + 0.9, 'stone_rubble_gray',
                       holes + [(sc - 1.4, sc - 1.4, za - 0.5, za - 0.5) for (_, _, za, _) in holes])
            for (h0, h1, za, zb) in holes:
                reveal(mb, P, h0, h1, za, zb, 0.25, 'stone_trim')
                glazing(mb, P, h0, h1, za, zb, -0.25, 2, 2, 'frame_dark', fw=0.05)
                for (e0, f0, e1, f1) in ((h0 - 0.1, za - 0.07, h1 + 0.1, za - 0.07), (h0 - 0.1, zb + 0.07, h1 + 0.1, zb + 0.07),
                                         (h0 - 0.07, za, h0 - 0.07, zb), (h1 + 0.07, za, h1 + 0.07, zb)):
                    bar(mb, P, e0, f0, e1, f1, 0.14, 0.0, 0.04, 'stone_trim', ends=True)
        else:
            # use local coordinates for the generic edge builder via a temporary identity xf
            pass
    # long facades through the generic wall builder in world space
    xf = mb.xf
    world = [tuple((xf @ Vector((p[0], p[1], 0)))[:2]) for p in body]
    mbw = MeshBuilder('lm_engineering_fac')
    rnd_ = random.Random(5)
    for i in (0, 2):
        generic.wall_edge(mbw, world[i], world[(i + 1) % 4], z0 + 0.4, z0 + H + 0.9, nf, fh, st, rnd_)
    generic.parapet_and_roof(mbw, world, z0 + H, st, rnd_)
    # the hall is the 1997 one (tools/build_campus.py LATE_FOOTPRINT_1997: 64 m, before the 2014 - 2015 wings).  Its
    # rooftop storey (the sixth floor was only built out in 2007) as the 1997 scans have it on the plane of its top
    # (26/16 · 27/17, reference/고증/3.8 「옥탑층」): a white box along the roof's west edge, flush with the west face,
    # 6.5 m wide (its east face 8.6 m in from the 백양로 front) and 27 m long, from 22.4 m north of the south end, 4.0 m
    # over the roof's deck, two doors in its east face.  (Photo A, through its camera, had it over the south 25 m and the
    # whole width: a box set back that far, seen along the front from the south, falls there on the front's plane; the
    # 1996 photo from above 서울연구원 51989 has it as the scans do.)  And a flat canopy on columns over the forecourt on
    # the 백양로 front, as the 1997 scans have it on its own plane (32.1 - 32.4 m, 27/17 · 26/16 · 27/16): from 25.3 to
    # 37.7 m from the south end, 7.5 m out from the face (photo A, of spring 1999, had 25 - 45 m and 4.4 m on the face's
    # plane); the entrance doors at its south end
    ok0, ok1, okw, okh = 22.4, 49.4, 6.5, 4.0
    mb.box((-L / 2 + (ok0 + ok1) / 2, W / 2 - okw / 2, H + okh / 2), (ok1 - ok0, okw, okh), 'plaster_white',
           mats={'top': 'roof_flat'})
    for s_ in (32.9, 44.9):
        mb.box((-L / 2 + s_, W / 2 - okw - 0.03, H + 1.05), (1.0, 0.08, 2.1), 'frame_dark')
    x0c, x1c, cd = -L / 2 + 25.3, -L / 2 + 37.7, 7.5
    mb.box(((x0c + x1c) / 2, -W / 2 - cd / 2, 4.3), (x1c - x0c, cd, 0.45), 'concrete', mats={'top': 'roof_flat'})
    # (the columns stand on the forecourt's asphalt, which falls away under the canopy's front: from 0.4 m over the
    # hall's floor they hung in the air there, a player's note of 2026-12-01; down into the ground at each instead)
    gfc = local_ground(mb)
    for k in range(4):
        xk, yk = x0c + 0.6 + k * (x1c - x0c - 1.2) / 3, -W / 2 - cd + 0.4
        zk = min(0.4, min(gfc(xk + dx, yk + dy) for dx, dy in ((0, 0), (0.25, 0), (-0.25, 0), (0, 0.25), (0, -0.25))) - 0.15)
        mb.cylinder((xk, yk), 0.25, zk, 4.1, 'concrete', seg=8, cap_top=False)
    xe = x0c + 3.4
    # concrete flight with handrails under the canopy, glass double doors behind a landing
    stair_flight(mb, xe, -W / 2, 6.4, 0.4, n=4, mat='stone_granite', landing=1.8, tread=0.4, flare=0.6, rail=True, gfn=local_ground(mb))
    mb.quad((xe - 2.6, -W / 2 - 0.02, 0.4), (xe + 2.6, -W / 2 - 0.02, 0.4), (xe + 2.6, -W / 2 - 0.02, 3.4), (xe - 2.6, -W / 2 - 0.02, 3.4), 'glass', panes=(1, 1, True))
    mb.box((xe, -W / 2 - 0.03, 3.5), (5.4, 0.08, 0.16), 'frame_dark')
    mb.box((xe, -W / 2 - 0.03, 0.4 + 1.5), (0.1, 0.08, 3.0), 'frame_dark')
    return [mb, mbw]


# ============================================================================= 광혜원 (traditional hanok)
def hanok():
    b = bld(429249496)
    cx, cy, L, W, ang, z0 = frame_for(b, (-1.0, 0.2))
    z0 = lift_base(z0, cx, cy, ang, 8.4 / 2 + 2.4, 0.9, 0.6)
    mb = MeshBuilder('lm_hanok')
    mb.xf = local_frame(cx, cy, ang, z0)
    L, W = 15.0, 8.4
    plat = 0.9
    mb.prism(offset_poly(rect(L + 2.4, W + 2.4), 0), -3, plat, 'stone_granite', 'stone_granite')
    WALK_FACES.append([tuple(mb.xf @ Vector((x_, y_, plat))) for x_, y_ in rect(L + 2.4, W + 2.4)])   # the 기단 is walked on
    stair_flight(mb, 0, -(W + 2.4) / 2, 3.0, plat, n=3, landing=0.3, tread=0.35, flare=0.25, gfn=local_ground(mb), maxrise=0.2)
    colh = 3.3
    nx, ny = 5, 3
    xs = [-L / 2 + L * i / nx for i in range(nx + 1)]
    ys = [-W / 2 + W * j / ny for j in range(ny + 1)]
    for x in xs:
        for y in (ys[0], ys[-1]):
            mb.cylinder((x, y), 0.2, plat, plat + colh, 'wood_red', seg=8, cap_top=False)
    for y in ys[1:-1]:
        for x in (xs[0], xs[-1]):
            mb.cylinder((x, y), 0.2, plat, plat + colh, 'wood_red', seg=8, cap_top=False)
    # infill walls: white plaster lower, lattice doors (창호)
    body = rect(L, W)
    for i in range(4):
        a, bb = body[i], body[(i + 1) % 4]
        P, Le, t, n = edge_P(a, bb, plat)
        flat_wall(mb, P, 0, Le, 0, 0.7, 'plaster_white', d=-0.08)
        flat_wall(mb, P, 0, Le, 0.7, colh - 0.6, 'wood_dark' if i == 0 else 'plaster_white', d=-0.1)
        flat_wall(mb, P, 0, Le, colh - 0.6, colh, 'wood_red', d=-0.05)
        if i == 0:
            for k in range(int(Le / 0.5)):
                s = k * 0.5
                mb.quad(P(s, 0.7, -0.06), P(s + 0.05, 0.7, -0.06), P(s + 0.05, colh - 0.6, -0.06), P(s, colh - 0.6, -0.06), 'paint_white')
            for zz in [0.7 + 0.45 * k for k in range(6)]:
                mb.quad(P(0, zz, -0.06), P(Le, zz, -0.06), P(Le, zz + 0.04, -0.06), P(0, zz + 0.04, -0.06), 'paint_white')
    # 팔작지붕 roof: curved eaves with upturned corners
    zr0 = plat + colh + 0.4
    ov = 1.6
    Lr, Wr = L / 2 + ov, W / 2 + ov
    ridge = zr0 + 3.0
    rl = L / 2 - 1.5
    N = 10

    def roof_z(u, v):
        """u in [-1,1] along L, v in [0,1] from eave (0) to ridge (1)."""
        sag = 0.35 * math.sin(math.pi * v)          # concave curve
        lift = 0.6 * (abs(u) ** 6) * (1 - v)          # corner upturn (처마 곡선)
        return zr0 + (ridge - zr0) * v - sag + lift
    for side in (-1, 1):
        for i in range(N):
            for j in range(N):
                u0, u1 = -1 + 2 * i / N, -1 + 2 * (i + 1) / N
                v0, v1 = j / N, (j + 1) / N

                def pt(u, v):
                    x = u * (Lr * (1 - v) + rl * v)
                    y = side * Wr * (1 - v)
                    return (x, y, roof_z(u, v))
                q = [pt(u0, v0), pt(u1, v0), pt(u1, v1), pt(u0, v1)]
                if side < 0:
                    mb.face(q, 'roof_giwa', smooth='roofA')
                else:
                    mb.face(q[::-1], 'roof_giwa', smooth='roofB')
    for side in (-1, 1):            # hip ends (triangular with gable 합각)
        for j in range(N):
            v0, v1 = j / N, (j + 1) / N

            def pt2(w, v):
                x = side * (Lr * (1 - v) + rl * v)
                y = w * Wr * (1 - v)
                return (x, y, roof_z(side, v))
            q = [pt2(-1, v0), pt2(1, v0), pt2(1, v1), pt2(-1, v1)]
            mb.face(q if side > 0 else q[::-1], 'roof_giwa')
        mb.face([(side * rl, -0.01, ridge), (side * rl, 0.01, ridge), (side * rl, 0, ridge - 0.01)], 'roof_giwa')
    mb.box((0, 0, ridge + 0.25), (2 * rl + 0.6, 0.6, 0.5), 'roof_giwa')
    for sx in (-1, 1):
        mb.box((sx * (rl + 0.3), 0, ridge + 0.55), (0.6, 0.7, 0.9), 'roof_giwa')
    # eave underside (서까래 colour)
    mb.face([(-Lr, -Wr, zr0 - 0.12), (Lr, -Wr, zr0 - 0.12), (L / 2, -W / 2, zr0 - 0.3), (-L / 2, -W / 2, zr0 - 0.3)][::-1], 'wood_red')
    mb.face([(Lr, Wr, zr0 - 0.12), (-Lr, Wr, zr0 - 0.12), (-L / 2, W / 2, zr0 - 0.3), (L / 2, W / 2, zr0 - 0.3)][::-1], 'wood_red')
    mb.box((0, 0, plat + colh + 0.2), (L + 0.4, W + 0.4, 0.4), 'wood_red', skip=('top',))
    return [mb]


# ============================================================================= 구 노천극장 (1933 - 1997)
def amphitheater():
    """The old 노천극장 in its last photo (reference/1997_구노천극장_마지막모습.jpg: the anthology says April 1997, but
    the leaves are out, so late spring or summer before July 1997; reference/고증.md 3.14):
    grass terraces round a pale earth floor, a thin line of stone along the top of each grass riser, a stone kerb
    round the floor and a dashed ring of stones laid in it; at the open west end a low stage of the same earth behind
    a straight dark stone wall, and a flight of steps up beside each end of the seats (two to a row).  In the local
    frame of tools/build_campus.py AMPH (u east, v north).  All of it is walked on (web/src/main.js)."""
    A = CAMPUS['amphitheater']
    mb = MeshBuilder('lm_amphitheater')
    mb.xf = local_frame(A['cx'], A['cy'], A['rot'], 0)
    rx, ry, h0 = A['arena_rx'], A['arena_ry'], A['arena_h']
    rows, rd, rh = A['rows'], A['row_d'], A['row_h']
    te = math.radians(A['seat_end'])
    nseg = 80

    def E(t, d):
        return ((rx + d) * math.cos(t), (ry + d) * math.sin(t))

    def T(i, n=nseg):
        return -te + 2 * te * i / n
    # the floor, a skirt under its edge where the ground beyond is lower (the open end)
    ring = [E(2 * math.pi * i / 72, 0) for i in range(72)]
    mb.face([(x, y, h0 + 0.02) for x, y in ring], 'dirt_pale')
    for i in range(72):
        a, b = ring[i], ring[(i + 1) % 72]
        mb.quad((*a, h0 - 1.4), (*b, h0 - 1.4), (*b, h0 + 0.02), (*a, h0 + 0.02), 'dirt_pale')
    # the kerb along the foot of the seats, and the ring of stones 1.5 m in from it
    for i in range(nseg):
        t0, t1 = T(i), T(i + 1)
        a0, a1, b0, b1 = E(t0, -0.3), E(t1, -0.3), E(t0, 0.0), E(t1, 0.0)
        mb.quad((*a1, h0 + 0.12), (*a0, h0 + 0.12), (*b0, h0 + 0.12), (*b1, h0 + 0.12), 'stone_marker')
        mb.quad((*a1, h0 + 0.02), (*a0, h0 + 0.02), (*a0, h0 + 0.12), (*a1, h0 + 0.12), 'stone_marker')
        for k in range(2):
            s0, s1 = t0 + (t1 - t0) * (k * 0.5 + 0.08), t0 + (t1 - t0) * (k * 0.5 + 0.42)
            c0, c1, e0, e1 = E(s0, -1.75), E(s1, -1.75), E(s0, -1.5), E(s1, -1.5)
            mb.quad((*c1, h0 + 0.035), (*c0, h0 + 0.035), (*e0, h0 + 0.035), (*e1, h0 + 0.035), 'concrete_dark')
    # the terraces: a grass bank, a thin stone face at its top (seen only from across the bowl, as in the photo; from
    # above the seats are all grass), then the grass tread back to the next bank
    for r in range(rows):
        d0, d1 = r * rd, (r + 1) * rd
        z0, z1 = h0 + r * rh, h0 + (r + 1) * rh
        prof = [(d0, max(z0, h0 + 0.12)), (d0 + 0.3, z1 - 0.1), (d0 + 0.3, z1), (d1, z1)]
        mats = ('grass', 'stone_marker', 'grass')
        for i in range(nseg):
            t0, t1 = T(i), T(i + 1)
            for k in range(3):
                (da, za), (db, zb) = prof[k], prof[k + 1]
                mb.quad((*E(t1, da), za), (*E(t0, da), za), (*E(t0, db), zb), (*E(t1, db), zb), mats[k])
        # the row's end, facing the flight beside it
        for sg in (-1, 1):
            end = [(d0, z0 - 0.45), (d1, z0 - 0.45), (d1, z1), (d0 + 0.3, z1), prof[0]]
            pts = [(*E(sg * te, d), z) for d, z in end]
            mb.face(pts[::-1] if sg > 0 else pts, 'grass')
    # a flight up beside each end of the seats, two steps to a row, a stone cheek wall along its outer side
    W, D = 1.6, rows * rd
    cw = MeshBuilder('lm_amph_cheeks')                 # (web/src/main.js walks on meshes named 'amphitheater' only)
    cw.xf = mb.xf
    for sg in (-1, 1):
        t = sg * te
        n = (-sg * math.sin(t), sg * math.cos(t))           # out from the seat end, toward the open end

        def P(d, o, z):
            p = E(t, d)
            return (p[0] + n[0] * o, p[1] + n[1] * o, z)
        for k in range(2 * rows):
            da, db = k * rd / 2, (k + 1) * rd / 2
            za, zb = h0 + k * rh / 2, h0 + (k + 1) * rh / 2
            q = [P(da, 0.05, za), P(da, W, za), P(da, W, zb), P(da, 0.05, zb)]
            mb.face(q[::-1] if sg > 0 else q, 'stone_step')
            q = [P(da, 0.05, zb), P(da, W, zb), P(db, W, zb), P(db, 0.05, zb)]
            mb.face(q[::-1] if sg > 0 else q, 'stone_step')
        top = lambda d: h0 + d / rd * rh + 0.3
        # (the cheek in a mesh of its own, not walked on: as part of the seats its coping, 0.3 m over the nosings, was
        # a step up for the walker, who went on over its outer side 1.1 - 1.6 m down to the hillside)
        o0, o1 = W, W + 0.25
        side = [(P(0, o, top(0)), P(D, o, top(D)), P(D, o, top(D) - 1.6), P(0, o, top(0) - 1.6)) for o in (o0, o1)]
        cw.face(side[0][::-1] if sg > 0 else side[0], 'stone_rubble_gray')
        cw.face(side[1] if sg > 0 else side[1][::-1], 'stone_rubble_gray')
        q = [P(0, o0, top(0)), P(0, o1, top(0)), P(D, o1, top(D)), P(D, o0, top(D))]
        cw.face(q[::-1] if sg > 0 else q, 'stone_marker')
        for d in (0, D):
            q = [P(d, o0, top(d) - 1.6), P(d, o1, top(d) - 1.6), P(d, o1, top(d)), P(d, o0, top(d))]
            cw.face(q[::-1] if (d == 0) == (sg > 0) else q, 'stone_rubble_gray')
    # the stage: the same earth, level with the ground behind it, a dark stone wall along its straight front
    su, sd, sw, sh = A['stage_u'], A['stage_d'], A['stage_w'], A['stage_h']
    mb.box((su - sd / 2, 0, h0 + (sh - 0.4) / 2), (sd, sw, sh + 0.4), 'stone_rubble_brown', mats={'top': 'dirt_pale'},
           skip=('bottom',))
    mb.box((su - 0.15, 0, h0 + sh + 0.03), (0.34, sw + 0.04, 0.08), 'stone_marker', skip=('bottom',))
    return [mb, cw]


# ============================================================================= 대우관 (1984)
def gable_hall(mb, u0, u1, v0, v1, floors, fh, wall, pitch=1.3, plinth=1.0, bay=3.3, iv=None, ivy=0.0, seed=0, gothic_trim=False,
               blind=(), finial=True, oriel=None, rear=None, roof='roof_slate', skylights=None):
    """A stone hall in the builder's local frame whose ridge runs along v, with steep gables on its two v ends
    (the end pavilions of 대우관: their gables face the forecourt).  blind: the sides (0 front, 1, 2 back, 3) whose
    ground storey has no windows (the ground stands a storey higher there).  rear: the back gable end laid out as
    gable_rear() reads it (instead of the window grid); roof: the slopes' material; skylights: [(side, x, v), ...]
    roof lights, side 0 the u0 slope and 1 the u1 slope, x their middle's distance in from the wall line."""
    W = u1 - u0
    Hw = plinth + floors * fh + 0.6
    hz = Hw + W / 2 * pitch
    body = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
    stone_base(mb, body, plinth, wall)
    gl = local_ground(mb)
    for i in range(4):
        P, Le, t, n = edge_P(body[i], body[(i + 1) % 4])
        if i == 2 and rear:
            gable_rear(mb, P, Le, wall, plinth, plinth + floors * fh, Hw, rear)
        elif i in blind:
            flat_wall(mb, P, 0, Le, plinth, plinth + fh, wall)
            window_grid(mb, P, Le, plinth + fh, floors - 1, fh, bay, wall, ww=0.5, trim='stone_trim', mull=2)
        else:
            window_grid(mb, P, Le, plinth, floors, fh, bay, wall, ww=0.5, trim='stone_trim', mull=2)
        if plinth > 1.2:
            basement_windows(mb, P, 0, Le, bay, plinth, gl, wall)
        if not (i == 2 and rear):
            flat_wall(mb, P, 0, Le, plinth + floors * fh, Hw, wall)
        if gothic_trim and i in (1, 3):
            # as on the old stone halls (언더우드관): buttresses up the long sides and a battlemented parapet
            nbut = int(round(Le / 6.6))
            for k in range(1, nbut):
                c = P(k * Le / nbut, 0, 0.3)
                mb.box((c[0], c[1], plinth + (Hw - plinth - 1.5) / 2), (0.7, 0.6, Hw - plinth - 1.5), wall,
                       rotz=math.atan2(t.y, t.x), mats={'top': 'stone_trim'})
            nm = int(Le / 1.6)
            for k in range(0, nm, 2):
                c = P((k + 0.5) * Le / nm, Hw + 0.45, 0.0)
                mb.box(c, (Le / nm, 0.45, 0.9), 'stone_trim', rotz=math.atan2(t.y, t.x), skip=('bottom',))
        if iv is not None and ivy:
            gable = i in (0, 2)
            ivy_patch(iv, P, 0, Le, 0, (hz - 0.4) if gable else Hw + 0.3, 5.5, seed + i * 5, cover=ivy,
                      holes=win_holes(Le, plinth, floors, fh, bay, ww=0.5),
                      top=(lambda s_, Le=Le: Hw + (Le / 2 - abs(s_ - Le / 2)) * pitch - 0.4) if gable else None)
        mb.quad(P(-0.1, Hw - 0.1, 0.2), P(Le + 0.1, Hw - 0.1, 0.2), P(Le + 0.1, Hw + 0.2, 0.2), P(-0.1, Hw + 0.2, 0.2), 'stone_trim')
        if i in (0, 2):     # gable end: triangle, coping and a finial
            mb.face([P(0, Hw), P(Le, Hw), P(Le / 2, hz)], wall)
            mb.quad(P(-0.25, Hw, 0.3), P(Le / 2, hz + 0.4, 0.3), P(Le / 2, hz + 0.4, -0.2), P(-0.25, Hw, -0.2), 'stone_trim')
            mb.quad(P(Le / 2, hz + 0.4, 0.3), P(Le + 0.25, Hw, 0.3), P(Le + 0.25, Hw, -0.2), P(Le / 2, hz + 0.4, -0.2), 'stone_trim')
            c = P(Le / 2, hz + 0.9, 0.05)
            if finial:
                mb.box(c, (0.7, 0.7, 1.2), 'stone_trim', rotz=math.atan2(t.y, t.x), skip=('bottom',))
            if i == 2 and rear and rear.get('kneeler'):
                # shoulders: the coping runs level over the corners before it climbs (2004 photo, the scans' level
                # bright band over the eaves at both corners)
                kw = rear['kneeler']
                for s0_, s1_ in ((-0.3, kw), (Le - kw, Le + 0.3)):
                    q = P((s0_ + s1_) / 2, Hw + 0.3, 0.05)
                    mb.box(q, (s1_ - s0_, 0.55, 0.6), 'stone_trim', rotz=math.atan2(t.y, t.x), skip=('bottom',))
        if i == 0 and oriel:
            # (대우관's pavilions: a bay of three lights standing out of the middle of the front over the storeys
            # oriel = (first, last), a small slate-faced gable over its head)
            f0, f1 = oriel
            ow_, od_ = 3.5, 0.6
            sa, sb = Le / 2 - ow_ / 2, Le / 2 + ow_ / 2
            za, zb = plinth + f0 * fh + 0.3, plinth + (f1 + 1) * fh - 0.15
            O = lambda s_, z_, d_=0.0: P(s_, z_, d_ + od_)
            flat_wall(mb, O, sa, sb, za, zb, wall)
            oface(mb, [P(sa, za, 0), P(sa, za, od_), P(sa, zb, od_), P(sa, zb, 0)], wall, tuple(-t))
            oface(mb, [P(sb, za, 0), P(sb, za, od_), P(sb, zb, od_), P(sb, zb, 0)], wall, tuple(t))
            oface(mb, [P(sa, zb, 0), P(sb, zb, 0), P(sb, zb, od_), P(sa, zb, od_)], 'stone_trim', (0, 0, 1))
            oface(mb, [P(sa, za, 0), P(sb, za, 0), P(sb, za, od_), P(sa, za, od_)], 'stone_trim', (0, 0, -1))
            for f in range(f0, f1 + 1):
                zs_, zh_ = plinth + f * fh + 0.9, plinth + (f + 1) * fh - 0.6
                g0, g1 = sa + 0.3, sb - 0.3
                mb.quad(O(g0, zs_, 0.02), O(g1, zs_, 0.02), O(g1, zh_, 0.02), O(g0, zh_, 0.02), 'glass')
                for sm in (g0 + (g1 - g0) / 3, g0 + 2 * (g1 - g0) / 3):
                    bar(mb, O, sm, zs_, sm, zh_, 0.14, 0.02, 0.1, 'stone_trim')
                bar(mb, O, g0 - 0.15, zs_ - 0.09, g1 + 0.15, zs_ - 0.09, 0.18, 0.0, 0.1, 'stone_trim', ends=True)
                bar(mb, O, g0 - 0.15, zh_ + 0.1, g1 + 0.15, zh_ + 0.1, 0.2, 0.0, 0.1, 'stone_trim', ends=True)
            gablet(mb, O, n, Le / 2, zb, ow_ + 0.3, 1.5, wall, od_, zb)
    uc = (u0 + u1) / 2
    e = 0.35
    A, B = (u0 - e, v0 - e, Hw - e * pitch), (u0 - e, v1 + e, Hw - e * pitch)
    C, D = (u1 + e, v1 + e, Hw - e * pitch), (u1 + e, v0 - e, Hw - e * pitch)
    R1, R2 = (uc, v0 - e, hz), (uc, v1 + e, hz)
    mb.face([A, R1, R2, B], roof)
    mb.face([C, R2, R1, D], roof)
    mb.box((uc, (v0 + v1) / 2, hz + 0.1), (0.35, v1 - v0, 0.3), 'metal_dark')
    # roof lights flush with the slope: a dark frame and the glass, 0.9 m up the slope and 1.0 m along it
    for side, x, v in (skylights or ()):
        sg = -1.0 if side == 0 else 1.0
        ue = u0 if side == 0 else u1                         # (the wall line; the slope rises inwards from it)
        for (hx, hv, lift, mat) in ((0.42, 0.55, 0.03, 'metal_dark'), (0.36, 0.48, 0.05, 'glass_reflect')):
            xa, xb = x - hx, x + hx
            Q = lambda xx, vv: (ue - sg * xx, vv, Hw + xx * pitch + lift)
            pts = [Q(xa, v - hv), Q(xb, v - hv), Q(xb, v + hv), Q(xa, v + hv)]
            mb.face(pts if side == 0 else pts[::-1], mat)


def gable_rear(mb, P, Le, wall, z_a, z_b, Hw, r):
    """대우관's wings' back gable ends (reference/고증/3.6 「날개 뒤 끝 박공」: the 1996 winter scan 27/14 and the July
    1997 one 27/15 unfolded on the wall's plane, reference/동문_이중윤/2004-09_대우관_뒤쪽_주차장에서.jpg): a blank wall
    over the low court, four rows of windows, a single light near each corner and a bay standing out of the middle
    with five narrow lights a row, the bay's own low gable under the main one with a dark vent in it.  P(s, z, d) the
    end's plane, z in the hall's local heights.  r: rows [(za, zb)], side (centre of the corner lights from each end),
    bay (half width), proud, lights (n, pitch, width), bay_top (feet, apex over Hw)"""
    rows, sd, bw, pr = r['rows'], r['side'], r['bay'], r['proud']
    n_l, p_l, w_l = r['lights']
    sm = Le / 2
    ba, bb = sm - bw, sm + bw
    holes = [(c - 0.4, c + 0.4, za, zb) for za, zb in rows for c in (sd, Le - sd)]
    wall_holes(mb, P, 0, ba, z_a, Hw, wall, [h for h in holes if h[1] <= ba])
    wall_holes(mb, P, bb, Le, z_a, Hw, wall, [h for h in holes if h[0] >= bb])
    for (h0, h1, za, zb) in holes:
        reveal(mb, P, h0, h1, za, zb, 0.25, 'stone_trim')
        glazing(mb, P, h0, h1, za, zb, -0.25, 1, 3, 'frame_dark', fw=0.05)
    # the bay: its face pr out, its sides back to the wall, the lights in its face
    lc = [sm + (k - (n_l - 1) / 2) * p_l for k in range(n_l)]
    bh = [(c - w_l / 2, c + w_l / 2, za, zb) for za, zb in rows for c in lc]
    Pb = lambda s_, z_, d_=0.0: P(s_, z_, d_ + pr)
    wall_holes(mb, Pb, ba, bb, z_a, Hw, wall, bh)
    for (h0, h1, za, zb) in bh:
        reveal(mb, Pb, h0, h1, za, zb, 0.2, 'stone_trim')
        glazing(mb, Pb, h0, h1, za, zb, -0.2, 1, 3, 'frame_dark', fw=0.04)
    for s_, sg in ((ba, -1), (bb, 1)):
        q = [P(s_, z_a, 0), P(s_, z_a, pr), P(s_, Hw, pr), P(s_, Hw, 0)]
        mb.face(q if sg > 0 else q[::-1], wall)
    # its own gable over the eaves line, a coping along it, the vent under its apex
    f0, f1 = r['bay_top']
    za_, zt_ = Hw + f0, Hw + f1
    mb.face([Pb(ba, Hw), Pb(bb, Hw), Pb(bb, za_), Pb(sm, zt_), Pb(ba, za_)], wall)
    for (sa, zsa), (sb, zsb) in (((ba - 0.15, za_), (sm, zt_ + 0.15)), ((sm, zt_ + 0.15), (bb + 0.15, za_))):
        mb.quad(Pb(sa, zsa, 0.12), Pb(sb, zsb, 0.12), Pb(sb, zsb, -pr), Pb(sa, zsa, -pr), 'stone_trim')
    for s_ in (ba, bb):
        mb.quad(P(s_, Hw, 0), P(s_, Hw, pr), P(s_, za_, pr), P(s_, za_, 0), wall)
    flat_wall(mb, Pb, sm - 0.4, sm + 0.4, Hw - 0.2, Hw + 0.8, 'frame_dark', d=0.02)


def daewoo_front(mb, lv, z0):
    """대우관's terrace and podium (reference/고증/3.6: the vertical aerial photos of 1997-07-28, Kakao's skyview of 2008,
    reference/대우관_정면_전경.jpg, 대우관_2024_정면과_상뜰.jpg, 대우관_블로그_본관_정면_상뜰.jpg), in the hall's own frame
    (tools/build_campus.py DAEWOO): u along the front, v into the hall (the front wall at v = 0), z from the hall's z0.
    The terrace itself is ground (a drive crosses it before the wings; lawns with clipped cones between them): here
    its south wall with the hedge and the row of conifers along its top, the planters of the tier under it, and the
    white stone podium that stands out from it before the tower, its ends rounded.  The main door is a wide low arch
    in the podium's face at the 상뜰's level, glass doors at the back of a deep porch, a blue name board over it and a
    planter of clipped shrubs on top.  Either side of the door's forecourt a flight climbs outwards along the face,
    stepped planters before it, to a landing in the rounded end, and turns back up behind the face's stepped parapet
    to the terrace."""
    uc, pd = lv['uc'], lv['podium']
    zT, zM, zP, zR = (lv[k] - z0 for k in ('terrace', 'mid', 'plaza', 'tier'))
    (tu0, tu1), (tv0, tv1) = lv['tu'], lv['drive']
    hw, vf, vs, cw = pd['hw'], pd['face'], pd['front'], pd['court']
    ow = 8.6                                     # the arch's span
    gnd = zP - 0.6
    W_ = lambda u, v, z: tuple(mb.xf @ Vector((u, v, z)))

    def walk(ua, ub, va, vb, z):
        WALK_FACES.append([W_(ua, va, z), W_(ub, va, z), W_(ub, vb, z), W_(ua, vb, z)])

    def block(ua, ub, va, vb, za, zb, mat='stone_white', top=None):
        ua, ub = sorted((ua, ub))
        mb.box(((ua + ub) / 2, (va + vb) / 2, (za + zb) / 2), (ub - ua, vb - va, zb - za), mat,
               mats={'top': top} if top else None, skip=('bottom',) if za <= gnd else ())

    def parapet(ua, ub, va, vb, z, h=1.0):
        block(ua, ub, va, vb, z, z + h - 0.12)
        ua, ub = sorted((ua, ub))
        block(ua - 0.06, ub + 0.06, va - 0.06, vb + 0.06, z + h - 0.12, z + h, 'stone_trim')

    def prism(pts, za, zb, mat='stone_white', top='stone_step'):
        """a solid on a convex outline (u, v), anticlockwise seen from above"""
        mb.face([(u, v, zb) for u, v in pts], top)
        for (ua, va), (ub, vb) in zip(pts, pts[1:] + pts[:1]):
            mb.quad((ua, va, za), (ub, vb, za), (ub, vb, zb), (ua, va, zb), mat)
        WALK_FACES.append([W_(u, v, zb) for u, v in pts])

    def ramp(ua, za, ub, zb, va, vb):
        WALK_FACES.append([W_(ua, va, za), W_(ub, va, zb), W_(ub, vb, zb), W_(ua, vb, za)])

    def bed(ua, ub, va, vb, z):
        """the soil of a planter as ground for what is planted in it (campus.json shrubs stand on the walked faces;
        tools/build_campus.py DW_BEDS plants them): set in from the planter's edges, so that no step up from the
        paving beside it reaches it (web/src/player.js stepBehind) and the walker stays out"""
        ua, ub = sorted((ua, ub))
        walk(ua + 0.2, ub - 0.2, va + 0.2, vb - 0.2, z)

    # --- the terrace's south wall either side of the podium: the wall, a planter along its top with a clipped hedge
    # and the row of pointed conifers (the photos' dark band with pale posts, v -18.3 .. -20.5).  The plants
    # themselves, here and in the planters below, are the campus' clipped shrubs (tools/build_campus.py DW_BEDS)
    for ua, ub in ((tu0, uc - hw), (uc + hw, tu1 - 8.0)):
        block(ua, ub, tv0 - 2.2, tv0, gnd, zT + 0.3, top='soil')        # (down into the ground all along)
        block(ua - 0.08, ub + 0.08, tv0 - 2.28, tv0 - 2.0, zT + 0.18, zT + 0.34, 'stone_trim')
        bed(ua, ub, tv0 - 2.2, tv0, zT + 0.3)
    # the planters of the tier under it (white kerbs round dark clipped shrubs), 13.3 .. 23.4 m either side of the axis
    for sg in (-1, 1):
        ua, ub = sorted((uc + sg * 13.3, uc + sg * 23.4))
        block(ua, ub, -23.4, -21.0, gnd, zR + 0.45, 'stone_trim', top='soil')
        bed(ua, ub, -23.4, -21.0, zR + 0.45)
    # (between the wings: clipped cones along the hall and round shrubs towards the drive, either side of the paving,
    # on the terrace's own ground)
    # --- the podium.  Its middle: the block over the porch, built round the porch (v from the face to +3) and the lit
    # lobby behind the glass (to +6)
    oa, ob = uc - ow / 2, uc + ow / 2
    ia, ib = uc - pd['up']['d'], uc + pd['up']['d']      # the head of the upper flights
    zs = zP + 2.2                                # springing of the segmental arch
    zc = zs + ow * 0.16                          # its crown = the porch ceiling
    vr, vl = vf + 3.0, vf + 5.6                  # glass screen / back of the lobby
    block(ia, oa, vf, tv0, gnd, zT, top='stone_step')
    block(ob, ib, vf, tv0, gnd, zT, top='stone_step')
    block(oa, ob, vf, tv0, zc, zT, top='stone_step')
    block(oa, ob, vl, tv0, gnd, zc)
    # (walked faces overlap their neighbours by a hand's breadth -- the terrace's own edge, the strips either side:
    # between two faces that only share an edge the walker's ground ray could slip through into the podium)
    walk(ia - 0.1, ib + 0.1, vf, tv0 + 0.15, zT)
    Pf, _, _, _ = edge_P((ia, vf), (ib, vf))     # the podium face: s from its west end, d outwards (-v)
    fa = oa - ia
    arch_fill(mb, Pf, fa, fa + ow, zs, zc + 0.01, 0.6, 'stone_white', 'segment', 16, intrados_mat='stone_trim')
    ring = arch_points(fa, fa + ow, zs, 'segment', 16)
    for (sa, za), (sb, zb) in zip(ring, ring[1:]):                     # a pale moulded ring round the arch
        bar(mb, Pf, sa, za + 0.16, sb, zb + 0.16, 0.32, 0.0, 0.06, 'stone_trim')
    for s in (fa - 0.16, fa + ow + 0.16):                              # and down the jambs
        bar(mb, Pf, s, zP, s, zs + 0.1, 0.32, 0.0, 0.06, 'stone_trim')
    mb.quad(Pf(fa, zP + 0.02, 0.3), Pf(fa + ow, zP + 0.02, 0.3), Pf(fa + ow, zP + 0.02, -3.0), Pf(fa, zP + 0.02, -3.0), 'stone_step')
    walk(oa, ob, vf - 0.3, vr, zP + 0.02)
    shopfront(mb, Pf, fa + 0.05, fa + ow - 0.05, zP, zc - 0.01, -3.0)
    vestibule(mb, Pf, fa + 0.03, fa + ow - 0.03, zP + 0.005, zc - 0.03, -3.02, vl - vr - 0.05, lights=3)
    hp = (ib - ia) / 2
    zb0 = zc + 0.45                                                    # the blue banner over the arch
    Va, Vb = 1 - 305 / 1024, 1 - 372 / 1024                            # (make_textures.py HALL_BANNERS['daewoo'])
    mb.quad(Pf(hp - 4.6, zb0, 0.03), Pf(hp + 4.6, zb0, 0.03), Pf(hp + 4.6, zb0 + 0.62, 0.03), Pf(hp - 4.6, zb0 + 0.62, 0.03), 'banner_halls',
            uvs=[(0.0, Vb), (1.0, Vb), (1.0, Va), (0.0, Va)])
    for k in range(5):                                                 # horizontal joints of the ashlar face
        z = zP + 0.6 + k * (zT - zP - 0.6) / 5
        if zs - 0.3 < z < zc + 1.2:
            continue
        # (under the arch's springing: the wall either side only, up to the jambs' moulding -- drawn the face's whole
        # width, the two lowest joints ran across the open arch, two thin lines floating before the porch)
        spans = [(0, fa - 0.32), (fa + ow + 0.32, 2 * hp)] if z < zc else [(0, 2 * hp)]
        for sa, sb in spans:
            mb.quad(Pf(sa, z, 0.012), Pf(sb, z, 0.012), Pf(sb, z + 0.03, 0.012), Pf(sa, z + 0.03, 0.012), 'stone_trim')
    parapet(ia, ib, vf, vf + 0.4, zT)                                  # the parapet over the face
    # on top: the planter of dark clipped shrubs (the photos' dark rectangle, 5.5 m by 3.8 m)
    block(uc - 2.75, uc + 2.75, -23.4, -19.6, zT, zT + 0.45, 'stone_trim', top='soil')
    bed(uc - 2.75, uc + 2.75, -23.4, -19.6, zT + 0.45)
    # --- its two sides: the strip along the terrace, the upper flight behind the face's stepped parapet, the landing
    # in the rounded end, the lower flight against the face with its stepped planters before it (the 1997 scans:
    # tools/build_campus.py DAEWOO['podium'] lo / up / planters; reference/고증/3.6.1)
    lo, up, pl = pd['lo'], pd['up'], pd['planters']
    n1, n2 = lo['n'], up['n']
    r1, r2 = (zM - zP) / n1, (zT - zM) / n2
    t1, t2 = lo['tread'], up['tread']
    d1 = lo['d']                                 # the lower flight's first riser, out from the axis
    v_up0, v_up1 = -23.2, -21.3                  # the upper flight's well
    v_lo0, v_lo1 = vf - lo['depth'], vf          # the lower flight, against the face
    v_end = vs                                   # the rounded end's south side
    d_lo = d1 + n1 * t1                          # the head of the lower flight
    for sg in (-1, 1):
        U = lambda d, sg=sg: uc + sg * d         # (d: out from the axis)
        d_in, d_out = up['d'], max(hw - 3.0, d_lo)   # the upper flight runs between them (its head by the axis)
        d_top = d_in + n2 * t2                   # ... its foot, on the landing
        # the strip along the terrace, out to the podium's end (it stopped at the upper flight's foot, 3 m short of
        # the wall beside the podium: an open pit from the terrace down to the forecourt's level), its rail over the
        # well and the landing, and round its end to the wall's planter
        block(U(d_in), U(hw), v_up1, tv0, gnd, zT, top='stone_step')
        walk(*sorted((U(d_in), U(hw))), v_up1, tv0 + 0.15, zT)
        parapet(U(d_in + 0.4), U(hw), v_up1, v_up1 + 0.35, zT)
        parapet(U(hw - 0.35), U(hw), v_up1, tv0 - 2.0, zT)
        for k in range(n2):                                                         # the upper flight, up towards the axis
            da, db = d_in + k * t2, d_in + (k + 1) * t2
            z = zT - (k + 1) * r2
            block(U(da), U(db), v_up0, v_up1, gnd, z, top='stone_step')
        # walked on: one ramp through the treads' nosings, as every other flight has it.  (A flat face on each tread
        # kept the walker's feet under the next riser: stepping over it, the low wall rays met its back and threw the
        # walker forwards, at an angle through the wall beside the flight and into the podium.)
        ramp(U(d_in), zT, U(d_top), zM, v_up0, v_up1)
        if abs(d_top - d_lo) > 0.05:
            block(U(d_top), U(d_lo), v_up0, v_up1, gnd, zM, top='stone_step')
        walk(*sorted((U(min(d_top, d_lo) - 0.1), U(max(d_top, d_lo) + 0.1))), v_up0, v_up1, zM)
        # the face beside the middle block, under the stepped parapet: from the terrace's height by the axis down to the
        # landing's at the end
        steps_ = 4
        for k in range(steps_):
            da, db = d_in + (d_out - d_in) * k / steps_, d_in + (d_out - d_in) * (k + 1) / steps_
            ztop = zT + 1.0 - (zT - zM) * k / (steps_ - 1)
            block(U(da), U(db), vf, v_up0, gnd, ztop - 0.12)
            ua, ub = sorted((U(da), U(db)))
            block(ua - 0.05, ub + 0.05, vf - 0.05, v_up0 + 0.05, ztop - 0.12, ztop, 'stone_trim')
        # the landing in the rounded end: a half round on the podium's end, from the upper flight's foot to the lower one's head
        cv, R = (v_end + v_up1) / 2, (v_up1 - v_end) / 2
        arc = [(U(d_out + R * math.cos(math.radians(a_)) * (hw - d_out) / R), cv + R * math.sin(math.radians(a_))) for a_ in range(-90, 91, 15)]
        pts = [(U(d_lo), v_end)] + arc[1:-1] + [(U(d_lo), v_up1)] if d_out <= d_lo + 1e-6 else \
            [(U(d_lo), v_end)] + arc + [(U(d_lo), v_up1)]
        if sg > 0:
            prism(pts, gnd, zM)
        else:
            prism(pts[::-1], gnd, zM)
        for (ua, va), (ub, vb) in zip(arc, arc[1:]):                               # its low parapet round the end
            c = ((ua + ub) / 2, (va + vb) / 2, zM + 0.45)
            mb.box(c, (math.hypot(ub - ua, vb - va) + 0.05, 0.3, 0.9), 'stone_white', rotz=math.atan2(vb - va, ub - ua),
                   mats={'top': 'stone_trim'}, skip=('bottom',))
        # (the landing's inner part, between the two flights, is solid under the upper flight's foot and the face)
        for k in range(n1):                                                        # the lower flight, up away from the axis
            da, db = d1 + k * t1, d1 + (k + 1) * t1
            z = zP + (k + 1) * r1
            block(U(da), U(db), v_lo0, v_lo1, gnd, z, top='stone_step')
        ramp(U(d1 - t1), zP, U(d_lo - t1), zM, v_lo0, v_lo1)                       # (from a tread before the first riser)
        walk(*sorted((U(d_lo - t1), U(d_lo + 0.1))), v_lo0, v_lo1, zM)
        # the stepped planters before the lower flight (south of it), a round shrub on each (대우관_2024_정면과_상뜰.jpg;
        # the 1997 scans: three square ones and a fourth running on round the end), and a low cheek wall between them
        # and the flight.  (They stood between the flight and the face, the flight at the podium's front.)
        for k in range(pl['n']):
            da, db = pl['d'] + pl['len'] * k, pl['d'] + pl['len'] * (k + 1)
            ztop = zP + 0.9 + (zM - zP) * (k + 0.5) / pl['n']
            block(U(da), U(db), pl['v'][0], pl['v'][1], gnd, ztop, top='soil')
            bed(U(da), U(db), pl['v'][0], pl['v'][1], ztop)
        for k in range(4):
            da, db = d1 + (d_lo - d1) * k / 4, d1 + (d_lo - d1) * (k + 1) / 4
            block(U(da), U(db), pl['v'][1], v_lo0, gnd, zP + 0.9 + (zM - zP) * (k + 1) / 4)
    for sg in (-1, 1):                                                 # globe lamps on the 상뜰 before the tier's planters
        lamp_post(mb, uc + sg * 17.0, vs - 1.6, h=3.4, z=zP - 0.05)


def sang_stone_bank(pts, name='lm_sang_stone_bank', seed=8707):
    """The bank of natural boulders along the 상뜰's west drive (tools/build_campus.py DAEWOO['bank'], Kakao roadview of
    August 2008): grey boulders 0.6 - 1.1 m long right behind the granite kerb, one course where the bank is low and a
    second set back on it where it is higher, and a lawn berm behind at the top, walked on, falling back to the lawn.
    The small clipped shrubs between the boulders are the campus's own round boxwood (build_campus.py
    SANG_BANK_SHRUBS), standing on the berm.  pts: [x, y behind the kerb (the lawn on the left going along), x, y of
    the drive's edge there (the bank's height is over it), height]."""
    rr = random.Random(seed)                     # (its own: the module's rnd keeps the other landmarks' draws)
    mb = MeshBuilder(name)
    P = [Vector((q[0], q[1])) for q in pts]
    ref = [ground_top(q[2], q[3]) for q in pts]
    L = [0.0]
    for a, b in zip(P, P[1:]):
        L.append(L[-1] + (b - a).length)
    TAPER = 1.4

    def ease(s):
        """1 along the bank, down to 0 at either end over TAPER m (the bank comes down to one low course there and its
        berm into the lawn: it ended at its full height in an open sheet of grass)"""
        t = min(1.0, max(0.0, min(s, L[-1] - s) / TAPER))
        return t * t * (3 - 2 * t)

    def seg_at(s):
        s = min(max(s, 0.0), L[-1] - 1e-6)
        k = max(i for i in range(len(L) - 1) if L[i] <= s)
        return k, (s - L[k]) / max(L[k + 1] - L[k], 1e-9)

    def at(s, raw=False):
        """point, left normal, top height at arc length s along the line (raw: the bank's full height at its ends too)"""
        k, f = seg_at(s)
        d = (P[k + 1] - P[k]).normalized()
        top = (ref[k] + pts[k][4]) * (1 - f) + (ref[k + 1] + pts[k + 1][4]) * f
        p = P[k] + (P[k + 1] - P[k]) * f
        if not raw:
            g0 = ground_top(p.x, p.y)
            top = g0 + (top - g0) * ease(s)
        return p, Vector((-d.y, d.x)), top

    def boulder(c, nrm, ln, dp, z0, z1, key):
        """a rough, rounded grey boulder: c its foot's middle, long side along the line (across nrm), flattish on top"""
        yaw = rr.uniform(-0.3, 0.3)
        t0 = Vector((nrm.y, -nrm.x))
        t, nr = t0 * math.cos(yaw) + nrm * math.sin(yaw), nrm * math.cos(yaw) - t0 * math.sin(yaw)
        seg, rings = 10, 4
        jit = [[1 + rr.uniform(-0.2, 0.2) for _ in range(seg)] for _ in range(rings + 1)]
        tilt = rr.uniform(-0.15, 0.15)
        Q = []
        for j in range(rings + 1):
            th = (math.pi / 2) * j / rings                       # foot ring (sunk) -> crown
            row = []
            for i in range(seg):
                ph = 2 * math.pi * i / seg
                r = jit[j][i] * (1.0 if j < rings else 0.0) * (1.0 if j < rings - 1 else 0.8)
                cx, cy = 0.5 * ln * r * math.cos(th) * math.cos(ph), 0.5 * dp * r * math.cos(th) * math.sin(ph)
                cz = z0 + (z1 - z0) * (math.sin(th) ** 0.55) * (1 + 0.08 * (jit[j][(i + 3) % seg] - 1)) + tilt * cx
                p = c + t * cx + nr * cy
                row.append((p.x, p.y, cz))
            Q.append(row)
        for j in range(rings):
            for i in range(seg):
                k = (i + 1) % seg
                mb.face([Q[j][i], Q[j][k], Q[j + 1][k], Q[j + 1][i]], 'stone_boulder', smooth=key)

    n = 0
    s = 0.2
    while s < L[-1] - 0.3:
        ln = rr.uniform(0.6, 1.1)
        p, nrm, top = at(s + ln / 2)
        g = ground_top(p.x, p.y)
        H, H0 = max(0.35, top - g), max(0.35, at(s + ln / 2, raw=True)[2] - g)
        dp = rr.uniform(0.5, 0.8)
        h1 = min(H0 + 0.06, rr.uniform(0.38, 0.58))              # the front course
        boulder(p + nrm * (0.08 + dp / 2), nrm, ln, dp, g - 0.12, g + min(h1, H + 0.06), 'bk%d' % n)
        if H0 > h1 + 0.12:                                       # a second course, set back on it, up to the top
            n += 1                                               # (at the ends a low stone behind the first)
            p2, nrm2, top2 = at(s + ln * rr.uniform(0.3, 0.9))
            z0 = g + h1 * 0.5 - 0.1
            boulder(p2 + nrm2 * (0.45 + dp / 2), nrm2, rr.uniform(0.55, 0.95), dp * 0.9, z0,
                    max(top2 + rr.uniform(-0.04, 0.05), z0 + 0.3), 'bk%d' % n)
        if rr.random() < 0.3:                                    # (the shrubs between them: build_campus.py now; the
            rr.uniform(0.6, 0.95)                                # draws kept, so that the boulders stay as they were)
            rr.uniform(0.22, 0.38)
        n += 1
        s += ln * rr.uniform(0.8, 0.92)
    # the berm behind: one surface over the lawn's side of the line, its height from the nearest point of the line (d
    # off it at s): up from just over the ground behind the front course's faces (d 0.2) over the boulders' backs, a
    # little under the crowns, to the top behind the second (d 1.05), level to 1.3, then down to the lawn in an S over
    # a run that grows with the drop (no steeper than 24 degrees), ending 3 cm under the ground the game draws; at the
    # bank's ends down into the lawn with the boulders.  (From d 0.55 at 0.36 m under the top it left the second
    # course's feet bare, standing stones with dark slits under the berm's front between them)  In the ground's own material
    # ('terrain_drape': the splat's lawn, its blades, the baked sun shadow), so that it meets the lawn with no seam.
    # (It was 'grass', laid only where the lawn 1.7 m back lay 0.3 m under the top: a lighter sheet in pieces, its open
    # ends and far edge standing 0.2 - 0.5 m over the lawn seen from the side, players' notes of 2026-11-30 and 12-01)
    segs = list(zip(P, P[1:]))

    def near(x, y):
        """distance off the line, arc length of its nearest point"""
        best = (1e9, 0.0)
        for k, (a, b) in enumerate(segs):
            ab = b - a
            t = min(1.0, max(0.0, ((x - a.x) * ab.x + (y - a.y) * ab.y) / max(ab.length_squared, 1e-12)))
            dd = math.hypot(x - a.x - ab.x * t, y - a.y - ab.y * t)
            if dd < best[0]:
                best = (dd, L[k] + (L[k + 1] - L[k]) * t)
        return best
    drop = []                                                    # the top over the lawn 1.3 m back, smoothed along
    for k in range(len(P)):
        d = (P[min(k + 1, len(P) - 1)] - P[max(k - 1, 0)]).normalized()
        q = P[k] + Vector((-d.y, d.x)) * 1.3
        drop.append(ref[k] + pts[k][4] - ground_drawn(q.x, q.y))
    drop = [sum(drop[max(0, k - 2):k + 3]) / len(drop[max(0, k - 2):k + 3]) for k in range(len(drop))]

    def run(s):
        k, f = seg_at(s)
        return min(3.8, max(0.9, (drop[k] * (1 - f) + drop[k + 1] * f) / 0.3))

    def zf(x, y):
        d, s = near(x, y)
        p, _, top = at(s)
        g = ground_drawn(x, y)
        if d <= 1.05:
            za = ground_drawn(p.x, p.y) + 0.05
            z = za + (top - za) * (1.0 - (1.0 - max(0.0, d - 0.2) / 0.85) ** 1.5)
        elif d <= 1.3:
            z = top
        else:
            t = min(1.0, (d - 1.3) / run(s))
            w = 1.0 - t * t * (3 - 2 * t)
            z = g + (top - g) * w - 0.03 * (1 - w)
        e = ease(s)
        return g + (z - g) * e - 0.03 * (1 - e)

    def vert(s, o):
        p, nrm, _ = at(s)
        if near(*(p + nrm * o))[0] < o - 0.02:                   # (inside a bend the normals cross: only as far as
            lo, hi = 0.0, o                                      # where another part of the line comes nearer)
            for _ in range(18):
                mid = (lo + hi) / 2
                lo, hi = (lo, mid) if near(*(p + nrm * mid))[0] < mid - 0.02 else (mid, hi)
            o = lo
        q = p + nrm * o
        return (round(q.x, 4), round(q.y, 4), zf(q.x, q.y))

    def ring(s):
        r = run(s)
        return [vert(s, o) for o in [0.2, 0.32, 0.45, 0.6, 0.8, 1.05, 1.3] + [1.3 + r * k / 8 for k in range(1, 9)] + [1.8 + r]]
    K = max(2, int(math.ceil(L[-1] / 0.5)))
    A = ring(0.0)
    nf = 0
    for k in range(K):
        B = ring(L[-1] * (k + 1) / K)
        for i in range(len(A) - 1):
            q = []
            for v in (A[i], B[i], B[i + 1], A[i + 1]):          # (collapsed corners inside a bend: a triangle or none)
                if not q or math.dist(q[-1], v) > 1e-4:
                    q.append(v)
            if len(q) > 1 and math.dist(q[0], q[-1]) < 1e-4:
                q.pop()
            if len(q) < 3 or all(z < ground_drawn(x, y) + 0.005 for x, y, z in q):
                continue                                         # (under the lawn)
            mb.face(q, 'terrain_drape', smooth='bank_berm')
            WALK_FACES.append([tuple(v) for v in q])
            nf += 1
        A = B
    print('상뜰 boulder bank: %d boulders over %.1f m, berm %d faces' % (n, L[-1], nf))
    return mb


def daewoo_rear(mb, P, Le, plinth, floors, fh, Hw, wall):
    """The back of 대우관 (the hall dates from 1996).  Its masses as the roofs of the vertical aerial photos of 1997-07-28
    have them (tools/build_campus.py DAEWOO_BACK; Kakao's base map has the same outline): a tower 13.2 m wide stands 8 m
    out of the back wall, a storey and a half over the parapet; either side of it a block 5.8 m out to the height of
    the parapet, so that the back wall itself shows only in the corners by the wings.  Their faces as Naver's street
    view of 2010-09 and Google's of 2009-11 show them from the road north of the hall: a plain coped parapet, single
    windows in pairs, in the middle of each block a stair glazed from the ground floor to the top in one tall dark
    screen with a plain box over it on the roof, the tower's middle part the highest with a row of vent pipes, a back
    door at its foot onto the floor of the open-air theatre.  P: the back wall, s from its east end."""
    db = CAMPUS['daewoo_back']
    lvf = CAMPUS['daewoo_front']
    S = lambda u: lvf['uc'] + lvf['wi'] - u                  # (daewoo(): the centre block runs wi either side of the axis)
    (tu0, tu1, tv), blocks = db['tower'], db['blocks']
    tc, tw, tp = S((tu0 + tu1) / 2), (tu1 - tu0) / 2, tv - 14.8
    zt = plinth + floors * fh       # top of the window floors
    sw = 1.6                        # half width of the stairs' glazing
    lo = -1.6
    # (the yard lies a storey over the terrace before the hall: the storey at the terrace's level is blind at the back,
    # its top just over the low court)
    p1 = plinth + fh
    for a, b in ((0.0, S(blocks[1][1])), (S(blocks[0][0]), Le)):
        window_grid(mb, P, Le, p1, floors - 1, fh, 3.3, wall, ww=0.42, trim='stone_trim', mull=1, s_start=a, s_end=b)
        flat_wall(mb, P, a, b, plinth, p1, wall)
    flat_wall(mb, P, 0, Le, zt, Hw, wall)
    bar(mb, P, -0.15, Hw + 0.15, Le + 0.15, Hw + 0.15, 0.3, -0.3, 0.12, 'stone_trim', ends=True)   # coping
    for bu0, bu1, bv in blocks:
        a, b, d = S(bu1), S(bu0), bv - 14.8
        B = lambda s, z, dd=0.0, d=d: P(s, z, dd + d)
        c = (a + b) / 2
        window_grid(mb, B, Le, p1, floors - 1, fh, 3.3, wall, ww=0.42, trim='stone_trim', mull=1, s_start=a, s_end=c - sw - 0.7)
        window_grid(mb, B, Le, p1, floors - 1, fh, 3.3, wall, ww=0.42, trim='stone_trim', mull=1, s_start=c + sw + 0.7, s_end=b)
        flat_wall(mb, B, a, c - sw - 0.7, plinth, p1, wall)
        flat_wall(mb, B, c + sw + 0.7, b, plinth, p1, wall)
        hole = (c - sw, c + sw, p1 + 0.9, zt - 0.3)
        wall_holes(mb, B, c - sw - 0.7, c + sw + 0.7, plinth, zt, wall, [hole])
        reveal(mb, B, *hole, 0.25, wall)
        glazing(mb, B, *hole, -0.25, 3, (floors - 1) * 2, 'frame_dark')
        flat_wall(mb, B, a, b, zt, Hw, wall)
        flat_wall(mb, B, a, b, lo, plinth, wall)
        mb.quad(P(a, lo, 0.0), P(a, lo, d), P(a, Hw, d), P(a, Hw, 0.0), wall)             # its sides
        mb.quad(P(b, lo, d), P(b, lo, 0.0), P(b, Hw, 0.0), P(b, Hw, d), wall)
        mb.quad(P(a, Hw, 0.0), P(a, Hw, d), P(b, Hw, d), P(b, Hw, 0.0), 'roof_flat')
        bar(mb, B, a - 0.15, Hw + 0.15, b + 0.15, Hw + 0.15, 0.3, -0.3, 0.12, 'stone_trim', ends=True)
        mb.box(B(c, Hw + 1.3, -1.5), (2 * sw + 1.8, 3.0, 3.6), wall, mats={'top': 'roof_flat'})
        bar(mb, B, c - sw - 0.95, Hw + 3.12, c + sw + 0.95, Hw + 3.12, 0.16, 0.0, 0.1, 'stone_trim', ends=True)
        for s in (a + 1.0, b - 1.0):                                                     # downpipes
            bar(mb, B, s, lo, s, Hw, 0.14, 0.0, 0.14, 'metal_dark')
    # the tower: the flanks to ht1, the middle (|s - tc| < mid) to ht2; its upper part runs back into the roof
    T = lambda s, z, d=0.0: P(s, z, d + tp)
    ht1, ht2, mid = Hw + 3.9, Hw + 5.4, 3.3
    zd = db['stage'] - mb.xf.translation.z if hasattr(mb, 'xf') and mb.xf is not None else 0.9     # the theatre's floor
    for a, b in ((tc - tw, tc - mid), (tc + mid, tc + tw)):
        window_grid(mb, T, Le, p1, floors - 1, fh, b - a, wall, ww=0.3, trim='stone_trim', mull=0, s_start=a, s_end=b)
        flat_wall(mb, T, a, b, zt, ht1, wall)
        flat_wall(mb, T, a, b, lo, p1, wall)
        mb.quad(P(a, ht1, -6.0), P(b, ht1, -6.0), P(b, ht1, tp), P(a, ht1, tp), 'roof_flat')
    window_grid(mb, T, Le, p1 + fh, floors - 2, fh, 3.3, wall, ww=0.55, trim='stone_trim', mull=1,
                s_start=tc - mid, s_end=tc + mid)
    door = (tc - 1.5, tc + 1.5, zd + 0.02, zd + 2.6)           # the back door, at the theatre's floor
    wall_holes(mb, T, tc - mid, tc + mid, lo, p1 + fh, wall, [door])
    reveal(mb, T, *door, 0.4, wall)
    shopfront(mb, T, door[0], door[1], door[2], door[3], -0.4, bays=4, door_h=2.3)
    vestibule(mb, T, door[0] - 0.2, door[1] + 0.2, door[2] + 0.002, door[3] - 0.05, -0.42, 2.0, lights=1)
    flat_wall(mb, T, tc - mid, tc + mid, zt, ht2, wall)
    mb.quad(P(tc - mid, ht2, -6.0), P(tc + mid, ht2, -6.0), P(tc + mid, ht2, tp), P(tc - mid, ht2, tp), 'roof_flat')
    for s0, z1, z0_ in ((tc - tw, ht1, lo), (tc - mid, ht2, ht1)):                  # the sides (east-facing)
        mb.quad(P(s0, z0_, -6.0), P(s0, z0_, tp), P(s0, z1, tp), P(s0, z1, -6.0), wall)
    for s1, z1, z0_ in ((tc + tw, ht1, lo), (tc + mid, ht2, ht1)):                  # (west-facing)
        mb.quad(P(s1, z0_, tp), P(s1, z0_, -6.0), P(s1, z1, -6.0), P(s1, z1, tp), wall)
    for s0, s1, z1 in ((tc - tw, tc + tw, ht1), (tc - mid, tc + mid, ht2)):            # its back, in the roof
        mb.quad(P(s1, Hw - 0.5, -6.0), P(s0, Hw - 0.5, -6.0), P(s0, z1, -6.0), P(s1, z1, -6.0), wall)
    for s in (tc - tw, tc - mid, tc + mid, tc + tw):                                  # strips up the tower
        bar(mb, T, s, lo, s, (ht2 if abs(s - tc) < mid + 0.1 else ht1) + 0.25, 0.45, 0.0, 0.22, wall, ends=True)
    for a, b, z in ((tc - tw - 0.15, tc - mid, ht1), (tc + mid, tc + tw + 0.15, ht1), (tc - mid - 0.15, tc + mid + 0.15, ht2)):
        bar(mb, T, a, z + 0.12, b, z + 0.12, 0.25, -0.2, 0.3, 'stone_trim', ends=True)
    for k in range(5):                                                                # vent pipes
        c = P(tc - 2.0 + k, 0.0, tp - 1.3)
        mb.cylinder((c[0], c[1]), 0.15, ht2, ht2 + 1.6, 'metal', seg=8)
        mb.cylinder((c[0], c[1]), 0.22, ht2 + 1.6, ht2 + 1.75, 'metal', seg=8)


def daewoo_back(mb, z0):
    """The yard behind 대우관 as the vertical aerial photos of 1997-07-28 have it (tools/build_campus.py DAEWOO_BACK,
    reference/고증/3.6.2; Naver street view 2010-09 for what stands up), in the hall's frame (u, v, height over z0):
    the half-round open-air theatre behind the back tower (a paved floor, six stepped seats round its north and east,
    the walk round their top and the landing at the head of the flight from the low court), the planter round its
    west rim, the retaining walls of the upper car park with the mouth of the underground one, the flight, the round
    cooling tower by the upper car park's mouth and the iron fence along the road to 북문.  Returns the upper level's
    deck (world coordinates): the ground's own material over the cells of the 5 m grid the walls' drops pull down."""
    db = CAMPUS['daewoo_back']
    C = Vector(db['c'])
    LOW, ST, TOP = db['low'] - z0, db['stage'] - z0, db['top'] - z0
    lot = lambda v: TOP - 0.1 + 0.0215 * (min(v, 75.0) - 40.0) + 0.04 * max(0.0, v - 75.0)
    gl = local_ground(mb)
    W_ = lambda p: tuple(mb.xf @ Vector(p))
    pol = lambda r, a: (C.x + r * math.cos(math.radians(a)), C.y + r * math.sin(math.radians(a)))
    STONE, STEP, PAVE, CAP = 'stone_granite', 'stone_step', 'granite_light', 'stone_trim'
    rr = random.Random(157)

    def flat(pts, zs, mat, walk=True):
        """a face seen from above; zs: one height or one for each point"""
        zs = zs if hasattr(zs, '__len__') else [zs] * len(pts)
        q = [(p[0], p[1], z) for p, z in zip(pts, zs)]
        ar = sum(q[i][0] * q[(i + 1) % len(q)][1] - q[(i + 1) % len(q)][0] * q[i][1] for i in range(len(q)))
        q = q if ar > 0 else q[::-1]
        mb.face(q, mat)
        if walk:
            WALK_FACES.append([W_(p) for p in q])

    def prism(pts, zb, zt, mat, cap=CAP, top=True):
        """an upright body on a convex outline; zb, zt: a height or one for each corner"""
        n = len(pts)
        zb = zb if hasattr(zb, '__len__') else [zb] * n
        zt = zt if hasattr(zt, '__len__') else [zt] * n
        ar = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n))
        idx = list(range(n)) if ar > 0 else list(range(n))[::-1]
        for a, b in zip(idx, idx[1:] + idx[:1]):
            mb.quad((*pts[a], zb[a]), (*pts[b], zb[b]), (*pts[b], zt[b]), (*pts[a], zt[a]), mat)
        if top:
            mb.face([(*pts[i], zt[i]) for i in idx], cap or mat)

    def wall(a, b, zb, zt, th=0.4, mat=STONE, left=True, cap=CAP):
        """a wall with one face on a -> b and its body to the left of it (or the right); zt: a height or (at a, at b)"""
        a, b = Vector(a), Vector(b)
        d = (b - a).normalized()
        o = Vector((-d.y, d.x)) * (th if left else -th)
        za, zb_ = zt if hasattr(zt, '__len__') else (zt, zt)
        prism([tuple(a), tuple(b), tuple(b + o), tuple(a + o)], zb, [za, zb_, zb_, za], mat, cap)

    def arc_wall(r, a0, a1, zb, zt, th=0.3, mat=STONE, inward=True, step=6.0):
        n = max(1, int(abs(a1 - a0) / step))
        for k in range(n):
            wall(pol(r, a0 + (a1 - a0) * k / n), pol(r, a0 + (a1 - a0) * (k + 1) / n), zb, zt, th, mat, left=(a1 > a0) == inward)

    def sector(r0, r1, a0, a1, z, mat, step=5.0, walk=True):
        n = max(1, int(round(abs(a1 - a0) / step)))
        for k in range(n):
            a, b = a0 + (a1 - a0) * k / n, a0 + (a1 - a0) * (k + 1) / n
            pts = [pol(r0, a), pol(r1, a), pol(r1, b), pol(r0, b)] if r0 > 1e-6 else [tuple(C), pol(r1, a), pol(r1, b)]
            zs = z if not hasattr(z, '__len__') else ([z[0], z[1], z[1], z[0]] if r0 > 1e-6 else [z[0], z[1], z[1]])
            flat(pts, zs, mat, walk)

    # --- the theatre's floor: the half disc before the seats, the paving south of it to the hall's back, the floor
    # west of the seats out to the rim
    (sa0, sa1), (la0, la1, lr), n_t = db['seat_a'], db['landing'], db['tiers']
    r_s, r_t, r_w = db['r_stage'], db['r_seat'], db['r_walk']
    sector(0.0, r_s, 0.0, 180.0, ST, PAVE, step=7.5)
    sector(r_s, r_w, la1, 180.0, ST, PAVE)
    sector(r_s, lr, la0, la1, ST, PAVE)
    x0, x1 = C.x - r_w, C.x + r_w
    for q in ([(x0, 14.8), (x1, 14.8), (x1, C.y), (x0, C.y)], [(0.2, 14.8), (x0, 14.8), (x0, 29.0), (0.2, 28.0)],
              [(x1, 14.8), (48.4, 14.8), (48.4, 20.6), (x1, 20.6)], [(x1, 20.6), (42.6, 20.6), (42.6, 24.5), (x1, 24.5)]):
        flat(q, ST, PAVE)
    # its east end over the areaway behind the east wing, its south-west corner over the low court: low parapets
    for a, b in (((48.4, 20.6), (42.6, 20.6)), ((42.6, 20.6), (42.6, 24.5)), ((42.6, 24.5), (x1, 24.5)), ((x1, 24.5), (x1, C.y)),
                 ((x0, 29.0), (0.2, 28.0))):
        wall(a, b, LOW - 0.4, ST + 0.45, 0.3)
    # --- the seats, the walk round their top
    dr = (r_t - r_s) / n_t
    for k in range(n_t):
        r0, zk, zp = r_s + k * dr, ST + (TOP - ST) * (k + 1) / n_t, ST + (TOP - ST) * k / n_t
        sector(r0, r0 + dr, sa0, sa1, zk, STEP)
        n = int(round((sa1 - sa0) / 5.0))
        for j in range(n):                                              # the riser, towards the floor
            a, b = sa0 + (sa1 - sa0) * j / n, sa0 + (sa1 - sa0) * (j + 1) / n
            mb.quad((*pol(r0, b), zp), (*pol(r0, a), zp), (*pol(r0, a), zk), (*pol(r0, b), zk), STEP)
        mb.quad((*pol(r0, sa0), ST - 0.4), (*pol(r0 + dr, sa0), ST - 0.4), (*pol(r0 + dr, sa0), zk), (*pol(r0, sa0), zk), STONE)   # their east end
        if r0 + dr > lr:                                                # (their west end, against the landing)
            ra = max(r0, lr)
            mb.quad((*pol(ra, sa1), zk), (*pol(r0 + dr, sa1), zk), (*pol(r0 + dr, sa1), TOP), (*pol(ra, sa1), TOP), STONE)
        if r0 < lr:
            rb = min(r0 + dr, lr)
            mb.quad((*pol(rb, sa1), ST), (*pol(r0, sa1), ST), (*pol(r0, sa1), zk), (*pol(rb, sa1), zk), STONE)
    sector(r_t, r_w, sa0, sa1, TOP, PAVE)
    mb.quad((*pol(r_t, sa0), ST - 0.4), (*pol(r_w, sa0), ST - 0.4), (*pol(r_w, sa0), TOP), (*pol(r_t, sa0), TOP), STONE)
    # the walk's rim over the areaway (east of the car park's south wall w4), and that wall
    a4 = math.degrees(math.asin((db['w4'][0][1] - C.y) / r_w))
    arc_wall(r_w, sa0, a4, LOW - 0.4, TOP + 0.9, inward=True)
    wall(pol(r_w, sa0), pol(r_w - 1.4, sa0), LOW - 0.4, TOP + 0.9, 0.3, left=True)       # (the walk's east end)
    # (and down the seats' east end to the floor: a cheek wall, its coping a rail's height over each tier)
    wall(pol(r_s, sa0), pol(r_t, sa0), ST - 0.4, (ST + 0.9, TOP + 0.9), 0.3, left=False)
    (wa, wb) = db['w4']
    wall(wa, wb, LOW - 0.4, lot(wa[1]) + 0.9, 0.4, left=True)
    # (it turns the corner at its east end: the deck's edge there stands 2 - 3 m over the lawn's hollow beside it)
    wall(wb, (wb[0], wb[1] + 8.0), LOW - 0.4, (lot(wb[1]) + 0.9, lot(wb[1] + 8.0) + 0.9), 0.4, left=True)
    # (walked only: a lip round the walk's rim under the upper level's edge.  The walk's chords and the deck's left
    # slits of a centimetre between them, through which the walker's ground ray met the low ground under the deck)
    n = int(round((sa1 - a4) / 3.0))
    for k in range(n):
        a, b = a4 + (sa1 - a4) * k / n, a4 + (sa1 - a4) * (k + 1) / n
        WALK_FACES.append([W_((*pol(r_w - 0.1, a), TOP)), W_((*pol(r_w + 0.3, a), TOP)), W_((*pol(r_w + 0.3, b), TOP)),
                           W_((*pol(r_w - 0.1, b), TOP))])
    # --- the landing west of the seats, at the head of the flight: a square planter on it
    # (the flight from the low court comes up into it at an angle: its top steps lie inside the rim, so the landing's
    # floor is cut along the flight's cheeks and its top riser, and the rim south of the flight has a parapet)
    (fb, ft, fw) = db['stair']
    fT = Vector(ft)
    fd = (fT - Vector(fb)).normalized()
    fn = Vector((-fd.y, fd.x))
    fhw = fw / 2 + 0.3                                                  # (out to the cheeks' outer faces)

    def clip(poly, p0, nrm):
        """the part of a convex outline (u, v) on the side of the line through p0 that nrm points to"""
        out = []
        for a, b in zip(poly, poly[1:] + poly[:1]):
            da, db_ = (Vector(a) - p0).dot(nrm), (Vector(b) - p0).dot(nrm)
            if da >= 0:
                out.append(tuple(a))
            if (da >= 0) != (db_ >= 0):
                t = da / (da - db_)
                out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
        return out
    n_l = max(1, int(round((la1 - la0) / 5.0)))
    for k in range(n_l):
        a, b = la0 + (la1 - la0) * k / n_l, la0 + (la1 - la0) * (k + 1) / n_l
        q = [pol(lr, a), pol(r_w, a), pol(r_w, b), pol(lr, b)]
        below = clip(q, fT, -fd)                                        # (abreast of the flight)
        for piece in (clip(q, fT, fd), clip(below, fT + fn * fhw, fn), clip(below, fT - fn * fhw, -fn)):
            if len(piece) >= 3 and abs(sum(piece[i][0] * piece[(i + 1) % len(piece)][1] - piece[(i + 1) % len(piece)][0] * piece[i][1]
                                           for i in range(len(piece)))) > 0.02:
                flat(piece, TOP, PAVE)
    # (where the south cheek's outer face crosses the rim)
    fo = fT - fn * fhw - C
    fs = -fo.dot(fd) - math.sqrt(max(0.0, fo.dot(fd) ** 2 - (fo.length_squared - r_w ** 2)))
    fa = math.degrees(math.atan2((fo + fd * fs).y, (fo + fd * fs).x))
    arc_wall(r_w, fa, la1, LOW - 0.4, TOP + 0.9, inward=True)
    arc_wall(lr, la0, la1, ST - 0.4, TOP + 0.45, inward=False)
    wall(pol(r_w, la1), pol(lr, la1), ST - 0.4, TOP + 0.45, 0.3, left=True)
    pu, pv = 19.9, 40.8
    for a, b in (((pu - 0.9, pv - 0.9), (pu + 0.9, pv - 0.9)), ((pu + 0.9, pv - 0.9), (pu + 0.9, pv + 0.9)),
                 ((pu + 0.9, pv + 0.9), (pu - 0.9, pv + 0.9)), ((pu - 0.9, pv + 0.9), (pu - 0.9, pv - 0.9))):
        wall(a, b, TOP - 0.05, TOP + 0.4, 0.18, left=True)
    flat([(pu - 0.75, pv - 0.75), (pu + 0.75, pv - 0.75), (pu + 0.75, pv + 0.75), (pu - 0.75, pv + 0.75)], TOP + 0.3, 'soil')
    # --- the floor's west rim: a low parapet, outside it the planter that stands a metre over the low court (the
    # clipped pines and shrubs behind the cars)
    arc_wall(r_w, la1, 187.0, LOW - 0.4, ST + 0.45, inward=True)
    ro = 17.0
    arc_wall(ro, 126.0, 187.0, LOW - 0.4, LOW + 0.95, th=0.25, mat='concrete', inward=True)
    sector(r_w + 0.3, ro - 0.25, 126.0, 187.0, (ST - 0.1, LOW + 0.8), 'soil')
    wall(pol(r_w, 187.0), pol(ro, 187.0), LOW - 0.4, LOW + 0.95, 0.25, mat='concrete')
    # --- the upper car park's west walls: w1 with the mouth of the underground car park, w2 west of its north end
    # with the mound against its other side, w3 down to the head of the flight
    (p0, p1), (v0, v1) = db['w1'], db['portal']
    u1 = p0[0]
    zp = LOW + 2.6
    wall((u1, p1[1]), (u1, v1), LOW - 0.4, (lot(p1[1]) + 0.9, lot(v1) + 0.9), 0.45)
    wall((u1, v0), (u1, p0[1]), LOW - 0.4, (lot(v0) + 0.9, lot(p0[1]) + 0.9), 0.45)
    wall((u1, v1), (u1, v0), zp, (lot(v1) + 0.9, lot(v0) + 0.9), 0.45)
    for va, vb in ((v1, v1 + 0.7), (v0 - 0.7, v0)):                 # rusticated piers either side, a band over the mouth
        prism([(u1 - 0.18, va), (u1 - 0.18, vb), (u1 + 0.05, vb), (u1 + 0.05, va)], LOW - 0.4, zp + 0.75, 'stone_ashlar', cap='stone_ashlar')
    prism([(u1 - 0.18, v0), (u1 - 0.18, v1), (u1 + 0.05, v1), (u1 + 0.05, v0)], zp, zp + 0.75, 'stone_ashlar', cap='stone_ashlar')
    prism([(u1 - 0.22, v0 + 0.5), (u1 - 0.22, v1 - 0.5), (u1 - 0.17, v1 - 0.5), (u1 - 0.17, v0 + 0.5)], zp + 0.12, zp + 0.5, 'paint_white', cap='paint_white')
    # (inside: the way down, dark)
    dep, fall = 6.5, 0.9
    flat([(u1, v0), (u1 + dep, v0), (u1 + dep, v1), (u1, v1)], [LOW, LOW - fall, LOW - fall, LOW], 'asphalt')
    mb.quad((u1, v0, LOW - 0.4), (u1 + dep, v0, LOW - fall - 0.2), (u1 + dep, v0, zp), (u1, v0, zp), 'concrete_dark')
    mb.quad((u1 + dep, v1, LOW - fall - 0.2), (u1, v1, LOW - 0.4), (u1, v1, zp), (u1 + dep, v1, zp), 'concrete_dark')
    mb.quad((u1, v1, zp), (u1, v0, zp), (u1 + dep, v0, zp), (u1 + dep, v1, zp), 'concrete_dark')
    mb.quad((u1 + dep, v0, LOW - fall - 0.2), (u1 + dep, v1, LOW - fall - 0.2), (u1 + dep, v1, zp), (u1 + dep, v0, zp), 'void_black')
    (q0, q1) = db['w2']
    wall(q0, q1, LOW - 0.4, lot(q0[1]) + 0.9, 0.45, left=True)
    (r0_, r1_) = db['w3']
    wall(r0_, r1_, LOW - 0.4, TOP + 0.9, 0.4, left=False)
    lm = (Vector(r0_) + Vector(r1_)) / 2
    ld = (Vector(r1_) - Vector(r0_)).normalized()
    ln = Vector((ld.y, -ld.x))
    prism([tuple(lm - ld * 1.5 + ln * 0.04), tuple(lm + ld * 1.5 + ln * 0.04), tuple(lm + ld * 1.5), tuple(lm - ld * 1.5)],
          LOW + 1.3, LOW + 2.7, 'metal_dark', cap='metal_dark')       # (the louvre in it)
    # boulders at w2's west end, where the mound comes down to the road
    dnw = db.get('deck_nw')              # (the road's side by the low court's first stall: tools/build_campus.py)

    def on_deck(bu, bv):
        """the deck's height at a point of the hall's frame (local z), None off it"""
        w = mb.xf @ Vector((bu, bv, 0.0))
        for f in (dnw['f'] if dnw else []):
            (x0, y0, h0), (x1, y1, h1), (x2, y2, h2) = (dnw['v'][i] for i in f)
            d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
            if abs(d) < 1e-9:
                continue
            a = ((y1 - y2) * (w.x - x2) + (x2 - x1) * (w.y - y2)) / d
            b = ((y2 - y0) * (w.x - x2) + (x0 - x2) * (w.y - y2)) / d
            if a >= -1e-6 and b >= -1e-6 and a + b <= 1 + 1e-6:
                return a * h0 + b * h1 + (1 - a - b) * h2 - mb.xf.translation.z
        return None
    for (bu, bv, ln_, hh) in ((16.2, 61.2, 1.3, 0.8), (15.2, 62.0, 1.1, 0.6), (16.5, 63.0, 1.4, 0.9), (17.8, 63.0, 1.0, 0.7), (14.5, 60.9, 0.9, 0.5),
                              (18.9, 63.6, 1.2, 0.6)):
        g = gl(bu, bv)
        if on_deck(bu, bv) is not None:
            g = max(g, on_deck(bu, bv))
        seg, rings = 9, 3
        jit = [[1 + rr.uniform(-0.2, 0.2) for _ in range(seg)] for _ in range(rings + 1)]
        yaw = rr.uniform(0, 3.1)
        Q = []
        for j in range(rings + 1):
            th = (math.pi / 2) * j / rings
            row = []
            for i in range(seg):
                ph = 2 * math.pi * i / seg + yaw
                r = jit[j][i] * (1.0 if j < rings else 0.0)
                row.append((bu + 0.5 * ln_ * r * math.cos(th) * math.cos(ph), bv + 0.38 * ln_ * r * math.cos(th) * math.sin(ph),
                            g - 0.2 + (hh + 0.2) * (math.sin(th) ** 0.55)))
            Q.append(row)
        for j in range(rings):
            for i in range(seg):
                k = (i + 1) % seg
                mb.face([Q[j][i], Q[j][k], Q[j + 1][k], Q[j + 1][i]], 'stone_boulder', smooth='rock%d' % int(bu * 10))
    # --- the flight from the low court up to the landing: granite steps between cheek walls
    (sb, st_, sw_) = db['stair']
    T_ = Vector(st_)
    d = (T_ - Vector(sb)).normalized()
    nn = Vector((-d.y, d.x))
    n_st, tread = 22, 0.28
    rise = (TOP - LOW) / n_st
    B_ = T_ - d * (n_st * tread)
    hw = sw_ / 2
    for i in range(n_st):
        a, b, z = B_ + d * (i * tread), B_ + d * ((i + 1) * tread), LOW + rise * (i + 1)
        flat([tuple(a - nn * hw), tuple(b - nn * hw), tuple(b + nn * hw), tuple(a + nn * hw)], z, STEP, walk=False)
        mb.quad((*(a + nn * hw), z - rise), (*(a - nn * hw), z - rise), (*(a - nn * hw), z), (*(a + nn * hw), z), STEP)
    # walked on: one ramp through the treads' nosings, from a tread before the first riser to the top one's, and the
    # top tread (through the risers' feet it ran a riser under the treads: the walker's low wall rays, web/src/player.js,
    # met every riser from inside the step and no walker got up it)
    N0, N1 = B_ - d * tread, B_ + d * ((n_st - 1) * tread)
    WALK_FACES.append([W_((*(N0 - nn * hw), LOW)), W_((*(N0 + nn * hw), LOW)), W_((*(N1 + nn * hw), TOP)), W_((*(N1 - nn * hw), TOP))])
    WALK_FACES.append([W_((*(N1 - nn * hw), TOP)), W_((*(N1 + nn * hw), TOP)), W_((*(T_ + nn * hw), TOP)), W_((*(T_ - nn * hw), TOP))])
    for sg in (-1, 1):
        a, b = B_ + nn * (sg * hw), T_ + nn * (sg * hw)
        wall(tuple(a), tuple(b), LOW - 0.4, (LOW + 0.9, TOP + 0.9), 0.3, left=sg > 0)
    # --- the round cooling tower on the lawn east of the upper car park's mouth
    tx, ty = db['tower_c']
    g = gl(tx, ty)
    mb.cylinder((tx, ty), 2.5, g - 0.3, g + 0.35, 'concrete', seg=24)
    mb.cylinder((tx, ty), 2.3, g + 0.35, g + 2.5, 'plastic_grey', seg=24, r1=2.1)
    mb.cylinder((tx, ty), 1.3, g + 2.5, g + 3.1, 'plastic_grey', seg=20, mat_cap='metal_dark')
    # --- the iron fence along the road to 북문, posts every 2.4 m on the ground and pickets between
    pts = [Vector(p) for p in db['fence']]
    for pa, pb in zip(pts, pts[1:]):
        d = pb - pa
        n = max(1, int(d.length / 2.4))
        for k in range(n):
            a = pa + d * (k / n)
            b = pa + d * ((k + 1) / n)
            za, zb = gl(*a) + 0.02, gl(*b) + 0.02
            mb.box((a.x, a.y, za + 0.6), (0.07, 0.07, 1.25), 'metal_dark')
            rz = math.atan2(d.y, d.x)
            for zz in (0.18, 1.08):
                m_ = (a + b) / 2
                mb.box((m_.x, m_.y, (za + zb) / 2 + zz), ((b - a).length, 0.04, 0.05), 'metal_dark', rotz=rz)
            npk = int((b - a).length / 0.16)
            for j in range(1, npk):
                p_ = a + (b - a) * (j / npk)
                zp_ = za + (zb - za) * (j / npk)
                mb.box((p_.x, p_.y, zp_ + 0.63), (0.025, 0.025, 0.9 if j % 2 else 0.72), 'metal_dark', rotz=rz)
        bpt = pts[-1]
        mb.box((bpt.x, bpt.y, gl(*bpt) + 0.62), (0.07, 0.07, 1.25), 'metal_dark')
    # --- the deck
    dk = MeshBuilder('lm_daewoo_deck')
    for deck in (db.get('deck'), db.get('deck_nw')):
        if not deck:
            continue
        V = deck['v']
        for f in deck['f']:
            q = [tuple(V[i]) for i in f]
            dk.face(q, 'terrain_drape')
            WALK_FACES.append(q)
        for ring in deck['rim']:                                   # a skirt under its rim
            for a, b in zip(ring, ring[1:]):
                q = [(a[0], a[1], a[2] - 1.6), (b[0], b[1], b[2] - 1.6), tuple(b), tuple(a)]
                dk.face(q, STONE)
                dk.face(q[::-1], STONE)
    return dk


def daewoo():
    """대우관 (1996): a six-storey hall in white stone, Collegiate Gothic like the old halls but pale
    (reference/대우관_블로그_본관_정면_상뜰.jpg): an H plan whose end pavilions stand forward with tall gables
    towards the round pine garden (상뜰), a long slate roof between them and a raised central entrance bay.
    It stands on a terrace over the 상뜰 with the main door down in the podium in front (daewoo_front); the tower
    door on the terrace is a tall pointed arch of dark glass (reference/대우관_정면_전경.jpg)."""
    b = bld(242897922)
    lv = CAMPUS['daewoo_front']                           # the frame and levels from tools/build_campus.py (DAEWOO)
    # the hall's own frame: OSM's outline is 4 m short on the east and 0.84 degrees off (reference/고증/3.6): the origin,
    # the heading of the front; the axis at u = uc, the wings wi .. wo either side of it
    a, ang = Vector(lv['frame']['o']), lv['frame']['ang']
    t = Vector((math.cos(ang), math.sin(ang)))
    nl = Vector((-t.y, t.x))                              # into the building (north); the front faces -nl
    W = lambda u, v: tuple(a + t * u + nl * v)
    uc, wi, wo = lv['uc'], lv['wi'], lv['wo']
    centre = dict(b, footprint=[W(uc - wi, 0), W(uc + wi, 0), W(uc + wi, 14.8), W(uc - wi, 14.8)])
    # (the front as the photos have it, reference/고증/3.6.5: a low roof behind a coped parapet with four small gablets
    # either side of the tower over four broad windows; the tower a storey over the eaves, plain-headed, the white drum
    # of its lantern at 95.2 m in the 1997 aerial photos)
    out = gothic('daewoo', centre, tuple(-nl), 6, tower_w=9.0, tower_extra=3.9, ivy=0, wings=False, fh=3.6,
                 wall='stone_white', stairs=dict(none=True), door=dict(w=3.0, arch='pointed', spring=2.45, style='modern'),
                 z_floor=lv['floor'], rear=daewoo_rear, dormers=False, pitch=0.3, modern=dict(bay=4.9, ww=0.52, mull=1))
    z0 = out[0].z_base
    zT, zP = lv['terrace'] - z0, lv['plaza'] - z0
    # three steps from the terrace's paving up to the tower door
    stair_flight(out[0], 0, out[0].tower_front, 6.4, 1.2, n=3, mat='stone_step', landing=1.0, tread=0.35, flare=0.4,
                 ground=zT - 1.0, zbot=zT)
    mb = MeshBuilder('lm_daewoo_pavilions')
    mb.xf = local_frame(a.x, a.y, ang, z0)
    v0w, v1w = lv['wing_v']                               # (the wings' two ends: the 1997 aerial photos' roofs)
    # the wings' back gable ends and roofs (reference/고증/3.6 「날개 뒤 끝 박공과 지붕」): the 1996 · 1997 scans unfolded on the
    # ends' plane give four rows of windows (heights a.s.l. below), a light 1.05 m in from each corner and a bay 5.8 m
    # wide standing 0.5 m out of the middle with five narrow lights a row and its own low gable; the slopes carry pairs
    # of roof lights 1.05 and 2.25 m in from the wall line every 3 m (the same in the 1996 - 1999 scans and the 2004
    # photo, so the roof is the one of 1996: grey metal, as in that photo)
    rear = dict(rows=[(za_ - z0, zb_ - z0) for za_, zb_ in ((73.7, 75.7), (77.8, 79.6), (81.6, 83.3), (85.3, 87.0))],
                side=1.05, bay=2.9, proud=0.5, lights=(5, 0.75, 0.5), bay_top=(0.3, 2.1), kneeler=0.9)
    outer_v = (22.75, 19.7, 16.7, 7.8, 4.8, 1.8, -1.2, -4.2)
    inner_v = (22.75, 19.7, 4.85, 1.85, -1.15, -4.2)
    for k_, (ua_, ub_) in enumerate(((uc - wo, uc - wi), (uc + wi, uc + wo))):
        sky = [(side, x, v) for side, vs in ((0, outer_v if k_ == 0 else inner_v), (1, inner_v if k_ == 0 else outer_v))
               for v in vs for x in (1.05, 2.25)]
        gable_hall(mb, ua_, ub_, v0w, v1w, 6, 3.6, 'stone_white', blind=(2,), pitch=0.75, finial=False, oriel=(2, 5),
                   rear=rear, roof='roof_seam_grey', skylights=sky)
    fr = MeshBuilder('lm_daewoo_front')
    fr.xf = local_frame(a.x, a.y, ang, z0)
    daewoo_front(fr, lv, z0)
    bk = MeshBuilder('lm_daewoo_back')
    bk.xf = local_frame(CAMPUS['daewoo_back'].get('o', a)[0], CAMPUS['daewoo_back'].get('o', a)[1], CAMPUS['daewoo_back'].get('ang', ang), z0)
    dk = daewoo_back(bk, z0)
    out += [mb, fr, bk] + ([dk] if dk.faces else [])
    fd = lv.get('deck')                                   # the terrace over the cells its wall's drop pulls down
    if fd:
        tk = MeshBuilder('lm_daewoo_terrace')
        for f in fd['f']:
            q = [tuple(fd['v'][i]) for i in f]
            tk.face(q, 'terrain_drape')
            WALK_FACES.append(q)
        out.append(tk)
    # 상뜰: the round lawn in the middle of the paved circle (tools/build_campus.py SANG); the low pale kerb round it
    # is drawn with every other kerb along the paving's edge (web/src/curbs.js)
    sg = CAMPUS.get('sang')
    if sg:
        cb = MeshBuilder('lm_daewoo_sang_curb')
        (cx, cy), r = sg['c'], sg['r']
        n_ = 40
        # inside it the lawn, a low dome a little under the curb at its edge and some 0.4 m over it in the middle
        # (대우관_2024_정면과_상뜰.jpg), walked on; the tree stands on its crown
        rings, H = 7, 0.4
        edge = [ground_top(cx + r * math.cos(2 * math.pi * k / n_), cy + r * math.sin(2 * math.pi * k / n_)) + 0.1
                for k in range(n_)]
        z_mid = sum(edge) / n_ + H

        def dome(k, j):
            f = j / rings                                   # 0 at the crown .. 1 at the curb
            a = 2 * math.pi * (k % n_) / n_
            z = z_mid + (edge[k % n_] - z_mid) * f ** 2
            return (cx + r * f * math.cos(a), cy + r * f * math.sin(a), z)
        for j in range(rings):
            for k in range(n_):
                q = [dome(k, j), dome(k, j + 1), dome(k + 1, j + 1), dome(k + 1, j)] if j else \
                    [dome(k, 0), dome(k, 1), dome(k + 1, 1)]
                cb.face(q, 'grass', smooth='sang_lawn')
                WALK_FACES.append([tuple(p) for p in q])
        out.append(cb)
    # 상뜰's south flight (issue #39; reference/대우관_정면_전경.jpg): from the end of the broad walk down through the trees
    # to the footway towards 연희관, granite, 5.5 m wide like the walk, steel handrails on low kerbs both sides
    st = lv.get('stair')
    if st:
        out.append(garden_flight(st, wall='stone_granite'))
    if lv.get('bank'):                                   # the boulder bank along the 상뜰's west drive (issue #87)
        out.append(sang_stone_bank(lv['bank']))
    if lv.get('bank_east'):                              # (and along its south bank east of the flight: the 1997 scans)
        out.append(sang_stone_bank(lv['bank_east'], name='lm_sang_stone_bank_e', seed=8708))
    return out


def yeonhui():
    """연희관 (1956): a stone Gothic hall, H plan like 대우관 but in the dark rubble of the old halls, with a central
    tower and ivy over the walls (yonsei.ac.kr building history photo, reference/연희관_*.jpg)."""
    b = bld(245623759)
    yh = CAMPUS.get('yeonhui', {})
    # the plan (tools/build_campus.py YH_HALL: the 1997 vertical aerial photos and Kakao's base map): the frame is OSM's
    # recessed front, the end pavilions 10.4 m wide, 3.4 and 2.8 m out in front of the main block
    hall = yh['hall']
    a, bb = Vector(hall['a']), Vector(hall['b'])
    t = (bb - a).normalized()
    nl = Vector((-t.y, t.x))
    ang = math.atan2(t.y, t.x)
    W = lambda u, v: tuple(a + t * u + nl * v)
    hm, hw, he = hall['main'], hall['west'], hall['east']
    centre = dict(b, footprint=[W(hm[0] + 0.4, 0), W(hm[1] - 0.4, 0), W(hm[1] - 0.4, 14.2), W(hm[0] + 0.4, 14.2)])
    # the door 2.55 m over the road before it (tools/build_campus.py YEONHUI): seventeen risers of 0.15 in one flight,
    # no landing, down to the road between rubble side walls with pale copings (Kakao roadview from the road, 2026)
    # Heights from reference/연희관_정면_2023.jpg seen through the compare/yeonhui camera (fitted to the forecourt and
    # the threshold), checked against the ratios in reference/학교연혁_연희관.jpg (reference/고증.md 3.5): three storeys
    # of 3.95 m over the half-sunk basement (window rows 1.4 - 3.7, 5.1 - 7.5, 8.9 - 11.3 m over the threshold, the
    # cornice 12.6 m) under the roof; the tower 10.5 m across its corner turrets, a fourth light over the cornice,
    # its battlements 20.6 m up; the end pavilions' storeys level with the hall's, their gables' apex 18.3 m up
    out = gothic('yeonhui', centre, tuple(-nl), 3, tower_w=10.5, tower_extra=7.3, ivy=0.85, wings=False, fh=3.95,
                 stairs=dict(width=4.8, wl=5.6, split=99, maxrise=0.152), door=dict(w=3.3, style='four'),
                 z_floor=yh.get('floor'), tower_floors=4)
    mb = MeshBuilder('lm_yeonhui_pavilions')
    iv = MeshBuilder('lm_yeonhui_pavilions_ivy')
    mb.xf = iv.xf = local_frame(a.x, a.y, ang, out[0].z_base)
    # (the gables' apex 18.3 m over the threshold, 5.67 m over their eaves, as the 2023 photo has them: on the 10.4 m
    # fronts that is a pitch of 1.09, the photo's 1.1 and the aerial photos' 1.05; on OSM's 14.1 and 11.7 m fronts it
    # had to be 0.81 and 0.97)
    for (u0, u1, v0, v1), seed in ((hw, 3), (he, 9)):
        gable_hall(mb, u0, u1, v0, v1, 3, 3.95, 'stone_rubble', pitch=round(5.67 / ((u1 - u0) / 2), 2), plinth=1.3, iv=iv,
                   ivy=0.85, seed=seed, gothic_trim=True)
    return out + [mb, iv] + yeonhui_garden(yh)


def garden_flight(f, wall='stone_rubble', mat='stone_step', apron=True, wall_ends=(), bank=False):
    """An outdoor flight between two levels of the ground, laid out by tools/build_campus.py (flight_at): from the
    middle of its upper edge f['top'] it goes down along f['down'] -- a short landing, then f['n'] risers of granite
    treads on a solid core -- to the ground at its foot.  f['cheek'] > 0: side walls of the wall's stone with a pale
    coping that follow the flight, square capped posts at both ends; f['rails']: steel handrails on posts along both
    sides (on the side walls when there are any).  f['head']: how far the side walls run on past the top (1.2 m);
    apron=False: no paved apron round the head (a flight that rises onto a built landing).  bank: the flight goes down
    a bank from the road's edge, the ground falling away beside its cheeks: the apron outside them only from the
    cheeks' head on, over the road.  wall_ends: the ends (x, y)
    of a retaining wall the flight goes down through: a plain side runs out to the wall's end beside its foot."""
    mb = MeshBuilder('lm_flight_' + f['name'])
    d = Vector(f['down']).normalized()
    mb.xf = local_frame(f['top'][0], f['top'][1], math.atan2(d.x, -d.y), 0.0)
    zt, zf, n, w = f['z_top'], f['z_foot'], f['n'], f['width']
    lnd, tr = f['landing'], f['tread']
    # the drawn ground at the head must not stand over the landing: there the 5 m grid's triangles are pulled up by
    # a node out on the drive, and the one-riser ways in from the drives along 교육관 and 성암관 lay under 0.1 -
    # 0.35 m of it, the drive running on over them.  Raise the whole flight to the drive (its foot then a little over
    # the ground).  (Lower down, where a sloping walk at the foot buries the ends of the last treads, it stays.)
    gl0 = local_ground(mb)
    lift = max(gl0(x_, y_) + 0.02 - zt for x_ in (-w / 2, -w / 4, 0.0, w / 4, w / 2) for y_ in (0.0, -lnd))
    if lift > 0.05:
        print('garden flight %s raised %.2f m over the drawn ground' % (f['name'], lift))
        zt, zf = zt + lift, zf + lift
    gnd = zf - 1.6
    stair_flight(mb, 0.0, 0.0, w, zt, n=n, mat=mat, landing=lnd, tread=tr, flare=0.0, ground=gnd, zbot=zf,
                 cheek=0.0)
    y_foot = -lnd - n * tr
    ct = f.get('cheek', 0.0)
    hw = w / 2
    rise = (zt - zf) / n
    # a paved apron round the head: the 5 m terrain grid cannot hold a level edge there, so it sags up to a metre
    # under the landing; the apron runs from the landing out over it to meet the ground (and is walked on)
    gl = local_ground(mb)
    hx, L, K = hw + ct + 1.6, 3.4, 10

    def apron_z(x, y):
        dx = max(0.0, abs(x) - (hw + ct))
        dy = max(0.0, y - 1.2)
        return min(zt, max(gl(x, y) + 0.03, zt - 0.32 * math.hypot(dx, dy)))
    xs = [-hx + 2 * hx * i / K for i in range(K + 1)]
    ys = [-lnd - 0.2 + (1.2 + L + lnd + 0.2) * j / 6 for j in range(7)]
    W_ = lambda lx, ly, lz: tuple(mb.xf @ Vector((lx, ly, lz)))
    for i in range(K if apron else 0):
        for j in range(6):
            (xa, xb), (ya, yb) = (xs[i], xs[i + 1]), (ys[j], ys[j + 1])
            if abs((xa + xb) / 2) < hw + ct:
                if yb <= 1.2:
                    continue                                   # (the landing itself)
                # (behind it from the landing block's back edge on: a row that began past it left a strip there where
                # the ground sagged under the block's top and its back face stopped the walker -- 상뜰's south flight)
                ya = max(ya, 1.15)
            elif bank:
                # (beside the cheeks the bank falls from the road's edge: there the apron stood 1.1 - 1.5 m over the
                # lawn a metre down, a slab hanging out over the bank -- 연희관's north flight, walkers fell off its edge)
                ya = max(ya, f.get('head', 1.2))
                if yb <= ya:
                    continue
            q = [(xa, ya, apron_z(xa, ya)), (xb, ya, apron_z(xb, ya)), (xb, yb, apron_z(xb, yb)), (xa, yb, apron_z(xa, yb))]
            if all(z - gl(x, y) < 0.06 for x, y, z in q):
                continue                                       # (already on the ground: the terrain does)
            mb.face(q, 'pavers')
            WALK_FACES.append([W_(*p) for p in q])
    if ct and f.get('plain'):
        # f['plain']: sides of the wall's own rubble, no coping, no posts (연희관's south flight, set in a gap of the
        # retaining wall along 한경길: tools/build_campus.py YEONHUI['wall']): flush with the wall's top
        # (f['wall_h'] over the foot) at the bottom, then just over the nosings up to the head
        wh = f.get('wall_h', 0.75)
        prof = [(1.2, zt + 0.06), (-lnd, zt + 0.06)]
        for k in range(1, 11):                             # (the nosing line, down the flight; y decreasing)
            y_ = -lnd + (y_foot + 0.05 + lnd) * k / 10
            z_nos = zt - (zt - (zf + rise)) * k / 10
            prof.append((y_, max(z_nos + 0.06, zf + wh)))
        prof.append((y_foot - 0.25, zf + wh))
        # (out to the retaining wall's end beside the foot, where there is one within 1.5 m: a slot 0.35 - 0.6 m wide
        # between the side and the wall's end, its bed and the boxwood on it, went down to the road's level)
        inv = mb.xf.inverted()
        out_ = {-1: ct, 1: ct}
        for e in wall_ends:
            q = inv @ Vector((e[0], e[1], mb.xf.translation.z))
            sg_ = 1 if q.x > 0 else -1
            if abs(q.y - y_foot) < 1.5 and 0.0 < abs(q.x) - hw - ct < 1.5:
                out_[sg_] = max(out_[sg_], abs(q.x) - hw + 0.05)
        for sg in (-1, 1):
            x0, x1 = sorted((sg * hw, sg * (hw + out_[sg])))
            sloped_wall(mb, x0, x1, prof, gnd, wall, cap=wall, ct=0.02)
            # its top is walked on: it lies between the flight's walk face and the apron's, and a walker stepping
            # sideways off the flight sank through the visible top to the terrain 1.1 - 1.5 m under it
            for (ya, za), (yb, zb) in zip(prof, prof[1:]):
                WALK_FACES.append([W_(x0, yb, zb), W_(x1, yb, zb), W_(x1, ya, za), W_(x0, ya, za)])
    elif ct:
        hc = 0.55 if not f.get('rails') else 0.18          # (a kerb under handrails, a low wall otherwise)
        head = f.get('head', 1.2)
        for sg in (-1, 1):
            x0, x1 = sorted((sg * hw, sg * (hw + ct)))
            sloped_wall(mb, x0, x1, [(head, zt + hc), (-lnd, zt + hc), (y_foot + 0.05, zf + rise + hc - 0.05),
                                     (y_foot - 0.25, zf + hc - 0.05)], gnd, wall)
            if not f.get('rails'):
                pedestal(mb, sg * (hw + ct / 2), head - 0.2, zt + hc + 0.3, gnd, wall, w=ct + 0.2)
                pedestal(mb, sg * (hw + ct / 2), y_foot - 0.1, zf + hc + 0.25, gnd, wall, w=ct + 0.2)
    if f.get('rails'):
        xr = hw + (ct / 2 if ct else -0.12)
        ya, yb = 1.0, y_foot - 0.15

        def zr(y):                                         # the nosing line (and the kerb on top of the walls)
            if y >= -lnd:
                return zt + (0.18 if ct else 0.0)
            return zt - (-lnd - y) / (n * tr) * (zt - zf) + (0.18 if ct else 0.0)
        for sg in (-1, 1):
            x = sg * xr
            npost = max(2, int(round((ya - yb) / 1.6)) + 1)
            ys = [ya + (yb - ya) * k / (npost - 1) for k in range(npost)]
            for y in ys:
                rod(mb, (x, y, zr(y) - 0.05), (x, y, zr(y) + 0.95), 0.025, 'metal_dark', seg=6)
            knots = [ya, -lnd, yb]
            for y0, y1 in zip(knots, knots[1:]):
                rod(mb, (x, y0, zr(y0) + 0.95), (x, y1, zr(y1) + 0.95), 0.03, 'metal_dark', seg=6)
                rod(mb, (x, y0, zr(y0) + 0.45), (x, y1, zr(y1) + 0.45), 0.015, 'metal_dark', seg=6)
    return mb


def way_in_flight(f, mat='concrete', wall='stone_rubble'):
    """A way in from a drive at the drive's edge (연희관 정원's west and east, from the drives along 교육관 and 성암관;
    Kakao roadview 2008-08 2381720 · 2381722; reference/고증/3.5.1 「서 · 동 길목」): a concrete landing at the kerb's
    height between two short, low rubble cheeks running from the kerb into the garden, then one step down to the
    garden's walk -- the landing's own front face.  A flat pale coping on each cheek and a flat block at both ends
    of it a hand higher.  The landing runs along the drive's grade across the way in (the drive climbs 4 - 5 % along
    its kerb here) and the cheeks with it.  f as garden_flight's (f['head']: how far the landing runs on past the top,
    into the kerb's line, 0.1 m).  (Before: a level garden_flight of one riser -- the landing 0.2 m over the drive at
    its downhill end, and its flush foot tread, level too, stood over the sloping paving at one end and went under it
    at the other: 2026-12-10 note at the west one.)"""
    mb = MeshBuilder('lm_flight_' + f['name'])
    d = Vector(f['down']).normalized()
    mb.xf = local_frame(f['top'][0], f['top'][1], math.atan2(d.x, -d.y), 0.0)
    zt, zf, w, lnd = f['z_top'], f['z_foot'], f['width'], f['landing']
    hw, ct, head = w / 2, f.get('cheek', 0.35), f.get('head', 0.1)
    W_ = lambda lx, ly, lz: tuple(mb.xf @ Vector((lx, ly, lz)))
    gd = lambda lx, ly: (lambda p: ground_drawn(p.x, p.y))(mb.xf @ Vector((lx, ly, 0.0)))
    # the grade across: one slope fitted to the drawn ground along the drive just past the head and along the garden's
    # walk just before the step (each line its own level)
    xs = [-hw - ct + (w + 2 * ct) * k / 10 for k in range(11)]
    sxy = sxx = 0.0
    for y_ in (head + 0.4, -lnd - 0.4):
        g_ = [gd(x_, y_) for x_ in xs]
        m_ = sum(g_) / len(g_)
        sxy += sum(x_ * (z_ - m_) for x_, z_ in zip(xs, g_))
        sxx += sum(x_ * x_ for x_ in xs)
    s = max(-0.08, min(0.08, sxy / sxx))
    lz = lambda x: zt + s * x                                # (the landing's top, its middle at the laid-out z_top)
    # never under the drawn ground at its head or front (with ground_top, which a stone must clear)
    lift = max(ground_top(*W_(x_, y_, 0.0)[:2]) + 0.02 - lz(x_) for x_ in (-hw, -hw / 2, 0.0, hw / 2, hw)
               for y_ in (head - 0.05, -lnd))
    if lift > 0.0:
        print('way in %s raised %.2f m over the drawn ground' % (f['name'], lift))
        zt, zf = zt + lift, zf + lift
    gnd = zf - 1.6
    print('way in %s: grade %.3f, step at the front %s' % (f['name'], s, ' '.join(
        '%.2f' % (lz(x_) - gd(x_, -lnd - 0.15)) for x_ in (-hw, 0.0, hw))))
    # the landing: a solid block, its top on the grade (a box's corners, the top ones raised)
    y0, y1 = -lnd, head
    v = [(-hw, y0, gnd), (hw, y0, gnd), (hw, y1, gnd), (-hw, y1, gnd),
         (-hw, y0, lz(-hw)), (hw, y0, lz(hw)), (hw, y1, lz(hw)), (-hw, y1, lz(-hw))]
    for side in ([4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]):
        mb.face([v[i] for i in side], mat)
    WALK_FACES.append([W_(-hw, head - 0.05, lz(-hw)), W_(hw, head - 0.05, lz(hw)), W_(hw, -lnd, lz(hw)),
                       W_(-hw, -lnd, lz(-hw))])
    ye = -lnd - 0.3                                          # (down the step: a short ramp to the walk)
    WALK_FACES.append([W_(-hw, -lnd, lz(-hw)), W_(hw, -lnd, lz(hw)), W_(hw, ye, gd(hw, ye)), W_(-hw, ye, gd(-hw, ye))])
    # the cheeks: from the kerb on past the step, 1.7 m at least, knee-high over the landing, each level along its run
    hc = 0.45
    y_in = min(-lnd - 0.3, -1.6)
    for sg in (-1, 1):
        x0, x1 = sorted((sg * hw, sg * (hw + ct)))
        zc = lz(sg * (hw + ct / 2)) + hc
        sloped_wall(mb, x0, x1, [(head, zc), (y_in, zc)], gnd, wall, ct=0.1)
        for yb in (head - 0.2, y_in + 0.2):
            mb.box((sg * (hw + ct / 2), yb, zc + 0.07), (ct + 0.1, 0.4, 0.14), 'stone_trim', skip=('bottom',))
    note_entrance(mb, hw + 0.6, 1.2, -lnd - 0.3 - 1.0)       # (the zone stair_flight recorded for it)
    return mb


def yeonhui_garden(yh):
    """연희관 앞 정원 (tools/build_campus.py YEONHUI): the walled flights into the garden -- the broad one down the
    bank from the road before 연희관, the one up from 한경길 behind 언더우드관 (through a gap in the retaining wall,
    plain rubble sides), the one-step ways in from the drives along 교육관 and 성암관 -- the low concrete drum of the
    round planter in the middle, its clipped yew planted in it (shrubs), the forecourt's slabs, the rubble retaining
    wall along 한경길 (yeonhui_wall) and the lamp at the south flight's head."""
    ends = [tuple(r[k][:2]) for r in yh.get('wall', []) for k in (0, -1)]
    # (the ways in from the two side drives: their head is the drive's edge, the drive the ground before it)
    out = [way_in_flight(f) if f['name'] in ('west', 'east') else
           garden_flight(f, wall_ends=ends, bank=f['name'] == 'north') for f in yh.get('flights', [])]
    pl = yh.get('planter')
    if pl:
        mb = MeshBuilder('lm_yeonhui_planter')
        (cx, cy), r, h = pl['c'], pl['r'], pl['h']
        zs = [ground_top(cx + r * math.cos(a), cy + r * math.sin(a)) for a in [k * math.pi / 8 for k in range(16)]]
        z0, z1 = min(zs) - 0.3, max(zs) + h
        mb.cylinder((cx, cy), r, z0, z1, 'concrete', seg=40, cap_top=False)
        ring = [(cx + r * math.cos(2 * math.pi * k / 40), cy + r * math.sin(2 * math.pi * k / 40)) for k in range(41)]
        rin = [(cx + (r - 0.22) * math.cos(2 * math.pi * k / 40), cy + (r - 0.22) * math.sin(2 * math.pi * k / 40)) for k in range(41)]
        for k in range(40):                                                    # its flat top and the rim's inner face
            mb.quad((*ring[k], z1), (*ring[k + 1], z1), (*rin[k + 1], z1), (*rin[k], z1), 'stone_trim')
            mb.quad((*rin[k], z1), (*rin[k + 1], z1), (*rin[k + 1], z1 - 0.12), (*rin[k], z1 - 0.12), 'concrete')
        mb.face([(x, y, z1 - 0.12) for x, y in rin[:-1]], 'soil')
        out.append(mb)
    fc = yh.get('forecourt')
    if fc:
        out.append(yeonhui_forecourt(fc))
    if yh.get('wall'):
        out.append(yeonhui_wall(yh['wall']))
    if yh.get('lamp'):
        mb = MeshBuilder('lm_yeonhui_lamp')
        _yh_lamp_globe(mb, *yh['lamp'], ground_top(*yh['lamp']))
        out.append(mb)
    return out


def yeonhui_wall(runs, t=0.4, bed=1.8, back=2.8):
    """The rubble retaining wall under 연희관 앞 정원's south edge (tools/build_campus.py YEONHUI['wall']: runs of
    [x, y, z at the foot, z at the top] along its face): uncoursed rubble from below the road up to its top, no coping;
    behind it a soil bed level with its top (bed m deep, the boxwood mounds stand on it: walked on), sloping on back
    to the lawn by `back` m.  The face looks away from the garden (towards 한경길 and the two drives)."""
    mb = MeshBuilder('lm_yeonhui_wall')
    gc = Vector(CAMPUS['yeonhui']['planter']['c'])
    for run in runs:
        P = [Vector((p[0], p[1])) for p in run]
        N = []
        for i in range(len(P)):
            tg = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
            nv = Vector((-tg.y, tg.x))
            N.append(nv if nv.dot(gc - P[i]) > 0 else -nv)       # (into the garden)
        zt = [max(p[3], ground_top(*(P[i] + N[i] * 0.2)) + 0.02) for i, p in enumerate(run)]
        gnd = [min(p[2], ground(*(P[i] - N[i] * 0.3))) - 0.6 for i, p in enumerate(run)]
        rows = []                                              # (depth into the garden, z) at each vertex
        for i in range(len(P)):
            zb = ground_top(*(P[i] + N[i] * back)) + 0.02           # (on the lawn)
            rows.append([(0.0, zt[i]), (t, zt[i]), (bed, max(zt[i], ground_top(*(P[i] + N[i] * bed)) + 0.02)), (back, zb)])
        for i in range(len(P) - 1):
            a, b = P[i], P[i + 1]
            out_n = -(N[i] + N[i + 1]).normalized()
            oface(mb, [(*a, gnd[i]), (*b, gnd[i + 1]), (*b, zt[i + 1]), (*a, zt[i])], 'stone_rubble', (*out_n, 0))
            for k in range(3):
                (da, za), (db, zb_) = rows[i][k], rows[i][k + 1]
                (dc, zc), (dd, zd) = rows[i + 1][k], rows[i + 1][k + 1]
                q = [(*(a + N[i] * da), za), (*(b + N[i + 1] * dc), zc), (*(b + N[i + 1] * dd), zd), (*(a + N[i] * db), zb_)]
                oface(mb, q, 'stone_rubble' if k == 0 else 'soil', (0, 0, 1))
                if k > 0:
                    WALK_FACES.append([tuple(v) for v in q])
        for i, sg in ((0, 1), (len(P) - 1, -1)):               # the two ends: the wall's own rubble across it
            tg = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized() * sg
            a, b = P[i], P[i] + N[i] * t
            oface(mb, [(*a, gnd[i]), (*b, gnd[i]), (*b, zt[i]), (*a, zt[i])], 'stone_rubble', (*(-tg), 0))
    return mb


def _yh_lamp_globe(mb, x, y, z):
    """the single-globe lamp at the head of 연희관 앞 정원's south flight (2008 roadview): a dark post on a low square
    foot, a collar under the head, one white globe about 4.3 m up"""
    mb.box((x, y, z + 0.2), (0.42, 0.42, 0.5), 'metal_dark')
    mb.cylinder((x, y), 0.1, z + 0.45, z + 3.95, 'metal_dark', seg=10, r1=0.06)
    mb.cylinder((x, y), 0.14, z + 0.45, z + 1.1, 'metal_dark', seg=10, r1=0.1)
    mb.cylinder((x, y), 0.09, z + 3.9, z + 4.02, 'metal_dark', seg=10)
    mb.sphere((x, y, z + 4.25), 0.25, 'globe', seg=14, rings=10)
    mb.sphere((x, y, z + 4.52), 0.05, 'metal_dark', seg=8, rings=6)


def yeonhui_forecourt(fc):
    """The forecourt at the head of the south flight (tools/build_campus.py YEONHUI['forecourt'];
    reference/연희관_정면_2023.jpg): old concrete slabs a little over the terrain's paving, dark joints radiating from a
    point between the tips of the two south beds (and the walk's centre joint on north), and across the head of the
    flight a drain of perforated concrete blocks, two rows of oval holes each."""
    from mathutils.geometry import tessellate_polygon
    mb = MeshBuilder('lm_yeonhui_forecourt')
    poly = [Vector(p) for p in fc['poly']]
    for tri in tessellate_polygon([[p for p in poly]]):
        mb.face([tuple(poly[i]) for i in tri[::-1]] if _area2([poly[i] for i in tri]) < 0 else [tuple(poly[i]) for i in tri],
                'concrete_dark')

    def strip(a, b, w, z_up, mat):
        a, b = Vector(a), Vector(b)
        d = (b - a).xy
        if d.length < 1e-3:
            return
        o = Vector((-d.y, d.x)).normalized() * (w / 2)
        mb.face([(a.x - o.x, a.y - o.y, a.z + z_up), (b.x - o.x, b.y - o.y, b.z + z_up),
                 (b.x + o.x, b.y + o.y, b.z + z_up), (a.x + o.x, a.y + o.y, a.z + z_up)], mat)
    for ray in fc['rays']:
        for a, b in zip(ray, ray[1:]):
            strip(a, b, 0.035, 0.004, 'asphalt')
    # the drain: blocks 0.6 m long and 0.42 m across, a little proud of the slabs, two rows of six holes each
    a, b = Vector(fc['drain'][0]), Vector(fc['drain'][1])
    L = (b - a).xy.length
    t = (b - a).normalized()
    t2 = Vector((t.x, t.y, 0.0)).normalized()
    o = Vector((-t2.y, t2.x, 0.0))
    nb = max(1, int(L / 0.62))
    bl = L / nb
    for k in range(nb):
        p0 = a + t * (k * bl + 0.01)
        p1 = a + t * ((k + 1) * bl - 0.01)
        q = [p0 - o * 0.21, p1 - o * 0.21, p1 + o * 0.21, p0 + o * 0.21]
        mb.face([(v.x, v.y, v.z + 0.015) for v in q], 'concrete_dark')
        for r in (-0.095, 0.095):
            for j in range(6):
                c = p0 + (p1 - p0) * ((j + 0.5) / 6) + o * r
                hx, hy = t2 * 0.035, o * 0.06
                h = [c - hx - hy, c + hx - hy, c + hx + hy, c - hx + hy]
                mb.face([(v.x, v.y, v.z + 0.019) for v in h], 'metal_dark')
    return mb


def _area2(pts):
    """twice the signed area of a polygon's xy (anticlockwise > 0)"""
    return sum(p.x * q.y - q.x * p.y for p, q in zip(pts, pts[1:] + pts[:1]))


def uw_slab(mb, corners, gnd, top, side, walk=False):
    """A solid block standing on the ground: corners [(x, y, z) x 4] of its top, anticlockwise seen from above, straight
    sides down to gnd.  walk: its top is walked on (and the shrubs planted on it stand on it)."""
    corners = list(corners)
    oface(mb, corners, top, (0, 0, 1))
    for a, b in zip(corners, corners[1:] + corners[:1]):
        oface(mb, [(a[0], a[1], gnd), (b[0], b[1], gnd), (b[0], b[1], b[2]), (a[0], a[1], a[2])], side, (b[1] - a[1], a[0] - b[0], 0))
    if walk:
        WALK_FACES.append([tuple(mb.xf @ Vector(c)) for c in corners])


def uw_wall(mb, p0, p1, ztop, gnd, gl, t=0.4, wall='stone_rubble', cap='stone_trim', clear=0.2, n=8):
    """A straight rubble wall t thick from p0 to p1 (x, y), coped with pale stone, its top at ztop(f) (f = 0 .. 1 along
    it) but never less than `clear` over the ground beside it (the 5 m terrain grid can stand a bank above the line
    the wall was drawn to)."""
    p0, p1 = Vector((*p0, 0)), Vector((*p1, 0))
    d = (p1 - p0).normalized()
    o = Vector((-d.y, d.x, 0)) * (t / 2)
    zs = []
    for k in range(n + 1):
        f = k / n
        q = p0.lerp(p1, f)
        zs.append(max(ztop(f), max(gl(*(q + o * 1.6).xy), gl(*(q - o * 1.6).xy), gl(*q.xy)) + clear))
    for k in range(n):
        a, b = p0.lerp(p1, k / n), p0.lerp(p1, (k + 1) / n)
        za, zb = zs[k], zs[k + 1]
        body = [(*(a - o).xy, za - 0.14), (*(b - o).xy, zb - 0.14), (*(b + o).xy, zb - 0.14), (*(a + o).xy, za - 0.14)]
        if (b - a).cross(o).z < 0:
            body = body[::-1]
        uw_slab(mb, body, gnd, wall, wall)
        o2 = o * (1 + 0.1 / t)
        capq = [(*(a - o2).xy, za), (*(b - o2).xy, zb), (*(b + o2).xy, zb), (*(a + o2).xy, za)]
        if (b - a).cross(o).z < 0:
            capq = capq[::-1]
        uw_slab(mb, capq, min(za, zb) - 0.16, cap, cap)


def uw_tablet(mb, cx, cy, cz, slope, hw, hh, th=0.12, tip=14.0):
    """A stone tablet lying on a lawn that rises along +y at `slope` (rad), tipped up a little more (tip degrees)."""
    tilt = slope + math.radians(tip)
    ey, ez = Vector((0, math.cos(tilt), math.sin(tilt))), Vector((0, -math.sin(tilt), math.cos(tilt)))
    C = Vector((cx, cy, cz))
    corner = lambda sx, sy, sz: tuple(C + Vector((sx * hw, 0, 0)) + ey * (sy * hh) + ez * (sz * th))
    for sz in (1, -1):
        oface(mb, [corner(-1, -1, sz), corner(1, -1, sz), corner(1, 1, sz), corner(-1, 1, sz)], 'stone_marker', tuple(ez * sz))
    for (a_, b_) in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))):
        q = [corner(a_[0], a_[1], -1), corner(b_[0], b_[1], -1), corner(b_[0], b_[1], 1), corner(a_[0], a_[1], 1)]
        oface(mb, q, 'stone_marker', tuple(Vector((a_[0] + b_[0], 0, 0)) + ey * (a_[1] + b_[1])))


def uw_block(mb, quad, gnd, top, side, walk=False, step=0.8):
    """Like uw_slab, but the top (a planar quad [(x, y, z) x 4], anticlockwise from above) cut into cells about `step`
    across, so that the baked occlusion of its walled edges does not spread over the whole of a broad landing."""
    q = [Vector(c) for c in quad]
    nu = max(1, int(math.ceil(max((q[1] - q[0]).length, (q[2] - q[3]).length) / step)))
    nv = max(1, int(math.ceil(max((q[3] - q[0]).length, (q[2] - q[1]).length) / step)))
    P = lambda i, j: tuple(q[0].lerp(q[1], i / nu).lerp(q[3].lerp(q[2], i / nu), j / nv))
    for i in range(nu):
        for j in range(nv):
            c = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]
            oface(mb, c, top, (0, 0, 1))
            if walk:
                WALK_FACES.append([tuple(mb.xf @ Vector(v)) for v in c])
    for a, b in zip(quad, quad[1:] + quad[:1]):
        oface(mb, [(a[0], a[1], gnd), (b[0], b[1], gnd), (b[0], b[1], b[2]), (a[0], a[1], a[2])], side, (b[1] - a[1], a[0] - b[0], 0))


def underwood_steps():
    """백양로 끝 계단 (tools/build_campus.py UW_STEPS; 2003_봄_언더우드관정원_남쪽계단_벚나무.jpg, Kakao roadview 2010 -
    2026): from the 삼거리 at the end of 백양로 up the bank to the square before 언더우드관 정원.  Three tiers of two
    granite flights either side of a lawn strip down the axis -- the broad bed with the crest tablet between the
    lowest, narrower above -- with a deep landing and a shorter one between the tiers and a head landing at the top;
    rubble cheek walls with sloping pale copings either side of every flight, square posts at the outer corners of the
    foot and the head, coped walls along the landings' sides (the grass banks beyond them are the terrain's, their
    clipped shrubs the shrubs list).  Laid out in the steps' frame (x across, east; y up the axis from the foot)."""
    U = CAMPUS.get('underwood_steps')
    if not U or 'tiers' not in U:
        return []
    out = []
    ct = U['cheek']
    for f in U['flights']:
        out.append(garden_flight(dict(f, cheek=0.0), apron=False))      # (the cheeks below, posts only outside)
    for f in U.get('garden', []):          # the short walled flight up into 언더우드관 정원 at its south-west corner
        out.append(garden_flight(f))
    F = U['frame']
    mb = MeshBuilder('lm_uw_steps')
    mb.xf = local_frame(F['o'][0], F['o'][1], math.atan2(F['u'][1], F['u'][0]), 0.0)
    gl = local_ground(mb)
    h0, top, tr, rs = U['h0'], U['top'], U['tread'], U['rise']
    gnd = h0 - 1.6
    T = U['tiers']
    hc = 0.55                                            # (the copings' height over the nosings)
    for k, t in enumerate(T):
        v0, v1, z0, z1, sw = t['v0'], t['v1'], t['z0'], t['z1'], t['strip']
        prof = [(v1 + 0.65, z1 + hc), (v1, z1 + hc), (v0 + 0.05, z0 + rs + hc - 0.05), (v0 - 0.25, z0 + hc - 0.05)]
        for sg in (-1, 1):
            for x0, x1, wm in ((sw, sw + ct, 'stone_trim'), (t['outer'] - ct, t['outer'], 'stone_rubble')):
                a_, b_ = sorted((sg * x0, sg * x1))
                sloped_wall(mb, a_, b_, prof, gnd, wm)              # (pale granite beside the strip)
            if k == 0:
                pedestal(mb, sg * (t['outer'] - ct / 2), v0 - 0.15, z0 + hc + 0.3, gnd, 'stone_rubble', w=ct + 0.25)
        # the lawn strip between the inner cheeks, rising with the flights, a tablet on it (the crest on the lowest)
        uw_block(mb, [(-sw, v0 - 0.2, z0 + 0.14), (sw, v0 - 0.2, z0 + 0.14), (sw, v1 + 0.6, z1 + 0.15), (-sw, v1 + 0.6, z1 + 0.15)],
                 gnd, 'grass', 'stone_trim', walk=True)
        sl = math.atan2(z1 - z0 + 0.01, v1 - v0 + 0.8)
        f_ = 0.42
        hw_, hh_ = (0.5, 0.6) if k == 0 else (0.28, 0.38)
        if sw > hw_ + 0.08:
            uw_tablet(mb, 0.0, v0 - 0.2 + (v1 - v0 + 0.8) * f_, z0 + 0.14 + (z1 - z0 + 0.01) * f_ + 0.1, sl, hw_, hh_)
    # the landings: granite, the strip carried on across them as a lawn bed that narrows to the next tier's, coped
    # walls along their outer sides against the banks
    for k, L in enumerate(U['landings']):
        v0, v1, z, ou = L['v0'], L['v1'], L['z'], L['outer']
        zs = z + 0.01                                      # (over the flights' own head landings, not level with them)
        uw_block(mb, [(-ou, v0, zs), (ou, v0, zs), (ou, v1, zs), (-ou, v1, zs)], gnd, 'stone_step', 'stone_rubble', walk=True)
        s0, s1 = L['strip']
        uw_block(mb, [(-s0, v0 + 0.6, z + 0.15), (s0, v0 + 0.6, z + 0.15), (s1, v1, z + 0.15), (-s1, v1, z + 0.15)],
                 gnd, 'grass', 'stone_trim', walk=True)
        last = k == len(U['landings']) - 1
        for sg in (-1, 1):
            uw_wall(mb, (sg * (ou + 0.2), v0 - 0.3), (sg * (ou + 0.2), v1 - (0.0 if last else 0.3)), lambda f: z + 0.5, gnd, gl, t=0.4)
            if last:
                pedestal(mb, sg * (ou + 0.2), v1 - 0.2, z + 0.95, gnd, 'stone_rubble', w=0.6)
        if last:
            uw_tablet(mb, 0.0, (v0 + v1) / 2 + 0.3, z + 0.3, 0.0, 0.26, 0.36, tip=24.0)
    out.append(mb)
    return out


def daewoo_annex():
    """대우관 별관: the same pale stone Gothic, five storeys, end gables on the front."""
    return gothic('daewoo_annex', bld(242897923), (-0.97, 0.24), 5, tower_w=7.0, tower_extra=1.5, ivy=0, wings=True,
                  fh=3.6, wall='stone_white', portal='flat')


# ============================================================================= 대강당 앞 농구장
def basketball_court():
    """The 1997 basketball hoops on the terrace before 대강당 (tools/build_campus.py COURT).  goals 'portable': as the
    1997-07-28 aerial photos' scans have them, two portable stands on the terrace's asphalt facing each other, no
    lines (reference/고증/4.5); otherwise a standard 28 x 15 m slab with painted lines (FIBA rules of the time) and two
    hoops on steel posts behind the baselines."""
    C = CAMPUS.get('statues', {}).get('court')
    if not C:
        return []
    if C.get('goals') == 'portable':
        return portable_hoops(C)
    L, W = C['L'], C['W']
    mb = MeshBuilder('lm_court')
    mb.xf = local_frame(C['pos'][0], C['pos'][1], C['rot'], C['h'])
    z = 0.06
    # slab on the terrace behind 백양로's bank (tools/build_campus.py AUD_BANK: at 대강당's forecourt level, the head of
    # the flight up from 백양로); its skirt goes down in mortared rubble under the ground round it
    sk = C.get('skirt', 2.0)
    mb.box((0, 0, (z - sk) / 2), (L + 2.0, W + 2.0, z + sk), 'stone_rubble_warm', mats={'top': 'asphalt'}, skip=('bottom',))
    # the slab's top is walked on (the 'walk_stairs' mesh), 6 cm over the terrace
    W_ = lambda lx, ly: tuple(mb.xf @ Vector((lx, ly, z)))
    WALK_FACES.append([W_(-L / 2 - 1.0, -W / 2 - 1.0), W_(L / 2 + 1.0, -W / 2 - 1.0), W_(L / 2 + 1.0, W / 2 + 1.0),
                       W_(-L / 2 - 1.0, W / 2 + 1.0)])
    lw = 0.05

    def line(x0, y0, x1, y1):
        dx, dy = x1 - x0, y1 - y0
        n = math.hypot(dx, dy) or 1
        ox, oy = -dy / n * lw / 2, dx / n * lw / 2
        mb.face([(x0 + ox, y0 + oy, z + 0.012), (x0 - ox, y0 - oy, z + 0.012), (x1 - ox, y1 - oy, z + 0.012), (x1 + ox, y1 + oy, z + 0.012)], 'paint_white')

    def arc(cx, cy, r, a0, a1, seg=24):
        pts = [(cx + r * math.cos(a0 + (a1 - a0) * k / seg), cy + r * math.sin(a0 + (a1 - a0) * k / seg)) for k in range(seg + 1)]
        for p, q in zip(pts, pts[1:]):
            line(p[0], p[1], q[0], q[1])

    hl, hw = L / 2, W / 2
    for (x0, y0, x1, y1) in ((-hl, -hw, hl, -hw), (hl, -hw, hl, hw), (hl, hw, -hl, hw), (-hl, hw, -hl, -hw), (0, -hw, 0, hw)):
        line(x0, y0, x1, y1)
    arc(0, 0, 1.8, 0, 2 * math.pi, 32)
    for sg in (-1, 1):
        bx = sg * hl                               # baseline
        ft = bx - sg * 5.8                         # free-throw line
        # trapezoid lane: 6.0 m wide at the baseline, 3.6 m at the free-throw line
        line(bx, -3.0, ft, -1.8); line(bx, 3.0, ft, 1.8); line(ft, -1.8, ft, 1.8)
        arc(ft, 0, 1.8, -math.pi / 2, math.pi / 2, 16) if sg < 0 else arc(ft, 0, 1.8, math.pi / 2, 3 * math.pi / 2, 16)
        # three-point line: 6.25 m arc round the basket (1.575 m in from the baseline)
        hx = bx - sg * 1.575
        a = math.asin(min(1.0, (hw - 0.9) / 6.25))
        if sg < 0:
            arc(hx, 0, 6.25, -a, a, 28)
        else:
            arc(hx, 0, 6.25, math.pi - a, math.pi + a, 28)
        for yy in (-1, 1):                        # the straight bits down to the baseline
            ex = hx + (-sg) * 6.25 * math.cos(a)
            line(bx, yy * 6.25 * math.sin(a), ex, yy * 6.25 * math.sin(a))
        # hoop: post 1 m behind the baseline, arm out to the backboard 1.2 m inside it, rim at 3.05 m
        px = bx + sg * 1.0
        mb.cylinder((px, 0), 0.09, z, 3.6, 'metal_dark', seg=10)
        mb.box((px - sg * 1.1, 0, 3.45), (2.2, 0.14, 0.14), 'metal_dark')
        mb.box((bx - sg * 1.2 + sg * 0.03, 0, 3.4), (0.05, 1.8, 1.05), 'paint_white')
        mb.box((bx - sg * 1.2 - sg * 0.002, 0, 3.25), (0.01, 0.59, 0.45), 'metal_dark', skip=('bottom', 'top'))
        rc = bx - sg * 1.575
        # rim: an orange steel ring (18 straight pieces of 2 cm tube) 45 cm across at 3.05 m, bolted to the board by a bracket
        seg, rr = 18, 0.225
        for k in range(seg):
            a0 = 2 * math.pi * (k + 0.5) / seg
            mb.box((rc + rr * math.cos(a0), rr * math.sin(a0), 3.05), (0.03, 2 * math.pi * rr / seg * 1.05, 0.03), 'banner_orange',
                   rotz=a0)
        bkx = bx - sg * 1.2
        mb.box(((bkx + rc + sg * rr) / 2 if False else (bkx + (rc + sg * rr)) / 2, 0, 3.05), (abs(bkx - (rc + sg * rr)) + 0.02, 0.12, 0.03), 'banner_orange')
        mb.box((bkx - sg * 0.02, 0, 3.05), (0.04, 0.45, 0.05), 'metal_dark')
        # white net: 12 strings from the rim down to a narrower ring 40 cm below
        for k in range(12):
            a0 = 2 * math.pi * k / 12
            a1 = a0 + math.pi / 12
            top = (rc + rr * math.cos(a0), rr * math.sin(a0), 3.05)
            bot = (rc + 0.13 * math.cos(a1), 0.13 * math.sin(a1), 2.65)
            top2 = (rc + rr * math.cos(a0 + math.pi / 6), rr * math.sin(a0 + math.pi / 6), 3.05)
            for (u, v) in ((top, bot), (top2, bot)):
                dx, dy = -(v[1] - u[1]) * 0.0 + 0.007, 0.007
                q = [(u[0] - dx, u[1] - dy, u[2]), (u[0] + dx, u[1] + dy, u[2]), (v[0] + dx, v[1] + dy, v[2]), (v[0] - dx, v[1] - dy, v[2])]
                mb.face(q, 'paint_white')
                mb.face(q[::-1], 'paint_white')
        for zz, rn in ((2.9, 0.19), (2.77, 0.16)):          # cross-strings
            pts = [(rc + rn * math.cos(2 * math.pi * k / 12), rn * math.sin(2 * math.pi * k / 12), zz) for k in range(13)]
            for u, v in zip(pts, pts[1:]):
                q = [(u[0], u[1], zz - 0.008), (v[0], v[1], zz - 0.008), (v[0], v[1], zz + 0.008), (u[0], u[1], zz + 0.008)]
                mb.face(q, 'paint_white')
                mb.face(q[::-1], 'paint_white')
    return [mb]


def hoop_head(mb, bx, sg, z0=0.0):
    """a basket's board, rim and net in a court's frame: the board's face at x = bx - sg * 1.2 (bx the baseline's x,
    sg the side), the rim's middle 1.575 m in from the baseline at 3.05 m (web/src/hoops.js knows these); z0 the
    ground's height under it over the frame's"""
    mb.box((bx - sg * 1.2 + sg * 0.03, 0, z0 + 3.4), (0.05, 1.8, 1.05), 'paint_white')
    mb.box((bx - sg * 1.2 - sg * 0.002, 0, z0 + 3.25), (0.01, 0.59, 0.45), 'metal_dark', skip=('bottom', 'top'))
    rc = bx - sg * 1.575
    seg, rr = 18, 0.225
    for k in range(seg):
        a0 = 2 * math.pi * (k + 0.5) / seg
        mb.box((rc + rr * math.cos(a0), rr * math.sin(a0), z0 + 3.05), (0.03, 2 * math.pi * rr / seg * 1.05, 0.03), 'banner_orange',
               rotz=a0)
    bkx = bx - sg * 1.2
    mb.box(((bkx + (rc + sg * rr)) / 2, 0, z0 + 3.05), (abs(bkx - (rc + sg * rr)) + 0.02, 0.12, 0.03), 'banner_orange')
    mb.box((bkx - sg * 0.02, 0, z0 + 3.05), (0.04, 0.45, 0.05), 'metal_dark')
    for k in range(12):
        a0 = 2 * math.pi * k / 12
        a1 = a0 + math.pi / 12
        top = (rc + rr * math.cos(a0), rr * math.sin(a0), z0 + 3.05)
        bot = (rc + 0.13 * math.cos(a1), 0.13 * math.sin(a1), z0 + 2.65)
        top2 = (rc + rr * math.cos(a0 + math.pi / 6), rr * math.sin(a0 + math.pi / 6), z0 + 3.05)
        for (u, v) in ((top, bot), (top2, bot)):
            q = [(u[0] - 0.007, u[1] - 0.007, u[2]), (u[0] + 0.007, u[1] + 0.007, u[2]), (v[0] + 0.007, v[1] + 0.007, v[2]),
                 (v[0] - 0.007, v[1] - 0.007, v[2])]
            mb.face(q, 'paint_white')
            mb.face(q[::-1], 'paint_white')
    for zz, rn in ((2.9, 0.19), (2.77, 0.16)):          # cross-strings
        pts = [(rc + rn * math.cos(2 * math.pi * k / 12), rn * math.sin(2 * math.pi * k / 12), z0 + zz) for k in range(13)]
        for u, v in zip(pts, pts[1:]):
            q = [(u[0], u[1], u[2] - 0.008), (v[0], v[1], v[2] - 0.008), (v[0], v[1], v[2] + 0.008), (u[0], u[1], u[2] + 0.008)]
            mb.face(q, 'paint_white')
            mb.face(q[::-1], 'paint_white')


def portable_hoops(C):
    """The two portable hoops of 1997 on 대강당's terrace (tools/build_campus.py COURT, reference/고증/4.5): in the
    1997-07-28 aerial photos' scans each is a steel frame lying on the paving behind its board (base: from L/2 + b0 to
    L/2 + b1 out from the court's middle, w wide), a ballast box across its back end, and two arms rising from the
    frame's front corners forward to the board's back, which stands 3.5 m over the paving 1.7 m ahead of the frame.
    No lines on the asphalt.  Each stand sits on the ground under it (the terrace is level there)."""
    L = C['L']
    b0, b1, bw = C['base']
    out = []
    c_, s_ = math.cos(C['rot']), math.sin(C['rot'])
    for sg in (-1, 1):
        mb = MeshBuilder('lm_court_hoop_%s' % ('s' if sg < 0 else 'n'))
        mb.xf = local_frame(C['pos'][0], C['pos'][1], C['rot'], C['h'])
        d_ = sg * (L / 2 + (b0 + b1) / 2)
        z0 = ground_top(C['pos'][0] + c_ * d_, C['pos'][1] + s_ * d_) - C['h']
        hoop_stand(mb, L / 2, sg, z0, C['base'], C['arm_top'])
        out.append(mb)
    return out


def hoop_stand(mb, hl, sg, z0, base, arm_top):
    """one portable hoop in a court's frame (portable_hoops): its baseline at x = sg * hl, the board's line 1.2 m in
    from it; base (b0, b1, w): the frame from hl + b0 to hl + b1 out, w wide; arm_top (ax, az): the arms' tops ax m from
    the board's line, az up; z0 the ground under the frame over the frame's origin"""
    b0, b1, bw = base
    ax, az = arm_top
    bx = sg * hl
    xb = sg * (hl - 1.2)                       # the board's line
    x0, x1 = sg * (hl + b0), sg * (hl + b1)    # the frame's front and back
    t = 0.045
    for yy in (-bw / 2, bw / 2):               # the frame's two rails, and its front bar
        rod(mb, (x0, yy, z0 + t), (x1, yy, z0 + t), t, 'metal_dark', seg=6, caps=True)
    rod(mb, (x0, -bw / 2, z0 + t), (x0, bw / 2, z0 + t), t, 'metal_dark', seg=6, caps=True)
    mb.box((x1 - sg * 0.25, 0, z0 + 0.18), (0.5, bw + 0.1, 0.36), 'metal_dark')                # the ballast box
    for yy in (-1, 1):                         # the arms: up from the frame's front corners to the board's back
        p0 = (x0, yy * (bw / 2 - 0.05), z0 + t)
        p1 = (xb + sg * (0.05 - ax), yy * 0.35, z0 + az)
        rod(mb, p0, p1, 0.05, 'metal_dark', seg=8, caps=True)
        rod(mb, p1, (xb + sg * 0.05, yy * 0.35, z0 + az), 0.04, 'metal_dark', seg=8, caps=True)
        pm = (p0[0] + (p1[0] - p0[0]) * 0.45, p0[1] + (p1[1] - p0[1]) * 0.45, p0[2] + (p1[2] - p0[2]) * 0.45)
        rod(mb, (x1 - sg * 0.5, yy * (bw / 2 - 0.05), z0 + 0.36), pm, 0.03, 'metal_dark', seg=6, caps=True)   # a stay
    rod(mb, (xb + sg * 0.05, -0.35, z0 + az), (xb + sg * 0.05, 0.35, z0 + az), 0.04, 'metal_dark', seg=8, caps=True)
    hoop_head(mb, bx, sg, z0)


def yard_hoops():
    """The four portable hoops on the bare yard west of the eagle in the 1997 scans (tools/build_campus.py YARD_HOOPS,
    reference/고증/4.5.2), of the terrace's make (hoop_stand): each in a frame at its board's middle, +x the way it
    faces, standing on the ground under its frame."""
    Y = CAMPUS.get('yard_hoops')
    if not Y:
        return []
    out = []
    for i, st in enumerate(Y['stands']):
        bxy, a = st['board'], math.radians(90.0 - st['az'])
        c_, s_ = math.cos(a), math.sin(a)
        d_ = 1.2 + (Y['base'][0] + Y['base'][1]) / 2            # (the frame's middle, behind the board)
        z0 = ground_top(bxy[0] - c_ * d_, bxy[1] - s_ * d_)
        mb = MeshBuilder('lm_yard_hoop_%d' % i)
        mb.xf = local_frame(bxy[0], bxy[1], a, 0.0)
        hoop_stand(mb, 1.2, -1, z0, Y['base'], Y['arm_top'])
        out.append(mb)
    return out


def jokgu_court():
    """The net court of 1997 painted on the south half of 대강당's terrace (tools/build_campus.py JOKGU, reference/
    고증/4.5): 14.4 x 6.65 m between the lines' middles (a 족구장's size) with its middle line, in the 1997-07-28 aerial
    photos' scans, and a post at each end of the middle line.  The lines are laid strip by strip on the ground the
    web app draws (the terrace falls along it), the net between the posts at the game's rules' height."""
    J = CAMPUS.get('statues', {}).get('jokgu')
    if not J:
        return []
    mb = MeshBuilder('lm_jokgu')
    c_, s_ = math.cos(J['rot']), math.sin(J['rot'])
    W_ = lambda lx, ly: (J['pos'][0] + lx * c_ - ly * s_, J['pos'][1] + lx * s_ + ly * c_)
    hl, hw, lw = J['L'] / 2, J['W'] / 2, 0.05

    def line(a, b):
        (xa, ya), (xb, yb) = W_(*a), W_(*b)
        Ls = math.hypot(xb - xa, yb - ya)
        dx, dy = (xb - xa) / Ls, (yb - ya) / Ls
        nx, ny = -dy * lw / 2, dx * lw / 2
        n = max(1, int(math.ceil(Ls / 0.5)))
        pts = [(xa + (xb - xa) * k / n, ya + (yb - ya) * k / n) for k in range(n + 1)]
        zs = [ground_top(x, y) + 0.025 for x, y in pts]
        for (x0, y0), (x1, y1), z0, z1 in zip(pts, pts[1:], zs, zs[1:]):
            mb.quad((x0 - nx, y0 - ny, z0), (x1 - nx, y1 - ny, z1), (x1 + nx, y1 + ny, z1), (x0 + nx, y0 + ny, z0), 'paint_white')
    for a, b in (((-hl, -hw), (hl, -hw)), ((hl, -hw), (hl, hw)), ((hl, hw), (-hl, hw)), ((-hl, hw), (-hl, -hw)), ((0, -hw), (0, hw))):
        line(a, b)
    nb, nt = J['net']
    py = hw + J['post']
    (xa, ya), (xb, yb) = W_(0, -py), W_(0, py)
    za, zb = ground_top(xa, ya), ground_top(xb, yb)
    for (x, y), z in (((xa, ya), za), ((xb, yb), zb)):
        mb.cylinder((x, y), 0.04, z, z + nt + 0.05, 'metal_dark', seg=8, cap_top=True)
    m = 10
    for j in range(m):                         # the net, and its white tape along the top
        f0, f1 = j / m, (j + 1) / m
        p0 = (xa + (xb - xa) * f0, ya + (yb - ya) * f0)
        p1 = (xa + (xb - xa) * f1, ya + (yb - ya) * f1)
        z0, z1 = za + (zb - za) * f0, za + (zb - za) * f1
        mb.face([(*p0, z0 + nb), (*p1, z1 + nb), (*p1, z1 + nt - 0.05), (*p0, z0 + nt - 0.05)], 'net_mesh')
        q = [(*p0, z0 + nt - 0.06), (*p1, z1 + nt - 0.06), (*p1, z1 + nt), (*p0, z0 + nt)]
        mb.face(q, 'paint_white')
        mb.face(q[::-1], 'paint_white')
    return [mb]


def field_pitch():
    """The football pitch painted on 대운동장's earth in 1997 (tools/build_campus.py FIELD_PITCH, reference/고증/4.12):
    its touchlines, goal lines, halfway line and penalty areas as the 1997-07-28 aerial photos' scans have them (the
    touchlines splay out northwards as painted), lime-white strips laid on the ground, and a goal behind the middle of
    each goal line (7.32 x 2.44 m, white posts, a net back to a frame on the ground)."""
    P = CAMPUS.get('statues', {}).get('pitch')
    if not P:
        return []
    mb = MeshBuilder('lm_pitch')
    hw = P.get('w', 0.12) / 2
    for pl in P['lines']:
        for (xa, ya), (xb, yb) in zip(pl, pl[1:]):
            Ls = math.hypot(xb - xa, yb - ya)
            dx, dy = (xb - xa) / Ls, (yb - ya) / Ls
            nx, ny = -dy * hw, dx * hw
            n = max(1, int(math.ceil(Ls / 2.0)))
            pts = [(xa + (xb - xa) * k / n, ya + (yb - ya) * k / n) for k in range(n + 1)]
            zs = [ground_top(x, y) + 0.03 for x, y in pts]
            for (x0, y0), (x1, y1), z0, z1 in zip(pts, pts[1:], zs, zs[1:]):
                mb.quad((x0 - nx - dx * hw, y0 - ny - dy * hw, z0), (x1 - nx + dx * hw, y1 - ny + dy * hw, z1),
                        (x1 + nx + dx * hw, y1 + ny + dy * hw, z1), (x0 + nx - dx * hw, y0 + ny - dy * hw, z0), 'paint_white')
    out = [mb]
    for k, (gx, gy, grot) in enumerate(P['goals']):
        gm = MeshBuilder('lm_pitch_goal_%d' % k)
        gm.xf = local_frame(gx, gy, grot, ground_top(gx, gy))    # (local x: out of the pitch, behind the goal line)
        hw_, H, D, r = 7.32 / 2 + 0.06, 2.44 + 0.06, 1.8, 0.06
        for yy in (-hw_, hw_):
            rod(gm, (0, yy, 0), (0, yy, H), r, 'paint_white', seg=8, caps=True)
            rod(gm, (0, yy, H), (0.9, yy, H), 0.03, 'paint_white', seg=6, caps=True)        # the top stays back
            rod(gm, (0.9, yy, H), (D, yy, 0.05), 0.03, 'paint_white', seg=6, caps=True)
            rod(gm, (0, yy, 0.03), (D, yy, 0.03), 0.03, 'paint_white', seg=6, caps=True)      # the frame on the ground
        rod(gm, (0, -hw_, H), (0, hw_, H), r, 'paint_white', seg=8, caps=True)
        rod(gm, (D, -hw_, 0.03), (D, hw_, 0.03), 0.03, 'paint_white', seg=6, caps=True)
        # the net: roof, back slope and the two sides
        gm.face([(0, -hw_, H), (0.9, -hw_, H), (0.9, hw_, H), (0, hw_, H)], 'net_mesh')
        gm.face([(0.9, -hw_, H), (D, -hw_, 0.05), (D, hw_, 0.05), (0.9, hw_, H)], 'net_mesh')
        for yy in (-hw_, hw_):
            gm.face([(0, yy, 0.03), (D, yy, 0.03), (D, yy, 0.05), (0.9, yy, H), (0, yy, H)], 'net_mesh')
        out.append(gm)
    return out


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


def parking_lines():
    """The car parks' painted bays (tools/build_campus.py PARK_LOTS: campus.json `parking`, each lot's lines as
    [x0, y0, x1, y1] and its paint): a strip of the line's width cut every half metre and laid 3 cm over the ground the
    web app draws (ground_top), so that on a sloping car park it neither floats nor sinks.  One mesh for all, a draw call
    per paint."""
    mb = MeshBuilder('lm_parking_lines')
    mats = {'white': 'paint_white', 'yellow': 'paint_yellow'}
    for lot in CAMPUS.get('parking', []):
        mat = mats.get(lot.get('paint'))
        if not mat:
            continue
        hw = lot.get('w', 0.12) / 2
        for x0, y0, x1, y1 in lot['lines']:
            L = math.hypot(x1 - x0, y1 - y0)
            if L < 0.05:
                continue
            dx, dy = (x1 - x0) / L, (y1 - y0) / L
            nx, ny = -dy * hw, dx * hw                     # (half the width, to the left)
            n = max(1, int(math.ceil(L / 0.5)))
            pts = [(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n) for k in range(n + 1)]
            zs = [max(ground_top(x, y), _kli_deck_z(x, y)) + 0.03 for x, y in pts]
            for (xa, ya), (xb, yb), za, zb in zip(pts, pts[1:], zs, zs[1:]):
                mb.quad((xa - nx, ya - ny, za), (xb - nx, yb - ny, zb), (xb + nx, yb + ny, zb), (xa + nx, ya + ny, za), mat)
    return [mb] if mb.faces else []


_KLI_TRIS = None


def _kli_deck_z(x, y):
    """the top of 한국어학당's decks at (x, y) (campus.json kli97: over the cells whose nodes went down), or -inf"""
    global _KLI_TRIS
    if _KLI_TRIS is None:
        _KLI_TRIS = []
        for kd in CAMPUS.get('kli97', {}).values():
            for f in kd['f']:
                q = [kd['v'][i] for i in f]
                _KLI_TRIS.append((min(p[0] for p in q), min(p[1] for p in q), max(p[0] for p in q), max(p[1] for p in q), q))
    for x0, y0, x1, y1, q in _KLI_TRIS:
        if x0 <= x <= x1 and y0 <= y <= y1:
            (ax, ay, az), (bx, by, bz), (cx, cy, cz) = q[0][:3], q[1][:3], q[2][:3]
            d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
            if abs(d) < 1e-12:
                continue
            l1 = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d
            l2 = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d
            if l1 >= -1e-6 and l2 >= -1e-6 and l1 + l2 <= 1 + 1e-6:
                return l1 * az + l2 * bz + (1 - l1 - l2) * cz
    return float('-inf')


def road_paint():
    """The paint on the two drives off 백양로 (tools/build_campus.py RD_PAINT: campus.json `road_paint`; reference/고증/2.9.1
    「노면의 선과 길가 나무」): the yellow edge and middle lines, the zebra crossings' stripes and a stop line as strips
    cut every half metre and laid 3 cm over the ground the web app draws, as the car parks' bays are (parking_lines); a
    dashed line 2.5 m on, 4 m off (blender/road.py's apron lines).  The humps of the 1997 photos, narrow painted ones:
    1.8 m along the road, 9 cm high with a flat top, blocks of yellow and white 0.9 m across (백양로's bump by the gate)."""
    P = CAMPUS.get('road_paint')
    if not P:
        return []
    mb = MeshBuilder('lm_road_paint')
    mats = {'white': 'paint_white', 'yellow': 'paint_yellow', 'yellow_dash': 'paint_yellow'}
    for ln in P.get('lines', []):
        hw, mat, dash = ln.get('w', 0.15) / 2, mats[ln['kind']], ln['kind'].endswith('_dash')
        pts = [ln['pts'][0]]
        for a, b in zip(ln['pts'], ln['pts'][1:]):                 # (a point every half metre at most)
            n = max(1, int(math.ceil(math.dist(a, b) / 0.5)))
            pts += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(1, n + 1)]
        zs = [ground_top(x, y) + 0.03 for x, y in pts]
        acc = 0.0
        for k, ((xa, ya), (xb, yb)) in enumerate(zip(pts, pts[1:])):
            L = math.hypot(xb - xa, yb - ya)
            mid = acc + L / 2
            acc += L
            if L < 1e-4 or (dash and (mid % 6.5) > 2.5):
                continue
            # (the strip's sides square to the line's own run there, so that a bend stays as wide)
            (x0, y0), (x1, y1) = pts[max(k - 1, 0)], pts[min(k + 2, len(pts) - 1)]
            d = math.hypot(x1 - x0, y1 - y0) or 1.0
            nx, ny = -(y1 - y0) / d * hw, (x1 - x0) / d * hw
            mb.quad((xa - nx, ya - ny, zs[k]), (xb - nx, yb - ny, zs[k + 1]), (xb + nx, yb + ny, zs[k + 1]), (xa + nx, ya + ny, zs[k]), mat)
    for h in P.get('humps', []):
        (cx, cy), (tx, ty), half, ln_ = h['xy'], h['t'], h['half'], h.get('len', 1.8)
        nx, ny = -ty, tx
        prof = [(-ln_ / 2, 0.02), (-ln_ / 2 + 0.4, 0.09), (ln_ / 2 - 0.4, 0.09), (ln_ / 2, 0.02)]
        o, k = -half, 0
        while o < half - 0.01:
            o1 = min(half, o + 0.9)
            mat = 'paint_yellow' if k % 2 else 'paint_white'
            V = lambda oo, dd, zz: (lambda x, y: (x, y, ground_top(x, y) + zz))(cx + nx * oo + tx * dd, cy + ny * oo + ty * dd)
            for (d0, z0), (d1, z1) in zip(prof, prof[1:]):
                mb.quad(V(o, d0, z0), V(o, d1, z1), V(o1, d1, z1), V(o1, d0, z0), mat)
            o, k = o1, k + 1
    return [mb] if mb.faces else []


def aud_bank():
    """The rubble wall along 백양로's east sidewalk in front of 대강당 and the bank of shrubs behind it, up to the
    terrace of the court and the forecourt (tools/build_campus.py AUD_BANK; Kakao roadview 2008 · 2011,
    the 2009 photo, 자료 L).  Mortared granite rubble about 0.7 m high with a flat top, the bank's slope and
    the terrace's edge beyond it drawn in the terrain's own material ('terrain_drape': web/src/terrain.js
    drapeTerrain), so the woods' floor under the shrubs and the lawn at the top are the ground's; walked on (the
    'walk_stairs' mesh), the shrubs and the ginkgo row stand on it.  One section a metre: s, the wall face's foot
    (x, y), the heading into the bank, the sidewalk, the wall top, the bank's top, the ground beyond at the top edge,
    halfway and out, the bank's depth and how far out the ground beyond is drawn: 7 and 12.55 m behind the wall,
    less in the wedge between the wall and the drive up to the terrace (its west kerb).  The flight up to the
    forecourt (aud_flight) stands in a gap in it, B['gap']: the wall and the bank end there against its side walls."""
    B = CAMPUS.get('aud_bank')
    if not B or B.get('side', -1) != -1:          # (laid out for the east side: the bank to the right going along)
        return []
    gA, gB = B.get('gap', (1e9, 1e9))
    mb = MeshBuilder('lm_aud_bank')
    cap, top_o, ext_o = B['cap'], B['top'], B['ext']
    secs = []
    for sec in B['sections']:
        s, x, y, ang, zb, top, tp, f1, f2, f3 = sec[:10]
        # the bank's depth and how far out the ground beyond is drawn: 7 / 12.55 m, less in the wedge by the drive
        to, ex = (sec[10], sec[11]) if len(sec) > 11 else (top_o, ext_o)
        mo = (to + ex) / 2
        OS = [cap + (to - cap) * k / 6 for k in range(7)]           # the slope, then the terrace's edge
        n = (math.cos(ang), math.sin(ang))
        f_at = lambda o, to=to, mo=mo, ex=ex, f1=f1, f2=f2, f3=f3: \
            (f1 + (f2 - f1) * (o - to) / (mo - to)) if o <= mo else (f2 + (f3 - f2) * (o - mo) / (ex - mo))
        bz = lambda o, to=to: (lambda t_: top + (tp - top) * t_ * t_ * (3 - 2 * t_))(min(1.0, max(0.0, (o - cap) / (to - cap))))
        prof = [(o, bz(o) + 0.04 * (o - cap) / (to - cap)) for o in OS] + \
               [(o, f_at(o)) for o in (to + 0.26 * (ex - to), mo, ex)]
        secs.append(dict(s=s, P=lambda o, z, x=x, y=y, n=n: (x + n[0] * o, y + n[1] * o, z), zb=zb, top=top, prof=prof))
    BATTER = 0.05                                                 # the wall leans back a little
    for a, b in zip(secs[:-1], secs[1:]):
        if a['s'] <= gA + 1e-3 and b['s'] >= gB - 1e-3:
            continue                                              # (the flight)
        # the wall's face (towards the road), its flat top, the bank and the terrace's edge
        mb.face([a['P'](BATTER, a['top']), b['P'](BATTER, b['top']), b['P'](0.0, b['zb'] - 0.35), a['P'](0.0, a['zb'] - 0.35)],
                'stone_rubble_warm')
        mb.face([a['P'](BATTER, a['top']), a['P'](cap, a['top']), b['P'](cap, b['top']), b['P'](BATTER, b['top'])], 'curb')
        # (each section at its own offsets: in the wedge the bank's depth grows 0.44 m a metre, and b's points laid at
        # a's offsets made its kerb-side edge a saw of 1 m teeth)
        # In the narrow wedge by the drive's foot the top edge stays at the wall's height and the drive runs 0.3 - 0.6 m
        # lower a quarter metre beyond it: that near-vertical step is the bank's rubble face to the drive, not the
        # ground's paint (the sidewalk's paving and the lawn showed on it in waves, 2026-12-09 note)
        k6 = len(a['prof']) - 4                                   # (the step from the top edge to the ground beyond)
        for k, ((o0a, z0a), (o1a, z1a), (o0b, z0b), (o1b, z1b)) in enumerate(
                zip(a['prof'][:-1], a['prof'][1:], b['prof'][:-1], b['prof'][1:])):
            q = [a['P'](o0a, z0a), a['P'](o1a, z1a), b['P'](o1b, z1b), b['P'](o0b, z0b)]
            step = k == k6 and max(z0a - z1a, z0b - z1b) > 0.2
            mb.face(q, 'stone_rubble_warm' if step else 'terrain_drape')
            WALK_FACES.append(q)
    # its two ends: the wall's end in rubble; at the north end the bank runs out 3 m beyond it down to the ground, its toe
    # 3 cm over it.  The south end stands in the wedge by the drive's foot: a toe there lay over the drive's asphalt
    # and the sidewalk's paving and showed them on a slope (2026-12-09 note), so the wall and the bank end there in a
    # rubble face down to the ground, as at the flight
    TOE = 3.0
    for sec, first in ((secs[0], True), (secs[-1], False)):
        P, lo = sec['P'], sec['zb'] - 0.35
        wall = [P(0.0, lo), P(cap, lo), P(cap, sec['top']), P(BATTER, sec['top'])]
        mb.face(wall if first else wall[::-1], 'stone_rubble_warm')
        if first:
            for (o0, z0), (o1, z1) in zip(sec['prof'][:-1], sec['prof'][1:]):
                mb.face([P(o0, lo), P(o1, lo), P(o1, z1), P(o0, z0)], 'stone_rubble_warm')
            continue
        x0, y0, _ = P(0.0, 0.0)
        nx, ny = (P(1.0, 0.0)[0] - x0), (P(1.0, 0.0)[1] - y0)
        tx, ty = (-ny, nx) if not first else (ny, -nx)            # along the road, away from the wall
        toe = lambda o, z: (lambda x, y: (x, y, min(z, ground_top(x, y) + 0.03)))(x0 + nx * o + tx * TOE, y0 + ny * o + ty * TOE)
        for (o0, z0), (o1, z1) in zip(sec['prof'][:-1], sec['prof'][1:]):
            q = [P(o0, z0), P(o1, z1), toe(o1, z1), toe(o0, z0)]
            mb.face(q[::-1] if first else q, 'terrain_drape')
            WALK_FACES.append(q)
        # under the bank's first metre the toe meets the wall's end: close the gap down to the ground
        o0, z0 = sec['prof'][0]
        q = [P(o0, z0), toe(o0, z0), (toe(o0, z0)[0], toe(o0, z0)[1], lo), P(o0, lo)]
        mb.face(q[::-1] if first else q, 'stone_rubble_warm')             # (facing the road)
    # at the flight: the wall and the bank closed in rubble, inside its side walls (they stand 5 cm further out)
    for sec in secs:
        if abs(sec['s'] - gA) > 1e-3 and abs(sec['s'] - gB) > 1e-3:
            continue
        P, lo, south = sec['P'], sec['zb'] - 0.35, abs(sec['s'] - gB) < 1e-3
        qs = [[P(0.0, lo), P(cap, lo), P(cap, sec['top']), P(BATTER, sec['top'])]]
        qs += [[P(o0, lo), P(o1, lo), P(o1, z1), P(o0, z0)] for (o0, z0), (o1, z1) in zip(sec['prof'][:-1], sec['prof'][1:])]
        for q in qs:
            mb.face(q if south else q[::-1], 'stone_rubble_warm')
    return [mb] + aud_flight() + aud_north()


def aud_north():
    """The flight at the terrace's north-east corner up onto the walk along the lawn island north of it (tools/
    audnorth97.py ISLE_FLIGHT; reference/고증/4.5.1 「윗단 북쪽 끝 너머」): its foot in line with the island's low
    retaining wall, the risers along it; no side walls (the walk leaves the landing northwards over its north-west side)."""
    return [garden_flight(f) for f in CAMPUS.get('aud_north', {}).get('flights', [])]


def aud_flight():
    """The straight granite flight from 백양로's east sidewalk up to 대강당's forecourt, on the hall's axis, through the
    rubble wall and the bank (tools/build_campus.py AUD_FLIGHT; the 2009 photo (자료 L), Kakao roadview
    Aug. 2008 2381313 · Dec. 2010 1016786027 · 028 · Apr. 2011 1017220198 · 199).  24 risers of about 15 cm: eleven
    treads of 0.27 m, a landing of 1.4 m (the 12th tread) where the slope changes, eleven steeper treads of 0.215 m to
    the head.  Between side walls of mortared granite rubble under a pale granite coping that follows the flight, turns
    level over the landing for a block and over the head for one more; at the foot square granite posts in line with
    the wall's face, letters cut down their road faces.  The foot from the wall's face to the first riser is paved.
    Local frame: x up the flight from the wall's face, y across it (north +), z over the sidewalk."""
    F = CAMPUS.get('aud_flight')
    if not F:
        return []
    ax, ay = F['axis']
    mb = MeshBuilder('lm_aud_flight')
    mb.xf = local_frame(F['o'][0], F['o'][1], math.atan2(ay, ax), F['foot_z'])
    W_ = lambda lx, ly, lz: tuple(mb.xf @ Vector((lx, ly, lz)))
    hw, ch, n1, n2 = F['w'] / 2, F['cheek'], F['n1'], F['n2']
    n = n1 + n2
    r = F['rise'] / n
    xs = [F['foot']]                                  # the nosings, 1 .. n
    for i in range(1, n):
        xs.append(xs[-1] + (F['t1'] if i < n1 else F['landing'] if i == n1 else F['t2']))
    x_top = xs[-1] + 0.35                             # the head's stone, then the forecourt
    cuts = [-hw, -hw + 0.45, hw - 0.45, hw]           # (tops and fronts in three across: the bake reads corners)

    def across_(x0, x1, z0, z1, up):
        for y_a, y_b in zip(cuts, cuts[1:]):
            if up:
                mb.quad((x0, y_a, z0), (x1, y_a, z0), (x1, y_b, z0), (x0, y_b, z0), 'stone_granite')
            else:
                mb.quad((x0, y_b, z0), (x0, y_a, z0), (x0, y_a, z1), (x0, y_b, z1), 'stone_granite')
    across_(0.0, xs[0], 0.0, 0.0, True)               # (the foot, paved as the sidewalk's granite edge)
    for i in range(1, n + 1):
        x0 = xs[i - 1]
        x1 = xs[i] if i < n else x_top
        across_(x0, x0, (i - 1) * r, i * r, False)    # the riser
        across_(x0, x1, i * r, i * r, True)           # the tread
    # under the treads, down to the ground below the sidewalk (the 5 m grid is kept under it, build_campus)
    base = -0.6
    mb.quad((0.0, -hw, base), (0.0, hw, base), (x_top, hw, base), (x_top, -hw, base), 'stone_rubble_warm')
    mb.quad((x_top, -hw, base), (x_top, hw, base), (x_top, hw, F['rise']), (x_top, -hw, F['rise']), 'stone_rubble_warm')
    # the side walls: their coping from the posts' caps up the lower flight, level over the landing, up the upper
    # flight and level over the head (0.68 m over the landing's nosing, as from in front in Dec. 2010)
    hc, wp, post_top = 0.68, 0.46, 0.80
    k = n1 - 1
    prof = [(wp, post_top), (xs[k], (k + 1) * r + hc), (xs[k + 1] - 0.05, (k + 1) * r + hc),
            (xs[k + 1] - 0.05, (k + 2) * r + hc), (xs[-1], n * r + hc), (x_top + 0.6, n * r + hc)]
    sx, tops = [], []
    for (xa, za), (xb, zb) in zip(prof[:-1], prof[1:]):
        m = max(1, int(math.ceil((xb - xa) / 0.9)))
        for j in range(m):
            sx.append(xa + (xb - xa) * j / m)
            tops.append(za + (zb - za) * j / m)
    sx.append(prof[-1][0]); tops.append(prof[-1][1])
    for j in range(len(sx) - 1, 0, -1):               # (the step up at the landing's end: a vertical joint)
        if sx[j] - sx[j - 1] < 1e-6:
            sx[j] += 0.002
    for ya, yb in ((-hw - ch, -hw), (hw, hw + ch)):
        profile_wall(mb, ya, yb, sx, tops, [base] * len(sx), 'stone_rubble_warm', cap='stone_trim', ct=0.2)
        # (its coping walked on, 0.1 m out over the bank's edge: from the bank a walker stepped onto the wall's top and
        # fell between the wall and the flight to the ground kept under them)
        ylo, yhi = (ya - 0.1, yb) if ya < 0 else (ya, yb + 0.1)
        for j in range(len(sx) - 1):
            WALK_FACES.append([W_(sx[j], ylo, tops[j]), W_(sx[j + 1], ylo, tops[j + 1]), W_(sx[j + 1], yhi, tops[j + 1]),
                               W_(sx[j], yhi, tops[j])])
    # the posts at the foot: square granite, a flat cap, letters down the face towards the road
    rnd = random.Random(1958)
    for yc in (-hw - ch / 2, hw + ch / 2):
        mb.box((wp / 2, yc, (base + post_top - 0.08) / 2), (wp, wp, post_top - 0.08 - base), 'stone_trim', skip=('bottom',))
        mb.box((wp / 2, yc, post_top - 0.04), (wp + 0.06, wp + 0.06, 0.08), 'stone_trim', skip=('bottom',))
        z = post_top - 0.2
        while z > 0.12:
            h_ = rnd.uniform(0.04, 0.07)
            mb.quad((-0.003, yc + 0.03, z - h_), (-0.003, yc - 0.03, z - h_), (-0.003, yc - 0.03, z), (-0.003, yc + 0.03, z),
                    'concrete_dark')
            z -= h_ + 0.035
    # beyond the head the forecourt's edge in the ground's own material (painted as its asphalt), over the 5 m grid
    # kept under the flight; as the bank's terrace edge either side of it (aud_bank)
    f1, f2, f3 = (v - F['foot_z'] for v in F['far'])
    yb_ = hw + ch - 0.05
    edge = [(x_top, F['rise'])] + [(x_, z_) for x_, z_ in ((7.0, f1), (9.775, f2), (12.55, f3)) if x_ > x_top + 0.3]
    for (x0, z0), (x1, z1) in zip(edge[:-1], edge[1:]):
        q = [(x0, -yb_, z0), (x1, -yb_, z1), (x1, yb_, z1), (x0, yb_, z0)]
        mb.face(q, 'terrain_drape')
        WALK_FACES.append([W_(*p) for p in q])
    # walked on: the foot up to the first nosing, one ramp up each flight through the nosings (the landing from its own
    # nosing to the next), the head.  A ramp from a riser's foot keeps the feet a riser under the treads, and the low
    # wall rays meet the riser before them: the flight could not be climbed
    walk = [(0.0, 0.0), (xs[0], r), (xs[k], (k + 1) * r), (xs[k + 1], (k + 2) * r), (xs[-1], n * r), (x_top, n * r)]
    for (x0, z0), (x1, z1) in zip(walk[:-1], walk[1:]):
        WALK_FACES.append([W_(x0, -hw, z0), W_(x1, -hw, z1), W_(x1, hw, z1), W_(x0, hw, z0)])
    # the zone over the flight (the web app keeps shrubs off it)
    o = mb.xf @ Vector((-0.5, 0.0, 0.0))
    u = (mb.xf.to_3x3() @ Vector((0.0, 1.0, 0.0))).normalized()
    v = (mb.xf.to_3x3() @ Vector((1.0, 0.0, 0.0))).normalized()
    ENTRANCES.append(dict(o=[round(o.x, 2), round(o.y, 2)], u=[round(u.x, 4), round(u.y, 4)], v=[round(v.x, 4), round(v.y, 4)],
                          hw=round(hw + ch + 0.6, 2), len=round(x_top + 1.5, 2)))
    print('대강당 앞 돌계단: %d risers of %.3f m, landing %.2f m, head %.2f m out of the wall'
          % (n, r, F['landing'], xs[-1]))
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


# ============================================================================= 용재관 (demolished)
def yongjae():
    """용재관 (1957 - 2013), white painted concrete, from reference/용재관.jpg (April, 1990s, from 언더우드관 over the
    Underwood statue: the tower's fin face running off to the right, its north side to the lens, the wing on the left
    with the canopy at its foot), the mid-1950s photo of the first library building (slc.bc.ca/yonsei: the fin face
    square on, the V reliefs of its crown, the wing's groups of three tall lights, the gabled block behind, the lower
    hipped block beyond the tower) and the 1994 / 1997 aerial photos (the tower over the south block's roof).
    - the stair tower, six storeys: on its fin face (to 백양로) two narrow bays of steel windows, one a floor for
      five floors over a sunk panel, each between two slim fins, broad blank bays either side, the top floor a
      blank crown with a pointed arch in each window bay, a thin roof slab standing out all round, a penthouse and a
      mast; on its north and south sides two columns of small windows near the fin face, two a floor (the south
      side's all the way down, and east of them the stair's tall light between two fins over a door)
    - the north wing, three storeys under a dark hipped roof, 2.0 m back from the fin face: four bays of three tall
      lights between pilasters on its 백양로 front, a chimney box over its north end
    - the entrance in the corner: a one-storey porch with the notice board on its 백양로 side and the glass doors on
      its north side, under a flat canopy on one slim post, air-conditioner units on top; a flight down the bank
    - behind (the 1997 aerial photos): a three-storey block east of the tower along the south under a pale hipped
      roof, a three-storey link between them, and across a courtyard behind the wing a five-storey gabled block.
      Footprints, floor and ground: tools/build_campus.py YONGJAE."""
    parts = {b['id']: b for b in CAMPUS['buildings'] if b['name'] == '용재관'}
    f = parts[990001]['frame']
    (ox, oy), a = f['o'], f['ang']
    ca, sa = math.cos(a), math.sin(a)
    U = lambda u, v, z: (ox + u * ca - v * sa, oy + u * sa + v * ca, z)
    z0 = parts[990001]['base']
    fh = parts[990001]['height'] / parts[990001]['levels']
    st = dict(generic.STYLE['white'], bay=3.4)
    rnd = random.Random(1997)
    Wm = 'plaster_white'
    out = []

    def plane(ua, va, ub, vb):
        """The wall plane along (ua, va) -> (ub, vb) of a counter-clockwise outline: P(s, z, d), d outwards."""
        L = math.hypot(ub - ua, vb - va)
        tu, tv = (ub - ua) / L, (vb - va) / L
        return (lambda s, z, d=0.0: U(ua + tu * s + tv * d, va + tv * s - tu * d, z)), L

    def outline(uv):
        u0, u1, v0, v1 = uv
        return [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]

    def world2(uv):
        return [U(u, v, 0)[:2] for u, v in outline(uv)]

    def box(mb, u, v, z, su, sv, sz, mat, **kw):
        mb.box(U(u, v, z), (su, sv, sz), mat, rotz=a, **kw)

    def window(mb, P, w0, w1, zs, zh, d, cols, rows, sill=True):
        """A steel-framed window [w0, w1] x [zs, zh] in the wall P (its hole already left), d deep."""
        reveal(mb, P, w0, w1, zs, zh, d, Wm)
        glazing(mb, P, w0, w1, zs, zh, -d, cols, rows, 'frame_dark', fw=0.045)
        if sill:
            bar(mb, P, w0 - 0.08, zs - 0.05, w1 + 0.08, zs - 0.05, 0.1, -0.02, 0.1, Wm, ends=True)

    def simple_walls(mb, uv, nfl, z1, skip=()):
        pts = world2(uv)
        for i in range(4):
            if i not in skip:
                generic.wall_edge(mb, pts[i], pts[(i + 1) % 4], z0, z1, nfl, fh, st, rnd)

    # ------------------------------------------------------------------ the stair tower
    T = parts[990001]['frame']['uv']
    u0, u1, v0, v1 = T
    mb = MeshBuilder('lm_yongjae_tower')
    zr = z0 + 6 * fh                    # roof
    zp = zr + 0.85                      # top of the walls, under the roof slab
    Pw, Lw = plane(u0, v1, u0, v0)      # the fin face, s from its north corner
    Pn, Ln = plane(u1, v1, u0, v1)      # north side, s from the east
    Ps, Ls = plane(u0, v0, u1, v0)      # south side, s from the fin face
    Pe, Le = plane(u1, v0, u1, v1)
    for P, L in ((Pw, Lw), (Pn, Ln), (Ps, Ls), (Pe, Le)):
        flat_wall(mb, P, 0, L, z0 - 4.0, z0, 'concrete_dark')
    # The windows' storeys (reference/고증/3.13 「탑의 창」: the school site's two photos of 1996, edu.jpg from the
    # west and edu2.jpg from the yard before 대강당, the 1990s telephoto and the 2004 close views): 3.7 m apart, the
    # lowest window's sill a hand over the plinth's band, the fifth's head 1.3 storeys under the roof slab.
    tp = 3.7
    # fin face: blank bay | fin, window, fin | fin, window, fin | blank bay: four slim fins, the middle two 0.64 apart,
    # the window bays 0.1 back, each window filling its bay between the fins
    fins, rec = (2.8, 4.88, 5.52, 7.6), 0.1
    flat_wall(mb, Pw, 0.0, fins[0], z0, zp, Wm)
    flat_wall(mb, Pw, fins[3], Lw, z0, zp, Wm)
    Pr = lambda s, z, d=0.0: Pw(s, z, d - rec)
    flat_wall(mb, Pr, fins[1], fins[2], z0, zp, Wm)
    zc = z0 + 4 * tp + 2.8                                     # the crown, over the fifth window's head

    def crown(P, b0, b1):
        """the blank crown of a window bay: a pointed arch in relief, its foot on the fins"""
        bc = (b0 + b1) / 2
        flat_wall(mb, P, b0, b1, zc, zp, Wm)
        for sg in (-1, 1):
            bar(mb, P, bc + sg * (b1 - b0) / 2, zp - 2.15, bc, zp - 1.4, 0.1, 0.0, 0.06, Wm, ends=True)

    for b0, b1 in ((fins[0], fins[1]), (fins[2], fins[3])):
        bc = (b0 + b1) / 2
        w0, w1 = bc - 0.8, bc + 0.8
        wins = [(w0, w1, z0 + k * tp + 0.85, z0 + k * tp + 2.8) for k in range(5)]
        panels = [(w0, w1, zh + 0.25, zs - 0.2) for (_, _, _, zh), (_, _, zs, _) in zip(wins, wins[1:])]
        wall_holes(mb, Pr, b0, b1, z0, zc, Wm, wins + panels)
        for (_, _, zs, zh) in wins:
            window(mb, Pr, w0, w1, zs, zh, 0.15, 3, 4)
        for (_, _, za, zb) in panels:                          # the sunk panel under each window above
            reveal(mb, Pr, w0, w1, za, zb, 0.06, Wm)
            flat_wall(mb, Pr, w0, w1, za, zb, Wm, d=-0.06)
        crown(Pr, b0, b1)
    for sa_, sb_ in ((0.0, fins[0]), (fins[3], Lw)):           # the blank bays' plinth: rough-cut stone, a pale band
        flat_wall(mb, Pw, sa_, sb_, z0, z0 + 0.6, 'stone_ashlar', d=0.05)
        bar(mb, Pw, sa_, z0 + 0.65, sb_, z0 + 0.65, 0.1, 0.0, 0.07, 'stone_trim', ends=True)
    for s in fins:                                             # slim fins, the whole height, 0.28 proud of the wall
        bar(mb, Pw, s, z0, s, zp - 0.02, 0.22, -rec, 0.28, Wm, ends=True)
    # north and south sides: two columns of small windows near the fin face, two a floor, the upper one's head 0.2 over
    # the fin face's windows'.  On the north side they are seen over the wing's roof (under it the wing and the
    # porch stand against the wall); on the south side, open to the yard before 대강당, they go down all six storeys
    small = lambda k: ((z0 + k * tp + 0.8, z0 + k * tp + 1.55), (z0 + k * tp + 2.25, z0 + k * tp + 3.0))
    # the south side's stair light, east of them: one more window bay between two fins, glass from over the door at its
    # foot to the fifth window's head, a band of wall at each storey, the same pointed arch on its crown; a flat canopy
    # over the door
    sf0, sf1 = 6.5, 8.58
    g0, g1 = (sf0 + sf1) / 2 - 0.8, (sf0 + sf1) / 2 + 0.8
    Psr = lambda s, z, d=0.0: Ps(s, z, d - rec)
    for P, L, cols, floors in ((Pn, Ln, (Ln - 4.05, Ln - 2.5), range(3, 6)), (Ps, Ls, (2.5, 4.05), range(6))):
        holes = []
        for k in floors:
            for sc in cols:
                for za, zb in small(k):
                    holes.append((sc - 0.4, sc + 0.4, za, zb))
        if P is Ps:                                            # (a strip of its own by the fin: the fin's baked
            wall_holes(mb, P, 0.0, sf0 - 0.7, z0, zp, Wm, holes)   # shade stays in it, not smeared along the storeys)
            flat_wall(mb, P, sf0 - 0.7, sf0, z0, zp, Wm)
            flat_wall(mb, P, sf1, L, z0, zp, Wm)
        else:
            wall_holes(mb, P, 0.0, L, z0, zp, Wm, holes)
        for (w0, w1, za, zb) in holes:
            window(mb, P, w0, w1, za, zb, 0.16, 2, 2)
    lights = [(g0, g1, z0 + 2.55, z0 + tp + 0.3)]
    lights += [(g0, g1, z0 + k * tp + 0.65, z0 + (k + 1) * tp + 0.3) for k in (1, 2, 3)]
    lights += [(g0, g1, z0 + 4 * tp + 0.65, zc)]
    door = (g0 + 0.05, g1 - 0.05, z0, z0 + 2.1)
    wall_holes(mb, Psr, sf0, sf1, z0, zc, Wm, lights + [door])
    for (a_, b_, za, zb) in lights:
        reveal(mb, Psr, a_, b_, za, zb, 0.14, Wm)
        glazing(mb, Psr, a_, b_, za, zb, -0.14, 3, max(2, round((zb - za) / 0.85)), 'frame_dark', glass='glass_reflect',
                fw=0.045)
    reveal(mb, Psr, door[0], door[1], door[2], door[3], 0.14, Wm)
    glazing(mb, Psr, door[0], door[1], door[2], door[3], -0.14, 2, 1, 'frame_dark', glass='glass_door', fw=0.06)
    crown(Psr, sf0, sf1)
    for s in (sf0, sf1):
        bar(mb, Ps, s, z0, s, zp - 0.02, 0.22, -rec, 0.28, Wm, ends=True)
    box(mb, u0 + (sf0 + sf1) / 2, v0 - 0.65, z0 + 2.35, 3.0, 1.3, 0.2, Wm, mats={'top': 'roof_flat'})
    bar(mb, Pn, Ln - 1.4, z0 + 3.7, Ln - 1.4, zp - 0.1, 0.11, 0.06, 0.17, 'metal_dark', ends=True)    # downpipe
    flat_wall(mb, Pe, 0.0, Le, z0, zp, Wm)
    # the roof slab standing out 0.35 all round, a penthouse with its own slab towards the back, a mast
    um, vm = (u0 + u1) / 2, (v0 + v1) / 2
    box(mb, um, vm, zp + 0.13, u1 - u0 + 0.7, v1 - v0 + 0.7, 0.26, Wm, mats={'top': 'roof_flat'})
    pu0, pu1, pv0, pv1 = u1 - 5.2, u1 - 0.4, v0 + 3.0, v0 + 9.0
    box(mb, (pu0 + pu1) / 2, (pv0 + pv1) / 2, zp + 0.26 + 1.4, pu1 - pu0, pv1 - pv0, 2.8, Wm, skip=('bottom',))
    box(mb, (pu0 + pu1) / 2, (pv0 + pv1) / 2, zp + 0.26 + 2.9, pu1 - pu0 + 0.4, pv1 - pv0 + 0.4, 0.2, Wm,
        mats={'top': 'roof_flat'})
    box(mb, pu0 - 0.03, (pv0 + pv1) / 2, zp + 0.26 + 1.05, 0.06, 0.95, 2.1, 'frame_dark')            # its door
    mc = U(u0 + 3.0, vm, 0)
    mb.cylinder(mc[:2], 0.05, zp + 0.26, zp + 6.8, 'metal_dark', seg=6)              # a plain mast
    out.append(mb)

    # ------------------------------------------------------------------ the north wing
    Wg = parts[990002]['frame']['uv']
    wu0, wu1, wv0, wv1 = Wg
    mb = MeshBuilder('lm_yongjae_wing')
    zt = z0 + 3 * fh
    Pf, Lf = plane(wu0, wv1, wu0, wv0)  # its front to 백양로, s from the north end
    Pt, Lt = plane(wu1, wv1, wu0, wv1)  # the north end
    flat_wall(mb, Pf, 0, Lf, z0 - 4.0, z0, 'concrete_dark')
    flat_wall(mb, Pt, 0, Lt, z0 - 4.0, z0, 'concrete_dark')

    def lights3(P, s0, s1, nfl, z1):
        """Groups of three tall lights in the bays [s0, s1] of a front, a pilaster at each bay end."""
        lw, pier = 1.1, 0.32
        holes = []
        for k in range(nfl):
            zf = z0 + k * fh
            sc = (s0 + s1) / 2
            g0 = sc - (3 * lw + 2 * pier) / 2
            for j in range(3):
                holes.append((g0 + j * (lw + pier), g0 + j * (lw + pier) + lw, zf + 0.85, zf + 3.25))
        wall_holes(mb, P, s0, s1, z0, z1, Wm, holes)
        for (w0, w1, za, zb) in holes:
            window(mb, P, w0, w1, za, zb, 0.18, 2, 4)
    nb = 4
    bw = Lf / nb
    for k in range(nb):
        lights3(Pf, k * bw, (k + 1) * bw, 3, zt)
    for k in range(nb + 1):
        bar(mb, Pf, k * bw, z0, k * bw, zt - 0.05, 0.45, 0.0, 0.12, Wm, ends=True)
    # plinth: rough-cut stone under a pale band (reference/동문_이중윤/2004-09_용재관_날개_기단과_지하_창.jpg)
    for P_, L_ in ((Pf, Lf), (Pt, Lt)):
        flat_wall(mb, P_, 0, L_, z0, z0 + 0.6, 'stone_ashlar', d=0.05)
        mb.quad(P_(0, z0 + 0.6, 0.0), P_(0, z0 + 0.6, 0.05), P_(L_, z0 + 0.6, 0.05), P_(L_, z0 + 0.6, 0.0), 'stone_trim')
        bar(mb, P_, 0.0, z0 + 0.65, L_, z0 + 0.65, 0.1, 0.0, 0.07, 'stone_trim', ends=True)
    lights3(Pt, 0.0, Lt, 3, zt)
    for s in (0.0, Lt):
        bar(mb, Pt, s, z0, s, zt - 0.05, 0.45, 0.0, 0.12, Wm, ends=True)
    pts = world2(Wg)
    generic.wall_edge(mb, pts[1], pts[2], z0, zt, 3, fh, st, rnd)                  # the east side (mostly behind)
    cx, cy = U((wu0 + wu1) / 2, (wv0 + wv1) / 2, 0)[:2]
    generic.hip_roof(mb, cx, cy, wv1 - wv0, wu1 - wu0, a + math.pi / 2, zt, 'roof_slate', pitch=0.45, over=0.6)
    box(mb, (wu0 + wu1) / 2, wv1 - 2.2, zt + 2.6, 2.2, 1.6, 5.2, Wm, mats={'top': 'concrete'})    # chimney box
    out.append(mb)

    # ------------------------------------------------------------------ the entrance porch and its canopy
    Pq = parts[990006]['frame']['uv']
    qu0, qu1, qv0, qv1 = Pq
    mb = MeshBuilder('lm_yongjae_porch')
    zq = z0 + 3.4
    Pqw, Lqw = plane(qu0, qv1, qu0, qv0)           # its 백양로 side: the notice board
    Pqn, Lqn = plane(qu1, qv1, qu0, qv1)           # north side: the doors
    flat_wall(mb, Pqw, 0, Lqw, z0 - 4.0, zq, Wm)
    flat_wall(mb, Pqw, 0, Lqw, z0, z0 + 0.4, 'concrete', d=0.03)
    nb0, nb1 = 0.6, Lqw - 0.5                       # the board: green steel frame, posters
    flat_wall(mb, Pqw, nb0, nb1, z0 + 0.95, z0 + 2.35, 'metal_green', d=0.06)
    for k, (s0_, s1_) in enumerate(((nb0 + 0.1, nb0 + 1.3), (nb0 + 1.4, nb0 + 2.6), (nb0 + 2.7, nb1 - 0.1))):
        if s1_ - s0_ > 0.4:
            mb.face([Pqw(s0_, z0 + 1.05, 0.07), Pqw(s1_, z0 + 1.05, 0.07), Pqw(s1_, z0 + 2.25, 0.07), Pqw(s0_, z0 + 2.25, 0.07)],
                    'notice_posters', uvs=[(k / 3, 0), ((k + 1) / 3, 0), ((k + 1) / 3, 1), (k / 3, 1)])
    d0, d1 = 0.5, min(Lqn - 0.3, 0.5 + 2.4)        # the doors: four leaves of glass under a transom
    wall_holes(mb, Pqn, 0, Lqn, z0 - 4.0, zq, Wm, [(d0, d1, z0, z0 + 2.7)])
    reveal(mb, Pqn, d0, d1, z0, z0 + 2.7, 0.25, Wm)
    glazing(mb, Pqn, d0, d1, z0, z0 + 2.7, -0.25, 4, 2, 'frame_dark', fw=0.05, transom=z0 + 2.15)
    # the canopy: a flat slab over the porch and on out over the doors and the walk, one slim post at its corner
    cu0, cu1, cv0, cv1 = qu0 - 0.9, qu1, qv0, qv1 + 4.5
    box(mb, (cu0 + cu1) / 2, (cv0 + cv1) / 2, zq + 0.24, cu1 - cu0, cv1 - cv0, 0.48, Wm, mats={'top': 'roof_flat'})
    box(mb, cu0 + 0.45, cv1 - 0.45, z0 + zq / 2 - z0 / 2, 0.6, 0.6, zq - z0, Wm)          # (a stout square post: 2004)
    box(mb, cu0 + 0.45, cv1 - 0.45, z0 + 0.09, 0.62, 0.62, 0.18, 'frame_dark', skip=('bottom',))   # black skirting
    for P_, L_ in ((Pqw, Lqw), (Pqn, Lqn)):
        flat_wall(mb, P_, 0, L_, z0, z0 + 0.18, 'frame_dark', d=0.035)
    for k, (uu, vv) in enumerate(((qu0 + 0.9, qv0 + 1.6), (qu0 + 0.9, qv0 + 2.7), (qu0 + 1.4, qv1 + 1.0))):
        box(mb, uu, vv, zq + 0.48 + 0.32, 0.36, 0.9, 0.64, 'plaster_white')                # air conditioners
        box(mb, uu - 0.19, vv, zq + 0.48 + 0.32, 0.02, 0.5, 0.5, 'metal_dark')
    out.append(mb)

    # ------------------------------------------------------------------ the blocks behind
    E = parts[990003]['frame']['uv']
    mb = MeshBuilder('lm_yongjae_east')
    eu0, eu1, ev0, ev1 = E
    ze = z0 + 5 * fh
    # The book stacks (reference/동문_이중윤/2004-09_용재관_맞배_동_북쪽_면과_바깥_계단.jpg · 2004_용재관_맞배_동_박공.jpg,
    # and the July 1997 scans 26/15 · 27/16, reference/고증/3.13 「맞배 동」): three tiers of two stack levels, not five
    # floors of rooms.  A low gable between end walls that stand a hand over the roof; narrow lights in tall sunk
    # panels on the long sides; on the north end three bays west of the middle (grilles, tall lights, lights over a
    # small square one), two slits under the peak, and the outside stair on its two concrete piers.
    TIER, pitch, over = 5.8, 0.32, 0.5
    um_, h_ = (eu0 + eu1) / 2, (eu1 - eu0) / 2 * pitch
    zre, zeo = ze + h_, ze - over * pitch
    PEw, LEw = plane(eu0, ev1, eu0, ev0)            # west side, s from the north end
    PEe, LEe = plane(eu1, ev0, eu1, ev1)            # east side, s from the south end
    PEn, LEn = plane(eu1, ev1, eu0, ev1)            # north end, s from its east corner
    PEs, LEs = plane(eu0, ev0, eu1, ev0)            # south end, s from its west corner
    for P, L in ((PEw, LEw), (PEe, LEe), (PEn, LEn), (PEs, LEs)):
        flat_wall(mb, P, 0, L, z0 - 4.0, z0, 'concrete_dark')
    tz = lambda k: z0 + 0.2 + k * TIER

    def slot(P, sc, za, zb, glass):
        """a sunk panel 0.9 wide, the narrow light(s) glass = [(za, zb), ...] at its left edge, a sill under it"""
        reveal(mb, P, sc - 0.45, sc + 0.45, za, zb, 0.22, Wm)
        flat_wall(mb, P, sc - 0.45, sc + 0.45, za, zb, Wm, d=-0.22)
        for ga, gb in glass:
            glazing(mb, P, sc - 0.41, sc - 0.03, ga, gb, -0.2, 1, max(1, round((gb - ga) / 0.9)), 'frame_dark', fw=0.04)
        bar(mb, P, sc - 0.5, za - 0.05, sc + 0.5, za - 0.05, 0.1, -0.02, 0.1, Wm, ends=True)

    def grille(P, a, b, za, zb):
        """a light behind a steel lattice"""
        reveal(mb, P, a, b, za, zb, 0.18, Wm)
        glazing(mb, P, a, b, za, zb, -0.18, 2, max(2, round((zb - za) / 0.35)), 'metal_dark', fw=0.03)

    # (the long sides: fourteen bays 1.2 m apart down the middle of each, the 1996 - 1999 scans unfolded on the walls'
    # planes, reference/고증/3.13 「맞배 동의 네 면」; the east side one tall narrow light a tier, 1.9 - 4.9 m over its foot)
    nbay, pbay = 14, 1.2
    for P, L, panels in ((PEw, LEw, True), (PEe, LEe, False)):
        cs = [L / 2 + (k - (nbay - 1) / 2) * pbay for k in range(nbay)]
        holes = []
        for sc in cs:
            if panels:
                holes += [(sc - 0.3, sc + 0.3, tz(0) + 0.8, tz(0) + 2.9), (sc - 0.3, sc + 0.3, tz(0) + 3.7, tz(0) + 5.1)]
            else:
                holes.append((sc - 0.25, sc + 0.25, tz(0) + 1.9, tz(0) + 4.9))
            for k in (1, 2):
                if panels:
                    holes.append((sc - 0.45, sc + 0.45, tz(k) + 0.6, tz(k) + 5.4))
                else:
                    holes.append((sc - 0.25, sc + 0.25, tz(k) + 1.9, tz(k) + 4.9))
        wall_holes(mb, P, 0.0, L, z0, ze, Wm, holes)
        for (a_, b_, za, zb) in holes:
            if b_ - a_ > 0.8:
                slot(P, (a_ + b_) / 2, za, zb, [(zb - 2.3, zb - 0.12)])
            elif za < tz(1):
                grille(P, a_, b_, za, zb)
            else:
                window(mb, P, a_, b_, za, zb, 0.18, 1, 2)
        # the eaves: a white soffit, a dark gutter, two downpipes
        mb.quad(P(0, ze, 0), P(L, ze, 0), P(L, zeo, over), P(0, zeo, over), 'plaster_white')
        bar(mb, P, 0.0, zeo + 0.02, L, zeo + 0.02, 0.14, over - 0.02, over + 0.12, 'metal_dark', ends=True)
        for sd in (L / 2 - 3.6, L / 2 + 3.6):                   # (the scans: two downpipes on each side, between bays)
            bar(mb, P, sd, z0 + 0.3, sd, zeo - 0.05, 0.11, 0.06, 0.17, 'metal_dark', ends=True)
    mb.face([U(eu0 - over, ev0, zeo), U(um_, ev0, zre), U(um_, ev1, zre), U(eu0 - over, ev1, zeo)], 'roof_slate')
    mb.face([U(eu1 + over, ev1, zeo), U(um_, ev1, zre), U(um_, ev0, zre), U(eu1 + over, ev0, zeo)], 'roof_slate')
    # the end walls: up to the roof and 0.35 over it, a thin coping along the slopes, short kneelers over the eaves
    PAR = 0.35
    for P, L in ((PEn, LEn), (PEs, LEs)):
        top = lambda s: ze + PAR + (L / 2 - abs(s - L / 2)) * pitch
        # both ends: three narrow bays either side of the middle, 3.05, 4.25 and 5.5 m out, and a light in the middle (on
        # the north end the stair's doors), three tiers of them (the 1996 - 1999 scans unfolded on the ends' planes,
        # reference/고증/3.13 「맞배 동의 네 면」); on the north end the bays west of the middle as the 2004 photos have them
        # (grilles, tall lights, lights over a small square one)
        west = [L / 2 + o_ for o_ in (3.05, 4.25, 5.5)]
        east = [L / 2 - o_ for o_ in (3.05, 4.25, 5.5)]
        cols = west + east + ([] if P is PEn else [L / 2])
        holes = [(bc - 0.4, bc + 0.4, tz(0) + 0.8, tz(0) + 4.7) for bc in cols]
        holes += [(bc - 0.4, bc + 0.4, tz(1) + 0.6, tz(1) + 5.0) for bc in cols]
        holes += [(bc - 0.4, bc + 0.4, tz(2) + 0.5, tz(2) + 4.9) for bc in cols if not (P is PEn and bc in west[1:])]
        if P is PEn:
            holes += [(bc - 0.45, bc + 0.45, tz(2) + 0.5, tz(2) + 4.9) for bc in west[1:]]
        wall_holes(mb, P, 0.0, L, z0, ze, Wm, holes)
        for (a_, b_, za, zb) in holes:
            if b_ - a_ > 0.85:
                slot(P, (a_ + b_) / 2, za, zb, [(zb - 2.1, zb - 0.12), (za + 1.2, za + 1.8)])
            elif za < tz(1):
                grille(P, a_, b_, za, zb)
            else:
                window(mb, P, a_, b_, za, zb, 0.18, 1, 5)
        slits = [(L / 2 - 0.55, L / 2 - 0.25), (L / 2 + 0.25, L / 2 + 0.55)]
        zs0, zs1 = ze + 0.7, ze + 1.7
        # the gable over the eaves line, the two slits left out of it
        cuts = [0.0, slits[0][0], slits[0][1], slits[1][0], slits[1][1], L]
        for a_, b_ in zip(cuts, cuts[1:]):
            if (a_, b_) in slits:
                mb.face([P(a_, ze, 0), P(b_, ze, 0), P(b_, zs0, 0), P(a_, zs0, 0)], Wm)
                mb.face([P(a_, zs1, 0), P(b_, zs1, 0), P(b_, top(b_), 0), P(a_, top(a_), 0)], Wm)
                window(mb, P, a_, b_, zs0, zs1, 0.16, 1, 1, sill=False)
            else:
                mid = [L / 2] if a_ < L / 2 < b_ else []
                mb.face([P(a_, ze, 0), P(b_, ze, 0), P(b_, top(b_), 0)] + [P(m, top(m), 0) for m in mid] + [P(a_, top(a_), 0)], Wm)
        mb.face([P(L, ze, -0.25), P(0.0, ze, -0.25), P(0.0, top(0.0), -0.25), P(L / 2, top(L / 2), -0.25),
                 P(L, top(L), -0.25)], Wm)                                           # (its back, over the roof)
        for e0, e1 in ((0.0, L / 2), (L / 2, L)):                  # (not sa: that is the frame's sine, U above)
            bar(mb, P, e0, top(e0) + 0.04, e1, top(e1) + 0.04, 0.08, -0.29, 0.04, Wm, ends=True)
        for s in (-0.02, L + 0.02):
            bar(mb, P, s, ze - 0.3, s, ze + PAR + 0.1, 0.3, -0.25, 0.06, Wm, ends=True)
    out.append(mb)

    # the outside stair on the north end (the same two photos; the 1997 scan 27/16 has its zigzag against the wall):
    # two lanes along the wall, flights of eleven risers between landings at the west end (the doors, 3.6 m apart) and
    # the east end, on a broad concrete pier at the north-west corner and a slim one at the north-east, a glass lean-to
    # over the top landing.  Not walked (campus.json colliders: tools/build_campus.py YJ_STAIR97).
    mb = MeshBuilder('lm_yongjae_stair')
    Cm = 'concrete'

    def pbox(s0, s1, za, zb, d0, d1, mat, skip=()):
        A, B, C, D = (s0, d0), (s1, d0), (s1, d1), (s0, d1)
        if 'top' not in skip:
            mb.quad(PEn(s0, zb, d0), PEn(s0, zb, d1), PEn(s1, zb, d1), PEn(s1, zb, d0), mat)
        if 'bottom' not in skip:
            mb.quad(PEn(s0, za, d0), PEn(s1, za, d0), PEn(s1, za, d1), PEn(s0, za, d1), mat)
        for (sa, da), (sb, db) in ((A, B), (B, C), (C, D), (D, A)):
            # (side quads wound so that their normals point out of the box in the plane's left-handed (s, d) frame)
            mb.quad(PEn(sb, za, db), PEn(sa, za, da), PEn(sa, zb, da), PEn(sb, zb, db), mat)

    def rail(pts, d):
        """a steel railing along the polyline pts [(s, z), ...] (the walking line) at depth d: top rail, mid rail, posts"""
        for (sa, za), (sb, zb) in zip(pts, pts[1:]):
            for h_ in (1.0, 0.5):
                rod(mb, PEn(sa, za + h_, d), PEn(sb, zb + h_, d), 0.022, 'metal_dark', seg=5)
            n_ = max(1, round(math.hypot(sb - sa, zb - za) / 0.9))
            for k in range(n_ + 1):
                t = k / n_
                s_, z_ = sa + (sb - sa) * t, za + (zb - za) * t
                rod(mb, PEn(s_, z_, d), PEn(s_, z_ + 1.0, d), 0.018, 'metal_dark', seg=5)

    sW0, sW1, sE0, sE1 = LEn / 2 - 0.45, LEn / 2 + 0.85, LEn / 2 - 4.65, LEn / 2 - 3.35     # the two ends' landings
    dI0, dI1, dO0, dO1 = 0.08, 1.24, 1.32, 2.5                                              # inner and outer lanes
    NR, RISE = 11, 1.8 / 11
    TREAD = (sW0 - sE1) / (NR - 1)
    for i in range(6):                                           # flights: odd ones up to the east in the outer lane
        zl = z0 + i * 1.8
        east = i % 2 == 0
        d0, d1 = (dO0, dO1) if east else (dI0, dI1)
        f0 = sW0 if east else sE1                                # (the flight's foot and head along the wall)
        sg = -1 if east else 1
        for k in range(NR - 1):
            s0, s1 = sorted((f0 + sg * k * TREAD, f0 + sg * (k + 1) * TREAD))
            pbox(s0, s1, zl + (k + 1) * RISE - 0.16, zl + (k + 1) * RISE, d0, d1, Cm)
        f1 = f0 + sg * (NR - 1) * TREAD
        bar(mb, PEn, f0, zl - 0.14, f1, zl + 1.8 - RISE - 0.14, 0.16, d0, d1, Cm, ends=True)        # the waist under them
        rail([(f0, zl + RISE), (f1, zl + 1.8)], d1)
        if east:
            rail([(f0, zl + RISE), (f1, zl + 1.8)], d0)
    for i in range(1, 7):                                        # landings: east at 1.8, 5.4, 9.0; west at 3.6, 7.2, 10.8
        zl = z0 + i * 1.8
        s0, s1 = (sE0, sE1) if i % 2 else (sW0, sW1)
        pbox(s0, s1, zl - 0.2, zl, dI0, dO1, Cm)
        send = s0 if i % 2 else s1
        rail([(s0, zl), (s1, zl)], dO1)
        for da, db in ((dI0, dO1),):
            for h_ in (1.0, 0.5):
                rod(mb, PEn(send, zl + h_, da), PEn(send, zl + h_, db), 0.022, 'metal_dark', seg=5)
        if i % 2 == 0:                                           # a steel door in the wall
            flat_wall(mb, PEn, sW0 + 0.15, sW0 + 1.05, zl, zl + 2.1, 'frame_dark', d=0.03)
    zpier = z0 + 10.8 + 1.5
    pbox(sW1 - 0.95, sW1, z0 - 1.5, zpier, dO1, dO1 + 0.45, Cm, skip=('bottom',))            # the piers
    pbox(sE0, sE0 + 0.4, z0 - 1.5, zpier, dO1, dO1 + 0.4, Cm, skip=('bottom',))
    zc = z0 + 10.8 + 2.9                                         # the lean-to: green glass on two steel arms
    mb.quad(PEn(sW0 - 0.2, zc - 0.7, dO1), PEn(sW1 + 0.2, zc - 0.7, dO1), PEn(sW1 + 0.2, zc, 0.05), PEn(sW0 - 0.2, zc, 0.05),
            'glass_green')
    mb.quad(PEn(sW0 - 0.2, zc, 0.05), PEn(sW1 + 0.2, zc, 0.05), PEn(sW1 + 0.2, zc - 0.7, dO1), PEn(sW0 - 0.2, zc - 0.7, dO1),
            'glass_green')
    for s_ in (sW0 - 0.2, sW1 + 0.2):
        rod(mb, PEn(s_, zc + 0.03, 0.05), PEn(s_, zc - 0.67, dO1), 0.03, 'metal_dark', seg=5)
    out.append(mb)

    S = parts[990004]['frame']['uv']
    mb = MeshBuilder('lm_yongjae_south')
    zs_ = z0 + 3 * fh
    simple_walls(mb, S, 3, zs_)
    cx, cy = U((S[0] + S[1]) / 2, (S[2] + S[3]) / 2, 0)[:2]
    generic.hip_roof(mb, cx, cy, S[1] - S[0], S[3] - S[2], a, zs_, 'roof_cement', pitch=0.45, over=0.6)
    out.append(mb)

    K = parts[990005]['frame']['uv']
    mb = MeshBuilder('lm_yongjae_link')
    nk = parts[990005]['levels']
    zk = z0 + nk * fh
    simple_walls(mb, K, nk, zk + 0.9)
    generic.parapet_and_roof(mb, world2(K), zk, st, rnd, clutter=False)
    out.append(mb)

    # ------------------------------------------------------------------ the steps down the 진달래동산
    # (tools/build_campus.py YJ_WALK: from the canopy north-north-west down the bank to the east fork; reference/고증/3.13
    # 「진달래동산」: the walk and its steps, the ground laid on one grade along them).  One short flight at the level
    # ground's edge (2026-11-17, before) kept its landing at the floor 0.3 - 0.6 m over the bank, its east side up to 1 m,
    # and left the rest a paved slope of 25 - 37 %: the steps now go down with the ground all the way, a riser wherever
    # the ground under the walk has fallen one rise, so that every tread sits on the bank
    mb = MeshBuilder('lm_yongjae_flight')
    du, dv = -7.0, 9.0
    dl = math.hypot(du, dv)
    du, dv = du / dl, dv / dl
    wx, wy = U(-4.0, 22.8, 0)[:2]                      # (on the level ground, the walk's bend)
    dx, dy = du * ca - dv * sa, du * sa + dv * ca      # the walk's direction (world): local -y
    mb.xf = local_frame(wx, wy, math.atan2(dx, -dy), z0)
    walk = next((p_['pts'] for p_ in CAMPUS.get('paths', []) if p_.get('w') == 2.6 and len(p_['pts']) == 3
                 and math.hypot(p_['pts'][1][0] - wx, p_['pts'][1][1] - wy) < 0.3), None)
    # (the flight stops at the east fork's kerb, 4.2 m short of where the walk's line meets the drive: the last treads lay
    # on the asphalt of the junction, where the 1997 aerial photo, frame 26/15, has the walk run out into the open road)
    t_end = math.hypot(walk[2][0] - wx, walk[2][1] - wy) - 0.6 - 4.2 if walk else 11.0
    step_walk(mb, 2.6, t_end, local_ground(mb), mat='stone_step', kerb_mat='concrete')
    out.append(mb)
    return out


# ============================================================================= 음악관 서쪽 계단 (「음대 계단」)
# The stone's outline in reference/동문_이중윤/졸업식날_공대_앞_선돌.jpg, seen from the north-north-east: height over the
# grass and its left (east) and right (west) edge from the middle of its foot, in metres at 2.6 m (the photo's pixels
# through its own perspective: the horizon on row 1225, a 57 mm lens, 7.3 m off; tools/make_textures.py eng_stone_tex
# holds the pixels).  0.56 m wide at the grass, 0.30 m from half its height up, the east edge hollow and the west one
# flaring to the foot, so that the head stands 0.16 m east of the foot; a rounded head
ENG_STONE_EDGE = [(0.0, -0.279, 0.279), (0.11, -0.277, 0.277), (0.248, -0.272, 0.272), (0.387, -0.267, 0.262),
                  (0.528, -0.254, 0.248), (0.669, -0.238, 0.235), (0.811, -0.224, 0.215), (0.954, -0.225, 0.19),
                  (1.099, -0.222, 0.164), (1.244, -0.217, 0.141), (1.39, -0.218, 0.121), (1.538, -0.231, 0.101),
                  (1.686, -0.244, 0.08), (1.836, -0.262, 0.054), (1.986, -0.275, 0.03), (2.138, -0.297, 0.006),
                  (2.291, -0.307, -0.006), (2.445, -0.309, -0.018), (2.491, -0.303, -0.024), (2.553, -0.279, -0.042),
                  (2.581, -0.24, -0.058), (2.6, -0.173, -0.097)]


def eng_stone():
    """The standing stone before 제1공학관 (campus.json eng_stone; reference/고증/3.8_제1공학관.md 「앞마당의 선돌」): a slender
    natural stone set upright in the lawn.  Its north face is the one in reference/동문_이중윤/졸업식날_공대_앞_선돌.jpg: the
    outline is ENG_STONE_EDGE and the skin the photo's own stone, unrolled round it (materials.json stone_menhir,
    tools/make_textures.py eng_stone_tex: the photographed face on the north half, its mirror on the south).  Its
    thickness from the roadview of 2011-04 (1017220165 - 167, looking west: as thick as it is wide, 0.3 m at the head
    and 0.5 m at the foot, the south edge upright and the north one flaring to the foot).  Local frame: pos, rotated
    rot degrees, -y the photographed face, +x the photo's right; h the height, w and d the foot's width and
    thickness; the foot sunk 0.3 m."""
    E = CAMPUS.get('eng_stone')
    if not E:
        return []
    import random
    rr = random.Random(1997)
    mb = MeshBuilder('lm_eng_stone')
    (x, y), h, w, d = E['pos'], E['h'], E['w'], E['d']
    g = min(ground_top(x + dx, y + dy) for dx in (-w / 2, w / 2) for dy in (-d / 2, d / 2))
    mb.xf = local_frame(x, y, math.radians(E.get('rot', 0.0)), g - 0.3)
    kz, kx = h / 2.6, w / 0.558
    K, n = 20, 2.7                                            # (points round it; the section a rounded square)
    # a few slow waves over the skin: the section's corners and flats wander up the stone
    waves = [(rr.uniform(0.02, 0.05), rr.choice((2, 3, 3, 4)), rr.uniform(0, 6.28), rr.uniform(1.5, 4.0), rr.uniform(0, 6.28))
             for _ in range(5)]
    rings = []                                                 # (z over the sunk foot, v, [(x, y)])
    for z_, xl, xr in [(-0.3 / kz, *ENG_STONE_EDGE[0][1:])] + ENG_STONE_EDGE:
        xl, xr = xl * kx, xr * kx
        t = (xr - xl) * d / w * 1.05                          # (the thickness: as the width, by the foot's)
        yb = 0.42 * d                                          # (the south edge upright)
        ring = []
        for k in range(K):
            a = 2 * math.pi * k / K
            c_, s_ = math.cos(a), math.sin(a)
            q = 1.0 + sum(am * math.sin(m_ * a + ph + fz * z_ + pz) for am, m_, ph, fz, pz in waves)
            ring.append((math.copysign(abs(c_) ** (2 / n), c_) * q, math.copysign(abs(s_) ** (2 / n), s_) * q))
        x0, x1 = min(p_[0] for p_ in ring), max(p_[0] for p_ in ring)
        y0, y1 = min(p_[1] for p_ in ring), max(p_[1] for p_ in ring)
        rings.append((z_ * kz + 0.3, max(0.0, z_ / 2.6),
                      [(xl + (p_[0] - x0) / (x1 - x0) * (xr - xl), yb - t + (p_[1] - y0) / (y1 - y0) * t) for p_ in ring]))
    U = lambda k: 0.75 + k / K                                 # (u round it: the photographed face's middle at 0.5)
    for (za, va, ra), (zb, vb, rb) in zip(rings, rings[1:]):
        for k in range(K):
            k2 = (k + 1) % K
            mb.face([(*ra[k], za), (*ra[k2], za), (*rb[k2], zb), (*rb[k], zb)], 'stone_menhir', smooth='eng_stone',
                    uvs=[(U(k), va), (U(k + 1), va), (U(k + 1), vb), (U(k), vb)])
    zt, vt, tr = rings[-1]
    c = (sum(p_[0] for p_ in tr) / K, sum(p_[1] for p_ in tr) / K)
    for k in range(K):
        mb.face([(*tr[k], zt), (*tr[(k + 1) % K], zt), (*c, zt + 0.012 * kz)], 'stone_menhir', smooth='eng_stone',
                uvs=[(U(k), vt), (U(k + 1), vt), (U(k + 0.5), 0.995)])
    print('제1공학관 앞 선돌: (%.1f, %.1f) %.1f m' % (x, y, h))
    return [mb]


def music_stair():
    """The long flight from 음악관's west yard down the wooded bank to 대강당's south-east corner (campus.json music_stair,
    tools/build_campus.py MUSIC_STAIR97): its line and length from the leafless scans of 1996, its look from
    reference/동문_이중윤/2004_음대_계단_*.jpg: one straight run of concrete treads between low sloping concrete cheeks,
    a short landing after every nine or ten risers (the flights as build_campus.py laid them: `nose`, the risers' places
    down the line, `rise`, `z0` the head's level), and stainless handrails on both cheeks (posts, a top rail, a bottom
    rail over the cheek, close upright bars between, a grab rail on brackets inside the top rail), level over each
    landing (reference/고증/3.11 「서쪽 계단」)."""
    M = CAMPUS.get('music_stair')
    if not M:
        return []
    (tx, ty), (fx, fy) = M['top'], M['foot']
    L = math.hypot(fx - tx, fy - ty)
    dx, dy = (fx - tx) / L, (fy - ty) / L
    mb = MeshBuilder('lm_music_stair')
    mb.xf = local_frame(tx, ty, math.atan2(dx, -dy), M['z0'])               # (local -y: down the flight)
    gl = local_ground(mb)
    W, r, nose = M['w'], M['rise'], M['nose']
    hw, kw, kh = W / 2, 0.22, 0.12                                           # (cheek: width, over the treads)
    N = len(nose)
    starts, ends = [0.0] + nose, nose + [L]
    # each tread: its top and its riser between the cheeks, over a block down into the bank whose sides stand 5 cm
    # into the cheeks (not in the cheeks' faces) and whose top is the next tread's level (hidden).  The bake reads a
    # quad's light at its corners (blender/bake.py), so no visible face has a corner inside another solid: the top
    # starts 1 cm in front of the riser above (a strip for the crease), the riser spans one rise only, and both come in
    # three strips across (the cheeks and the rails shade the corners by them; as yj_bank_stair)
    hb, xs = hw + 0.05, (-hw, -hw + 0.4, hw - 0.4, hw)
    for k, (t0, t1) in enumerate(zip(starts, ends)):
        zt = -r * k
        lo = min(min(gl(x_, -tt) for x_ in (-hb, 0.0, hb) for tt in (t0, t1)), zt) - 0.6
        last = k == N
        zb = zt - (0.05 if last else r)
        mb.box((0.0, -(t0 + t1) / 2, (zb + lo) / 2), (2 * hb, t1 - t0, zb - lo), 'concrete', skip=('top', 'bottom'))
        for xa, xb in zip(xs, xs[1:]):
            for ta, tb in ([(t0, t1)] if k == 0 else [(t0, t0 + 0.01), (t0 + 0.01, t1)]):
                mb.quad((xa, -ta, zt), (xa, -tb, zt), (xb, -tb, zt), (xb, -ta, zt), 'concrete')
            mb.quad((xa, -t1, zb), (xb, -t1, zb), (xb, -t1, zt), (xa, -t1, zt), 'concrete')   # (the foot's: the block's below)
    W_ = lambda lx, ly, lz: tuple(mb.xf @ Vector((lx, ly, lz)))
    # walked: a ramp through the nosings within a flight, level over the head, each landing and the foot
    pts = [(0.0, 0.0)] + [(t_, -r * k) for k, t_ in enumerate(nose)] + [(L, -r * N)]
    for (ta, za), (tb, zb) in zip(pts, pts[1:]):
        flat = tb - ta > 0.45                                               # (the head, a landing, the foot)
        zb_ = za if flat else zb
        WALK_FACES.append([W_(-hw, -ta + 0.05, za), W_(hw, -ta + 0.05, za), W_(hw, -tb - 0.05, zb_), W_(-hw, -tb - 0.05, zb_)])
        if flat and tb < L:
            WALK_FACES.append([W_(-hw, -tb + 0.05, za), W_(hw, -tb + 0.05, za), W_(hw, -tb - 0.05, zb), W_(-hw, -tb - 0.05, zb)])

    # the line the cheeks and rails follow: through the nosings down a flight, level over the head, the landings and
    # the foot (one tread past a flight's last nosing, where its landing starts)
    rl = [(0.0, 0.0)]
    for k, t_ in enumerate(nose):
        if k == 0 or t_ - nose[k - 1] > 0.45:
            rl.append((t_, -r * k))
        if k == N - 1 or nose[k + 1] - t_ > 0.45:
            gap = (nose[k + 1] if k < N - 1 else L) - t_
            rl.append((t_ + min(0.3, gap / 2), -r * (k + 1)))
    rl.append((L, -r * N))
    rl = [q for i, q in enumerate(rl) if i == 0 or q[0] - rl[i - 1][0] > 1e-3]

    def at(t):
        for (ta, za), (tb, zb) in zip(rl, rl[1:]):
            if t <= tb:
                return za + (zb - za) * (t - ta) / max(tb - ta, 1e-6)
        return rl[-1][1]
    ck = r + kh                                   # (the cheek's top over the line: a rise, so it clears every tread)
    # the cheeks: sloping concrete walls along the line, down into the bank
    for sg in (-1, 1):
        xi, xo = sg * hw, sg * (hw + kw)
        for (ta, za), (tb, zb) in zip(rl, rl[1:]):
            m = max(1, int(math.ceil((tb - ta) / 1.0)))
            for j in range(m):
                sa, sb = ta + (tb - ta) * j / m, ta + (tb - ta) * (j + 1) / m
                ua, ub = at(sa) + ck, at(sb) + ck
                lo = min(gl(x_, -tt) for x_ in (xi, xo) for tt in (sa, sb)) - 0.5
                lo = min(lo, min(ua, ub) - 1.0)
                quad = (lambda p, q, u, v: mb.quad(p, q, u, v, 'concrete')) if sg > 0 else (lambda p, q, u, v: mb.quad(q, p, v, u, 'concrete'))
                quad((xi, -sa, ua), (xi, -sb, ub), (xo, -sb, ub), (xo, -sa, ua))              # top
                quad((xo, -sa, ua), (xo, -sb, ub), (xo, -sb, lo), (xo, -sa, lo))              # outer face
                quad((xi, -sa, lo), (xi, -sb, lo), (xi, -sb, ub), (xi, -sa, ua))              # inner face
        for t_, zt_ in ((0.0, at(0.0)), (L, at(L))):                                       # the ends
            lo = min(gl(sg * hw, -t_), gl(sg * (hw + kw), -t_)) - 0.5
            p0, p1 = (xi, -t_), (xo, -t_)
            if (t_ == 0.0) == (sg > 0):
                p0, p1 = p1, p0
            mb.quad((p0[0], p0[1], lo), (p1[0], p1[1], lo), (p1[0], p1[1], zt_ + ck), (p0[0], p0[1], zt_ + ck), 'concrete')

    # handrails on the cheeks
    H, HB, HG = 0.9, ck + 0.1, 0.78                       # top rail, bottom rail, grab rail: over the line
    t_a, t_b = 0.15, L - 0.15
    rail = [(t_a, at(t_a))] + [q for q in rl if t_a < q[0] < t_b] + [(t_b, at(t_b))]
    for sg in (-1, 1):
        xr = sg * (hw + kw / 2)
        xg = sg * (hw - 0.07)                                               # (the grab rail, inside)
        for (ta, za), (tb, zb) in zip(rail, rail[1:]):
            rod(mb, (xr, -ta, za + H), (xr, -tb, zb + H), 0.024, 'chrome', seg=8)
            rod(mb, (xr, -ta, za + HB), (xr, -tb, zb + HB), 0.012, 'chrome', seg=6)
            rod(mb, (xg, -ta, za + HG), (xg, -tb, zb + HG), 0.019, 'chrome', seg=8)
        posts = []
        for (ta, _), (tb, _) in zip(rail, rail[1:]):                        # at the kinks and every 1.5 m or so
            m = max(1, int(round((tb - ta) / 1.5)))
            posts += [ta + (tb - ta) * j / m for j in range(m)]
        posts.append(rail[-1][0])
        for t_ in posts:
            z_ = at(t_)
            rod(mb, (xr, -t_, z_ + ck), (xr, -t_, z_ + H), 0.022, 'chrome', seg=8, caps=True)
            rod(mb, (xr, -t_, z_ + HG - 0.07), (xg, -t_, z_ + HG - 0.07), 0.009, 'chrome', seg=4)   # the bracket
            rod(mb, (xg, -t_, z_ + HG - 0.07), (xg, -t_, z_ + HG), 0.009, 'chrome', seg=4)
        t_ = t_a + 0.06
        while t_ < t_b - 0.03:                                              # close upright bars
            z_ = at(t_)
            rod(mb, (xr, -t_, z_ + HB), (xr, -t_, z_ + H), 0.008, 'chrome', seg=4)
            t_ += 0.12
    print('음대 계단: %d risers of %.3f m, %.1f m down, %d bends in its rails a side' % (N, r, r * N, len(rail)))
    return [mb]


def yj_bank_stair():
    """The flight up the bank in front of 용재관, from the yard north of 대강당 (campus.json yj_bank_stair, tools/build_campus.py
    YJ_BANK97; reference/고증/3.13.1 「둑 계단과 발치 옹벽」): one straight run from the foot of the rubble wall (yj_bank_wall) to the
    level ground, bearing 16 deg as the 1996 winter scans' pale strip and edu2.jpg's cheeks have it, the risers at `nose`
    (distances down the line from the head; `rise` each, `z0` the head's level).  Light stone treads between solid cheeks
    with a pale coping parallel to the flight (`ck` over the line through the nosings, `kw` wide), square ends at the
    foot in line with the wall; no handrail (edu2.jpg).  Local frame as music_stair: -y down the flight."""
    M = CAMPUS.get('yj_bank_stair')
    if not M:
        return []
    return bank_flight(M, 'lm_yj_bank_stair', '용재관 앞 둑 계단')


def alumni_flights():
    """The three flights up the bank before 동문회관's drive from 성산로's sidewalk, where the planted bed breaks (campus.json
    alumni_flights, tools/alumni97.py flights; reference/고증/3.28 「앞 비탈과 세 계단」): as yj_bank_stair, the cheeks'
    copings no lower than the bank beside them (`ctop`)"""
    return [m for k, M in enumerate(CAMPUS.get('alumni_flights', []))
            for m in bank_flight(M, 'lm_alumni_flight_%d' % k, '동문회관 앞 계단 %d' % k)]


def bank_flight(M, name, label):
    """one straight flight down a bank between solid cheeks (yj_bank_stair, alumni_flights): `top` · `foot`, `w`, `kw`, `ck`,
    `z0`, `rise`, `nose`; `ctop` (optional): the ground beside the cheeks over z0 every 0.5 m down the line"""
    (tx, ty), (fx, fy) = M['top'], M['foot']
    L = math.hypot(fx - tx, fy - ty)
    dx, dy = (fx - tx) / L, (fy - ty) / L
    mb = MeshBuilder(name)
    mb.xf = local_frame(tx, ty, math.atan2(dx, -dy), M['z0'])
    gl = local_ground(mb)
    W, r, nose, kw, ck = M['w'], M['rise'], M['nose'], M['kw'], M['ck']
    hw, hb = W / 2, W / 2 + 0.05
    xs = (-hw, -hw + 0.4, hw - 0.4, hw)
    N = len(nose)
    starts, ends = [0.0] + nose, nose + [L]
    # each tread: its top and its riser between the cheeks, in three strips across, over a block down into the bank
    # whose sides stand 5 cm into the cheeks and whose top is the next tread's level (as music_stair: the bake reads a
    # quad's light at its corners)
    for k, (t0, t1) in enumerate(zip(starts, ends)):
        zt = -r * k
        lo = min(min(gl(x_, -tt) for x_ in (-hb, 0.0, hb) for tt in (t0, t1)), zt) - 0.6
        zb = zt - (0.05 if k == N else r)
        mb.box((0.0, -(t0 + t1) / 2, (zb + lo) / 2), (2 * hb, t1 - t0, zb - lo), 'concrete', skip=('top', 'bottom'))
        for xa, xb in zip(xs, xs[1:]):
            for ta, tb in ([(t0, t1)] if k == 0 else [(t0, t0 + 0.01), (t0 + 0.01, t1)]):
                mb.quad((xa, -ta, zt), (xa, -tb, zt), (xb, -tb, zt), (xb, -ta, zt), 'concrete')
            mb.quad((xa, -t1, zb), (xb, -t1, zb), (xb, -t1, zt), (xa, -t1, zt), 'concrete')
    W_ = lambda lx, ly, lz: tuple(mb.xf @ Vector((lx, ly, lz)))
    # walked: a ramp through the nosings, level over the head and the foot
    pts = [(0.0, 0.0)] + [(t_, -r * k) for k, t_ in enumerate(nose)] + [(L, -r * N)]
    for (ta, za), (tb, zb) in zip(pts, pts[1:]):
        flat = tb - ta > 0.45
        zb_ = za if flat else zb
        WALK_FACES.append([W_(-hw, -ta + 0.05, za), W_(hw, -ta + 0.05, za), W_(hw, -tb - 0.05, zb_), W_(-hw, -tb - 0.05, zb_)])
        if flat and tb < L:
            WALK_FACES.append([W_(-hw, -tb + 0.05, za), W_(hw, -tb + 0.05, za), W_(hw, -tb - 0.05, zb), W_(-hw, -tb - 0.05, zb)])
    # the cheeks: solid walls along the line through the nosings (level over the head and the foot), down into the bank
    rl = [(0.0, 0.0), (nose[0], 0.0), (nose[-1] + min(0.3, (L - nose[-1]) / 2), -r * N), (L, -r * N)]

    def at(t):
        for (ta, za), (tb, zb) in zip(rl, rl[1:]):
            if t <= tb:
                return za + (zb - za) * (t - ta) / max(tb - ta, 1e-6)
        return rl[-1][1]
    ctop = M.get('ctop')

    def cop(t):
        c = at(t) + ck
        if ctop:
            f = min(max(t / 0.5, 0.0), len(ctop) - 1.0)
            i = min(int(f), len(ctop) - 2)
            c = max(c, ctop[i] + (ctop[i + 1] - ctop[i]) * (f - i) + 0.06)
        return c
    for sg in (-1, 1):
        xi, xo = sg * hw, sg * (hw + kw)
        m = max(2, int(math.ceil(L / 0.5)))
        for j in range(m):
            sa, sb = L * j / m, L * (j + 1) / m
            ua, ub = cop(sa), cop(sb)
            lo = min(gl(x_, -tt) for x_ in (xi, xo) for tt in (sa, sb)) - 0.5
            lo = min(lo, min(ua, ub) - 1.0)
            quad = (lambda p, q, u, v, mt: mb.quad(p, q, u, v, mt)) if sg > 0 else (lambda p, q, u, v, mt: mb.quad(q, p, v, u, mt))
            quad((xi, -sa, ua), (xi, -sb, ub), (xo, -sb, ub), (xo, -sa, ua), 'stone_trim')            # coping
            quad((xo, -sa, ua), (xo, -sb, ub), (xo, -sb, lo), (xo, -sa, lo), 'stone_granite')        # outer face
            quad((xi, -sa, lo), (xi, -sb, lo), (xi, -sb, ub), (xi, -sa, ua), 'stone_granite')        # inner face
        for t_ in (0.0, L):                                                                  # the head's and foot's ends
            lo = min(gl(xi, -t_), gl(xo, -t_)) - 0.5
            p0, p1 = (xi, -t_), (xo, -t_)
            if (t_ == 0.0) == (sg > 0):
                p0, p1 = p1, p0
            mb.quad((p0[0], p0[1], lo), (p1[0], p1[1], lo), (p1[0], p1[1], cop(t_)), (p0[0], p0[1], cop(t_)), 'stone_granite')
        pw = kw + 0.08                                                    # the square end at the foot, over the cheek
        cx = sg * (hw + pw / 2)
        lo = min(gl(sg * hw, -L), gl(sg * (hw + pw), -L)) - 0.5
        mb.box((cx, -(L - pw / 2), (lo + cop(L) + 0.15) / 2), (pw, pw, cop(L) + 0.15 - lo), 'stone_granite',
               mats={'top': 'stone_trim'})
    print('%s: %d risers of %.3f m, %.2f m down, %.2f m long' % (label, N, r, r * N, L))
    return [mb]


def yj_bank_wall():
    """The low rubble wall along the foot of the bank in front of 용재관 and the bank behind it (campus.json yj_bank_wall,
    tools/build_campus.py YJ_WALL97; edu2.jpg: about 0.6 m of rubble from the flight at 대강당's north-east corner past
    the flight up the bank, the glass boards on the paving in front of it).  The wall's face over the yard (`h` over the
    ground in front), a flat top `cap` deep, and the bank from it up to the grid lines y `ymax` and x `xmax`, where the
    terrain's own heights take over (build_campus.py brought the 5 m nodes in front of the wall down to the yard: the bank
    is this mesh, in the ground's own material, walked on; the shrubs stand on it).  The bank is laid in strips along
    the flight's bearing, so that the flight (yj_bank_stair) cuts a clean gap through it and the wall; next to it the
    bank stays under the cheeks' coping."""
    B, S = CAMPUS.get('yj_bank_wall'), CAMPUS.get('yj_bank_stair')
    if not B or not S:
        return []
    mb = MeshBuilder('lm_yj_bank_wall')
    pts = [Vector((p[0], p[1])) for p in B['pts']]
    h, cap, ymax, xmax = B['h'], B['cap'], B['ymax'], B['xmax']
    top, foot = Vector(S['top']), Vector(S['foot'])
    Ls = (top - foot).length
    up = (top - foot) / Ls                                   # (up the flight: the bank's strips run this way)
    side = Vector((up.y, -up.x))                             # (to the right going up)
    half = S['w'] / 2 + S['kw']
    nose, r, z0, ck = S['nose'], S['rise'], S['z0'], S['ck']
    zf = z0 - r * len(nose)

    def stair_top(u):
        """the cheeks' coping u up the flight from its foot"""
        t = Ls - u
        a_, b_ = nose[0], nose[-1] + 0.3
        z = z0 if t <= a_ else zf if t >= b_ else z0 + (zf - z0) * (t - a_) / (b_ - a_)
        return z + ck

    # the wall's line: stations every half metre, one at each corner (its normal the bisector) and at the flight's sides
    segs = list(zip(pts, pts[1:]))
    cum = [0.0]
    for a, b in segs:
        cum.append(cum[-1] + (b - a).length)
    lat = lambda q: (q - foot).dot(side)
    ss = set()
    for i, (a, b) in enumerate(segs):
        n_ = max(1, int(math.ceil((b - a).length / 0.5)))
        ss.update(cum[i] + (b - a).length * k / n_ for k in range(n_ + 1))
        d_ = (b - a).normalized()
        off = cap * Vector((-d_.y, d_.x)).dot(side)          # (the bank starts behind the top: its line's lateral offset)
        la, lb = lat(a) + off, lat(b) + off
        for edge in (-half, half):
            if (la - edge) * (lb - edge) < 0:
                ss.add(cum[i] + (b - a).length * (edge - la) / (lb - la))
    ss = sorted(ss)

    def station(s):
        i = max(0, min(len(segs) - 1, next((k for k in range(len(segs)) if s <= cum[k + 1] + 1e-9), len(segs) - 1)))
        a, b = segs[i]
        d = (b - a).normalized()
        q = a + d * (s - cum[i])
        nrm = Vector((-d.y, d.x))                          # (into the bank: left going along, the yard on the right)
        for k in (i - 1, i + 1):                           # (at a corner, the bisector)
            if 0 <= k < len(segs) and abs(s - cum[max(i, k)]) < 1e-6:
                d2 = (segs[k][1] - segs[k][0]).normalized()
                nrm = (nrm + Vector((-d2.y, d2.x))).normalized()
        return q, nrm

    def ray_len(p):
        """how far up the flight's bearing from p to the grid line y ymax or x xmax"""
        ts = []
        if up.y > 1e-6:
            ts.append((ymax - p.y) / up.y)
        if up.x > 1e-6:
            ts.append((xmax - p.x) / up.x)
        return max(0.0, min(ts))

    secs = []
    for s in ss:
        q, nrm = station(s)
        zb = ground_top(*(q - nrm * 0.25))
        wt = zb + h
        p0 = q + nrm * cap
        oe = ray_len(p0)
        ze = ground_top(*(p0 + up * oe))
        no = max(1, int(math.ceil(oe / 0.5)))
        prof = []
        la = lat(p0)
        for k in range(no + 1):
            o = oe * k / no
            pq = p0 + up * o
            t_ = o / oe if oe > 1e-6 else 1.0
            z = wt + (ze - wt) * t_ * t_ * (3 - 2 * t_)
            if abs(la) < half + 3.0:                 # (beside the flight: with its coping, the bank's slope away from it)
                ct, d_ = stair_top((pq - foot).dot(up)) - 0.05, max(0.0, abs(la) - half)
                z = min(max(z, ct - 0.6 * d_), ct + 0.6 * d_)
            z = max(z, ground_top(*pq) + 0.03) if k < no else ze
            prof.append((pq.x, pq.y, z))
        secs.append(dict(s=s, q=q, n=nrm, zb=zb, top=wt, prof=prof, lat=la))
    BATTER = 0.05
    P = lambda sec, o, z: (sec['q'].x + sec['n'].x * o, sec['q'].y + sec['n'].y * o, z)

    def face(q, want, mat):
        """q facing the way want points (its normal from Newell's sums)"""
        nx = sum((q[i - 1][1] - q[i][1]) * (q[i - 1][2] + q[i][2]) for i in range(len(q)))
        ny = sum((q[i - 1][2] - q[i][2]) * (q[i - 1][0] + q[i][0]) for i in range(len(q)))
        nz = sum((q[i - 1][0] - q[i][0]) * (q[i - 1][1] + q[i][1]) for i in range(len(q)))
        mb.face(q if nx * want[0] + ny * want[1] + nz * want[2] >= 0 else q[::-1], mat)

    # strips between stations: none where the flight runs (its cheeks and square ends close the gap)
    gaps = [abs(a['lat']) < half - 1e-3 or abs(b['lat']) < half - 1e-3 or
            (a['lat'] + half) * (b['lat'] + half) < -1e-9 or (a['lat'] - half) * (b['lat'] - half) < -1e-9
            for a, b in zip(secs[:-1], secs[1:])]
    UP = (0.0, 0.0, 1.0)
    for (a, b), g in zip(zip(secs[:-1], secs[1:]), gaps):
        if g:
            continue
        road = (-a['n'].x, -a['n'].y, 0.0)
        face([P(a, BATTER, a['top']), P(b, BATTER, b['top']), P(b, 0.0, b['zb'] - 0.35), P(a, 0.0, a['zb'] - 0.35)],
             road, 'stone_rubble_warm')
        q = [P(a, BATTER, a['top']), P(a, cap, a['top']), P(b, cap, b['top']), P(b, BATTER, b['top'])]
        face(q, UP, 'curb')
        WALK_FACES.append(q)
        # the bank, strip by strip (the two sections' profiles resampled to as many points)
        pa, pb = a['prof'], b['prof']
        n_ = max(len(pa), len(pb))
        ra = [pa[min(len(pa) - 1, round(k * (len(pa) - 1) / max(1, n_ - 1)))] for k in range(n_)]
        rb = [pb[min(len(pb) - 1, round(k * (len(pb) - 1) / max(1, n_ - 1)))] for k in range(n_)]
        for k in range(n_ - 1):
            q = [ra[k], ra[k + 1], rb[k + 1], rb[k]]
            if (q[0][0] - q[1][0]) ** 2 + (q[0][1] - q[1][1]) ** 2 + (q[3][0] - q[2][0]) ** 2 + (q[3][1] - q[2][1]) ** 2 < 1e-8:
                continue
            face(q, UP, 'terrain_drape')
            WALK_FACES.append(q)
    # the ends of each run of wall and bank (the line's two ends, the flight's sides): rubble down to the ground
    ends_ = []
    for i, g in enumerate(gaps):
        if g:
            continue
        if i == 0 or gaps[i - 1]:
            ends_.append((secs[i], -1.0, i == 0))           # (a run starts: its end faces back along the line)
        if i == len(gaps) - 1 or gaps[i + 1]:
            ends_.append((secs[i + 1], 1.0, i == len(gaps) - 1))
    for sec, sgn, line_end in ends_:
        dvec = Vector((sec['n'].y, -sec['n'].x)) * sgn      # (along the line: the yard on the right going along)
        want = (dvec.x, dvec.y, 0.0)
        lo = sec['zb'] - 0.35
        face([P(sec, 0.0, lo), P(sec, cap, lo), P(sec, cap, sec['top']), P(sec, BATTER, sec['top'])], want, 'stone_rubble_warm')
        if not line_end:
            continue                                         # (at the flight: its cheek's outer face is there)
        prof = sec['prof']
        for (x0, y0, z0_), (x1, y1, z1_) in zip(prof[:-1], prof[1:]):
            g0, g1 = ground_top(x0, y0) - 0.3, ground_top(x1, y1) - 0.3
            face([(x0, y0, g0), (x1, y1, g1), (x1, y1, z1_), (x0, y0, z0_)], want, 'stone_rubble_warm')
    print('용재관 앞 둑 옹벽: %.1f m of wall, %d sections, the bank to y %.0f / x %.0f' % (cum[-1], len(secs), ymax, xmax))
    return [mb]


# ============================================================================= 정구장 (tennis courts)
def tennis():
    """The two fenced blocks of courts south-west of 공학관 (tools/build_campus.py TENNIS; 1990/1995 maps no. 47, the
    1995 aerial photo): red clay to the west, green hard courts east of them, each block a level pad on the slope with
    a low kerb, three courts side by side (doubles courts 10.97 x 23.77 m with their singles lines), nets on posts, and
    a 3.6 m chain-link fence on steel posts round the block."""
    T = CAMPUS.get('statues', {}).get('tennis')
    if not T:
        return []
    out = []
    for k, pd in enumerate(T['pads']):
        mb = MeshBuilder('lm_tennis_%d' % k)
        mb.xf = local_frame(T['o'][0], T['o'][1], T['rot'], pd['h'])
        (u0, u1), (v0, v1) = pd['u'], pd['v']
        surf = 'court_clay' if pd['kind'] == 'clay' else 'court_hard'
        z = 0.08
        mb.box(((u0 + u1) / 2, (v0 + v1) / 2, (z - 1.5) / 2), (u1 - u0, v1 - v0, z + 1.5), surf, skip=('bottom',),
               mats={'sides': 'concrete'})
        mb.box(((u0 + u1) / 2, (v0 + v1) / 2, (z + 0.12 - 1.5) / 2), (u1 - u0 + 0.5, v1 - v0 + 0.5, z + 0.12 + 1.5),
               'concrete', skip=('bottom', 'top'))                                           # kerb round the pad
        lw = 0.05

        def line(x0, y0, x1, y1):
            dx, dy = x1 - x0, y1 - y0
            n = math.hypot(dx, dy) or 1
            ox, oy = -dy / n * lw / 2, dx / n * lw / 2
            mb.face([(x0 + ox, y0 + oy, z + 0.01), (x0 - ox, y0 - oy, z + 0.01), (x1 - ox, y1 - oy, z + 0.01),
                     (x1 + ox, y1 + oy, z + 0.01)], 'paint_white')
        n_ = pd['courts']
        cw = (u1 - u0) / n_
        cy = (v0 + v1) / 2
        for i in range(n_):
            cx = u0 + cw * (i + 0.5)
            hw, hs, hl, sv = 10.97 / 2, 8.23 / 2, 23.77 / 2, 6.40
            for x in (-hw, -hs, hs, hw):
                line(cx + x, cy - hl, cx + x, cy + hl)
            for y in (-hl, hl):
                line(cx - hw, cy + y, cx + hw, cy + y)
            for y in (-sv, sv):
                line(cx - hs, cy + y, cx + hs, cy + y)
            line(cx, cy - sv, cx, cy + sv)
            for y in (-hl, hl):                                       # centre marks
                line(cx, cy + y, cx, cy + y + (0.1 if y < 0 else -0.1))
            # the net: posts 0.914 m outside the doubles lines, the cord 1.07 m up sagging to 0.914 at the strap
            px = hw + 0.914
            for sg in (-1, 1):
                mb.cylinder((cx + sg * px, cy), 0.04, z, z + 1.07, 'metal_green', seg=8)
            for j in range(8):
                xa, xb = -px + 2 * px * j / 8, -px + 2 * px * (j + 1) / 8
                ha = 1.07 - 0.156 * (1 - (xa / px) ** 2)
                hb = 1.07 - 0.156 * (1 - (xb / px) ** 2)
                mb.face([(cx + xa, cy, z + 0.03), (cx + xb, cy, z + 0.03), (cx + xb, cy, z + hb - 0.06), (cx + xa, cy, z + ha - 0.06)], 'net_mesh')
                mb.face([(cx + xa, cy, z + ha - 0.07), (cx + xb, cy, z + hb - 0.07), (cx + xb, cy, z + hb), (cx + xa, cy, z + ha)], 'paint_white')
                mb.face([(cx + xa, cy, z + ha), (cx + xb, cy, z + hb), (cx + xb, cy, z + hb - 0.07), (cx + xa, cy, z + ha - 0.07)], 'paint_white')
        # the fence: posts every 3 m round the pad, rails top and bottom, chain-link between
        H = 3.6
        ring = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
        for (xa, ya), (xb, yb) in zip(ring, ring[1:] + ring[:1]):
            Ls = math.hypot(xb - xa, yb - ya)
            m = max(1, int(round(Ls / 3.0)))
            for j in range(m + 1):
                x, y = xa + (xb - xa) * j / m, ya + (yb - ya) * j / m
                if j < m:
                    mb.cylinder((x, y), 0.045, z - 0.1, z + H, 'metal_green', seg=6)
            for zz in (z + 0.1, z + H - 0.05):
                mb.box(((xa + xb) / 2, (ya + yb) / 2, zz), (abs(xb - xa) + 0.05, abs(yb - ya) + 0.05, 0.05), 'metal_green')
            mb.face([(xa, ya, z + 0.05), (xb, yb, z + 0.05), (xb, yb, z + H), (xa, ya, z + H)], 'fence_mesh')
        out.append(mb)
    return out


# ============================================================================= 서문
def _wall_run(mb, pts, t, top_up, mat, cap, cap_t=0.08, base=None):
    """A wall along pts ([x, y, foot, ground-top] every metre, tools/seomun.py gate): t thick, its top top_up over the
    higher ground beside it, stepping with it; a cap along the top, a plinth (base: (height, material)) at its foot."""
    for k in range(len(pts) - 1):
        (x0, y0, f0, g0), (x1, y1, f1, g1) = pts[k], pts[k + 1]
        dx, dy = x1 - x0, y1 - y0
        L = math.hypot(dx, dy) or 1.0
        nx, ny = -dy / L * t / 2, dx / L * t / 2
        f, z = min(f0, f1), max(g0, g1) + top_up
        A, B = (x0 + nx, y0 + ny), (x1 + nx, y1 + ny)
        C, D = (x1 - nx, y1 - ny), (x0 - nx, y0 - ny)
        mb.face([(*A, f), (*B, f), (*B, z), (*A, z)][::-1], mat)
        mb.face([(*D, f), (*C, f), (*C, z), (*D, z)], mat)
        mb.face([(*A, z), (*B, z), (*C, z), (*D, z)][::-1], cap)
        if k == 0:
            mb.face([(*A, f), (*A, z), (*D, z), (*D, f)][::-1], mat)
        if k == len(pts) - 2:
            mb.face([(*B, f), (*B, z), (*C, z), (*C, f)], mat)
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        mb.box((cx, cy, z + cap_t / 2), (L + 0.02, t + 0.08, cap_t), cap, rotz=math.atan2(dy, dx))
        if base:
            h, bm = base
            gl = min(g0, g1)
            mb.box((cx, cy, (f + gl + h) / 2), (L + 0.01, t + 0.06, gl + h - f), bm, rotz=math.atan2(dy, dx), skip=('bottom',))


def _wall_joined(mb, runs, t, mats, cap, cap_t=0.12, over=0.04):
    """Walls along runs ([top over the ground, [[x, y, foot, ground-top] every metre]], tools/eng97.py walls) whose ends meet: every
    bend of a run, and the joint of two runs that share an end, is mitred, so that no corner of one wall lies inside another (the
    occlusion baked there is 0: a black strip a metre wide down the wall, black lengths of coping).  Three runs at one point: the two
    nearest to a straight line are joined, the third butts on their face.  The top follows the ground from point to point; where the
    next run's top stands lower the end of the wall and of its coping show over it.  mats: a material per run."""
    R = []
    for up, pts in runs:
        q = [pts[0]]
        for p in pts[1:]:
            if math.dist(p[:2], q[-1][:2]) > 0.02:
                q.append(p)
        R.append([(p[0], p[1], p[2], p[3] + up) for p in q])
    way = lambda a, b: ((b[0] - a[0]) / math.dist(a[:2], b[:2]), (b[1] - a[1]) / math.dist(a[:2], b[:2]))
    ends = {}                                           # a place -> the runs' ends there (run, 0 | -1, the way out of the joint)
    for i, r in enumerate(R):
        for e, k in ((0, 1), (-1, -2)):
            key = next((c for c in ends if math.dist(c, r[e][:2]) < 0.06), tuple(r[e][:2]))
            ends.setdefault(key, []).append((i, e, way(r[e], r[k])))
    mate, butt = {}, {}
    for key, L in ends.items():
        if len(L) < 2:
            continue
        a, b = min(((a, b) for n, a in enumerate(L) for b in L[n + 1:]), key=lambda ab: ab[0][2][0] * ab[1][2][0] + ab[0][2][1] * ab[1][2][1])
        mate[a[:2]], mate[b[:2]] = b, a
        for c in L:
            if c is not a and c is not b:
                butt[c[:2]] = a[2]
    for i, r in enumerate(R):
        n, mat = len(r), mats[i]
        d = [way(p, q) for p, q in zip(r, r[1:])]
        if (i, 0) in butt:                   # (short of the other walls' face)
            r[0] = (r[0][0] + d[0][0] * t / 2, r[0][1] + d[0][1] * t / 2, *r[0][2:])
        if (i, -1) in butt:
            r[-1] = (r[-1][0] - d[-1][0] * t / 2, r[-1][1] - d[-1][1] * t / 2, *r[-1][2:])
        m = []                                          # the mitre's vector at each point, for an offset of 1 to the left
        for k in range(n):
            a, b = d[max(k - 1, 0)], d[min(k, n - 2)]
            if k == 0 and (i, 0) in mate:
                w = mate[(i, 0)][2]
                a = (-w[0], -w[1])
            if k == n - 1 and (i, -1) in mate:
                b = mate[(i, -1)][2]
            sx, sy = -a[1] - b[1], a[0] + b[0]
            c = (sx * sx + sy * sy) / 2                 # (1 + the cosine of the bend)
            m.append((sx / max(c, 0.3), sy / max(c, 0.3)))
        P = lambda k, o, z: (r[k][0] + m[k][0] * o, r[k][1] + m[k][1] * o, z)
        h, hc = t / 2, t / 2 + over
        for k in range(n - 1):
            z0, z1 = r[k][3], r[k + 1][3]
            f0, f1 = r[k][2], r[k + 1][2]
            mb.quad(P(k, -h, f0), P(k + 1, -h, f1), P(k + 1, -h, z1), P(k, -h, z0), mat)
            mb.quad(P(k + 1, h, f1), P(k, h, f0), P(k, h, z0), P(k + 1, h, z1), mat)
            mb.quad(P(k, -hc, z0), P(k + 1, -hc, z1), P(k + 1, -hc, z1 + cap_t), P(k, -hc, z0 + cap_t), cap)
            mb.quad(P(k + 1, hc, z1), P(k, hc, z0), P(k, hc, z0 + cap_t), P(k + 1, hc, z1 + cap_t), cap)
            mb.quad(P(k, -hc, z0 + cap_t), P(k + 1, -hc, z1 + cap_t), P(k + 1, hc, z1 + cap_t), P(k, hc, z0 + cap_t), cap)
            for a, b in ((-hc, -h), (h, hc)):           # (the coping's underside either side of the wall)
                mb.quad(P(k, b, z0), P(k + 1, b, z1), P(k + 1, a, z1), P(k, a, z0), cap)
        for k, e, sg in ((0, 0, 1), (n - 1, -1, -1)):   # the ends left open, and what shows over a lower neighbour
            z, zn = r[k][3], r[k][2]
            if (i, e) in mate:
                j, je, _ = mate[(i, e)]
                zn = R[j][je][3] + cap_t
                if zn > z + cap_t - 0.03:
                    continue
            elif (i, e) in butt:
                continue
            q = lambda o, za, zb: [P(k, o, za), P(k, -o, za), P(k, -o, zb), P(k, o, zb)][::sg]
            if zn < z:
                mb.face(q(h, zn, z), mat)
            mb.face(q(hc, max(z, zn), z + cap_t), cap)


def seomun():
    """서문 (51 on the 1990 · 1995 maps, tools/seomun.py, reference/고증/3.22): at 연희로10길's end two square granite
    posts either side of a 4.2 m opening (OSM's gate line), a pair of iron leaves swung open into the campus; north of
    it the granite wall along the boundary where the campus stands over the lane (the 2010 · 2011 roadview), south of
    it the campus's block wall along the lane that runs down round the wooded knoll.  The 1997 scans have the gate
    under a tree's crown: the posts' and leaves' make is an approximation."""
    G = CAMPUS.get('seomun')
    if not G:
        return []
    mb = MeshBuilder('lm_seomun')
    tx, ty = G['t']
    nx, ny = G['n']
    ang = math.atan2(ty, tx)
    for x, y, z in G['posts']:
        g = min(ground(x + dx, y + dy) for dx in (-0.4, 0.4) for dy in (-0.4, 0.4))
        mb.box((x, y, (g - 0.3 + z + 2.5) / 2), (0.7, 0.7, z + 2.5 - (g - 0.3)), 'gate_granite', rotz=ang, skip=('bottom',))
        mb.box((x, y, z + 2.5 + 0.09), (0.86, 0.86, 0.18), 'stone_granite', rotz=ang)
        mb.box((x, y, z + 2.68 + 0.09), (0.5, 0.5, 0.18), 'stone_granite', rotz=ang)
    # the leaves: hinged at the posts' inner faces, swung open 80 degrees into the campus, each half the opening
    W = G['width'] / 2 - 0.05
    (ax, ay, _), (bx, by, _) = G['posts']
    for (px, py), sg in (((ax + tx * 0.4, ay + ty * 0.4), 1.0), ((bx - tx * 0.4, by - ty * 0.4), -1.0)):
        a = math.radians(80.0)
        # the leaf's direction: from the line (along +t for the north post, -t for the south) turned towards +n
        ux = sg * tx * math.cos(a) + nx * math.sin(a)
        uy = sg * ty * math.cos(a) + ny * math.sin(a)
        z0 = ground(px + ux * W / 2, py + uy * W / 2) + 0.06
        la = math.atan2(uy, ux)
        for zz, h in ((z0 + 0.06, 0.08), (z0 + 1.62, 0.08), (z0 + 0.85, 0.05)):
            mb.box((px + ux * W / 2, py + uy * W / 2, zz), (W, 0.06, h), 'metal_dark', rotz=la)
        for k in range(int(W / 0.14) + 1):
            s = min(k * 0.14, W - 0.02)
            w = 0.06 if k in (0, int(W / 0.14)) else 0.018
            mb.box((px + ux * s, py + uy * s, z0 + 0.85), (w, w, 1.62), 'metal_dark', rotz=la)
            mb.box((px + ux * s, py + uy * s, z0 + 1.73), (0.035, 0.035, 0.14), 'metal_dark', rotz=la)   # (the pickets' heads)
    for w in G['walls']:
        if w['kind'] == 'granite':
            _wall_run(mb, w['pts'], 0.5, 0.9, 'stone_granite', 'stone_trim', cap_t=0.12)
        else:
            _wall_run(mb, w['pts'], 0.24, 1.8, 'plaster_cream', 'stone_trim', base=(0.35, 'stone_rubble_gray'))
    return [mb] + seomun_shop(G.get('shop'))


def seomunway():
    """서문 밖 골목 (tools/seomunway97.py, reference/고증/3.22.1): the garden walls along the lane from 연희로10길 down to
    성산로, each lot's gate, the retaining wall over 성산로's sidewalk, the hoarding round July 1997's building site.  The
    kinds are those of the May 2009 roadview along the lane (white rendered walls with brick panels, brick, bare concrete
    block, a stone foot; dark iron leaves between two piers, a slab or a red-tiled pent over them); which lot had which
    is made up (its own random stream, in the data)"""
    D = CAMPUS.get('seomunway')
    if not D:
        return []
    mb = MeshBuilder('lm_seomunway')
    look = {'white': ('plaster_white', 'stone_trim', None), 'brick': ('yro_brick_brown', 'concrete', (0.3, 'concrete')),
            'block': ('concrete_warm', 'concrete', None), 'stone': ('plaster_cream', 'stone_trim', (0.75, 'stone_rubble_gray')),
            'retain': ('concrete', 'concrete', None)}
    for w in D['walls']:
        P = w['pts']
        if w['kind'] == 'hoard':                           # (ribbed steel sheets on pipes)
            for (x0, y0, f0, g0), (x1, y1, f1, g1) in zip(P, P[1:]):
                L, a = math.dist((x0, y0), (x1, y1)), math.atan2(y1 - y0, x1 - x0)
                f, z = min(f0, f1), max(g0, g1) + w['h']
                mb.box(((x0 + x1) / 2, (y0 + y1) / 2, (f + z) / 2), (L + 0.02, 0.05, z - f), 'roof_metal', rotz=a, skip=('bottom',))
                mb.box((x0, y0, (f + z) / 2 + 0.05), (0.07, 0.12, z - f + 0.1), 'metal_dark', rotz=a, skip=('bottom',))
            continue
        mat, cap, base = look[w['kind']]
        _wall_run(mb, P, 0.2 if w['kind'] != 'retain' else 0.3, w['h'], mat, cap, cap_t=0.07, base=base)
        if w['kind'] == 'white':                           # (every other metre a panel of brick, both faces)
            for k in range(0, len(P) - 1, 2):
                (x0, y0, _, g0), (x1, y1, _, g1) = P[k], P[k + 1]
                L, a = math.dist((x0, y0), (x1, y1)), math.atan2(y1 - y0, x1 - x0)
                zt = max(g0, g1) + w['h']
                mb.box(((x0 + x1) / 2, (y0 + y1) / 2, zt - 0.62), (L * 0.78, 0.23, 0.85), 'yro_brick_red', rotz=a)
        if w['kind'] == 'retain':                          # (a pipe rail on the retaining wall)
            for (x0, y0, _, g0), (x1, y1, _, g1) in zip(P, P[1:]):
                L, a = math.dist((x0, y0), (x1, y1)), math.atan2(y1 - y0, x1 - x0)
                zt = max(g0, g1) + w['h'] + 0.07
                for h in (0.3, 0.6):
                    mb.box(((x0 + x1) / 2, (y0 + y1) / 2, zt + h), (L + 0.02, 0.05, 0.05), 'metal_green', rotz=a)
                mb.box((x0, y0, zt + 0.3), (0.05, 0.05, 0.6), 'metal_green', rotz=a)
    for g in D['gates']:
        (ax, ay), (bx, by) = g['a'], g['b']
        L, a = math.dist(g['a'], g['b']), math.atan2(by - ay, bx - ax)
        ux, uy = (bx - ax) / L, (by - ay) / L
        ol = math.hypot(*g['out']) or 1.0
        ox, oy = g['out'][0] / ol, g['out'][1] / ol            # (towards the lane)
        z, f = g['z'], g['foot']
        q = lambda u, o: (ax + ux * u + ox * o, ay + uy * u + oy * o)
        for u in (0.2, L - 0.2):
            mb.box((*q(u, 0.0), (f + z + 2.25) / 2), (0.4, 0.4, z + 2.25 - f), 'plaster_white' if g['roof'] else 'concrete', rotz=a, skip=('bottom',))
        mb.box((*q(L / 2, 0.0), (f + z + 0.06) / 2), (L - 0.8, 0.5, z + 0.06 - f), 'concrete', rotz=a, skip=('bottom',))     # (the sill)
        W = L - 0.8
        for s in (-1, 1):
            c = q(L / 2 + s * W / 4, -0.03)
            mb.box((*c, z + 1.08), (W / 2 - 0.02, 0.05, 2.0), g['leaf'], rotz=a)
            for h in (0.35, 1.05, 1.75):                       # (the leaves' ribs)
                mb.box((*q(L / 2 + s * W / 4, 0.01), z + 0.06 + h), (W / 2 - 0.1, 0.04, 0.06), g['leaf'], rotz=a)
        if g['roof']:                                           # (a pent of red tiles out over the lane, its soffit white)
            mb.box((*q(L / 2, 0.1), z + 2.3), (L + 0.5, 1.0, 0.1), 'plaster_white', rotz=a)
            A, B = q(-0.3, 0.7), q(L + 0.3, 0.7)
            C, E = q(L + 0.3, -0.45), q(-0.3, -0.45)
            lo, hi = z + 2.34, z + 2.72
            top = [(*A, lo), (*B, lo), (*C, hi), (*E, hi)]
            n = (Vector(top[1]) - Vector(top[0])).cross(Vector(top[2]) - Vector(top[0]))
            mb.face(top if n.z > 0 else top[::-1], 'roof_tile_red')
            back = [(*C, hi), (*E, hi), (*E, lo), (*C, lo)]
            n = (Vector(back[1]) - Vector(back[0])).cross(Vector(back[2]) - Vector(back[0]))
            mb.face(back if n.x * ox + n.y * oy < 0 else back[::-1], 'plaster_white')
            for p0, p1 in ((A, E), (B, C)):
                tri = [(*p0, lo), (*p1, lo), (*p1, hi)]
                mb.face(tri, 'plaster_white')
                mb.face(tri[::-1], 'plaster_white')
        else:
            mb.box((*q(L / 2, 0.1), z + 2.34), (L + 0.3, 0.9, 0.18), 'concrete', rotz=a)
    return [mb]


def seomun_shop(S):
    """서문분식 (tools/seomun.py SHOP, reference/고증/3.22 「서문 앞 가게」) on the ground floor of 83 by the gate: its front
    laid on the house's lane face over the storey that meets the lane there (the house stands on the lane's lowest
    corner, so at the gate its second storey is the shop's), as the shop in that place in the 2011 roadview: light
    granite piers and fascia, a tall glass bay with the door, a glass bay on a granite plinth west of it where the lane
    falls away, a small barred window in the granite east of them, the board over the door bay (white, green letters,
    sign_seomun) between two globe lamps, the granite pavement before it down the lane, a stoop at the door."""
    if not S:
        return []
    b = next((b for b in CAMPUS['buildings'] if b['id'] == S['house']), None)
    if b is None:
        return []
    ax, ay = S['a']
    L = math.dist(S['a'], S['b'])
    tx, ty = (S['b'][0] - ax) / L, (S['b'][1] - ay) / L
    nx, ny = -ty, tx                                   # (out of the house, towards the lane: the face runs east -> west)
    ang = math.atan2(ty, tx)
    P = lambda u, v: (ax + tx * u + nx * v, ay + ty * u + ny * v)
    fh = 3.0                                           # (blender/generic.py FH['city'])
    g = lambda u, v=0.8: ground(*P(u, v))
    zt = b['base'] + 2 * fh - 0.02                     # the fascia's top: the house's third floor line
    zh = zt - 0.95                                     # the bays' heads, the fascia's foot
    d0, d1 = S['door']
    floor = max(g(u) for u in (d0, (d0 + d1) / 2, d1)) + 0.08
    floor = max(floor, b['base'] + fh)
    sill = floor + 0.4                                 # (the window bay's: one line, the plinth under it down to the lane)
    u_end = S['piers'][-1][1]
    mb = MeshBuilder('lm_seomun_shop')

    def box(u0, u1, v0, v1, z0, z1, mat, skip=('bottom',)):
        if z1 - z0 > 0.005:
            mb.box((*P((u0 + u1) / 2, (v0 + v1) / 2), (z0 + z1) / 2), (u1 - u0, v1 - v0, z1 - z0), mat, rotz=ang, skip=skip)

    def foot(u0, u1):
        return min(g(u0), g(u1), g((u0 + u1) / 2)) - 0.3
    D = 0.18                                           # the glass's plane off the house's wall (clear of its sills)
    # the granite: the wall east of the bays, the piers, the fascia over all
    w0, w1 = S['wall']
    box(w0, w1, 0.0, D + 0.06, foot(w0, w1), zh, 'granite_light')
    for p0, p1 in S['piers']:
        box(p0, p1, 0.0, D + 0.12, foot(p0, p1), zh, 'granite_light')
    box(0.0, u_end, 0.0, D + 0.12, zh, zt, 'granite_light', skip=())
    # the small window in the granite wall: dark glass, a silver frame, five bars
    q0, q1 = w0 + 0.35, w1 - 0.3
    zw0, zw1 = floor + 1.15, floor + 2.0
    box(q0, q1, D + 0.04, D + 0.07, zw0, zw1, 'glass_green', skip=())
    for zz in (zw0, zw1):
        box(q0 - 0.04, q1 + 0.04, D + 0.04, D + 0.09, zz - 0.03, zz + 0.03, 'frame_silver', skip=())
    for k in range(6):
        uu = q0 + (q1 - q0) * k / 5
        box(uu - 0.012, uu + 0.012, D + 0.1, D + 0.125, zw0 - 0.03, zw1 + 0.03, 'metal_dark', skip=())

    def glass(u0, u1, z0, z1, mull=()):
        if u1 - u0 < 0.08:
            return
        box(u0, u1, D, D + 0.04, z0, z1, 'glass_green', skip=())
        for uu in (u0, u1) + tuple(mull):           # (silver mullions and the head and foot rails)
            box(uu - 0.03, uu + 0.03, D, D + 0.08, z0, z1, 'frame_silver', skip=())
        for zz in (z0, z1):
            box(u0, u1, D, D + 0.08, zz - 0.03, zz + 0.03, 'frame_silver', skip=())
    # the door bay: a granite step under it at the floor, the glass door and a transom, the fixed glass east of it
    e0, e1 = S['door_bay']
    box(e0, e1, 0.0, D + 0.14, foot(e0, e1), floor, 'granite_light')
    glass(d0, d1, floor, floor + 2.15)
    box((d0 + d1) / 2 - 0.01, (d0 + d1) / 2 + 0.01, D + 0.08, D + 0.11, floor + 0.85, floor + 1.25, 'metal', skip=())   # (the pull)
    glass(d0, d1, floor + 2.15, zh)
    glass(e0, d0, floor, zh)
    glass(d1, e1, floor + 0.1, zh, mull=((d1 + e1) / 2,))
    # the window bay on its plinth
    f0, f1 = S['window_bay']
    box(f0, f1, 0.0, D + 0.14, foot(f0, f1), sill, 'granite_light', skip=())
    glass(f0, f1, sill, zh, mull=((f0 + f1) / 2,))
    # the board on the fascia, white box sides, the sign on its face; two globes on short arms at its ends
    bc, bw = S['board']
    bh = bw / 4
    zc = (zh + zt) / 2
    box(bc - bw / 2, bc + bw / 2, D + 0.12, D + 0.28, zc - bh / 2, zc + bh / 2, 'frame_white', skip=())
    tx_, ty_ = -ny, nx                                 # (the face's left -> right seen from the lane: east)
    cx, cy = P(bc, D + 0.285)
    A = (cx - tx_ * bw / 2, cy - ty_ * bw / 2)
    B = (cx + tx_ * bw / 2, cy + ty_ * bw / 2)
    mb.face([(A[0], A[1], zc - bh / 2), (B[0], B[1], zc - bh / 2), (B[0], B[1], zc + bh / 2), (A[0], A[1], zc + bh / 2)], 'sign_seomun',
            uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])
    for uu in (bc - bw / 2 - 0.25, bc + bw / 2 + 0.25):
        box(uu - 0.02, uu + 0.02, D + 0.12, D + 0.5, zc + bh / 2 - 0.05, zc + bh / 2 - 0.01, 'metal_dark', skip=())
        x_, y_ = P(uu, D + 0.5)
        mb.sphere((x_, y_, zc + bh / 2 - 0.2), 0.17, 'globe', seg=10, rings=7)
    # the pavement before it, short of the lane's kerb: granite slabs laid 0.1 m over the ground as it falls down the
    # lane (a skirt at the edges, low enough to walk over), a stoop at the shop's floor before the door
    VD = S.get('pave', 1.3)                            # (tools/seomun.py SHOP_PAVE: on the ground map too)
    us = [k * 0.5 for k in range(int(u_end / 0.5) + 1)] + ([u_end] if u_end % 0.5 else [])
    zp = lambda u, v: g(u, max(v, 0.3)) + 0.1
    for u0, u1 in zip(us, us[1:]):
        mb.face([(*P(u0, 0.0), zp(u0, 0.0)), (*P(u1, 0.0), zp(u1, 0.0)), (*P(u1, VD), zp(u1, VD)), (*P(u0, VD), zp(u0, VD))], 'stone_step')
        mb.face([(*P(u0, VD), g(u0, VD) - 0.3), (*P(u1, VD), g(u1, VD) - 0.3), (*P(u1, VD), zp(u1, VD)), (*P(u0, VD), zp(u0, VD))][::-1], 'stone_step')
    for u_, sg in ((0.0, 1), (u_end, -1)):
        q = [(*P(u_, 0.0), g(u_, 0.3) - 0.3), (*P(u_, VD), g(u_, VD) - 0.3), (*P(u_, VD), zp(u_, VD)), (*P(u_, 0.0), zp(u_, 0.0))]
        mb.face(q[::-1] if sg > 0 else q, 'stone_step')
    box(d0 - 0.15, d1 + 0.15, 0.0, D + 0.6, min(zp(d0, 0.6), zp(d1, 0.6)) - 0.05, max(floor, zp(d0, 0.6) + 0.02), 'stone_step')
    return [mb]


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


def north_gate_frame(bid):
    """북문 (tools/muak.py GATE_FRAMES, reference/고증/3.21 「북문 · 갈림길 · 서쪽 학사길」): one of the two concrete frames
    either side of the loop road, a ㄇ in plan open to the road: its two end walls and the back wall 3.3 m over the road
    (the 1997 scans: bright on three sides from above and dark inside, 27/16; the tops' height in the 1996 and 1997
    pairs), white outside, the end of each end wall towards the road a column faced with rubble, the black iron leaf
    folded inside along the open side (Kakao roadview 2009-05 4611473, Naver 2010-09).  The campus.json hall keeps its
    outline (the walker's wall) and its place in the list; its colour draws are made by a ghost (blender/build.py)."""
    b = next((b for b in CAMPUS['buildings'] if b['id'] == bid), None)
    if b is None:
        return []
    other = next((o for o in CAMPUS['buildings'] if o['id'] in (991041, 991042) and o['id'] != bid), None)
    P = [tuple(p) for p in b['footprint']]
    cx, cy = sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P)
    # the frame's own axes: t along the longer edges (the road), n across them towards the road (the other frame)
    e = max(((P[i], P[(i + 1) % len(P)]) for i in range(len(P))), key=lambda ab: math.dist(*ab))
    L = math.dist(*e)
    tx, ty = (e[1][0] - e[0][0]) / L, (e[1][1] - e[0][1]) / L
    nx, ny = -ty, tx
    if other is not None:
        ox = sum(p[0] for p in other['footprint']) / len(other['footprint']) - cx
        oy = sum(p[1] for p in other['footprint']) / len(other['footprint']) - cy
        if ox * nx + oy * ny < 0:
            nx, ny = -nx, -ny
    us = [(p[0] - cx) * tx + (p[1] - cy) * ty for p in P]
    vs = [(p[0] - cx) * nx + (p[1] - cy) * ny for p in P]
    u0, u1, v0, v1 = min(us), max(us), min(vs), max(vs)
    W = lambda u, v: (cx + tx * u + nx * v, cy + ty * u + ny * v)
    g = min(ground(*W(u, v)) for u in (u0, u1) for v in (v0, v1))
    top = b['base'] + b['height']
    z0 = g - 0.3
    ang = math.atan2(ty, tx)
    mb = MeshBuilder('lm_north_gate_%d' % bid)
    T = 0.45                                                    # the walls' thickness
    box = lambda ua, ub, va, vb, za, zb, mat: mb.box((*W((ua + ub) / 2, (va + vb) / 2), (za + zb) / 2),
                                                     (ub - ua, vb - va, zb - za), mat, rotz=ang, skip=('bottom',))
    box(u0, u0 + T, v0, v1 - 0.55, z0, top, 'plaster_white')                 # the end walls
    box(u1 - T, u1, v0, v1 - 0.55, z0, top, 'plaster_white')
    box(u0 + T, u1 - T, v0, v0 + T, z0, top, 'plaster_white')                # the back wall
    for ua, ub in ((u0 - 0.04, u0 + T + 0.08), (u1 - T - 0.08, u1 + 0.04)):  # the rubble-faced columns towards the road
        box(ua, ub, v1 - 0.55, v1, z0, top + 0.02, 'stone_rubble_gray')
    # the leaf, folded in panels inside the open side: rails and close bars to 0.5 m under the top
    zg = g + 0.03
    hl = top - 0.5 - zg
    va = v1 - 0.75
    for zz in (zg + 0.08, zg + hl / 2, zg + hl - 0.05):
        box(u0 + T, u1 - T, va - 0.03, va + 0.03, zz - 0.04, zz + 0.04, 'metal_dark')
    n = int((u1 - u0 - 2 * T) / 0.12)
    for k in range(n + 1):
        u = u0 + T + 0.06 + k * (u1 - u0 - 2 * T - 0.12) / max(n, 1)
        box(u - 0.012, u + 0.012, va - 0.015 - 0.06 * (k % 2), va + 0.015 - 0.06 * (k % 2), zg, zg + hl, 'metal_dark')
    return [mb]


def north_gate_lodge(bid=991043):
    """북문 수위실 (tools/muak.py GATE_LODGE, reference/고증/3.21 「북문 · 갈림길 · 서쪽 학사길」): one storey on the south
    frame's inner side, its walls (the campus.json outline) 0.5 m inside the flat slab the 1997 scans have (x 14.3 -
    23.15, y 903.5 - 909.5, the north-west corner cut; top 48.75 m, 3.5 m over the road; the 1996 winter pair the same).
    The look as in Kakao roadview 2009-05 (4611473) and 2010 (1016786556 - 558), the same cut-cornered slab: white walls,
    a thick slab with a fascia, big windows on the cut corner and the west face over a grey dressed-stone plinth, the
    door and a window on the north face towards the road between the frames.  Its colour draws are made by a ghost."""
    b = next((b for b in CAMPUS['buildings'] if b['id'] == bid), None)
    if b is None:
        return []
    area2 = lambda Q: sum(Q[i][0] * Q[(i + 1) % len(Q)][1] - Q[(i + 1) % len(Q)][0] * Q[i][1] for i in range(len(Q)))
    P = [tuple(p) for p in b['footprint']]
    if area2(P) < 0:
        P.reverse()
    g = min(ground(*p) for p in P)
    top = b['base'] + b['height']
    z0, zf = g - 0.3, g + 0.35                      # (the foundation, the floor: steps up from the road)
    zs = top - 0.32                                 # (the slab's underside)
    wb, wt = zf + 0.6, zs - 0.35                    # (the windows' sill and head)
    mb = MeshBuilder('lm_north_gate_lodge')

    def wall(a, c, openings, plinth=()):
        """a wall face a -> c (outside on its right), openings [(s0, s1, zb, zt, glass)] along it (m) and heights"""
        L = math.dist(a, c)
        t = ((c[0] - a[0]) / L, (c[1] - a[1]) / L)
        n = (t[1], -t[0])                           # (outward)
        rz = math.atan2(t[1], t[0])
        Pt = lambda s, z, o=0.0: (a[0] + t[0] * s + n[0] * o, a[1] + t[1] * s + n[1] * o, z)
        ss = sorted({0.0, L} | {o[0] for o in openings} | {o[1] for o in openings})
        zz = sorted({z0, zs} | {o[2] for o in openings} | {o[3] for o in openings})
        for s0, s1 in zip(ss, ss[1:]):
            for za, zb in zip(zz, zz[1:]):
                op = next((o for o in openings if o[0] <= s0 + 1e-6 and s1 <= o[1] + 1e-6 and o[2] <= za + 1e-6 and zb <= o[3] + 1e-6), None)
                if op is None:
                    mb.face([Pt(s0, za), Pt(s1, za), Pt(s1, zb), Pt(s0, zb)], 'plaster_white')
                else:
                    mb.face([Pt(s0, za, -0.12), Pt(s1, za, -0.12), Pt(s1, zb, -0.12), Pt(s0, zb, -0.12)], op[4])
        for s0, s1, zb, zt, _ in openings:            # (reveals, head, sill and frames)
            for q in ([Pt(s0, zb), Pt(s0, zb, -0.12), Pt(s0, zt, -0.12), Pt(s0, zt)], [Pt(s1, zb), Pt(s1, zb, -0.12), Pt(s1, zt, -0.12), Pt(s1, zt)],
                      [Pt(s0, zt), Pt(s1, zt), Pt(s1, zt, -0.12), Pt(s0, zt, -0.12)]):
                mb.face(q, 'plaster_white')
                mb.face(q[::-1], 'plaster_white')
            if zb > zf + 0.1:
                mb.box(Pt((s0 + s1) / 2, zb - 0.03, 0.04), (s1 - s0 + 0.1, 0.16, 0.06), 'stone_trim', rotz=rz)
            for s in [s0 + 0.03, s1 - 0.03] + ([(s0 + s1) / 2] if s1 - s0 > 1.3 else []):
                mb.box(Pt(s, (zb + zt) / 2, -0.1), (0.05, 0.06, zt - zb), 'frame_silver', rotz=rz)
            if zt - zb > 1.2:                       # (the transom low in each light, as the 2009 - 2010 views have it)
                mb.box(Pt((s0 + s1) / 2, zb + (zt - zb) * 0.3, -0.1), (s1 - s0, 0.06, 0.05), 'frame_silver', rotz=rz)
        for s0, s1 in plinth:                        # (the dressed-stone plinth under the windows, 5 cm proud)
            mb.box(Pt((s0 + s1) / 2, (z0 + wb - 0.06) / 2, 0.03), (s1 - s0, 0.08, wb - 0.06 - z0), 'stone_ashlar', rotz=rz)

    for i in range(len(P)):
        a, c = P[i], P[(i + 1) % len(P)]
        L = math.dist(a, c)
        nb = math.degrees(math.atan2(c[1] - a[1], -(c[0] - a[0]))) % 360.0     # (the outward normal's bearing)
        if 300 < nb < 340:                              # the cut corner, facing north-west: one big window
            wall(a, c, [(0.25, L - 0.25, wb, wt, 'glass')], plinth=[(0.0, L)])
        elif 255 < nb < 285:                            # the west face: two windows from its north end, plain to the south
            o = [(L - 1.7, L - 0.2, wb, wt, 'glass'), (L - 3.2, L - 1.95, wb, wt, 'glass')] if L > 3.5 else [(0.3, L - 0.2, wb, wt, 'glass')]
            wall(a, c, o, plinth=[(max(0.0, o[-1][0] - 0.15), L)])
        elif nb < 20 or nb > 340:                       # the north face: the door near its west end, a window east of it
            wall(a, c, [(L - 1.4, L - 0.45, zf, zs - 0.45, 'glass_door'), (L - 2.9, L - 1.8, wb, wt, 'glass')])
            t = ((c[0] - a[0]) / L, (c[1] - a[1]) / L)
            n = (t[1], -t[0])
            for k in range(3):                          # (three steps up to the door from the road between the frames)
                h, d = zf - k * 0.12, 0.3 * (k + 1)
                mb.box((a[0] + t[0] * (L - 0.925) + n[0] * d / 2, a[1] + t[1] * (L - 0.925) + n[1] * d / 2, (z0 + h) / 2),
                       (1.5, d, h - z0), 'stone_step', rotz=math.atan2(t[1], t[0]))
        else:                                           # the east and south faces: plain
            wall(a, c, [])
    # the slab: 0.5 m out from the walls, 0.32 m thick, its fascia white
    def nrm(a, c):
        L = math.dist(a, c)
        return ((c[1] - a[1]) / L, -(c[0] - a[0]) / L)          # (outward on a counter-clockwise outline)
    R = []
    for i in range(len(P)):                          # (each corner where its two walls' lines 0.5 m out meet)
        n1, n2 = nrm(P[i - 1], P[i]), nrm(P[i], P[(i + 1) % len(P)])
        k = 0.5 / (1.0 + n1[0] * n2[0] + n1[1] * n2[1])
        R.append((P[i][0] + (n1[0] + n2[0]) * k, P[i][1] + (n1[1] + n2[1]) * k))
    mb.face([(x, y, top) for x, y in R], 'roof_flat')
    mb.face([(x, y, zs) for x, y in R][::-1], 'plaster_white')
    for i in range(len(R)):
        a, c = R[i], R[(i + 1) % len(R)]
        mb.face([(a[0], a[1], zs), (c[0], c[1], zs), (c[0], c[1], top), (a[0], a[1], top)], 'plaster_white')
    return [mb]


# ============================================================================= 공학원 공사장 (1995.8 - 1999.4)
def north_toll():
    """북문 주차 요금정산소와 차단기 (campus.json `north_toll`, tools/build_campus.py NORTH_TOLL; reference/고증/3.21
    「북문 · 갈림길 · 서쪽 학사길」): the box on the loop's inner edge 31 m from the fork in the 1996 - 1999 scans (3.2 x
    1.5 m, 2.2 - 2.6 m over the road) with a bar across the road at each end, the toll booth of the campus's paid parking
    (1994-11: 북문 among the five gates with barriers and booths, 동아일보 1994-04-27; 「북문 자동차출입 통제 게이트」,
    조선일보 1996-04-08).  The look after the campus's booth on 백양로 in autumn 1997 (reference/학교홈페이지/bakyang.jpg):
    yellow walls with big dark windows, a flat roof, a yellow ticket post, a red and white bar; on a low island.  The bars
    lowered across the road as the scans have them.  Local u along the road, -v towards it."""
    T = CAMPUS.get('north_toll')
    if not T:
        return []
    x, y = T['pos']
    L, W = T['size']
    c, s = math.cos(T['rot']), math.sin(T['rot'])
    W_ = lambda u, v: (x + u * c - v * s, y + u * s + v * c)
    z0 = min(ground(*W_(u, v)) for u in (-L / 2, L / 2) for v in (-W / 2, W / 2))
    mb = MeshBuilder('lm_north_toll')
    mb.xf = local_frame(x, y, T['rot'], z0)
    up = max(ground(*W_(u, v)) for u in (-L / 2, L / 2) for v in (-W / 2, W / 2)) - z0
    zi = up + 0.15                                                      # (the island's top)
    mb.box((0, 0, (zi - 0.3) / 2), (L + 0.6, W + 0.6, zi + 0.3), 'concrete', skip=('bottom',))
    zt = zi + T['height'] - 0.3                                              # (the walls' head; the roof slab over it)
    mb.box((0, 0, zi + 0.45), (L, W, 0.9), 'paint_yellow', skip=('bottom', 'top'))
    for sg in (-1, 1):                                                  # glass all round over the sills
        mb.box((0, sg * (W / 2 - 0.02), zi + 1.45), (L - 0.3, 0.04, 1.1), 'glass_car')
        mb.box((sg * (L / 2 - 0.02), 0, zi + 1.45), (0.04, W - 0.3, 1.1), 'glass_car')
        for k in (-1, 1):                                               # the corner posts
            mb.box((sg * (L / 2 - 0.08), k * (W / 2 - 0.08), zi + 1.45), (0.16, 0.16, 1.1), 'paint_yellow', skip=('bottom', 'top'))
    mb.box((0, 0, (zi + 2.0 + zt) / 2), (L, W, zt - zi - 2.0), 'paint_yellow', skip=('bottom',))
    mb.box((0, 0, zt + 0.08), (L + 0.2, W + 0.2, 0.16), 'paint_yellow')
    mb.box((0, 0, zt + 0.17), (L + 0.36, W + 0.36, 0.02), 'roof_metal', skip=('bottom',))
    # the bars: a post at each end of the box on the road side, the bar lowered across the road
    for u in T['bars_u']:
        zr = ground(*W_(u, -W / 2 - 0.45)) - z0
        mb.box((u, -W / 2 - 0.45, zr + 0.45), (0.3, 0.3, 0.9), 'paint_yellow', skip=('bottom',))
        n = 6
        for k in range(n):                                              # white with red bands
            v0 = -W / 2 - 0.6 - k * T['bar'] / n
            mb.box((u, v0 - T['bar'] / n / 2, zr + 0.85), (0.07, T['bar'] / n, 0.07), 'paint_white' if k % 2 == 0 else 'light_red')
    return [mb]


def _tower_crane(x, y, z, H, brg, jib, cjib):
    """The hammerhead tower crane over 공학원's pit (the July 1997 scans, 고증 4.4): a lattice mast 1.6 m square, the
    slewing ring and the cab on it, a tower head over that with the pendants to the jib and the counter-jib, a
    triangular lattice jib (brg: its bearing, degrees from north), the counter-jib behind with its concrete
    counterweights, the trolley and the hook.  The photos give the place, the jib's height, length and bearing and the
    counterweights' place; the make is a common one of the time, in yellow."""
    mb = MeshBuilder('lm_gongwon_crane')
    Y = 'paint_yellow'
    a = math.radians(90.0 - brg)
    ca, sa = math.cos(a), math.sin(a)
    P = lambda s, t, h: (x + ca * s - sa * t, y + sa * s + ca * t, z + h)         # s along the jib, t to its left, h up
    m, sec = 0.8, 1.6
    for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        rod(mb, P(i * m, j * m, -0.2), P(i * m, j * m, H), 0.1, Y, seg=6)
    nsec = int(H / sec)
    corners = [(-m, -m), (m, -m), (m, m), (-m, m)]
    for k in range(nsec):
        h0, h1 = k * sec, min(H, (k + 1) * sec)
        for c in range(4):
            (s0, t0), (s1, t1) = corners[c], corners[(c + 1) % 4]
            rod(mb, P(s0, t0, h0), P(s1, t1, h0), 0.05, Y, seg=4)
            rod(mb, P(s0, t0, h0) if k % 2 == 0 else P(s1, t1, h0), P(s1, t1, h1) if k % 2 == 0 else P(s0, t0, h1), 0.05, Y, seg=4)
    mb.box(P(0, 0, H + 0.3), (2.4, 2.4, 0.6), Y, rotz=a)                             # the slewing ring
    mb.box(P(1.2, 1.9, H + 1.3), (1.6, 1.4, 2.0), 'paint_white', rotz=a)             # the cab beside the jib's root
    mb.box(P(1.2, 1.9 + 0.71, H + 1.6), (1.3, 0.03, 0.9), 'glass_car', rotz=a)
    hz = H + 0.6
    apex = P(0, 0, hz + 6.5)
    for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1)):                                # the tower head
        rod(mb, P(i * m, j * m, hz), apex, 0.06, Y, seg=6)
    # the jib: two lower chords 1.3 m apart, one upper 1.4 m over them, braced every 2 m
    w2, jh = 0.65, 1.4
    rod(mb, P(0.5, -w2, hz), P(jib, -w2, hz), 0.09, Y, seg=5)
    rod(mb, P(0.5, w2, hz), P(jib, w2, hz), 0.09, Y, seg=5)
    rod(mb, P(0.5, 0, hz + jh), P(jib - 1.0, 0, hz + jh * 0.4), 0.09, Y, seg=5)
    nb = int((jib - 0.5) / 2.0)
    for k in range(nb + 1):
        s = 0.5 + k * (jib - 0.5) / nb
        top = hz + jh - (jh * 0.6) * max(0.0, (s - (jib - 12.0)) / 11.0)
        rod(mb, P(s, -w2, hz), P(s, w2, hz), 0.045, Y, seg=4)
        if k < nb:
            s2 = 0.5 + (k + 1) * (jib - 0.5) / nb
            for t in (-w2, w2):
                rod(mb, P(s, t, hz), P((s + s2) / 2, 0, top), 0.045, Y, seg=4)
                rod(mb, P((s + s2) / 2, 0, top), P(s2, t, hz), 0.045, Y, seg=4)
    # the counter-jib: a walkway between two chords, the counterweights at its end, a rail round it
    rod(mb, P(-0.5, -1.0, hz), P(-cjib, -1.0, hz), 0.07, Y, seg=5)
    rod(mb, P(-0.5, 1.0, hz), P(-cjib, 1.0, hz), 0.07, Y, seg=5)
    mb.box(P(-cjib / 2 - 0.25, 0, hz + 0.05), (cjib - 0.5, 2.0, 0.1), 'metal_dark', rotz=a)
    for t in (-1.0, 1.0):
        rod(mb, P(-0.5, t, hz + 1.0), P(-cjib, t, hz + 1.0), 0.025, Y, seg=4)
    for k, s in enumerate((-7.6, -8.6, -9.6)):
        mb.box(P(s, 0, hz - 0.6), (0.9, 2.6, 2.2), 'concrete', rotz=a)
    mb.box(P(-4.5, 0, hz + 0.7), (2.2, 1.6, 1.2), Y, rotz=a)                          # the hoist's winch house
    # the pendants from the tower head
    rod(mb, apex, P(jib * 0.45, 0, hz + jh), 0.03, 'metal_dark', seg=4)
    rod(mb, apex, P(jib * 0.8, 0, hz + jh * 0.85), 0.03, 'metal_dark', seg=4)
    rod(mb, apex, P(-cjib + 0.5, -1.0, hz), 0.03, 'metal_dark', seg=4)
    rod(mb, apex, P(-cjib + 0.5, 1.0, hz), 0.03, 'metal_dark', seg=4)
    # the trolley 21 m out and the hook hanging 9 m under it
    mb.box(P(21.0, 0, hz - 0.25), (1.6, 1.5, 0.5), Y, rotz=a)
    for t in (-0.25, 0.25):
        rod(mb, P(21.0, t, hz - 0.5), P(21.0, t, hz - 9.5), 0.015, 'metal_dark', seg=4)
    mb.box(P(21.0, 0, hz - 9.8), (0.5, 0.35, 0.6), Y, rotz=a)
    return mb


def _clip_uv(ring, u0, u1, v0, v1):
    """a polygon (u, v) cut to the box u0..u1, v0..v1 (Sutherland - Hodgman: the box is convex)"""
    pts = ring
    for k, (lim, sg) in enumerate(((u0, 1), (u1, -1), (v0, 1), (v1, -1))):
        ax = 0 if k < 2 else 1
        if not pts:
            return []
        res = []
        for i in range(len(pts)):
            a, b = pts[i - 1], pts[i]
            ia, ib = sg * (a[ax] - lim) >= 0, sg * (b[ax] - lim) >= 0
            if ib:
                if not ia:
                    t = (lim - a[ax]) / (b[ax] - a[ax])
                    res.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
                res.append(b)
            elif ia:
                t = (lim - a[ax]) / (b[ax] - a[ax])
                res.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
        pts = res
    return pts


def _in_poly(p, ring):
    c = False
    for i in range(len(ring)):
        (xa, ya), (xb, yb) = ring[i - 1], ring[i]
        if (ya > p[1]) != (yb > p[1]) and p[0] < xa + (p[1] - ya) * (xb - xa) / (yb - ya):
            c = not c
    return c


def _ccw_edges(ring):
    """the ring's edges, counter-clockwise (the outside on the right)"""
    n = len(ring)
    ar = sum(ring[i][0] * ring[(i + 1) % n][1] - ring[(i + 1) % n][0] * ring[i][1] for i in range(n))
    for i in range(n):
        a, b = ring[i], ring[(i + 1) % n]
        yield (a, b) if ar > 0 else (b, a)


def _gongwon_pit(G):
    """The dig behind the hoarding as the 1997-07-28 scans have it (tools/gongwon97.py, reference/고증/4.4 「원본 스캔으로
    다시 읽은 구덩이」): the deck (the first basement's floor) at its three levels with its beams' lines and the columns'
    stubs and their bars on the 9 m grid; over an L the ground floor's slab on its shoring (plywood forms and their
    joints, two rows of props along its open edges and the dark under it); the steel deck (복공) over the dig at the
    north side's west end, its two openings framed in white rails; the stuff on the decks (rebar bundles, stacks of
    forms, boards, lumber).  The lagging and the soldier piles round it are build_campus's med_west quads, the ground
    beyond them its deck."""
    o, rot = G['o'], G['rot']
    ca, sa = math.cos(rot), math.sin(rot)
    to_uv = lambda x, y: ((x - o[0]) * ca + (y - o[1]) * sa, -(x - o[0]) * sa + (y - o[1]) * ca)
    out = []
    rnd = random.Random(19970728181)
    for k, D in enumerate(G['decks']):
        ring = [to_uv(*p) for p in D['ring']]
        z, raised = D['z'], D['kind'] == 'raised'
        d = MeshBuilder('lm_gongwon_%s_%d' % (D['kind'], k))
        d.xf = local_frame(o[0], o[1], rot, 0.0)
        us, vs = [p[0] for p in ring], [p[1] for p in ring]
        top_mat = 'wood_bench' if raised else 'concrete'
        step = 2.5
        u = math.floor(min(us) / step) * step
        while u < max(us):
            v = math.floor(min(vs) / step) * step
            while v < max(vs):
                c = _clip_uv(ring, u, u + step, v, v + step)
                if len(c) >= 3:
                    d.face([(p[0], p[1], z) for p in c], top_mat)
                v += step
            u += step
        # its edges, down a storey (a step to a lower deck shows; the rest stands in the ground or the deck beside it)
        th = 0.6 if raised else 1.2
        for a, b in _ccw_edges(ring):
            d.face([(a[0], a[1], z - th), (b[0], b[1], z - th), (b[0], b[1], z), (a[0], a[1], z)], 'concrete')
        # the beams' lines and, where two main lines cross on the deck, the columns' stubs with their bars
        bw, bh, bm = (0.4, 0.12, 'wood_dark') if raised else (0.5, 0.22, 'concrete_dark')

        def runs(fixed, along, lo, hi):
            segs, s0, t = [], None, lo
            while t <= hi + 1e-6:
                inside = _in_poly((fixed, t) if along == 'v' else (t, fixed), ring)
                if inside and s0 is None:
                    s0 = t
                if (not inside or t + 0.5 > hi) and s0 is not None:
                    if t - s0 > 1.0:
                        segs.append((s0 + 0.2, t - 0.2))
                    s0 = None
                t += 0.5
            return segs
        for uu in D.get('u', []):
            for a, b in runs(uu, 'v', min(vs), max(vs)):
                d.box((uu, (a + b) / 2, z + bh / 2), (bw, b - a, bh), bm, skip=('bottom',))
        for vv in D.get('v', []):
            for a, b in runs(vv, 'u', min(us), max(us)):
                d.box(((a + b) / 2, vv, z + bh / 2), (b - a, bw, bh), bm, skip=('bottom',))
        if not raised:
            for uu in D.get('u', []):
                for vv in D.get('v', []):
                    if _in_poly((uu, vv), ring):
                        d.box((uu, vv, z + 0.7), (0.6, 0.6, 1.4), 'concrete', skip=('bottom',))
                        for du, dv in ((-0.22, -0.22), (0.22, -0.22), (0.22, 0.22), (-0.22, 0.22)):
                            d.box((uu + du, vv + dv, z + 1.85), (0.05, 0.05, 0.9), 'metal_dark', skip=('bottom',))
        else:
            fl = D['floor']
            for x, y in D.get('props', []):
                pu, pv = to_uv(x, y)
                d.box((pu, pv, (fl + z - th) / 2), (0.07, 0.07, z - th - fl), 'metal', skip=('bottom', 'top'))
            for r in D.get('inner', []):          # (the dark under it: the props further in, unlit)
                for a, b in _ccw_edges([to_uv(*p) for p in r]):
                    d.face([(a[0], a[1], fl), (b[0], b[1], fl), (b[0], b[1], z - th), (a[0], a[1], z - th)], 'paint_black')
        out.append(d)
    # the steel deck: plates 2 x 1 m on its girders at the ground's height, its two openings framed by white rails
    B = G.get('bokgong')
    if B:
        d = MeshBuilder('lm_gongwon_bokgong')
        d.xf = local_frame(o[0], o[1], rot, 0.0)
        ring = [to_uv(*p) for p in B['ring']]
        z = B['z']
        u0, u1 = min(p[0] for p in ring), max(p[0] for p in ring)
        v0, v1 = min(p[1] for p in ring), max(p[1] for p in ring)
        hb = []
        for h in B['holes']:
            hu = [to_uv(*p) for p in h]
            hb.append((min(p[0] for p in hu), max(p[0] for p in hu), min(p[1] for p in hu), max(p[1] for p in hu)))
        v = v0
        while v < v1 - 0.05:
            vv = min(v + 1.0, v1)
            u = u0
            while u < u1 - 0.05:
                uu = min(u + 2.0, u1)
                cu, cv = (u + uu) / 2, (v + vv) / 2
                if not any(a <= cu <= b and c <= cv <= e for a, b, c, e in hb):
                    d.box((cu, cv, z - 0.1), (uu - u - 0.03, vv - v - 0.03, 0.2), 'metal_dark', skip=('bottom',))
                u = uu
            v = vv
        for a, b, c, e in hb:
            for pa, pb in (((a, c), (b, c)), ((b, c), (b, e)), ((b, e), (a, e)), ((a, e), (a, c))):
                for hz in (0.55, 1.1):
                    rod(d, (pa[0], pa[1], z + hz), (pb[0], pb[1], z + hz), 0.025, 'paint_white', seg=4)
                L = math.hypot(pb[0] - pa[0], pb[1] - pa[1])
                for t in range(int(L / 1.5) + 1):
                    f = t * 1.5 / L
                    d.box((pa[0] + (pb[0] - pa[0]) * f, pa[1] + (pb[1] - pa[1]) * f, z + 0.56), (0.05, 0.05, 1.12), 'paint_white',
                          skip=('bottom',))
            for gv in (c - 0.15, e + 0.15):          # (the girders under it, seen through the openings)
                d.box(((a + b) / 2, gv, z - 0.55), (b - a + 1.0, 0.3, 0.7), 'metal_dark')
        out.append(d)
    # the stuff on the decks: [x, y, z, L, W, ang, h, kind]
    mb = MeshBuilder('lm_gongwon_stuff')
    for x, y, z, L, W, ang, h, kind in G.get('stuff', []):
        L, W = min(L, 8.0), min(W, 4.0)
        cs, sn = math.cos(ang), math.sin(ang)
        if kind in ('rebar', 'lumber'):
            mat = 'metal_dark' if kind == 'rebar' else 'wood_bench'
            n = max(2, min(8, int(W / 0.18)))
            for layer in range(2):
                for i in range(n - layer):
                    t = (i + 0.5 * layer - (n - 1) / 2) * min(0.18, W / n)
                    du = rnd.uniform(-0.3, 0.3)
                    c = (x + du * cs - t * sn, y + du * sn + t * cs, z + 0.07 + layer * 0.13)
                    mb.box(c, (L + rnd.uniform(-0.4, 0.2), 0.12, 0.12), mat, rotz=ang + rnd.uniform(-0.03, 0.03), skip=('bottom',))
        else:
            mat = 'metal' if kind == 'stack' else 'wood_bench'
            nl = 2 if h < 0.7 else 3
            for k in range(nl):
                dl, dw = rnd.uniform(-0.15, 0.15), rnd.uniform(-0.1, 0.1)
                mb.box((x + dl * cs - dw * sn, y + dl * sn + dw * cs, z + h * (k + 0.5) / nl),
                       (max(0.5, L - 0.25 * k), max(0.4, W - 0.2 * k), h / nl + 0.02), mat, rotz=ang + rnd.uniform(-0.04, 0.04),
                       skip=('bottom',))
    out.append(mb)
    return out


def gongwon_site():
    """The hoarding round 공학원's building site, where the 정구장 had been (tools/build_campus.py GONGWON_SITE): steel
    sheet panels 2.4 m high on posts every 2.5 m following the ground, white over a blue foot band, both faces (6 cm
    apart: coincident faces would read as fully occluded in the AO bake, black on the phones); a steel gate on the
    service road to the north.  Inside it the deck in the pit and the slab, east of it the prefab offices (below)."""
    G = CAMPUS.get('statues', {}).get('gongwon_site')
    if not G:
        return []
    mb = MeshBuilder('lm_gongwon_site')
    ring, (g0, g1) = G['ring'], G['gate']
    n = len(ring)
    H, foot, sink = 2.4, 0.6, 0.3
    for i in range(n):
        (xa, ya, za), (xb, yb, zb) = ring[i], ring[(i + 1) % n]
        gate = g0 <= i < g1
        bands = [(-sink, H + 0.3, 'metal')] if gate else [(-sink, foot, 'paint_blue'), (foot, H, 'paint_white')]
        L = math.hypot(xb - xa, yb - ya) or 1.0
        nx, ny = (yb - ya) / L * 0.03, -(xb - xa) / L * 0.03
        for z0, z1, mat in bands:
            for sg in (1, -1):
                a0, a1 = (xa + sg * nx, ya + sg * ny, za + z0), (xa + sg * nx, ya + sg * ny, za + z1)
                b0, b1 = (xb + sg * nx, yb + sg * ny, zb + z0), (xb + sg * nx, yb + sg * ny, zb + z1)
                mb.face([a0, b0, b1, a1] if sg > 0 else [b0, a0, a1, b1], mat)
        zt = bands[-1][1]
        mb.face([(xa + nx, ya + ny, za + zt), (xb + nx, yb + ny, zb + zt), (xb - nx, yb - ny, zb + zt), (xa - nx, ya - ny, za + zt)],
                'metal_dark')
        h = H + (0.45 if g0 <= i <= g1 else 0.1)
        mb.box((xa, ya, za + (h - sink) / 2), (0.1, 0.1, h + sink), 'metal_dark', rotz=math.atan2(yb - ya, xb - xa))
    out = [mb]
    if 'decks' in G:
        out += _gongwon_pit(G)
    elif 'pit' not in G:
        return out
    # Behind the hoarding, as the vertical aerial photos of 28 July 1997 have it (reference/고증/4.4): no storey over
    # the ground yet.  A concrete deck 3 m under the ground with its grid of beams and the columns' stubs standing out
    # of it (8 m bays, as the photos' grid), and along the west side a slab at the ground's own height, darker, in
    # narrower strips.  (u, v): the site's own frame
    for key, name, bay, surf, line in (('pit', 'lm_gongwon_deck', 8.0, 'concrete', 'concrete_dark'),
                                       ('slab', 'lm_gongwon_slab', 4.0, 'concrete_dark', 'concrete')):
        if key not in G:
            continue
        u0, u1, v0, v1, z = G[key]
        ins = 4.5 if key == 'pit' else (0.0 if 'decks' in G else 2.5)   # (inside the levelled ground's 5 m cells, which slope up at its rim)
        u0, u1, v0, v1 = u0 + ins, u1 - ins, v0 + ins, v1 - ins
        d = MeshBuilder(name)
        d.xf = local_frame(G['o'][0], G['o'][1], G['rot'], z + 0.1)
        d.box(((u0 + u1) / 2, (v0 + v1) / 2, -0.45), (u1 - u0, v1 - v0, 1.0), surf, skip=('bottom',))
        nu, nv = int((u1 - u0) / bay), int((v1 - v0) / bay)
        us = [u0 + (u1 - u0 - nu * bay) / 2 + bay * i for i in range(nu + 1)]
        vs = [v0 + (v1 - v0 - nv * bay) / 2 + bay * j for j in range(nv + 1)]
        bw, bh = (0.5, 0.22) if key == 'pit' else (0.18, 0.06)
        for u in us:
            d.box((u, (v0 + v1) / 2, 0.05 + bh / 2), (bw, v1 - v0 - 0.4, bh), line)
        for v in vs:
            d.box(((u0 + u1) / 2, v, 0.05 + bh / 2), (u1 - u0 - 0.4, bw, bh), line)
        if key == 'pit':
            for u in us:
                for v in vs:
                    d.box((u, v, 0.05 + 0.7), (0.6, 0.6, 1.4), 'concrete')
        out.append(d)
    if G.get('crane'):
        out.append(_tower_crane(*G['crane']))
    # the site's prefab offices east of it: white panel walls on a blue foot band, a low grey roof, a band of windows to
    # each floor on the long sides (the vertical photos give their plans and the long one's two storeys).  The long one
    # as the 1996 photos from the south have it (서울연구원 51989 · 51996 · 52003, reference/고증/4.4 「조립식 사무실」):
    # cream panel walls, along its south side an open gallery to the upper floor under the roof's overhang, a railing
    # with the contractor's sign board on it, a straight stair up to it along the face
    for k, (u0, u1, v0, v1, z, h) in enumerate(G.get('sheds', [])):
        d = MeshBuilder('lm_gongwon_shed_%d' % k)
        d.xf = local_frame(G['o'][0], G['o'][1], G['rot'], z)
        cu, cv, L, W = (u0 + u1) / 2, (v0 + v1) / 2, u1 - u0, v1 - v0
        if k == 0 and h > 4.0:
            gw, zg = 1.3, 2.45                          # (the gallery's depth, its floor)
            d.box((cu, cv, h / 2 - 0.1), (L, W, h + 0.2), 'plaster_cream', skip=('bottom', 'top'))
            d.box((cu, cv - gw / 2, h + 0.06), (L + 0.3, W + gw + 0.3, 0.12), 'roof_metal')
            d.box((cu, v0 - gw / 2, zg), (L, gw, 0.14), 'metal_dark')
            for zr in (zg + 0.5, zg + 0.95):
                d.box((cu, v0 - gw + 0.03, zr), (L, 0.05, 0.05), 'paint_white')
            n = int(L / 2.6)
            for i in range(n + 1):
                d.box((u0 + L * i / n, v0 - gw + 0.05, h / 2), (0.08, 0.08, h), 'metal_dark')
            d.box((u0 + L * 0.72, v0 - gw - 0.02, zg + 0.55), (L * 0.3, 0.04, 0.8), 'paint_white')
            sa, sb = cu - 6.5, cu - 1.5                 # (the stair: up east along the gallery's outer edge, outside it)
            ns = 14
            for i in range(ns):
                us = sa + (sb - sa) * (i + 0.5) / ns
                d.box((us, v0 - gw - 0.55, zg * (i + 1) / ns - 0.04), ((sb - sa) / ns + 0.02, 1.0, 0.08), 'metal_dark')
            rod(d, (sa, v0 - gw - 1.05, 0.9), (sb, v0 - gw - 1.05, zg + 0.9), 0.03, 'paint_white', seg=4)
        else:
            d.box((cu, cv, 0.2), (L, W, 1.0), 'paint_blue', skip=('bottom', 'top'))
            d.box((cu, cv, 0.7 + (h - 0.7) / 2), (L, W, h - 0.7), 'paint_white', skip=('bottom', 'top'))
            d.box((cu, cv, h + 0.06), (L + 0.3, W + 0.3, 0.12), 'roof_metal')
        long_u = L >= W
        n = max(1, int((L if long_u else W) / 3.0))
        for fl in range(max(1, int(round(h / 2.6)))):
            zc = fl * 2.5 + 1.55
            if zc + 0.5 > h:
                break
            for i in range(n):
                t = ((i + 0.5) / n - 0.5) * (L if long_u else W)
                for sg in (-1, 1):
                    if long_u:
                        d.box((cu + t, cv + sg * (W / 2 + 0.02), zc), (1.5, 0.05, 0.9), 'glass')
                    else:
                        d.box((cu + sg * (L / 2 + 0.02), cv + t, zc), (0.05, 1.5, 0.9), 'glass')
        out.append(d)
    return out


def _heap(mb, rnd, x, y, z, rx, ry, h, a, mat, nr=4, ns=12):
    """a low mound of spoil or rubble, rx x ry across and h high, its foot 0.3 m into the ground, the rings jittered"""
    ca, sa = math.cos(a), math.sin(a)
    rings = []
    for i in range(1, nr + 1):
        t = i / nr
        ring = []
        for k in range(ns):
            th = 2 * math.pi * k / ns
            j = 1.0 + rnd.uniform(-0.15, 0.15)
            u, v = rx * t * math.cos(th) * j, ry * t * math.sin(th) * j
            zz = z - 0.3 if i == nr else z + h * (1.0 - t * t) ** 0.8 * (1.0 + rnd.uniform(-0.15, 0.15))
            ring.append((x + u * ca - v * sa, y + u * sa + v * ca, zz))
        rings.append(ring)
    top = (x, y, z + h)
    for k in range(ns):
        mb.face([top, rings[0][k], rings[0][(k + 1) % ns]], mat)
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(ns):
            j = (k + 1) % ns
            mb.quad(r0[k], r1[k], r1[j], r0[j], mat)


def _excavator(mb, x, y, z, a):
    """a tracked excavator (the frames: a pale machine, its arm out to one side), its arm along a"""
    ca, sa = math.cos(a), math.sin(a)
    P = lambda u, v, w: (x + u * ca - v * sa, y + u * sa + v * ca, z + w)
    for s in (-1.1, 1.1):                                   # the tracks
        c = P(0.0, s, 0.4)
        mb.box(c, (3.6, 0.6, 0.8), 'metal_dark', rotz=a)
    c = P(-0.3, 0.0, 1.3)
    mb.box(c, (2.8, 2.4, 1.0), 'paint_yellow', rotz=a)     # the body on its slewing ring
    mb.box(P(-1.5, 0.0, 1.5), (0.6, 2.3, 1.0), 'paint_yellow', rotz=a)          # (the counterweight)
    mb.box(P(0.55, 0.65, 2.45), (1.0, 0.95, 1.3), 'paint_yellow', rotz=a, mats={'sides': 'glass_car', 'top': 'paint_yellow'})
    rod(mb, P(0.9, -0.3, 1.8), P(3.6, -0.3, 4.2), 0.25, 'paint_yellow', seg=4)  # the boom, the arm, the bucket
    rod(mb, P(3.6, -0.3, 4.2), P(5.4, -0.3, 1.2), 0.18, 'paint_yellow', seg=4)
    mb.box(P(5.5, -0.3, 0.75), (0.9, 1.0, 0.8), 'metal_dark', rotz=a)


def _crawler_crane(mb, x, y, z, a):
    """a crawler crane, its lattice boom raised along a (the frames: a pale body, the boom 17 m on to the east-north-east)"""
    ca, sa = math.cos(a), math.sin(a)
    P = lambda u, v, w: (x + u * ca - v * sa, y + u * sa + v * ca, z + w)
    for s in (-1.6, 1.6):
        mb.box(P(0.0, s, 0.5), (5.2, 0.8, 1.0), 'metal_dark', rotz=a)
    mb.box(P(-0.6, 0.0, 1.9), (4.2, 3.0, 1.8), 'paint_yellow', rotz=a)
    mb.box(P(1.0, 1.1, 2.9), (1.4, 0.9, 1.6), 'paint_yellow', rotz=a, mats={'sides': 'glass_car', 'top': 'paint_yellow'})
    foot, el, L = P(1.3, -0.4, 2.2), math.radians(32.0), 18.0
    tip = P(1.3 + L * math.cos(el), -0.4, 2.2 + L * math.sin(el))
    for dv, dw in ((-0.45, -0.45), (0.45, -0.45), (-0.45, 0.45), (0.45, 0.45)):     # (the lattice's four chords)
        rod(mb, (foot[0] - sa * dv, foot[1] + ca * dv, foot[2] + dw), (tip[0] - sa * dv * 0.4, tip[1] + ca * dv * 0.4, tip[2] + dw * 0.4),
            0.06, 'paint_yellow', seg=4)
    for k in range(1, 12):                                  # (and its zigzag)
        t0, t1 = (k - 1) / 12, k / 12
        q0 = [foot[i] + (tip[i] - foot[i]) * t0 for i in range(3)]
        q1 = [foot[i] + (tip[i] - foot[i]) * t1 for i in range(3)]
        rod(mb, (q0[0], q0[1], q0[2] - 0.4 * (1 - 0.6 * t0)), (q1[0], q1[1], q1[2] + 0.4 * (1 - 0.6 * t1)), 0.04, 'paint_yellow', seg=4)
    rod(mb, tip, (tip[0], tip[1], z + 3.0), 0.02, 'metal_dark', seg=4)                # (the hook's rope)
    mb.box((tip[0], tip[1], z + 2.7), (0.4, 0.3, 0.6), 'metal_dark', rotz=a)


def jh_site():
    """제2인문관 공사장 and 종합관's yard north of the slab as the 1997-07-28 scans have them (tools/widang97.py site,
    campus.json `jh_site`; reference/고증/3.12 「마당 위의 것」, 3.1 「북쪽 마당의 잔해」): the prefab office (white panels on a
    blue foot, as 공학원's), flat stacks of dark plates and formwork, a stack of long concrete piles, spoil heaps and a
    heap of sand, an excavator and a crawler crane, the fence of white posts and a rail along 빌링슬리관's lawn, and on
    종합관's yard the rubble of 1996 (low heaps with boards, sheets and broken furniture on them).  Its own stream."""
    J = CAMPUS.get('jh_site')
    if not J:
        return []
    rnd = random.Random(19970728)
    mb = MeshBuilder('lm_jh_site')
    extra = []
    for k_, (cx, cy, z, L, W, ang, h) in enumerate(J['sheds']):
        d = MeshBuilder('lm_jh_shed_%d' % k_)
        d.xf = local_frame(cx, cy, ang, z)
        d.box((0, 0, 0.2), (L, W, 1.0), 'paint_blue', skip=('bottom', 'top'))
        d.box((0, 0, 0.7 + (h - 0.7) / 2), (L, W, h - 0.7), 'paint_white', skip=('bottom', 'top'))
        d.box((0, 0, h + 0.06), (L + 0.3, W + 0.3, 0.12), 'roof_metal')
        n = max(1, int(L / 3.0))
        for i in range(n):
            t = ((i + 0.5) / n - 0.5) * L
            for sg in (-1, 1):
                d.box((t, sg * (W / 2 + 0.02), 1.55), (1.5, 0.05, 0.9), 'glass')
        d.box((L / 2 + 0.02, 0.0, 1.0), (0.05, 0.9, 2.0), 'door_frame')
        extra.append(d)
    for cx, cy, z, L, W, ang, h in J['stacks']:
        for k in range(3):
            dl, dw = rnd.uniform(-0.3, 0.3), rnd.uniform(-0.2, 0.2)
            mb.box((cx + dl, cy + dw, z + h * (k + 0.5) / 3 - 0.05), (L - 0.4 * k, W - 0.3 * k, h / 3 + 0.1), 'metal_dark', rotz=ang + rnd.uniform(-0.03, 0.03),
                   skip=('bottom',))
    for cx, cy, z, L, W, ang, h in J['piles']:
        ca, sa = math.cos(ang), math.sin(ang)
        n = int(W / 0.45)
        for layer in range(2):
            for i in range(n - layer):
                v = (i + 0.5 * layer - (n - 1) / 2) * 0.45
                u = rnd.uniform(-0.6, 0.6)
                c = (cx + u * ca - v * sa, cy + u * sa + v * ca, z + 0.17 + layer * 0.32)
                mb.box(c, (L + rnd.uniform(-1.0, 0.5), 0.36, 0.32), 'concrete', rotz=ang + rnd.uniform(-0.02, 0.02), skip=('bottom',))
    for x, y, z, rx, ry, h, a, mat in J['heaps']:
        _heap(mb, rnd, x, y, z, rx, ry, h, a, mat)
    for x, y, z, a, kind in J['machines']:
        (_excavator if kind == 'excavator' else _crawler_crane)(mb, x, y, z, a)
    posts = J['posts']
    for (x, y, z) in posts:                                   # the fence: posts and a rail
        mb.box((x, y, z + 0.6), (0.14, 0.14, 1.8), 'paint_white', skip=('bottom',))
    for (xa, ya, za), (xb, yb, zb) in zip(posts, posts[1:]):
        for hz in (1.3, 0.7):
            rod(mb, (xa, ya, za + hz), (xb, yb, zb + hz), 0.03, 'metal', seg=4)
    hd = J.get('hoard', [])                          # the hoarding along the yard's east side: sheet panels 2.4 m high on posts
    for (xa, ya, za), (xb, yb, zb) in zip(hd, hd[1:]):
        L = math.hypot(xb - xa, yb - ya) or 1.0
        nx, ny = (yb - ya) / L * 0.03, -(xb - xa) / L * 0.03
        for z0, z1, mat in ((-0.3, 0.6, 'paint_blue'), (0.6, 2.4, 'paint_white')):
            for sg in (1, -1):
                a0, a1 = (xa + sg * nx, ya + sg * ny, za + z0), (xa + sg * nx, ya + sg * ny, za + z1)
                b0, b1 = (xb + sg * nx, yb + sg * ny, zb + z0), (xb + sg * nx, yb + sg * ny, zb + z1)
                mb.face([a0, b0, b1, a1] if sg > 0 else [b0, a0, a1, b1], mat)
        mb.box((xa, ya, za + 1.05), (0.1, 0.1, 2.7), 'metal_dark', rotz=math.atan2(yb - ya, xb - xa))
    for x, y, z, rx, ry, h, a in J['rubble']:
        _heap(mb, rnd, x, y, z, rx, ry, h * 0.7, a, 'concrete_dark', nr=3, ns=10)
        for k in range(rnd.randint(2, 4)):                    # (boards, sheets, a cabinet's carcass on it)
            u, v = rnd.uniform(-rx, rx) * 0.5, rnd.uniform(-ry, ry) * 0.5
            c = (x + u * math.cos(a) - v * math.sin(a), y + u * math.sin(a) + v * math.cos(a), z + h * 0.55)
            mat = rnd.choice(['wood_dark', 'metal', 'paint_white', 'wood_bench'])
            mb.box(c, (rnd.uniform(0.6, 1.8), rnd.uniform(0.4, 1.0), rnd.uniform(0.1, 0.6)), mat, rotz=a + rnd.uniform(0, math.pi))
    return [mb] + extra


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


# ============================================================================= 제1공학관 안뜰의 낮은 동과 서쪽 옹벽
def eng_hall():
    """The one-storey hall in 제1공학관's court and the retaining wall west of the court's lot (tools/eng97.py,
    reference/고증/3.8 「안뜰과 남쪽 땅」; the 1997-07-28 scans, the Kakao skyview of 2008 and 2010).  The scans give the
    roof: a flat roof 54 x 27 m behind a bright parapet, a raised strip (a monitor) along its middle, a small porch on
    the north side.  Its walls are an approximation: plain white, a band of high lights along the long sides (the
    monitor's too), a door in the porch.  The wall: concrete under a coping, 5 - 6 m over the lot, the upper ground
    behind it a deck over the grid's cells whose nodes went down to the lot's level (as the terraces' decks)."""
    G = CAMPUS.get('eng1_yard')
    if not G:
        return []
    u0, u1, v0, v1 = G['hall']
    top, roof = G['top'], G['top'] + G['roof']
    mb = MeshBuilder('lm_eng_hall')
    mb.xf = local_frame(G['o'][0], G['o'][1], G['ang'], G['base'])
    body = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
    mb.prism(body, -1.5, roof, 'plaster_white', mat_top='roof_flat')
    t = 0.25                                     # the parapet: its coping bright in the scans
    for cu, cv, su, sv in (((u0 + u1) / 2, v0 + t / 2, u1 - u0, t), ((u0 + u1) / 2, v1 - t / 2, u1 - u0, t),
                           (u0 + t / 2, (v0 + v1) / 2, t, v1 - v0 - 2 * t), (u1 - t / 2, (v0 + v1) / 2, t, v1 - v0 - 2 * t)):
        mb.box((cu, cv, (roof + top) / 2), (su, sv, top - roof), 'plaster_white', skip=('bottom',))
    # a band of high lights along the long sides and the west end (not seen in the scans)
    zl0, zl1 = roof - 2.3, roof - 0.9
    n = int((u1 - u0 - 3.0) / 4.5)
    for k in range(n):
        uc = u0 + 1.5 + (k + 0.5) * (u1 - u0 - 3.0) / n
        for vf, sg in ((v0, -1), (v1, 1)):
            if sg > 0 and G['porch'][0] - 1.0 < uc < G['porch'][1] + 1.0:
                continue
            mb.box((uc, vf + sg * 0.02, (zl0 + zl1) / 2), (3.0, 0.06, zl1 - zl0), 'glass')
            mb.box((uc, vf + sg * 0.03, zl0 - 0.05), (3.2, 0.1, 0.1), 'frame_dark')
    for k in range(5):
        vc = v0 + 2.0 + (k + 0.5) * (v1 - v0 - 4.0) / 5
        mb.box((u0 - 0.02, vc, (zl0 + zl1) / 2), (0.06, 3.0, zl1 - zl0), 'glass')
    # the monitor along the roof's middle
    m0, m1, n0, n1, mh = G['monitor']
    mb.box(((m0 + m1) / 2, (n0 + n1) / 2, (roof + top + mh) / 2), (m1 - m0, n1 - n0, top + mh - roof), 'plaster_white',
           mats={'top': 'roof_flat'}, skip=('bottom',))
    for vf, sg in ((n0, -1), (n1, 1)):
        mb.box(((m0 + m1) / 2, vf + sg * 0.02, top + mh - 0.75), (m1 - m0 - 1.0, 0.06, 0.8), 'glass')
    # the porch on the north side, its door
    p0, p1, q0, q1, ph = G['porch']
    mb.box(((p0 + p1) / 2, (q0 + q1) / 2, ph / 2 - 0.25), (p1 - p0, q1 - q0, ph + 0.5), 'plaster_white', mats={'top': 'roof_flat'},
           skip=('bottom',))
    mb.box(((p0 + p1) / 2, q1 + 0.02, 1.25), (1.8, 0.06, 2.2), 'glass')
    mb.box(((p0 + p1) / 2, q1 + 0.03, 2.4), (2.0, 0.1, 0.12), 'frame_dark')
    out = [mb]
    # the retaining wall and the deck behind it (world coordinates).  Over the lot (its first three runs) the wall is a
    # storey's face under the upper ground in the school's photo of 1994 - 1995 (자료 R eng2.jpg, reference/고증/3.8
    # 「서쪽 옹벽의 세부」): white square tiles, a solid parapet under a pale coping, a row of windows (eng2_plaza below)
    P2 = CAMPUS.get('eng2_plaza') or {}
    tiled = set(P2.get('tile_runs', []))
    wl = MeshBuilder('lm_eng_wall')
    R = G.get('walls', [])
    _wall_joined(wl, R, 0.4, ['tile_white' if k in tiled else 'concrete' for k in range(len(R))], 'stone_trim')
    dk = G.get('deck')
    if dk:
        for f in dk['f']:
            q = [tuple(dk['v'][i]) for i in f]
            wl.face(q, 'terrain_drape')
            WALK_FACES.append(q)
        for ring in dk['rim']:                                   # a skirt under its rim, down past the lot's level
            for a, b in zip(ring, ring[1:]):
                q = [(a[0], a[1], a[2] - 7.0), (b[0], b[1], b[2] - 7.0), tuple(b), tuple(a)]
                wl.face(q, 'concrete')
                wl.face(q[::-1], 'concrete')
    # the bay in the wall at v 0: the planted strip's ground out to its coping (tools/eng97.py BAY)
    bay = G.get('bay')
    if bay:
        cx, cy = sum(p[0] for p in bay) / len(bay), sum(p[1] for p in bay) / len(bay)
        cz = sum(p[2] for p in bay) / len(bay)
        for a, b in zip(bay, bay[1:] + bay[:1]):
            q = [(cx, cy, cz + 0.03), (a[0], a[1], a[2] + 0.03), (b[0], b[1], b[2] + 0.03)]
            if (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) < 0:
                q = q[::-1]
            wl.face(q, 'grass')
            WALK_FACES.append(q)
    # the terrace's long planter over the lot's wall south of 제3공학관 and the paved strip north of it (tools/eng97.py
    # PLANTER): its soil PLANTER_TOP over the deck, a low rim round it on the deck, a rim across it
    P = G.get('planter')
    if P:
        zt, zd = P['top'], P['deck']
        box = [tuple(p) for p in P['box']]
        if (box[1][0] - box[0][0]) * (box[2][1] - box[0][1]) - (box[1][1] - box[0][1]) * (box[2][0] - box[0][0]) < 0:
            box = box[::-1]
        q = [(x, y, zt) for x, y in box]
        wl.face(q, 'soil')
        WALK_FACES.append(q)
        for a, b in zip(box, box[1:] + box[:1]):
            wl.face([(a[0], a[1], zd - 6.0), (b[0], b[1], zd - 6.0), (b[0], b[1], zt + 0.08), (a[0], a[1], zt + 0.08)], 'stone_trim')
            wl.face([(a[0], a[1], zt + 0.08), (b[0], b[1], zt + 0.08), (b[0], b[1], zd - 6.0), (a[0], a[1], zd - 6.0)], 'stone_trim')
        (ax, ay), (bx, by) = P['cross']
        wl.box(((ax + bx) / 2, (ay + by) / 2, zt + 0.04), (math.hypot(bx - ax, by - ay), 0.25, 0.08), 'stone_trim',
               rotz=math.atan2(by - ay, bx - ax))
        st = [tuple(p) for p in P['strip']]
        if (st[1][0] - st[0][0]) * (st[2][1] - st[0][1]) - (st[1][1] - st[0][1]) * (st[2][0] - st[0][0]) < 0:
            st = st[::-1]
        q = [(x, y, zd + 0.03) for x, y in st]
        wl.face(q, 'pavers')
        WALK_FACES.append(q)
    out.append(wl)
    if P2:
        out += _eng2_plaza(P2)
    if CAMPUS.get('s3_slab'):
        out.append(_s3_slab(CAMPUS['s3_slab']))
    return out


def _ccw(q):
    """a plan outline counter-clockwise"""
    a = sum(q[i][0] * q[(i + 1) % len(q)][1] - q[(i + 1) % len(q)][0] * q[i][1] for i in range(len(q)))
    return q if a > 0 else q[::-1]


def _s3_slab(S):
    """the concrete slab west of 제3공학관 in July 1997 (tools/west_ground.py slab, reference/고증/4.12.1): its top 2.6 m over the
    drive, a planted bed in a kerb on it along the hall.  Plain concrete: no source for its faces"""
    mb = MeshBuilder('lm_s3_slab')
    top, bed = _ccw([tuple(q) for q in S['top']['q']]), _ccw([tuple(q) for q in S['bed']['q']])
    z, zb = S['top']['z'], S['bed']['z']
    mb.prism(top, z - 4.5, z, 'concrete', mat_top='concrete')     # (ground() has the slab itself: a plate)
    mb.prism(bed, z - 0.1, zb, 'concrete', mat_top='stone_trim')
    cx, cy = sum(q[0] for q in bed) / 4, sum(q[1] for q in bed) / 4
    L = [math.hypot(bed[i][0] - bed[i - 1][0], bed[i][1] - bed[i - 1][1]) for i in (1, 2)]
    ex = [((bed[i][0] - bed[i - 1][0]) / l, (bed[i][1] - bed[i - 1][1]) / l) for i, l in zip((1, 2), L)]
    a, b = L[0] / 2 - 0.2, L[1] / 2 - 0.2                # (the soil inside a kerb 0.2 m wide)
    soil = [(cx + ex[0][0] * s * a + ex[1][0] * t * b, cy + ex[0][1] * s * a + ex[1][1] * t * b, zb + 0.02)
            for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    mb.face(soil, 'grass')
    WALK_FACES.append([(x, y, z) for x, y in top])
    WALK_FACES.append([(x, y, zb) for x, y in bed])
    return mb


def strut(mb, a, b, w, mat, out=None):
    """a thin bar from a to b as two crossed strips (seen from any side); out: the way its first strip faces"""
    a, b = Vector(a), Vector(b)
    t = (b - a).normalized()
    u = t.cross(Vector(out) if out is not None else Vector((0, 0, 1)))
    u = u.normalized() if u.length > 1e-3 else Vector((1, 0, 0))
    v = u.cross(t)
    u, v = u * w / 2, v * w / 2
    mb.quad(tuple(a + u + v), tuple(b + u + v), tuple(b - u + v), tuple(a - u + v), mat)
    mb.quad(tuple(a - v), tuple(b - v), tuple(b + u + v), tuple(a + u + v), mat)
    mb.quad(tuple(b - v), tuple(a - v), tuple(a - u + v), tuple(b - u + v), mat)


def geodesic(mb, c, r, h, glass, frame, freq=4, w=0.06):
    """a geodesic dome (an icosahedron's upper half, each face cut in freq x freq) round the centre c of its foot: r its
    radius, h its height; the glass and a net of bars along every edge"""
    g = (1 + math.sqrt(5)) / 2
    V = [Vector(p).normalized() for p in ((-1, g, 0), (1, g, 0), (-1, -g, 0), (1, -g, 0), (0, -1, g), (0, 1, g), (0, -1, -g), (0, 1, -g),
                                          (g, 0, -1), (g, 0, 1), (-g, 0, -1), (-g, 0, 1))]
    F = [(i, j, k) for i in range(12) for j in range(i + 1, 12) for k in range(j + 1, 12)
         if max((V[i] - V[j]).length, (V[j] - V[k]).length, (V[i] - V[k]).length) < 1.2]
    Q = V[0].rotation_difference(Vector((0, 0, 1)))         # (a corner at the top: the cut at the foot is then level)
    V = [Q @ v for v in V]
    P = lambda v: Vector((c[0] + r * v.x, c[1] + r * v.y, c[2] + h * v.z))
    edges = {}
    for i, j, k in F:
        q = lambda a, b: (V[i] * (freq - a - b) + V[j] * a + V[k] * b).normalized()
        tri = [(q(a, b), q(a + 1, b), q(a, b + 1)) for a in range(freq) for b in range(freq - a)] + \
            [(q(a + 1, b), q(a + 1, b + 1), q(a, b + 1)) for a in range(freq) for b in range(freq - a - 1)]
        for T in tri:
            if min(v.z for v in T) < -1e-4:
                continue
            m = (T[0] + T[1] + T[2]) / 3
            if (T[1] - T[0]).cross(T[2] - T[0]).dot(m) < 0:
                T = T[::-1]
            mb.face([tuple(P(v)) for v in T], glass)
            for a, b in zip(T, T[1:] + T[:1]):
                key = tuple(sorted(tuple(round(x, 3) + 0.0 for x in v) for v in (a, b)))
                edges[key] = (a, b)
    for a, b in edges.values():
        strut(mb, P(a), P(b), w, frame, out=(a + b) / 2)


def _eng2_plaza(P):
    """제2 · 제3공학관 사이 in 1997 (tools/eng97.py plaza_parts, reference/고증/3.8 「제2 · 제3공학관 사이」): the 1997 scans
    and the school's photo of 1994 - 1995 (자료 R eng2.jpg) on the paved deck: a glass dome on a low white curb in the
    middle of its ring-paved west part, a white planter with low glass pyramids in it on its east part, the flight down east
    to the upper ground behind the wall; the one-storey bridge from 제2공학관's east end over the lane to the north block;
    the windows in the wall over the lot.  World coordinates, heights on the working datum"""
    mb = MeshBuilder('lm_eng2_plaza')
    x, y, r, z0, zt = P['dome']
    curb = 0.45
    mb.cylinder((x, y), r + 0.3, z0 - 0.3, z0 + curb, 'tile_white', seg=24)
    # a geodesic dome, as the photo shows it: grey see-through glass in a close net of pale triangles (no room behind it:
    # `glass` and `glass_green` paint one behind every pane, which put bookcases and classrooms into the dome)
    geodesic(mb, (x, y, z0 + curb), r, zt - z0 - curb, 'glass_car', 'frame_white')
    mb.face([(x + r * math.cos(2 * math.pi * k / 20), y + r * math.sin(2 * math.pi * k / 20), z0 + curb + 0.02) for k in range(20)], 'plaster_grey')
    py = P['pyramid']
    rim, gl, zp, zr = _ccw([tuple(q) for q in py['rim']]), _ccw([tuple(q) for q in py['glass']]), py['z'], py['top']
    for a, b in zip(rim, rim[1:] + rim[:1]):            # (the planter's white sides, its top a bed of shrubs)
        mb.quad((a[0], a[1], zp - 0.3), (b[0], b[1], zp - 0.3), (b[0], b[1], zr), (a[0], a[1], zr), 'tile_white')
    mb.face([(q[0], q[1], zr - 0.05) for q in rim], 'grass')
    for a, b in zip(gl, gl[1:] + gl[:1]):
        mb.quad((a[0], a[1], zr - 0.05), (b[0], b[1], zr - 0.05), (b[0], b[1], zr + 0.25), (a[0], a[1], zr + 0.25), 'frame_white')
    # (the photo: a row of four low peaks; the scans: a grid in the glass.  Two rows of four)
    (o_, a_, _, b_), (nu, nv), zb = gl, (4, 2), zr + 0.25
    if math.dist(o_, a_) < math.dist(o_, b_):
        nu, nv = nv, nu
    G = lambda i, j, z: (o_[0] + (a_[0] - o_[0]) * i / nu + (b_[0] - o_[0]) * j / nv, o_[1] + (a_[1] - o_[1]) * i / nu + (b_[1] - o_[1]) * j / nv, z)
    mb.face([(q[0], q[1], zr) for q in gl], 'plaster_grey')
    for i in range(nu):
        for j in range(nv):
            q, top_ = [G(i, j, zb), G(i + 1, j, zb), G(i + 1, j + 1, zb), G(i, j + 1, zb)], G(i + 0.5, j + 0.5, zb + 0.8)
            for a, b in zip(q, q[1:] + q[:1]):
                mb.face([a, b, top_], 'glass_car')
                strut(mb, a, top_, 0.05, 'frame_white')
                strut(mb, a, b, 0.05, 'frame_white')
    # the flight: a granite block to each tread; walked on as one ramp through the nosings (flat faces per tread keep
    # the feet under the next riser, whose back the wall rays hit), from the plaza's edge to the upper ground
    trs = P['flight']['treads']
    zfoot = trs[-1]['z'] - 0.6
    for t in trs:
        q = _ccw([tuple(c) for c in t['q']])
        mb.prism(q, zfoot, t['z'], 'stone_granite', mat_top='stone_granite')
    rise = trs[0]['z'] - trs[1]['z']
    h0, h1, f1, f0 = trs[0]['q'][0], trs[0]['q'][3], trs[-1]['q'][2], trs[-1]['q'][1]
    zh, zf = trs[0]['z'] + rise + 0.02, trs[-1]['z'] + 0.02
    ramp = [(h0[0], h0[1], zh), (f0[0], f0[1], zf), (f1[0], f1[1], zf), (h1[0], h1[1], zh)]
    if (ramp[1][0] - ramp[0][0]) * (ramp[2][1] - ramp[0][1]) - (ramp[1][1] - ramp[0][1]) * (ramp[2][0] - ramp[0][0]) < 0:
        ramp = ramp[::-1]
    WALK_FACES.append(ramp)
    # the bridge: a covered passage, its windows open through from side to side (the photo: squares of glass 1.35 m high with
    # the far side's seen through them, 0.75 m under the roof, a deep plain wall under them)
    br = P['bridge']
    q, b0, b1 = _ccw([tuple(c) for c in br['q']]), br['z0'], br['z1']
    zs, zh, fl, th = b1 - 2.1, b1 - 0.75, b0 + 0.9, 0.2
    mb.face([(p[0], p[1], b1) for p in q], 'roof_flat')
    mb.face([(p[0], p[1], b0) for p in q[::-1]], 'concrete')
    inn = MeshBuilder('lm_eng2_bridge')                 # (the passage inside: blender/bake.py OPEN_MIN)
    inn.face([(p[0], p[1], fl) for p in q], 'concrete')
    inn.face([(p[0], p[1], b1 - 0.3) for p in q[::-1]], 'plaster_white')
    for a, b in zip(q, q[1:] + q[:1]):
        L = math.dist(a, b)
        dx, dy = (b[0] - a[0]) / L, (b[1] - a[1]) / L
        Pb = lambda s, z, d=0.0: (a[0] + dx * s + dy * d, a[1] + dy * s - dx * d, z)
        if L < 8.0:                                     # (the short ends stand against the two halls)
            flat_wall(mb, Pb, 0.0, L, b0, b1, 'tile_white')
            continue
        n = int(L / 2.2)
        w = L / n
        H = [(w * (i + 0.15), w * (i + 0.85), zs, zh) for i in range(n)]
        wall_holes(mb, Pb, 0.0, L, b0, b1, 'tile_white', H)
        wall_holes(inn, lambda s, z, d=0.0: Pb(L - s, z, d - th), 0.0, L, fl, b1 - 0.3, 'plaster_white', [(L - h[1], L - h[0], zs, zh) for h in H])
        for s0, s1, _, _ in H:
            mb.quad(Pb(s0, zs), Pb(s0, zs, -th), Pb(s1, zs, -th), Pb(s1, zs), 'stone_trim')
            mb.quad(Pb(s1, zh), Pb(s1, zh, -th), Pb(s0, zh, -th), Pb(s0, zh), 'tile_white')
            mb.quad(Pb(s0, zh), Pb(s0, zh, -th), Pb(s0, zs, -th), Pb(s0, zs), 'tile_white')
            mb.quad(Pb(s1, zs), Pb(s1, zs, -th), Pb(s1, zh, -th), Pb(s1, zh), 'tile_white')
            flat_wall(mb, Pb, s0, s1, zs, zh, 'glass_door', d=-0.1)
            for sa, za, sb, zb in ((s0, zs + 0.03, s1, zs + 0.03), (s0, zh - 0.03, s1, zh - 0.03), ((s0 + s1) / 2, zs, (s0 + s1) / 2, zh)):
                bar(mb, Pb, sa, za, sb, zb, 0.06, -0.1, -0.05, 'frame_dark')
    # the windows in the wall over the lot (and the glazed door under the bay), from the lot's ground at their foot
    for w in P.get('wall_windows', []):
        (ax, ay), (bx, by) = w['a'], w['b']
        L = math.hypot(bx - ax, by - ay)
        nx, ny = (by - ay) / L, -(bx - ax) / L          # (out of the wall, over the lot)
        g = min(ground(ax + nx * 1.2, ay + ny * 1.2), ground(bx + nx * 1.2, by + ny * 1.2))
        z0w, z1w = (g + 0.05, g + 2.6) if w['door'] else (g + 0.7, g + 3.5)
        e = 0.03
        A, B = (ax + nx * e, ay + ny * e), (bx + nx * e, by + ny * e)
        mb.quad((A[0], A[1], z0w), (B[0], B[1], z0w), (B[0], B[1], z1w), (A[0], A[1], z1w), 'glass')
        for s in (0.0, 0.5, 1.0):                       # (the frame: the jambs and a mullion, the head)
            px, py_ = A[0] + (B[0] - A[0]) * s + nx * 0.03, A[1] + (B[1] - A[1]) * s + ny * 0.03
            mb.box((px, py_, (z0w + z1w) / 2), (0.08, 0.08, z1w - z0w), 'frame_dark', rotz=math.atan2(by - ay, bx - ax))
        mb.box(((A[0] + B[0]) / 2 + nx * 0.03, (A[1] + B[1]) / 2 + ny * 0.03, z1w), (L + 0.08, 0.08, 0.1), 'frame_dark',
               rotz=math.atan2(by - ay, bx - ax))
    return [mb, inn]


# ============================================================================= 한국어학당 (언어연구교육원, 1991)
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


def rope(mb, line, r, mat, seg=6):
    """a round rope along a line of points: rings square to it, so that it runs in one piece however it slopes"""
    tag = 'rope%d' % len(mb.faces)
    rings, up = [], Vector((0.0, 0.0, 1.0))
    for i, p in enumerate(line):
        d = (line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]).normalized()
        a = d.cross(up).normalized()
        b = a.cross(d)
        rings.append([tuple(p + (a * math.cos(2 * math.pi * k / seg) + b * math.sin(2 * math.pi * k / seg)) * r) for k in range(seg)])
    for A, B in zip(rings, rings[1:]):
        for k in range(seg):
            j = (k + 1) % seg
            mb.face([A[j], A[k], B[k], B[j]], mat, smooth=tag)


def stream():
    """청송대 개울 (tools/stream97.py, reference/고증/3.23.1_청송대_개울.md): the brook along the floor of the wood's valley
    (the ground: stream97.grade) from a pool at its head down to the path by the east road, under the path through two
    concrete pipes and out into the pond.  The water lies just over the ground the game draws, level across its width
    and never rising downstream, between low banks in the ground's own material ('terrain_drape') with natural stones
    along both edges and in the water.  At the head a level pool ringed with stones, held by a weir of stones;
    stepping stones where the game's walks cross (S['fords']).  At the foot (S['culvert'], S['pond']; roadview
    2008 - 2010 and the campus office's photo of before the 2021 works): the path over the pipes with a rope rail on
    white posts along both edges, under its west edge a wall of dressed stones laid on the diagonal with the
    two pipes' mouths, and from the wall's foot the pond: sunk under the yard (build_campus pulls its floor's nodes
    down and decks the yard round it: stream97.pond_grade), its rim natural stones in courses, the water level.
    Its own random stream."""
    S = CAMPUS.get('stream')
    if not S:
        return []
    rr = random.Random(199611)
    # (the ground the game shows: the terrain as drawn, or by the pond the yard's deck over it)
    gd = lambda x, y: max(ground_drawn(x, y), common.plate_z(x, y) or -1e9)
    pts = [Vector(p) for p in S['pts']]
    for _ in range(2):                                           # (the corners rounded: Chaikin, twice)
        q = [pts[0]]
        for a, b in zip(pts, pts[1:]):
            q += [a * 0.75 + b * 0.25, a * 0.25 + b * 0.75]
        pts = q + [pts[-1]]
    L = [0.0]
    for a, b in zip(pts, pts[1:]):
        L.append(L[-1] + (b - a).length)
    LEN = L[-1]
    d0 = (pts[1] - pts[0]).normalized()
    R0 = S['pool'] - 0.1                                         # (the pool reaches back to the wall's face)
    U_POOL = S['pool_len'] * 0.2                                 # (level down to the weir)

    def pos(u):
        if u <= 0.0:
            return pts[0] + d0 * u
        u = min(u, LEN - 1e-6)
        lo, hi = 0, len(L) - 2
        while lo < hi:
            mid = (lo + hi + 1) // 2
            lo, hi = (mid, hi) if L[mid] <= u else (lo, mid - 1)
        return pts[lo] + (pts[lo + 1] - pts[lo]) * ((u - L[lo]) / max(L[lo + 1] - L[lo], 1e-9))

    def frame(u):
        d = (pos(u + 0.4) - pos(u - 0.4)).normalized() if 0.0 < u < LEN - 0.4 else \
            (d0 if u <= 0.0 else (pts[-1] - pts[-2]).normalized())
        return pos(u), d, Vector((-d.y, d.x))
    ph = [rr.uniform(0.0, 6.28) for _ in range(4)]

    def half(u):
        w = S['half'] * (1.0 + 0.16 * math.sin(u * 0.55 + ph[0]) + 0.1 * math.sin(u * 1.3 + ph[1]))
        if u < 0.0:
            return S['pool'] * (0.8 + 0.2 * (1.0 + u / R0))
        if u < S['pool_len']:
            t = u / S['pool_len']
            t = t * t * (3 - 2 * t)
            return S['pool'] * (1 - t) + w * t
        return w
    # sections every 0.5 m: the water's level = the highest ground under it + 6 cm, level in the pool, never rising
    # downstream
    K = int(round((LEN + R0) / 0.5))
    U = [-R0 + (LEN + R0) * k / K for k in range(K + 1)]
    zs = []
    C_ = S.get('culvert')
    before = lambda q: not C_ or (q - Vector(C_['at'])).dot(Vector(C_['flow'])) < -(C_['path'] / 2 + 0.12)
    for u in U:
        p, _, n = frame(u)
        h = half(u)
        # (the last section stands askew to the pipes' headwall: only its points before the wall, not the path behind it)
        zs.append(max(gd(*q) for q in [p + n * o for o in (-h, -h / 2, 0.0, h / 2, h)] if before(q)) + 0.06)
    zp = max(z for u, z in zip(U, zs) if u <= U_POOL)
    zw = [zp if u <= U_POOL else z for u, z in zip(U, zs)]
    for k in range(K - 1, -1, -1):
        zw[k] = max(zw[k], zw[k + 1])

    def level(u):
        f = min(max((u + R0) / (LEN + R0) * K, 0.0), K - 1e-6)
        k = int(f)
        return zw[k] + (zw[k + 1] - zw[k]) * (f - k)

    def rock(mb, c, nrm, ln, dp, z0, z1, key, flat=0.0, mat='stream_stone'):
        """a water-worn grey stone: c its foot's middle, ln long across nrm, dp deep, from z0 (sunk) up to z1, its
        outline a few broad lobes, its crown a low cap; flat: a level top (a stepping stone).  One sheet of the
        texture over it from above (no seam between its faces)"""
        yaw = rr.uniform(-0.6, 0.6)
        t0 = Vector((nrm.y, -nrm.x))
        t, nr = t0 * math.cos(yaw) + nrm * math.sin(yaw), nrm * math.cos(yaw) - t0 * math.sin(yaw)
        seg, rings = 12, 5
        lob = [(rr.uniform(0.0, 0.12), rr.uniform(0.0, 6.28)), (rr.uniform(0.04, 0.16), rr.uniform(0.0, 6.28)),
               (rr.uniform(0.0, 0.09), rr.uniform(0.0, 6.28))]
        jit = [[rr.uniform(-0.035, 0.035) for _ in range(seg)] for _ in range(rings + 1)]
        tx, ty = rr.uniform(-0.14, 0.14) * (1 - flat), rr.uniform(-0.14, 0.14) * (1 - flat)
        cap = 0.34 + 0.4 * flat                                 # (the crown ring's radius)
        ox, oy = rr.uniform(-0.1, 0.1) * ln, rr.uniform(-0.1, 0.1) * dp      # (the crown off the foot's middle)
        Q = []
        for j in range(rings + 1):
            f = j / rings
            th = (math.pi / 2) * f
            rad = cap + (1 - cap) * math.cos(th) ** (0.75 - 0.35 * flat)
            row = []
            for i in range(seg):
                a = 2 * math.pi * i / seg
                r = rad * (1 + sum(A * math.cos((m + 1) * a - p0) for m, (A, p0) in enumerate(lob)) + jit[j][i])
                cx, cy = 0.5 * ln * r * math.cos(a) + ox * f, 0.5 * dp * r * math.sin(a) + oy * f
                cz = z0 + (z1 - z0) * (math.sin(th) ** 0.7) + (tx * cx + ty * cy) * f
                q = c + t * cx + nr * cy
                row.append((q.x, q.y, cz))
            Q.append(row)
        uv = lambda v: (v[0] + 0.45 * v[2], v[1] + 0.45 * v[2])
        for j in range(rings):
            for i in range(seg):
                k = (i + 1) % seg
                q = [Q[j][i], Q[j][k], Q[j + 1][k], Q[j + 1][i]]
                mb.face(q, mat, uvs=[uv(v) for v in q], smooth=key)
        mb.face(Q[rings], mat, uvs=[uv(v) for v in Q[rings]], smooth=key)

    wt, bd, st, bk = MeshBuilder('lm_stream_water'), MeshBuilder('lm_stream_bed'), MeshBuilder('lm_stream_stones'), MeshBuilder('lm_stream_banks')
    pr, sp = MeshBuilder('lm_stream_pond_rim'), MeshBuilder('lm_stream_trickle')
    # the water and the bed under it
    OW = (-1.0, -0.6, 0.0, 0.6, 1.0)
    A = None
    for k, u in enumerate(U):
        p, _, n = frame(u)
        h = half(u)
        row = [(p + n * (h * o), zw[k]) for o in OW], [(p + n * ((h + 0.3) * o), zw[k] - 0.05) for o in OW]
        if A is not None:
            for i in range(len(OW) - 1):
                for mbx, a_, b_, mat in ((wt, A[0], row[0], 'stream_water'), (bd, A[1], row[1], 'stream_bed')):
                    mbx.face([(a_[i][0].x, a_[i][0].y, a_[i][1]), (a_[i + 1][0].x, a_[i + 1][0].y, a_[i + 1][1]),
                              (b_[i + 1][0].x, b_[i + 1][0].y, b_[i + 1][1]), (b_[i][0].x, b_[i][0].y, b_[i][1])][::-1], mat,
                             smooth='strm')
        A = row
    # the banks: from just under the water's edge up H over it within 0.3 m, level to 0.6 m, then down to the ground
    # in an S (3 cm under it at the end); only where they stand over the ground (uphill of the water there is none)
    def bank_ring(u, sg):
        p, _, n = frame(u)
        h, z = half(u), level(u)
        H = 0.2 + 0.05 * math.sin(u * 0.8 + ph[2] + sg)
        far = p + n * (sg * (h + 2.0))
        run = min(4.2, max(1.7, (z + H - gd(far.x, far.y)) / 0.22))
        out = []
        for d in [-0.25, 0.0, 0.15, 0.3, 0.45, 0.6] + [0.6 + run * i / 6 for i in range(1, 7)] + [1.0 + run]:
            q = p + n * (sg * (h + d))
            g = gd(q.x, q.y)
            if d <= 0.0:
                zz = z - 0.04 + 0.06 * (d + 0.25) / 0.25
            elif d <= 0.3:
                t = d / 0.3
                zz = z + 0.02 + (H - 0.02) * (1 - (1 - t) ** 1.6)
            elif d <= 0.6:
                zz = z + H
            else:
                t = min(1.0, (d - 0.6) / run)
                w = 1.0 - t * t * (3 - 2 * t)
                zz = g + (z + H - g) * w - 0.03 * (1 - w)
            out.append((round(q.x, 4), round(q.y, 4), zz))
        return out
    nf = 0
    for sg in (1, -1):
        A = bank_ring(U[0], sg)
        for k in range(1, K + 1):
            B = bank_ring(U[k], sg)
            for i in range(len(A) - 1):
                q = [A[i], B[i], B[i + 1], A[i + 1]]
                if all(z < gd(x, y) + 0.005 for x, y, z in q):
                    continue
                q = q if sg > 0 else q[::-1]
                bk.face(q, 'terrain_drape', smooth='strm_bank')
                WALK_FACES.append([tuple(v) for v in q])
                nf += 1
            A = B
    # the stones: along both edges (gaps between them, none at the fords), a few in the water, the weir under the pool
    fords = S.get('fords', [])
    n_st = 0
    for sg in (1, -1):
        u = -R0 + 0.3
        while u < LEN - 0.8:
            ln = rr.uniform(0.3, 0.8) * (1.5 if rr.random() < 0.08 else 1.0)
            dp = ln * rr.uniform(0.6, 0.9)
            um = u + ln / 2
            if all(abs(um - f) > 1.0 for f in fords):
                p, _, n = frame(um)
                z = level(um)
                c = p + n * (sg * (half(um) + rr.uniform(0.0, 0.22)))
                rock(st, c, n * sg, ln, dp, z - 0.14, z + min(0.55, 0.1 + ln * rr.uniform(0.25, 0.5)), 'st%d' % n_st)
                n_st += 1
            u += ln * (rr.uniform(0.85, 1.0) if rr.random() < 0.7 else rr.uniform(1.4, 2.6))
    u = S['pool_len'] + 1.5
    while u < LEN - 1.5:
        if all(abs(u - f) > 1.2 for f in fords):
            p, _, n = frame(u)
            ln = rr.uniform(0.28, 0.6)
            rock(st, p + n * (half(u) * rr.uniform(-0.65, 0.65)), n, ln, ln * rr.uniform(0.65, 0.9), level(u) - 0.1,
                 level(u) + rr.uniform(0.04, 0.16), 'st%d' % n_st)
            n_st += 1
        u += rr.uniform(1.4, 3.4)
    for row, (du, dz) in enumerate(((0.3, 0.0), (0.75, -0.16))):         # the weir: two rows of stones edge to edge
        uw = U_POOL + du
        p, d, n = frame(uw)
        h = half(uw)
        o = -h - 0.25 + 0.3 * row
        while o < h + 0.2:
            ln = rr.uniform(0.6, 1.0)
            rock(st, p + n * (o + ln / 2) + d * rr.uniform(-0.1, 0.1), d, ln, rr.uniform(0.5, 0.75), level(U_POOL + 1.2) - 0.15,
                 zp + dz + rr.uniform(-0.03, 0.06), 'st%d' % n_st)
            n_st += 1
            o += ln * 0.88
    for f in fords:                                                       # stepping stones: flat tops 12 cm over the water
        p, d, n = frame(f)
        h = half(f)
        m = max(3, int(round((2 * h + 0.5) / 0.62)))
        for i in range(m):
            o = (i - (m - 1) / 2) * 0.62
            rock(st, p + n * o + d * rr.uniform(-0.06, 0.06), n, 0.5, 0.46, level(f) - 0.1, level(f) + 0.12, 'st%d' % n_st, flat=1.0)
            n_st += 1
    wl = MeshBuilder('lm_stream_head')
    # (the 견치돌 wall's faces on their own: blender/bake.py leaves them unbaked, the pond's bed and rim under and beside
    # them would count as halls shading them and the pale wall would come out dark)
    cf = MeshBuilder('lm_stream_culvert')
    # the pool's back: stones round it where the valley's head slope comes down (no wall: how the head looked is not
    # known)
    n0 = Vector((-d0.y, d0.x))
    for k in range(9):
        a = math.pi * (k / 8.0 - 0.5)
        c = pts[0] - d0 * (R0 * 0.3) - (d0 * math.cos(a) + n0 * math.sin(a)) * (R0 * 0.9)
        o = -(d0 * math.cos(a) + n0 * math.sin(a))
        ln = rr.uniform(0.5, 0.95)
        rock(st, c + o * rr.uniform(0.0, 0.15), o, ln, ln * rr.uniform(0.65, 0.9), zp - 0.15, zp + rr.uniform(0.22, 0.6), 'st%d' % n_st)
        n_st += 1
    # the foot: the path over the pipes, the wall and the pond
    C, PD = S.get('culvert'), S.get('pond')
    if C and PD:
        up = Vector((0.0, 0.0, 1.0))
        fl = Vector(C['flow']).normalized()                      # the water's way through the pipes
        ac = Vector((-fl.y, fl.x))
        at = Vector(C['at'])
        tilt = lambda q: float(DATUM.at(q.x, q.y))
        W = lambda q, z: (q.x, q.y, z + tilt(q))                 # (해발 at a place -> the working datum)
        yard = lambda q: ground(q.x, q.y) - tilt(q)              # the ground or the yard's deck (해발)
        poly = [Vector(q) for q in PD['poly']]
        cen = sum(poly, Vector((0.0, 0.0))) / len(poly)
        floor = ground_drawn(cen.x, cen.y) - tilt(cen)           # the pond's floor (해발: its nodes are level)
        wlv = floor + PD['depth']                                # the water
        face = at + fl * (C['path'] / 2 + 0.15)                  # the wall's face, on the pond
        back = at - fl * (C['path'] / 2 + 0.15)                  # the pipes' upper mouths
        hw, t = C['w'] / 2, C['t']
        inv = wlv + 0.15                                         # the pipes' floor on the pond: just over the water
        inv_up = max(inv, zw[K] - 0.12 - tilt(back))             # and up the brook: just under its water there
        on_wall = lambda q: abs((q - face).dot(fl)) < 0.4 and abs((q - face).dot(ac)) < hw + 0.3
        # the outline cut every 0.7 m, and its sense (outward: right of an edge of a counter-clockwise outline)
        ring = []
        for a_, b_ in zip(poly, poly[1:] + poly[:1]):
            m = max(1, int(round((b_ - a_).length / 0.7)))
            ring += [a_ + (b_ - a_) * (i / m) for i in range(m)]
        edges = list(zip(ring, ring[1:] + ring[:1]))
        sgn = 1.0 if sum(a_.x * b_.y - b_.x * a_.y for a_, b_ in edges) > 0 else -1.0
        # the water: a fan round the pond's middle
        for a_, b_ in edges:
            ma, mb_ = cen + (a_ - cen) * 0.5, cen + (b_ - cen) * 0.5
            q0, q1 = [W(cen, wlv), W(ma, wlv), W(mb_, wlv)], [W(ma, wlv), W(a_, wlv), W(b_, wlv), W(mb_, wlv)]
            wt.face(q0 if sgn > 0 else q0[::-1], 'stream_water', smooth='pond')
            wt.face(q1 if sgn > 0 else q1[::-1], 'stream_water', smooth='pond')
        # its lining from under the floor up to the yard's deck (wet earth behind the stones), but along the wall
        for a_, b_ in edges:
            if on_wall(a_) and on_wall(b_):
                continue
            e = (b_ - a_).normalized()
            o = Vector((e.y, -e.x)) * sgn
            q = [W(a_, floor - 0.2), W(b_, floor - 0.2), W(b_, yard(b_ + o * 0.3) + 0.03), W(a_, yard(a_ + o * 0.3) + 0.03)]
            wl.face(q[::-1] if sgn > 0 else q, 'stream_bed')
        # the rim's stones in courses of 0.4 m from the water up to the yard, the top course on the rim and each one
        # under it a step further into the pond (two or three along the sidewalk's side, four on the yard's)
        for course in range(6):
            k = 0
            while k < len(ring):
                a_, b_ = edges[k]
                e = (b_ - a_).normalized()
                o = Vector((e.y, -e.x)) * sgn
                ln = rr.uniform(0.55, 1.1)
                zy = yard(a_ + o * 0.3)
                nc = max(1, int(math.ceil((zy + 0.1 - (wlv - 0.25)) / 0.4)))      # the courses here
                by_wall = abs((a_ - face).dot(ac)) < hw - 0.3 and abs((a_ - face).dot(fl)) < 1.5   # (the wall's face stays clear)
                if course < nc and not on_wall(a_) and not (by_wall and course < nc - 1):
                    z0 = wlv - 0.25 + course * 0.4
                    z1 = min(z0 + rr.uniform(0.45, 0.62), zy + rr.uniform(0.08, 0.3)) if course < nc - 1 else zy + rr.uniform(0.08, 0.3)
                    c = a_ + e * (ln * 0.4) - o * ((nc - 1 - course) * 0.24 + 0.12 + rr.uniform(-0.05, 0.08))
                    rock(pr, c, o, ln, ln * rr.uniform(0.65, 0.9), z0 + tilt(a_), max(z1, z0 + 0.3) + tilt(a_), 'pr%d' % n_st, mat='pond_stone')
                    n_st += 1
                k += max(1, int(round(ln * 0.92 / 0.7)))
        # the wall of dressed stones across the pond's upper end, laid on the diagonal (the stone's sheet turned 45
        # deg), a concrete coping on it; its back in the path's fill
        z0 = floor - 0.3
        r2 = math.sqrt(0.5)
        duv = lambda a, z: ((a + z) * r2, (z - a) * r2)
        # (the path's level beside a point on its edge, read 0.6 m in from the edge: over the edge itself the deck's plate
        # mixes in the trench, or ends at the pond)
        inner = lambda q: q - fl * ((q - at).dot(fl) - math.copysign(C['path'] / 2 - 0.6, (q - at).dot(fl)))
        lip = lambda q: yard(inner(q)) + 0.03                    # (the walls' tops: just over the path, running with it)

        def headwall(c, o, w, t_):
            """a wall of the dressed stones across the brook, its face's middle c, looking along o, its top as the path
            runs behind it (roadview 2010-12: the stones' own top, no coping)"""
            e = Vector((-o.y, o.x))
            m = 6
            P = [c + e * (w * (i / m - 0.5)) for i in range(m + 1)]
            ztop = [lip(q) for q in P]
            for i in range(m):
                a0, a1 = w * (i / m - 0.5), w * ((i + 1) / m - 0.5)
                cf.face([W(P[i], z0), W(P[i + 1], z0), W(P[i + 1], ztop[i + 1]), W(P[i], ztop[i])], 'culvert_stone',
                        uvs=[duv(a0, z0), duv(a1, z0), duv(a1, ztop[i + 1]), duv(a0, ztop[i])])
                cf.face([W(P[i], ztop[i]), W(P[i + 1], ztop[i + 1]), W(P[i + 1] - o * t_, ztop[i + 1]), W(P[i] - o * t_, ztop[i])],
                        'culvert_stone', uvs=[duv(a0, 0.0), duv(a1, 0.0), duv(a1, t_), duv(a0, t_)])
                cf.face([W(P[i + 1] - o * t_, z0), W(P[i] - o * t_, z0), W(P[i] - o * t_, ztop[i]), W(P[i + 1] - o * t_, ztop[i + 1])],
                        'culvert_stone', uvs=[duv(a1, z0), duv(a0, z0), duv(a0, ztop[i]), duv(a1, ztop[i + 1])])
            for q, zt, first in ((P[0], ztop[0], True), (P[-1], ztop[-1], False)):          # (its two ends)
                r, uv = [W(q - o * t_, z0), W(q, z0), W(q, zt), W(q - o * t_, zt)], [duv(0.0, z0), duv(t_, z0), duv(t_, zt), duv(0.0, zt)]
                cf.face(r if first else r[::-1], 'culvert_stone', uvs=uv if first else uv[::-1])
        headwall(face, fl, C['w'], t * 0.6)
        headwall(back, -fl, C.get('w_up', C['w']), 0.3)          # (the upper mouths', over the deck's break: stream97.pond_grade)
        # the two pipes' mouths: on the pond, and up the brook
        ri, ro, seg = C['pipe'], C['pipe'] + 0.07, 16
        for sg_ in (-1, 1):
            for end, o in ((face, fl), (back, -fl)):
                c = Vector(W(end + ac * (sg_ * C['gap'] / 2), (inv if o.dot(fl) > 0 else inv_up) + ri))
                P_ = lambda r, a, dep: tuple(c + Vector((ac.x, ac.y, 0.0)) * (r * math.cos(a)) + up * (r * math.sin(a)) + Vector((o.x, o.y, 0.0)) * dep)
                F_ = (lambda q: q) if o.dot(fl) > 0 else (lambda q: q[::-1])
                key = '%d%d' % (sg_, o.dot(fl) > 0)
                for i in range(seg):
                    a, b = 2 * math.pi * i / seg, 2 * math.pi * (i + 1) / seg
                    wl.face(F_([P_(ro, a, 0.0), P_(ro, b, 0.0), P_(ro, b, 0.1), P_(ro, a, 0.1)]), 'concrete', smooth='pipe' + key)      # the collar
                    wl.face(F_([P_(ro, a, 0.1), P_(ro, b, 0.1), P_(ri, b, 0.1), P_(ri, a, 0.1)]), 'concrete')                        # its end
                    wl.face(F_([P_(ri, a, 0.1), P_(ri, b, 0.1), P_(ri, b, 0.015), P_(ri, a, 0.015)]), 'concrete_dark', smooth='bore' + key)
                wl.face(F_([P_(ri, 2 * math.pi * i / seg, 0.015) for i in range(seg)]), 'void_black')     # (the bore: dark, just off the face)
            # the water out of the pipe into the pond (the fountain's spray: it runs)
            c = face + ac * (sg_ * C['gap'] / 2)
            w_ = ri * 0.62
            sp.face([W(c - ac * w_ + fl * 0.12, inv + 0.03), W(c + ac * w_ + fl * 0.12, inv + 0.03),
                     W(c + ac * w_ * 1.15 + fl * 0.3, wlv), W(c - ac * w_ * 1.15 + fl * 0.3, wlv)], 'water_spray')
        # the banks of the brook's last metres down to the upper mouths: natural stones in courses up to the ground, each
        # course further back (the ground there falls over a metre to the pipes)
        for sg in (1, -1):
            for course in range(4):
                u = LEN - 3.4 + 0.25 * course
                while u < LEN + 0.1:
                    ln = rr.uniform(0.5, 0.85)
                    p, d, n = frame(min(u + ln / 2, LEN - 0.05))
                    c = p + n * (sg * (half(min(u + ln / 2, LEN)) + 0.18 + 0.36 * course))
                    u += ln * 0.9
                    z0, g = level(LEN - 0.1) - 0.2 + 0.32 * course, gd(c.x, c.y)
                    if not before(c + fl * 0.25) or z0 > gd(*(c + n * (sg * 0.5))) + 0.05:
                        continue
                    rock(st, c, n * sg, ln, ln * rr.uniform(0.65, 0.9), min(z0, g - 0.1), max(z0 + rr.uniform(0.38, 0.5), g + 0.08), 'mb%d' % n_st)
                    n_st += 1
        # beside the mouths: stones in courses up the trench's two slopes, against their wall (stream97.pond_grade: square to it)
        for sg in (1, -1):
            for course in range(5):
                for row in range(2):
                    ln = rr.uniform(0.5, 0.72)
                    c = back - fl * (0.24 + 0.5 * row + rr.uniform(-0.04, 0.06)) + ac * (sg * (1.22 + 0.27 * course + rr.uniform(-0.04, 0.04)))
                    z0, g = level(LEN - 0.1) - 0.2 + 0.31 * course, gd(c.x, c.y)
                    if z0 > g - 0.12:
                        continue
                    rock(st, c, ac * -sg, ln, ln * rr.uniform(0.7, 0.9), min(z0, g) - 0.12, max(z0 + rr.uniform(0.34, 0.44), g + 0.06), 'mw%d' % n_st)
                    n_st += 1
        # the low wall of natural stones behind the yard south of the pond and on along the steps' right edge (S['rim']: its
        # foot's and its top's ground, over the water): courses of 0.4 m, each a little further back than the one under it,
        # before a face of earth that closes the deck's break
        rim = [(Vector(r[:2]), wlv + r[2], wlv + r[3]) for r in S.get('rim', [])]
        rl = [0.0]
        for (a_, _, _), (b_, _, _) in zip(rim, rim[1:]):
            rl.append(rl[-1] + (b_ - a_).length)
            q = [W(a_, rim[len(rl) - 2][1] - 0.35), W(b_, rim[len(rl) - 1][1] - 0.35), W(b_, rim[len(rl) - 1][2] + 0.03), W(a_, rim[len(rl) - 2][2] + 0.03)]
            wl.face(q, 'stream_bed')
            wl.face(q[::-1], 'stream_bed')
            # (walked on across the deck's break: who came over the wall's top fell through it to the ground under the deck)
            e = (b_ - a_).normalized() * 0.03
            o = Vector((e.y, -e.x)) * (0.12 / 0.03)
            WALK_FACES.append([W(p, rim[k][2] + 0.02) for p, k in ((a_ - e - o, len(rl) - 2), (b_ + e - o, len(rl) - 1), (b_ + e + o, len(rl) - 1), (a_ - e + o, len(rl) - 2))])

        def on_rim(u):
            k = min(max(1, sum(1 for l in rl if l < u)), len(rl) - 1)
            f = (u - rl[k - 1]) / max(rl[k] - rl[k - 1], 1e-9)
            (a_, a0, a1), (b_, b0, b1) = rim[k - 1], rim[k]
            e = (b_ - a_).normalized()
            return a_ + (b_ - a_) * f, a0 + (b0 - a0) * f, a1 + (b1 - a1) * f, Vector((e.y, -e.x))       # (its right: the higher side)
        by_steps = next((l - 0.3 for l, r in zip(rl, S.get('rim', [])) if (Vector(r[:2]) - Vector(S['steps']['pts'][0])).length < 1.4), 1e9)
        for course in range(4):
            u = 0.7 + 0.2 * (course % 2)
            while rim and u < rl[-1] - 0.5:
                ln = rr.uniform(0.6, 1.1)
                q, lo, hi, o = on_rim(u + ln / 2)
                u += ln * rr.uniform(0.88, 0.98)
                nc = max(1, int(math.ceil((hi - lo - 0.12) / 0.4)))
                if hi - lo < 0.2 or course >= nc:
                    continue
                ln *= min(1.0, 0.45 + 0.8 * (hi - lo))         # (smaller where the wall runs out)
                dp = ln * rr.uniform(0.6, 0.8)
                z0 = lo - 0.15 + 0.4 * course
                z1 = z0 + rr.uniform(0.5, 0.62) if course < nc - 1 else hi + rr.uniform(0.06, 0.2)
                # (beside the steps a little further back: clear of who walks at their edge)
                back_ = 0.1 if u > by_steps else 0.0
                rock(pr, q + o * (0.1 * course - dp * (0.3 - 2 * back_) + back_ + rr.uniform(-0.03, 0.05)), -o, ln, dp, z0 + tilt(q), max(z1, z0 + 0.3) + tilt(q), 'bw%d' % n_st, mat='pond_stone')
                n_st += 1
        # the stone steps from the path's end up to the terrace (S['steps']; roadview 2010-12): long blocks of pale stone, a
        # little uneven, bending with the bank; walked on as the slope through their nosings
        sp_ = S.get('steps')
        if sp_:
            mid, at_, hw_ = [Vector(q) for q in sp_['pts']], sp_['at'], sp_['w'] / 2
            sl = [0.0]
            for a_, b_ in zip(mid, mid[1:]):
                sl.append(sl[-1] + (b_ - a_).length)

            def on_steps(u):
                k = min(max(1, sum(1 for l in sl if l < u)), len(sl) - 1)
                p = mid[k - 1] + (mid[k] - mid[k - 1]) * ((u - sl[k - 1]) / (sl[k] - sl[k - 1]))
                # (its direction eased over a metre, so that the treads fan round the bends)
                f = lambda v: mid[0] + (mid[1] - mid[0]) * (v / sl[1]) if v < 0 else mid[-1] + (mid[-1] - mid[-2]) * ((v - sl[-1]) / (sl[-1] - sl[-2])) if v > sl[-1] else \
                    next(mid[i] + (mid[i + 1] - mid[i]) * ((v - sl[i]) / (sl[i + 1] - sl[i])) for i in range(len(sl) - 1) if v <= sl[i + 1] + 1e-9)
                e = (f(u + 0.7) - f(u - 0.7)).normalized()
                return p, Vector((-e.y, e.x))
            zs_ = [sp_['foot'] + (sp_['head'] - sp_['foot']) * (i + 1) / len(at_) for i in range(len(at_))]
            ends = at_[1:] + [at_[-1] + 0.55]
            sm = MeshBuilder('lm_stream_steps')
            for i, (u0, u1, z) in enumerate(zip(at_, ends, zs_)):
                (p0, n0_), (p1, n1_) = on_steps(u0), on_steps(u1 + 0.06)
                wl_, wr_ = hw_ + rr.uniform(-0.1, 0.06), hw_ + rr.uniform(-0.02, 0.06)
                nb = 2 if rr.random() < 0.75 else 1          # (one long block or two side by side)
                cut_ = rr.uniform(-0.35, 0.35)
                for k in range(nb):
                    oa, ob = (wl_ if k == 0 else cut_ - 0.008), (-wr_ if k == nb - 1 else cut_ + 0.008)
                    zt = wlv + z + (rr.uniform(-0.012, 0.012) if nb > 1 else 0.0)
                    f0 = rr.uniform(-0.02, 0.03)
                    d0_ = Vector((n0_.y, -n0_.x))
                    T_ = [p0 + n0_ * oa - d0_ * f0, p0 + n0_ * ob - d0_ * f0, p1 + n1_ * ob, p1 + n1_ * oa]
                    top = [W(q, zt) for q in T_]
                    bot = [W(q, zt - 0.42) for q in T_]
                    ctr = sum((Vector(v) for v in top), Vector((0.0, 0.0, 0.0))) / 4
                    e_ = Vector((n0_.x, n0_.y))
                    uv_ = lambda v: (Vector(v[:2]).dot(e_) + 0.37 * i, Vector(v[:2]).dot(d0_) + v[2])
                    sm.face(top, 'brook_step', uvs=[uv_(v) for v in top])
                    for a, b in ((0, 1), (1, 2), (2, 3), (3, 0)):
                        q = [bot[a], bot[b], top[b], top[a]]
                        nr_ = (Vector(q[1]) - Vector(q[0])).cross(Vector(q[2]) - Vector(q[0]))
                        q = q if nr_.dot(Vector(q[0]) - ctr) > 0 else q[::-1]
                        sm.face(q, 'brook_step', uvs=[uv_(v) for v in q])
            # the slope through the nosings, from the ground before the first to the head
            us, hz = [at_[0] - 0.4] + at_ + [at_[-1] + 0.7], [sp_['foot']] + zs_ + [zs_[-1]]
            F_ = []
            for u, z in zip(us, hz):
                p, n = on_steps(max(u, 0.0)) if u >= 0.0 else (mid[0] + (mid[0] - mid[1]).normalized() * -u, on_steps(0.0)[1])
                F_.append((W(p + n * (hw_ + 0.08), wlv + z), W(p - n * (hw_ + 0.08), wlv + z)))
            for (a, b), (c, d) in zip(F_, F_[1:]):
                WALK_FACES.append([a, b, d, c])
        # the rope rails along both edges of the path: white posts, two ropes hanging a little between them (roadview
        # 2010-12 and 2010-09: four posts a side; the ropes run with the path, one smooth line from post to post)
        rl = C.get('rail', 1.0)
        gz = lambda q: yard(inner(q)) + tilt(q)
        for side, off in (('pond', 1.0), ('brook', -1.0)):
            posts = [at + fl * (off * (C['path'] / 2 - 0.05)) + ac * a for a in C['rails'][side]]
            for q in posts:
                wl.cylinder((q.x, q.y), 0.05, gz(q) - 0.15, gz(q) + rl, 'paint_white', seg=10)
            for a_, b_ in zip(posts, posts[1:]):
                for hgt in (rl - 0.1, rl * 0.5):
                    n_ = 10
                    line = [Vector((*(a_ + (b_ - a_) * (i / n_)), gz(a_) * (1 - i / n_) + gz(b_) * (i / n_) + hgt - 0.1 * 4 * (i / n_) * (1 - i / n_)))
                            for i in range(n_ + 1)]
                    rope(wl, line, 0.018, 'rope_white')
    print('청송대 개울: %.1f m, water %.2f -> %.2f m (work), %d stones, %d bank faces, fords %s' % (LEN, zp, zw[K], n_st, nf, fords))
    return [bd, bk, st, pr, wl, cf, wt, sp] + ([sm] if C and PD and S.get('steps') else [])


BUILDERS = {'library': library, 'union': union, 'union_annex': union_annex, 'centennial': centennial, 'underwood': underwood, 'eng_hall': eng_hall,
            'stimson': stimson, 'appenzeller': appenzeller, 'auditorium': auditorium, 'chapel': chapel,
            'engineering': engineering, 'hanok': hanok, 'yongjae': yongjae, 'none': lambda: [],
            'daewoo': daewoo, 'daewoo_annex': daewoo_annex, 'yeonhui': yeonhui, 'kwangbok': kwangbok,
            'seongam': seongam, 'gyoyuk': gyoyuk,
            'north_gate_n': lambda: north_gate_frame(991041), 'north_gate_s': lambda: north_gate_frame(991042),
            'north_gate_lodge': north_gate_lodge, 'kli': kli, 'alumni': alumni}
