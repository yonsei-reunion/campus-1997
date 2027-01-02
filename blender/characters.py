"""1997 Yonsei students, professors and staff from Quaternius' CC0 modular character packs.

This file is the way in; the work is in blender/people/: table (who wears what: PEOPLE, the colours, the sources),
kit (shared helpers, the materials made), body, tops, legs, skirts, face, hair, head (a head put together), neck,
person (one person put together and written), rig (the shared clips), glb (the written file).  A name made in one of
them and changed by others (MADE) is changed in place, never assigned again elsewhere.

Adapted from the user's sim-office project (tools/office-characters.py). Same build: parts of several outfits on
the shared 62-bone 'CharacterArmature', recoloured, fingers relaxed, scale baked in; animation clips live in two
shared rig files (rig-umc, rig-women) and every person only carries its skinned mesh.  The heads are made over here
(see '1997 heads'): the pack's face softened, hair of the late 1990s grown on the skull, and the eyes, brows and mouth
a few drawn lines (blender/faces.py: one atlas for everybody, the faces laid on its cells).

    blender -b --factory-startup --python blender/characters.py               # every person, both rigs, the faces
    blender -b --factory-startup --python blender/characters.py -- men rigs   # only these ('men', 'women', 'rigs', ids)
    blender -b --factory-startup --python blender/characters.py -- faces      # only the atlas of the faces
    blender -b --factory-startup --python blender/characters.py -- --list

Sources (CC0, quaternius.com), copied to assets_src/quaternius/:
- ultimate-modular-characters/<Outfit>.gltf  "Ultimate Modular Men"  https://quaternius.com/packs/ultimatemodularmen.html
- ultimate-modular-women/<Outfit>.glb        "Ultimate Modular Women" https://quaternius.com/packs/ultimatemodularwomen.html
  (the women are the pack's FBX converted by poly.pizza; normalize_fbx() undoes the converter's scale and timing)

Output: web/public/assets/models/people/<id>.glb  (feet at y=0, facing +Z, real-world height in metres,
colour materials only, texture coordinates into faces.png, the vertex attributes _OCC: how shut in a vertex is, and
_LEG: its place on a trouser leg), faces(_rims).png and rig-umc.glb / rig-women.glb with the
clips idle walk sprint sit emote-yes emote-no interact-right and glTF extras walk_speed / run_speed (m/s of the feet
in the walk / run cycle).

Most clips are motion capture retargeted by blender/mocap.py (its CLIPS: walk, idle, sprint, sit over the pack's, and
walk-slow walk-fast idle-shift idle-look idle-fold talk phone sit-talk), from the takes that
tools/fetch_mocap.py puts in assets_src/mocap/. The rig's extras also carry 'speeds': {clip: m/s} of every cycle.
"""
import os
import sys
import tempfile

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import faces  # noqa: E402
import mocap  # noqa: E402
from people.table import CLIPS, HAIR, OUT, PEOPLE, RIGS, RIG_SOURCE, ROOT, SKIN, SRC  # noqa: E402
from people.kit import hex_mix, reset  # noqa: E402
from people.person import build_person  # noqa: E402
from people.rig import HOOPS, build_hoops, build_rig  # noqa: E402
from people.glb import check, export_glb, quantize_weights, slim_texcoords  # noqa: E402


# ---------- main ----------

