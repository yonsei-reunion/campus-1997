"""치마: 재단, 앉은 모양, 걷는 모양(통 하나와 제 뼈)"""
import math
import os

import bpy
from mathutils import Vector

from .kit import MADE, _smooth, colour_material, srgb_to_linear
from .legs import LEG, LEG_TOP
from .face import ATLAS_UV, BLANK_UV


# ---------- a skirt's cut ----------
# The pack's skirt is a bell: at its hem it stands 9 cm before the thighs and 7 cm behind them.  Its halves hang on
# the thighs, so on somebody sitting all of it turns forward with them: the front then floats those 9 cm over the lap
# and the back hangs under the knees, before the bench.  A denim skirt of 1997 falls nearly straight from the hips: the
# skirt is drawn in from the hip joints down to a hem that keeps `front` / `back` of ease off the thighs there and is
# `flare` wider a side than the hips, and let down to `hem` over the knee joint (the pack's hem is higher behind than
# in front).  Seated it lies on the thighs, its back between them and the seat.
# It also gets the trousers' coordinates (LEG), so the game draws it as denim: the side seams, the pockets, the wash on
# the front and the seat.  Its hem is `top` of a trouser leg's height (0 a trouser hem, 0.5 the knee, 1 the hip joint),
# so no knee is worn pale on it; `back_turn`: how much further round a leg the back of a half of the skirt goes than
# round itself.  Lengths in the source's units.
# `back` is all but nothing: seated, what the hem stands off the back of the thighs hangs under them, before the bench
# and into it.
# Inside (2026-12-09).  The hem was closed by a dark face, and the thighs above it taken out: under a hem that a knee
# lifts in a run there was a black wedge and no leg.  Now the skirt is open below: the thighs are carried on up to
# the hip joints (`thigh`: rows at that share of the way from the pack's open end to the joint, that wide of the
# end's outline - narrowing, as the cloth at the hips does not move with the thigh), the skirt's inner side is dark
# (`inside`: skirt_sit gives it that material) and a dark face lies across the skirt at the hips, looking down, so
# from below one sees legs going up into a shade (not the inside of the knit, with the ground through it).  What
# keeps a thigh inside the cloth is how the cloth moves: skirt_tube.
SKIRTS = {'denim': dict(hem=0.075, front=0.016, back=0.026, flare=0.008, top=0.60, back_turn=1.58, inside='#1d2536',
                    thigh=((0.45, 0.93), (0.635, 0.78), (1.0, 0.45)))}


