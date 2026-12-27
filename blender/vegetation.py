"""Procedural trees and shrubs: branch skeleton grown toward leaf clusters, alpha leaf
cards from the painted atlases, canopy-spherical custom normals and baked
vertex-colour ambient occlusion (exported as COLOR_0)."""
import math, random, zlib
from mathutils import Vector
from common import MeshBuilder

SPECIES = {
    #              height  trunk_h  crown_c  rx   rz   cards  card  groups  excurrent  bark
    # clumps=(how many, radius m): a crown of separate masses of small cards, one at each bough's end (make_clumped)
    'ginkgo':  dict(h=9.8, th=2.6, cz=6.0, rx=2.3, rz=4.0, n=450, card=0.76, groups=11, exc=True, bark='bark', taper=0.8,
                    clumps=(36, 0.7)),
    'zelkova': dict(h=13.0, th=3.0, cz=9.0, rx=6.0, rz=4.3, n=880, card=1.02, groups=6, exc=False, bark='bark', taper=0.15,
                    clumps=(38, 1.5)),
    # 벚나무: many small cards (a twig's few clusters of blossom each, 2003_봄_언더우드관정원_남쪽계단_벚나무.jpg), not a
    # few big sheets; edge=(size, keep): toward the crown's rim the cards shrink to `size` and only `keep` of them stay
    # there (a soft, broken outline); twig: the share of cards a twig reaches out to
    'cherry':  dict(h=7.5, th=1.8, cz=5.0, rx=4.3, rz=2.7, n=600, card=0.85, groups=7, exc=False, bark='bark', taper=0.1,
                    edge=(0.6, 0.6), twig=0.16),
    'maple':   dict(h=6.5, th=1.7, cz=4.3, rx=3.2, rz=2.5, n=400, card=0.78, groups=5, exc=False, bark='bark', taper=0.2,
                    clumps=(24, 0.95)),
    'oak':     dict(h=12.5, th=3.5, cz=8.2, rx=5.0, rz=4.2, n=660, card=1.06, groups=5, exc=False, bark='bark', taper=0.2,
                clumps=(30, 1.45)),
    'pine':    dict(h=11.0, th=4.2, cz=8.2, rx=4.0, rz=2.9, n=800, card=1.0, groups=9, exc=True, bark='bark_pine', taper=0.35),   # (make_pine)
    # 1997's young lawn trees (issue #10; reference/1997_백양로_항공사진.jpg, May): thin, upright crowns you see the sky
    # through, a few branches reaching up from a low fork, in bright new leaves (leaf_zelkova_young keeps the light
    # April atlas into May; the young cherries keep their summer leaves, April's cherry atlas being the blossom).  Natural heights as measured in the photo (zelkova ~9 m, cherry ~5 m).
    'zelkova_young': dict(h=9.0, th=2.3, cz=6.1, rx=2.9, rz=3.2, n=85, card=1.55, groups=6, exc=False, bark='bark',
                          taper=0.15, leaf='leaf_zelkova_young', spread=0.55),
    'cherry_young':  dict(h=5.4, th=1.4, cz=3.7, rx=2.2, rz=1.8, n=220, card=0.64, groups=5, exc=False, bark='bark',
                          taper=0.1, leaf='leaf_cherry_young', spread=0.6, edge=(0.6, 0.6), twig=0.16),
    # 메타세쿼이아: the row of tall narrow conifers east of 백양로 just inside the gate (bottom right of the photo):
    # a slim cone of soft light-green sprays from low down, a straight trunk to the tip
    'metasequoia':   dict(h=13.5, th=1.2, cz=7.0, rx=2.3, rz=6.4, n=300, card=1.05, groups=14, exc=True, bark='bark',
                          taper=0.92, leaf='leaf_metasequoia'),
    # 목련 (2003_봄_교육관에서_본_연희관앞정원과_성암관.jpg, 2024_봄_성암관_목련.jpg): a rounded crown on a short smooth
    # grey trunk that forks low into a few rising limbs; ivory flowers on the bare wood in April (leaf_magnolia_spring)
    'magnolia': dict(h=8.0, th=1.4, cz=5.1, rx=3.4, rz=2.9, n=160, card=1.55, groups=6, exc=False, bark='bark_smooth',
                     taper=0.1, lift=0.95),
    # 은백양 (2003_봄_언더우드관정원_남쪽계단_벚나무.jpg): a tall chalk-white trunk forking at 4-5 m into a few big limbs
    # that climb steeply into an upright crown; bare in mid-April (leaf_poplar_spring: twigs and buds)
    'poplar': dict(h=17.0, th=4.4, cz=11.6, rx=4.4, rz=5.4, n=200, card=2.1, groups=5, exc=False, bark='bark_poplar',
                   taper=0.2, lift=1.35),
    # 전나무 (reference/용재관.jpg, right of the Underwood statue): a straight stem to the tip, short tiers of dark
    # drooping branches from low down, a narrow spire (the pine's needles; evergreen)
    'fir': dict(h=16.0, th=1.2, cz=6.0, rx=3.1, rz=9.0, n=560, card=1.05, groups=18, exc=True, bark='bark_pine',
                taper=0.92, leaf='leaf_pine'),
    # 백합나무(튤립나무) (reference/동문_이중윤/2004_가로수_길_*.jpg, 연대동문길): a tall straight grey-brown trunk up into
    # the crown, the first limbs high (5 - 6 m), a tall oval crown that thins toward the top; the rows' crowns meet over
    # the road.  Big four-lobed leaves cut square at the tip (leaf_tulip); in mid-April only the new leaves opening on
    # the twigs (leaf_tulip_spring), butter-yellow in late October
    'tulip': dict(h=15.0, th=5.0, cz=10.0, rx=3.6, rz=5.0, n=190, card=1.9, groups=8, exc=True, bark='bark', taper=0.45),
    # 겹복사나무, 「미친나무」 (한글탑 화단: reference/고증/4.14 「미친나무」, the April 2009 photographs): a short dark trunk
    # forking about 1 m up into four or five limbs that climb out to a low flat-topped umbrella, wider than it is tall.
    # Double flowers on the bare wood in mid-April, white, pale pink and deep pink on the one tree: the cells of
    # leaf_peach_spring differ (white; white with some pink; pale pink; deep pink), `cells` their shares over the
    # crown and `patch` (cell, how many, radius m) the one or two boughs in deep pink.  Long narrow leaves after.
    # Its size is 1997's (the scans: top 4 - 5 m, crown radius 2.6 m)
    'peach': dict(h=4.4, th=0.45, cz=3.15, rx=2.6, rz=1.15, n=440, card=0.66, groups=5, exc=False, bark='bark', taper=0.1,
                  edge=(0.6, 0.6), twig=0.12, lift=0.9, cells=(0.55, 0.27, 0.18, 0.0), patch=(3, 2, 0.9)),
}
CONIFERS = ('pine', 'metasequoia', 'fir')          # cards laid flat like sprays (not leaves turned to the light)


