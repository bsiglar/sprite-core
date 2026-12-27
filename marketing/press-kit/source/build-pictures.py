"""Renders ../pictures with the shared 3D kit (../../kit/kit.py): python3 build-pictures.py [--logos] [--draft] [--out folder] [name ...]

Needs `pip install bpy pillow`, the Inter font, and the screens from build-screens.js. Names are the keys of SCENES.
--logos puts the agents' real logos on the screens and "-logos" in the name: only for drafts, or once their owners said yes.
"""
import argparse
import os
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.environ.get('OPENCOMS_KIT', os.path.join(HERE, '../../kit')))
import kit  # noqa: E402
from PIL import Image  # noqa: E402
from screens import status_bar  # noqa: E402

FONT = '/usr/share/fonts/opentype/inter/Inter-Medium.otf'
DARK, YELLOW, LIGHT = '#1A202A', '#FFCA25', '#DFE3E9'
CLAY, SAND, INK = '#C9654A', '#D9D5CB', '#1B1D21'


def watch(screen, scale, at, turn, metal='silver', band=INK, model='classic'):
    w = getattr(kit, model)(screen, metal=metal, band=band, font=FONT)
    w.scale, w.location, w.rotation_euler = (scale,) * 3, at, (.1, 0, turn)


def phone(screen, scale, at, turn):
    app = Image.open(screen)
    app = status_bar(app.crop((0, round(app.width / 360 * 34), *app.size)))  # its upper 34 dp are left free for the bar
    with_bar = os.path.join(tempfile.gettempdir(), f'bar-{os.getpid()}-{os.path.basename(screen)}')
    app.save(with_bar)
    p = kit.phone(with_bar, aspect=app.height / app.width)
    p.scale, p.location, p.rotation_euler = (scale,) * 3, at, (.04, 0, turn)


def lineup(face, *_):
    watch(face('chatgpt'), 1.2, (-5.5, 2.2, 0), .32, 'graphite', CLAY, 'slim')
    watch(face('openclaw'), 1.2, (5.5, 2.2, 0), -.32, 'silver', SAND, 'pebble')
    watch(face('claude'), 1.62, (0, 0, 0), .12)


def watch_and_phone(face, home, _):
    phone(home, .72, (-3, 1.5, .1), .3)
    watch(face('claude'), 1.5, (3.1, -2, -1), -.25)


# name: (what is in it, backdrop, or None for a transparent picture, does it show an agent's logo)
SCENES = {
    'lineup': (lineup, DARK, True),
    'watch-and-phone': (watch_and_phone, YELLOW, True),
    'watch': (lambda f, *_: watch(f('claude'), 2, (0, 0, .1), .42), DARK, True),
    'inbox': (lambda _, __, i: phone(i, 1.02, (0, 0, -2.6), -.3), YELLOW, True),
    'answer': (lambda *_: watch(screen('answer'), 2, (0, 0, .1), -.3, 'silver', SAND, 'pebble'), LIGHT, False),
    'allow': (lambda *_: watch(screen('allow'), 2, (0, 0, .1), .25, 'graphite', INK, 'slim'), YELLOW, False),
    'recorder': (lambda *_: watch(screen('recording'), 2, (0, 0, .1), -.38, 'black'), DARK, False),
    'cutouts/trio': (lineup, None, True),
    'cutouts/watch-phone': (watch_and_phone, None, True),
    'cutouts/watch': (lambda f, *_: watch(f('claude'), 2, (0, 0, .1), .3), None, True),
}


def screen(name):
    return os.path.join(HERE, 'screens', f'{name}.png')


def render(name, logos, out, draft):
    build, back, _ = SCENES[name]
    end = '-logos' if logos else ''
    kit.studio(2400, 1500, back=back or DARK, samples=16 if draft else 40, clear=back is None)
    if back:
        kit.backdrop(back, floor=-14 if name == 'inbox' else -5.6)  # the inbox phone runs out of the picture
    build(lambda agent: screen(f'face-{agent}{end}'), screen(f'home{end}'), screen(f'inbox{end}'))
    path = os.path.join(out, f'{name}{end}.png')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    kit.save(path, 25 if draft else 100)
    picture = Image.open(path)
    if back is None:
        picture.crop(picture.getbbox()).save(path, optimize=True)
    else:
        picture.convert('RGB').save(path[:-4] + '.jpg', quality=93, subsampling=0)
        os.remove(path)


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('names', nargs='*', default=[])
    p.add_argument('--out', default=os.path.join(HERE, '../pictures'))
    p.add_argument('--logos', action='store_true')
    p.add_argument('--draft', action='store_true', help='small and quick, to check a layout')
    a = p.parse_args()
    for n in a.names or SCENES:
        if SCENES[n][2] or not a.logos:
            render(n, a.logos, os.path.abspath(a.out), a.draft)