def cut_skirt(ob, arm, C):
    me, mw = ob.data, ob.matrix_world.copy()
    inv = mw.inverted()
    names = [m.name if m else '' for m in me.materials]
    k = names.index('Skirt~new')
    sk, body = set(), set()
    for p in me.polygons:
        (sk if p.material_index == k else body).update(p.vertices)
    body -= sk
    head = lambda name: arm.matrix_world @ arm.data.bones[name].head_local
    zj = (head('UpperLeg.L').z + head('UpperLeg.R').z) / 2
    zk = (head('LowerLeg.L').z + head('LowerLeg.R').z) / 2
    co = {i: mw @ me.vertices[i].co for i in sk}
    zt = max(c.z for c in co.values())
    # the hem: the skirt's open edge below the hips
    edges = {}
    for p in me.polygons:
        if p.material_index == k:
            for e in p.edge_keys:
                edges[e] = edges.get(e, 0) + 1
    at_hem = {i for e, n in edges.items() if n == 1 for i in e if co[i].z < zj - 0.1}
    z_low = sum(co[i].z for i in at_hem) / len(at_hem)
    hem = zk + C['hem']
    ext = lambda cs: (max(abs(c.x) for c in cs), min(c.y for c in cs), max(c.y for c in cs))
    (x0, f0, b0), (x1, f1, b1) = ext([c for c in co.values() if abs(c.z - zj) < 0.035]), ext([co[i] for i in at_hem])
    # (the legs under the hem; behind, as far back as the thighs come anywhere over the hem's lower third)
    thigh = [c for c in (mw @ me.vertices[i].co for i in body) if abs(c.z - hem) < 0.045]
    hams = [c for c in (mw @ me.vertices[i].co for i in body) if hem - 0.02 < c.z < hem + (zj - hem) * 0.4]
    X1, F1, B1 = x0 + C['flare'], min(c.y for c in thigh) - C['front'], max(c.y for c in hams) + C['back']
    att = me.attributes.get(LEG) or me.attributes.new(LEG, 'FLOAT_VECTOR', 'POINT')
    legs = [0.0] * (3 * len(me.vertices))
    att.data.foreach_get('vector', legs)
    for i, c in co.items():
        t = 1.0 if i in at_hem else max(0.0, min(1.0, (zj - c.z) / (zj - z_low)))
        xa, fa, ba = x0 + (x1 - x0) * t, f0 + (f1 - f0) * t, b0 + (b1 - b0) * t
        xb, fb, bb = x0 + (X1 - x0) * t, f0 + (F1 - f0) * t, b0 + (B1 - b0) * t
        if t > 0:
            c.x *= xb / xa
            c.y = fb + (c.y - fa) / (ba - fa) * (bb - fb)
            c.z = zj - t * (zj - hem)
        # round a half of the skirt as round a trouser leg: the front and the side seam where a leg has them, the
        # back drawn out (the middle of the back a leg's back and inside), so each half has its pocket in its middle
        a = math.atan2(abs(c.x) / xb, -((c.y - fb) / (bb - fb) * 2 - 1))
        a = a if a < math.pi / 2 else math.pi / 2 + (a - math.pi / 2) * C['back_turn']
        v = C['top'] + (1 - C['top']) * (1 - t) if c.z <= zj else 1 + 0.2 * (c.z - zj) / max(zt - zj, 1e-4)
        legs[3 * i:3 * i + 3] = (0.5 + 0.5 * math.cos(a), 0.5 + 0.5 * math.sin(a), v / LEG_TOP)
        me.vertices[i].co = inv @ c
    att.data.foreach_set('vector', legs)
    # Each half is all its own thigh's below the hip joints.  The pack leaves a tenth of the middle of a half's back
    # to the other thigh and the hips: walking, that much of it stayed behind the thigh swinging back (3 cm at the
    # hem, more than the ease there), and the thigh came out through the cloth.
    own = {1: ob.vertex_groups['UpperLeg.L'], -1: ob.vertex_groups['UpperLeg.R']}
    lent = [g for g in (own[1], own[-1], ob.vertex_groups.get('Body')) if g]
    for i, c in co.items():
        if c.z >= zj or abs(c.x) < 1e-4:
            continue
        mine = own[1 if c.x > 0 else -1]
        ws = {g.group: g.weight for g in me.vertices[i].groups}
        back = sum(ws.get(g.index, 0.0) for g in lent if g is not mine)
        if back > 0:
            mine.add([i], ws.get(mine.index, 0.0) + back, 'REPLACE')
            for g in lent:
                if g is not mine and g.index in ws:
                    g.remove([i])
    me.update()
    # The two halves hang on a thigh each, but the points down the middle, front and back, were half one's and half
    # the other's: walking, the leg that swings back (or forward) came out through the cloth beside them.  So the
    # middle is slit from under the hip joints down, each side's points all its own thigh's, and the slit is closed
    # by a gusset: nothing wide standing, cloth drawn across from one thigh to the other as they part.
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(me)
    dl = bm.verts.layers.deform.verify()
    uvl = bm.loops.layers.uv.get(ATLAS_UV)
    world = lambda v: mw @ v.co
    is_mid = lambda v: abs(world(v).x) < 1e-4 and world(v).z < zj
    skirt_faces = [f for f in bm.faces if f.material_index == k]
    seam = sorted({e for f in skirt_faces for e in f.edges if all(is_mid(v) for v in e.verts)}, key=lambda e: e.index)
    cy = sum(c.y for c in co.values()) / len(co)
    bmesh.ops.split_edges(bm, edges=seam)
    gl, gr = ob.vertex_groups['UpperLeg.L'].index, ob.vertex_groups['UpperLeg.R'].index
    sides = {}                                             # (front or back, height) -> {side: the vertex}
    for v in bm.verts:
        if not is_mid(v) or not any(f.material_index == k for f in v.link_faces):
            continue
        xs = [f.calc_center_median().x for f in v.link_faces]
        if min(xs) < 0 < max(xs):                          # (the slit's upper end: still both sides')
            continue
        sd = 1 if (mw @ Vector((sum(xs) / len(xs), 0, 0))).x > 0 else -1
        own, other = (gl, gr) if sd > 0 else (gr, gl)
        w = v[dl].get(own, 0.0) + v[dl].get(other, 0.0)
        if other in v[dl]:
            del v[dl][other]
        v[dl][own] = w
        c = world(v)
        sides.setdefault((c.y > cy, round(c.z, 4)), {})[sd] = v
    for back in (False, True):
        col = sorted((z, d) for (b_, z), d in sides.items() if b_ == back and len(d) == 2)
        used = {v for _, d in col for v in d.values()}
        ends = [v for v in bm.verts if v not in used and abs(world(v).x) < 1e-4 and (world(v).y > cy) == back and col
                and col[-1][0] - 1e-3 < world(v).z < zj + 0.12 and any(f.material_index == k for f in v.link_faces)]
        made = []
        if col and ends:
            apex = min(ends, key=lambda v: world(v).z)
            made.append(bm.faces.new((apex, col[-1][1][1], col[-1][1][-1])))
        for (z0, lo), (z1, hi) in zip(col, col[1:]):
            made.append(bm.faces.new((lo[1], hi[1], hi[-1], lo[-1])))
        for f in made:
            f.material_index = k
            f.smooth = True
            if uvl is not None:
                for lp in f.loops:
                    lp[uvl].uv = BLANK_UV
    if C.get('inside'):
        if 'SkirtIn' not in MADE:
            MADE['SkirtIn'] = colour_material('SkirtIn~new', srgb_to_linear(C['inside']))
        me.materials.append(MADE['SkirtIn'])
        bm.verts.index_update()
        up = (inv.to_3x3() @ Vector((0, 0, 1))).normalized()
        k_in = len(me.materials) - 1
        gi = {ob.vertex_groups[n].index for n in ('UpperLeg.L', 'UpperLeg.R') if n in ob.vertex_groups}
        thighs = lambda v: sum(w for g, w in v[dl].items() if g in gi) > 0.5
        L = bm.verts.layers
        plain = [lay for coll in (L.float, L.int, L.float_vector, L.float_color, L.color) for lay in coll.values()]

        def twin(v, at=None):                               # (a point as v, with all it carries)
            n = bm.verts.new(v.co if at is None else at)
            for lay in plain:
                n[lay] = v[lay]
            for g, w in v[dl].items():
                n[dl][g] = w
            return n
        # The thighs: the pack's end open half way up, under its skirt.  Each is carried on up to the hip joint (its
        # end's outline, drawn toward the joint), so under a hem that a knee lifts there is a leg.
        ends = {1: [], -1: []}
        for e in bm.edges:
            if len(e.link_faces) == 1 and e.link_faces[0].material_index not in (k, k_in) \
                    and all(thighs(v) and hem < world(v).z < zj for v in e.verts):
                ends[1 if world(e.verts[0]).x + world(e.verts[1]).x > 0 else -1].append(e)
        for sd, es in ends.items():
            if not es:
                continue
            es.sort(key=lambda e: sorted(v.index for v in e.verts))
            ring = sorted({v for e in es for v in e.verts}, key=lambda v: v.index)
            c0 = sum((world(v) for v in ring), Vector()) / len(ring)
            j = head('UpperLeg.L' if sd > 0 else 'UpperLeg.R')
            row, edge_of = {v: v for v in ring}, [(e.verts[0], e.verts[1], e.link_faces[0]) for e in es]
            for t, wide in C['thigh']:
                c1, nxt = c0.lerp(j, t), {}
                for v in ring:
                    q = world(v)
                    nxt[v] = twin(v, inv @ Vector((c1.x + (q.x - c0.x) * wide, c1.y + (q.y - c0.y) * wide, c1.z + (q.z - c0.z) * wide)))
                for a, b, face in edge_of:
                    lp = {l.vert: l for l in face.loops}
                    order = (b, a) if lp[a].link_loop_next.vert is b else (a, b)
                    f = bm.faces.new((row[order[0]], row[order[1]], nxt[order[1]], nxt[order[0]]), face)
                    f.smooth = True
                    if uvl is not None:
                        for l, src in zip(f.loops, (order[0], order[1], order[1], order[0])):
                            l[uvl].uv = lp[src][uvl].uv
                row = nxt
        if os.environ.get('SO_SKIRT_MARK'):
            # debugging: the thighs inside the skirt, from 3 cm over the hem up, in green: a build to shoot in every
            # gait and look for green with cloth all round it (a thigh through the skirt)
            zc = hem + 0.03
            legs = [f for f in bm.faces if f.material_index not in (k, k_in) and all(thighs(v) for v in f.verts)]
            geom = list({e for f in legs for e in f.edges}) + list({v for f in legs for v in f.verts}) + legs
            bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=inv @ Vector((0, 0, zc)), plane_no=up)
            MADE['Mark'] = colour_material('Mark~new', (0.0, 1.0, 0.0, 1.0))
            me.materials.append(MADE['Mark'])
            for f in bm.faces:
                if f.material_index not in (k, k_in) and all(world(v).z > zc - 1e-4 and thighs(v) for v in f.verts):
                    f.material_index = len(me.materials) - 1
        # The dark face: across the skirt at the hips, looking down, on points of its own where the cloth's are (and
        # theirs to move), so over the thighs there is a shadow and not the inside of the knit with the ground
        # through it.
        seen, ring = set(), []
        for v in sorted({v for f in bm.faces if f.material_index == k for v in f.verts}, key=lambda v: v.index):
            q = world(v)
            at = (round(q.x, 4), round(q.y, 4), round(q.z, 4))
            if abs(q.z - zj) < 0.035 and at not in seen:
                seen.add(at)
                ring.append(v)
        mid = sum((world(v) for v in ring), Vector()) / len(ring)
        ring.sort(key=lambda v: (round(math.atan2(world(v).y - mid.y, world(v).x - mid.x), 3), v.index))
        new = [twin(v) for v in ring]
        c = twin(ring[0], inv @ mid)
        tot = {}
        for v in ring:
            for g, w in v[dl].items():
                tot[g] = tot.get(g, 0.0) + w / len(ring)
        c[dl].clear()
        for g, w in tot.items():
            c[dl][g] = w
        for a, b in zip(new, new[1:] + new[:1]):
            f = bm.faces.new((c, a, b))
            f.normal_update()
            if f.normal.dot(up) > 0:                     # (it looks down, out of the skirt)
                f.normal_flip()
            f.material_index = k_in
            f.smooth = True
            if uvl is not None:                          # (nothing of it on a face's cell of the atlas)
                for lp in f.loops:
                    lp[uvl].uv = BLANK_UV
    bm.to_mesh(me)
    bm.free()
    me.update()


