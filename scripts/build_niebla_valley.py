#!/usr/bin/env python3
"""Bakes the valley of the Niebla article (ValleyLayers.astro) into src/data/niebla-valley.json, and the
points for turning it (valley-turn.ts) into src/data/niebla-valley-3d.json.

Usage: python3 scripts/build_niebla_valley.py <folder>

The folder holds two files exported from the private Niebla repository, which are not committed here:
  core.npy     ground heights every 5 m, row 0 at the north edge (IGN MDT05 and LiDAR, CC BY 4.0)
  valley.json  in local metres, x east and y north: `buildings` (Catastro), `roads` and `water`
               (OpenStreetMap, ODbL), `trees` (found in the IGN aerial photo) and `places`

The first file has only drawing coordinates, in half pixels of a 720 px wide picture. The second is in
metres from the corner of the valley, y north, and never says where that corner is.
"""
import gzip
import json
import math
import sys
from pathlib import Path

import numpy as np

OUT = Path(__file__).resolve().parent.parent / "src/data/niebla-valley.json"
OUT_3D = OUT.with_name("niebla-valley-3d.json")

# The view: orthographic, towards compass 112 degrees and 30 degrees above the horizon.
AZIMUTH, ELEVATION, EXAGGERATION = math.radians(112), math.radians(30), 1.1
WIDTH, SPAN = 720, 5150  # px, metres
CENTRE, CENTRE_Y = (2125, 2100, 900), 273.6
RIGHT = (math.cos(AZIMUTH), -math.sin(AZIMUTH))
AHEAD = (math.sin(AZIMUTH), math.cos(AZIMUTH))
SCALE = WIDTH / SPAN
CELL = 5  # metres between heights
STEP, REACH = 10, 3100  # the horizon buffer walks from near to far, in metres
CELL_3D, TREE_UNIT = 25, 5  # metres between heights, and the grid trees snap to, when it turns
ROW, DOT = 70, 30  # metres between rows of ground dots, and between the dots of a row


