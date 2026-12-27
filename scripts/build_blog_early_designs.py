#!/usr/bin/env python3
"""Build the sticker bomb of Miguel's early designs for the blog.

Every design is a die-cut vinyl sticker, starting with the plane and the Eiffel
Tower cut out of the Paris T-shirt drawing (2011, Microsoft Paint). They cover
the whole picture; the script stops if a single pixel is left bare. Nothing is
redrawn: the script only cuts, scales, turns and adds white rims and shadows.
The art skips the photographic shader on purpose, because its original colours
are the point. The sources are Miguel's own files and stay outside the
repository.

    python3 scripts/build_blog_early_designs.py --archive ~/Pictures/Diseño --paris paris.png

--paris is the original black-on-white drawing (1022x1067). A build takes about
two minutes.
To drop or swap a sticker, edit its line in LAYOUT: the pattern stickers in
UNDERLAY keep the picture covered.
"""

import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

from image_variants import AVIF_QUALITY, WEBP_QUALITY, write_avif, write_webp

Image.MAX_IMAGE_PIXELS = None  # trusted local files; one poster is 35 MP
OUTPUT = Path(__file__).resolve().parent.parent / "public/images/blog/early-designs"
WIDTH, HEIGHT = 1440, 1320
SCALE = 2  # drawn at twice the size, then reduced once
RIM = 9  # the white die-cut border, the same on every sticker
WHITE = (255, 255, 255)
CREAM = (247, 240, 222)
THEATRE = "JPEG/Colegio/Teatro/"
COCINA = THEATRE + "La Cocina-Roncalá.jpg"
HONDO = THEATRE + "Hondo/Cartel Teatro 2017.jpg"
ROMEO = THEATRE + "Ni Romeo Ni Julieta/Ni romeo ni julieta Piernas.jpg"
PUERTA = THEATRE + "Tras la puerta/V2/Tras la Puerta v2.jpg"
GUSI = "JPEG/Redes Sociales/Gusi Logo.jpg"
GUSI_JAM = "JPEG/Redes Sociales/gusi jam.jpg"
JERRY = "JPEG/Redes Sociales/jerrydrums logo.jpg"
MK = "JPEG/Wallpapers/logo MK.jpg"
LETTER_M = "JPEG/Wallpapers/Letra M Verde-Marron.jpg"
LETTER_M_DARK = "JPEG/Wallpapers/Letra M Verde-Marron (2).jpg"
SCRIPT_M = "JPEG/Wallpapers/M Desktop Blue & Red.jpg"
HEX = "JPEG/Clothing/HEX/Hex Cubic.jpg"
HEX_SQUARE = "JPEG/Clothing/HEX/Hex in a Hex.jpg"
SWEATSHIRTS = "JPEG/Clothing/CMU/Final Sud 2015 Cabrera 2.0.jpg"
ROPE = "JPEG/Clothing/CMU/SUD 2015 2.0.png"
LAUREL = "JPEG/Clothing/CMU/SUD 2015 1.2.png"
DIAMOND = "JPEG/Clothing/CMU/SUD 2015 1.1.png"
ALCALA = "JPEG/Clothing/CMU/FINAL 2015 2.0.png"

CMU = "JPEG/Clothing/CMU/"
SOCIAL = "JPEG/Redes Sociales/"
EVENTS = "JPEG/Colegio/Actividades/"
AMIGO = EVENTS + "Amigo Invisible.jpg"
FERIA = EVENTS + "Feria Alcalina.jpg"
TIES = "JPEG/Colegio/Institucional/CORBATA.jpg"
PARIS_FOLDER = "Proyecto/Paris Teresianas/"

# Outline of the tower in the drawing's own pixels. It leaves out the hills and
# the street seen through the arch.
TOWER = [(535, 485), (567, 485), (577, 525), (590, 556), (582, 562), (584, 620), (606, 780), (606, 812),
         (626, 820), (624, 855), (651, 928), (669, 930), (669, 965), (690, 996), (697, 1010), (668, 1042),
         (652, 1050), (648, 1035), (625, 1015), (598, 1004), (560, 1002), (525, 1012), (500, 1038),
         (492, 1060), (420, 1032), (450, 985), (470, 975), (468, 935), (488, 925), (512, 860), (508, 820),
         (522, 810), (522, 770), (530, 640), (537, 560), (533, 525)]