def face_atlas(near=None):
    """faces.png: everybody's face in the order of PEOPLE (the cells face_map lays the faces on); faces_rims.png:
    everybody's glasses in the same cells (the game shows them on whoever wears glasses, from a few metres off);
    faces/<id>.png, faces/<id>_n.png: each face from near, four times as fine, and its relief (near: of these ids
    only; 3 s a face)."""
    rows = []
    for sp in PEOPLE.values():
        col = sp['colors']
        hair, skin = col.get('Hair', HAIR['black']), col.get('Skin', SKIN['b'])
        rows.append((sp['rig'], sp.get('face', {}), skin, col.get('Brow', hex_mix(hair, skin, 0.10))))
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, 'faces.png')
    faces.write_atlas(path, rows)
    print(f'faces: png {os.path.getsize(path) // 1024} KB  ({len(rows)} faces, {faces.GRID * faces.CELL} px)')
    rims = os.path.join(OUT, 'faces_rims.png')
    faces.write_rims(rims, [(sp['rig'], sp.get('face', {})) for sp in PEOPLE.values()])
    print(f'faces_rims: png {os.path.getsize(rims) // 1024} KB  ({faces.GRID * faces.RIM_CELL} px)')
    # everybody's face from near, a picture and its relief each (the game fetches them for whoever stands near)
    folder = os.path.join(OUT, faces.NEAR_DIR)
    faces.write_near(folder, [(pid,) + row for pid, row in zip(PEOPLE, rows)], near)
    size = sum(os.path.getsize(os.path.join(folder, n)) for n in os.listdir(folder) if n.endswith('.png'))
    print(f'faces from near: {len(near) if near is not None else len(rows)} of {len(rows)} drawn, {size // 1024} KB in all  ({faces.NEAR} px; '
          f'then python tools/webp_textures.py for the copies the game fetches)')


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    keep = None
    if '--keep-glb' in argv:
        i = argv.index('--keep-glb')
        keep = argv[i + 1]
        del argv[i:i + 2]
    if '--list' in argv:
        for pid, sp in PEOPLE.items():
            src = ', '.join(f'{k} {v}' for k, v in sp['parts'].items()) + ', hair ' + sp['hair']
            print(f'{pid:20} rig-{sp["rig"]:6} {src:88} {sp["note"]}')
        for rid, r in RIGS.items():
            took = {k: ' '.join(v['take']) for k, v in mocap.CLIPS[r].items()}
            print(f'{rid:20} clips {", ".join(f"{k}<-{took.get(k) or v or "made here"}" for k, v in CLIPS[r].items())}')
        return
    wanted = []
    for a in argv:
        if a.startswith('--'):
            continue
        wanted += ([p for p in PEOPLE if PEOPLE[p]['rig'] == 'umc'] if a == 'men' else
                   [p for p in PEOPLE if PEOPLE[p]['rig'] == 'women'] if a == 'women' else list(RIGS) if a == 'rigs' else
                   list(HOOPS) if a == 'hoops' else [] if a == 'faces' else [a])
    unknown = [w for w in wanted if w not in PEOPLE and w not in RIGS and w not in HOOPS]
    if unknown:
        raise SystemExit('unknown id(s): ' + ', '.join(unknown))
    todo = wanted or ([] if 'faces' in argv else list(RIGS) + list(PEOPLE))
    os.makedirs(OUT, exist_ok=True)
    if 'faces' in argv or any(pid in PEOPLE for pid in todo):
        face_atlas(None if 'faces' in argv or not wanted else [pid for pid in todo if pid in PEOPLE])
    tmp = keep or tempfile.mkdtemp()
    os.makedirs(tmp, exist_ok=True)
    failed = []
    for pid in todo:
        reset()
        rig = RIGS.get(pid) or HOOPS.get(pid) or PEOPLE[pid]['rig']
        pack = {'umc': 'Quaternius Ultimate Modular Men', 'women': 'Quaternius Ultimate Modular Women'}[rig]
        if pid in RIGS:
            objs, src = build_rig(pid), f'{pack} ({RIG_SOURCE[pid]}{SRC[rig][1]} animations)'
        elif pid in HOOPS:
            objs, src = build_hoops(pid), f"{pack}'s armature, CMU motion capture (blender/mocap.py HOOPS)"
        else:
            objs = build_person(pid, PEOPLE[pid])
            src = f'{pack} (' + ', '.join(sorted({v + SRC[rig][1] for v in PEOPLE[pid]['parts'].values()})) + ')'
        path = os.path.join(tmp, pid + '.glb')
        if os.environ.get('SO_SAVE_BLEND'):          # debugging: keep the built scene
            bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.environ['SO_SAVE_BLEND'], pid + '.blend'))
        export_glb(path, objs, pid in RIGS or pid in HOOPS)
        if not os.environ.get("SO_NO_QUANT"):
            quantize_weights(path)
            if pid in PEOPLE:
                slim_texcoords(path)
        problems = check(pid, path)
        os.makedirs(OUT, exist_ok=True)
        import shutil
        shutil.copyfile(path, os.path.join(OUT, pid + '.glb'))
        if pid in PEOPLE:       # Draco (tools/draco_glb.mjs, normals at 12 bits): a person's 207 KB -> 80 KB after gzip
            import subprocess
            subprocess.run(['node', os.path.join(ROOT, 'tools', 'draco_glb.mjs'), '--normal', '12', os.path.join(OUT, pid + '.glb')], check=True)
        print(f'{pid}: glb {os.path.getsize(path) // 1024} KB  ({src})' + ('' if not problems else '  PROBLEMS: ' + '; '.join(problems)))
        if problems:
            failed.append(pid)
    if failed:
        raise SystemExit('failed: ' + ', '.join(failed))


main()
