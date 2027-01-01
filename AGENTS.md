# Repository guidance

## Personal design system

- Use [Miguel Personal Style](https://github.com/miguelcorderocollar/miguel-personal-style) for this site's visual identity, components, and interaction patterns.
- Find the maintained local checkout first, currently `/home/mikelon797/dev/miguel-personal-style`, and read `skills/mikelon-design-system/SKILL.md` and its relevant references before UI work. Locate the checkout again if that path moves.
- Prefer that maintained source over a potentially stale installed copy. If no local checkout is available, consult the source repository or install its skill using the README instructions. Do not install another copy just for this site when the maintained checkout is available.
- The site consumes the kit as the pinned npm dependency `miguel-personal-style` (a Git tag in `package.json`). Import `miguel-personal-style/css` and `miguel-personal-style/element`; do not copy kit files into `public/`. To take a newer kit, change the tag and review every page.
- Reuse its tokens, typography, components, dot forms and motion guidance. Site CSS in `src/styles/` only lays pages out. Something the kit lacks is a kit gap: open an issue in the design-system repo instead of forking it here.

## Content-only updates

- People entries and other small copy changes are data-driven. When adding a person or editing text in JSON/content files, do not run browser or visual UI verification unless the user asks for it or the implementation itself changes.
- Follow [`docs/people-descriptions.md`](docs/people-descriptions.md) when writing or revising People summaries.
- Follow [`docs/trends-descriptions.md`](docs/trends-descriptions.md) when writing or revising Trends descriptions. Every trend signal must have a concise, neutral `aboutMarkdown` description with at least one useful source link for the About this topic popup. Use `contextMarkdown` only when it adds specific, useful personal context; never add filler just to populate a button.
- Follow [`docs/videos.md`](docs/videos.md) when adding a Video.
- Follow [`docs/music.md`](docs/music.md) when adding or removing a Music piece.
- Quote entries use English in `text`; when the original wording is not English, preserve it in `originalText` so the existing translation control can expose it.
- If a quote's attribution is missing or unverified, use `Unknown author` rather than guessing or retaining an unverified attribution. Preserve the submitted wording, set `source` to `User-submitted`, and leave `sourceUrl` empty unless a reliable source is provided.
- For these small updates, validate the changed JSON, run `git diff --check`, and inspect the diff for correctness. Run `python3 scripts/validate_people.py` for People entries. Keep the existing UI untouched.
- After a straightforward, fully specified content-only addition such as a trend, quote, or person is validated, commit the task's related changes. Keep unrelated user changes out of the commit, and do not commit ambiguous or incomplete work.
- Once an issue's requested work is complete and verified, close the corresponding GitHub issue with state reason `completed`. Leave ambiguous, incomplete, or skipped issues open.
- UI, layout, styling, interaction, or shader changes still require the appropriate focused verification.

## Recommendations backlog

- When the user asks to add something to "the recommendation issue" or the Recommendations list, append it to [Issue #34, Recommendations backlog](https://github.com/miguelcorderocollar/miguelcorderocollar-website/issues/34).
- Treat Issue #34 as the single running backlog. Keep it open and do not create a separate issue for each recommendation unless the user asks.
- Add each item under its category with a name, source link, topic tags, and a short personal note when available. One item may have multiple topic tags, and preserve source or credit details.
- Do not build or edit the Recommendations page from a new entry alone. Keep collecting entries in Issue #34 until the user asks for implementation or the backlog is clearly large enough to plan it.

## Astro sources

- All page source is in `src/pages/`, with shared layouts/components in `src/`. Page styles are in `src/styles/` and browser scripts in `src/scripts/`, both bundled by Astro. Fonts, approved assets, downloads and the shader tool's scripts are in `public/`. `dist/` is generated and ignored. Keep private inputs outside `public/`.
- Collection JSON and recipes stay in their root source directories. Astro reads them during builds. Blog articles belong in `src/content/blog/`, with stable explicit slugs. Use the shared published-post selector for every article output.
- Run `npm ci` for dependencies, `npm run check` for source/content checks, and `npm test` for build regression checks. Review material UI changes in the browser.

## Blog writing

- When Miguel wants to write, draft, edit or review a blog article, follow the [`blog-writing` skill](.agents/skills/blog-writing/SKILL.md). `.claude/skills/blog-writing` is a symlink to the same skill.
- Treat his chat rambling as raw material: organise it, keep his voice, suggest cuts and additions, and run the skill's review checklist on every draft.
- New articles stay `draft: true` until he approves publishing.
- When he wants to share something on social media, follow the [`social-promotion` skill](.agents/skills/social-promotion/SKILL.md) (`.claude/skills/social-promotion` is a symlink). He publishes the posts himself.

## UI changes

When changing Astro, HTML, CSS, or JavaScript:

1. Start the Astro development server on port 8000 if one is not already running:

   ```bash
   npm run dev
   ```

2. Open `http://localhost:8000` in the default browser. Use `xdg-open` on Linux and `open` on macOS.
3. Run the server in the background so it does not block other operations.
4. After the change, tell the user they can refresh the browser to see the update.

## Markdown sync

When changing homepage profile facts in `src/pages/index.astro`, also update the full profile mirror in `documents/Miguel-Cordero-Profile.md`. Astro generates `/index.md` on each build. Run `python3 scripts/build_projects.py` after changing project data to keep the selected-project section in the profile aligned.

`documents/Miguel-Cordero-CV.md` is a curated, AI-focused CV, served by the curriculum's "Copy .md" button. Keep relevant role, skill and project facts consistent with the homepage, without copying the full page into the CV. Run `python3 scripts/build_cv.py` after editing the CV and review both PDF pages. See `docs/cv.md` for dependencies and the build workflow. The project and agent-content builders must not overwrite the curated CV.

## Image processing

- Before adding an image to the public site, run it through the appropriate shader pipeline unless the image is intentionally excluded from the shader treatment. Use `/shader/` to tune a recipe before preprocessing the final asset.
- Keep the source link, credit, and crop recipe documented even when the source file is not committed.
- Large rasters ship as AVIF with a WebP fallback in a `<picture>`. See [`docs/performance.md`](docs/performance.md) before adding one.

### People portraits

- Build People portraits with `python3 scripts/build_people_portraits.py` after adding or changing a portrait recipe.
- The People page draws each portrait live in dots from `public/images/people/dots/<id>.webp`, a 320px greyscale photograph the same script writes (`--dots-only` rebuilds just these). These skip the shader on purpose. The baked halftones below are the no-JavaScript fallback.
- Normalize every crop to a 640×640px square before running the shader so all portraits use the same dot size.
- The script writes each portrait as AVIF (quality 60, the version pages use) and a WebP at quality 75 (the fallback), both encoded from one lossless shader render. Never resample a finished halftone, since that creates moiré. Keep source photos and temporary crops in the ignored `images/people/source/` and `images/people/cropped/` directories. Only the `.avif` and `.webp` files in `public/images/people/processed/` and the `.webp` files in `public/images/people/dots/` belong in Git and on the published site.
- For image pipeline changes, inspect generated dimensions and file sizes, run `git diff --check`, and visually inspect a representative output. Browser verification is not required unless the implementation changes the UI.
