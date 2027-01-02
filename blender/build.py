"""Build every 3D asset of the Yonsei-1997 campus and export GLBs for the web app.

usage: blender -b --factory-startup --python blender/build.py -- [part ...] [noao] [blend]

parts (in the order they run; no part = every one of them):
  buildings landmarks road town   the campus and the town south of it
  statues [name ...]              the bronzes' sculpts; with names (`statues oesol`) only those
  veg shrubs                      the trees and the clipped shrubs / the shrubs alone
  veg:<species>                   that species' two tree models only (veg/<species>_0.glb, _1.glb): the trees' seeds come
                                  from hash(str) and change from one run to the next, so `veg` alone (and no part at
                                  all) makes every tree of the campus a new one
  props cars polyhaven            the props and the cars / the cars and the scooter alone / the phone booth
  scooters                        the two scooters of 스쿠터 태워주기 (blender/scooters.py), fetched only by that game
flags:
  noao                            skip the occlusion / weathering bake of the halls and landmarks (blender/bake.py)
  blend                           also save the campus as one editable scene, assets_src/yonsei1997_campus.blend

A word that is none of these stops the run before anything is built, and an error in a part ends Blender with exit
code 1 (Blender itself ends with 0 after a Python error).
"""
import sys, os, math, random, json, traceback
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector, Matrix
import common
from common import CAMPUS, OUT, reset_scene, export_glb, tri_count
import generic, landmarks, vegetation, props, road, statues, bake, shrubs, town

# (SHRUBS and CARS are read as text by tools/campus_out.py too, which stops a campus.json with a kind no model is built for)
SHRUBS = ('topiary_round', 'topiary_cone', 'hedge_blob', 'bush', 'hedge_low', 'azalea_red', 'azalea_violet', 'pansy_bed',
          'summer_bed', 'juniper_tiers', 'yew_tiers', 'pine_cloud', 'topiary_dome', 'topiary_egg', 'hedge_tall')
CARS = ('sedan', 'sedan2', 'hatch', 'tico', 'taxi', 'van')
PROPS = ('lamp_double', 'lamp_arm', 'lamp_quad', 'flag_white', 'planter', 'stone_marker', 'sign_board', 'guard_booth',
         'barrier_arm', 'bollard', 'bollard_stone', 'tent_kiosk', 'notice_board', 'haetae', 'bench', 'recycle_bin',
         'parking_booth', 'glass_board')             # (each a function of blender/props.py by its name)
GENERIC_DOORS = os.path.join(common.ROOT, 'data', 'entrances_generic.json')     # `buildings` writes it, `landmarks` reads it

stats = {}
PARTS = []            # [(names that ask for it, function)], in the order they run


def part(*names):
    """a part of the build, run when one of `names` is on the command line (or none at all is)"""
    def add(fn):
        PARTS.append((names, fn))
        return fn
    return add


class Args:
    """the command line after `--`; SystemExit on a word that asks for nothing"""

    def __init__(self, words):
        known = {n for names, _ in PARTS for n in names}
        self.bake, self.blend = 'noao' not in words, 'blend' in words
        words = [w for w in words if w not in ('noao', 'blend')]
        self.species = [w[4:] for w in words if w.startswith('veg:')]
        self.sculpts = [w for w in words if w in statues.SCULPTS]
        self.parts = {w for w in words if w in known}
        self.all = not words
        bad = [w for w in words if w not in known and w not in statues.SCULPTS and not w.startswith('veg:')]
        bad += ['veg:' + sp for sp in self.species if sp not in vegetation.SPECIES]
        if self.sculpts and 'statues' not in self.parts:
            bad += self.sculpts
        if bad:
            raise SystemExit('build.py: unknown: %s\n  parts: %s\n  sculpts (after `statues`): %s\n  species (veg:<name>): %s\n  '
                             'flags: noao blend' % (' '.join(bad), ' '.join(sorted(known - {'veg:'})), ' '.join(statues.SCULPTS),
                                                    ' '.join(vegetation.SPECIES)))

    def wants(self, names):
        return self.all or any(n in self.parts for n in names) or ('veg:' in names and bool(self.species))


