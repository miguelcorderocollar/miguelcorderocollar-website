#!/usr/bin/env python3
"""Build the covers of the Videos page from the thumbnails on YouTube.

A page never asks YouTube for anything before a visitor presses play, so the covers
are our own files. They are designed graphics with words, so they skip the shader.

    python3 scripts/build_video_posters.py            # covers that are missing
    python3 scripts/build_video_posters.py norte      # fetch one again after a new thumbnail
"""

import json
import sys
import urllib.request
from pathlib import Path

from PIL import Image

from image_variants import write_avif, write_webp

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "images/videos/source"
OUTPUT = ROOT / "public/images/videos"
SIZE = (1280, 720)


def main() -> None:
    wanted = set(sys.argv[1:])
    videos = json.loads((ROOT / "videos/videos-data.json").read_text(encoding="utf-8"))["videos"]
    if unknown := wanted - {video["id"] for video in videos}:
        sys.exit(f"Not in videos-data.json: {', '.join(sorted(unknown))}")
    SOURCE.mkdir(parents=True, exist_ok=True)
    for video in videos:
        name = video["id"]
        avif, webp = OUTPUT / f"{name}.avif", OUTPUT / f"{name}.webp"
        if name not in wanted and (wanted or (avif.exists() and webp.exists())):
            continue
        source = SOURCE / f"{name}.jpg"
        url = f"https://i.ytimg.com/vi/{video['youtube']}/maxresdefault.jpg"
        with urllib.request.urlopen(url, timeout=30) as response:
            source.write_bytes(response.read())
        with Image.open(source) as opened:
            image = opened.convert("RGB")
        if image.size != SIZE:
            sys.exit(f"{name}: expected {SIZE}, got {image.size}")
        print(f"{name}: avif {write_avif(image, avif) / 1024:.0f} KB, webp {write_webp(image, webp) / 1024:.0f} KB")


if __name__ == "__main__":
    main()
