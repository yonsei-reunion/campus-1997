"""윗옷: 넉넉한 품과 소매, 옷이 걸리는 모양, 다른 색 부분(깃 · 줄무늬), 가슴의 그림"""
import math

from mathutils import Vector

import faces
from .kit import _centres, _hull, _lerp_at, _skin_verts, _smooth, colour_material
from .face import ATLAS_UV
from .head import atlas_layer
from .neck import BARE, ROUND


# ---------- 1997 cut: oversized tops ----------
# Late-90s Korean campus fashion: wide hip-hop jeans and roomy pleated trousers that pile up on the shoes, big
# sweatshirts, hoodies and tees.  The source outfits are slim, so the tops are loosened around each limb's own centre
# line (skin, i.e. hands and faces, is never touched; long dresses are left alone); the trousers are cut anew
# (cut_trousers below).
ROOMY = {'Casual_2': 1.13, 'Casual_Hoodie': 1.15, 'Casual': 1.1, 'Worker': 1.06, 'Suit': 1.03, 'Adventurer': 1.06, 'Formal': 1.0}

# The collar stays with the neck: loosened with the rest of a top it gaped a finger's width off it all round (a hood
# may: its front is laid lower and opened by lay_collar and a neckline).  The packs' tees have a rim standing 3 - 4 cm up the neck, level all round: COLLAR brings it down (the share
# of its height that is left) and dips it at the front (m, the source's units), as a round neck lies.
OPEN_NECK = ('Casual_Hoodie',)
COLLAR = {'Casual_2': (.45, .010), 'Worker': (.45, .010)}


def loosen(ob, part, outfit, arm, roomy=None):
    """Widen the top (body) of one outfit part, in world space: by ROOMY, or a person's own `roomy`."""
    F = (roomy or ROOMY.get(outfit, 1.0)) if part == 'body' else 1.0
    if F <= 1.0:
        return
    me = ob.data
    mw = ob.matrix_world.copy()
    inv = mw.inverted()
    skin = _skin_verts(me)
    co = {v.index: mw @ v.co for v in me.vertices if v.index not in skin}
    if not co:
        return
    zs = [c.z for c in co.values()]
    zb, zt = min(zs), max(zs)
    H = zt - zb
    # torso about its vertical centre line; sleeves (T-pose: along x) about the arm's axis
    xs = [abs(c.x) for c in co.values()]
    span = max(xs)
    torso_w = 0.27 * max(span, 0.58)                  # (a tee's sleeves end short: its span is not the arms')
    bt = H / 30
    tkey = lambda c: (0, int((c.z - zb) / bt))
    ba = span / 40
    akey = lambda c: (1 if c.x >= 0 else -1, int(abs(c.x) / ba))
    tcen = _centres([c for c in co.values() if abs(c.x) < torso_w], tkey)
    acen = _centres([c for c in co.values() if abs(c.x) >= torso_w * 0.8], akey)
    cn = arm.matrix_world @ arm.data.bones['Neck'].head_local
    keep, low = outfit not in OPEN_NECK, COLLAR.get(outfit)
    for i, c in co.items():
        a = _smooth(torso_w * 0.8, torso_w * 1.25, abs(c.x))     # 0 torso .. 1 sleeve
        h = (c.z - zb) / H
        r = math.hypot(c.x, c.y - cn.y)
        collar = (1 - _smooth(.085, .12, r)) * _smooth(cn.z - .03, cn.z, c.z) if keep else 0.0
        if a < 1 and tkey(c) in tcen:
            tx, ty, _ = tcen[tkey(c)]
            ft = 1 + (F - 1) * (1 - a) * (0.8 + 0.3 * (1 - h)) * (1 - collar)    # a little roomier toward the hem
            c.x = tx + (c.x - tx) * ft if abs(c.x) < torso_w else c.x
            c.y = ty + (c.y - ty) * ft
        if a > 0 and akey(c) in acen:
            _, ay, az = acen[akey(c)]
            fa = 1 + (F - 1) * 1.2 * a
            c.y = ay + (c.y - ay) * fa
            c.z = az + (c.z - az) * fa
        if low and collar > 0 and c.z > cn.z:
            c.z -= ((c.z - cn.z) * (1 - low[0]) + low[1] * max(0.0, -(c.y - cn.y) / max(r, 1e-4))) * collar
    for v in me.vertices:
        if v.index in co:
            v.co = inv @ co[v.index]


# Where a top's neck lies.  The packs' chest stands 8 cm before the neck's axis at the height of its joint, the neck's
# own front 4.5 cm: a round neck cut where the tee lies under the joint stood 3.5 cm off the throat, and the skin
# between ran out to it as a ramp, lit from above and paler than the neck.  `pull` draws the front of the top in
# toward the neck (m, the source's units: full from `band` off the neck's radius `rn` out to r[0], none past r[1] and
# none `low` under the joint), so the collar lies at the foot of the neck and the chest slopes down from it.  A hood's
# collar is a roll standing level round the neck 2 - 4 cm over its joint, a cloth across inside it: `dip` lowers the
# front of it (none of it behind the neck), down to where a hood's edges meet under the throat.
LIE = {'Casual_2': dict(pull=.018), 'Worker': dict(pull=.018),
       'Casual_Hoodie': dict(dip=.040, turn=1.5, r=(.105, .165))}