def main(folder: Path) -> None:
    heights = np.load(folder / "core.npy").astype(float)
    data = json.loads((folder / "valley.json").read_text())
    east, north = data["size"]

    def ground(x, y):
        """Height at a point, interpolated between the four around it."""
        col = np.clip(np.asarray(x) / CELL, 0, heights.shape[1] - 1.001)
        row = np.clip((north - np.asarray(y)) / CELL, 0, heights.shape[0] - 1.001)
        i, j = col.astype(int), row.astype(int)
        a, b = col - i, row - j
        return (heights[j, i] * (1 - a) + heights[j, i + 1] * a) * (1 - b) + (heights[j + 1, i] * (1 - a) + heights[j + 1, i + 1] * a) * b

    def project(x, y):
        """Picture x and y of a point on the ground, and its distance ahead in metres."""
        dx, dy = np.asarray(x, float) - CENTRE[0], np.asarray(y, float) - CENTRE[1]
        ahead = dx * AHEAD[0] + dy * AHEAD[1]
        up = ahead * math.sin(ELEVATION) + (ground(x, y) - CENTRE[2]) * EXAGGERATION * math.cos(ELEVATION)
        return WIDTH / 2 + (dx * RIGHT[0] + dy * RIGHT[1]) * SCALE, CENTRE_Y - up * SCALE, ahead

    # horizon[n] is the highest ground of each pixel column before step n: what lies below it is hidden.
    steps = np.arange(-REACH, REACH, STEP)
    horizon = np.full((len(steps) + 1, WIDTH), np.inf)
    across = np.arange(-REACH, REACH, CELL)
    dots = []
    for n, ahead in enumerate(steps):
        x = CENTRE[0] + across * RIGHT[0] + ahead * AHEAD[0]
        y = CENTRE[1] + across * RIGHT[1] + ahead * AHEAD[1]
        px, py, _ = project(x, y)
        inside = (x >= 0) & (x < east) & (y >= 0) & (y < north) & (px >= 0) & (px < WIDTH)
        col = px.astype(int).clip(0, WIDTH - 1)
        if n % (ROW // STEP) == 0:
            shown = inside & (across % DOT == 0) & (py <= horizon[n, col] + .3)
            dots += zip(px[shown], py[shown])
        horizon[n + 1] = horizon[n]
        np.minimum.at(horizon[n + 1], col[inside], py[inside])

    def seen(px, py, ahead):
        n = np.floor((np.asarray(ahead) + REACH) / STEP).astype(int) + 1
        col = np.floor(px).astype(int)
        return (col >= 0) & (col < WIDTH) & (py <= horizon[n, col.clip(0, WIDTH - 1)] + 1.2)

    half = lambda value: math.floor(value * 2 + .5)  # to half pixels

    def dot_path(points):
        """Zero-length strokes: with round caps each one is a dot."""
        path, last = "", None
        for x, y in points:
            path += f"M{x} {y}h0" if last is None else f"m{x - last[0]} {y - last[1]}h0"
            last = x, y
        return path.replace(" -", "-")

    def dots_on_ground(points):
        px, py, ahead = project(*np.array(points, float).T)
        shown = seen(px, py, ahead)
        # Lifted 1 px so they stand on the ground. Sorted, neighbours need fewer digits.
        return sorted({(half(x), half(y - 1)) for x, y in zip(px[shown], py[shown])}, key=lambda p: (p[1], p[0]))

    def simplify(points, error=.5):
        if len(points) < 3:
            return points
        (ax, ay), (bx, by) = points[0], points[-1]
        length = math.hypot(bx - ax, by - ay)
        off = [abs((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / length if length else math.hypot(x - ax, y - ay) for x, y in points[1:-1]]
        far = max(range(len(off)), key=off.__getitem__)
        if off[far] <= error:
            return [points[0], points[-1]]
        return simplify(points[:far + 2], error)[:-1] + simplify(points[far + 1:], error)

    def line_path(lines):
        path = ""
        for line in lines:
            px, py, ahead = project(*np.array(line["p"], float).T)
            middle = lambda v: (v[:-1] + v[1:]) / 2
            run = [(px[0], py[0])]
            for i, shown in enumerate([*seen(middle(px), middle(py), middle(ahead)), False]):
                if shown:
                    run.append((px[i + 1], py[i + 1]))
                    continue
                points = [(half(x), half(y)) for x, y in simplify(run)]
                moves = [f"{b[0] - a[0]} {b[1] - a[1]}" for a, b in zip(points, points[1:]) if a != b]
                if moves:
                    path += f"M{points[0][0]} {points[0][1]}l" + " ".join(moves)
                if i + 1 < len(px):
                    run = [(px[i + 1], py[i + 1])]
        return path.replace(" -", "-")

    trees = dots_on_ground([tree[:2] for tree in data["trees"]])
    # An outline repeats its first corner at the end, so that one is left out of the middle.
    houses = dots_on_ground([np.mean(outline[:-1], 0) for outline in data["buildings"]])
    paths = {
        "ground": dot_path([(half(x), half(y)) for x, y in dots]),
        "trees": dot_path(trees),
        "water": line_path(data["water"]),
        "roads": line_path(data["roads"]),
        "houses": dot_path(houses),
    }
    places = {}
    for name, (x, y) in data["places"].items():
        px, py, _ = project(x, y)
        places[name] = [round(float(px), 1), round(float(py), 1)]
    OUT.write_text(json.dumps({
        "source": "Baked by scripts/build_niebla_valley.py. Heights: IGN MDT05 and LiDAR, CC BY 4.0. Buildings: Catastro. Roads and water: OpenStreetMap contributors, ODbL.",
        "places": places, "paths": paths,
    }, ensure_ascii=False, indent=1) + "\n")

    def deltas(values, stride=1):
        return [int(v if i < stride else v - values[i - stride]) for i, v in enumerate(values)]

    def flat(points):
        return [round(float(v)) for point in points for v in point]

    grid = np.rint(ground(*np.meshgrid(np.arange(0, east + 1, CELL_3D), np.arange(0, north + 1, CELL_3D)))).astype(int)
    snapped = sorted({(round(t[0] / TREE_UNIT), round(t[1] / TREE_UNIT)) for t in data["trees"]}, key=lambda t: (t[1], t[0]))
    tracks = lambda lines: [deltas(flat(simplify([tuple(p) for p in line["p"]], 3)), 2) for line in lines]
    OUT_3D.write_text(json.dumps({
        "source": "Baked by scripts/build_niebla_valley.py, from the same data as niebla-valley.json. Numbers are differences from the one before.",
        "view": {"azimuth": AZIMUTH, "elevation": ELEVATION, "exaggeration": EXAGGERATION, "centre": CENTRE, "scale": SCALE, "middle": CENTRE_Y + 4},
        "size": [east, north], "cell": CELL_3D, "columns": grid.shape[1], "treeUnit": TREE_UNIT,
        "places": {name: flat([place]) for name, place in data["places"].items()},
        "houses": deltas(flat([np.mean(outline[:-1], 0) for outline in data["buildings"]]), 2),
        "water": tracks(data["water"]), "roads": tracks(data["roads"]),
        "trees": deltas(flat(snapped), 2), "heights": deltas(grid.ravel().tolist()),
    }, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"{OUT_3D.name}: {len(gzip.compress(OUT_3D.read_bytes(), 9)) / 1024:.1f} KB gzipped, {len(snapped)} trees")
    print(f"{len(dots)} ground dots, {len(trees)} tree dots, {len(houses)} house dots")
    for name, path in paths.items():
        print(f"{name:7} {len(path) / 1024:6.1f} KB, {len(gzip.compress(path.encode(), 9)) / 1024:5.1f} KB gzipped")
    print(f"{OUT.name}: {len(gzip.compress(OUT.read_bytes(), 9)) / 1024:.1f} KB gzipped")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]))