archive = Path()
paris = Path()


def px(value: float) -> int:
    return round(value * SCALE)


# --- reading -----------------------------------------------------------------

def load(name, width, crop=(0, 0, 1, 1)):
    """Open a design, crop it by fractions and scale it to a layout width."""
    image = Image.open(archive / name)
    if image.format == "JPEG":
        image.draft("RGB", (2600, 2600))
    image = image.convert("RGBA")
    w, h = image.size
    image = image.crop([round(c * s) for c, s in zip(crop, (w, h, w, h))])
    return image.resize((px(width), round(px(width) * image.height / image.width)), Image.Resampling.LANCZOS)


def pixels(image):
    return np.asarray(image.convert("RGB"), int)


# --- masks -------------------------------------------------------------------

def mask_of(condition):
    return Image.fromarray((condition * 255).astype("uint8"))


def pad(image, amount, fill=(0, 0, 0, 0)):
    p = px(amount)
    out = Image.new(image.mode, (image.width + 2 * p, image.height + 2 * p), fill)
    out.paste(image, (p, p))
    return out


def grow(mask, radius):
    """Smooth outward offset, like a die-cut line."""
    if radius <= 0:
        return mask
    soft = mask.filter(ImageFilter.GaussianBlur(px(radius) / 1.6))
    hard = soft.point(lambda v: 255 if v > 18 else 0)
    # Round off the steps, then keep a ramp of about one pixel so the cut is crisp.
    smooth = hard.filter(ImageFilter.GaussianBlur(2 * SCALE))
    return smooth.point(lambda v: max(0, min(255, (v - 128) * 5 + 128)))


def clean(mask, radius):
    return mask.filter(ImageFilter.GaussianBlur(radius * SCALE)).point(lambda v: 255 if v > 150 else 0)


def fill_holes(mask):
    box = Image.new("L", (mask.width + 2, mask.height + 2), 0)
    box.paste(mask.point(lambda v: 255 if v > 127 else 0), (1, 1))
    ImageDraw.floodfill(box, (0, 0), 77)
    return box.point(lambda v: 0 if v == 77 else 255).crop((1, 1, mask.width + 1, mask.height + 1))


def solid(mask):
    """Close the holes but keep the smooth outer edge: vinyl is cut once, around."""
    return ImageChops.lighter(mask, fill_holes(mask).filter(ImageFilter.MinFilter(3)))


