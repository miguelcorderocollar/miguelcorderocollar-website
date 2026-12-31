# Videos

`/videos/` plays Miguel's YouTube videos behind our own cover and controls. Adding one is a content-only change:

1. Add the video to `videos/videos-data.json`: `id`, `youtube` (the id in its address), `title`, `type`, `channel`, `date`, `duration` in seconds, a short `note`, and one `link` to the thing it shows. The page lists the newest first and gives that one the most room. Set `updated` to today.
2. Run `python3 scripts/build_video_posters.py`. It takes the video's thumbnail from YouTube and writes `public/images/videos/<id>.avif` and `.webp`. Pass an `id` to fetch it again after changing a thumbnail.

Types (`film`, `devlog`) and channels (`personal`, `niebla`) are named in `src/lib/videos.ts`. Nothing about a type or channel shows until a video uses it.

The covers are designed graphics with words in them, so they are left out of the shader treatment on purpose.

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
