"""머리 하나를 맞춤: 얼굴 · 머리카락을 차례로 만들고 얼굴 그림(faces.py)의 자리를 정함, 안경"""
import math

import bpy
from mathutils import Vector

import faces
from faces import FACE
import faces as faces_mod             # (the module, inside functions that have a list of faces)
from .table import HAIR, PEOPLE, SKIN
from .kit import colour_material, hex_fade, hex_mix, srgb_to_linear
from .legs import LEG
from .face import (
    ATLAS_UV, BLANK_UV, EAR_UV, eye_line, glasses_line, head_cheek, head_chin, head_clean, head_ears, head_face,
    head_jaw, head_jawline, head_nose, head_oval, head_profile, head_skull, head_soften)
from .hair import FADE, HAIR_RN, HAIR_STYLES, HeadSurface, PART_COLORS, cut_level, hair_grow, hair_locks, head_trim


# ---------- 1997 heads: a softened face, calm features, hair grown here ----------
# The packs' heads are the same face under clumped anime hair (a pony tail and a beard among the men), with block
# eyes under scowling brows and no mouth.  Each person takes the pack's one head with a whole skull (men: Worker,
# women: Adventurer), which is softened (one level of subdivision), loses the doll's eyes and brows, and gets
#   - eyes, brows and a mouth drawn in a few lines: the front of the face is laid on the person's cell of the atlas
#     faces.png (face_map; the drawing and its lengths: faces.py), the rest of the person on the atlas' blank cell,
#   - the relief of the eyes and the mouth: two finer sheets let into the face, moved in depth by the drawing's own
#     curves (head_face; faces.py FORMS: the sockets, the lids over the ball, the lips), and the nose (head_nose),
#   - glasses, thin metal rims a centimetre off the eyes (everybody has a pair; the game shows it or not),
#   - hair as a shell around the skull: columns run from the crown down to a hem whose height is given by azimuth
#     (HAIR_STYLES), lie `vol` off the scalp and hang free below it; the hanging part has an inner side.  The strands
#     themselves, their gloss and their ends at the hem are the game's to draw (TIP_FAR below).
# Lengths are in the source's units (men x 0.93, women x 0.90 in the game), heights `dz` from the brow line.
# Everything is skinned to the bone Head (long hair shares its ends with Neck and Chest: hair_follow), so bags.js,
# which reads the build off the vertices of the other bones, and the clips see the same body as before.
# The materials are named Skin, Hair, Glasses (Band, Bridge, HairFade, HairFade2): web/src/characters.js crowdLook
# recolours them by these names and leaves the glasses out by 'Glasses'.
def atlas_layer(ob):
    """The UV layer into faces.png alone on the mesh; made (all of it on the blank cell) where there is none."""
    me = ob.data
    for layer in [l for l in me.uv_layers if l.name != ATLAS_UV]:
        me.uv_layers.remove(layer)
    if not me.uv_layers:
        layer = me.uv_layers.new(name=ATLAS_UV)
        for d in layer.data:
            d.uv = BLANK_UV
    return me.uv_layers[ATLAS_UV]


def face_map(head, surf, L, face, rig, cell):
    """The front of the face on the person's cell of the atlas (faces.py draws it there): seen from the front, x and
    the height over the eye line.  Faces of the mesh that are not skin, look away, lie behind the front of the ears or
    reach out of the cell's frame stay on the blank cell.  The drawing has the mouth and the nose at heights measured
    once on these heads: checked here."""
    f = FACE[rig]
    ez0 = eye_line(L, face)
    nz = L['nose'][0].z
    z, last = nz - 0.03, None
    while z > nz - 0.14:                                   # down the profile to where it turns back under the chin
        p = surf.front(0, z)[0]
        if p is None or (last is not None and p.y > last + 0.004):
            break
        last = p.y
        z -= 0.002
    # (the heights were measured on heads with a chin of `chin0`; a person's own is longer or shorter under the mouth)
    z = nz - (nz - z) / (face.get('chin', 1.0) * f['chin'] / f['chin0'])
    mz = z + (nz - z) * 0.53                               # the mouth: between the nose and the chin
    if abs(mz - ez0 - f['mouth_dz']) > 0.002 or abs(nz - ez0 - f['nose_dz']) > 0.002:
        raise SystemExit(f'{head.name}: the mouth is {mz - ez0:.4f}, the nose {nz - ez0:.4f} under the eyes; faces.py '
                         f'draws them at {f["mouth_dz"]}, {f["nose_dz"]}')
    me = head.data
    mw = head.matrix_world
    rot = mw.to_3x3()
    layer = atlas_layer(head)
    skin = {i for i, m in enumerate(me.materials) if m and m.name.split('.')[0] == 'Skin'}
    front = min(b[0].y for b in L.get('ears_was', L['ears'])) - 0.004
    n = 0
    for poly in me.polygons:
        pts = [mw @ me.vertices[v].co for v in poly.vertices]
        on = (poly.material_index in skin and (rot @ poly.normal).y < -0.05
              and all(p.y < front and faces.in_frame(p.x, p.z - ez0) for p in pts))
        n += on
        for li, p in zip(poly.loop_indices, pts):
            if on:
                u, v = faces.uv(cell, p.x, p.z - ez0)
                layer.data[li].uv = (u, 1 - v)
            else:
                layer.data[li].uv = BLANK_UV
    # the ears' faces on their picture (head_ears)
    ear = [me.attributes.get(k) for k in EAR_UV]
    if all(ear):
        on, lu, lv = ([d.value for d in a.data] for a in ear)
        for poly in me.polygons:
            if all(on[v] > 0.5 for v in poly.vertices):
                for li, v in zip(poly.loop_indices, poly.vertices):
                    a, b = faces.ear_uv(lu[v], lv[v])
                    layer.data[li].uv = (a, 1 - b)
    for a in ear:
        if a:
            me.attributes.remove(me.attributes.get(a.name))
    if n < 60:
        raise SystemExit(f'{head.name}: only {n} faces of the mesh lie on the drawn face')


