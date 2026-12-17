# People portraits

Portraits on `/people/` are cropped to a square around a normalized focal point,
then passed through the default shader recipe in [`image-shader.md`](image-shader.md).
The crop settings live in [`people/portrait-recipes.json`](../people/portrait-recipes.json).

The published files use a standardized delivery format: 640×640px WebP,
quality 75. Every crop is resized to the same square canvas before the shader
runs, so the fixed shader cell produces the same dot size in every portrait.
On `/people/`, each portrait is drawn live in dots by the design system
(`<mcc-dots kind="photo" cell="5">`), the same way as the homepage mountain. The
element reads a small greyscale photograph, not the baked halftone: a 320×320px
WebP per person in `public/images/people/dots/`, made from the same crop with
its tones stretched so dark photographs stay readable. These files skip the
shader on purpose, because the browser makes the dots. The baked halftone stays
as the fallback when JavaScript is off, and it is the portrait the data files
point to.

Build or rebuild the complete People collection with:

```bash
python3 scripts/build_people_portraits.py
```

The command reads local source images from the ignored `images/people/source/`
directory, creates temporary square crops and normalized shader inputs, and
writes only the final published assets to `public/images/people/processed/`
and `public/images/people/dots/`. `--dots-only` rebuilds the dot sources and
leaves the baked halftones untouched.
The source and crop directories are ignored by Git and must not be added to the
published repository. Keep the source links and credits in
[`people/people-data.json`](../people/people-data.json).
