"""What the hand-modelled landmarks share: arches, walls with openings, glazing, doors, steps, ivy, retaining walls.
A piece only one file of this package uses stays in that file; one a second file needs moves here.

The package's state is here and only here, one object each: `rnd` (the draws), WALK_FACES (what walk_mesh() makes the
walker's ground of) and ENTRANCES (the flights, for the web app).  They are added to and cut in place, never bound
again: the other files hold the same lists."""
import math, random
from mathutils import Vector
from common import MeshBuilder, ground, ground_top, min_area_rect, local_frame, offset_poly, CAMPUS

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
OVER_FACES = []       # the same of what is walked on over a road (the footbridges), a mesh 'walk_over' of its own: the walker
                      # stands on it, but what the game sets on the ground (cars, people, lamps) stays under it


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


def walk_mesh(name='walk_stairs', faces=WALK_FACES):
    mb = MeshBuilder(name)
    for q in faces:
        q = pad_walk_face(q)
        mb.face(q, 'concrete')
        mb.face(q[::-1], 'concrete')
    faces.clear()
    return mb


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


def oface(mb, pts, mat, nrm):
    """A planar face whose winding is chosen so that it faces nrm (local coordinates)."""
    n = Vector()
    for p, q in zip(pts, pts[1:] + pts[:1]):
        n += Vector(((p[1] - q[1]) * (p[2] + q[2]), (p[2] - q[2]) * (p[0] + q[0]), (p[0] - q[0]) * (p[1] + q[1])))
    mb.face(pts if n.dot(Vector(nrm)) >= 0 else pts[::-1], mat)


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


def _area2(pts):
    """twice the signed area of a polygon's xy (anticlockwise > 0)"""
    return sum(p.x * q.y - q.x * p.y for p, q in zip(pts, pts[1:] + pts[:1]))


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
