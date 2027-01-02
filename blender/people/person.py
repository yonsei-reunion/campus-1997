"""한 사람을 짓는다: 옷 · 몸 · 머리를 모아 다듬고, 그늘(occlude)을 굽고, GLB 로 낸다"""
import json
import math

import bpy
from mathutils import Matrix, Vector

import faces as faces_mod             # (the module, inside functions that have a list of faces)
from .table import HEIGHT, SRC, TOP, mesh_name
from .kit import _smooth, clear_anim, import_outfit, recolour, scale_rig, tidy_materials
from .body import (
    ARM_THICK, HOLD, WAS, bend_joints, even_arms, hold_collar, relax_fingers, round_bust, shape_body, shoulder_caps,
    shoulder_line)
from .tops import ease_sleeves, fit_of, hang_top, lap_hem, lay_collar, long_sleeves, loosen, paint, print_map
from .legs import CUTS, LEG, SOLE, TROUSERS, cut_trousers, lift_shoes, platform_shoes
from .skirts import SKIRTS, cut_skirt, skirt_sit, skirt_tube
from .face import EAR_SHADE, head_chin_round, head_throat, neck_side, underjaw
from .head import atlas_layer, head_1997
from .neck import BARE, ROUND, neck_bib, neck_cut, neck_seam


def build_person(pid, spec):
    rig = spec['rig']
    s = HEIGHT[rig] / TOP[rig]
    arm = None
    parts = []
    loaded = {}
    for part in ('body', 'head', 'legs', 'feet'):
        outfit = spec['parts'][part]
        if outfit not in loaded:
            loaded[outfit] = import_outfit(rig, outfit)
        objs = loaded[outfit]
        want = mesh_name(rig, outfit, part)
        ob = next((o for o in objs if o.type == 'MESH' and o.name.split('.')[0] == want), None)
        if ob is None:
            raise SystemExit(f'{pid}: no mesh {want} in {outfit}{SRC[rig][1]}')
        if arm is None:
            arm = next(o for o in objs if o.type == 'ARMATURE')
        mw = ob.matrix_world.copy()
        ob.parent = arm
        ob.matrix_world = mw
        for m in ob.modifiers:
            if m.type == 'ARMATURE':
                m.object = arm
        if part == 'head':
            ob = head_1997(pid, ob, parts[0], arm, spec)
        if part == 'body' and rig == 'women':
            round_bust(ob, arm, spec.get('bust', 1.0))
        if part == 'feet' and spec.get('platform'):
            platform_shoes(ob)
        if part in spec.get('paint', {}):
            paint(ob, spec['paint'][part], arm, bib=rig == 'umc')
        if part in spec.get('prints', {}):
            print_map(ob, spec['prints'][part])
        recolour(ob, part, spec['colors'])
        # (the neck is the head's, the waist the body's and the legs'; a person's own `neck`: how much of the
        # rig's widening of it, for a narrow jaw over which the neck stood as wide as the face)
        shape_body(ob, arm, rig, spec.get('neck', 1.0), spec.get('trunk', 1.0))
        if part == 'head':
            head_throat(ob, rig)
            head_chin_round(ob, spec.get('face', {}))
        loosen(ob, part, outfit, arm, spec.get('roomy'))
        if part == 'body' and rig == 'umc':
            lay_collar(ob, outfit, arm)
        if part == 'body' and spec.get('sleeves'):
            long_sleeves(ob, arm, **spec['sleeves'])
        elif part == 'body' and rig == 'umc':
            even_arms(ob, arm)
        if part == 'body':
            hold_collar(ob, arm, HOLD[rig])
        atlas_layer(ob)
        ob.name = f'{pid}-{part}'
        parts.append(ob)
    body, head = parts[0], parts[1]
    if rig == 'umc':
        bared = [r['neck'] for r in spec.get('paint', {}).get('body', ()) if r.get('neck') and r['to'] == 'Skin']
        if bared:
            neck_bib(head, body, arm, bared[0]['ring'], bared[0]['drop'], bared[0]['lobe'])
    for name in (BARE, ROUND):
        if body.vertex_groups.get(name):
            body.vertex_groups.remove(body.vertex_groups[name])
    if spec.get('skirt'):
        cut_skirt(next(o for o in parts if o.name.endswith('-legs')), arm, SKIRTS[spec['skirt']])
    if any(m and m.name == 'Skirt~new' for o in parts for m in o.data.materials):         # (recolour's names)
        skirt_sit(arm, [o for o in parts if o.name.endswith(('-body', '-legs'))], s)
    if spec.get('skirt'):
        skirt_tube(arm, next(o for o in parts if o.name.endswith('-legs')))
    keep = set(parts) | {arm}
    for o in list(bpy.data.objects):
        if o not in keep:
            bpy.data.objects.remove(o, do_unlink=True)
    clear_anim(arm)
    relax_fingers(arm, parts, rig, s, spec.get('thick') or ARM_THICK.get((rig, spec['parts']['body'])))
    shoulder_line([o for o in parts if o.name.endswith(('-body', '-head'))], arm, rig, s, spec.get('shoulders'))
    lift = lift_shoes(next(o for o in parts if o.name.endswith('-feet')), arm, SOLE[pid] / s, bool(spec.get('platform'))) if pid in SOLE else 0.0
    arm['lift'] = round(lift * s, 4)
    cut = spec.get('cut') or TROUSERS.get(spec['parts']['legs'])
    if cut:
        cut_trousers(next(o for o in parts if o.name.endswith('-legs')), arm, dict(CUTS[rig][cut], floor=CUTS[rig][cut]['floor'] - lift))
    fit = fit_of(spec)
    if fit:
        ease_sleeves(body, arm, fit)
        hang_top(body, next(o for o in parts if o.name.endswith('-legs')), arm, fit)
    if rig == 'women' and (fit or spec['parts']['body'] == 'Suit' and spec['parts']['legs'] != 'Suit'):
        # (a top let out from the waist, too: its hem stands off what is under it)
        up = lap_hem(body, next(o for o in parts if o.name.endswith('-legs')), arm, .02 / s)
        if up:
            print(f"{pid}: the trousers' top drawn up {up * s * 100:.1f} cm inside the hem")
    if spec.get('cap', True):
        n, far = shoulder_caps([o for o in parts if o.name.endswith(('-body', '-head'))], arm, rig)
        print(f"{pid}: the shoulders' caps hold {n} points, the T pose moved up to {far * s * 100:.1f} cm")
    for a in list(bpy.data.actions):
        bpy.data.actions.remove(a)
    return finish_person(pid, arm, parts, s, 'rig-' + rig, bool(spec.get('face', {}).get('glasses')), spec.get('face', {}))