TEMPLE = dict(n=6, off=(0.0025, 0.0))   # the glasses' arms: so many pieces, so far off the skin (m) by the rim and


#                                       by the ear (there under the hair, which lies close where it is tied back)


def face_glasses(surf, L, rig, face, sunk=0.0):
    """Round-cornered rims a centimetre off the eyes, a bridge, and temples back to the ears: (points, faces).  The
    frame and the rims' thickness are faces.py's, which draws the same glasses for the game to show from further off.
    sunk: how far the eyes lie in their sockets (head_face; negative): the rims stand off the smooth face as before."""
    pts, faces = [], []
    ez = glasses_line(L)
    ear = max(L['ears'], key=lambda box: box[1].x)
    _, ex, W, H = faces_mod.rim_frame(rig, face)
    T, N = faces_mod.RIM_T, 16
    for box in L['eyes']:
        sx = 1 if box[0].x + box[1].x > 0 else -1
        y = surf.front(sx * ex, ez)[0].y - 0.011 - sunk
        base = len(pts)
        for q in range(N):
            w = 2 * math.pi * q / N
            cx, cz = math.cos(w), math.sin(w)
            k = (abs(cx) ** 2.6 + abs(cz) ** 2.6) ** (-1 / 2.6)          # a rounded rectangle
            for r in (1.0, 1.0 + T / H):
                x = ex + W * k * cx * r
                pts.append(Vector((sx * x, y + 0.10 * max(0.0, x - ex), ez + H * k * cz * r)))
        for q in range(N):
            a, b = base + 2 * q, base + 2 * ((q + 1) % N)
            faces.append((a, b, b + 1, a + 1) if sx > 0 else (a, a + 1, b + 1, b))
        # the temple, from the rim's outer top corner to over the ear: in TEMPLE pieces, each point pushed out to
        # `off` over the head's side where the straight line lies in the flesh (the temple of a head is wider than
        # that line: the arm vanished a finger's width behind the rim)
        x0, x1 = ex + W * 1.02, ear[0].x + 0.006
        y0, y1 = y + 0.10 * W, (ear[0].y + ear[1].y) / 2
        z0 = ez + H * 0.45
        line = []
        for q in range(TEMPLE['n'] + 1):
            t = q / TEMPLE['n']
            line.append([x0 + (x1 + 0.004 - x0) * t, y0 + (y1 - y0) * t, z0 + 0.006 * t])
        for q, p in enumerate(line[1:-1], 1):
            off = TEMPLE['off'][0] + (TEMPLE['off'][1] - TEMPLE['off'][0]) * q / TEMPLE['n']
            for z in (p[2], p[2] + T):
                hit = surf.scalp.ray_cast(Vector((sx * 0.3, p[1], z)), Vector((-sx, 0, 0)), 0.3)
                if hit[0] is not None:
                    p[0] = max(p[0], sx * hit[0].x + off)
        # (an arm bows out, never in: over every hollow it runs straight from one high place to the next)
        for q in range(1, TEMPLE['n']):
            for a in range(q):
                for b in range(q + 1, TEMPLE['n'] + 1):
                    p, u, v = line[q], line[a], line[b]
                    p[0] = max(p[0], u[0] + (v[0] - u[0]) * (p[1] - u[1]) / (v[1] - u[1]))
        base = len(pts)
        for px, py, pz in line:
            pts += [Vector((sx * px, py, pz)), Vector((sx * px, py, pz + T))]
        for q in range(TEMPLE['n']):
            a = base + 2 * q
            faces.append((a, a + 1, a + 3, a + 2) if sx < 0 else (a + 2, a + 3, a + 1, a))
    # the bridge
    xi = ex - W
    y = surf.front(xi, ez)[0].y - 0.011
    base = len(pts)
    pts += [Vector((-xi, y, ez + H * 0.25)), Vector((xi, y, ez + H * 0.25)), Vector((xi, y, ez + H * 0.25 + T)), Vector((-xi, y, ez + H * 0.25 + T))]
    faces.append((base, base + 1, base + 2, base + 3))
    for i, fc in enumerate(faces):                           # the rims and the bridge face the front, the temples out
        n = (pts[fc[1]] - pts[fc[0]]).cross(pts[fc[2]] - pts[fc[0]])
        c = sum((pts[k] for k in fc), Vector()) / len(fc)
        if (n.y > 0) if abs(n.y) > abs(n.x) else (n.x * c.x < 0):
            faces[i] = tuple(reversed(fc))
    return pts, faces


