# Music

`/music/` plays the mixes and mashups Miguel approves. Adding one is a content-only change:

1. Add the piece to `music/music-data.json`: `id`, `title`, `type`, `date`, a short `note`, and every original song with its artist. `article` is optional. The page lists the newest first.
2. Add `src/data/<id>.json` with `by`, `src`, `duration`, 120 loudness `levels` from 0 to 1, the same for each of the `songs` (measured against the loudest moment of the whole piece), and timed `notes`.
3. Put the audio in `public/audio/<id>/mix.mp3`, only after Miguel says that this piece may be published. Until then keep it in `/work/audio/<id>/mix.mp3`: the development server plays it, and a build leaves it out and says so.

The types are named in `src/lib/music.ts`. Original music already has a name there, and nothing shows until a piece uses it.

Miguel approved publishing *If She Feels It* on 2026-12-29 and *Drama en las estrellas* on 2027-01-01. The original songs belong to their owners and we have no licence. If a rights holder asks, delete the piece's folder in `public/audio/` and point its `src` back to `/work/`, or remove its entry. *Till It's Over* also plays in the DJ article, from the same file.
