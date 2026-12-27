import { createRequire } from 'node:module';

// Turns every fenced block into the kit's `.mcc-code`. Parameters after the language:
//   ```js title="app.js" copy {2}
// `title` adds the title bar, `copy` the Copy button and {n} or {n-m} marks lines. All are optional.
const theme = createRequire(import.meta.url)('miguel-personal-style/code-theme.json');
const element = (tagName, properties, children = []) => ({ type: 'element', tagName, properties, children });
const text = value => ({ type: 'text', value });

export function parseMeta(raw = '') {
  const title = raw.match(/\btitle="([^"]*)"/)?.[1] || '';
  const rest = raw.replace(/\btitle="[^"]*"/, '');
  const marked = new Set();
  for (const range of rest.match(/\{([\d\s,-]+)\}/)?.[1].split(',') ?? []) {
    const [from, to = from] = range.split('-').map(Number);
    for (let line = from; line <= to; line += 1) marked.add(line);
  }
  return { title, copy: /(^|\s)copy(\s|$)/.test(rest), marked };
}

const codeBlock = {
  name: 'mcc-code',
  line(node, number) {
    if (parseMeta(this.options.meta?.__raw).marked.has(number)) {
      node.tagName = 'mark';
      node.properties.class = 'line mcc-code-mark';
    }
  },
  root(root) {
    const { title, copy } = parseMeta(this.options.meta?.__raw);
    const pre = root.children.find(node => node.tagName === 'pre');
    pre.properties.ariaLabel = title || 'Code';
    // Hidden until the article script can make it work.
    const button = copy && element('button', { type: 'button', class: 'mcc-button mcc-button--outline mcc-button--small', 'data-copy-code': '', hidden: true }, [text('Copy')]);
    const head = title && element('figcaption', { class: 'mcc-code-head' }, [element('span', { class: 'mcc-code-title' }, [text(title)]), ...(button ? [button] : [])]);
    root.children = [element('figure', { class: 'mcc-code' }, [...(head ? [head] : []), pre, ...(button && !head ? [button] : [])])];
  },
};

export const shikiConfig = { theme, transformers: [codeBlock] };
