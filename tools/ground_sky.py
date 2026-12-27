"""땅의 하늘 가림 지도: 땅의 점마다 하늘빛을 얼마나 받는지(1 트임 .. 0 막힘)를 web/public/assets/textures/ground_dry.png 의
알파 채널에 쓴다(땅 셰이더의 텍스처를 늘리지 않으려고 있는 그림에 넣음. 같은 사각형, 1 m 텍셀).

- 건물: 발자국과 높이(campus.json)로 16 방위의 하늘 끝 각을 구해, 수평면이 받는 하늘빛(cos 가중)의 비율로
- 나무: 수관을 공으로 어림해 blender/bake.py `_crown_shade` 와 같은 식으로(두 면을 지나며 CROWN_PASS ** 2 만큼 비침)
- 발자국 안의 텍셀은 가까운 바깥 값(벽 밑이 두 값 사이에서 번지지 않게)
- BOUNCE: 가린 것(벽 · 잎 · 옆의 땅)이 되비추는 몫. 다 막혀도 이만큼은 남는다

build_campus.py 가 끝에서 부른다. 건물의 높이나 나무의 크기만 바꿔 다시 볼 때는 손으로:
  .venv/bin/python tools/ground_sky.py && .venv/bin/python tools/lite_textures.py
"""
import ast
import json
import os

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PNG = 'web/public/assets/textures/ground_dry.png'
BOUNCE = 0.15
AZ = 16
STEPS = (1, 2, 3, 4.5, 6.5, 9, 13, 18, 26, 38)      # m


def _literal(path, name):
    """blender/ 의 상수를 bpy 없이 읽는다"""
    for node in ast.parse(open(os.path.join(ROOT, path)).read()).body:
        if isinstance(node, ast.Assign) and getattr(node.targets[0], 'id', None) == name:
            return eval(compile(ast.Expression(node.value), path, 'eval'), {'dict': dict})
    raise KeyError(name)


def sky_map(campus, near):
    """campus: campus.json, near: terrain_near(해발) -> (h, w) 0 .. 1, 첫 줄이 북쪽"""
    S, T = campus['splat'], campus['terrain']['near']
    w, h = round(S['x1'] - S['x0']), round(S['y1'] - S['y0'])
    x, y = S['x0'] + 0.5 + np.arange(w), S['y1'] - 0.5 - np.arange(h)
    gx, gy = np.meshgrid(x, y)
    half, cell = T['half'], T['step']
    ground = ndimage.map_coordinates(near, [(gy + half) / cell, (gx + half) / cell], order=1, mode='nearest')
    top = ground.copy()
    inside = np.zeros((h, w), bool)
    for b in campus['buildings']:
        im = Image.new('1', (w, h))
        ImageDraw.Draw(im).polygon([(px - S['x0'] - 0.5, S['y1'] - 0.5 - py) for px, py in b['footprint']], fill=1)
        m = np.asarray(im)
        inside |= m
        top[m] = np.maximum(top[m], b['base'] + b['height'])
    lost = np.zeros((h, w))
    for k in range(AZ):
        a = 2 * np.pi * (k + 0.5) / AZ
        tan = np.zeros((h, w))
        for d in STEPS:
            seen = ndimage.shift(top, (np.sin(a) * d, -np.cos(a) * d), order=0, mode='nearest')
            tan = np.maximum(tan, (seen - ground - 0.5) / d)
        lost += tan ** 2 / (1 + tan ** 2)
    sky = 1 - lost / AZ
    species, keep = _literal('blender/vegetation.py', 'SPECIES'), 1 - _literal('blender/bake.py', 'CROWN_PASS') ** 2
    reach = 25
    for sp, tx, ty, sc, *_ in campus['trees']:
        s = species.get(sp)
        c, r = int(tx - S['x0']), int(S['y1'] - ty)
        if s is None or not (-reach < c < w + reach and -reach < r < h + reach):
            continue
        win = (slice(max(0, r - reach), r + reach + 1), slice(max(0, c - reach), c + reach + 1))
        if not (0 <= c < w and 0 <= r < h):
            continue
        R = (s['rx'] ** 2 * s['rz']) ** (1 / 3) * sc
        dz = ground[r, c] - 0.05 + s['cz'] * sc - ground[win]
        d = np.sqrt((gx[win] - tx) ** 2 + (gy[win] - ty) ** 2 + dz ** 2)
        s2 = (R / np.maximum(d, R * 1.05)) ** 2
        cs, sn = dz / np.maximum(d, 1e-6), np.sqrt(s2)
        f = np.where(cs > sn, cs, np.where(cs > -sn, (cs + sn) ** 2 / (4 * sn), 0))
        sky[win] *= 1 - keep * np.clip((reach - d) / 5, 0, 1) * np.clip(s2 * f, 0, 1)
    near_out = ndimage.distance_transform_edt(inside, return_distances=False, return_indices=True)
    sky = sky[tuple(near_out)]
    deep = ndimage.binary_erosion(inside, iterations=3)
    sky[deep] = 0.5                                     # (건물 밑 깊은 곳: 보이지 않으니 한 값으로)
    return BOUNCE + (1 - BOUNCE) * ndimage.gaussian_filter(sky, 0.7)


def write(campus, near, png):
    """png(ground_dry.png)의 R · G · B 는 두고 알파만 새로"""
    rgb = np.asarray(Image.open(png).convert('RGB'))
    sky = sky_map(campus, near)
    assert sky.shape == rgb.shape[:2], (sky.shape, rgb.shape)
    a = (np.clip(sky, 0, 1) * 31).round().astype(np.uint8) * 8 + 7        # (32단계면 하늘빛의 3 %씩: 파일이 작아짐)
    Image.fromarray(np.dstack((rgb, a)), 'RGBA').save(png, optimize=True)
    print('땅의 하늘 가림: 평균 %.2f, 0.9 넘게 트인 곳 %.0f %%, 0.5 밑 %.0f %%' % (
        sky.mean(), 100 * (sky > 0.9).mean(), 100 * (sky < 0.5).mean()))


if __name__ == '__main__':
    write(json.load(open(os.path.join(ROOT, 'web/public/data/campus.json'))),
          np.load(os.path.join(ROOT, 'data/terrain_near.npy')), os.path.join(ROOT, PNG))
