"""GPU-compressed copies (KTX2) of the textures a phone short of memory uploads (web/src/util.js LITE).

On a 4 GB iPhone the page's memory and what it asks of the GPU count against about one limit, and the textures were
the largest part of it: 251 MB in a long tour of the small-texture mode (TECH_NOTE.md 「4 GB 아이폰」). An image texture
goes up as RGBA, 4 bytes a pixel; a KTX2 file (Basis Universal) is transcoded in the page to a format the GPU reads as
it is: ETC2 (4 bits a pixel, 8 with alpha) or ASTC 4x4 (8 bits) on an iPhone, BC7 on a desktop. A quarter to an
eighth of the memory, at the size the page took before.

  etc1s   colour maps, roughness, the leaves, the signs (small files; a little blockier)
  uastc   normal maps, the statues' ORM, the ground's kinds (ground_*: each channel a weight), the sky (gradients)

Each copy is made from the very file the game asked for (a phone's copy where there is one: tools/mobile_textures.py),
at the size it was drawn down to (materials.js liteMax), its longest side, rounded to a multiple of 4, with mipmaps;
flipped here when the game asked for it flipped (a compressed texture cannot be flipped on upload).
It goes beside it as <stem>_lite.ktx2; tools/lite_sources.json records it with the source's sha1, and web/vite.config.js
offers it (materials.js liteKtx) only while that sha1 still matches: a source rewritten without its copy goes up as
an image, as before.

  python tools/lite_textures.py --from asked.json   add what a run of the game asked for: window.__texAsked of
                                                    play.html?lite&gpulog&touch (an iPhone's screen), after a tour
  python tools/lite_textures.py                     every copy that is missing or stale
  python tools/lite_textures.py --all               all of them again

Not the textures that stay in the page after they are up (`keep`: the people's, the baked sun maps; another WebGL
context takes them too) nor those drawn at full size.
"""
import hashlib, json, os, subprocess, sys, tempfile
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(ROOT, 'web/public')
RECORD = os.path.join(ROOT, 'tools/lite_sources.json')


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


def make(key, size, srgb, flip):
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
    mode = mode_of(key)
    out = os.path.join(PUB, ktx_name(key))
    with tempfile.TemporaryDirectory() as d:
        tmp = os.path.join(d, 'in.png')
        im.save(tmp)
        cmd = ['toktx', '--t2', '--genmipmap', '--assign_oetf', 'srgb' if srgb else 'linear', '--threads', '8']
        if mode == 'etc1s':
            cmd += ['--encode', 'etc1s', '--clevel', '4', '--qlevel', '255']
        else:
            cmd += ['--encode', 'uastc', '--uastc_quality', '2', '--uastc_rdo_l', '0.5', '--zcmp', '18']
        subprocess.run(cmd + [out, tmp], check=True)
    return out, mode, (nw, nh)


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


if __name__ == '__main__':
    main(sys.argv[1:])
