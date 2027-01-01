// The Markdown readers copy from an article: the rendered page with every visual part replaced by text.
// The text comes from what the page already says for screen readers (alt, aria-label, captions), so nothing is described twice.
// A visual without a description stops the build; see docs/blog.md, "Copy .md".
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { render } from 'astro:content';
import mdxRenderer from '@astrojs/mdx/server.js';
import { unified } from 'unified';
import rehypeParse from 'rehype-parse';
import rehypeRemark from 'rehype-remark';
import remarkGfm from 'remark-gfm';
import remarkStringify from 'remark-stringify';
import type { Element, ElementContent, Root, RootContent } from 'hast';
import type { BlogPost } from './blog';
import { clock } from './dots';

type Node = RootContent;
const SITE = 'https://miguelcorderocollar.com';

const h = (tagName: string, properties: Element['properties'], ...children: (Node | string)[]): Element => ({
  type: 'element', tagName, properties,
  children: children.map(child => typeof child === 'string' ? { type: 'text', value: child } : child) as ElementContent[],
});
const prop = (node: Element, name: string) => node.properties[name] == null ? '' : String(node.properties[name]);
const has = (node: Element, name: string) => ((node.properties.className as string[] | undefined) ?? []).includes(name);
const elements = (node: Element | Root): Element[] => (node.children as Node[]).filter((child): child is Element => child.type === 'element');
const find = (node: Element | Root, test: (node: Element) => boolean): Element | undefined => {
  for (const child of elements(node)) {
    const found = test(child) ? child : find(child, test);
    if (found) return found;
  }
};
const textOf = (node: Node | Root): string => node.type === 'text' ? node.value : 'children' in node ? (node.children as Node[]).map(textOf).join('') : '';