LIE_ALL = dict(pull=0.0, dip=0.0, turn=1.5, rn=.050, band=.035, r=(.095, .150), low=(.11, .04))


def lay_collar(ob, outfit, arm):
    C = dict(LIE_ALL, **LIE.get(outfit, {}))
    if not C['pull'] and not C['dip']:
        return
    me, mw = ob.data, ob.matrix_world.copy()
    inv = mw.inverted()
    skin = _skin_verts(me)
    cn = arm.matrix_world @ arm.data.bones['Neck'].head_local
    for v in me.vertices:
        if v.index in skin:
            continue
        c = mw @ v.co
        dx, dy = c.x - cn.x, c.y - cn.y
        r = math.hypot(dx, dy)
        if r > C['r'][1] or r < 1e-5 or c.z < cn.z - C['low'][0]:
            continue
        f = (1 - _smooth(*C['r'], r)) * _smooth(cn.z - C['low'][0], cn.z - C['low'][1], c.z)
        ca = -dy / r                                         # (1 in front, -1 behind)
        if C['pull']:
            d = C['pull'] * max(0.0, ca) ** C['turn'] * f * _smooth(C['rn'], C['rn'] + C['band'], r)
            c.x -= dx / r * d
            c.y -= dy / r * d
        if C['dip']:
            c.z -= C['dip'] * ((1 + ca) / 2) ** C['turn'] * f
        v.co = inv @ c


# ---------- a shirt's long sleeves ----------
# A long-sleeved shirt is the pack's short-sleeved one with the bare arms painted as its cloth (PEOPLE's `paint`, the
# rule's group 'sleeve'): a wide sleeve to the elbow with a rolled hem, and out of it an arm's shape, tight and thin.
# A person's `sleeves` (the sleeve's radius at the shoulder and at the cuff, the source's units) makes one sleeve of
# the two, a straight taper about the arm's axis (the shoulder joint to the wrist): the pack's sleeve is drawn in or
# out by what brings its outline to that, and every point of the painted arm is put on it, just inside the hem it
# comes out of.  The last centimetres before the wrist close in on it again, as a buttoned cuff does.
SLEEVE = 'sleeve'


def long_sleeves(ob, arm, r0, r1, cuff=0.03):
    me, mw = ob.data, ob.matrix_world.copy()
    inv = mw.inverted()
    group = ob.vertex_groups.get(SLEEVE)
    if group is None:
        raise SystemExit(f"{ob.name}: no arms painted for the sleeves (a paint rule's group '{SLEEVE}')")
    painted = {v.index for v in me.vertices if any(g.group == group.index and g.weight > 0.5 for g in v.groups)}
    mats = {me.polygons[p].material_index for p in range(len(me.polygons)) if painted.issuperset(me.polygons[p].vertices)}
    cloth = {v for p in me.polygons if p.material_index in mats for v in p.vertices}
    co = {i: mw @ me.vertices[i].co for i in cloth}
    head = lambda name: arm.matrix_world @ arm.data.bones[name].head_local
    for side in ('L', 'R'):
        a, b = head('UpperArm.' + side), head('Wrist.' + side)
        d = (b - a).normalized()
        sx = 1 if a.x > 0 else -1

        def place(c):
            t = (c - a).dot(d)
            return t, (c - a - d * t).length
        mine = [i for i in cloth if co[i].x * sx > abs(a.x) * 0.9]
        end = max(place(co[i])[0] for i in mine if i in painted)
        # the pack's sleeve: its outline, the greatest radius in every centimetre along the arm (the edges' points, not
        # the vertices alone)
        n = int(end / 0.01) + 2
        env = [0.0] * n
        for e in me.edges:
            i, j = e.vertices
            if i in painted or j in painted or i not in co or j not in co or co[i].x * sx < abs(a.x) * 0.9:
                continue
            for k in range(5):
                t, r = place(co[i].lerp(co[j], k / 4))
                if 0 <= t < n * 0.01 and r < 0.13:
                    env[int(t / 0.01)] = max(env[int(t / 0.01)], r)
        hem = max(k for k in range(n) if env[k])
        for k in range(1, n):
            env[k] = env[k] or env[k - 1]
        env = [max(env[max(0, k - 1):k + 2]) for k in range(n)]
        env = [sum(env[max(0, k - 1):k + 2]) / len(env[max(0, k - 1):k + 2]) for k in range(n)]
        for i in mine:
            c = co[i]
            t, r = place(c)
            if r > 0.13 or r < 1e-5 or t < 0.05:
                continue
            want = r0 + (r1 - r0) * min(1.0, t / end)
            if i in painted:
                shut = _smooth(end - cuff, end - 0.002, t)
                f = want * (0.97 + 0.03 * _smooth(hem * 0.01, hem * 0.01 + 0.05, t)) / r * (1 - shut) + shut
            else:
                f = 1 + (want / max(_lerp_at(env, t / 0.01 - 0.5), 1e-4) - 1) * _smooth(0.05, 0.14, t)
            axis = a + d * t
            co[i] = axis + (c - axis) * f
    for i in cloth:
        me.vertices[i].co = inv @ co[i]
    ob.vertex_groups.remove(group)