def tube(mb, pts, radii, mat, sides, rnd, col=(1, 1, 1, 1)):
    """Tapered tube along a polyline (smooth-shaded)."""
    tag = 'tube%d' % len(mb.faces)
    frames = []
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        up = Vector((0, 0, 1)) if abs(d.z) < 0.95 else Vector((1, 0, 0))
        a = d.cross(up).normalized()
        b = d.cross(a).normalized()
        frames.append((p, a, b, radii[i]))
    vlen = 0.0
    for i in range(len(frames) - 1):
        p0, a0, b0, r0 = frames[i]
        p1, a1, b1, r1 = frames[i + 1]
        seglen = (p1 - p0).length
        for k in range(sides):
            t0, t1 = 2 * math.pi * k / sides, 2 * math.pi * (k + 1) / sides
            q = [p0 + (a0 * math.cos(t0) + b0 * math.sin(t0)) * r0, p0 + (a0 * math.cos(t1) + b0 * math.sin(t1)) * r0,
                 p1 + (a1 * math.cos(t1) + b1 * math.sin(t1)) * r1, p1 + (a1 * math.cos(t0) + b1 * math.sin(t0)) * r1]
            circ = 2 * math.pi * max(r0, 0.05)
            uv = [(k / sides * circ, vlen), ((k + 1) / sides * circ, vlen), ((k + 1) / sides * circ, vlen + seglen), (k / sides * circ, vlen + seglen)]
            mb.face(q, mat, uvs=uv, smooth=tag, col=col)
        vlen += seglen


def bezier(p0, p1, p2, n):
    return [p0 * (1 - t) ** 2 + p1 * 2 * t * (1 - t) + p2 * t * t for t in [i / n for i in range(n + 1)]]


def envelope(sp, z):
    """Crown radius at height z."""
    u = (z - sp['cz']) / sp['rz']
    if abs(u) >= 1:
        return 0.0
    r = sp['rx'] * math.sqrt(1 - u * u)
    if sp.get('exc'):
        r *= 1 - sp['taper'] * max(0, u) ** 1.2
    return r