OCC = '_OCC'                  # the vertex attribute of the shade below (glTF: a custom attribute)
OCC_FAR = 0.28                # metres: what is further away shades nothing
OCC_RAYS = 24


def occlude(mesh, scale=1.0):
    """How much of the sky each vertex sees past the rest of the person (the hair over the brow and the neck, the chin
    over the throat, sleeves, hems, the legs beside each other): 0 open, 1 shut in, kept on the vertices for the game
    to shade by (web/src/characters.js).  Rays over the hemisphere of the vertex's normal in the rest pose, a hit
    counting less the further off it is; the glasses shade nothing (not everybody wears theirs), and neither does one
    leg the other: side by side at rest, they part at every stride, and the shade between them would stay on the
    inside of the thighs as a dark streak."""
    from mathutils.bvhtree import BVHTree
    me = mesh.data
    glass = {i for i, m in enumerate(me.materials) if m and m.name.split('~')[0] == 'Glasses'}
    # which leg a vertex belongs to (1 the left, 2 the right, 0 neither: a skirt hangs from both)
    names = {g.index: g.name for g in mesh.vertex_groups}
    leg = []
    for v in me.vertices:
        w = [0.0, 0.0]
        for g in v.groups:
            n = names.get(g.group, '')
            if n.startswith(('UpperLeg.', 'LowerLeg.', 'Knee.', 'Foot.')):
                w[n.endswith('R')] += g.weight
        leg.append(1 if w[0] > 0.6 else 2 if w[1] > 0.6 else 0)
    # (the shoulders are shaped as they stand with the arms down, shoulder_line: taken back to this pose, what the
    # arm holds and what the trunk holds of a sleeve's seam lie through each other, and the shade of that stayed on
    # the seam as a dark band.  The shade is that of the shape before: `scale`, what the mesh was scaled by since)
    was = me.attributes.get(WAS)
    cos = [v.co + Vector(was.data[v.index].vector) * scale if was else v.co.copy() for v in me.vertices]
    polys = [p for p in me.polygons if p.material_index not in glass]
    side = [max(leg[v] for v in p.vertices) if len({leg[v] for v in p.vertices} - {0}) < 2 else 0 for p in polys]
    trees = {0: BVHTree.FromPolygons(cos, [tuple(p.vertices) for p in polys])}
    for k in (1, 2):                              # (what a vertex of the left leg sees: everything but the right leg)
        trees[k] = BVHTree.FromPolygons(cos, [tuple(p.vertices) for p, sd in zip(polys, side) if sd != 3 - k])
    dirs = []
    for i in range(OCC_RAYS):                # cosine-weighted, on a spiral
        u = (i + 0.5) / OCC_RAYS
        r, th = math.sqrt(u), i * 2.399963
        dirs.append((r * math.cos(th), r * math.sin(th), math.sqrt(1 - u)))
    att = me.attributes.get(OCC) or me.attributes.new(OCC, 'FLOAT', 'POINT')
    normals = [v.normal.copy() for v in me.vertices]
    vals = []
    for i, v in enumerate(me.vertices):
        n = normals[i]
        t = (Vector((0, 0, 1)) if abs(n.z) < 0.9 else Vector((1, 0, 0))).cross(n).normalized()
        b = n.cross(t)
        spin = (i * 0.61803 % 1) * 2 * math.pi
        cs, sn = math.cos(spin), math.sin(spin)
        o = cos[i] + n * 0.004
        shut = 0.0
        for x, y, z in dirs:
            d = n * z + t * (x * cs - y * sn) + b * (x * sn + y * cs)
            hit = trees[leg[i]].ray_cast(o, d, OCC_FAR)
            if hit[0] is not None:
                shut += 1 - hit[3] / OCC_FAR
        vals.append(min(1.0, shut / OCC_RAYS * 1.5))
    more = me.attributes.get(EAR_SHADE)                  # (the ears' hollows: head_ears)
    if more:
        vals = [min(1.0, v + more.data[i].value) for i, v in enumerate(vals)]
        me.attributes.remove(more)
        att = me.attributes.get(OCC)
    att.data.foreach_set('value', vals)
    if was:
        me.attributes.remove(was)