# ---------- how a top hangs ----------
# The packs' tops are the body with a colour on it: the cloth follows the chest, the bust and the hollow of the back,
# is drawn in at the waist and ends at the waistband, and a sleeve is the arm.  Loosened about its middle (ROOMY) it is
# the same shape a size larger: it still reads as a tight top (쫄티).  Cloth hangs: from the widest place over it
# straight down, across a hollow and not into it.
# hang_top, on the built rest pose after the trousers are cut: the outline of the trunk (the top, and the trousers
# under its hem) round its upright axis, every centimetre of height; pulled tight round (the hull of every level:
# across the hollow between the breasts and down the spine) and then from above (the hull of every upright line from
# the armpits down: from the bust or the shoulder blades to the hips).  The top goes `hang` of the way out to that,
# and `ease` further (m: at the armpits, at the hem; `side` of it at the sides, where the arms hang), every point
# by what the outermost cloth at its place moves (a tee under an open shirt stays under it).  Its hem is let down
# to `hem` over the hip joints (the cloth slides down the body from `start` under the shoulder joints: stripes
# stretch evenly, what is printed on the chest stays as it is) and turned in by `turn`, so that nobody looks up into
# it.  Nothing moves from the armpits up.  Lengths in the source's units (x 0.93 men, 0.90 women in the game).
# A person's own `fit`: one of these by name, a dict of what differs from the outfit's, or False: the pack's tight
# fit.
FIT = {
    'tee': dict(hang=1.0, ease=(.008, .022), side=.5, hem=-.020, start=.07, turn=.022, sleeve=(.006, .024)),
    'shirt': dict(hang=1.0, ease=(.008, .024), side=.5, hem=-.035, start=.07, turn=.022, sleeve=(.004, .018)),
    'hood': dict(hang=.6, ease=(.0, .004), side=.5, hem=None, start=.07, turn=.020, sleeve=None, cap=False),
    'jacket': dict(hang=.8, ease=(.004, .016), side=.5, hem=-.050, start=.09, turn=.020, sleeve=(.002, .008)),
    'vest': dict(hang=.8, ease=(.004, .012), side=.5, hem=-.010, start=.07, turn=.020, sleeve=(.004, .016)),
    # a woman's knit (서연: the maker, 2026-12-13, 「니트임을 감안해서 덜 달라붙는 느낌으로」): it does not cling to the
    # waist under the bust but hangs some of the way across the hollow to the hips, its hem where it was
    'knit': dict(hang=.42, ease=(.0, .006), side=.5, hem=None, start=.07, turn=.020, sleeve=None),
}
# The men's tops only.  The women's were hung the same way for a day (2026-11-26: tees, knits, a sweatshirt and
# cardigans, the values in reference/고증 4.11) and taken back at the maker's word (「여자 캐릭터들은 이전 핏이 나은 것
# 같다」): they keep the pack's fit.
FITS = {('umc', 'Casual_2'): 'tee', ('umc', 'Adventurer'): 'shirt', ('umc', 'Casual_Hoodie'): 'hood', ('umc', 'Suit'): 'jacket',
        ('umc', 'Worker'): 'vest'}
HANG_RAYS = 96                # directions round the trunk
HANG_ARM = (0.3, 0.7)         # what the arms hold so much of is a sleeve: none of it moves with the trunk


