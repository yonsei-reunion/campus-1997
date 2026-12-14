# Body measures of one built person standing in a clip's pose (고증 4.13.7): heights, the trunk's widths / depths /
# girths by height, the limbs' girths, the head.  Metres, the game's scale, over the shoe's bottom; front is -y.
#   SO_SAVE_BLEND=<dir> blender -b --factory-startup --python blender/characters.py -- p09     (keeps <dir>/p09.blend)
#   blender -b <dir>/p09.blend --python tools/body_measure.py -- web/public/assets/models/people/rig-women.glb \
#       <out>/p09.json [clip] [seconds]                                (men: rig-umc.glb; the clip `idle` at 0.5 s)
#   python3 tools/body_summary.py <out> [ids...]                       (a table, cm)
import bpy, sys, json, math
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

argv = sys.argv[sys.argv.index('--') + 1:]
rig_glb, out = argv[0], argv[1]
clip = argv[2] if len(argv) > 2 else 'idle'
secs = float(argv[3]) if len(argv) > 3 else 0.5

arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
mesh = next(o for o in bpy.data.objects if o.type == 'MESH')
pid = arm.name
before = set(bpy.data.objects)
if clip != 'rest':
    bpy.ops.import_scene.gltf(filepath=rig_glb)
    act = bpy.data.actions.get(clip) or next(a for a in bpy.data.actions if a.name.split('.')[0] == clip)
    for o in set(bpy.data.objects) - before:
        bpy.data.objects.remove(o, do_unlink=True)
    ad = arm.animation_data or arm.animation_data_create()
    ad.action = act
    if getattr(act, 'slots', None) and len(act.slots):
        ad.action_slot = act.slots[0]
    bpy.context.scene.frame_set(int(round(secs * bpy.context.scene.render.fps)))
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
ev = mesh.evaluated_get(dg)
me = ev.to_mesh()
me.calc_loop_triangles()
mw = np.array(mesh.matrix_world)
V = np.array([v.co[:] for v in me.vertices])
V = V @ mw[:3, :3].T + mw[:3, 3]
T = np.array([t.vertices[:] for t in me.loop_triangles])
TM = np.array([t.material_index for t in me.loop_triangles])
mats = [m.name if m else '' for m in mesh.data.materials]
skin_m = np.array([n.startswith('Skin') for n in mats])
gname = {g.index: g.name for g in mesh.vertex_groups}


def kind(n):
    side = n[-1] if n[-2:] in ('.L', '.R') else ''
    base = n.split('.')[0]
    if base in ('UpperArm', 'LowerArm', 'Elbow', 'Wrist') or base[:-1] in ('Index', 'Middle', 'Ring', 'Pinky', 'Thumb'):
        return 'arm' + side
    if base in ('Wrist',) or base[:-1] in ('Index', 'Middle', 'Ring', 'Pinky', 'Thumb'):
        return 'hand' + side
    if base in ('UpperLeg', 'LowerLeg', 'Knee', 'Foot', 'PT'):
        return 'leg' + side
    if base in ('Head', 'Neck'):
        return 'head'
    return 'trunk'


W = {k: np.zeros(len(V)) for k in ('armL', 'armR', 'legL', 'legR', 'head', 'trunk', 'handL', 'handR', 'footL', 'footR', 'lowL')}
for v in mesh.data.vertices:
    tot = sum(g.weight for g in v.groups) or 1.0
    for g in v.groups:
        n = gname[g.group]
        W[kind(n)][v.index] += g.weight / tot
        base = n.split('.')[0]
        if n.endswith(('.L', '.R')):
            if base == 'Wrist' or base[:-1] in ('Index', 'Middle', 'Ring', 'Pinky', 'Thumb'):
                W['hand' + n[-1]][v.index] += g.weight / tot
            if base in ('Foot', 'PT'):
                W['foot' + n[-1]][v.index] += g.weight / tot
tw = lambda k: W[k][T].mean(axis=1)
P = arm.pose.bones
bone = lambda n: np.array((arm.matrix_world @ P[n].head)[:])
tail = lambda n: np.array((arm.matrix_world @ P[n].tail)[:])
z0 = V[:, 2].min()


