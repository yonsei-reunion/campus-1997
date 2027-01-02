"""What the loading screen downloads in place of two big files (docs/tech/성능.md 「성능: 시작 전에 받는 해 그림자 · 환경광」).

The baked sun map (assets/textures/sun_shadow.webp, lossless, 2.5 MB) comes after the start button; before it come
  sun_shadow_near.webp   the ground round the gate and 제1공학관 (NEAR) as it is, lossless
  sun_shadow_far.webp    the whole map at a third of its size (94 cm texels), lossy
which the game draws into one map of the full size (web/src/bakedshadow.js load), till the full one takes its place.
  sun_shadow_2k.webp     the whole map at the size a phone short of memory shows it (materials.js liteMax): that one
                         alone, before and after
The environment light (assets/hdri/env_1k_nosun.hdr, 1.0 MB gzip) comes as
  env_1k_nosun.webp      the same bytes as a lossless WebP: red, green and blue above, below them each pixel's shared
                         exponent as a grey (web/src/env.js)

Records each source's sha1 in tools/first_sources.json: web/vite.config.js offers the copies only while it matches (a
source made anew without its copies goes out whole, as before). tools/bake_sun_shadows.mjs runs this after a bake;
after blender/sky_bake.py run it by hand.

  python tools/first_textures.py
"""
import hashlib, json, os
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(ROOT, 'web/public')
RECORD = os.path.join(ROOT, 'tools/first_sources.json')
SUN, ENV = 'assets/textures/sun_shadow.webp', 'assets/hdri/env_1k_nosun.hdr'
# campus x0, y0, x1, y1 (m); the map's north-west corner and its texels a metre: bakedshadow.js SUN_RECT, SUN_SIZE
NEAR = (-330, -505, 130, -60)
WEST, NORTH, PER_M = -440, 745, 3.2
FAR = 3                 # the far map's texel in the map's own
LITE = 2048             # longest side
EXP0, EXP_STEP = 120, 16


def _sha1(key):
    with open(os.path.join(PUB, key), 'rb') as f:
        return hashlib.sha1(f.read()).hexdigest()


def _save(im, key, **k):
    im.save(os.path.join(PUB, key), 'WEBP', method=6, **k)
    print(f'{os.path.getsize(os.path.join(PUB, key)) / 1e3:.0f} KB', key)
    return key


def sun():
    m = Image.open(os.path.join(PUB, SUN)).convert('L')
    w, h = m.size
    x0, y0, x1, y1 = NEAR
    box = [round((x0 - WEST) * PER_M), round((NORTH - y1) * PER_M), round((x1 - WEST) * PER_M), round((NORTH - y0) * PER_M)]
    stem, s = os.path.splitext(SUN)[0], LITE / max(w, h)
    return {'near': _save(m.crop(box), stem + '_near.webp', lossless=True, quality=100), 'at': box[:2],
            'far': _save(m.resize((-(-w // FAR), -(-h // FAR)), Image.BOX), stem + '_far.webp', quality=90),
            'lite': _save(m.resize((round(w * s), round(h * s)), Image.BOX), stem + '_2k.webp', quality=90)}


def read_rgbe(path):
    b = open(path, 'rb').read()
    p = b.index(b'\n\n') + 2
    q = b.index(b'\n', p)
    _, h, _, w = b[p:q].split()
    h, w, p = int(h), int(w), q + 1
    out = np.zeros((h, 4, w), np.uint8)
    for y in range(h):
        assert b[p] == b[p + 1] == 2, 'an RLE scanline'
        p += 4
        for c in range(4):
            x = 0
            while x < w:
                n = b[p]
                if n > 128:
                    n -= 128
                    out[y, c, x:x + n] = b[p + 1]
                    p += 2
                else:
                    out[y, c, x:x + n] = np.frombuffer(b, np.uint8, n, p + 1)
                    p += 1 + n
                x += n
    return out.transpose(0, 2, 1)


def env():
    rgbe = read_rgbe(os.path.join(PUB, ENV))
    e = (rgbe[..., 3].astype(int) - EXP0) * EXP_STEP
    assert e.min() >= 0 and e.max() <= 255, 'the exponents do not fit: change EXP0, EXP_STEP'
    out = np.concatenate([rgbe[..., :3], np.repeat(e.astype(np.uint8)[..., None], 3, 2)])
    return {'copy': _save(Image.fromarray(out), ENV[:-4] + '.webp', lossless=True, quality=100), 'exp': [EXP0, EXP_STEP]}


if __name__ == '__main__':
    rec = {k: {**make(), 'sha': _sha1(k)} for k, make in ((SUN, sun), (ENV, env))}
    with open(RECORD, 'w') as f:
        json.dump(rec, f, indent=1)
        f.write('\n')
