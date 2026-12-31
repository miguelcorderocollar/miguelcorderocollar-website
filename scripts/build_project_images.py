#!/usr/bin/env python3
"""Build small project images with the site's halftone shader.

Requires Pillow and rsvg-convert for SVG inputs. Use --fetch-sources to retrieve
the pinned public icons recorded in projects/image-recipes.json.
"""
import argparse
import json
import subprocess
from pathlib import Path
from urllib.request import urlopen

from PIL import Image, ImageOps
from preprocess_shader import DEFAULTS, render

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'public'


def build_icon(item, raster, recipe, settings, normalized_dir, output_dir):
    """The small homepage icon: its own crop and dot grid, never a shrunken halftone."""
    icon = recipe['icon']
    size = icon['size']
    with Image.open(raster) as original:
        image = ImageOps.exif_transpose(original).convert('RGBA')
    side = round(min(image.size) * item['iconCrop'])
    left, top = (image.width - side) // 2, (image.height - side) // 2
    image = image.crop((left, top, left + side, top + side)).resize((size, size), Image.Resampling.LANCZOS)
    canvas = Image.new('RGB', (size, size), recipe['sourceBackground'])
    canvas.paste(image, (0, 0), image)
    normalized = normalized_dir / f'{item["id"]}-icon.png'
    canvas.save(normalized)
    output = output_dir / f'{item["id"]}-icon.webp'
    render(normalized, output, {**settings, **icon['shader']}, size, icon['quality'])
    print(f'{output.relative_to(ROOT)}: {size}×{size}, {output.stat().st_size:,} bytes')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--fetch-sources', action='store_true')
    args = parser.parse_args()
    recipe = json.loads((ROOT / 'projects/image-recipes.json').read_text())
    size = recipe['size']
    settings = {**DEFAULTS, **recipe['shader']}
    normalized_dir = ROOT / 'images/projects/normalized'
    output_dir = PUBLIC / 'images/projects/processed'
    normalized_dir.mkdir(parents=True, exist_ok=True)
    output_dir.mkdir(parents=True, exist_ok=True)
    for item in recipe['images']:
        source_path = Path(item['source'])
        # Recipe sources under projects/symbols are published assets now;
        # downloaded/private sources under images/projects/source stay in ROOT.
        source_root = PUBLIC if source_path.parts[:2] == ('projects', 'symbols') else ROOT
        source = source_root / source_path
        if args.fetch_sources and item.get('sourceUrl'):
            source.parent.mkdir(parents=True, exist_ok=True)
            with urlopen(item['sourceUrl'], timeout=30) as response:
                source.write_bytes(response.read())
        if not source.is_file():
            hint = ' (run with --fetch-sources to retrieve it)' if item.get('sourceUrl') else ''
            raise FileNotFoundError(f'{source}: source image is missing{hint}')
        raster = source
        if source.suffix == '.svg':
            raster = normalized_dir / f'{item["id"]}-raster.png'
            subprocess.run(['rsvg-convert', '--width', str(size), '--height', str(size),
                            '--output', str(raster), str(source)], check=True)
        with Image.open(raster) as original:
            image = ImageOps.exif_transpose(original).convert('RGBA')
            inset = item['inset']
            image.thumbnail((size - 2 * inset, size - 2 * inset), Image.Resampling.LANCZOS)
            canvas = Image.new('RGB', (size, size), recipe['sourceBackground'])
            canvas.paste(image, ((size - image.width) // 2, (size - image.height) // 2), image)
            normalized = normalized_dir / f'{item["id"]}.png'
            canvas.save(normalized)
        output = output_dir / f'{item["id"]}.webp'
        render(normalized, output, settings, size, recipe['quality'])
        print(f'{output.relative_to(ROOT)}: {size}×{size}, {output.stat().st_size:,} bytes')
        if 'iconCrop' in item:
            build_icon(item, raster, recipe, settings, normalized_dir, output_dir)


if __name__ == '__main__':
    main()