def make_pine(seed=0):
    """소나무 (reference/1997_학생회관.jpg, 1997_중앙도서관.jpg, 1995_백양로와_중앙도서관.jpg): a leaning, winding stem and
    limbs that reach out level, each carrying a few flat, close pads of needles one over another; between the pads the
    sky and the wood show, each pad light on top and dark below. The pads are domes of small cards (leaf_redpine), some
    laid flat, some standing, so that they have a thickness from the side too."""
    sp = SPECIES['pine']
    rnd = random.Random(1997 + seed * 31)                   # (the same tree in every process)
    s = rnd.uniform(0.96, 1.06)
    h, th, cz, rx, rz = sp['h'] * s, sp['th'] * 0.86 * s, sp['cz'] * s, sp['rx'], sp['rz'] * s
    mb = MeshBuilder(f'tree_pine_{seed}')
    C = Vector((0, 0, cz))
    top = h - 0.55
    # --- the stem: two slow bends
    pa, pb = rnd.uniform(0, 6.283), rnd.uniform(0, 6.283)
    lean = Vector((math.cos(pa), math.sin(pa), 0)) * 0.55
    n = 8
    stem = []
    for i in range(n + 1):
        t = i / n
        w = Vector((math.cos(pb), math.sin(pb), 0)) * 0.42 * math.sin(t * 5.2) * t ** 0.4
        stem.append(Vector((0, 0, top * t)) + lean * math.sin(t * 2.6) + w)
    r0 = 0.165
    rad = [r0 * (1.25 if i == 0 else 1.0) * (1 - 0.8 * (i / n) ** 1.15) for i in range(n + 1)]
    tube(mb, stem, rad, sp['bark'], 7, rnd, col=(0.78, 0.78, 0.78, 1))
    tube(mb, [Vector((0, 0, -0.3)), Vector((0, 0, 0.3))], [r0 * 1.8, r0 * 1.2], sp['bark'], 7, rnd, col=(0.6, 0.6, 0.6, 1))

    def stem_at(z):
        f = max(0.0, min(top, z)) / top * n
        i = min(int(f), n - 1)
        return stem[i].lerp(stem[i + 1], f - i), rad[i] + (rad[i + 1] - rad[i]) * (f - i)
    # --- limbs, turning by the golden angle up the stem, and their pads (centre, radius, thickness)
    pads = []
    NL = 11
    for k in range(NL):
        u = k / (NL - 1)
        z = th + 0.15 + (top - 0.5 - th) * u ** 0.9
        az = pa + k * 2.39996 + rnd.uniform(-0.35, 0.35)
        d = Vector((math.cos(az), math.sin(az), 0))
        side = Vector((-d.y, d.x, 0))
        reach = rx * (1.07 - 0.66 * u ** 1.7) * rnd.uniform(0.82, 1.02)
        base, tr = stem_at(z - 0.25)
        rise = rnd.uniform(0.35, 0.85) * (0.6 + 0.5 * u)
        end = base + d * reach * 0.86 + Vector((0, 0, rise))
        mid = base.lerp(end, 0.45) + side * rnd.uniform(-0.35, 0.35) + Vector((0, 0, rnd.uniform(0.25, 0.5)))
        pts = bezier(base, mid, end, 4)
        br = max(0.035, tr * 0.55)
        tube(mb, pts, [br * (1 - 0.72 * i / 4) for i in range(5)], sp['bark'], 5, rnd, col=(0.72, 0.72, 0.72, 1))
        spots = [(1.0, 0.0, 1.0), (0.74, 0.62, 0.86), (0.62, -0.66, 0.86)]
        if reach > 2.6:
            spots.append((0.36, rnd.choice((-0.5, 0.5)), 0.72))
        for t, o, q in spots:
            at = pts[0].lerp(pts[-1], t) if t < 1 else pts[-1]
            hub = pts[min(3, int(t * 4))]
            R = q * (0.92 + 0.32 * reach / rx) * rnd.uniform(0.92, 1.12)
            c = at + side * o * (0.75 + 0.35 * reach) + Vector((0, 0, rnd.uniform(0.05, 0.4)))
            pads.append((c, R, 0.40 * R))
            if o:
                tube(mb, [hub, hub.lerp(c, 0.6) + Vector((0, 0, -0.06)), c], [br * 0.42, br * 0.28, 0.014], sp['bark'], 3, rnd,
                     col=(0.68, 0.68, 0.68, 1))
    for k in range(4):                                      # the head: a low cluster over the stem's end
        a = pb + k * 1.7
        o = 0.0 if k == 0 else 0.75
        pads.append((stem[-1] + Vector((math.cos(a) * o, math.sin(a) * o, 0.22 - 0.3 * (k > 0))), 1.1 if k == 0 else 0.95, 0.42))
    # --- the pads' cards
    mb.leaf_domes = {}
    area = sum(R * R for _, R, _ in pads)
    for c, R, H in pads:
        m = max(7, int(round(sp['n'] * R * R / area)))
        crown = Vector(((c.x) / rx, (c.y) / rx, (c.z - cz) / rz)).length
        for j in range(m):
            a = j * 2.39996 + rnd.uniform(-0.4, 0.4)
            q = math.sqrt((j + 0.5) / m)
            r = q * R * rnd.uniform(0.86, 1.0)
            out = Vector((math.cos(a), math.sin(a), 0))
            p = c + out * r + Vector((0, 0, H * (1 - q * q) + rnd.uniform(-0.08, 0.08)))
            stands = j % 5 in (1, 3)
            nrm = (out * (1.0 if stands else 0.42 * q) + Vector((0, 0, 0.45 if stands else 1.0))
                   + Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.4, 0.4))) * 0.32).normalized()
            t1 = nrm.cross(Vector((0, 0, 1)))
            t1 = t1.normalized() if t1.length > 1e-3 else Vector((1, 0, 0))
            t2 = t1.cross(nrm).normalized()
            g = rnd.uniform(0, 6.283)
            e1, e2 = t1 * math.cos(g) + t2 * math.sin(g), t2 * math.cos(g) - t1 * math.sin(g)
            hs = sp['card'] * rnd.uniform(0.85, 1.15) / 2
            qd = [p - e1 * hs - e2 * hs, p + e1 * hs - e2 * hs, p + e1 * hs + e2 * hs, p - e1 * hs + e2 * hs]
            cell = rnd.randrange(4)
            u0, v0 = (cell % 2) * 0.5, (cell // 2) * 0.5
            cols = []
            for v in qd:
                # light on the dome, dark under it and in the crown's inside
                hz = (v.z - c.z) / (H + 0.25)
                ao = (0.60 + 0.40 * max(-1.0, min(1.0, hz))) * (0.70 + 0.30 * min(1.0, crown))
                ao = max(0.26, min(1.0, ao))
                cols.append((ao, ao, ao, 1))
            mb.leaf_domes[len(mb.faces)] = (c - Vector((0, 0, 0.55 * R)), 1.0)
            mb.face(qd, 'leaf_redpine', uvs=[(u0, v0), (u0 + .5, v0), (u0 + .5, v0 + .5), (u0, v0 + .5)], col=cols)
    mb.leaf_center = C
    mb.leaf_radii = (rx, rz)
    return mb


def make_clumped(species, seed=0):
    """느티나무 · 참나무 · 은행나무 · 단풍나무: the crown is no even ball of leaves but some thirty masses, one at each
    bough's end, with sky and wood between them; each is lit on top and dark below. Small cards (a leaf of the atlas
    comes out at about its real size) laid over each mass's outside. The envelope is the species' own (its height and
    width are what build_campus.py scales to the photographs)."""
    sp = SPECIES[species]
    rnd = random.Random(zlib.crc32(f'{species} {seed}'.encode()))        # (the same tree in every process)
    s = rnd.uniform(0.94, 1.06)
    sp = dict(sp, h=sp['h'] * s, cz=sp['cz'] * s, rz=sp['rz'] * s, th=sp['th'] * s)
    exc, th, cz, rx, rz = sp['exc'], sp['th'], sp['cz'], sp['rx'], sp['rz']
    mb = MeshBuilder(f'tree_{species}_{seed}')
    C = Vector((0, 0, cz))
    NC, R0 = sp['clumps']
    # --- the masses: round the envelope by the golden angle from the bottom up, evenly over its surface
    clumps = []
    a0 = rnd.uniform(0, 6.283)
    lo, hi = max(cz - rz, th - 0.2), cz + rz
    for k in range(NC):
        u = (k + 0.5) / NC
        z = lo + (hi - lo) * (u if exc else 1 - (1 - u) ** 0.86) + rnd.uniform(-0.04, 0.04) * (hi - lo)
        R = R0 * rnd.uniform(0.78, 1.2) * ((1.12 - 0.5 * u) if exc else 1.0)
        env = envelope(sp, min(z, hi - 0.35 * R))
        inner = k % 5 == 4                                  # (every fifth deep in the crown: no see-through heart)
        rr = max(0.0, env - 0.72 * R) * (rnd.uniform(0.3, 0.55) if inner else rnd.uniform(0.86, 1.08))
        a = a0 + k * 2.39996 + rnd.uniform(-0.25, 0.25)
        clumps.append((Vector((math.cos(a) * rr, math.sin(a) * rr, min(z, hi - 0.62 * R))), R))
    # --- the trunk
    lean = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), 0)) * (0.02 if exc else 0.05)
    top = sp['h'] * 0.92 if exc else th + 0.9
    n = 7 if exc else 5
    ph = rnd.uniform(0, 6.283)
    trunk = [Vector((0, 0, top * i / n)) + lean * (top * i / n) + Vector((math.sin(ph + i * 0.9), math.cos(ph + i * 0.8), 0)) * 0.05 * (i / n) * (i > 0)
             for i in range(n + 1)]
    r0 = 0.11 * sp['h'] ** 0.85 / 3.0 * (1.15 if species in ('zelkova', 'oak') else 1)
    rad = [r0 * (1.3 if i == 0 else 1.0) * (1 - (0.86 if exc else 0.25) * i / n) for i in range(n + 1)]
    tube(mb, trunk, rad, sp['bark'], 8, rnd, col=(0.75, 0.75, 0.75, 1))
    tube(mb, [Vector((0, 0, -0.3)), Vector((0, 0, 0.35))], [r0 * 1.9, r0 * 1.2], sp['bark'], 8, rnd, col=(0.6, 0.6, 0.6, 1))

    def trunk_at(z):
        f = max(0.0, min(top, z)) / top * n
        i = min(int(f), n - 1)
        return trunk[i].lerp(trunk[i + 1], f - i), rad[i] + (rad[i + 1] - rad[i]) * (f - i)
    if exc:                                                 # short boughs up the stem, each to its mass
        for c, R in clumps:
            r = math.hypot(c.x, c.y)
            b, tr = trunk_at(max(th * 0.8, c.z - 0.25 - 0.62 * r))
            tube(mb, bezier(b, b.lerp(c, 0.5) + Vector((0, 0, 0.06 * r)), c, 2), [max(0.022, tr * 0.42), max(0.016, tr * 0.28), 0.012], sp['bark'], 4, rnd,
                 col=(0.7, 0.7, 0.7, 1))
    else:                                                   # a few great limbs from the fork, the boughs off them
        G = sp['groups']
        limbs = []
        for g in range(G):
            a = a0 + (g + rnd.uniform(-0.2, 0.2)) * 2 * math.pi / G
            b, tr = trunk_at(top - rnd.uniform(0.05, 0.6))
            rr = rx * rnd.uniform(0.42, 0.58)
            end = Vector((math.cos(a) * rr, math.sin(a) * rr, cz + rz * rnd.uniform(0.25, 0.6)))
            mid = b.lerp(end, 0.45) + Vector((math.cos(a), math.sin(a), 0)) * rx * 0.06 + Vector((0, 0, 0.1 * rz))
            pts = bezier(b, mid, end, 4)
            br = tr * rnd.uniform(0.52, 0.66)
            tube(mb, pts, [br * (1 - 0.7 * i / 4) for i in range(5)], sp['bark'], 6, rnd, col=(0.74, 0.74, 0.74, 1))
            limbs.append((pts, br))
        for c, R in clumps:
            best = None
            for pts, br in limbs:
                for i in range(1, 5):
                    q = pts[i]
                    d = (q - c).length + 1.2 * max(0.0, q.z - c.z + 0.2)       # (from below, seldom down)
                    if best is None or d < best[0]:
                        best = (d, q, br * (1 - 0.7 * i / 4))
            _, q, br = best
            tube(mb, bezier(q, q.lerp(c, 0.5) + Vector((0, 0, 0.12 * (c - q).length)), c, 2), [br * 0.6, br * 0.36, 0.014], sp['bark'], 4, rnd,
                 col=(0.7, 0.7, 0.7, 1))
    # --- the cards over each mass
    mb.leaf_domes = {}
    leaf_mat = sp.get('leaf') or f'leaf_{species}'
    area = sum(R * R for _, R in clumps)
    for c, R in clumps:
        m = max(8, int(round(sp['n'] * R * R / area)))
        o = Vector((c.x / rx, c.y / rx, (c.z - cz) / rz))
        depth = min(1.0, o.length)
        face = (o * 0.55 + Vector((0, 0, 0.3)))             # the side that shows: outwards and up
        for j in range(m):
            z = 1 - 2 * (j + 0.5) / m
            a = j * 2.39996 + rnd.uniform(-0.4, 0.4)
            q = math.sqrt(max(0.0, 1 - z * z))
            d = (Vector((q * math.cos(a), q * math.sin(a), z)) + face).normalized()
            p = c + Vector((d.x, d.y, d.z * 0.78)) * R * (rnd.uniform(1.0, 1.28) if j % 7 == 3 else rnd.uniform(0.55, 1.0))
            if exc:                                         # 은행나무: the leaves sit along the bough, a tapering plume
                t = (j + rnd.random()) / m
                ax = Vector((c.x, c.y, 0.42 * math.hypot(c.x, c.y) + 0.12))
                L = ax.length
                ax.normalize()
                off = Vector((math.cos(a), math.sin(a), rnd.uniform(-0.7, 0.8)))
                p = c + ax * ((t - 0.66) * min(1.5, 0.75 * L + 0.8) + 0.06) + off * R * 0.62 * (1.12 - 0.85 * t) * rnd.uniform(0.6, 1.1)
                d = (off * 0.7 + ax * 0.6).normalized()
            p.z = max(p.z, th + (0.45 if exc else 0.1))              # (what walks under it keeps its headroom)
            nrm = (d * 0.75 + Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.6, 1))) * 0.6).normalized()
            t1 = nrm.cross(Vector((0, 0, 1)))
            t1 = t1.normalized() if t1.length > 1e-3 else Vector((1, 0, 0))
            t2 = t1.cross(nrm).normalized()
            g = rnd.uniform(-0.8, 0.8)
            e1, e2 = t1 * math.cos(g) + t2 * math.sin(g), t2 * math.cos(g) - t1 * math.sin(g)
            hs = sp['card'] * rnd.uniform(0.8, 1.2) / 2
            qd = [p - e1 * hs - e2 * hs, p + e1 * hs - e2 * hs, p + e1 * hs + e2 * hs, p - e1 * hs + e2 * hs]
            cell = rnd.randrange(4)
            u0, v0 = (cell % 2) * 0.5, (cell // 2) * 0.5
            cols = []
            for v in qd:
                w = v - c
                up = max(-1.0, min(1.0, w.z / (0.78 * R)))
                ao = (0.66 + 0.34 * up) * (0.5 + 0.5 * depth) * (0.72 + 0.28 * min(1.0, w.length / R))
                ao = max(0.24, min(1.0, ao * 1.12))
                cols.append((ao, ao, ao, 1))
            mb.leaf_domes[len(mb.faces)] = (c - Vector((0, 0, 0.4 * R)), 0.45 if exc else 0.62)
            mb.face(qd, leaf_mat, uvs=[(u0, v0), (u0 + .5, v0), (u0 + .5, v0 + .5), (u0, v0 + .5)], col=cols)
    mb.leaf_center = C
    mb.leaf_radii = (rx, rz)
    return mb


def make_tree(species, seed=0, leaf_mat=None):
    if species == 'pine':
        return make_pine(seed)
    if SPECIES[species].get('clumps'):
        return make_clumped(species, seed)
    sp = SPECIES[species]
    rnd = random.Random(hash((species, seed)) & 0xffffff)
    s = rnd.uniform(0.92, 1.08)
    sp = dict(sp, h=sp['h'] * s, cz=sp['cz'] * s, rz=sp['rz'] * s, rx=sp['rx'] * rnd.uniform(0.9, 1.1))
    mb = MeshBuilder(f'tree_{species}_{seed}')
    leaf_mat = leaf_mat or sp.get('leaf') or f'leaf_{species}'
    young = sp.get('spread') is not None
    C = Vector((0, 0, sp['cz']))
    # --- leaf cluster positions (biased toward the crown shell)
    cards = []
    tries = 0
    while len(cards) < sp['n'] and tries < 20000:
        tries += 1
        z = sp['cz'] + rnd.uniform(-1, 1) * sp['rz']
        r_env = envelope(sp, z)
        if r_env <= 0.2:
            continue
        a = rnd.uniform(0, 2 * math.pi)
        rr = r_env * (rnd.random() ** 0.35)
        if young and rnd.random() < 0.35:
            continue                    # (gaps: the crown is a few loose clusters, not a full dome)
        if species == 'pine':
            # flat pads: quantise heights into a few layers
            z = sp['cz'] + round((z - sp['cz']) / 1.1) * 1.1 + rnd.uniform(-0.25, 0.25)
        p = Vector((math.cos(a) * rr, math.sin(a) * rr, z))
        if z < sp['th'] + 0.6:
            continue
        if sp.get('edge'):
            # the outer fifth of the crown keeps only some of its cards
            u = (z - sp['cz']) / sp['rz']
            dn = math.sqrt((rr / r_env) ** 2 * (1 - u * u) + u * u)
            if rnd.random() > 1 - (1 - sp['edge'][1]) * min(1, max(0, (dn - 0.8) / 0.2)):
                continue
        cards.append(p)
    # --- trunk
    lean = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), 0)) * (0.06 if species != 'pine' else 0.18)
    if species in ('metasequoia', 'fir'):
        lean *= 0.2
    top = sp['h'] * (0.92 if sp['exc'] else 0.55)
    if not sp['exc']:
        top = sp['th'] + 1.2
    trunk = []
    nseg = 7
    for i in range(nseg + 1):
        t = i / nseg
        z = top * t
        wob = Vector((math.sin(t * 5 + seed) * 0.12, math.cos(t * 4 + seed) * 0.12, 0)) * (2.5 if species == 'pine' else 1)
        trunk.append(Vector((0, 0, z)) + lean * z + wob * t)
    r0 = 0.11 * sp['h'] ** 0.85 / 3.0 * (1.15 if species in ('zelkova', 'oak') else 1) * (0.75 if young else 1)
    trunk_r = [r0 * (1.35 - 0.35 * min(1, i / 1.0)) * (1 - 0.75 * i / nseg) for i in range(nseg + 1)]
    tube(mb, trunk, trunk_r, sp['bark'], 8, rnd, col=(0.75, 0.75, 0.75, 1))
    # root flare
    tube(mb, [Vector((0, 0, -0.3)), Vector((0, 0, 0.35))], [r0 * 1.9, r0 * 1.15], sp['bark'], 8, rnd, col=(0.6, 0.6, 0.6, 1))

    def trunk_at(z):
        z = max(0, min(top, z))
        f = z / top * nseg
        i = min(int(f), nseg - 1)
        return trunk[i].lerp(trunk[i + 1], f - i), trunk_r[i] + (trunk_r[i + 1] - trunk_r[i]) * (f - i)
    # --- group cards into main branches by azimuth/height
    G = sp['groups']
    groups = [[] for _ in range(G)]
    for p in cards:
        az = (math.atan2(p.y, p.x) + math.pi) / (2 * math.pi)
        hz = (p.z - (sp['cz'] - sp['rz'])) / (2 * sp['rz'])
        if sp['exc']:
            gi = int(hz * G * 0.999) if species != 'pine' else int(az * G * 0.999)
            gi = (gi + int(az * 3)) % G if species != 'pine' else gi
        else:
            gi = int(az * G * 0.999)
        groups[gi].append(p)
    rng_tw = random.Random(seed + 7)
    for g in groups:
        if not g:
            continue
        cen = sum(g, Vector()) / len(g)
        if sp['exc']:
            anchor_z = min(top - 0.5, max(sp['th'], cen.z - (1.2 if species != 'pine' else 0.6)))
        else:
            anchor_z = top - rnd.uniform(0.1, 0.8)
        base, tr = trunk_at(anchor_z)
        lift = sp.get('lift', 0.6 if species != 'pine' else 0.15)
        if young:
            lift = 1.0 + sp['spread']           # branches reach up rather than out (a vase, not a dome)
        if species in ('metasequoia', 'fir'):
            lift = 0.05 if species == 'metasequoia' else -0.25    # short level (the fir's: drooping) branches
        mid = base.lerp(cen, 0.5) + Vector((0, 0, lift * (cen - base).length * 0.35))
        end = base.lerp(cen, 0.88)
        pts = bezier(base, mid, end, 4)
        br = max(0.04, tr * 0.62)
        tube(mb, pts, [br * (1 - 0.8 * i / 4) for i in range(5)], sp['bark'], 5, rnd, col=(0.8, 0.8, 0.8, 1))
        # twigs to a subset of cards
        for p in g:
            if rng_tw.random() < sp.get('twig', 0.35):
                q0 = end.lerp(base, rng_tw.uniform(0, 0.4))
                tube(mb, [q0, q0.lerp(p, 0.55) + Vector((0, 0, 0.2)), p], [br * 0.3, br * 0.18, 0.012], sp['bark'], 3, rnd, col=(0.85, 0.85, 0.85, 1))
    # (a tree whose atlas cells differ: the boughs in the `patch` cell, round cards out on the crown's lower shell)
    patches = []
    if sp.get('patch'):
        rim = [p for p in cards if (p - C).length > 0.7 * sp['rx'] and p.z < sp['cz'] + 0.3 * sp['rz']] or cards
        patches = rnd.sample(rim, min(sp['patch'][1], len(rim)))
    # --- leaf cards with canopy normals + AO in vertex colour
    for p in cards:
        d = (p - C)
        dn = Vector((d.x / sp['rx'], d.y / sp['rx'], d.z / sp['rz']))
        shell = min(1.0, dn.length)
        out = d.normalized() if d.length > 1e-3 else Vector((0, 0, 1))
        nrm = (out * 0.6 + Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.3, 1))) * 0.55).normalized()
        if species in CONIFERS:
            nrm = (Vector((0, 0, 1)) + out * 0.5 + Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), 0)) * 0.8).normalized()
        up = Vector((0, 0, 1))
        tang = nrm.cross(up)
        if tang.length < 1e-3:
            tang = Vector((1, 0, 0))
        tang.normalize()
        bit = tang.cross(nrm).normalized()
        sz = sp['card'] * rnd.uniform(0.8, 1.2) * (1.0 if species != 'pine' else 1.15)
        if sp.get('edge'):
            sz *= 1 - (1 - sp['edge'][0]) * min(1, max(0, (shell - 0.7) / 0.3))
        rot = rnd.uniform(-0.6, 0.6)
        ca, sa = math.cos(rot), math.sin(rot)
        t2 = tang * ca + bit * sa
        b2 = -tang * sa + bit * ca
        h = sz / 2
        q = [p - t2 * h - b2 * h, p + t2 * h - b2 * h, p + t2 * h + b2 * h, p - t2 * h + b2 * h]
        cell = rnd.randrange(4)
        if sp.get('cells'):
            cell = rnd.choices(range(4), weights=sp['cells'])[0]
            if any((p - c_).length < sp['patch'][2] for c_ in patches):
                cell = sp['patch'][0]
        u0, v0 = (cell % 2) * 0.5, (cell // 2) * 0.5
        uv = [(u0, v0), (u0 + .5, v0), (u0 + .5, v0 + .5), (u0, v0 + .5)]
        hfac = (p.z - (sp['cz'] - sp['rz'])) / (2 * sp['rz'])
        ao = max(0.3, min(1.0, 0.35 + 0.55 * shell ** 1.5 + 0.2 * hfac))
        cols = []
        for v in q:
            dv = (v - C)
            dvn = Vector((dv.x / sp['rx'], dv.y / sp['rx'], dv.z / sp['rz'])).length
            a2 = max(0.28, min(1.0, 0.3 + 0.6 * min(1, dvn) ** 1.5 + 0.2 * hfac))
            cols.append((a2, a2, a2, 1))
        mb.face(q, leaf_mat, uvs=uv, col=cols)
        mb.faces[-1] = mb.faces[-1]
    mb.leaf_center = C
    mb.leaf_radii = (sp['rx'], sp['rz'])
    return mb


def apply_canopy_normals(ob, center, radii, leaf_mat_prefix='leaf_', domes=None):
    """Bend leaf-card normals toward the crown's spherical normal (soft foliage lighting).
    domes: {face: (centre, share)}: cards of a crown made of separate pads (make_pine) take that share from the sphere
    round their own pad's centre, so each pad is lit on top and shaded below."""
    me = ob.data
    leaf_ids = {i for i, m in enumerate(me.materials) if m and m.name.startswith(leaf_mat_prefix)}
    normals = []
    for poly in me.polygons:
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            if poly.material_index in leaf_ids:
                d = Vector(((v.x - center.x) / radii[0], (v.y - center.y) / radii[0], (v.z - center.z) / radii[1]))
                n = d.normalized()
                if domes and poly.index in domes:
                    c, w = domes[poly.index]
                    n = (n * 0.35 + (v - c).normalized() * w).normalized()
                n = (n * 0.85 + Vector(poly.normal) * 0.15).normalized()
            else:
                n = None
            normals.append(n)
    # fill non-leaf with their computed split normals
    try:
        cn = [l.normal.copy() for l in me.loops]
    except Exception:
        me.calc_normals_split()
        cn = [l.normal.copy() for l in me.loops]
    out = [tuple(n if n is not None else cn[i]) for i, n in enumerate(normals)]
    me.normals_split_custom_set(out)


# ----------------------------------------------------------------------------- shrubs
# the clipped shrubs, hedges and flower beds: blender/shrubs.py
from shrubs import make_shrub  # noqa: E402,F401