# ---------- a skirt that sits ----------
# The pack weights its clothes round the hips to the thighs well above the hip joints (a knit's hem 7 - 13 cm up is
# still 0.3 - 0.7 a thigh's) and its skirt as two trouser legs (each half all its thigh's up to the joint). Walking that
# holds; sitting (clip 'sit': the thighs 88 degrees forward) swings all a thigh holds round the joint, so the front of
# the skirt there went up into the belly, turning the panel below it inside out (a hole from above), and the knit's hem
# behind went down and out through the skirt (a white patch on the back). So for a person in a skirt:
#  - the thighs' share eases out from SKIRT_FREE[0] below the hip joints to SKIRT_FREE[1] above, and goes to the other
#    bones the vertex has (else Body, which the thighs hang from): the waistband and the knit stay on the hips
#  - the skirt gets an inner side (its faces again, turned round, in the dark of cut_skirt `inside`), so a panel
#    the pose still turns over (at the hip crease, under the lap) and the inside seen under a lifted hem show cloth in
#    the shade and not what is behind it
SKIRT_FREE = (0.12, 0.0)          # metres (the game's scale) below, above the hip joints


def skirt_sit(arm, parts, s):
    import bmesh
    hz = sum((arm.matrix_world @ arm.data.bones['UpperLeg.' + side].head_local).z for side in 'LR') / 2
    lo, hi = hz - SKIRT_FREE[0] / s, hz + SKIRT_FREE[1] / s
    for ob in parts:
        me, mw = ob.data, ob.matrix_world
        legs = {g.index for g in ob.vertex_groups if g.name in ('UpperLeg.L', 'UpperLeg.R')}
        body = ob.vertex_groups.get('Body') or ob.vertex_groups.new(name='Body')
        for v in me.vertices:
            keep = 1 - _smooth(lo, hi, (mw @ v.co).z)
            ws = {g.group: g.weight for g in v.groups if g.weight > 0}
            free = sum(w for gi, w in ws.items() if gi in legs) * (1 - keep)
            if free < 1e-6:
                continue
            rest = {gi: w for gi, w in ws.items() if gi not in legs}
            tot = sum(rest.values())
            for gi in legs & ws.keys():
                ob.vertex_groups[gi].add([v.index], ws[gi] * keep, 'REPLACE')
            if tot > 1e-6:
                for gi, w in rest.items():
                    ob.vertex_groups[gi].add([v.index], w + free * w / tot, 'REPLACE')
            else:
                body.add([v.index], free, 'REPLACE')
        names = [m.name if m else '' for m in me.materials]
        if 'Skirt~new' not in names:
            continue
        bm = bmesh.new()
        bm.from_mesh(me)
        k = names.index('Skirt~new')
        dup = bmesh.ops.duplicate(bm, geom=[f for f in bm.faces if f.material_index == k])
        inner = [g for g in dup['geom'] if isinstance(g, bmesh.types.BMFace)]
        bmesh.ops.reverse_faces(bm, faces=inner)
        if 'SkirtIn~new' in names:                          # (the inside: in the shade, cut_skirt `inside`)
            uvl = bm.loops.layers.uv.get(ATLAS_UV)
            for f in inner:
                f.material_index = names.index('SkirtIn~new')
                if uvl is not None:
                    for lp in f.loops:
                        lp[uvl].uv = BLANK_UV
        bm.to_mesh(me)
        bm.free()