def head_part(name, arm, pieces, follow=None, tips=None):
    """A mesh of [(material, points, faces)] skinned to the head (and, by `follow`: (neck, chest) for each point of the
    pieces in turn, to the neck and the chest).  tips: what the game draws hair by (hair_grow), for each point in turn."""
    me = bpy.data.meshes.new(name)
    pts, faces, mats = [], [], []
    for mname, p, fs in pieces:
        base = len(pts)
        pts += p
        if mname not in mats:
            mats.append(mname)
        faces += [(tuple(base + i for i in f), mats.index(mname)) for f in fs]
    me.from_pydata([tuple(p) for p in pts], [], [f for f, _ in faces])
    for m in mats:
        me.materials.append(bpy.data.materials.get(m) or colour_material(m, (0, 0, 0, 1)))
    for poly, (_, mi) in zip(me.polygons, faces):
        poly.material_index = mi
    if tips:
        att = me.attributes.new(LEG, 'FLOAT_VECTOR', 'POINT')
        for i, t in enumerate(tips):
            att.data[i].vector = t
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.parent = arm
    groups = {}
    for i in range(len(pts)):
        n, c = follow[i] if follow and i < len(follow) else (0.0, 0.0)
        for bone, w in (('Head', 1.0 - n - c), ('Neck', n), ('Chest', c)):
            if w > 0:
                if bone not in groups:
                    groups[bone] = ob.vertex_groups.new(name=bone)
                groups[bone].add([i], w, 'REPLACE')
    ob.modifiers.new('Armature', 'ARMATURE').object = arm
    return ob