def lap_hem(body, legs, arm, lap):
    """A top whose hem ends at the trousers' top without lying over it (the women's `Suit` jacket over the `Casual`
    trousers: the pack's own trousers come higher): the trousers' top is drawn up inside the hem until the hem laps
    it by `lap` all round, and in from the top's cloth there.  Nothing lies under such a hem, and the longer trunk of
    BUILD's `legs` drew the two apart: the ground showed between them.  (Letting the hem down over the trousers
    instead left the waistband cutting through the top's wide faces, more as the legs moved.)  In the T pose, the
    source's units.  Returns how far the top of the trousers went up (0: the hem lapped it already)."""
    import bmesh
    from mathutils.bvhtree import BVHTree
    js = arm.matrix_world @ arm.data.bones['UpperArm.L'].head_local
    mw, lw = body.matrix_world.copy(), legs.matrix_world.copy()
    skin = _skin_verts(body.data)
    co = [mw @ v.co for v in body.data.vertices]
    cloth = [i for i in range(len(co)) if i not in skin and abs(co[i].x) < abs(js.x) + .03 and co[i].z < js.z]
    top = [lw @ v.co for v in legs.data.vertices]
    if not cloth or not top:
        return 0.0
    # the hem: the cloth's lowest points, as high as they come round the trunk; the trousers' top likewise (the dip
    # of the fly, 3 cm down, is not of it)
    low = min(co[i].z for i in cloth)
    hem = max(co[i].z for i in cloth if co[i].z < low + .015)
    zt = max(c.z for c in top)
    ring = [i for i, c in enumerate(top) if c.z > zt - .012]
    need = hem + lap - min(top[i].z for i in ring)
    if need <= 0:
        return 0.0
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bm.transform(mw)
    tree = BVHTree.FromBMesh(bm)
    cy = sum(top[i].y for i in ring) / len(ring)
    inv = lw.inverted()
    for i in ring:
        c = Vector((top[i].x, top[i].y, top[i].z + need))
        axis = Vector((0, cy, c.z))
        out = c - axis
        r = out.length
        out /= r
        hit = tree.ray_cast(axis, out, 1.0)[0]             # (the top's cloth from inside)
        if hit is not None:
            r = min(r, (hit - axis).length - .018)
        legs.data.vertices[i].co = inv @ (axis + out * r)
    bm.free()
    legs.data.update()
    return need


def fit_of(spec):
    own = spec.get('fit')
    kind = own if isinstance(own, str) else FITS.get((spec['rig'], spec['parts']['body']))
    if own is False or kind is None:
        return None
    C = dict(FIT[kind])
    if isinstance(own, dict):
        C.update(own)
    return C


def _round_hull(rs):
    """Radii in evenly spaced directions round a middle, pulled tight: the radii of the convex hull of their points."""
    n = len(rs)
    pts = sorted((r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n)) for i, r in enumerate(rs))
    cross = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    half = []
    for seq in (pts, pts[::-1]):
        h = []
        for q in seq:
            while len(h) >= 2 and cross(h[-2], h[-1], q) <= 0:
                h.pop()
            h.append(q)
        half.append(h[:-1])
    hull = half[0] + half[1]
    out = []
    for i, r in enumerate(rs):
        dx, dy = math.cos(2 * math.pi * i / n), math.sin(2 * math.pi * i / n)
        best = r
        for (x0, y0), (x1, y1) in zip(hull, hull[1:] + hull[:1]):
            ex, ey = x1 - x0, y1 - y0
            den = dx * ey - dy * ex
            if abs(den) < 1e-12:
                continue
            t = (x0 * ey - y0 * ex) / den
            u = (x0 * dy - y0 * dx) / den
            if t > 0 and -1e-9 <= u <= 1 + 1e-9:
                best = max(best, t)
        out.append(best)
    return out


