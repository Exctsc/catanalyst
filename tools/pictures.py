#!/usr/bin/env python3
"""Turn renders into the board's pictures.

    python3 tools/pictures.py <folder with the renders> <name of the look>

They go to src/art/<look>. The usual look is soft-glass; any other is shown by the address, "?look=<name>",
and may hold only the pictures in which it differs. Its night, for the dark colours, is a folder of its own with
"-night" after the name: soft-glass-night.

The renders are transparent PNGs, 6 px or more to a board unit, named as in src/components/pictures.js:
tile-wood, tile-brick, tile-sheep, tile-wheat, tile-ore, tile-desert, tile-back, robber, settlement, city,
road-up, road-right (rising to the right), road-left (falling to the right), and disc, the plate under a number.
Harbours: port-any (3:1), port-wood and so on, with an empty plate for the rate, and their jetties, pier-27 and so on,
named after the degrees they rise from pointing right.
Each picture is split in two: the thing itself, and the shadow it casts, which is shared by the four colours
(by all tiles: the one of tile-back, and by all harbours) and small, for it is soft.

Settlement, city and roads are rendered once, in neutral grey: mid grey becomes the player's colour, darker
stays shade, white stays shine. Without a disc.png one is made here. Needs Pillow.
"""
import sys
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter

# Files are named after the colour in a saved game and painted in the calmer shade shown for it (SHADES in pictures.js).
COLOURS = {'e74c3c': 'cb4b45', '3498db': '3f82c6', '2ecc71': '37a56b', 'f39c12': 'e59a34'}
NIGHT = {'e74c3c': 'ee6362', '3498db': '63a2e8', '2ecc71': '4fc488', 'f39c12': 'f2b24c'}  # as NIGHT_SHADES
UNITS = {'tile': (126, 147), 'robber': (90, 90), 'settlement': (70, 70), 'city': (90, 90), 'road': (70, 70), 'disc': (48, 48), 'port': (70, 80), 'pier': (70, 70)}  # as CANVAS in pictures.js
SHARP = {'tile': 4, 'robber': 5, 'settlement': 5, 'city': 5, 'road': 5, 'disc': 6, 'shadow': 2, 'port': 4, 'pier': 4}  # px to a unit in the app
# A tile on its own gets no light from its neighbours, so all is lifted a little, to look as it does among them.
LIFT = 0.86
COLOUR = 1.12
SHADE, NIGHT_SHADE = (40, 31, 20), (8, 14, 19)  # a warm shadow for a warm table, a cold one for dark blue
GREY = 148  # what a plain side of a grey piece comes out as; this much is the player's colour itself
RISE = {'settlement': 18.8, 'city': 23.6}  # as RISE in pictures.js
PIECES = ['settlement', 'city', 'road-up', 'road-right', 'road-left']
PLAIN = [f'tile-{t}' for t in ('wood', 'brick', 'sheep', 'wheat', 'ore', 'desert', 'back')] + ['robber', 'disc'] + [f'port-{t}' for t in ('any', 'wood', 'brick', 'sheep', 'wheat', 'ore')] + [f'pier-{way}' for way in (27, 33, 87, 93, 147, 153, 52, 128)]
SHARED = {'tile': 'tile-back', 'port': 'port-brick'}  # one shadow for all of a kind: this one's


def tint(picture, colour):
    grey, alpha = picture.convert('L'), picture.getchannel('A')
    def ramp(c):
        return [round(c * v / GREY) if v < GREY else round(c + (255 - c) * (v - GREY) / (255 - GREY)) for v in range(256)]
    return Image.merge('RGBA', [grey.point(ramp(int(colour[i:i + 2], 16))) for i in (0, 2, 4)] + [alpha])


def disc(k=20):
    """A glossy white pebble, lit from the top left, with its shadow."""
    size, middle = 48 * k, 24 * k
    def round_(r, dy=0, blur=0, dx=0):
        mask = Image.new('L', (size, size))
        ImageDraw.Draw(mask).ellipse((middle + (dx - r) * k, middle + (dy - r) * k, middle + (dx + r) * k, middle + (dy + r) * k), fill=255)
        return mask.filter(ImageFilter.GaussianBlur(blur * k)) if blur else mask
    def lay(colour, mask, much=1.0):
        out.alpha_composite(Image.merge('RGBA', [Image.new('L', (size, size), c) for c in colour] + [mask.point(lambda v: round(v * much))]))
    out = Image.new('RGBA', (size, size))
    lay((64, 48, 30), round_(16.6, 3.4, 2.2, 1.4), 0.42)
    body = ImageChops.lighter(round_(16.4, 1.6), round_(16.4, -0.6))
    lay((203, 196, 187), body)
    lay((255, 255, 255), ImageChops.multiply(body, round_(16.2, -1.0, 0.9)))
    lay((226, 221, 214), ImageChops.multiply(body, ImageChops.invert(round_(15.4, -2.0, 1.6, -0.8))), 0.75)
    shine = ImageChops.subtract(round_(14.2, -0.9, 0.35), round_(14.6, 1.0, 0.7, 0.6))
    lay((255, 255, 255), shine)
    return out