def head_1997(pid, head, body, arm, spec):
    """The pack's head made over (see above); returns the one head mesh."""
    rig = spec['rig']
    st = HAIR_STYLES[spec['hair']]
    if spec.get('flip'):                                    # the same cut, parted on the other side
        st = dict(st, tip=[(-a, v) for a, v in reversed(st['tip'])] if st['tip'][0][0] < 0 else st['tip'],
                  vol=[(-a, v) for a, v in reversed(st['vol'])] if st['vol'][0][0] < 0 else st['vol'],
                  part=(-st['part'][0],) + tuple(st['part'][1:]) if st.get('part') else None)
    face = spec.get('face', {})
    L = head_clean(head, st, face, rig)
    head_soften(head, L)
    head_skull(head, L, face)
    head_profile(head, L, face, rig)
    head_jaw(head, L, face, rig)
    head_cheek(head, L, face, rig)
    head_oval(head, L, face, rig)
    head_jawline(head, L, face, rig)
    sunk = head_face(head, L, face, rig)
    head_chin(head, L, face, rig)
    head_nose(head, L, face, rig)
    head_ears(head, rig, spec.get('ear'))
    surf = HeadSurface(head, body, L)
    surf.bare = rig == 'umc'                                 # (the men's cuts all go round the ear: _ear)
    surf.behind = st.get('behind', False)
    if spec.get('bridge'):
        st = dict(st, bridge=spec['bridge'])
    if spec.get('hairband'):
        st = dict(st, band=spec['hairband'])
    pts, faces, follow, ends, band, streak, tips, shell = hair_grow(pid, surf, st)
    under = None
    if st.get('under'):                                      # (the clipped hair under a two-block cut)
        u_pts, u_faces, u_follow, u_ends, _, _, u_tips, _ = hair_grow(pid, surf, st['under'])
        C, s_eq = surf.C, HAIR_RN * math.pi / 2
        cols = ends[0]

        def shows(q):
            dz = q.z - C.z
            arc = HAIR_RN * (math.pi / 2 - math.atan2(dz, math.hypot(q.x - C.x, q.y - C.y))) if dz >= 0 else s_eq - dz
            a = math.atan2(q.x - C.x, -(q.y - C.y)) % (2 * math.pi)
            j = min(range(len(cols)), key=lambda k: abs((cols[k] - a + math.pi) % (2 * math.pi) - math.pi))
            return arc > ends[1][j] - 0.02
        kept = [f for f in u_faces if any(shows(u_pts[i]) for i in f)]
        fade = st['under'].get('fade')                       # (clipped so short that the skin shows: two bands)
        bands = {'Hair': kept}
        if fade:                                             # (cut along the height: a level line between the bands,
            #                                                    where whole faces made it a row of teeth)
            u_follow, u_tips = list(u_follow), list(u_tips)
            high, lower = cut_level(u_pts, (u_follow, u_tips), kept, C.z + fade[2])
            bands = {fade[0]: high, fade[1]: lower}
        under = []
        for name, fs in bands.items():
            ring = sorted({i for f in fs for i in f})
            at = {i: n for n, i in enumerate(ring)}
            under.append(((name, [u_pts[i] for i in ring], [tuple(at[i] for i in f) for f in fs]), [u_follow[i] for i in ring],
                          [u_tips[i] for i in ring]))
        # The clipped shell lies 2 to 4 mm over the scalp and its faces are a centimetre wide: where the hem's
        # height changes from column to column (round the ear) they dip under the scalp, which showed there in its
        # own paint - black hair or bare skin, a hole in the clipped hair.  So the scalp under the shell is painted
        # all the way down, and in the shell's own colour
        head_trim(head, surf, st['under'], u_ends, ((pts, faces, tips), (u_pts, u_faces, u_tips)), low=-0.2,
                  paint=(lambda q: None if not shows(q) else fade[0] if q.z >= C.z + fade[2] else fade[1]) if fade else None)
    else:
        head_trim(head, surf, st, ends, ((pts, faces, tips),))
    other = set(band) | set(streak)
    pieces = [('Hair', pts, [f for i, f in enumerate(faces) if i not in other])]
    weights, marks = list(follow), list(tips)
    for piece, fol, tp in under or ():
        pieces.append(piece)
        weights += fol
        marks += tp
    for name, part in (('Band', band), ('Bridge', streak)):  # (these have points of their own, weighted as the hair's)
        if part:
            ring = sorted({i for b in part for i in faces[b]})
            at = {i: n for n, i in enumerate(ring)}
            pieces.append((name, [pts[i] * 1.0 for i in ring], [tuple(at[i] for i in faces[b]) for b in part]))
            weights += [follow[i] for i in ring]
            marks += [tips[i] for i in ring]
    l_pts, l_faces, l_follow, l_tips = hair_locks(pid, surf.C, st, pts, shell)
    if l_pts:
        pieces.append(('Hair', l_pts, l_faces))
        weights += l_follow
        marks += l_tips
    col = spec['colors']
    hair = col.get('Hair', HAIR['black'])
    skin = col.get('Skin', SKIN['b'])
    defaults = dict(PART_COLORS, Hair=hair, Bridge=hex_mix(hair, '#d9a35a', 0.5),
                    HairFade=hex_fade(hair, skin, FADE[0]), HairFade2=hex_fade(hair, skin, FADE[1]))
    for name in ('Hair', 'Band', 'Glasses', 'Bridge', 'HairFade', 'HairFade2'):
        colour_material(name, srgb_to_linear(col.get(name, defaults[name])))
    hob = head_part(pid + '-hair', arm, pieces, weights, marks)
    fob = head_part(pid + '-glasses', arm, [('Glasses', *face_glasses(surf, L, rig, face, sunk))])
    face_map(head, surf, L, face, rig, list(PEOPLE).index(pid))
    if abs(glasses_line(L) - eye_line(L, face) - faces_mod.RIM_DZ) > 0.0005:
        raise SystemExit(f'{pid}: the glasses are {glasses_line(L) - eye_line(L, face):.4f} under the eyes; faces.py '
                         f'draws them at {faces_mod.RIM_DZ}')
    for o in (hob, fob):
        atlas_layer(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in (hob, fob, head):
        o.select_set(True)
    bpy.context.view_layer.objects.active = head
    bpy.ops.object.join()
    return head