def hang_top(body, legs, arm, C):
    import bmesh
    from mathutils.bvhtree import BVHTree
    me, mw = body.data, body.matrix_world.copy()
    inv = mw.inverted()
    head = lambda name: arm.matrix_world @ arm.data.bones[name].head_local
    js, zj = head('UpperArm.L'), head('UpperLeg.L').z
    skin = _skin_verts(me)
    arms = {g.index for g in body.vertex_groups if g.name.startswith(('UpperArm.', 'LowerArm.', 'Wrist.'))}
    held = [sum(g.weight for g in v.groups if g.group in arms) for v in me.vertices]
    co = [mw @ v.co for v in me.vertices]
    cloth = [i for i in range(len(co)) if i not in skin and held[i] < HANG_ARM[1]]
    trunk = [i for i in cloth if held[i] < HANG_ARM[0] and abs(co[i].x) < abs(js.x) + .03]
    z_top = js.z - .055                             # the armpits
    z_was = min(co[i].z for i in trunk)             # the hem
    z_hem = z_was if C['hem'] is None else min(z_was, zj + C['hem'])
    z_from = js.z - C['start']
    low = [co[i] for i in trunk if co[i].z < z_top]
    cy = (min(c.y for c in low) + max(c.y for c in low)) / 2
    # the outline: rays in toward the axis, on the trunk of the top (not its sleeves) and on the legs
    # (a sleeve: what the arms hold, and whatever lies out past the shoulder joints at their height - the collar
    # bones and the chest hold the top of some packs' sleeves)
    sleeve = lambda c: abs(c.x) > abs(js.x) + .01 and c.z > js.z - .11
    polys = [tuple(p.vertices) for p in me.polygons if all(held[v] < HANG_ARM[1] and not sleeve(co[v]) for v in p.vertices)]
    tb = BVHTree.FromPolygons(co, polys)
    lw = legs.matrix_world
    tl = BVHTree.FromPolygons([lw @ v.co for v in legs.data.vertices], [tuple(p.vertices) for p in legs.data.polygons])
    dz, n = 0.01, HANG_RAYS
    z0 = z_hem - 0.02
    m = int(math.ceil((z_top + .04 - z0) / dz)) + 1
    dirs = [(math.cos(2 * math.pi * i / n), math.sin(2 * math.pi * i / n)) for i in range(n)]

    def reach(tree, i, z):
        dx, dy = dirs[i]
        hit = tree.ray_cast(Vector((dx, cy + dy, z)), Vector((-dx, -dy, 0)), 1.0)
        return 1 - hit[3] if hit[0] is not None else 0.0
    Eb = [[reach(tb, i, z0 + j * dz) for i in range(n)] for j in range(m)]
    El = [[reach(tl, i, z0 + j * dz) for i in range(n)] for j in range(m)]
    jt = min(m - 1, int(round((z_top - z0) / dz)))  # (the hull from above begins at the armpits)
    Ec = [list(row) for row in Eb]
    if C.get('cap', True):
        # (the packs' tops widen to their hems, and are widened more there by ROOMY: a top hangs from the chest, the
        # bust or the shoulder blades, so under them it is no wider than there - but where the hips are)
        jc = max(0, int((z_top - .12 - z0) / dz))
        for i in range(n):
            most = max(Eb[j][i] for j in range(jc, jt + 1))
            for j in range(jc):
                Ec[j][i] = min(Eb[j][i], most)
    E = [[max(a, b) for a, b in zip(ra, rb)] for ra, rb in zip(Ec, El)]
    # (under the hem the top's own outline is what it is at the hem: a ray there misses, or finds the lid some packs
    # shut a jacket with from below, well inside its edge - the edge then went out by that much, a brim)
    for i in range(n):
        for j in range(min(m - 2, int((z_was + .03 - z0) / dz)), -1, -1):
            if Eb[j][i] < Eb[j + 1][i] - .012:
                Eb[j][i] = Eb[j + 1][i]
    for j in range(m):                               # (a ray that slipped through takes its neighbours')
        for i in range(n):
            if E[j][i] < .02:
                E[j][i] = max(E[j][i - 1], E[j][(i + 1) % n], E[max(0, j - 1)][i], E[min(m - 1, j + 1)][i])
    R = [_round_hull(row) for row in E]
    G = [list(row) for row in R]
    for i in range(n):
        col = _hull([R[j][i] for j in range(jt + 1)], 1)
        for j in range(jt + 1):
            G[j][i] = col[j]
    for j in range(m):
        z = z0 + j * dz
        t = max(0.0, min(1.0, (z_top - z) / max(z_top - z_hem, 1e-4)))
        for i in range(n):
            ease = (C['ease'][0] + (C['ease'][1] - C['ease'][0]) * t) * (C['side'] + (1 - C['side']) * abs(dirs[i][1]))
            G[j][i] = E[j][i] + (G[j][i] - E[j][i]) * C['hang'] + ease

    for _ in range(2):                               # (no crease where the string leaves the body: 2 cm either way)
        G = [[sum(G[max(0, min(m - 1, j + q))][i] for q in (-2, -1, 0, 1, 2)) / 5 for i in range(n)] for j in range(m)]
    # (and clear of the trousers by more than a broad face of the top sags between its corners over a round seat)
    G = [[max(g, l + .012) if l > .02 else g for g, l in zip(rg, rl)] for rg, rl in zip(G, El)]

    def at(grid, th, z):
        fi = (th / (2 * math.pi) * n) % n
        fj = max(0.0, min(m - 1.001, (z - z0) / dz))
        i, j = int(fi), int(fj)
        a, b = fi - i, fj - j
        i1 = (i + 1) % n
        return (grid[j][i] * (1 - a) + grid[j][i1] * a) * (1 - b) + (grid[j + 1][i] * (1 - a) + grid[j + 1][i1] * a) * b
    drop = z_was - z_hem
    moved = {}
    for i in cloth:
        c = co[i]
        if c.z > z_top + .02:
            continue
        w = (1 - _smooth(*HANG_ARM, held[i])) * (1 - _smooth(z_top - .04, z_top + .02, c.z))
        if w <= 0 or sleeve(c):
            continue
        th, r = math.atan2(c.y - cy, c.x), math.hypot(c.x, c.y - cy)
        z = c.z - drop * max(0.0, min(1.0, (z_from - c.z) / max(z_from - z_was, 1e-4))) * (1 - _smooth(*HANG_ARM, held[i]))
        # (where the outermost cloth is at this very place: a ray of its own, as the grid's rows, a centimetre apart,
        # round a sharp fold off - under the bust's shelf a point was taken for 1 cm inside the cloth and left there)
        hit = tb.ray_cast(Vector((math.cos(th), cy + math.sin(th), c.z)), Vector((-math.cos(th), -math.sin(th), 0)), 1.0)
        was = 1 - hit[3] if hit[0] is not None else at(Eb, th, c.z)
        if was < r - 1e-4:                            # (the point itself is the outermost: a ray can slip past an edge)
            was = r if r - was < .03 else was
        if c.z < z_was + .03:                        # (a shirt's tail under a vest's hem is under it, not the outermost)
            was = max(was, at(Eb, th, c.z))
        if was < .02:
            was = at(E, th, c.z)
        w *= 1 - _smooth(.02, .05, r - was)          # (what stands off the trunk is a sleeve, whatever holds it)
        if w <= 0:
            continue
        r2 = max(.01, r + (at(G, th, z) - was) * w)
        moved[i] = Vector((r2 * math.cos(th), cy + r2 * math.sin(th), z))
    for i, c in moved.items():
        me.vertices[i].co = inv @ c
    me.update()
    if not C.get('turn'):
        return
    # the hem turned in: a strip from its edge in toward the body, facing down
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.verts.ensure_lookup_table()
    rim = [e for e in bm.edges if e.is_boundary and all(v.index in moved and (mw @ v.co).z < z_hem + .05 for v in e.verts)
           and e.link_faces[0].material_index < len(me.materials)
           and not me.materials[e.link_faces[0].material_index].name.startswith('Skin')]
    if rim:
        out = bmesh.ops.extrude_edge_only(bm, edges=rim)
        new = [g for g in out['geom'] if isinstance(g, bmesh.types.BMVert)]
        for v in new:
            c = mw @ v.co
            r = math.hypot(c.x, c.y - cy)
            f = max(.02, r - C['turn']) / max(r, 1e-6)
            v.co = inv @ Vector((c.x * f, cy + (c.y - cy) * f, c.z + .004))
        for f in {f for v in new for f in v.link_faces}:
            f.normal_update()
            if (mw.to_3x3() @ f.normal).z > 0:
                f.normal_flip()
    bm.to_mesh(me)
    bm.free()
    me.update()