def export(objs, name, key=None, **kw):
    """objs -> OUT/name; their triangles in the run's statistics under key"""
    if key:
        stats[key] = tri_count(objs)
    export_glb(objs, os.path.join(OUT, name), **kw)


def save_json(value, *path):
    with open(os.path.join(common.ROOT, *path), 'w') as f:
        json.dump(value, f)


# --- the halls

def check_styles():
    """every hall has a builder: said for all of them before the first is built, not some minutes in"""
    bad = ['%s %s: %s' % (b['id'], b['name'], b['style']) for b in CAMPUS['buildings']
           if (b['style'][3:] not in landmarks.BUILDERS if b['style'].startswith('lm:') else b['style'] not in generic.STYLE)]
    if bad:
        raise ValueError('halls of a style nothing builds:\n  ' + '\n  '.join(bad))


def named(ob, b):
    """the hall's name and id on its mesh, for the web app"""
    ob['name_ko'] = b['name']
    ob['bid'] = str(b['id'])
    return ob


def generic_halls():
    """the procedural halls' meshes.  One `rnd` runs through the list, so its order is every hall's colours and roof
    clutter: a hall left out of the 1997 campus after OSM (tools/build_campus.py GONE_1997) is drawn for at its old
    place in the list as if it were built"""
    rnd = random.Random(1997)
    objs = []
    for i, b in enumerate(CAMPUS['buildings']):
        for g in CAMPUS.get('rnd_ghosts', []):
            if g['at'] == i:
                generic.build_generic(g, rnd)
        if not b['style'].startswith('lm:'):
            objs.append(named(generic.build_generic(b, rnd).build(), b))
    return objs


def landmark_halls():
    return [named(mb.build(), b) for b in CAMPUS['buildings'] if b['style'].startswith('lm:')
            for mb in landmarks.BUILDERS[b['style'][3:]]()]


@part('buildings')
def build_buildings(args):
    check_styles()
    reset_scene()
    objs = generic_halls()
    # the halls' front flights (generic.porch): walked on like the landmarks' (web/src/main.js looks for 'walk_stairs')
    objs.append(landmarks.walk_mesh().build())
    save_json(generic.DOORS, GENERIC_DOORS)
    common.to_sea(objs)         # (from the working datum down to sea level: tools/datum.py)
    if args.bake:        # (the landmarks' shadows on the halls from their last build)
        bake.bake(objs, sun_glb=os.path.join(OUT, 'campus_landmarks.glb'))
    export(objs, 'campus_buildings.glb', 'buildings', colors=args.bake)


@part('statues')
def build_statues(args):
    """the bronzes' sculpts, baked onto light meshes (blender/sculpt.py); the landmarks read them back"""
    for name, fn in statues.SCULPTS.items():
        if args.sculpts and name not in args.sculpts:
            continue
        reset_scene()
        fn()


# what stands on the campus and is no hall, in the order it is built
SITE_WORKS = ('amphitheater', 'basketball_court', 'jokgu_court', 'field_pitch', 'fountain', 'tennis', 'gongwon_site', 'seomun', 'seomunway',
              'dongmun', 'hangeul_tower', 'yard_hoops', 'north_toll', 'underwood_steps', 'aud_bank', 'med_west', 'jh_site', 'mill_site',
              'music_stair', 'yj_bank_stair', 'alumni_flights', 'yj_bank_wall', 'yj_ramp', 'eng_stone', 'stream', 'footbridges',
              'parking_lines',             # (the car parks' painted bays)
              'road_paint')                # (the lines on the two drives off 백양로)


def stand(objs, key, z=None):
    """objs, modelled in their own frame (front = -Y), at the place of CAMPUS['statues'][key]: by object transform (a
    MeshBuilder's xf only affects vertices added after it is set)"""
    st = CAMPUS['statues'][key]
    M = Matrix.Translation((st['pos'][0], st['pos'][1], st['h'] if z is None else z)) @ Matrix.Rotation(st['rot'], 4, 'Z')
    for ob in objs:
        ob.matrix_world = M @ ob.matrix_world
        ob.name = key + '_' + ob.name
    return objs