def split(picture, shade):
    """The thing without its shadow, and the shadow alone, which goes on for a little under the thing."""
    alpha = picture.getchannel('A')
    thing = alpha.point(lambda v: max(0, min(255, round((v - 215) * 255 / 35))))
    shadow, inside = alpha.point(lambda v: v if 4 <= v < 215 else 0), alpha.point(lambda v: 255 if v >= 215 else 0).filter(ImageFilter.MaxFilter(5))
    shadow = Image.composite(Image.new('L', alpha.size), shadow, inside)
    for _ in range(5):
        shadow = Image.composite(shadow.filter(ImageFilter.MaxFilter(7)), shadow, inside)
    picture = ImageEnhance.Color(picture.convert('RGB').point(lambda v: round(255 * (v / 255) ** LIFT))).enhance(COLOUR)
    picture.putalpha(thing)
    return picture, Image.merge('RGBA', [Image.new('L', alpha.size, c) for c in shade] + [shadow.filter(ImageFilter.GaussianBlur(1.5))])


def whiten(harbour, k):
    """The plate for the rate as white as the ones under the numbers. Its edge keeps its shade. `k`: px to a unit."""
    face = Image.new('L', harbour.size)
    x, y = harbour.width / 2, harbour.height / 2
    ImageDraw.Draw(face).rounded_rectangle((x - 15.8 * k, y + 5.8 * k, x + 15.8 * k, y + 20.6 * k), 7.4 * k, fill=205)
    harbour.paste((255, 255, 255), (0, 0), ImageChops.multiply(face.filter(ImageFilter.GaussianBlur(0.7 * k)), harbour.getchannel('A')))


def save(picture, to, units, sharp, edge=100):
    # Shrunk with its see-through part weighed in, so no dark or pale line is left round the edge.
    picture.convert('RGBa').resize((units[0] * sharp, units[1] * sharp), Image.LANCZOS).convert('RGBA').save(to, quality=82, method=4, alpha_quality=edge)


def main(source, out):
    out.mkdir(parents=True, exist_ok=True)
    colours, shade = (NIGHT, NIGHT_SHADE) if out.name.endswith('-night') else (COLOURS, SHADE)
    for name in PLAIN + PIECES:
        file, kind = source / f'{name}.png', name.split('-')[0]
        if not file.exists() and name != 'disc':
            print(f'{name}: no render')
            continue
        picture = Image.open(file).convert('RGBA') if file.exists() else disc()
        w, h = UNITS[kind]
        if abs(picture.width / picture.height - w / h) > 0.01:
            sys.exit(f'{name}: {picture.width} x {picture.height} is not the shape of {w} x {h}')
        thing, shadow = split(picture, shade)
        if kind == 'port':
            whiten(thing, picture.width / w)
        if name in RISE and (rise := h / 2 - thing.getchannel('A').point(lambda v: 255 * (v > 128)).getbbox()[1] * h / picture.height) > RISE[name] + 0.5:
            print(f'{name}: rises {rise:.1f} units, more than {RISE[name]}: its roof will lie over the pips of the number behind it')
        for colour in colours if name in PIECES else [None]:
            save(tint(thing, colours[colour]) if colour else thing, out / (f'{name}-{colour}.webp' if colour else f'{name}.webp'), (w, h), SHARP[kind], 60 if kind == 'pier' else 100)  # there are many jetties: fewer steps in their edge save a quarter
        if SHARED.get(kind, name) == name:
            save(shadow, out / f"{kind if kind in SHARED else name}-shadow.webp", (w, h), SHARP['shadow'])
    files = sorted(out.glob('*.webp'))
    print(f'{len(files)} pictures in {out}, {sum(f.stat().st_size for f in files) // 1024} KB')


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(Path(sys.argv[1]), Path(__file__).resolve().parent.parent / 'src/art' / sys.argv[2])
