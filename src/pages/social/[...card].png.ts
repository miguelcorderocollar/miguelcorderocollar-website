import type { APIRoute } from 'astro';
import { getPublishedPosts } from '../../lib/blog';
import { articleCard, SECTION_CARDS } from '../../lib/seo';
import { renderCard } from '../../lib/social-card';

export async function getStaticPaths() {
  const posts = await getPublishedPosts();
  return [
    ...Object.entries(SECTION_CARDS).filter(([name]) => name !== 'blog' || posts.length > 0).map(([card, props]) => ({ params: { card }, props })),
    ...posts.map(post => ({ params: { card: `blog/${post.data.slug}` }, props: articleCard(post) })),
  ];
}

export const GET: APIRoute = async ({ props }) => new Response(new Uint8Array(await renderCard(props as Parameters<typeof renderCard>[0])), { headers: { 'Content-Type': 'image/png' } });
