"""Small backdrops inside the recessed cases of 연세로's shops (blender/yrofront.py).

Seven 256 px squares and a strip of little signs. These suggest a trade, not a
record of any shop's actual stock or lettering. Built by make_textures.py shop_display.
"""
import random
from PIL import Image, ImageDraw, ImageFont


def atlas():
    out = Image.new('RGB', (1024, 512))
    rng = random.Random(199705)
    colours = ['#b34139', '#dfc28e', '#3f646e', '#748984', '#936341', '#cf8c57', '#c1bbb1', '#393244']

    def label(x, y, word, size, colour):
        font = ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc', size, index=1)
        draw.text((x, y), word, font=font, anchor='mm', fill=colour)

    for i, wall in enumerate(['#75422d', '#ac946d', '#262432', '#584136', '#8c7961', '#837969', '#535c58', '#262b29']):
        im = Image.new('RGB', (256, 256), wall)
        draw = ImageDraw.Draw(im)
        rect = draw.rectangle
        rect((0, 0, 255, 38), '#423b39')
        rect((0, 191, 255, 255), '#392e2a')
        for x in [36, 144]:
            rect((x, 18, x + 76, 22), '#fffce4' if i != 2 else '#7973a0')
        if i == 0:  # cafe, pendant lamps and a banquette
            for x in range(0, 256, 12):
                rect((x, 40, x + 1, 196), '#502b23')
            for x in [60, 191]:
                rect((x, 76, x + 46, 132), '#37271e')
                rect((x + 3, 79, x + 43, 129), '#dac6a0')
                rect((x + 7, 84, x + 39, 123), '#96a1a2')
                draw.ellipse((x + 13, 87, x + 21, 95), '#ffda9d')
                draw.polygon([(x + 7, 108), (x + 30, 91), (x + 39, 99), (x + 39, 123), (x + 7, 123)], '#48605b')
                draw.polygon([(x + 7, 98), (x + 39, 115), (x + 39, 123), (x + 7, 123)], '#77402b')
            for x in [38, 154]:
                rect((x, 8, x + 1, 79), '#291d1c')
                draw.ellipse((x - 13, 80, x + 13, 91), '#ffeb9d')
                draw.polygon([(x - 9, 70), (x + 9, 70), (x + 23, 85), (x - 23, 85)], '#cc6927')
            for x in range(0, 256, 43):
                draw.rounded_rectangle((x, 152, x + 41, 194), 6, '#473732')
        elif i == 1:  # eatery, menu cards, kitchen hatch and bowls
            rect((12, 92, 160, 173), '#393538')
            for x in range(16, 240, 32):
                rect((x, 54, x + 25, 82), '#f0dfb4')
                for y in (59, 63, 67, 71):
                    rect((x + 4, y, x + rng.randint(13, 22), y + 1), '#853325')
            for x in range(20, 150, 25):
                for k in range(rng.randint(1, 6)):
                    y = 169 - k * 5
                    draw.polygon([(x, y - 8), (x + 21, y - 8), (x + 17, y), (x + 4, y)], '#dfd6ba', '#8b8a7d')
            rect((0, 171, 255, 182), '#a96947')
        elif i == 2:  # arcade cabinets, marquees, CRTs and controls
            for x in (9, 90, 171):
                rect((x, 60, x + 75, 217), '#514b50')
                rect((x + 4, 65, x + 71, 84), rng.choice(colours))
                for a in range(10, 65, 8):
                    draw.polygon([(x + a, 80), (x + a + 4, 69), (x + a + 10, 69), (x + a + 6, 80)], '#dfc077')
                rect((x + 4, 87, x + 71, 148), '#15141d')
                draw.rounded_rectangle((x + 11, 93, x + 64, 138), 6, '#243769')
                for _ in range(24):
                    a, b = x + rng.randint(13, 58), rng.randint(98, 134)
                    rect((a, b, a + 4, b + 2), rng.choice(colours))
                rect((x, 152, x + 75, 166), '#9b9296')
                rect((x + 4, 170, x + 71, 217), '#383638')
                rect((x + 29, 176, x + 46, 198), '#191919')
                rect((x + 35, 180, x + 40, 184), '#c04e24')
                for a in (x + 12, x + 46):
                    draw.ellipse((a, 142, a + 6, 149), '#de342d')
                    rect((a + 2, 150, a + 4, 157), '#15141d')
                    rect((a + 14, 154, a + 21, 156), '#a62e28')
        elif i in (3, 4):  # cassettes or general merchandise
            rect((0, 42, 255, 205), '#332522')
            pitch = 17 if i == 3 else 37
            for y in range(198, 53, -pitch):
                for x in range(6, 244, 5 if i == 3 else 19):
                    w, h = (3, 13) if i == 3 else (16, rng.randint(14, 31))
                    rect((x, y - h, x + w, y), rng.choice(colours))
                    rect((x + 1, y - h + 3, x + w - 1, y - h + 6), '#d4c9b8')
                rect((0, y, 255, y + 2), '#bd966c')
            for x in (0, 124, 250):
                rect((x, 41, x + 4, 205), '#896442')
            if i == 3:
                rect((0, 41, 255, 66), '#633827')
                label(66, 53, '가요', 16, '#fff2c0')
                label(190, 53, 'POP', 16, '#fff2c0')
        elif i == 5:  # offices and unnamed shops, slats, folders and a counter
            for y in range(48, 134, 5):
                rect((0, y, 255, y + 2), '#c8c4ad')
            for x in [14, 62, 162]:
                rect((x, 113, x + 41, 153), '#b9ad98')
                rect((x + 7, 118, x + 33, 136), '#787568')
                rect((x + 18, 139, x + 23, 155), '#7e7565')
            rect((0, 155, 255, 169), '#684932')
        elif i == 6:  # rows of spectacles
            for y in range(78, 193, 27):
                rect((8, y - 20, 247, y), '#e5dcc6')
                for x in range(16, 232, 46):
                    c = rng.choice(['#443831', '#6e4c28', '#52322e'])
                    for a in (x, x + 19):
                        draw.ellipse((a, y - 14, a + 15, y - 5), outline=c, width=2)
                    rect((x + 15, y - 12, x + 19, y - 11), c)
        else:
            for j, (word, bg, ink) in enumerate([
                    ('영 업 중', '#fff5dc', '#9c2922'), ('미세요', '#275488', '#fff8eb'),
                    ('독수리당구장  2F ↑', '#21492e', '#f5ecc6'), ('신 보', '#9f2d2d', '#fff9dc')]):
                y = 64 * j
                rect((0, y, 255, y + 63), bg)
                rect((5, y + 5, 250, y + 58), outline=ink, width=2)
                label(128, y + 30, word, 27 if j == 2 else 38, ink)
        if i != 7:
            # Light from the ceiling falls off towards the toe of the case.
            shade = Image.new('L', (1, 256))
            shade.putdata([int(110 * (y / 255) ** 2) for y in range(256)])
            im.paste((14, 12, 16), (0, 0, 256, 256), shade.resize(im.size))
        out.paste(im, (i % 4 * 256, i // 4 * 256))
    return out