def cut(tris, p0, n):
    """points where the triangles' edges cross the plane"""
    d = (V - p0) @ n
    out = []
    for a, b in ((0, 1), (1, 2), (2, 0)):
        da, db = d[tris[:, a]], d[tris[:, b]]
        m = da * db < 0
        t = (da[m] / (da[m] - db[m]))[:, None]
        out.append(V[tris[m, a]] + (V[tris[m, b]] - V[tris[m, a]]) * t)
    return np.concatenate(out) if out else np.zeros((0, 3))


def hull(pts):
    pts = sorted(set(map(tuple, np.round(pts, 5))))
    if len(pts) < 3:
        return 0.0
    cross = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, up = [], []
    for p in pts:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0:
            lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) >= 2 and cross(up[-2], up[-1], p) <= 0:
            up.pop()
        up.append(p)
    h = lo[:-1] + up[:-1]
    return sum(math.dist(h[i], h[(i + 1) % len(h)]) for i in range(len(h)))


def level(tris, z, x=None):
    p = cut(tris, np.array((0, 0, z)), np.array((0, 0, 1.0)))
    if x is not None:
        p = p[(p[:, 0] > x[0]) & (p[:, 0] < x[1])]
    if len(p) < 3:
        return None
    return dict(z=round(z - z0, 4), w=round(float(np.ptp(p[:, 0])), 4), d=round(float(np.ptp(p[:, 1])), 4),
                g=round(hull(p[:, :2]), 4), x0=round(float(p[:, 0].min()), 4), x1=round(float(p[:, 0].max()), 4),
                y0=round(float(p[:, 1].min()), 4), y1=round(float(p[:, 1].max()), 4))


R = dict(id=pid, clip=clip)
R['stature'] = float(V[:, 2].max() - z0)
J = {}
for n in ('Head', 'Neck', 'Chest', 'Torso', 'Abdomen', 'Hips', 'UpperArm.L', 'LowerArm.L', 'Wrist.L', 'UpperArm.R', 'UpperLeg.L', 'UpperLeg.R',
          'LowerLeg.L', 'Foot.L', 'Shoulder.L', 'Middle2.L'):
    b = bone(n)
    J[n] = [round(float(b[0]), 4), round(float(b[1]), 4), round(float(b[2] - z0), 4)]
R['joints'] = J
arms = (tw('armL') + tw('armR')) > 0.5
trunk = T[~arms]
allt = T
# crotch: straight up the middle from the ground
bvh = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(t) for t in T])
hy = bone('UpperLeg.L')[1]
best = None
for dy in np.arange(-0.06, 0.061, 0.01):
    h = bvh.ray_cast(Vector((0.0, hy + dy, z0 + 0.25)), Vector((0, 0, 1)))
    if h[0] is not None and (best is None or h[0].z > best):
        best = h[0].z
R['crotch'] = round(best - z0, 4) if best else None
# the trunk by height (arms left out), the whole outline (arms and all)
zc = (best or bone('UpperLeg.L')[2] - 0.07)
zn = bone('Neck')[2]
R['trunk'] = [r for r in (level(trunk, z) for z in np.arange(zc - 0.02, zn + 0.03, 0.01)) if r]
R['outline'] = [r for r in (level(allt, z) for z in np.arange(z0 + 0.02, V[:, 2].max(), 0.02)) if r]
# a leg by height
R['leg'] = [r for r in (level(T[tw('armL') + tw('armR') < 0.3], z, (0.0, 1.0)) for z in np.arange(z0 + 0.04, zc - 0.005, 0.01)) if r]
# the arms: girth across the bone's line
for side in 'LR':
    at = T[tw('arm' + side) > 0.5]
    hand = T[tw('hand' + side) > 0.5]
    a, b, c = bone('UpperArm.' + side), bone('LowerArm.' + side), bone('Wrist.' + side)
    rows = []
    for name, p, q in (('upper', a, b), ('fore', b, c)):
        n = (q - p) / np.linalg.norm(q - p)
        for f in np.arange(0.0, 1.001, 0.1):
            pts = cut(at, p + (q - p) * f, n)
            if len(pts) < 3:
                continue
            # (only what lies round this bone: the other parts of a bent arm cross the plane too)
            pts = pts[np.linalg.norm(pts - (p + (q - p) * f), axis=1) < 0.12]
            if len(pts) < 3:
                continue
            u = np.cross(n, (0, 1.0, 0)); u /= np.linalg.norm(u)
            w = np.cross(n, u)
            xy = np.stack([pts @ u, pts @ w], axis=1)
            rows.append(dict(part=name, f=round(float(f), 2), g=round(hull(xy), 4), side=round(float(np.ptp(xy[:, 0])), 4),
                             fore_aft=round(float(np.ptp(xy[:, 1])), 4),
                             skin=bool(skin_m[TM[tw('arm' + side) > 0.5]].any())))
    R['arm' + side] = rows
    R['arm_len' + side] = [round(float(np.linalg.norm(b - a)), 4), round(float(np.linalg.norm(c - b)), 4)]
    hv = V[W['hand' + side] > 0.5]
    R['fingertip' + side] = round(float(hv[:, 2].min() - z0), 4) if len(hv) else None
    R['hand_far' + side] = round(float(np.linalg.norm(hv - c, axis=1).max()), 4) if len(hv) else None
    R['hand_w' + side] = None
