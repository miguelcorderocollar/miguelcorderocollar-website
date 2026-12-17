#!/usr/bin/env python3
"""Build the published People portraits from local source images.

Two outputs per person, from the same crop:
- the dot source: a small greyscale WebP that the People page draws live in dots (<mcc-dots kind="photo">);
- the baked halftone (AVIF plus a WebP fallback), shown when JavaScript is off and used by the data files.
"""

from __future__ import annotations

import argparse
import json
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageOps

SCRIPT_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = SCRIPT_DIR.parent
sys.path.insert(0, str(SCRIPT_DIR))

from crop_focus import crop_focus, parse_aspect  # noqa: E402
from image_variants import AVIF_QUALITY, write_avif, write_webp  # noqa: E402
from preprocess_shader import DEFAULTS, render  # noqa: E402


DEFAULT_RECIPES = PROJECT_ROOT / "people/portrait-recipes.json"
DEFAULT_OUTPUT_DIR = PROJECT_ROOT / "public/images/people/processed"
DEFAULT_DOTS_DIR = PROJECT_ROOT / "public/images/people/dots"
DEFAULT_SIZE = 640
# The page draws about 70 dots across a card, so 320px is more than four pixels per dot.
DOTS_SIZE = 320
DOTS_QUALITY = 80
DEFAULT_WEBP_QUALITY = 75
DEFAULT_AVIF_QUALITY = AVIF_QUALITY


def resolve_project_path(path: Path) -> Path:
    return path if path.is_absolute() else PROJECT_ROOT / path


def build_portraits(
    recipes_path: Path,
    output_dir: Path,
    size: int,
    webp_quality: int,
    avif_quality: int = DEFAULT_AVIF_QUALITY,
    dots_dir: Path = DEFAULT_DOTS_DIR,
    dots_only: bool = False,
) -> None:
    recipe_data = json.loads(recipes_path.read_text())
    aspect = parse_aspect(recipe_data.get("aspect", "1:1"))
    output_dir.mkdir(parents=True, exist_ok=True)
    dots_dir.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(prefix="people-portraits-") as temp_dir:
        crop_dir = Path(temp_dir)
        for person in recipe_data["people"]:
            source_path = resolve_project_path(Path(person["source"]))
            if not source_path.is_file():
                raise FileNotFoundError(
                    f"Missing source image for {person['id']}: {source_path}"
                )

            crop = person["crop"]
            cropped_path = crop_dir / f"{person['id']}.jpg"
            normalized_path = crop_dir / f"{person['id']}-normalized.png"
            output_path = output_dir / f"{person['id']}-halftone.webp"
            avif_path = output_path.with_suffix(".avif")
            master_path = crop_dir / f"{person['id']}-halftone.png"

            crop_focus(
                source_path,
                cropped_path,
                crop["focusX"],
                crop["focusY"],
                crop["areaPct"],
                aspect,
            )

            # Normalize every portrait before the shader runs. The shader's
            # fixed 3px cell then has the same meaning for every final asset.
            with Image.open(cropped_path) as image:
                normalized = image.convert("RGB").resize(
                    (size, size), Image.Resampling.LANCZOS
                )
                normalized.save(normalized_path, "PNG", optimize=True)

            # The dot source is an ordinary greyscale photograph: the browser makes the dots.
            # Stretching the tones first keeps dark or flat photographs readable as dots.
            dots_path = dots_dir / f"{person['id']}.webp"
            dots = ImageOps.autocontrast(normalized.convert("L"), cutoff=(1, 1))
            dots = dots.resize((DOTS_SIZE, DOTS_SIZE), Image.Resampling.LANCZOS)
            dots.save(dots_path, "WEBP", quality=DOTS_QUALITY, method=6)
            if dots_only:
                print(f"built {person['id']}: dots {dots_path.stat().st_size / 1024:.0f} KB")
                continue

            # Render a lossless master, then encode both published formats from it
            # so neither one is a second lossy generation.
            render(normalized_path, master_path, dict(DEFAULTS), size, webp_quality)
            with Image.open(master_path) as master:
                master.load()
                webp_bytes = write_webp(master, output_path, webp_quality)
                avif_bytes = write_avif(master, avif_path, avif_quality)
            print(
                f"built {person['id']}: avif {avif_bytes / 1024:.0f} KB, "
                f"webp {webp_bytes / 1024:.0f} KB"
            )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--recipes",
        type=Path,
        default=DEFAULT_RECIPES,
        help="Portrait recipe JSON (default: people/portrait-recipes.json)",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=DEFAULT_OUTPUT_DIR,
        help="Published output directory (default: public/images/people/processed)",
    )
    parser.add_argument(
        "--size",
        type=int,
        default=DEFAULT_SIZE,
        help="Standard square dimension for every output (default: 640)",
    )
    parser.add_argument(
        "--webp-quality",
        type=int,
        default=DEFAULT_WEBP_QUALITY,
        help="WebP quality from 0 to 100 (default: 75)",
    )
    parser.add_argument(
        "--avif-quality",
        type=int,
        default=DEFAULT_AVIF_QUALITY,
        help="AVIF quality from 0 to 100 (default: 60)",
    )
    parser.add_argument(
        "--dots-dir",
        type=Path,
        default=DEFAULT_DOTS_DIR,
        help="Dot source directory (default: public/images/people/dots)",
    )
    parser.add_argument(
        "--dots-only",
        action="store_true",
        help="Write only the dot sources and leave the baked halftones as they are",
    )
    args = parser.parse_args()

    if args.size < 1:
        parser.error("--size must be positive")
    if not 0 <= args.webp_quality <= 100:
        parser.error("--webp-quality must be between 0 and 100")

    build_portraits(
        resolve_project_path(args.recipes),
        resolve_project_path(args.output_dir),
        args.size,
        args.webp_quality,
        args.avif_quality,
        resolve_project_path(args.dots_dir),
        args.dots_only,
    )


if __name__ == "__main__":
    main()