def walk_ring(st, r0, r1, z, n):
    """a ring (a disc where r0 is 0) round a statue, z over its foot, walked onto: `n` faces of the walk mesh"""
    P_ = lambda r, a: (st['pos'][0] + r * math.cos(a), st['pos'][1] + r * math.sin(a), st['h'] + z)
    for k in range(n):
        a0, a1 = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
        landmarks.WALK_FACES.append([P_(r0, a0), P_(r1, a0), P_(r1, a1), P_(r0, a1)] if r0 else
                                    [P_(0.0, 0.0), P_(r1, a0), P_(r1, a1)])


@part('landmarks')
def build_landmarks(args):
    check_styles()
    reset_scene()
    S = CAMPUS['statues']
    objs = landmark_halls()
    works = [mb for name in SITE_WORKS for mb in getattr(landmarks, name)()]
    objs += [mb.build() for mb in works]
    objs += stand(statues.eagle_statue(S['eagle']), 'eagle')
    objs += stand(statues.underwood_statue(), 'underwood_statue')
    objs += stand([props.gate().build()], 'gate')
    # (외솔 흉상, 용재 좌상: the block's foot on the lowest ground under it, statues.bust_foot)
    if 'oesol_bust' in S:
        st = S['oesol_bust']
        z = statues.bust_foot(st, common.ground)
        objs += stand(statues.oesol_bust(st, z, common.ground), 'oesol_bust', z)
    if 'yongjae' in S:
        st = S['yongjae']
        z = statues.bust_foot(dict(st, size=statues.YJ_BLOCK), common.ground)
        objs += stand(statues.yongjae_statue(st, z, common.ground), 'yongjae', z)
    # the Underwood statue's curb ring and the lawn inside it are walked onto, not bumped into (the walker's ankle ray,
    # 0.1 m, would otherwise stop at the curb: web/src/player.js WALL_RAY_H); an entry with an inner radius is a ring
    for r, z, *inner in statues.UW_WALK:
        walk_ring(S['underwood_statue'], inner[0] if inner else 0.0, r, z, 32)
    # the eagle's brick ring, a step up from its walks, is walked on round the dais (the dais itself is not)
    if 'ring' in S['eagle']:
        (r0, _), (r1, z) = S['eagle']['dais'], S['eagle']['ring']
        walk_ring(S['eagle'], r0, r1, z, 48)
    objs.append(landmarks.walk_mesh().build())
    objs.append(landmarks.walk_mesh('walk_over', landmarks.OVER_FACES).build())
    # where the entrance flights are, so the web app keeps the apron shrubs off the steps
    gen = json.load(open(GENERIC_DOORS)) if os.path.exists(GENERIC_DOORS) else []
    save_json({'entrances': landmarks.ENTRANCES + gen}, 'web/public/data/entrances.json')
    common.to_sea(objs)
    if args.bake:
        bake.bake(objs, sun_glb=os.path.join(OUT, 'campus_buildings.glb'))
    export(objs, 'campus_landmarks.glb', 'landmarks', colors=args.bake)


@part('road')
def build_road(args):
    reset_scene()
    mbs, crossings = road.build()
    objs = [m.build() for m in mbs]
    common.to_sea(objs)
    export(objs, 'baekyangro.glb', 'road')
    save_json({'crossings': crossings}, 'web/public/data/road_meta.json')


# --- the town, the plants, the props

def with_wheels(body, wheels):
    """a vehicle's objects: the body, then each wheel at its hub"""
    objs = [body]
    for w in wheels:
        o = w.build()
        o.name = w.name
        o.location = w.wheel_pos
        objs.append(o)
    return objs


def sharp_body(mb, degrees):
    ob = mb.build()
    ob.name = 'body'
    try:
        ob.data.set_sharp_from_angle(angle=math.radians(degrees))
    except Exception:             # (a Blender without it: the edges stay smooth)
        pass
    return ob


