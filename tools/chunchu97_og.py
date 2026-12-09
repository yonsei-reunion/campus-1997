"""1997년 연세춘추 기사 목록 페이지(web/chunchu1997.html)의 공유 대표 이미지(og:image)를 만든다.

reference/연세춘추/ 의 1면 세 장(4월 · 5월 · 9월)을 조금씩 기울여 겹쳐 놓고, 왼쪽에 제목을 얹는다.
1200 × 630, 바탕은 연세 블루(#00205b). 글꼴은 Noto Sans CJK KR.

    python tools/chunchu97_og.py
"""
import os

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'reference', '연세춘추')
OUT = os.path.join(ROOT, 'web', 'public', 'og_chunchu.jpg')
FONT = '/usr/share/fonts/opentype/noto/NotoSansCJK-{}.ttc'
KR = 1                      # ttc 안의 Noto Sans CJK KR
W, H = 1200, 630
BG = (0, 32, 91)            # #00205b 연세 블루

# 뒤에서 앞으로: 파일, 폭(px), 기울기(도, 반시계 +), 왼쪽 위 자리
PAGES = [
    ('1997-04-14_제1315호_1면.jpg', 540, 6, (440, 30)),
    ('1997-05-12_제1317호_1면.jpg', 540, -5, (760, 10)),
    ('1997-09-22_제1324호_1면.jpg', 580, 2, (560, 56)),
]


def font(weight, size):
    return ImageFont.truetype(FONT.format(weight), size, index=KR)


def page(name, width, angle):
    im = Image.open(os.path.join(SRC, name)).convert('RGB')
    im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    im = im.convert('RGBA')
    return im.rotate(angle, resample=Image.BICUBIC, expand=True)


def main():
    out = Image.new('RGBA', (W, H), BG + (255,))
    for name, width, angle, (x, y) in PAGES:
        im = page(name, width, angle)
        shadow = Image.new('RGBA', im.size, (0, 0, 0, 0))
        shadow.putalpha(im.getchannel('A').point(lambda a: a * 0.55))
        shadow = shadow.filter(ImageFilter.GaussianBlur(10))
        out.alpha_composite(shadow, (x + 8, y + 12))
        out.alpha_composite(im, (x, y))

    d = ImageDraw.Draw(out)
    d.text((64, 190), '1997년', font=font('Bold', 64), fill='white')
    d.text((64, 268), '연세춘추', font=font('Black', 104), fill='white')
    d.text((68, 410), '25호 · 기사 1,059건', font=font('Medium', 36), fill=(200, 212, 235))
    d.text((68, 556), '연세대 신촌 캠퍼스 1997', font=font('Regular', 26), fill=(160, 176, 210))
    out.convert('RGB').save(OUT, quality=86, optimize=True, progressive=True)
    print(OUT, os.path.getsize(OUT))


if __name__ == '__main__':
    main()
