import { modifiedDate, type BlogPost } from './blog';
import type { Card } from './social-card';

export const SITE = 'https://miguelcorderocollar.com';
export const BLOG_DESCRIPTION = 'Notes on software, tools, and things worth understanding.';
/** Every social card has this size. They are drawn at build time by src/lib/social-card.ts. */
export const SOCIAL_SIZE = { width: 1200, height: 630 };
/** One card per part of the site. The name is the page's `page` prop; any other page uses `home`. */
export const SECTION_CARDS: Record<string, Card> = {
  home: { title: 'Miguel Cordero Collar', text: 'I build things with AI and write about what I learn.', art: 'mountain' },
  blog: { title: 'Notes', text: 'What I build, what I try and what I learn along the way.', footer: 'miguelcorderocollar.com/blog', art: 'sphere' },
  projects: { title: 'Projects', text: 'Apps, tools and agent skills I’ve made, and the open source I’ve helped with.', footer: 'miguelcorderocollar.com/projects', art: 'cube' },
  people: { title: 'People', text: 'The public figures who shaped how I think and work.', footer: 'miguelcorderocollar.com/people', art: 'ring' },
  trends: { title: 'Trends', text: 'When I got interested in something, and when everyone else did.', footer: 'miguelcorderocollar.com/trends', art: 'cone' },
  quotes: { title: 'Quotes', text: 'Lines I keep coming back to.', footer: 'miguelcorderocollar.com/quotes', art: 'diamond' },
  videos: { title: 'Videos', text: 'Things I make, and music videos I used to cut.', footer: 'miguelcorderocollar.com/videos', art: 'play' },
  music: { title: 'Music', text: 'Songs I love, put together in new ways.', footer: 'miguelcorderocollar.com/music', art: 'mix' },
  brand: { title: 'Brand', text: 'My logo, portrait and banners, ready to download.', footer: 'miguelcorderocollar.com/brand', art: 'cylinder' },
};
export const articleCard = ({ data }: BlogPost): Card => ({ title: data.title, text: data.description, footer: 'miguelcorderocollar.com/blog', art: data.card });

export const sectionImage = (page: string) => {
  const name = page in SECTION_CARDS ? page : 'home';
  return { path: `/social/${name}.png`, alt: `${SECTION_CARDS[name].title}. ${SECTION_CARDS[name].text}` };
};
export const postImage = (post: BlogPost) => ({ path: `/social/blog/${post.data.slug}.png`, alt: `${post.data.title}. ${post.data.description}` });

const abs = (path: string) => new URL(path, SITE).href;

/**
 * The same Person described on the homepage (see src/data/profile-schema.json).
 * Repeated inline because search engines read each page's JSON-LD on its own and
 * do not resolve an `@id` that is only defined on another page.
 */
const author = {
  '@type': 'Person',
  '@id': abs('/#miguel-cordero-collar'),
  name: 'Miguel Cordero Collar',
  url: abs('/'),
};

const breadcrumb = (items: [name: string, path: string][]) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name,
    item: abs(path),
  })),
});

export function postUrl(post: BlogPost) {
  return abs(`/blog/${post.data.slug}/`);
}

/**
 * Raw source URL advertised to agents. Always the `.md` file: every article has one and static
 * hosts serve it as text/markdown, whereas `.mdx` has no reliable MIME type (it can be downloaded).
 */
export function postSourceUrl(post: BlogPost) {
  return abs(`/blog/${post.data.slug}/index.md`);
}

export function wordCount(post: BlogPost) {
  return (post.body ?? '').split(/\s+/).filter(Boolean).length;
}

/** Topics for search/feeds. `sample` is an internal label, not a topic. */
export function topics(post: BlogPost) {
  return post.data.tags.filter((tag) => tag !== 'sample');
}

export function postSchema(post: BlogPost) {
  const url = postUrl(post);
  const keywords = topics(post);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BlogPosting',
        '@id': `${url}#article`,
        headline: post.data.title,
        description: post.data.description,
        url,
        mainEntityOfPage: { '@type': 'WebPage', '@id': url },
        image: [abs(postImage(post).path)],
        datePublished: post.data.published.toISOString(),
        dateModified: modifiedDate(post).toISOString(),
        author,
        publisher: author,
        isPartOf: { '@type': 'Blog', '@id': abs('/blog/#blog'), url: abs('/blog/') },
        inLanguage: 'en',
        wordCount: wordCount(post),
        ...(keywords.length ? { keywords: keywords.join(', ') } : {}),
      },
      breadcrumb([['Home', '/'], ['Blog', '/blog/'], [post.data.title, `/blog/${post.data.slug}/`]]),
    ],
  };
}

export function blogSchema(posts: BlogPost[]) {
  const latest = posts[0] ? modifiedDate(posts.reduce((a, b) => (modifiedDate(b) > modifiedDate(a) ? b : a))) : undefined;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Blog',
        '@id': abs('/blog/#blog'),
        url: abs('/blog/'),
        name: 'Miguel Cordero Collar | Blog',
        description: BLOG_DESCRIPTION,
        inLanguage: 'en',
        author,
        publisher: author,
        ...(latest ? { dateModified: latest.toISOString() } : {}),
        blogPost: posts.map((post) => ({
          '@type': 'BlogPosting',
          '@id': `${postUrl(post)}#article`,
          headline: post.data.title,
          url: postUrl(post),
          datePublished: post.data.published.toISOString(),
        })),
      },
      breadcrumb([['Home', '/'], ['Blog', '/blog/']]),
    ],
  };
}
