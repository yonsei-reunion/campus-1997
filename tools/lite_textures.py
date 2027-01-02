"""GPU-compressed copies (KTX2) of the textures a phone short of memory uploads (web/src/util.js LITE), and of some
of those every other phone does (the last part below).

On a 4 GB iPhone the page's memory and what it asks of the GPU count against about one limit, and the textures were
the largest part of it: 251 MB in a long tour of the small-texture mode (docs/tech/성능.md 「4 GB 아이폰」). An image texture
goes up as RGBA, 4 bytes a pixel; a KTX2 file (Basis Universal) is transcoded in the page to a format the GPU reads as
it is: ETC2 (4 bits a pixel, 8 with alpha) or ASTC 4x4 (8 bits) on an iPhone, BC7 on a desktop. A quarter to an
eighth of the memory, at the size the page took before.

  etc1s   colour maps, roughness, the leaves, the signs (small files; a little blockier)
  uastc   normal maps, the statues' ORM, the ground's kinds (ground_*: each channel a weight), the sky (gradients)

Each copy is made from the very file the game asked for (a phone's copy where there is one: tools/mobile_textures.py),
at the size it was drawn down to (materials.js liteMax), its longest side, rounded to a multiple of 4, with mipmaps;
flipped here when the game asked for it flipped (a compressed texture cannot be flipped on upload).
It goes beside it as <stem>_lite.ktx2; tools/lite_sources.json records it with the source's sha1, and web/vite.config.js
offers it (materials.js ktxCopy) only while that sha1 still matches: a source rewritten without its copy goes up as
an image, as before.

  python tools/lite_textures.py --from asked.json   add what a run of the game asked for: window.__texAsked of
                                                    play.html?lite&gpulog&touch (an iPhone's screen), after a tour
  python tools/lite_textures.py                     every copy that is missing or stale
  python tools/lite_textures.py --all               all of them again

Not the textures that stay in the page after they are up (`keep`: the people's, the baked sun maps; another WebGL
context takes them too) nor those drawn at full size.

The other phones (PHONE below: <stem>_phone.ktx2, tools/phone_ktx_sources.json, materials.js KTX) take a copy at the
very size they had the image, of the kinds whose file does not grow much and whose look stays (docs/tech/성능.md 「성능:
폰의 압축 텍스처」): the leaves of every season, the green shrubs, the roughness maps, the statues' ORM as ETC1S;
signs, posters and shop fronts as UASTC (ETC1S blurs the letters, 25 dB). Not the shrubs in flower (ETC1S has
one hue in a block of 4 x 4: red flowers among green ran together a few metres off), the statues' colour maps (green
patches on the bronze from 2 m), the roughness of the asphalt and the grey plaster (PHONE_NOT: their glints against the
sun went dull), the normal maps (UASTC is five times the file, ETC1S 31 dB) nor the walls' and ground's colour maps.
Their mipmaps are the box's, as the GPU makes an image's. The record also has the image's mean colour, which the far
stand-ins read off an image (web/src/farlod.js texMean) and cannot off a compressed texture. The set is these patterns,
not a run of the game: any run of this file makes those missing or stale.
"""
import glob, hashlib, json, os, subprocess, sys, tempfile
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(ROOT, 'web/public')
RECORD = os.path.join(ROOT, 'tools/lite_sources.json')
PHONE_RECORD = os.path.join(ROOT, 'tools/phone_ktx_sources.json')
PHONE_SIZE = 1024                       # (materials.js MOBILE_MAX_TEX)
TEX = 'assets/textures/'
# (pattern, mode, sRGB, ETC1S quality) of the file a phone asks for (its smaller copy where there is one:
# tools/mobile_textures.py). The quality is where the file stays near the WebP's: what is taken before the start button
# grows by under 1 MB with all of them
PHONE = [(TEX + 'leaf_*.png', 'etc1s', True, 255), (TEX + 'hedge_boxwood.jpg', 'etc1s', True, 192),
         (TEX + 'hedge_azalea_summer.jpg', 'etc1s', True, 192), (TEX + 'pbr/*/rough_512.jpg', 'etc1s', False, 128),
         (TEX + 'statues/*_orm.jpg', 'etc1s', False, 255)]
PHONE_NOT = [TEX + 'pbr/asphalt_02/rough_512.jpg', TEX + 'pbr/grey_plaster/rough_512.jpg']
PHONE += [(TEX + n, 'uastc', True, None) for n in (
    'back97.png', 'banner_halls.png', 'church97.jpg', 'lane13.png', 'lane97_1k.png', 'notice_posters.png', 'plates.png',
    'shop_display.png', 'sign_mouth.png', 'sign_roof.png', 'sign_rotary.png', 'sign_sinchon2.png', 'sign_ssnorth97.png',
    'sign_station.png', 'sign_yonseiro_1k.png', 'sign_yro97_1k.png', 'taerim97.png')]


def _sha1(path):
    with open(path, 'rb') as f:
        return hashlib.sha1(f.read()).hexdigest()


def mode_of(key):
    name = os.path.basename(key)
    if 'nor' in name.split('.')[0].split('_') or name.startswith('nor') or '_orm' in name:
        return 'uastc'
    if name.startswith('ground_') or '/hdri/' in key:
        return 'uastc'
    return 'etc1s'


