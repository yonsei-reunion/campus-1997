"""GLB 쓰기: 가중치 · 그림 자리를 작게 줄이기, 다 쓴 파일의 검사"""
import json
import os
import struct

import bpy

import mocap
from .table import CLIPS, PEOPLE, RIGS
from .legs import LEG, TROUSERS
from .face import BLANK_UV
from .person import OCC
from .rig import HOOPS


def export_glb(path, objs, animations):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=False,
                              export_texcoords=not animations, export_normals=True, export_tangents=False, export_materials='EXPORT',
                              export_animations=animations, export_animation_mode='ACTIONS', export_force_sampling=False,
                              export_optimize_animation_size=True, export_anim_slide_to_zero=True, export_reset_pose_bones=True,
                              export_skins=True, export_influence_nb=4, export_morph=False, export_extras=True,
                              export_cameras=False, export_lights=False, export_def_bones=False, export_leaf_bone=False,
                              export_attributes=not animations)          # (the people's _OCC)


# ---------- the written .glb: smaller skin weights ----------

def write_glb(path, j, bin_):
    js = json.dumps(j, separators=(',', ':')).encode('utf8')
    js += b' ' * (-len(js) % 4)
    bin_ += b'\0' * (-len(bin_) % 4)
    with open(path, 'wb') as fh:
        fh.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(bin_)))
        fh.write(struct.pack('<II', len(js), 0x4E4F534A) + js)
        fh.write(struct.pack('<II', len(bin_), 0x004E4942) + bin_)


def quantize_weights(path):
    """WEIGHTS_0 as normalized unsigned bytes (core glTF) instead of floats: a quarter of the size.  The shade of
    occlude() (_OCC) as bytes, 0-255."""
    with open(path, 'rb') as fh:
        d = fh.read()
    n = struct.unpack('<I', d[12:16])[0]
    j = json.loads(d[20:20 + n])
    bin_ = d[20 + n + 8:]
    views = [bytes(bin_[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]) for v in j['bufferViews']]
    done = set()
    for m in j.get('meshes', []):
        for prim in m['primitives']:
            ai = prim['attributes'].get('WEIGHTS_0')
            if ai is None or ai in done:
                continue
            acc = j['accessors'][ai]
            if acc['componentType'] != 5126 or acc.get('byteOffset', 0) or j['bufferViews'][acc['bufferView']].get('byteStride'):
                continue
            vals = struct.unpack(f'<{acc["count"] * 4}f', views[acc['bufferView']][:acc['count'] * 16])
            out = bytearray()
            for i in range(acc['count']):
                w = vals[i * 4:i * 4 + 4]
                t = sum(w) or 1.0
                q = [int(round(x / t * 255)) for x in w]
                q[q.index(max(q))] += 255 - sum(q)       # the bytes add up to exactly 255
                out += bytes(q)
            views[acc['bufferView']] = bytes(out)
            acc['componentType'] = 5121
            acc['normalized'] = True
            acc.pop('min', None)
            acc.pop('max', None)
            done.add(ai)
            ai = prim['attributes'].get(OCC)
            acc = j['accessors'][ai] if ai is not None and ai not in done else None
            if acc and acc['componentType'] == 5126 and not acc.get('byteOffset', 0) and not j['bufferViews'][acc['bufferView']].get('byteStride'):
                vals = struct.unpack(f'<{acc["count"]}f', views[acc['bufferView']][:acc['count'] * 4])
                # (plain bytes, 0-255: Blender's importer cannot read a normalized custom attribute)
                views[acc['bufferView']] = bytes(min(255, max(0, round(v * 255))) for v in vals)
                acc['componentType'] = 5121
                acc.pop('min', None)
                acc.pop('max', None)
                done.add(ai)
    blob = bytearray()
    for v, data in zip(j['bufferViews'], views):
        blob += b'\0' * (-len(blob) % 4)
        v['byteOffset'] = len(blob)
        v['byteLength'] = len(data)
        blob += data
    j['buffers'][0]['byteLength'] = len(blob)
    write_glb(path, j, bytes(blob))