THIN = (0.006, 0.018)        # metres: skin this thin lets the sun behind it through, this thick none of it
THIN_HEAD = 0.27             # (only the head's: so far down from the top of the hair)


def thin_skin(mesh):
    """How thin the head's skin is (an ear; the nose a little): for the game, which lets the sun behind such skin shine
    through it red (web/src/characters.js SKIN_SUN).  A ray from each point of the skin into the head, to where it comes
    out again; kept in the attribute LEG as (0, 0, thin): a trouser leg's coordinates never have both of the first
    two 0, so the game tells them apart."""
    from mathutils.bvhtree import BVHTree
    me = mesh.data
    skin = {i for i, m in enumerate(me.materials) if m and m.name.split('.')[0] == 'Skin'}
    polys = [p for p in me.polygons if p.material_index in skin]
    tree = BVHTree.FromPolygons([v.co for v in me.vertices], [tuple(p.vertices) for p in polys])
    z0 = max(v.co.z for v in me.vertices) - THIN_HEAD
    thin = {}
    for i in {i for p in polys for i in p.vertices}:
        v = me.vertices[i]
        if v.co.z < z0:
            continue
        hit = tree.ray_cast(v.co - v.normal * 0.0008, -v.normal, 0.03)
        if hit[0] is not None and hit[1].dot(v.normal) < 0:           # (out through skin that looks the other way)
            thin[i] = 1 - _smooth(THIN[0], THIN[1], hit[3] + 0.0008)
    near = {}
    for e in me.edges:
        a, b = e.vertices
        if a in thin or b in thin:
            near.setdefault(a, []).append(b)
            near.setdefault(b, []).append(a)
    eased = {i: (thin.get(i, 0.0) + sum(thin.get(j, 0.0) for j in js) / len(js)) / 2 for i, js in near.items()}
    att = me.attributes.get(LEG) or me.attributes.new(LEG, 'FLOAT_VECTOR', 'POINT')
    for i, t in eased.items():
        if t > 0.02 and not any(att.data[i].vector):
            att.data[i].vector = (0.0, 0.0, t)


