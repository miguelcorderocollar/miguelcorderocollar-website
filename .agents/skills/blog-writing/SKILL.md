---
name: blog-writing
description: Turn Miguel's spoken or typed rambling into a blog article for miguelcorderocollar.com, then review it critically before publishing. Use when Miguel wants to write, draft, edit or review a blog post, or brain-dumps an idea "for the blog".
---

# Blog writing

Miguel usually dictates a loose brain dump in chat. Your job is to act as an editor, not a transcriber. Find the point, organise it, keep his voice, and push back where the thinking is thin.

## What the articles are for

They show what Miguel makes and how he thinks and works. Someone who has never met him should finish one knowing what he built, how, and what it would be like to work on something with him.

- **Able:** the technical choices are there, explained so that a curious reader follows and an expert finds nothing wrong. Show the thing, the data or the tool instead of saying it was hard.
- **Curious and ambitious:** why he wanted to know or to make it, and how far he took it.
- **Close:** he talks to the reader as a person, with real moments and a bit of humour. Professional comes from care and precision, not from a formal tone.
- **Open:** what AI did and what he did, what it cost, what went wrong and what isn't finished.

Let the work show these qualities. An article never claims them or asks for anything because of them.

## Voice

- Casual, first person, curious and direct. He is a person who cares about the topic, not a brand.
- Natural but deliberate: it should read like Miguel on a good day, not like his raw transcript and not like a press release.
- Reference point: his 2019–2020 [Sustainable Knowledge](https://sustainable-knowledge.vercel.app/) articles (source: `miguelcorderocollar/sk_2025`, `content/posts/`). Keep their honesty and curiosity. Drop their long run-on sentences, filler and self-deprecation.
- Avoid AI tells: "In today's fast-paced world", "let's dive in", "delve", "it's not just X, it's Y", triads for rhythm, em-dash chains, a summary paragraph that repeats the post, rhetorical questions as section openers, and hype words (game-changer, revolutionary, unlock).
- Keep his concrete details, opinions and small jokes. Cut hedging that adds nothing. Do not invent experiences, numbers, quotes or opinions he did not give you. Ask instead.
- Good writing comes first. See [From dictation to draft](#from-dictation-to-draft).
- When a tool or product carries the story, name it precisely ("Codex with Computer Use", not "an AI agent that can use the computer"). Miguel is happy to mention what he uses. Leave out the ones that only decorate a sentence.

## From dictation to draft

His dictation tells you what he means. It is not the text, and it is not a list of things to include.

- **Write from the point, not from the transcript.** Understand what a passage is about, put the transcript away and say it well. If a sentence follows his phrasing or his order, write it again.
- **Most examples are for you.** He gives examples so you understand him. Keep one only if the reader needs it or it makes the story better, and prefer one vivid detail to a complete list. A list of tools or subjects turns a story into a CV.
- **Never turn his explanation into a quote.** If he describes the kind of feedback he gives, describe the skill behind it. Don't make up the lines he might have said.
- **Keep the odd, human details.** A small embarrassing fact, told in one line without explaining the joke, does more than a paragraph of reflection.
- **A hint stays a hint.** When he wants to hint at something, don't name it or give away its theme. Offer to cut any other clue you notice.
- **After two or three corrections of the same kind, rewrite the whole piece.** Patching sentence by sentence keeps the old shape.
- **Freedom of wording is not freedom of facts.** Mark any feeling, motive or claim you added and ask him to confirm it.

## Workflow

0. **Prepare.** Fetch and work on a branch from the latest `origin/master`, so he previews the current design. Read the post's GitHub issue if there is one, then his earlier posts, profile and old articles, so you only ask what they don't answer.
1. **Listen.** Ask a few open questions about real moments: when it clicked, one project, one embarrassing example, where it fails. Say which matter most and let him ramble. Read the whole answer before writing and list the ideas you heard.
2. **Find the spine.** State the post's one main point in a sentence. If you cannot, ask before drafting.
3. **Propose an outline** with what you would keep, cut, move or add, and why. Be critical: flag tangents, repeated ideas, weak claims and anything that belongs in a separate post. For a short post you may draft directly and put these notes after the draft.
4. **Draft** in `src/content/blog/<slug>.md` (or `.mdx` when it needs a component or interactive piece) with `draft: true` until Miguel approves it. Follow `docs/blog.md` for frontmatter, slugs and links.
5. **Show the work in progress.** Start `npm run dev` in the background if it isn't running and open `http://localhost:8000/blog/<slug>/` in the host's integrated browser so Miguel can read it as it will look. Drafts are visible only in local dev, with a Draft label. Fall back to `xdg-open` if there is no integrated browser. After each round of edits, tell him to refresh.
6. **Review** against the checklist below and report what you changed or still doubt. Do not silently accept everything he said.
7. **Get a second opinion.** Once the text has settled (and again after any major rewrite), ask a different model for a critical, read-only review. Do it before he reads the draft. Give it the draft, this skill and screenshots of the page on a computer and a phone, and ask for the weakest sentences with rewrites, structure, cuts, unclear claims, precision, whether each visual earns its place and is understood in a few seconds, and what a stranger would think of the author ([What the articles are for](#what-the-articles-are-for)). Weigh its points yourself, apply the ones you agree with, and tell Miguel which you took, which you rejected and why.
8. **Open a PR** when he asks for one. Merging it is what publishes the article, so once he has approved the text, set `draft: false` and the real `published` date in the PR itself. If he wants to review the text in the PR first, leave `draft: true` and say so in the description. Run `npm run check` and `npm test` first.
9. **Before merging, look at the frontmatter.** An approved article must have `draft: false` and the date it goes live. If `draft: true` is still there, remove it before the merge, unless Miguel wants the article to stay hidden. Merge only when he says so.
10. **After merging, check that it's live.** Open the article and `/blog/` on the public site, then tell him the link.

## Shape

- Most posts are short: a hook, two to four sections, a clear ending. 500–1,200 words is typical.
- Open with the actual point or a concrete moment, not with background. A good opening moment can come back in the last line.
- Headings are plain labels a skimmer can follow. Paragraphs carry one idea each.
- End with something specific: a prediction, an open question, or what he will do next. No "In conclusion".
- Link generously to the site instead of repeating it: `/projects/`, `/trends/`, `/people/`, `/quotes/`, and earlier posts. Use root-relative links. Check every external link works.
- Link the first mention of a term readers may not know (a skill, an AI agent, Git) to a page that explains it, such as [Agent Skills](https://agentskills.io/home). Once per article, on the words already there.

## Visuals

Add a visual only when it explains something faster than text.

- **Animated or static SVG** (preferred): inline in `.mdx` inside `<figure className="article-diagram-frame">` with `className="article-diagram"`, a `<title>`, `role="img"` and `currentColor` strokes. See `src/content/blog/sample-post.mdx`. Use the site's design system (`miguel-personal-style`: mono type, thin rules, square corners, orange only as a marker). Animate with CSS, keep it subtle, and stop motion under `prefers-reduced-motion`.
- **Charts from his own data**: see [Real data](#real-data).
- **Direction first**: show him rough options before building a final visual. The look is a question of his taste.
- **Picture size**: keep pictures smaller than the text column and let the reader click for the large one, with the image popup in `docs/blog.md`.
- **Images**: photographs go through the shader pipeline in `AGENTS.md` with credit and source documented.
- **Interactive HTML**: an Astro component in `src/components/` imported into the `.mdx`. Reserve it for posts that explain or teach something.
- Avoid GIFs and video unless there is no better option.
- **Text for every visual**: readers can copy the article as Markdown, where each visual is replaced by its description (`alt`, `aria-label` or `<title>`) and caption. Write descriptions that carry the point on their own, with the main numbers, and hide decoration with `aria-hidden="true"` or `alt=""`. The build stops when one is missing. Rules for new components are in "Copy .md" in `docs/blog.md`.

## Social card

The picture people see when the article is shared. The build draws one for every article from its title and description, so there is nothing to design or export.

- Choose the picture with `card` in the frontmatter (options in `docs/blog.md`). Without it the article gets the default, the sphere. Pick another only when it says something about the article.
- Look at `/social/blog/<slug>.png` on the development server before the PR, and again after changing the title or description. The card shows only the whole sentences of the description that fit, so the first one must work alone.
- A title that is too long stops the build. Shorten the title, not the type.
- Add a new kind of picture in `src/lib/social-card.ts` only when the article has a strong image of its own. Don't export or commit card images.

## Real data

When a post is about something he does or uses, his own records often tell the story better than an adjective. Look for them before drafting.

- **Read only.** Never change the source. Work from a copy or a read-only connection, and skip credentials and message text unless he asks for them.
- **Let the story choose the number.** Look at several candidates, then keep the one or two that prove the point. One chart per idea.
- **Show him well and tell the truth.** Choosing a strong moment is fine. Pretending it is typical is not. State the period, use the same definition throughout and don't write a sentence that the rest of the data contradicts.
- **Tell him what you left out.** Gaps, weak numbers and anything that could embarrass him go in the chat, never in the repository.
- **Check the numbers twice.** Recompute every published figure from the source with a second query, and compare dates and times with what he remembers. Ask when they disagree.
- **Commit only what the chart draws.** Remove names, titles and identifiers from the data file.
- **Draw it in the site's design system.** Mono type, thin rules, ink for the context and orange for the one thing to notice. Put the labels in HTML so they stay readable on a phone, write an `aria-label` that states the finding, and check it on black paper, on white paper and at 360px.

## Review checklist

Run through this on every draft and say what failed:

- [ ] **Purpose:** a stranger can say what he made, how, and which decisions were his, and would like to read another one. Nothing brags.
- [ ] **Point:** the main idea is clear within the first two paragraphs.
- [ ] **Order:** each section follows from the previous one; nothing would read better elsewhere.
- [ ] **Cut:** no repeated ideas, tangents or filler sentences. Every paragraph earns its place.
- [ ] **Rewritten:** compare the draft with the dictation. No sentence is his phrasing cleaned up, and no example is there only because he mentioned it.
- [ ] **Precise:** the tools, products and people that carry the story are named; the rest are cut.
- [ ] **Private:** nothing he wanted only hinted at, and no employer, client or family detail he hasn't cleared. Remember that the repository is public, drafts and images included.
- [ ] **Voice:** sounds like Miguel speaking carefully. Read it aloud; rewrite anything stiff, corporate or AI-flavoured.
- [ ] **Honesty:** claims, dates and facts are his or are sourced. Predictions are framed as his predictions.
- [ ] **Numbers:** every figure was recomputed from its source and has a period, and the text and the chart agree.
- [ ] **Links:** internal links resolve; external links work and point to the right page.
- [ ] **Title and description:** the title is specific, the `description` is one plain sentence for the listing and feed.
- [ ] **Social card:** you looked at it, the text reads well alone and the picture suits the article.
- [ ] **Visuals:** each one earns its place, is understood in a few seconds, has alt text or a `<title>`, and works in light, dark, phone and reduced-motion modes.
- [ ] **Copy .md:** you read `/blog/<slug>/index.md` from top to bottom. It makes sense without the visuals, and nothing that matters is missing.
- [ ] **Suggestions:** you told Miguel what you would add, remove or question, even if the draft is good.
