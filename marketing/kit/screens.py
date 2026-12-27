"""Puts the phone's own status bar above an app screen, which the app's tests leave out: python3 screens.py in.png out.png"""
import sys
from PIL import Image, ImageDraw, ImageFont

FONT = '/usr/share/fonts/opentype/inter/Inter-SemiBold.otf'


def status_bar(im, clock='9:41', font=FONT):
    im = im.convert('RGB')
    u = im.width / 360  # one dp
    bar = round(34 * u)
    out = Image.new('RGB', (im.width, im.height + bar), im.getpixel((2, 2)))
    out.paste(im, (0, bar))
    d = ImageDraw.Draw(out)
    white, y = '#E9ECF1', 20 * u
    d.text((26 * u, y), clock, white, ImageFont.truetype(font, round(14 * u)), anchor='lm')
    x = im.width - 26 * u
    d.rounded_rectangle((x - 21 * u, y - 5 * u, x - 2 * u, y + 5 * u), 3 * u, white)
    d.rounded_rectangle((x - 1.2 * u, y - 2 * u, x + .4 * u, y + 2 * u), 1 * u, white)
    x -= 29 * u
    for i in range(4):
        d.rounded_rectangle((x - (3 - i) * 4 * u - 2.6 * u, y + 5 * u - (i + 1) * 2.5 * u, x - (3 - i) * 4 * u, y + 5 * u), .6 * u, white)
    x -= 28 * u
    for r in (8.4, 5.4, 2.4):
        d.arc((x - r * u, y + 4.6 * u - r * u, x + r * u, y + 4.6 * u + r * u), 226, 314, white, round(1.9 * u))
    return out


if __name__ == '__main__':
    status_bar(Image.open(sys.argv[1])).save(sys.argv[2])