# ---------- a skirt that walks ----------
# Each half of the skirt all its own thigh's is a pair of shorts: walking, a half goes forward and back with its
# leg, the cloth lies round each thigh, and between the two the hem opens to the dark inside.  A straight skirt is one
# tube round both legs: the leg that is forward pushes its front out, the leg that is behind its back, and the cloth
# is drawn straight from one to the other.  No blend of the two thighs does that (the front must follow whichever
# is further forward, or a thigh comes through it), so the skirt gets four bones of its own, each where a thigh
# bone is and as it lies: Skirt.FL and Skirt.BL at the left thigh, Skirt.FR and Skirt.BR at the right.  The game
# sets them every frame (web/src/characters.js skirtTube; no clip moves them): each as its thigh, and turned on
# about the line through the hip joints, an F bone forward to where the thigh that is further forward is, a B bone
# back to where the one further back is (where an F bone lies now and how it turns: `The front` below).  Under the leg that leads, the front is that thigh's own (nothing comes
# through it), and its back stays behind with the other leg; and the other way round.
# Of a point's share of the thighs: its side's F bone's in front, its B bone's behind (`turn`: over that share of
# the depth, from the front, the one eases into the other: the side seams); and within
# `mid` of the middle (of the half width there) the two sides' bones share it, half and half on the middle line, so
# the cloth is one piece across the front and the back.  What skirt_sit gave to the hips stays theirs.
# The pack hangs the cloth between the thighs on the hips far below the joints (on the middle line 13 cm under them
# still half Body's, its neighbours in the row all their thigh's): when a knee comes up in a run that one point stays
# behind and the front shows a notch down the middle, as two panels. So a point within `mid` of the middle gets the
# thighs' share its row has outside it (`row`: up to that share of the half width, on its own side of the depth), taken
# from Body first.
# The front (2026-12-09).  An F bone at the hip joint turned the front about a point 13 cm under the waistband and
# 10 cm behind the cloth: with a knee up in a run the row under the hips went up past the row at the hips, which
# stays, and the front stood out from the hips as a shelf and bent down from there.  So an F bone lies down the front
# of the cloth over its thigh, from the waistband (its hinge) to the hem (its end: the bone <name>.tip, which the
# game reads the length from), and the game turns it about the hinge and draws it in along its length so that the
# hem is where the thigh carries it: the front is drawn straight from the waistband to the knee.  The front under
# the waistband, which skirt_sit left to the hips, hangs from the hinge too (`hang`: over that share of the depth
# from the front, easing out; full from that far under the waistband).
# The sides.  The cloth round the outer side of a thigh lies 1.5 cm off it.  Shared between the front and the back,
# with the thighs far apart (a run: 90 degrees) it was drawn in toward the joints (a point between two bones lies
# on their chord, not on the arc: the hem notched) and straight across the thigh's round, and the thigh came through
# it (the thighs were taken out for that, cut_skirt `under`, till now).  So it has bones of its own (`own`,
# `own_back`: from that share of the half width outward, in front and behind): the front share of it on a bone S
# as an F bone, the back share on a bone O where the thigh's is.  The game turns them with the front and the back
# while the thighs are little apart (a walk: one tube), and as their thigh alone when they are far apart
# (web/src/characters.js SKIRT_OWN; S turned back: as the thigh itself).  `turn` puts the column in front of the
# side seam all in front and the seam's a third: in a brisk walk, with an eighth of the back in it, that column
# stayed behind the thigh that leads and the thigh's front came through it over the hem; with half of the front
# in the seam's, the thigh behind came through at its back.
# The tube is then what a band drawn round both thighs is: on the leg that leads it lies on the front and the
# outer side, on the other on the back and the outer side, and straight between.
# The seat (2026-12-09).  Sitting, the back turns under the thighs with them, 88 degrees about the hip joints.  The
# cloth had no row between the hips' (at the joints, the hips' own) and the next, 13 cm under them: that one span
# was drawn from the seat's fullest point straight down and forward to under the thighs, and from the side the
# skirt came to a point behind.  So the back of the cloth - from the column behind the side seam (`seat`[3], a
# depth as `turn`'s) - is cut at two heights between them (`seat`: that far under the
# joints), and what is the back's of these rows (down to `seat`[2] under the joints) is on bones of its own, P for
# B and Q for O.  They lie under the hip joints at the height of the row below, and the game does not turn them:
# it moves each point of theirs as the point under it in that row is moved (web/src/characters.js skirtTube), so
# with the rows' shares, which go from none at the hips' row to all at the row below, they lie on the straight
# span as before the cut (turned about the joints as B they rose past each other with a thigh far back in a run,
# and the fold showed as a dark slit across the back pockets) - but by the thigh's turn forward only as far as
# SKIRT_SEAT there: sitting, the rows stay round the seat and the cloth turns under the thighs below them.
# The front's share is one value down each of the cloth's columns (and `own` too): by the depth of each row a
# column that crosses the turn - the side seam with its stitch - took a different share at each row and went zigzag.
SKIRT_TUBE = dict(turn=(0.30, 0.74), mid=0.30, row=0.75, hang=(0.05, 0.40, 0.06), own=(0.80, 0.86), own_back=(0.60, 0.76),
                  seat=(0.045, 0.09, 0.115, 0.62))
