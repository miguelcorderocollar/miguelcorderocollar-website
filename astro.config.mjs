import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import { shikiConfig } from './src/lib/code-block.mjs';

export default defineConfig({
  markdown: { shikiConfig },
  integrations: [mdx()],
  site: 'https://miguelcorderocollar.com',
  output: 'static',
  trailingSlash: 'always',
  compressHTML: true,
  build: { inlineStylesheets: 'auto' },
  // Opt-in hover/focus prefetch (links carry data-astro-prefetch). Not prefetchAll:
  // /brand/ links to multi-megabyte downloads that must never be fetched on hover.
  prefetch: { defaultStrategy: 'hover' },
  devToolbar: { enabled: false },
  // .ts.net lets a phone in the same tailnet open the dev server through `npm run phone`.
  server: { host: '127.0.0.1', port: 8000, allowedHosts: ['.ts.net'] },
});
