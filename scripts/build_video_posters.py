#!/usr/bin/env python3
"""Build the covers of the Videos page from the thumbnails on YouTube.

A page never asks YouTube for anything before a visitor presses play, so the covers
are our own files. They show what the video looks like, so they skip the shader.

    python3 scripts/build_video_posters.py            # covers that are missing
    python3 scripts/build_video_posters.py norte      # fetch one again after a new thumbnail
"""

import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

from PIL import Image, ImageOps

from image_variants import write_avif, write_webp

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "images/videos/source"
OUTPUT = ROOT / "public/images/videos"
# The player shows the large one, the Videos page mostly the small one.
SIZES = {"": (1280, 720), "-640": (640, 360)}


def download(youtube: str) -> bytes:
    """The largest thumbnail YouTube has. Old videos may only have the small one."""
    for name in ("maxresdefault", "hqdefault"):
        try:
            with urllib.request.urlopen(f"https://i.ytimg.com/vi/{youtube}/{name}.jpg", timeout=30) as response:
                return response.read()
        except urllib.error.HTTPError as error:
            if error.code != 404:
                raise
    raise SystemExit(f"{youtube}: YouTube has no thumbnail. Is the video private?")


def main() -> None:
    wanted = set(sys.argv[1:])
    videos = json.loads((ROOT / "videos/videos-data.json").read_text(encoding="utf-8"))["videos"]
    if unknown := wanted - {video["id"] for video in videos}:
        sys.exit(f"Not in videos-data.json: {', '.join(sorted(unknown))}")
    SOURCE.mkdir(parents=True, exist_ok=True)
    for video in videos:
        name = video["id"]
        files = {suffix: OUTPUT / f"{name}{suffix}.avif" for suffix in SIZES}
        if name not in wanted and (wanted or all(f.exists() and f.with_suffix(".webp").exists() for f in files.values())):
            continue
        source = SOURCE / f"{name}.jpg"
        if name in wanted or not source.exists():
            source.write_bytes(download(video["youtube"]))
        with Image.open(source) as opened:
            image = opened.convert("RGB")
        for suffix, size in SIZES.items():
            # fit() also cuts the black bars off a 4:3 thumbnail.
            copy = ImageOps.fit(image, size, Image.Resampling.LANCZOS)
            avif, webp = write_avif(copy, files[suffix]), write_webp(copy, files[suffix].with_suffix(".webp"))
            print(f"{name}{suffix}: avif {avif / 1024:.0f} KB, webp {webp / 1024:.0f} KB")


if __name__ == "__main__":
    main()