SKIRT_BONES = {('F', 1): 'Skirt.FL', ('F', -1): 'Skirt.FR', ('B', 1): 'Skirt.BL', ('B', -1): 'Skirt.BR',
               ('S', 1): 'Skirt.SL', ('S', -1): 'Skirt.SR', ('O', 1): 'Skirt.OL', ('O', -1): 'Skirt.OR',
               ('P', 1): 'Skirt.PL', ('P', -1): 'Skirt.PR', ('Q', 1): 'Skirt.QL', ('Q', -1): 'Skirt.QR'}


def skirt_tube(arm, ob):
    import bmesh
    T = SKIRT_TUBE
    me, mw = ob.data, ob.matrix_world
    names = [m.name if m else '' for m in me.materials]
    mats = {i for i, n in enumerate(names) if n in ('Skirt~new', 'SkirtIn~new')}
    z_j = sum((arm.matrix_world @ arm.data.bones['UpperLeg.' + sd].head_local).z for sd in 'LR') / 2
    vs = sorted({i for p in me.polygons if p.material_index in mats for i in p.vertices})
    co = {i: mw @ me.vertices[i].co for i in vs}
    # (the skirt's half width and its front and back by height, in 1 cm steps, each with its neighbours)
    rows = {}
    for c in co.values():
        rows.setdefault(round(c.z * 100), []).append(c)
    box = {}
    for k in rows:
        cs = [c for j in (k - 1, k, k + 1) for c in rows.get(j, ())]
        box[k] = (max(abs(c.x) for c in cs), min(c.y for c in cs), max(c.y for c in cs))
    # the front's hinge and its reach, each side: the cloth's front over the thigh, at the waistband and at the hem
    k_out = names.index('Skirt~new')
    outs = [co[i] for i in sorted({i for p in me.polygons if p.material_index == k_out for i in p.vertices})]
    cy = (min(c.y for c in outs) + max(c.y for c in outs)) / 2
    joint = {sd: arm.matrix_world @ arm.data.bones['UpperLeg.L' if sd > 0 else 'UpperLeg.R'].head_local for sd in (1, -1)}
    z_hem = min(c.z for c in outs)
    hinge = {}
    for sd, j in joint.items():
        col = [c for c in outs if abs(c.x - j.x) < 0.03 and c.y < cy]
        top = min((c for c in col if c.z > max(c.z for c in col) - 0.01), key=lambda c: c.y)
        low = min((c for c in col if c.z < z_hem + 0.01), key=lambda c: c.y)
        hinge[sd] = (Vector((j.x, top.y, top.z)), Vector((j.x, low.y, low.z)))
    z_w = sum(h[0].z for h in hinge.values()) / 2
    z_row = max(c.z for c in outs if c.z < z_j - T['seat'][2])         # (the first row under the seat's)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm.data.edit_bones
    ai = arm.matrix_world.inverted()
    for (fb, side), name in sorted(SKIRT_BONES.items(), key=lambda kv: kv[1]):
        leg = eb['UpperLeg.L' if side > 0 else 'UpperLeg.R']
        b = eb.new(name)
        if fb in 'FS':
            b.head, b.tail = ai @ hinge[side][0], ai @ hinge[side][1]
            b.align_roll(ai.to_3x3() @ Vector((0, -1, 0)))  # (its z out of the front, its x along the hip joints' line)
            tip = eb.new(name + '.tip')                     # (where it ends: the game reads its reach from this)
            tip.head, tip.tail, tip.roll = b.tail.copy(), b.tail + (b.tail - b.head) * 0.05, b.roll
            tip.parent, tip.use_connect, tip.use_deform = b, False, False
        else:
            b.head, b.tail, b.roll = leg.head.copy(), leg.tail.copy(), leg.roll
            if fb in 'PQ':                                  # (under the joint, at the row the seat's rows end over)
                drop = ai.to_3x3() @ Vector((0, 0, z_row - joint[side].z))
                b.head, b.tail = b.head + drop, b.tail + drop
        b.parent = leg.parent
        b.use_connect = False
        b.use_deform = True
    bpy.ops.object.mode_set(mode='OBJECT')
    gl, gr = ob.vertex_groups['UpperLeg.L'], ob.vertex_groups['UpperLeg.R']
    gs = {k: ob.vertex_groups.get(n) or ob.vertex_groups.new(name=n) for k, n in SKIRT_BONES.items()}
    # (the middle line: the thighs' share of its row)
    legs = (gl.index, gr.index)
    share = {i: sum(g.weight for g in me.vertices[i].groups if g.group in legs) for i in vs}
    body = ob.vertex_groups.get('Body')
    for i in vs:
        c, k = co[i], round(co[i].z * 100)
        wide, front, back = box[k]
        if abs(c.x) >= T['mid'] * wide:
            continue
        fore = c.y < (front + back) / 2
        near = [share[j] for j in vs if abs(round(co[j].z * 100) - k) <= 1 and T['mid'] * wide <= abs(co[j].x) <= T['row'] * wide
                and (co[j].y < (front + back) / 2) == fore]
        more = (sum(near) / len(near) if near else 0.0) - share[i]
        if more < 1e-3:
            continue
        ws = {g.group: g.weight for g in me.vertices[i].groups if g.group not in legs and g.weight > 0}
        took = 0.0
        if body is not None and body.index in ws:           # (from Body first, then from the others alike)
            took = min(more, ws[body.index])
            body.add([i], ws.pop(body.index) - took, 'REPLACE')
        rest = sum(ws.values())
        if more - took > 1e-6 and rest > 1e-6:
            f = min(1.0, (more - took) / rest)
            for gi, w in ws.items():
                ob.vertex_groups[gi].add([i], w * (1 - f), 'REPLACE')
            took += rest * f
        for g in (gl, gr):
            g.add([i], (share[i] + took) / 2, 'REPLACE')
    # the seat's rows: the back of the cloth is cut at two heights between the hips' row and the next (13 cm under
    # the joints), their shares those of the edges they are cut on (so after the middle line has its row's share: cut
    # before, a point on an edge to the middle line had half its neighbours' share, stayed behind them with a
    # thigh far back in a run, and the cloth folded over there, its inside showing as a dark slit)
    bm = bmesh.new()
    bm.from_mesh(me)
    up = (mw.to_3x3().transposed() @ Vector((0, 0, 1))).normalized()
    z_r = max(c.z for c in co.values() if c.z < z_j - T['seat'][2])

    def box_at(z):                # (the cloth's box at a height between the hips' row and the next)
        t = min(max((z_j - z) / (z_j - z_r), 0.0), 1.0)
        return tuple(a + (b - a) * t for a, b in zip(box[round(z_j * 100)], box[round(z_r * 100)]))

    def behind(f):                # (the back alone, from the column behind the side seam: a point of these rows with
        for v in f.verts:         # a share of the front - on a bone that turns, not one that moves - stood off the
            c = mw @ v.co         # straight edge it was cut on: lumps in the front's shade, a bump at the hip's side)
            wide, front, back = box_at(c.z)
            if (c.y - front) / max(back - front, 1e-4) < T['seat'][3]:
                return False
        return True
    inv = mw.inverted()
    for d in T['seat'][:2]:
        faces = [f for f in bm.faces if f.material_index in mats and behind(f)]
        geom = faces + list({e for f in faces for e in f.edges}) + list({v for f in faces for v in f.verts})
        bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=inv @ Vector((0, 0, z_j - d)), plane_no=up,
                               clear_inner=False, clear_outer=False)
    bm.to_mesh(me)
    bm.free()
    me.update()
    vs = sorted({i for p in me.polygons if p.material_index in mats for i in p.vertices})
    co = {i: mw @ me.vertices[i].co for i in vs}
    rows = {}
    for c in co.values():
        rows.setdefault(round(c.z * 100), []).append(c)
    box = {}
    for k in rows:
        cs = [c for j in (k - 1, k, k + 1) for c in rows.get(j, ())]
        box[k] = (max(abs(c.x) for c in cs), min(c.y for c in cs), max(c.y for c in cs))
    for d in T['seat'][:2]:       # (the seat's rows are of the back alone: their box is the whole cloth's at that height)
        box[round((z_j - d) * 100)] = box_at(z_j - d)
    share = {i: sum(g.weight for g in me.vertices[i].groups if g.group in legs) for i in vs}
    skirt_gs = {g.index for g in gs.values()}
    depth = {i: (c.y - box[round(c.z * 100)][1]) / max(box[round(c.z * 100)][2] - box[round(c.z * 100)][1], 1e-4) for i, c in co.items()}
    fronts = {i: 1 - _smooth(T['turn'][0], T['turn'][1], t) for i, t in depth.items()}
    # (how much of a point is its own thigh's: the cloth round the outer side of a thigh)
    owns = {i: _smooth(*T['own' if depth[i] < 0.5 else 'own_back'], abs(c.x) / max(box[round(c.z * 100)][0], 1e-4)) for i, c in co.items()}
    # the front's share is one value down each of the cloth's columns (the mean of the rows that are the thighs'):
    # a column that crosses the turn - the side seam with its stitch - took a different share at each row, and went
    # zigzag when the front and the back parted
    col = {i: i for i in vs}

    def top(i):
        while col[i] != i:
            col[i] = col[col[i]]
            i = col[i]
        return i
    at = {}
    for i in vs:
        j = at.setdefault(tuple(round(v, 4) for v in co[i]), i)
        col[top(i)] = top(j)
    for e in me.edges:
        i, j = e.vertices
        if i in co and j in co and share[i] > 0.2 and share[j] > 0.2 and abs(co[i].z - co[j].z) > 3.5 * math.hypot(co[i].x - co[j].x, co[i].y - co[j].y):
            col[top(i)] = top(j)
    cols = {}
    for i in vs:
        if share[i] > 0.2:
            cols.setdefault(top(i), []).append(i)
    for members in cols.values():
        full = [i for i in members if share[i] > 0.9] or members        # (the seat's rows take the column's, not give)
        for field in (fronts, owns):
            mean = sum(field[i] for i in full) / len(full)
            for i in members:
                field[i] = mean
    # (the seat's rows: the shares of the point under them on the next row. The cloth flares over the hips, so its
    # edges up there are no column's by their slope, and a point of the side seam took a share of its own)
    under = {}
    for e in me.edges:
        i, j = sorted(e.vertices, key=lambda k: co[k].z if k in co else 0.0)
        if i in co and j in co and co[j].z - co[i].z > 5e-3:
            under.setdefault(j, []).append(i)
    for i in sorted((i for i in vs if any(abs(co[i].z - (z_j - d)) < 2e-3 for d in T['seat'][:2])), key=lambda i: co[i].z):
        if i in under:
            j = min(under[i], key=lambda j: math.hypot(co[j].x - co[i].x, co[j].y - co[i].y) / (co[i].z - co[j].z))
            fronts[i], owns[i] = fronts[j], owns[j]
    for i, c in co.items():
        ws = {g.group: g.weight for g in me.vertices[i].groups if g.weight > 0 and g.group not in skirt_gs}
        tot = ws.get(gl.index, 0.0) + ws.get(gr.index, 0.0)
        wide, front, back = box[round(c.z * 100)]
        t, f = depth[i], fronts[i]
        # (the front under the waistband, the hips' so far: the F bones' too, as it hangs from their hinge)
        hang = (1 - _smooth(T['hang'][0], T['hang'][1], t)) * _smooth(0.0, T['hang'][2], z_w - c.z) * (1 - tot)
        if tot < 1e-6 and hang < 1e-6:
            continue
        left = 0.5 + 0.5 * math.copysign(_smooth(0.0, T['mid'], abs(c.x) / max(wide, 1e-4)), c.x)
        for gi, w in ws.items():
            if gi in legs:
                ob.vertex_groups[gi].remove([i])
            elif hang > 1e-6:
                ob.vertex_groups[gi].add([i], w * (1 - hang / (1 - tot)), 'REPLACE')
        own, mine = owns[i], 1 if c.x > 0 else -1
        seat = c.z > z_j - T['seat'][2]                     # (the seat: its back on the bones P and Q)
        for (fb, side), g in gs.items():
            if fb == 'S':                                   # (the front of the cloth round its own thigh)
                w = (tot * f + hang) * own if side == mine else 0.0
            elif fb in 'OQ':                                # (and its back: a bone where the thigh's is)
                w = tot * (1 - f) * own if side == mine and seat == (fb == 'Q') else 0.0
            elif fb == 'F':
                w = (tot * f + hang) * (1 - own) * (left if side > 0 else 1 - left)
            else:
                w = tot * (1 - f) * (1 - own) * (left if side > 0 else 1 - left) if seat == (fb == 'P') else 0.0
            if w > 1e-5:
                g.add([i], w, 'REPLACE')
    me.update()
