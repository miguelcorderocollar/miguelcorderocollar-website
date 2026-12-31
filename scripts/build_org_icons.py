#!/usr/bin/env python3
"""Build the small employer and university logos on the homepage, in the site's halftone.

The downloaded logos stay local in images/orgs/source/; projects/org-icons.json records
where each came from. Shapes are never changed, only tone, so dark logos read on the dark tile.
Requires Pillow and rsvg-convert.
"""
import json
import subprocess
from pathlib import Path

from PIL import Image

from preprocess_shader import DEFAULTS, render

ROOT = Path(__file__).resolve().parents[1]
BUILD = ROOT / 'images/orgs/normalized'
OUTPUT = ROOT / 'public/images/orgs'


def main():
    projects = json.loads((ROOT / 'projects/image-recipes.json').read_text(encoding='utf-8'))
    icon = projects['icon']
    settings = {**DEFAULTS, **projects['shader'], **icon['shader']}
    size = icon['size']
    BUILD.mkdir(parents=True, exist_ok=True)
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for item in json.loads((ROOT / 'projects/org-icons.json').read_text(encoding='utf-8'))['icons']:
        raster = BUILD / f'{item["id"]}-raster.png'
        subprocess.run(['rsvg-convert', '--width', '1024', '--height', '1024', '--keep-aspect-ratio',
                        '--output', str(raster), str(ROOT / item['source'])], check=True)
        logo = Image.open(raster).convert('RGBA')
        logo = logo.crop(logo.getchannel('A').getbbox())
        # Tone: the logo's own light and dark, spread between `floor` and white.
        alpha, grey = logo.getchannel('A'), logo.convert('L')
        low, high = grey.getextrema() if min(alpha.getextrema()) == 255 else masked_extrema(grey, alpha)
        floor, span = item['floor'] * 255, max(1, high - low)
        flat = high - low < 8

        def tone(value):
            share = 1 if flat else min(1, max(0, (value - low) / span))
            return round(floor + (255 - floor) * (1 - share if item.get('invert') else share))

        logo = Image.merge('RGBA', (*[grey.point(tone)] * 3, alpha))
        box = size - 2 * item['inset']
        logo.thumbnail((box, box), Image.Resampling.LANCZOS)
        canvas = Image.new('RGB', (size, size), projects['sourceBackground'])
        canvas.paste(logo, ((size - logo.width) // 2, (size - logo.height) // 2), logo)
        normalized = BUILD / f'{item["id"]}.png'
        canvas.save(normalized)
        output = OUTPUT / f'{item["id"]}.webp'
        # Detailed logos need a finer grid than the project icons.
        render(normalized, output, {**settings, 'cell': item.get('cell', settings['cell'])}, size, icon['quality'])
        print(f'{output.relative_to(ROOT)}: {output.stat().st_size:,} bytes')


def masked_extrema(grey, alpha):
    """Darkest and lightest tone of the solid parts, without the soft edges."""
    values = [g for g, a in zip(grey.tobytes(), alpha.tobytes()) if a > 250]
    return min(values), max(values)


if __name__ == '__main__':
    main()