def largest(mask):
    """Keep the biggest connected blob (drops the lines between the bricks)."""
    step = max(1, mask.width // 160)
    small = mask.resize((mask.width // step, mask.height // step), Image.Resampling.BOX)
    small = small.point(lambda v: 255 if v > 90 else 0)
    best, size = small, 0
    for y in range(0, small.height, 2):
        for x in range(0, small.width, 2):
            if small.getpixel((x, y)) == 255:
                ImageDraw.floodfill(small, (x, y), 100)
                count = small.histogram()[100]
                if count > size:
                    best, size = small.point(lambda v: 255 if v == 100 else 0), count
                small = small.point(lambda v: 50 if v == 100 else v)
    best = best.resize(mask.size).filter(ImageFilter.MaxFilter(2 * step + 1))
    return ImageChops.multiply(mask, best.point(lambda v: 255 if v > 60 else 0))


# --- vinyl -------------------------------------------------------------------

def sticker(image, mask, halo, background, rim=RIM):
    """Subject, a halo of its own background, and a white die-cut rim."""
    space = halo + rim + 12
    sheet = Image.new("RGB", (image.width + 2 * px(space), image.height + 2 * px(space)), background)
    sheet.paste(image.convert("RGB"), (px(space), px(space)))
    inner = solid(grow(pad(mask, space, 0), halo))
    outer = solid(grow(inner, rim))
    out = Image.new("RGBA", sheet.size, WHITE + (0,))
    out.paste(sheet, (0, 0), inner)
    out.putalpha(outer)
    return out


def place(canvas, image, x, y, angle):
    """Paste centred on a layout point, with a small soft shadow."""
    image = pad(image, 3).rotate(angle, Image.Resampling.BICUBIC, expand=True)
    left, top = round(x * SCALE - image.width / 2), round(y * SCALE - image.height / 2)
    alpha = pad(image.getchannel("A"), 20, 0)
    for offset, blur, strength in ((0.5, 0.8, 0.3), (4, 5, 0.32)):
        shadow = alpha.filter(ImageFilter.GaussianBlur(blur * SCALE)).point(lambda v: round(v * strength))
        canvas.paste((40, 30, 30), (left - px(20) + px(offset * 0.5), top - px(20) + px(offset)), shadow)
    canvas.paste(image, (left, top), image)
    return image.getchannel("A"), (left, top)


# --- the pieces --------------------------------------------------------------

def mk_logo(width):
    image = load(MK, width)
    return sticker(image, mask_of(pixels(image)[..., 0] < 130), 16, (233, 45, 39))


def hexagon(width):
    image = load(HEX, width, (0.25, 0, 0.75, 1))
    x0, y0, x1, y1 = mask_of(pixels(image).mean(2) < 90).getbbox()
    corner = (y1 - y0) * 0.257
    mask = Image.new("L", image.size)
    ImageDraw.Draw(mask).polygon([((x0 + x1) / 2, y0), (x1, y0 + corner), (x1, y1 - corner),
                                  ((x0 + x1) / 2, y1), (x0, y1 - corner), (x0, y0 + corner)], fill=255)
    return sticker(image, mask, 14, image.convert("RGB").getpixel((2, 2)))


def letter_m(width, name=LETTER_M):
    image = load(name, width, (0.03, 0.19, 0.9, 0.57))
    green = pixels(image)[..., 1]
    paper = image.convert("RGB").getpixel((2, 2))
    return sticker(image, clean(mask_of(green < paper[1] - 60), 0.8), 18, paper)


def script_m(width):
    image = load(SCRIPT_M, width, (0.27, 0.22, 0.72, 0.68))
    return sticker(image, clean(mask_of(pixels(image)[..., 2] < 150), 0.6), 26, image.convert("RGB").getpixel((2, 2)))


def guitar(width):
    image = load(GUSI, width, (0.2, 0.06, 0.8, 0.94))
    return sticker(image, mask_of(pixels(image).mean(2) < 60), 30, WHITE)


def chef_hat(width):
    image = load(COCINA, width, (0, 0.1, 1, 0.742))
    a = pixels(image)
    return sticker(image, fill_holes(clean(mask_of(a[..., 0] > a[..., 2] + 25), 2)), 16, WHITE)


def on_white(name, width, crop, limit):
    image = load(name, width, crop)
    return sticker(image, fill_holes(clean(mask_of(pixels(image).min(2) < limit), 1)), 0, WHITE)


def sweatshirts(width):
    # The crop leaves out the names and notes on the proposal sheet.
    image = load(SWEATSHIRTS, width, (0, 0.03, 0.7, 0.785))
    a = pixels(image)
    mask = mask_of((a.mean(2) < 188) | (a.max(2) - a.min(2) > 45))
    return sticker(image, fill_holes(largest(clean(mask, 1.5))), 7, (236, 236, 236))


def badge(name, width, color, halo):
    """A transparent logo printed on a shape that follows its outline."""
    with Image.open(archive / name) as source:
        w, h = source.size
        x0, y0, x1, y1 = source.convert("RGBA").getchannel("A").point(lambda v: 255 if v > 60 else 0).getbbox()
    ink = load(name, width, (x0 / w, y0 / h, x1 / w, y1 / h))
    paper = Image.new("RGBA", ink.size, color + (255,))
    paper.alpha_composite(ink)
    mask = fill_holes(grow(pad(ink.getchannel("A"), 60, 0), 20))
    return sticker(pad(paper, 60, color + (255,)), mask, max(halo - 20, 0), color)


def whole(name, width, crop=(0, 0, 1, 1)):
    image = load(name, width, crop)
    return sticker(image, Image.new("L", image.size, 255), 0, WHITE)


def paint(width, box):
    """Part of the Paris drawing, enlarged without blurring its hard edges."""
    image = Image.open(paris).convert("L").crop(box)
    size = (px(width), round(px(width) * image.height / image.width))
    big = image.resize((size[0] * 2, size[1] * 2), Image.Resampling.BICUBIC)
    big = big.filter(ImageFilter.GaussianBlur(1.1 * size[0] / image.width))
    return big.point(lambda v: max(0, min(255, (v - 128) * 3 + 128))).resize(size, Image.Resampling.LANCZOS)


def plane(width):
    image = paint(width, (180, 25, 815, 482))
    lines = image.point(lambda v: 255 if v < 128 else 0)
    return sticker(image.convert("RGBA"), fill_holes(grow(lines, 3)), 6, WHITE)


def tower(width):
    box = (410, 478, 706, 1064)
    image = paint(width, box)
    zoom = image.width / (box[2] - box[0])
    shape = Image.new("L", image.size, 0)
    ImageDraw.Draw(shape).polygon([((x - box[0]) * zoom, (y - box[1]) * zoom) for x, y in TOWER], fill=255)
    art = Image.composite(image, Image.new("L", image.size, 255), shape)
    return sticker(art.convert("RGBA"), fill_holes(grow(shape, 3)), 6, WHITE)


def lettering(width, box):
    image = paint(width, box)
    return sticker(image.convert("RGBA"), image.point(lambda v: 255 if v < 128 else 0), 10, WHITE)


# --- the two compositions, from back to front --------------------------------

NAME = (52, 568, 490, 684)
YEARS = (604, 568, 966, 684)
HONDO_LABEL = (0.12, 0.295, 0.88, 0.565)


def legs(width):
    return on_white(ROMEO, width, (0.06, 0.037, 0.94, 0.665), 238)


def door(width):
    return on_white(PUERTA, width, (0.25, 0.24, 0.8, 0.77), 215)


def different(name, width, crop, halo, limit=45):
    """Artwork on a flat colour: keep what differs from the crop's corner."""
    image = load(name, width, crop)
    a = pixels(image)
    paper = a[2, 2]
    return sticker(image, clean(mask_of(np.abs(a - paper).max(2) > limit), 0.6), halo, tuple(int(v) for v in paper))


def outline(name, width, crop, points, halo):
    """Artwork on a busy background, cut along hand-placed points."""
    image = load(name, width, crop)
    mask = Image.new("L", image.size, 0)
    ImageDraw.Draw(mask).polygon([(x * image.width, y * image.height) for x, y in points], fill=255)
    return sticker(image, mask, halo, image.convert("RGB").getpixel((2, 2)))


def disc(name, width):
    image = load(name, width)
    return sticker(image, image.getchannel("A"), 0, WHITE)


def beanie(width):
    image = load(AMIGO, width, (0.15, 0.2, 0.78, 0.52))
    return sticker(image, fill_holes(clean(mask_of(pixels(image).min(2) < 110), 0.6)), 14, (222, 222, 220))


def ribbon_badge(width):
    image = load(CMU + "Logo cmu alcala.jpg", width, (0.32, 0.2, 0.7, 0.66))
    return sticker(image, clean(mask_of(pixels(image).mean(2) > 90), 0.6), 14, (0, 0, 0))


def tee(width):
    """The T-shirt mock-up with the Paris print."""
    image = load(PARIS_FOLDER + "xzxczxc.png", width, (0.02, 0, 0.83, 0.99))
    lines = clean(mask_of(pixels(image).mean(2) < 120), 0.6)
    return sticker(image, fill_holes(grow(lines, 2)), 3, WHITE)


FULL = (0, 0, 1, 1)
FERIA_HEXAGON = [(0.494, 0.017), (0.829, 0.151), (0.829, 0.429), (0.494, 0.565), (0.159, 0.429), (0.159, 0.151)]
MONSTER = [(0.01, 0.02), (0.2, 0.09), (0.6, 0.09), (0.8, 0.02), (0.84, 0.2), (0.74, 0.35), (1, 0.33), (1, 0.5),
           (0.78, 0.55), (0.7, 0.75), (0.64, 0.97), (0.36, 0.97), (0.32, 0.72), (0.05, 0.68), (0.0, 0.4)]

# Every sticker by name: how to cut it from its file, given a width.
STICKERS = {
    "plane": plane,
    "tower": tower,
    "teresianas": lambda w: lettering(w, NAME),
    "years": lambda w: lettering(w, YEARS),
    "tee": tee,
    "mk": mk_logo,
    "m-green": letter_m,
    "m-dark": lambda w: letter_m(w, LETTER_M_DARK),
    "m-script": script_m,
    "windows": lambda w: different("JPEG/Wallpapers/Logo Windows 2.jpg", w, (0.18, 0.21, 0.82, 0.55), 20),
    "hex": hexagon,
    "hex-square": lambda w: whole(HEX_SQUARE, w, (0.285, 0.095, 0.72, 0.88)),
    "hex-old": lambda w: whole("JPEG/Clothing/HEX/Logo Hex Old Style.jpg", w, (0.285, 0.09, 0.735, 0.87)),
    "hex-wide": lambda w: different("JPEG/Clothing/HEX/Logo Hex 4.jpg", w, (0.13, 0, 0.87, 1), 12),
    "sweatshirts": sweatshirts,
    "rope": lambda w: badge(ROPE, w, CREAM, 20),
    "laurel": lambda w: badge(LAUREL, w, WHITE, 24),
    "diamond": lambda w: badge(DIAMOND, w, WHITE, 24),
    "alcala": lambda w: badge(ALCALA, w, CREAM, 24),
    "ribbon": ribbon_badge,
    "guitar": guitar,
    "gusi-jam": lambda w: whole(GUSI_JAM, w, (0.3, 0.34, 0.72, 0.52)),
    "jerry": lambda w: whole(JERRY, w),
    "total-music": lambda w: different(SOCIAL + "Total Music.jpg", w, FULL, 0, 70),
    "reke": lambda w: different(SOCIAL + "Layout Alvaro 2.jpg", w, (0.2, 0.3, 0.8, 0.68), 20),
    "alvaro": lambda w: different(SOCIAL + "Alvaro R. youtube.jpg", w, (0.2, 0.3, 0.87, 0.7), 20),
    "elena": lambda w: different(SOCIAL + "Youtube Helena.jpg", w, (0.3, 0.32, 0.82, 0.68), 20, 22),
    "rabia": lambda w: whole(SOCIAL + "La rabia.jpg", w),
    "frio": lambda w: whole(SOCIAL + "El frio del fuego.jpg", w),
    "todo": lambda w: whole(SOCIAL + "todo lo que quiero.jpg", w),
    "pepino": lambda w: whole(SOCIAL + "the pepino man.jpg", w),
    "sapere": lambda w: whole("JPEG/Varios/Sapere Aude.jpg", w, (0.03, 0.2, 0.97, 0.75)),
    "chef": chef_hat,
    "legs": legs,
    "kids": lambda w: on_white(THEATRE + "Ni Romeo Ni Julieta/Ni romeo ni julieta Infantil.jpg", w, (0.08, 0.04, 0.92, 0.71), 200),
    "door": door,
    "hondo": lambda w: whole(HONDO, w, HONDO_LABEL),
    "sueno": lambda w: whole(THEATRE + "Un sueño de una noche de verano FINAL.jpg", w),
    "inma": lambda w: on_white(THEATRE + "Teatro Inma.jpg", w, (0.12, 0.07, 0.88, 0.825), 200),
    "beanie": beanie,
    "basket": lambda w: on_white(EVENTS + "Operacion Kilo.jpg", w, (0.2, 0.25, 0.82, 0.6), 225),
    "corre": lambda w: different(EVENTS + "Carrera solidaria.jpg", w, (0.03, 0.015, 0.97, 0.42), 16),
    "bingo": lambda w: different(EVENTS + "Gloribingo.jpg", w, (0.0, 0.0, 0.575, 0.185), 14, 90),
    "milano": lambda w: whole(EVENTS + "Boccinni .jpg", w, (0.055, 0.09, 0.945, 0.565)),
    "bbq": lambda w: whole(EVENTS + "BBQ 15.jpg", w),
    "paintball": lambda w: whole(EVENTS + "Paintball.jpg", w, (0.03, 0.105, 0.97, 0.265)),
    "feria": lambda w: outline(FERIA, w, FULL, FERIA_HEXAGON, 5),
    "monster": lambda w: outline(FERIA, w, (0.0, 0.54, 0.45, 0.985), MONSTER, 4),
    "tie": lambda w: on_white(TIES, w, (0.08, 0.0, 0.215, 0.96), 200),
    "tie-plain": lambda w: on_white(TIES, w, (0.54, 0.0, 0.67, 0.96), 200),
    "e4u": lambda w: disc("Proyecto/E4U/e4u malaga.png", w),
    "events": lambda w: whole("Proyecto/E4U/Logo Events4you.jpg", w),
    "lt": lambda w: whole("Proyecto/L&T/L&T-White.jpg", w),
    "stripes": lambda w: whole(GUSI_JAM, w, (0, 0, 0.36, 0.36)),
    "gingham": lambda w: whole(COCINA, w, (0.05, 0.035, 0.95, 0.125)),
    "cv": lambda w: disc("Proyecto/Pepe CV Site/CV Site Logo.png", w),
}


# (name, width, centre x, centre y, angle), from back to front.
# Whole pattern stickers under everything: only slivers of them show.
UNDERLAY = [
    ("stripes", 560, 240, 90, 0),
    ("stripes", 560, 740, 90, 0),
    ("stripes", 560, 1230, 90, 0),
    ("stripes", 560, 240, 320, 0),
    ("stripes", 560, 740, 320, 0),
    ("stripes", 560, 1230, 320, 0),
    ("stripes", 560, 240, 550, 0),
    ("stripes", 560, 740, 550, 0),
    ("stripes", 560, 1230, 550, 0),
    ("stripes", 560, 240, 780, 0),
    ("stripes", 560, 740, 780, 0),
    ("stripes", 560, 1230, 780, 0),
    ("stripes", 560, 240, 1010, 0),
    ("stripes", 560, 740, 1010, 0),
    ("stripes", 560, 1230, 1010, 0),
    ("stripes", 560, 240, 1240, 0),
    ("stripes", 560, 740, 1240, 0),
    ("stripes", 560, 1230, 1240, 0),
    ("gingham", 420, 60, 1200, 6),
    ("hondo", 420, 420, 770, -4),
    ("events", 300, 760, 960, 5),
    ("gingham", 420, 1160, 450, 7),
    ("gingham", 420, 560, 310, -6),
    ("gingham", 420, 1240, 1060, 5),
    ("gingham", 300, 60, 640, -6),
    ("events", 280, 860, 250, 4),
    ("gingham", 400, 390, 1130, 3),
    ("m-dark", 230, 1020, 725, -6),
    ("events", 300, 1200, 860, 5),
    ("gingham", 420, 500, 1240, 6),
    ("m-dark", 260, 1090, 1090, 8),
    ("gingham", 420, 40, 600, -5),
]
LAYOUT = [
    ("m-script", 257, 615, 225, -6),
    ("reke", 235, 306, 708, 5),
    ("lt", 178, 1214, 705, 8),
    ("tie", 70, 610, 322, 78),
    ("milano", 246, 276, 164, 9.6),
    ("guitar", 203, 460, 164, -3),
    ("beanie", 230, 1165, 535, -4.6),
    ("bingo", 222, 603, 112, 1.3),
    ("laurel", 193, 796, 224, -2),
    ("e4u", 193, 984, 244, 3.7),
    ("cv", 135, 268, 952, 3.6),
    ("elena", 310, 992, 360, 0.2),
    ("total-music", 280, 298, 284, 12.9),
    ("basket", 225, 408, 370, 12.7),
    ("ribbon", 225, 236, 812, -5.7),
    ("hex-wide", 203, 428, 964, 3.7),
    ("inma", 195, 1032, 532, -7.1),
    ("hex-square", 160, 1208, 364, 4.9),
    ("events", 150, 264, 436, 4.5),
    ("hex-old", 160, 1375, 80, 0.7),
    ("alcala", 225, 596, 1028, -6.4),
    ("hondo", 300, 315, 1090, -8.4),
    ("gusi-jam", 310, 576, 40, -2.4),
    ("windows", 193, 190, 590, -12.8),
    ("monster", 203, 98, 745, 5.2),
    ("door", 214, 800, 1044, -0.5),
    ("diamond", 193, 808, 60, 11.9),
    ("frio", 193, 964, 76, -4.9),
    ("jerry", 203, 95, 1078, -8),
    ("todo", 203, 92, 905, -8.7),
    ("m-green", 265, 163, 1266, -8.9),
    ("hex", 235, 350, 1290, 12.1),
    ("alvaro", 255, 316, 1178, -6),
    ("corre", 222, 1328, 500, 8.2),
    ("feria", 290, 90, 540, 7.5),
    ("rope", 170, 72, 258, -5.8),
    ("sapere", 265, 315, 48, 9),
    ("pepino", 165, 80, 92, 1.1),
    ("kids", 235, 1352, 702, 5),
    ("legs", 275, 524, 1240, 6.2),
    ("rabia", 255, 752, 1235, -0.9),
    ("bbq", 258, 975, 1238, -6.6),
    ("tee", 257, 1350, 300, 6.6),
    ("sueno", 200, 955, 893, -1.8),
    ("paintball", 230, 893, 1092, -3),
    ("chef", 255, 1330, 895, -3),
    ("sweatshirts", 342, 1270, 1190, -4.3),
    ("years", 235, 745, 868, 3),
    ("teresianas", 280, 470, 860, -4),
    ("mk", 360, 1195, 170, 8),
    ("tower", 300, 1115, 850, 6),
    ("plane", 760, 640, 570, -4),
]


def compose():
    """Paste everything and return the picture, bare pixels and visible shares."""
    canvas = Image.new("RGB", (px(WIDTH), px(HEIGHT)), WHITE)
    covered = Image.new("L", canvas.size, 0)
    owner = Image.new("L", canvas.size, 0)
    areas = []
    for index, (name, width, x, y, angle) in enumerate(UNDERLAY + LAYOUT, 1):
        alpha, corner = place(canvas, STICKERS[name](width), x, y, angle)
        layer = Image.new("L", canvas.size, 0)
        layer.paste(alpha, corner)
        covered = ImageChops.lighter(covered, layer)
        owner.paste(index, corner, alpha.point(lambda v: 255 if v > 127 else 0))
        areas.append(sum(alpha.histogram()[128:]))
    bare = canvas.width * canvas.height - covered.histogram()[255]
    seen = owner.histogram()
    shares = {name: seen[i] / areas[i - 1]
              for i, (name, *_) in enumerate(UNDERLAY + LAYOUT, 1) if i > len(UNDERLAY)}
    under = sum(seen[1:len(UNDERLAY) + 1]) / (canvas.width * canvas.height)
    return canvas.resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS), bare, shares, under


def main() -> None:
    global archive, paris
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--archive", type=Path, required=True)
    parser.add_argument("--paris", type=Path, required=True)
    args = parser.parse_args()
    archive, paris = args.archive, args.paris

    image, bare, shares, under = compose()
    print(f"{len(LAYOUT)} stickers, {bare} uncovered pixels, pattern stickers show on {under:.1%}")
    print("least visible:", ", ".join(f"{n} {s:.0%}" for n, s in sorted(shares.items(), key=lambda i: i[1])[:12]))
    if bare:
        raise SystemExit("The stickers do not cover the whole picture.")
    avif = write_avif(image, OUTPUT.with_suffix(".avif"), AVIF_QUALITY)
    webp = write_webp(image, OUTPUT.with_suffix(".webp"), WEBP_QUALITY)
    # the small picture in the article; the popup shows the large one
    thumb = image.resize((840, 840 * image.height // image.width), Image.Resampling.LANCZOS)
    write_webp(thumb, OUTPUT.with_name("early-designs-thumb.webp"), WEBP_QUALITY)
    print(f"{image.width}x{image.height}: avif {avif / 1024:.0f} KB, webp {webp / 1024:.0f} KB")


if __name__ == "__main__":
    main()
