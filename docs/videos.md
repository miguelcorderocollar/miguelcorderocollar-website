# Videos

`/videos/` shows small covers in rows, newest first, with tabs. Each has its title, its date and an Info button; the cover opens the video large. Adding one is a content-only change:

1. Add the video to `videos/videos-data.json`:
   - `id`, `youtube` (the id in its address), `title`, `category`, `date` and `duration` in seconds.
   - `note`: one plain sentence on what it is.
   - `context`: optional, Miguel's own reason or story behind it. Never invent one.
   - `links`: the thing it shows, an article, a source. The YouTube link is added by itself. The list can be empty.
   - Set `updated` to today.
2. Run `python3 scripts/build_video_posters.py`. It takes the video's thumbnail from YouTube and writes `public/images/videos/<id>` in two sizes, as AVIF and WebP. Pass an `id` to fetch it again after changing a thumbnail. The video must be public; for one that is not yet, put its thumbnail at `images/videos/source/<id>.jpg` first.

The tabs are the categories in `src/lib/videos.ts`: `projects`, `niebla`, `animation`, `music-videos` and `other`. A tab only shows once a video uses it, and the first one is open at the start. Search looks through every tab, in titles, notes, context and links.

The covers show what the video looks like, often with words in them, so they are left out of the shader treatment on purpose.

## In an article

Any video in the collection can play inside an `.mdx` article, with or without a caption:

```mdx
import VideoPlayer from '../../components/VideoPlayer.astro';

<figure>
  <VideoPlayer id="norte" />
  <figcaption>What Norte does, in 75 seconds.</figcaption>
</figure>
```

## The player

`src/scripts/video.js` loads YouTube's player API on the first play, never before, and from the domain that sets no cookies until then. When a video ends, the cover comes back.

- YouTube does not allow anything on top of its player, so the controls stay below the picture.
- YouTube still shows the video's title and its logo for a moment, and suggestions while paused. No setting removes them.
- An iPhone cannot put our own box in full screen. There YouTube's controls stay on, because they can.
