#!/usr/bin/env python3
"""Turn renders into the board's pictures.

    python3 tools/pictures.py <folder with the renders> [src/art]

The renders are transparent PNGs, 10 px to a board unit, named as in src/components/pictures.js:
tile-forest, tile-hills, tile-pasture, tile-fields, tile-mountains, tile-desert, tile-hidden, robber,
settlement, city, road-up, road-rise, road-fall. The last five are rendered once, in neutral grey:
mid grey becomes the player's colour, darker stays shade, white stays shine.
A render that is missing is skipped, and the app keeps drawing that one. Needs Pillow.
"""
import sys
from pathlib import Path
from PIL import Image

COLOURS = ['e74c3c', '3498db', '2ecc71', 'f39c12']  # as COLOURS in src/game/gameState.js
UNITS = {'tile': (120, 140), 'robber': (50, 50), 'settlement': (40, 40), 'city': (50, 50), 'road': (60, 60)}  # as CANVAS in pictures.js
SHARP = {'tile': 5, 'robber': 8, 'settlement': 8, 'city': 8, 'road': 6}  # px to a unit in the app
PIECES = ['settlement', 'city', 'road-up', 'road-rise', 'road-fall']
TILES = [f'tile-{t}' for t in ('forest', 'hills', 'pasture', 'fields', 'mountains', 'desert', 'hidden')]


def tint(picture, colour):
    grey, alpha = picture.convert('L'), picture.getchannel('A')
    def ramp(c):
        return [round(c * v / 127.5) if v < 127.5 else round(c + (255 - c) * (v - 127.5) / 127.5) for v in range(256)]
    return Image.merge('RGBA', [grey.point(ramp(int(colour[i:i + 2], 16))) for i in (0, 2, 4)] + [alpha])


def main(source, out):
    out.mkdir(parents=True, exist_ok=True)
    for name in TILES + ['robber'] + PIECES:
        file, kind = source / f'{name}.png', name.split('-')[0]
        if not file.exists():
            print(f'{name}: no render, stays drawn')
            continue
        picture = Image.open(file).convert('RGBA')
        w, h = UNITS[kind]
        if abs(picture.width / picture.height - w / h) > 0.01:
            sys.exit(f'{name}: {picture.width} x {picture.height} is not the shape of {w * 10} x {h * 10}')
        # Shrunk with its see-through part weighed in, so no dark or pale line is left round the edge.
        picture = picture.convert('RGBa').resize((w * SHARP[kind], h * SHARP[kind]), Image.LANCZOS).convert('RGBA')
        for colour in COLOURS if name in PIECES else [None]:
            to = out / (f'{name}-{colour}.webp' if colour else f'{name}.webp')
            (tint(picture, colour) if colour else picture).save(to, quality=88, method=6)
            print(f'{to.name}: {to.stat().st_size // 1024} KB')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]), Path(sys.argv[2] if len(sys.argv) > 2 else 'src/art'))