@part('town')
def build_town(args):
    """정문 밖 (blender/town.py): 성산로, the 경의선's bank and bridge, the town south of it; the city bus"""
    reset_scene()
    objs = [m.build() for m in town.build()]
    common.to_sea(objs)
    # 연세로's rows (blender/yrofront.py): baked as the halls are, for the shade in their window reveals and under their
    # eaves and the streaks down their walls (web/src/town.js binds them as baked); the rest of the town is not
    fronts = [o for o in objs if o.name.startswith('town_yro_fronts')]
    if args.bake and fronts:
        bake.bake(fronts)
    if objs:
        stats['town'] = tri_count(objs)
        # (2026-11-16) two files: the banks the walker and the trees stand on, loaded with the campus, and the rest
        # (houses, landmarks, signs, the bridge), which web/src/main.js loads after the loading screen
        is_bank = lambda o: o.name.startswith('town_bank')
        export([o for o in objs if is_bank(o)], 'campus_town_ground.glb')
        export([o for o in objs if not is_bank(o)], 'campus_town.glb', colors=args.bake and bool(fronts))
    reset_scene()
    mb, wheels = town.bus()
    export(with_wheels(mb.build(), wheels), 'props/bus.glb', 'bus')


@part('veg', 'veg:')
def build_trees(args):
    for sp in args.species or vegetation.SPECIES:
        for v in range(2):
            reset_scene()
            mb = vegetation.make_tree(sp, v)
            ob = mb.build()
            vegetation.apply_canopy_normals(ob, mb.leaf_center, mb.leaf_radii, domes=getattr(mb, 'leaf_domes', None))
            export([ob], f'veg/{sp}_{v}.glb', f'{sp}_{v}', colors=True)


@part('veg', 'shrubs')
def build_shrubs(args):
    """the clipped shrubs (blender/shrubs.py)"""
    for k in SHRUBS:
        reset_scene()
        ob = vegetation.make_shrub(k).build()
        export([ob], f'veg/{k}.glb', k, colors=True)
        # farther than 25 m (web/src/parked.js): a third of the cards, the body collapsed to 40 %
        export(shrubs.far_version(ob), f'veg/{k}_far.glb', colors=True)


@part('props')
def build_props(args):
    for name in PROPS:
        reset_scene()
        export([getattr(props, name)().build()], f'props/{name}.glb', name)


@part('props', 'cars')
def build_cars(args):
    import cars
    for k in CARS:
        reset_scene()
        mb, wheels = cars.build_car(k)
        body = sharp_body(mb, 38)
        objs = with_wheels(body, wheels)
        export(objs, f'props/car_{k}.glb', 'car_' + k)
        # the parked cars farther than 20 m (web/src/parked.js): a fifth of the triangles. The 4 cm loft stations merged
        # where the panels bend less than 10 degrees (within each material, sharp edges kept: the windows, trims and
        # lamps stay as they were), the wheels collapsed to 40 %. Alike from 20 m on; at 15 m only the rims show it
        for o in objs:
            d = o.modifiers.new('far', 'DECIMATE')
            d.decimate_type = 'DISSOLVE'
            d.angle_limit = math.radians(10)
            d.delimit = {'MATERIAL', 'SHARP'}
            o.modifiers.new('tri', 'TRIANGULATE')
            if o is not body:
                c = o.modifiers.new('wheel', 'DECIMATE')
                c.decimate_type = 'COLLAPSE'
                c.ratio = 0.4
                c.use_collapse_triangulate = True
        export(objs, f'props/car_{k}_far.glb')
        # and farther than 60 m (the bird's-eye views see the whole campus's lots, some 1,200 cars): a ninth of that
        export([cars.far2(objs)], f'props/car_{k}_far2.glb')


@part('props', 'cars')
def build_scooter(args):
    """the scooter (blender/bikes.py): the ridden ones and the parked ones are this one model"""
    import bikes
    reset_scene()
    mb, wheels, stand_ = bikes.scooter()
    body = sharp_body(mb, 40)
    st = stand_.build()
    objs = with_wheels(body, wheels)
    export(objs[:1] + [st] + objs[1:], 'props/scooter.glb', 'scooter')