def weld_skin(mesh):
    """The parts are the pack's modules: where skin runs from one into the next (the neck into a low neckline, a wrist
    into a hand), each ends in a rim of its own.  Lit by its own faces alone, each rim shades a little differently, and
    the join shows as a line: the points the rims of skin share are made one.  (The head's neck has been subdivided,
    so it shares only some of its rim's points with the body's: a faint line stays there.)"""
    import bmesh
    me = mesh.data
    skin = {i for i, m in enumerate(me.materials) if m and m.name.split('~')[0].split('.')[0] == 'Skin'}
    bm = bmesh.new()
    bm.from_mesh(me)
    rim = [v for v in bm.verts if v.is_boundary and v.link_faces and all(f.material_index in skin for f in v.link_faces)]
    bmesh.ops.remove_doubles(bm, verts=rim, dist=0.0008)
    bm.to_mesh(me)
    bm.free()


def finish_person(pid, arm, parts, s, rig, glasses, face):
    tidy_materials()
    cut = None
    head = next((o for o in parts if o.name.endswith('-head')), None)
    line = tuple(head['jaw_line']) if head is not None and 'jaw_line' in head else None
    if rig == 'rig-women':
        cut = neck_cut(next(o for o in parts if o.name.endswith('-head')), next(o for o in parts if o.name.endswith('-body')), arm)
    # one mesh, smooth shaded, scale baked in
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    mesh = bpy.context.view_layer.objects.active
    for m in list(mesh.modifiers):
        if m.type != 'ARMATURE':
            mesh.modifiers.remove(m)
    me = mesh.data
    weld_skin(mesh)
    if cut is not None:
        neck_seam(mesh, arm, cut)
    underjaw(mesh, face, line, cut)
    neck_side(mesh, arm, face.get('neck_side'))
    atlas_layer(mesh)
    for a in list(me.color_attributes):
        me.color_attributes.remove(a)
    for a in list(me.attributes):
        if a.name in ('sharp_face', 'sharp_edge'):
            me.attributes.remove(a)
    if me.has_custom_normals:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    me.shade_smooth()
    # bake the object transforms, then the scale
    for o in (arm, mesh):
        if any(abs(v) > 1e-6 for v in o.location) or any(abs(v) > 1e-6 for v in o.rotation_euler) or any(abs(v - 1) > 1e-6 for v in o.scale):
            raise SystemExit(f'{pid}: {o.name} is not at the origin')
    me.transform(Matrix.Scale(s, 4))
    scale_rig(arm, s)
    bend_joints(mesh, arm)
    occlude(mesh, s)
    thin_skin(mesh)
    mesh.name = me.name = pid + '-mesh'
    arm.name = pid
    arm.data.name = pid
    arm['rig'] = rig
    arm['glasses'] = int(glasses)          # whether the person wears the pair as the model is
    # (what the game's shader needs of the mouth to move it: faces.py mouth_frame; and how the eyes narrow in a smile)
    arm['face'] = json.dumps(faces_mod.mouth_frame(rig[4:], face, s) + [face.get('eye_smile', 1.0)])
    return [arm, mesh]