def ease_sleeves(ob, arm, C):
    """A modelled sleeve wider (FIT's `sleeve`: m at the shoulder's end of it, and at its hem or its cuff): every
    point of its cloth away from the arm's axis, the under side all of it and the top a quarter (the arm let down, a
    sleeve lies on the outside of the arm and hangs off the inside).  Arms painted as sleeves go with them.  (Tried
    and dropped: every sleeve a round tube of its own about the arm.  It stood off the shoulder as a pad and hung
    under the forearm as a bag.)"""
    if not C.get('sleeve'):
        return
    e0, e1 = C['sleeve']
    me, mw = ob.data, ob.matrix_world.copy()
    inv = mw.inverted()
    skin = _skin_verts(me)
    head = lambda name: arm.matrix_world @ arm.data.bones[name].head_local
    for side in ('L', 'R'):
        held = {g.index for g in ob.vertex_groups if g.name in ('UpperArm.' + side, 'LowerArm.' + side)}
        a, b = head('UpperArm.' + side), head('Wrist.' + side)
        d = (b - a).normalized()
        pts = {}
        for v in me.vertices:
            if v.index in skin:
                continue
            w = sum(g.weight for g in v.groups if g.group in held)
            if w < 0.3:
                continue
            p = mw @ v.co
            t = (p - a).dot(d)
            q = a + d * t
            if t > .02 and 1e-4 < (p - q).length < .14:
                pts[v.index] = (t, q, p, _smooth(0.3, 0.6, w))
        if len(pts) < 8:
            continue
        end = max(x[0] for x in pts.values())
        long = end > (b - a).length - .08            # (to the wrist: its cuff stays on it)
        for i, (t, q, p, w) in pts.items():
            u = (p - q).normalized()
            e = (e0 + (e1 - e0) * _smooth(.03, end, t)) * _smooth(.02, .10, t) * (.35 + .65 * (1 - u.z) / 2) * w
            if long:
                e *= 1 - .7 * _smooth(end - .04, end, t)
            me.vertices[i].co = inv @ (p + u * e)
    me.update()


# ---------- 1997 wardrobe: parts of an outfit in a colour of their own ----------
# The packs' clothes are one colour a garment.  What students wore about 1997 (reference/고증 4.11) needs a little more:
# the broad stripes of a collared tee, a shirt's long sleeves, a knit's sleeves on a sleeveless top.  A person's
# `paint` lists, by part, boxes in the source's T pose (metres; the arms lie along x, the front is -y): the faces of
# the materials `of` whose middle lies inside become the material `to` (an existing one of the part, or a new one
# with a colour of its own in `colors`), and the mesh is cut along the box's sides first, so the edge is straight.
# x is taken either side of the middle (|x|); a bound left out is open.
# `group`: the painted faces' points are also put in the vertex group of that name (long_sleeves reads 'sleeve').
# `neck` (in place of a box): a neckline.  The packs' tops begin at the foot of the neck, as a turtleneck does; a
# round-necked tee or a V neck lies lower and shows the skin between the neck and the chest.  What of the top's front
# lies over a line, seen from the front, becomes `to`: the line hangs `drop` under the neck's joint in the middle and
# rises (as a cube: a flat bottom and steep sides) by `side` at `half` from the middle, so it closes at the sides of
# the neck (wider, it ran out over the shoulders, whose tops stand as high as the neck's foot); `vee` (m a m to
# either side) makes it a V; `lean` raises it toward the neck (m a m back from the front of the chest: the line then
# follows the chest's round, and its hollows).  neckline() (above PEOPLE) writes such a rule.