def ktx_name(key):
    return key.rsplit('.', 1)[0] + '_lite.ktx2'


def mean_of(im, srgb):
    """The mean linear colour as farlod.js texMean has it: the image drawn down to 8 x 8, made linear if sRGB."""
    a = np.asarray(im.convert('RGB').resize((8, 8), Image.BOX), dtype=float) / 255
    if srgb:
        a = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
    return [round(float(v), 4) for v in a.mean(axis=(0, 1))]


def make(key, size, srgb, flip, mode=None, out=None, more=(), threads=8, q=255):
    src = os.path.join(PUB, key)
    im = Image.open(src)
    alpha = im.mode in ('RGBA', 'LA') or (im.mode == 'P' and 'transparency' in im.info)
    im = im.convert('RGBA' if alpha else 'RGB')
    w, h = im.size
    s = min(1.0, size / max(w, h))
    nw, nh = max(4, round(w * s / 4) * 4), max(4, round(h * s / 4) * 4)
    if (nw, nh) != (w, h):
        im = im.resize((nw, nh), Image.LANCZOS)
    if flip:
        im = im.transpose(Image.FLIP_TOP_BOTTOM)
    mode = mode or mode_of(key)
    out = os.path.join(PUB, out or ktx_name(key))
    with tempfile.TemporaryDirectory() as d:
        tmp = os.path.join(d, 'in.png')
        im.save(tmp)
        cmd = ['toktx', '--t2', '--genmipmap', '--assign_oetf', 'srgb' if srgb else 'linear', '--threads', str(threads), *more]
        if mode == 'etc1s':
            cmd += ['--encode', 'etc1s', '--clevel', '4', '--qlevel', str(q)]
        else:
            cmd += ['--encode', 'uastc', '--uastc_quality', '2', '--uastc_rdo_l', '0.5', '--zcmp', '18']
        subprocess.run(cmd + [out, tmp], check=True)
    return out, mode, (nw, nh)


def phones(every):
    """The other phones' copies: every one that is missing or stale, and those of files gone taken out."""
    rec, out = {}, {}
    if os.path.exists(PHONE_RECORD):
        with open(PHONE_RECORD) as f:
            rec = json.load(f)
    for pat, mode, srgb, q in PHONE:
        for src in sorted(glob.glob(os.path.join(PUB, pat))):
            key = os.path.relpath(src, PUB).replace(os.sep, '/')
            if key in PHONE_NOT:
                continue
            ktx = key.rsplit('.', 1)[0] + '_phone.ktx2'
            want = [ktx, PHONE_SIZE, mode, srgb, False, _sha1(src)]
            if not every and rec.get(key, [])[:6] == want and os.path.exists(os.path.join(PUB, ktx)):
                out[key] = rec[key]
                continue
            made, _, wh = make(key, PHONE_SIZE, srgb, False, mode, ktx, ('--filter', 'box'), 4, q)
            with Image.open(src) as im:
                out[key] = want + [mean_of(im, srgb)]
            print(f'{os.path.getsize(made) // 1024:6d} KB {mode:5s} {wh[0]}x{wh[1]} {ktx}', flush=True)
    for key in rec.keys() - out.keys():
        print('gone', key)
        if os.path.exists(os.path.join(PUB, rec[key][0])):
            os.remove(os.path.join(PUB, rec[key][0]))
    with open(PHONE_RECORD, 'w') as f:
        json.dump(out, f, indent=1, sort_keys=True)
        f.write('\n')


def main(argv):
    rec = {}
    if os.path.exists(RECORD):
        with open(RECORD) as f:
            rec = json.load(f)
    every = '--all' in argv
    if '--from' in argv:
        with open(argv[argv.index('--from') + 1]) as f:
            asked = json.load(f)
        for a in asked:
            if a.get('keep') or not a.get('max'):
                continue
            key = a['url'].split('?')[0].lstrip('./')
            if key.endswith('.webp'):
                for ext in ('.jpg', '.png'):
                    if os.path.exists(os.path.join(PUB, key[:-5] + ext)):
                        key = key[:-5] + ext
                        break
            if not os.path.exists(os.path.join(PUB, key)):
                print('no file', key)
                continue
            want = [ktx_name(key), a['max'], mode_of(key), bool(a['srgb']), bool(a['flipY'])]
            old = rec.get(key)
            if old and old[:5] != want:
                if old[1:5] != want[1:5]:
                    print('asked two ways, keeping the first:', key, old[1:5], want[1:5])
                continue
            rec.setdefault(key, want + [''])
    for key, (ktx, size, mode, srgb, flip, sha) in sorted(rec.items()):
        src = os.path.join(PUB, key)
        if not os.path.exists(src):
            print('gone', key)
            continue
        now = _sha1(src)
        if not every and now == sha and os.path.exists(os.path.join(PUB, ktx)):
            continue
        out, mode2, wh = make(key, size, srgb, flip)
        rec[key] = [ktx, size, mode2, srgb, flip, now]
        print(f'{os.path.getsize(out) // 1024:6d} KB {mode2:5s} {wh[0]}x{wh[1]} {ktx}')
    with open(RECORD, 'w') as f:
        json.dump(rec, f, indent=1, sort_keys=True)
        f.write('\n')
    phones(every)


if __name__ == '__main__':
    main(sys.argv[1:])