@part('scooters')
def build_scooters(args):
    """스쿠터 태워주기's other two scooters (blender/scooters.py): web/src/scooter.js fetches them when a ride begins"""
    import scooters
    for name, make in scooters.MODELS.items():
        reset_scene()
        # (the tan seat is worn by nothing else on the campus: its colour rides in the GLB, not in materials.json)
        tan = bpy.data.materials.new('seat_tan')
        tan.use_nodes = True
        b = next(n for n in tan.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        b.inputs['Base Color'].default_value = (0.23, 0.115, 0.055, 1)
        b.inputs['Roughness'].default_value = 0.55
        common._matcache['seat_tan'] = tan
        mb, wheels = make()
        export(with_wheels(sharp_body(mb, 40), wheels), f'props/scooter_{name}.glb', f'scooter_{name}')


@part('polyhaven')
def build_polyhaven(args):
    """the phone booth: a CC0 Poly Haven prop decimated to the game's budget, its own PBR textures kept (JPEG).  (The bench
    and the bin are blender/props.py's now: the campus bench and green recycling box of the 2003 photos)"""
    name, src, ratio = 'payphone', 'korean_public_payphone_01', 0.06
    reset_scene()
    bpy.ops.import_scene.gltf(filepath=os.path.join(common.ROOT, 'assets_src', 'models', src, f'{src}_1k.gltf'))
    objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for o in objs:
        o.modifiers.new('dec', 'DECIMATE').ratio = ratio
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.convert(target='MESH')
    # the phone at its real size (74 cm) hung on the back wall's board of the booth (props.payphone_booth)
    bb = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
    cx = (max(v.x for v in bb) + min(v.x for v in bb)) / 2
    for o in objs:
        o.location = (o.location.x - cx, o.location.y - max(v.y for v in bb) + props.BOOTH_PHONE_Y, o.location.z - min(v.z for v in bb) + 0.92)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=False, scale=False)
    booth = props.payphone_booth().build()
    objs.append(booth)
    booth.select_set(True)
    for img in bpy.data.images:
        if img.size[0] > 512:
            img.scale(512, 512)
    stats[name] = tri_count(objs)
    path = os.path.join(OUT, 'props', f'{name}.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True,
                              export_image_format='JPEG', export_jpeg_quality=85, export_draco_mesh_compression_enable=True)
    print('exported', path, os.path.getsize(path) // 1024, 'KB')


def save_blend():
    """One editable Blender scene of the whole 1997 campus (buildings + landmarks + 백양로 + terrain)"""
    import numpy as np
    check_styles()
    reset_scene()
    generic_halls()
    landmark_halls()
    for mb in landmarks.amphitheater() + road.build()[0]:
        mb.build()
    H = np.load(os.path.join(common.ROOT, 'data', 'terrain_near.npy'))
    n = H.shape[0]
    half, step = CAMPUS['terrain']['near']['half'], CAMPUS['terrain']['near']['step']
    sub = range(40, n - 40)          # +-600 m around the campus
    verts = [(-half + i * step, -half + j * step, float(H[j, i])) for j in sub for i in sub]
    m = len(sub)
    faces = [(j * m + i, j * m + i + 1, (j + 1) * m + i + 1, (j + 1) * m + i) for j in range(m - 1) for i in range(m - 1)]
    me = bpy.data.meshes.new('terrain')
    me.from_pydata(verts, [], faces)
    me.materials.append(common.material('grass'))
    ob = bpy.data.objects.new('terrain', me)
    bpy.context.scene.collection.objects.link(ob)
    import preview
    preview.setup_world()
    path = os.path.join(common.ROOT, 'assets_src', 'yonsei1997_campus.blend')
    bpy.ops.wm.save_as_mainfile(filepath=path)
    print('saved', path)



def main():
    args = Args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    for names, fn in PARTS:
        if args.wants(names):
            fn(args)
    if args.blend:
        save_blend()
    print('STATS', json.dumps(stats))


if __name__ == '__main__':
    try:
        main()
    except Exception:
        traceback.print_exc()
        sys.exit(1)