# feet
fv = V[(W['footL'] > 0.5)]
R['foot_len'] = round(float(np.ptp(fv[:, 1])), 4) if len(fv) else None
R['foot_w'] = round(float(np.ptp(fv[:, 0])), 4) if len(fv) else None
# the head: the profile down the middle from in front, the top of the skin, the hair
hd = bone('Head')
top = V[:, 2].max()
prof = []
for z in np.arange(zn - 0.02, top, 0.002):
    h = bvh.ray_cast(Vector((0.0, hd[1] - 0.4, z)), Vector((0, 1, 0)))
    if h[0] is not None:
        prof.append((round(float(z - z0), 4), round(float(h[0].y), 4)))
R['profile'] = prof
skin_t = T[skin_m[TM]]
sb = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(t) for t in skin_t])
tops = []
for dy in np.arange(-0.04, 0.041, 0.02):
    h = sb.ray_cast(Vector((0.0, hd[1] + dy, top + 0.1)), Vector((0, 0, -1)))
    if h[0] is not None:
        tops.append(h[0].z - z0)
R['skin_top'] = round(float(max(tops)), 4) if tops else None
R['hair_top'] = round(float(top - z0), 4)
ht = T[tw('head') > 0.5]
R['head'] = [r for r in (level(ht, z) for z in np.arange(zn, top, 0.01)) if r]
hs = T[(tw('head') > 0.5) & skin_m[TM]]
R['head_skin'] = [r for r in (level(hs, z) for z in np.arange(zn, top, 0.01)) if r]
# (the face in front of the ears, the head over them)
rows = []
for z in np.arange(zn, top, 0.01):
    p = cut(hs, np.array((0, 0, z)), np.array((0, 0, 1.0)))
    p = p[p[:, 1] < hd[1] - 0.02]
    q = cut(ht, np.array((0, 0, z)), np.array((0, 0, 1.0)))
    if len(p) > 2 and len(q) > 2:
        rows.append(dict(z=round(float(z - z0), 4), face=round(float(np.ptp(p[:, 0])), 4), all=round(float(np.ptp(q[:, 0])), 4),
                         front=round(float(q[:, 1].min()), 4), back=round(float(q[:, 1].max()), 4)))
R['face'] = rows
# the shoulder's top by how far out from the middle (the head and its hair left out), and the raw ground
body_t = T[tw('head') < 0.5]
bb = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(t) for t in body_t])
sj = bone('UpperArm.L')
rows = []
for x in np.arange(0.06, 0.27, 0.01):
    zs = []
    for dy in np.arange(-0.09, 0.091, 0.01):
        h = bb.ray_cast(Vector((float(x), float(sj[1] + dy), float(top + 0.1))), Vector((0, 0, -1)))
        if h[0] is not None:
            zs.append(h[0].z - z0)
    rows.append((round(float(x), 3), round(float(max(zs)), 4) if zs else None))
R['shoulder_top'] = rows
R['z0'] = float(z0)
R['mats'] = mats
json.dump(R, open(out, 'w'))
print('measured', pid, clip, round(R['stature'], 3))