/** Turns an article's HTML into Markdown. `url` is the article's own address and `name` identifies it in errors. */
export async function htmlToMarkdown(html: string, url: string, name: string): Promise<string> {
  const fail = (what: string): never => { throw new Error(`${name}: ${what} See "Copy .md" in docs/blog.md.`); };
  const absolute = (href: string) => new URL(href, url).href;
  const inArticle = (words: string) => h('a', { href: url }, words);
  const described = (label: string, words = 'See it in the article') => h('p', {}, h('em', {}, label.replace(/([^.!?])$/, '$1.')), ' ', inArticle(words));

  // The custom elements articles can use. A new one needs a line here, or role="img" with an aria-label.
  const custom: Record<string, (node: Element) => Node[]> = {
    'mcc-dots': node => prop(node, 'label') ? [described(prop(node, 'label'))] : [],
    'mcc-player': node => {
      const src = prop(node, 'src');
      const by = prop(node, 'by');
      return [h('p', {}, 'Audio: ', src ? h('a', { href: absolute(src) }, prop(node, 'name')) : prop(node, 'name'), ` (${clock(Number(prop(node, 'duration')))}). ${by && `${by}. `}`, inArticle('Play it in the article'))];
    },
    'site-video': node => {
      const cover = find(node, child => has(child, 'video-cover')) ?? fail('a video has no link.');
      return [h('p', {}, 'Video: ', h('a', { href: prop(cover, 'href') }, prop(node, 'dataName')), ` (${clock(Number(prop(node, 'dataDuration')))})`)];
    },
    'song-split': node => [described(prop(node, 'ariaLabel'), 'Play them in the article')],
    'overlap-demo': node => [find(node, child => child.tagName === 'pre')!, h('p', {}, inArticle('Try it in the article'))].flatMap(clean),
    'valley-layers': node => [described(prop(find(node, child => prop(child, 'role') === 'img')!, 'ariaLabel'), 'Turn it in the article')],
    'reading-lab': node => [described(textOf(find(node, child => child.tagName === 'h3')!), 'Try it in the article')],
  };

  const inside = (node: Element | Root): Node[] => (node.children as Node[]).flatMap(clean);

  function clean(node: Node): Node[] {
    if (node.type === 'text') return [node];
    if (node.type !== 'element') return [];
    const tag = node.tagName;
    if (['script', 'style', 'link', 'noscript', 'template', 'button', 'input', 'form'].includes(tag)) {
      // Task lists are the one place where an input is content.
      return tag === 'input' && prop(node, 'type') === 'checkbox' ? [node] : [];
    }
    if (prop(node, 'ariaHidden') === 'true') return [];

    if (custom[tag]) return custom[tag](node);
    if (tag === 'svg' || tag === 'canvas' || prop(node, 'role') === 'img') {
      const title = find(node, child => child.tagName === 'title');
      const label = prop(node, 'ariaLabel') || (title ? textOf(title) : '');
      return [described(label || fail(`a <${tag}> has no description. Give it an aria-label, or aria-hidden="true" if it is decoration.`))];
    }
    if (tag.includes('-')) fail(`<${tag}> has no Markdown version. Add one in src/lib/article-markdown.ts, or give it role="img" and an aria-label.`);

    if (tag === 'img') {
      if (node.properties.alt == null) fail(`the image ${prop(node, 'src')} has no alt. Use alt="" if it is decoration.`);
      return prop(node, 'alt') ? [h('img', { src: absolute(prop(node, 'src')), alt: prop(node, 'alt') })] : [];
    }
    // Pictures side by side get a line each.
    if (tag === 'figure') return [{ ...node, children: inside(node).map(child => child.type === 'element' && child.tagName === 'img' ? h('p', {}, child) : child) as ElementContent[] }];
    if (tag === 'picture') return inside(node).filter(child => child.type === 'element' && child.tagName === 'img');
    if (tag === 'audio' || tag === 'video') {
      const label = prop(node, 'ariaLabel') || prop(node, 'title') || fail(`a <${tag}> has no title.`);
      const src = prop(node, 'src') || prop(find(node, child => child.tagName === 'source') ?? node, 'src');
      return [h('p', {}, `${tag === 'audio' ? 'Audio' : 'Video'}: `, h('a', { href: src ? absolute(src) : url }, label))];
    }
    if (tag === 'iframe') {
      const title = prop(node, 'title') || fail(`the iframe ${prop(node, 'src')} has no title.`);
      const youtube = prop(node, 'src').match(/youtube(?:-nocookie)?\.com\/embed\/([\w-]+)/)?.[1];
      return [h('p', {}, youtube ? 'Video: ' : 'Interactive: ', h('a', { href: youtube ? `https://youtu.be/${youtube}` : absolute(prop(node, 'src')) }, title))];
    }

    // A thumbnail that opens a larger picture becomes the larger picture, on its own line.
    if (node.properties.dataPicture != null) {
      const image = find(node, child => child.tagName === 'img')!;
      return [h('p', {}, ...clean({ ...image, properties: { ...image.properties, src: prop(node, 'href') } }))];
    }
    if (has(node, 'image-popup')) {
      const dialog = find(node, child => child.tagName === 'dialog')!;
      const facts = find(dialog, child => child.tagName === 'dl');
      return [
        h('p', {}, ...clean(find(dialog, child => child.tagName === 'picture')!)),
        ...inside(find(dialog, child => has(child, 'mcc-dialog-text'))!),
        ...(facts ? [h('ul', {}, ...elements(facts).map(row => h('li', {}, elements(row).map(textOf).join(': '))))] : []),
      ];
    }
    if (tag === 'dialog') return [];
    // The legend only repeats the description beside it.
    if (has(node, 'agent-dots__legend')) return [];
    if (has(node, 'dj-steps')) {
      const list = elements(node)[0];
      return [
        h('ol', {}, ...elements(list).map(step => {
          const [title, question, by] = elements(step);
          return h('li', {}, h('strong', {}, textOf(title)), `: ${textOf(question)} (`, by, ')');
        })),
        ...elements(node).slice(1).flatMap(clean),
      ];
    }

    if (tag === 'pre') {
      const language = prop(node, 'dataLanguage');
      const className = language && !['plaintext', 'text'].includes(language) ? [`language-${language}`] : [];
      return [h('pre', {}, h('code', { className }, textOf(node)))];
    }
    if (has(node, 'mcc-code-head')) return [h('p', {}, h('code', {}, textOf(find(node, child => has(child, 'mcc-code-title'))!)))];
    if (tag === 'a' && prop(node, 'href')) return [{ ...node, properties: { ...node.properties, href: absolute(prop(node, 'href')) }, children: inside(node) as ElementContent[] }];
    return [{ ...node, children: inside(node) as ElementContent[] }];
  }

  const tree = unified().use(rehypeParse, { fragment: true }).parse(html);
  const cleaned: Root = { type: 'root', children: inside(tree) };
  const markdown = unified()
    .use(rehypeRemark, {
      handlers: {
        // GFM footnotes, which the default conversion turns into plain links.
        sup(_, node) {
          const link = elements(node).find(child => child.properties.dataFootnoteRef != null);
          // Markdown has no superscript, and 2⁸ must not become 28.
          if (!link) return { type: 'html', value: `<sup>${textOf(node)}</sup>` };
          const identifier = prop(link, 'href').split('fn-').pop()!;
          return { type: 'footnoteReference', identifier, label: identifier };
        },
        sub: (_, node) => ({ type: 'html', value: `<sub>${textOf(node)}</sub>` }),
        section(state, node) {
          if (node.properties.dataFootnotes == null) return state.all(node);
          const list = elements(node).find(child => child.tagName === 'ol');
          return list ? elements(list).map(item => {
            const identifier = prop(item, 'id').split('fn-').pop()!;
            const withoutBack = (parent: Element): Element => ({ ...parent, children: parent.children.filter(child => child.type !== 'element' || child.properties.dataFootnoteBackref == null).map(child => child.type === 'element' ? withoutBack(child) : child) });
            return { type: 'footnoteDefinition' as const, identifier, label: identifier, children: state.toFlow(state.all(withoutBack(item))) as never };
          }) : [];
        },
      },
    })
    .use(remarkGfm)
    .use(remarkStringify, { bullet: '-', rule: '-', emphasis: '*' });
  return markdown.stringify(await markdown.run(cleaned) as never);
}

/** The published `/blog/<slug>/index.md`: complete on its own, wherever it is pasted. */
export async function articleMarkdown(post: BlogPost): Promise<string> {
  const { data } = post;
  const url = `${SITE}/blog/${data.slug}/`;
  const { Content } = await render(post);
  const container = await AstroContainer.create();
  container.addServerRenderer({ name: 'astro:jsx', renderer: mdxRenderer });
  const body = await htmlToMarkdown(await container.renderToString(Content), url, post.id);
  return [
    '---',
    `title: ${JSON.stringify(data.title)}`,
    `description: ${JSON.stringify(data.description)}`,
    'author: Miguel Cordero Collar',
    `url: ${url}`,
    `published: ${data.published.toISOString()}`,
    ...(data.updated ? [`updated: ${data.updated.toISOString()}`] : []),
    `tags: ${JSON.stringify(data.tags)}`,
    '---', '', `# ${data.title}`, '', body,
  ].join('\n');
}
