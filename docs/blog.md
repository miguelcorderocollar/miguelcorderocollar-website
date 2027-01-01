# Blog

Blog posts live in `src/content/blog/` as Markdown files. Astro validates every post against the schema in `src/content.config.ts`.

Each post must provide a stable, lowercase, hyphenated `slug`. The same slug cannot be used by another collection entry, including a draft. The required `published` value is a date or timestamp; posts with a publication time in the future are withheld until that time. Set `draft: true` to keep a post out of public output. Drafts are still shown, with a Draft label, in `npm run dev` so they can be reviewed locally; drafts tagged `fixture` stay hidden there too. `tags` may be omitted and defaults to an empty list.

```yaml
---
title: "A post title"
description: A concise summary for the listing, metadata, and feed.
published: 2026-11-08
tags:
  - tooling
card: cube
draft: false
slug: a-post-title
---
```

Eligible posts appear at `/blog/`, with individual pages at `/blog/<slug>/`. Each page also has a Markdown version at `/blog/<slug>/index.md` (see [Copy .md](#copy-md)). `/rss.xml` includes the same published posts. Only eligible posts produce static pages and Markdown files, and `/sitemap.xml` uses the same published-post selection. Drafts and future posts produce no public files.

`sample-post.mdx` is a labelled content and interaction specimen. `sample-plain-markdown.md` is a short labelled plain-Markdown specimen that keeps the list and the older/newer article links exercised. Posts tagged `sample` show a Sample label instead of a `#sample` tag; they are only visible in development and preview deployments, never in production. `draft-fixture.md` and `future-fixture.md` are fixtures that must stay unpublished.

Run `npm run dev` to preview edits. Run `npm test` before publishing. Changing a title or filename does not change its URL when the explicit `slug` stays the same. Changing an established slug requires a redirect. A scheduled date is evaluated at build time; publish with a new deployment after that date. Dates without times are interpreted as midnight UTC.

Keep articles in `src/content/blog`, outside `public`. The Markdown endpoint emits only published articles. Do not copy source articles into `public`, which would bypass draft filtering.

Use root-relative links for site pages and images, such as `/projects/` and `/images/bg/mountains-after-hours.png`. This keeps links correct in both the article and its raw Markdown representation. New photographic assets follow the site's shader and provenance workflow.

## When the blog is visible

The blog is hidden until there is a real article, and sample posts only exist outside production.

| Environment | Sample posts (`sample` tag) | Real posts |
| --- | --- | --- |
| `npm run dev` (local development) | shown | shown |
| Vercel preview and development deployments (`VERCEL_ENV`) | shown | shown |
| Vercel production, a plain `npm run build` | **hidden** | shown |

`BLOG_SAMPLES=1` forces the samples on (`npm test` sets it so the fixtures are exercised).

While no article is visible, the blog does not exist: no `/blog/` or `/rss.xml` file, no "Blog" link in the header or homepage tile (the homepage grid returns to three tiles), no RSS autodiscovery link, no sitemap entry, no `llms.txt` lines, and no "Blog" section in `/index.md` or the profile Markdown. The first non-sample, published, non-draft article switches all of that on at once. Keep the samples while testing; they are never public in production.

## Search and agent discovery

Everything below is derived from the published-post selection and the frontmatter; there is nothing to maintain by hand.

- **`updated`** (optional): set it only when an article is materially revised. It becomes `dateModified` in the JSON-LD, `article:modified_time`, the article's sitemap `lastmod`, and the feed's `lastBuildDate`. It cannot be earlier than `published` (the build fails). Without it, the publication date is used. Do not bump it for typo fixes: Google only trusts `lastmod` when it is consistently accurate, which is why `lastmod` outside `/blog/` comes only from dates the source data records (profile schema, People, Quotes, Trends, Projects review, Brand approval) and the Shader page carries none.
- **Structured data** (`src/lib/seo.ts`): each article emits `BlogPosting` (headline, description, `image`, `datePublished`, `dateModified`, `author`, `publisher`, `inLanguage`, `wordCount`, `keywords`) plus a `BreadcrumbList`. `/blog/` emits `Blog` with its `blogPost` entries. The author is the same Person as the homepage (`/#miguel-cordero-collar`), repeated inline because search engines do not resolve an `@id` defined on another page.
- **Per-page head:** canonical URL, Open Graph `article` tags (published/modified time, author, topics), a Twitter large card, and `<link rel="alternate" type="text/markdown">` pointing at `/blog/<slug>/index.md`.
- **`/sitemap.xml`**, **`/rss.xml`** (RSS 2.0 with `atom:link rel="self"`, `language`, deterministic `lastBuildDate`, stable permalink GUIDs, categories and `dc:creator`), and **`/llms.txt`** are all generated from the same posts, so a draft or future post can never leak into them. `llms.txt` lists every published article with a `.md` link; its static text lives in `src/data/llms.txt` (the `{{BLOG}}` placeholder is replaced at build time). Machine-facing links always use `.md` because static hosts serve it as `text/markdown`, while `.mdx` has no reliable MIME type.
- **Social card:** each article gets its own 1200×630 preview at `/social/blog/<slug>.png`, drawn at build time from its title and description, so there is nothing to export. The optional `card` field picks the picture: `sphere` (default), `cube`, `cone`, `ring`, `diamond`, `cylinder`, `forms` (all six) or `mix` (the DJ article's songs). A title that is too long to fit stops the build. See `docs/brand-assets.md`.

`tests/build.test.mjs` and `tests/publishing.test.mjs` enforce all of this (valid JSON-LD that matches the visible `h1`, consistent canonical/Open Graph URLs, ISO dates, `lastmod` equal to `dateModified`, feed identity, `llms.txt` coverage, and the `updated` rules).

## Code blocks

Every fenced block becomes the design system's `.mcc-code`. Parameters after the language are all optional, so choose them by context:

| Parameter | Adds | Use it when |
| --- | --- | --- |
| `title="app.js"` | A title bar | The file name helps the reader |
| `copy` | A Copy button | Readers will paste the code, such as a command |
| `{2}` or `{2,4-6}` | An orange bar beside those lines | The text talks about one line |

For example, ` ```js title="app.js" copy {2} `. `src/lib/code-block.mjs` builds the markup.

## Image popup

`src/components/ImagePopup.astro` shows a small picture that opens a large one with a title, a text and optional facts. It needs an `.mdx` article:

```mdx
<ImagePopup src="/images/blog/stamp" title="The stamp" alt="What the picture shows" width={1680} height={910} facts={{ Signature: '35 mm' }}>
  One or two sentences about it.
</ImagePopup>
```

Use it for any picture that would otherwise fill the text column: keep it small in the article and let the reader open it. Add `caption` to a picture that stands alone, which also shows the text under it.

Save three files in `public/images/blog/`: `stamp.avif` and `stamp.webp` (large) and `stamp-thumb.webp` (about 480px, 3:2, with the subject in the middle). To put it beside a code block, wrap both in `<div class="article-beside">`, with blank lines around the block. Without JavaScript the picture is a link to the large file.

`stamp` and its thumbnail are Miguel's own Blender renders of the stamp he designed, in colour on purpose: they show an object, so they skip the shader.

## Collage

`src/components/Collage.astro` shows six pictures in one block, the first one large, and each opens its full version in a popup.

The popup is `src/components/PicturePopup.astro`, which the collage brings with it. It opens any `<a data-picture href="full picture"><img … width height></a>` in the same article, and links inside one `data-pictures` element form a set with Previous, Next and the arrow keys. An article without a collage can add `<PicturePopup />` once.

The collage takes a `label` and `pictures` (`src`, `full`, `alt`). The Niebla article loads them from the game's press page (`niebla.miguelcorderocollar.com/pictures/press/` and `/kit/`), so there is no second copy here: if those addresses change, the article must change too.

`niebla-first-day.webp` and `niebla-now.webp` are captures of the game by Miguel, from the same camera and cropped alike. Map data © IGN, Catastro and OpenStreetMap contributors. Pictures of the game stay in colour, without the shader, because they show the game.

## Valley layers

`src/components/ValleyLayers.astro` draws the valley of the Niebla article in dots, seen from the west: ground, roads and water, buildings, and trees. The layers arrive once, and four buttons show the valley up to a layer. The drawing is one SVG with five paths, baked into `src/data/niebla-valley.json`. Phones show a crop of the same drawing, made with CSS.

Dragging the picture, or the arrow keys, turns it. `src/scripts/valley-turn.ts` then draws the same layers on a canvas from `src/data/niebla-valley-3d.json` (about 40 KB gzipped, loaded when the picture comes into view). It starts from the baked view and reads colours, sizes and visible layers from the SVG's CSS. After a click or a drag the wheel zooms until the pointer leaves; before that it scrolls the page. A trackpad pinch and the + and - keys also zoom. On touch, sideways drags turn it and vertical ones scroll the page. The Full screen button opens the whole figure, with the layers and the credit; there the wheel and two fingers always zoom. iPhones have no full screen for page elements, so it fills the window instead.

To bake it again, export `core.npy` (heights every 5 m) and `valley.json` (buildings, roads, water, trees and places in local metres) from the private Niebla repository into a folder, then run this, which writes both files (it needs NumPy):

```bash
python3 scripts/build_niebla_valley.py <folder>
```

The 3D file is in metres from the corner of the valley and must never say where that corner is. The view and the spacing of the dots are constants at the top of the script. Do not commit the two input files or any real-world coordinates. Heights are IGN MDT05 and LiDAR (CC BY 4.0), buildings are from Catastro, and roads and water are © OpenStreetMap contributors (ODbL), so the credit under the picture must stay. The label says 272 buildings because some of the 290 outlines belong to the same building; the drawing has one dot per outline.

## Progress hill

`src/components/ProgressHill.astro` draws the twelve days of making Niebla: the total lines of code at the end of each day above the dates, and the agents started that day below. Orange marks the 23rd, when anyone could play, and light orange the agents that worked on videos. Phones get a second drawing where one dot is 3,000 lines instead of 1,500.

The numbers are in `src/data/niebla-progress.json` and come from the private Niebla repository: lines in its `ts`, `mjs`, `js`, `py`, `css` and `html` files at the end of each day, and agents up to version 1.0, at 07:22 on 30 December. Agents that worked on the website, the social profiles or the press page don't count as videos. The article repeats the totals too. The `aria-label` repeats some of them, so change both together.

## Audio player

`src/components/AudioPlayer.astro` is the design system's `<mcc-player>`: play, title, time and a seek bar drawn from the track's loudness. `src` is any URL the browser can stream, so the host can change without touching the component. `levels` holds about 120 loudness values from 0 to 1. Two extras are optional: `lanes` (`{ name, levels }` for each song inside the track) shows one row per song, and `notes` (`[second, text]` pairs) adds a line saying what is happening.

Published audio lives in `public/audio/<name>/`. The DJ article's files are there because Miguel decided to publish them on 2026-12-28; the songs in them belong to their owners and we have no licence, so remove the files if a rights holder asks. Keep audio we don't publish in the ignored `/work/` folder, for example `/work/audio/<name>/mix.mp3`. The development server plays it, and a build leaves it out and says that the audio isn't here yet.

`src/data/till-its-over.json` holds the measurements drawn in the DJ article: the loudness of the mix, of its songs and of one song's four parts. They come from the private `ai-ultra-dj` project.

`pelican-before.webp` and `pelican-after.webp` are stills from Alex Albert's post of 21 December 2026 (https://x.com/alexalbert__/status/2135100921264971953), cropped from Miguel's screenshots. They skip the shader because the article compares how they look. We have no licence for them beyond quoting the post with credit.

## Rich articles with MDX

Use `.md` for ordinary writing and `.mdx` when an article needs component imports or expressions. Both share the same collection schema, stable URLs, draft rules and feed. Astro's official MDX integration is installed. React is not installed or required for the current components.

The sample is now `src/content/blog/sample-post.mdx`. It demonstrates Markdown formatting, nested lists, task lists, footnotes, fenced code, tables, captioned images, native HTML disclosures, inline HTML, an accessible SVG diagram, an interactive Astro component, and a lazy iframe of a local tool.

```mdx
import ReadingLab from '../../components/ReadingLab.astro';

## Try a component

<ReadingLab size={18} />
```

`src/components/ReadingLab.astro` contains its own HTML, styles and small browser script. Astro includes that script only where the component is used. It uses keyboard-operable native sliders, immediate updates, a reset button and a readable fallback with disabled controls when JavaScript is unavailable. The demo stores no state and makes no network requests.

Use native HTML for figures, disclosures, audio/video elements and small diagrams. Use a component for reusable or interactive content. Use an iframe for a separate complete document, with a descriptive title, lazy loading and a normal link to open it separately. Add actual audio/video files when publishing those formats; the sample does not include fake players without media. External embeds can make requests to their provider; the current sample uses only a local iframe.

The raw source of an MDX article, with its imports and components, is published at `/blog/<slug>/index.mdx` as plain text. Draft and future articles are excluded from both files.

### Copy .md

Each article has a **Copy .md** button that copies `/blog/<slug>/index.md`; without JavaScript it is a link to that file. It is the whole article as Markdown that makes sense wherever it is pasted: `src/lib/article-markdown.ts` converts the rendered article, makes every link absolute and replaces each visual part with text the page already has.

| In the article | In the `.md` | The text comes from |
| --- | --- | --- |
| Picture, collage, image popup | The large picture, its text and facts | `alt` |
| Video, audio, iframe | Its name and a link | The player's title, or the `title` of the iframe |
| Drawing or chart | Its description and a link to the article | `aria-label`, or the `<title>` of an SVG |
| Interactive component | What it shows and a link to try it in the article | Its entry in `custom` |
| Caption | A paragraph | `<figcaption>` |
| Decoration | Nothing | `aria-hidden="true"`, or `alt=""` |

So a description must work for someone who cannot see the drawing: say what it shows or proves, with the main numbers. The build stops when a picture, drawing, iframe or custom element has no text. For a new component, give the drawing `role="img"` and an `aria-label`; if it is a custom element that needs more, such as a list or a link to its audio, add it to `custom` in `src/lib/article-markdown.ts`.

MDX is executable project source, so only repository authors should supply it. It is not a parser for untrusted visitor submissions.
