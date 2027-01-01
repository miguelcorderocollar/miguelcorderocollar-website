import type { APIRoute, GetStaticPaths } from 'astro';
import { getPublishedPosts, type BlogPost } from '../../../lib/blog';
import { articleMarkdown } from '../../../lib/article-markdown';

interface Props {
  post: BlogPost;
}

export const getStaticPaths: GetStaticPaths = async () =>
  (await getPublishedPosts()).map((post) => ({
    params: { slug: post.data.slug },
    props: { post },
  }));

export const GET: APIRoute = async ({ props }) => {
  const { post } = props as Props;
  const source = await articleMarkdown(post);

  return new Response(source, {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
};