def paint(ob, rules, arm=None, bib=False):
    import bmesh
    me, mw = ob.data, ob.matrix_world
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.transform(mw)
    for rule in rules:
        if rule.get('neck'):
            _paint_neck(ob, bm, rule, arm.matrix_world @ arm.data.bones['Neck'].head_local, bib)
            continue
        names = [m.name.split('.')[0] if m else '' for m in me.materials]
        src = {i for i, n in enumerate(names) if n in rule['of']}
        if not src:
            raise SystemExit(f'{ob.name}: nothing of {rule["of"]} to paint')
        if rule['to'] not in names:
            me.materials.append(colour_material(rule['to'], (0.5, 0.5, 0.5, 1)))
            names.append(rule['to'])
        to = names.index(rule['to'])
        box = {k: rule.get(k, (None, None)) for k in 'xyz'}
        planes = [(Vector((sx * v, 0, 0)), Vector((1, 0, 0))) for v in box['x'] if v for sx in (1, -1)]
        planes += [(Vector((0, v, 0)), Vector((0, 1, 0))) for v in box['y'] if v is not None]
        planes += [(Vector((0, 0, v)), Vector((0, 0, 1))) for v in box['z'] if v is not None]
        def reaches(f):
            """Whether the face's bounds meet the box: only those are cut (a cut right through a shoe for a bar on its
            side would leave a ring of points all round it)."""
            for k, (lo, hi) in box.items():
                vs = [abs(v.co.x) if k == 'x' else getattr(v.co, k) for v in f.verts]
                if k == 'x' and min(v.co.x for v in f.verts) < 0 < max(v.co.x for v in f.verts):
                    vs.append(0.0)
                if (lo is not None and max(vs) < lo - 1e-6) or (hi is not None and min(vs) > hi + 1e-6):
                    return False
            return True
        for co, no in planes:
            fs = [f for f in bm.faces if f.material_index in src and reaches(f)]
            geom = fs + list({e for f in fs for e in f.edges}) + list({v for f in fs for v in f.verts})
            bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=co, plane_no=no)

        def inside(c):
            return all((lo is None or v >= lo) and (hi is None or v <= hi)
                       for v, (lo, hi) in ((abs(c.x), box['x']), (c.y, box['y']), (c.z, box['z'])))
        n = 0
        group = None
        if rule.get('group'):                        # (the points of what is painted, kept for a later step)
            group = (ob.vertex_groups.get(rule['group']) or ob.vertex_groups.new(name=rule['group'])).index
            dl = bm.verts.layers.deform.verify()
        for f in bm.faces:
            if f.material_index in src and inside(f.calc_center_median()):
                f.material_index = to
                n += 1
                if group is not None:
                    for v in f.verts:
                        v[dl][group] = 1.0
        if not n:
            raise SystemExit(f'{ob.name}: the box of {rule["to"]} ({box}) holds no face of {rule["of"]}')
    bm.transform(mw.inverted())
    bm.to_mesh(me)
    bm.free()