def slim_texcoords(path):
    """TEXCOORD_0 only where a part has a face on the atlas, and there as normalized unsigned shorts: the parts that
    lie wholly on the blank cell go without (web/src/characters.js puts them there).  The trousers' coordinates (LEG)
    likewise only on the parts with trousers, as bytes; a head of hair carries its strands' ends in the same attribute
    (TIP_FAR)."""
    with open(path, 'rb') as fh:
        d = fh.read()
    n = struct.unpack('<I', d[12:16])[0]
    j = json.loads(d[20:20 + n])
    bin_ = d[20 + n + 8:]
    views = [bytes(bin_[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]) for v in j['bufferViews']]
    drop = set()
    for m in j.get('meshes', []):
        for prim in m['primitives']:
            ai = prim['attributes'].get(LEG)
            acc = j['accessors'][ai] if ai is not None else None
            if acc and acc['componentType'] == 5126 and acc['type'] == 'VEC3' and not acc.get('byteOffset', 0) \
                    and not j['bufferViews'][acc['bufferView']].get('byteStride'):
                vals = struct.unpack(f'<{acc["count"] * 3}f', views[acc['bufferView']][:acc['count'] * 12])
                if not any(vals):                              # (no trousers in this part)
                    del prim['attributes'][LEG]
                    drop.add(ai)
                else:
                    # four plain bytes a vertex (as _OCC): the three values and whether the vertex is of the trousers
                    # (or of the shell of a head of hair: either has one of the first two; thin skin, thin_skin, has
                    # neither and is told by that)
                    q = lambda v: min(255, max(0, round(v * 255)))
                    views[acc['bufferView']] = b''.join(
                        bytes([q(vals[i]), q(vals[i + 1]), q(vals[i + 2]), 255 if any(vals[i:i + 2]) else 0])
                        for i in range(0, len(vals), 3))
                    acc['componentType'] = 5121
                    acc['type'] = 'VEC4'
                    acc.pop('min', None)
                    acc.pop('max', None)
            ai = prim['attributes'].get('TEXCOORD_0')
            if ai is None:
                continue
            acc = j['accessors'][ai]
            if acc['componentType'] != 5126 or acc.get('byteOffset', 0) or j['bufferViews'][acc['bufferView']].get('byteStride'):
                continue
            vals = struct.unpack(f'<{acc["count"] * 2}f', views[acc['bufferView']][:acc['count'] * 8])
            if all(abs(vals[i] - BLANK_UV[0]) < 1e-4 and abs(vals[i + 1] - (1 - BLANK_UV[1])) < 1e-4 for i in range(0, len(vals), 2)):
                del prim['attributes']['TEXCOORD_0']
                drop.add(ai)
                continue
            views[acc['bufferView']] = struct.pack(f'<{len(vals)}H', *(min(65535, max(0, round(v * 65535))) for v in vals))
            acc['componentType'] = 5123
            acc['normalized'] = True
            acc.pop('min', None)
            acc.pop('max', None)
    # the accessors and buffer views left without a user go, the rest are counted anew
    keep = [i for i in range(len(j['accessors'])) if i not in drop]
    amap = {old: new for new, old in enumerate(keep)}
    vkeep = sorted({j['accessors'][i]['bufferView'] for i in keep})
    vmap = {old: new for new, old in enumerate(vkeep)}
    for m in j.get('meshes', []):
        for prim in m['primitives']:
            prim['attributes'] = {k: amap[v] for k, v in prim['attributes'].items()}
            if 'indices' in prim:
                prim['indices'] = amap[prim['indices']]
    for sk in j.get('skins', []):
        if 'inverseBindMatrices' in sk:
            sk['inverseBindMatrices'] = amap[sk['inverseBindMatrices']]
    if j.get('animations') or j.get('images'):
        raise SystemExit(f'{path}: a person with animations or images')
    j['accessors'] = [dict(j['accessors'][i], bufferView=vmap[j['accessors'][i]['bufferView']]) for i in keep]
    blob = bytearray()
    out = []
    for old in vkeep:
        v = dict(j['bufferViews'][old])
        blob += b'\0' * (-len(blob) % 4)
        v['byteOffset'] = len(blob)
        v['byteLength'] = len(views[old])
        blob += views[old]
        out.append(v)
    j['bufferViews'] = out
    j['buffers'][0]['byteLength'] = len(blob)
    write_glb(path, j, bytes(blob))


# ---------- checks on the written .glb ----------

def read_glb(path):
    with open(path, 'rb') as fh:
        d = fh.read()
    n = struct.unpack('<I', d[12:16])[0]
    return json.loads(d[20:20 + n])


def check(pid, path):
    j = read_glb(path)
    problems = []
    if j.get('images'):
        problems.append('has images')
    names = [n.get('name') for n in j.get('nodes', [])]
    anims = sorted(a['name'] for a in j.get('animations', []))
    if pid in RIGS or pid in HOOPS:
        want = sorted(CLIPS[RIGS[pid]]) if pid in RIGS else sorted(mocap.HOOPS[HOOPS[pid]])
        if anims != want and not (pid in HOOPS and os.environ.get('HOOPS_ONLY')):
            problems.append(f'animations {anims}, expected {want}')
        if j.get('meshes'):
            problems.append('rig has a mesh')
    else:
        if anims:
            problems.append(f'person has animations {anims}')
        if len(j.get('meshes', [])) != 1 or len(j.get('skins', [])) != 1:
            problems.append(f'{len(j.get("meshes", []))} meshes, {len(j.get("skins", []))} skins')
        if pid not in names or pid + '-mesh' not in names:
            problems.append('node names')
        prims = [prim for m in j.get('meshes', []) for prim in m['primitives']]
        on = 1 + len({m for rules in PEOPLE[pid].get('prints', {}).values() for r in rules for m in r['of']})
        if sum('TEXCOORD_0' in prim['attributes'] for prim in prims) != on or any('TEXCOORD_1' in prim['attributes'] for prim in prims):
            problems.append('texture coordinates (the skin and the printed cloth alone have faces on the atlas)')
        if any(OCC not in prim['attributes'] for prim in prims):
            problems.append('no occlusion on the vertices')
        spec = PEOPLE[pid]
        if (spec.get('cut') or TROUSERS.get(spec['parts']['legs'])) and not any(LEG in prim['attributes'] for prim in prims):
            problems.append("no coordinates on the trousers' vertices")
    return problems