def _paint_neck(ob, bm, rule, cn, bib=False):
    """A neckline (see paint): the front faces of `of` over the line become `to`, cut along it first.  `bib` (the
    men, whose bared skin is the neck's own: neck_bib): a line with a `ring` is only marked, for neck_bib to cut."""
    import bmesh
    from mathutils.bvhtree import BVHTree
    me = ob.data
    N = rule['neck']
    names = [m.name.split('.')[0] if m else '' for m in me.materials]
    src = {i for i, n in enumerate(names) if n in rule['of']}
    if not src:
        raise SystemExit(f'{ob.name}: nothing of {rule["of"]} for a neckline')
    if rule['to'] not in names:
        me.materials.append(colour_material(rule['to'], (0.5, 0.5, 0.5, 1)))
        names.append(rule['to'])
    to = names.index(rule['to'])
    if bib and N.get('ring') and rule['to'] == 'Skin':
        dl = bm.verts.layers.deform.verify()
        round_ = (ob.vertex_groups.get(ROUND) or ob.vertex_groups.new(name=ROUND)).index
        # (and the top's own skin there, an open collar's: the neck's takes its place)
        own = src | {i for i, n in enumerate(names) if n == 'Skin'}
        for f in bm.faces:
            if f.material_index in own and all(math.hypot(v.co.x, v.co.y - cn.y) < 0.13 and v.co.z > cn.z - 0.06 for v in f.verts):
                for v in f.verts:
                    v[dl][round_] = 1.0
        return
    zc = cn.z - N['drop']
    hit = BVHTree.FromBMesh(bm).ray_cast(Vector((0.0004, cn.y - 0.6, zc)), Vector((0, 1, 0)))[0]
    if hit is None or hit.y > cn.y - 0.02:
        raise SystemExit(f'{ob.name}: no chest {N["drop"]} m under the neck for a neckline')
    lean = N['lean']
    # over the surface z >= zc + lean (y - the chest's) + side |x / half|^3 + vee |x| (a round neck's bottom is
    # flat and its sides steep): cut and tested by its tangent planes (it is convex: what lies over it lies over
    # all of them)
    half, side, vee = N['half'], N['side'], N['vee']
    sides = []
    for t in (-1.1, -.9, -.7, -.5, -.25, .25, .5, .7, .9, 1.1):
        x0, sx = half * t, (1 if t > 0 else -1)
        sides.append((Vector((x0, hit.y, zc + side * abs(t) ** 3 + vee * abs(x0))),
                      Vector((-sx * (3 * side * t * t / half + vee), -lean, 1))))
    if not vee:                                            # (the bottom itself: level)
        sides.append((Vector((0, hit.y, zc)), Vector((0, -lean, 1))))
    over = lambda c: c.y < cn.y and all((c - co).dot(no) >= 0 for co, no in sides)        # noqa: E731
    near = lambda f: all(abs(v.co.x) < 0.15 and v.co.z > zc - 0.03 for v in f.verts)      # noqa: E731
    for co, no in sides + [(Vector((0, cn.y, 0)), Vector((0, 1, 0)))]:
        fs = [f for f in bm.faces if f.material_index in src and near(f)]
        geom = fs + list({e for f in fs for e in f.edges}) + list({v for f in fs for v in f.verts})
        bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=co, plane_no=no)
    n = 0
    bare = None
    if rule['to'] == 'Skin':                               # (what is bared: neck_bib makes the men's of the neck itself)
        bare = (ob.vertex_groups.get(BARE) or ob.vertex_groups.new(name=BARE)).index
        dl = bm.verts.layers.deform.verify()
    for f in bm.faces:
        if f.material_index in src and near(f) and over(f.calc_center_median()):
            f.material_index = to
            n += 1
            if bare is not None:
                for v in f.verts:
                    v[dl][bare] = 1.0
    if not n:
        raise SystemExit(f'{ob.name}: the neckline of {rule["to"]} holds no face of {rule["of"]}')


# ---------- what is printed on a chest ----------
# A person's `prints` lists, by part: the print's name (faces.py PRINTS: a band of the atlas' print cell), the
# materials it lies on, its width w and the height z of its middle (m, the source's T pose).  The front of the part
# inside that frame is cut out along the frame's sides and laid on the band, seen from the front (as face_map lays a
# face on its cell); everything else stays on the blank cell.  The game can leave a print out (the crowd does not all
# wear the same slogan): web/src/characters.js points those vertices at the blank cell.

def print_map(ob, rules):
    import bmesh
    me, mw = ob.data, ob.matrix_world
    atlas_layer(ob)
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.transform(mw)
    uv = bm.loops.layers.uv[ATLAS_UV]
    for rule in rules:
        names = [m.name.split('.')[0] if m else '' for m in me.materials]
        src = {i for i, n in enumerate(names) if n in rule['of']}
        u0, v0, u1, v1, aspect = faces.print_band(rule['name'])
        W = rule['w']
        H = W / aspect
        x0, z0, z1 = -W / 2, rule['z'] - H / 2, rule['z'] + H / 2

        def front(f):
            return f.material_index in src and f.normal.y < -0.3 and all(abs(v.co.x) < W / 2 + 0.2 for v in f.verts)

        def reaches(f):
            xs, zs = [v.co.x for v in f.verts], [v.co.z for v in f.verts]
            return max(xs) > x0 - 1e-6 and min(xs) < -x0 + 1e-6 and max(zs) > z0 - 1e-6 and min(zs) < z1 + 1e-6
        for co, no in ((Vector((x0, 0, 0)), Vector((1, 0, 0))), (Vector((-x0, 0, 0)), Vector((1, 0, 0))),
                       (Vector((0, 0, z0)), Vector((0, 0, 1))), (Vector((0, 0, z1)), Vector((0, 0, 1)))):
            fs = [f for f in bm.faces if front(f) and reaches(f)]
            geom = fs + list({e for f in fs for e in f.edges}) + list({v for f in fs for v in f.verts})
            bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=co, plane_no=no)
        n = 0
        for f in bm.faces:
            c = f.calc_center_median()
            if not (front(f) and x0 < c.x < -x0 and z0 < c.z < z1):
                continue
            n += 1
            for loop in f.loops:
                p = loop.vert.co
                loop[uv].uv = (u0 + (p.x - x0) / W * (u1 - u0), 1 - (v0 + (z1 - p.z) / H * (v1 - v0)))
        if n < 4:
            raise SystemExit(f'{ob.name}: the print {rule["name"]} lies on {n} faces')
    bm.transform(mw.inverted())
    bm.to_mesh(me)
    bm.free()
