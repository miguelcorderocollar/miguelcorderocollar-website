import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const out = path.join(root, 'dist');
const read = file => fs.readFileSync(path.join(out, file), 'utf8');
const pages = ['index.html', 'people/index.html', 'quotes/index.html', 'trends/index.html', 'videos/index.html', 'music/index.html', 'projects/index.html', 'brand/index.html', 'shader/index.html', 'blog/index.html', 'blog/sample-post/index.html', '404.html'];
function walk(dir) { return fs.readdirSync(dir, {withFileTypes:true}).flatMap(entry => entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]); }

test('all existing pages are Astro-built HTML and local links/assets resolve', () => {
  const broken = [];
  for (const page of pages) {
    const html = read(page);
    assert.match(html, /<!doctype html>/i, page);
    const url = new URL(page.replace(/index.html$/, ''), 'https://miguelcorderocollar.com/');
    for (const match of html.matchAll(/\b(?:href|src|data-markdown-source)="([^"]+)"/g)) {
      const target = new URL(match[1].replaceAll('&amp;', '&'), url);
      if (target.origin !== url.origin || target.protocol !== 'https:') continue;
      const local = path.join(out, decodeURIComponent(target.pathname));
      const exists = fs.existsSync(local) && fs.statSync(local).isFile() || fs.existsSync(path.join(local, 'index.html'));
      if (!exists) broken.push(`${page}: broken local asset/link ${match[1]}`);
    }
  }
  assert.deepEqual(broken, []);
});
test('content collections are readable in raw HTML before JavaScript runs', () => {
  for (const [section, key, css] of [['people','people','person-card'],['quotes','quotes','quote-card'],['trends','signals','trend-card']]) {
    const data = JSON.parse(fs.readFileSync(`${section}/${section}-data.json`, 'utf8'));
    const entries = section === 'trends' ? data[key].filter(s => s.personalInterestDate && s.personalInterestLabel) : data[key];
    assert.equal([...read(`${section}/index.html`).matchAll(new RegExp(`class="${css}"`, 'g'))].length, entries.length, section);
    assert.doesNotMatch(read(`${section}/index.html`), /class="loading-state"/);
  }
});
test('Markdown/JSON representations have exact file paths and stay aligned with sources', () => {
  for (const file of ['index.md', 'people/index.md', 'quotes/index.md', 'trends/index.md', 'videos/index.md', 'music/index.md','documents/Miguel-Cordero-CV.md','documents/Miguel-Cordero-Profile.md']) assert.ok(fs.statSync(path.join(out,file)).isFile(), file);
  assert.equal(read('documents/Miguel-Cordero-CV.md'), fs.readFileSync('documents/Miguel-Cordero-CV.md','utf8'));
  for (const section of ['people','quotes','trends','videos','music','projects']) {
    const name = section === 'projects' ? 'projects.json' : `${section}-data.json`;
    assert.deepEqual(JSON.parse(read(`${section}/${name}`)), JSON.parse(fs.readFileSync(`${section}/${name}`,'utf8')));
  }
});
test('published Markdown becomes an article with headings, code, image, table and metadata', () => {
  const html = read('blog/sample-post/index.html');
  for (const pattern of [/<h1/, /id="start-with-the-task"/, /<pre/, /<table/, /social\/blog\/sample-post\.png/, /application\/ld\+json/, /property="og:type" content="article"/, /rel="canonical" href="https:\/\/miguelcorderocollar.com\/blog\/sample-post\/"/]) assert.match(html, pattern);
  // Code blocks: title, Copy button and marked line come from the fence's parameters, and each is optional.
  const blocks = html.match(/<figure class="mcc-code">[\s\S]*?<\/figure>/g);
  const [titled, plain, command] = blocks;
  assert.match(titled, /mcc-code-title">example\.js</); assert.match(titled, /data-copy-code/); assert.match(titled, /<mark class="line mcc-code-mark">/);
  assert.doesNotMatch(plain, /mcc-code-head|data-copy-code|<mark/);
  assert.match(command, /data-copy-code/); assert.doesNotMatch(command, /mcc-code-head/);
  assert.match(read('blog/sample-post/index.md'), /^url: https:\/\/miguelcorderocollar\.com\/blog\/sample-post\/$/m);
  assert.match(read('blog/index.html'), /href="\/blog\/sample-post\/"/);
  assert.match(read('rss.xml'), /https:\/\/miguelcorderocollar.com\/blog\/sample-post\//);
  assert.match(read('sitemap.xml'), /https:\/\/miguelcorderocollar.com\/blog\/sample-post\//);
});
test('the Markdown of an article stands alone, with text for its visual parts', () => {
  for (const page of articles()) {
    const markdown = read(page.replace('index.html', 'index.md')).replace(/```[\s\S]*?```/g, '');
    assert.doesNotMatch(markdown, /^import |<[A-Z]|<\/?(?:div|figure|svg|mcc-|script)|className|\]\((?:\/|#)/m, page);
  }
  const sample = read('blog/sample-post/index.md');
  for (const text of [
    '![Mountain ridgelines fading from a photograph into a halftone print.](https://miguelcorderocollar.com/images/bg/mountains-after-hours.png)\n\nAn existing approved site image.',
    '*An article starts as a source file, passes through an Astro build, and becomes a static page.* [See it in the article](https://miguelcorderocollar.com/blog/sample-post/)',
    '*Find your reading pace.* [Try it in the article]', 'Interactive: [Interactive image shader playground](https://miguelcorderocollar.com/shader/)',
    'Video: [Norte: answer your AI agents from your phone](https://youtu.be/', '```js\nfunction describeTask', '- [x] Write an example.', '2<sup>8</sup>', '[^sample-note]: This is a sample footnote',
  ]) assert.ok(sample.includes(text), text);
  assert.match(read('blog/sample-post/index.mdx'), /^import ReadingLab/m);
});
test('drafts, future articles, source code and private build inputs never enter output', () => {
  const files = walk(out);
  for (const file of files) {
    assert.doesNotMatch(file.slice(out.length), /\/source\/|\/cropped\/|\/normalized\/|\/scripts\/|\/scratch\/|\/node_modules\/|\.astro$|\.ts$/);
    if (/\.(html|md|xml|json|txt)$/.test(file)) assert.doesNotMatch(fs.readFileSync(file,'utf8'), /draft-fixture|future-fixture|Draft fixture: unpublished blog entry|Future fixture: scheduled entry/);
  }
});
test('music credits every original song, and audio from /work/ never reaches a build', () => {
  const html = read('music/index.html'), { pieces } = JSON.parse(fs.readFileSync('music/music-data.json', 'utf8'));
  assert.equal([...html.matchAll(/<mcc-player/g)].length, pieces.length);
  for (const { id, songs } of pieces) {
    assert.ok(html.includes(`id="${id}"`), id);
    for (const { artist } of songs) assert.ok(html.includes(artist), artist);
    const { src } = JSON.parse(fs.readFileSync(`src/data/${id}.json`, 'utf8'));
    if (src.startsWith('/work/')) assert.ok(!fs.existsSync(path.join(out, src)), src); else assert.ok(html.includes(`src="${src}"`), src);
  }
  for (const page of ['index.html', 'music/index.html']) assert.doesNotMatch(read(page), /src="\/work\//, page);
});
test('every video has its own cover, and the page asks nothing of YouTube before play', () => {
  const html = read('videos/index.html'), { videos } = JSON.parse(fs.readFileSync('videos/videos-data.json', 'utf8'));
  assert.equal([...html.matchAll(/<site-video/g)].length, videos.length);
  for (const { id, youtube, category } of videos) {
    assert.ok(html.includes(`data-filter="${category}"`), `${id} has a tab`);
    assert.ok(html.includes(`id="${id}"`), id);
    assert.ok(html.includes(`class="video-cover" href="https://youtu.be/${youtube}"`), id);
    for (const file of [`${id}.avif`, `${id}.webp`, `${id}-640.avif`, `${id}-640.webp`]) assert.ok(fs.existsSync(path.join(out, 'images/videos', file)), file);
  }
  assert.doesNotMatch(html, /<iframe|(?:src|srcset)="https?:\/\/[^"]*(?:youtube|ytimg)/);
});
test('sitemap has canonical landing pages and excludes 404', () => {
  const xml = read('sitemap.xml');
  for (const route of ['', 'projects/','people/','quotes/','trends/','videos/','music/','brand/','blog/']) assert.ok(xml.includes(`<loc>https://miguelcorderocollar.com/${route}</loc>`),route);
  assert.doesNotMatch(xml, /github.io|404|\/shader\//);
});
test('all local stylesheet dependencies and module imports exist', () => {
  for (const file of walk(out).filter(p => /\.(css|js)$/.test(p))) {
    const content = fs.readFileSync(file, 'utf8');
    const refs = file.endsWith('.css') ? [...content.matchAll(/url\(["']?([^)'"\s]+)["']?\)/g)] : [...content.matchAll(/(?:from\s+|import\s*)['"]([^'"]+)['"]/g)];
    for (const [, ref] of refs) {
      if (/^(https?:|data:|#)/.test(ref) || !/^[./]/.test(ref)) continue;
      const base = new URL('file://' + file);
      const target = ref.startsWith('/') ? path.join(out, ref) : decodeURIComponent(new URL(ref,base).pathname);
      assert.ok(fs.existsSync(target.split('?')[0]), `${path.relative(out,file)}: ${ref}`);
    }
  }
});


test('MDX specimen renders components, native HTML, SVG, iframe and footnotes without React', () => {
  const html=read('blog/sample-post/index.html');
  for (const pattern of [/<reading-lab/, /<details>/, /<figure/, /<iframe/, /<svg/, /footnotes/, /type="range"/, /data-copy-md="\/blog\/sample-post\/index\.md"/]) assert.match(html,pattern);
  assert.match(read('blog/sample-post/index.mdx'), /import ReadingLab/);
  // Astro also emits shared runtimes (such as link prefetching) as /_astro assets, so look at every script.
  const assets = [...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map(match=>match[1]).filter(src=>src.startsWith('/_astro/')).map(src=>read(src.slice(1)));
  const inline = [...html.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)].map(match => match[1]).join('\n');
  const behavior = [...assets, inline].join('\n');
  assert.match(behavior, /reading-lab/, 'The MDX component must include its compiled browser behavior, inline or as an asset.');
  const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
  assert.equal(pkg.dependencies.react,undefined);
});

test('the design system comes from the pinned package, not a copied folder', () => {
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  assert.match(pkg.dependencies['miguel-personal-style'], /^github:miguelcorderocollar\/miguel-personal-style#v\d+\.\d+\.\d+$/);
  assert.equal(fs.existsSync('public/assets/personal-style'), false);
  for (const page of pages) {
    const html = read(page);
    assert.match(html, /<html lang="en" class="mcc-style"/, page);
    assert.doesNotMatch(html, /\/assets\/personal-style\//, page);
  }
});

// --- Search and agent discovery -------------------------------------------------------------
const blogPages = () => ['blog/index.html', ...walk(path.join(out, 'blog')).map(file => path.relative(out, file)).filter(file => /^blog\/[^/]+\/index\.html$/.test(file))];
const articles = () => blogPages().filter(file => file !== 'blog/index.html');
const jsonLd = html => [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].flatMap(match => { const data = JSON.parse(match[1]); return data['@graph'] ?? [data]; });
const meta = (html, name) => html.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`))?.[1];
const decode = text => text.replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(code)).replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
const iso = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;

test('collection datasets include Google-required descriptions, typed creators and the existing license', () => {
  for (const section of ['people', 'quotes', 'trends']) {
    const page = `${section}/index.html`;
    const collection = jsonLd(read(page)).find(node => node['@type'] === 'CollectionPage');
    const dataset = collection.mainEntity;
    assert.equal(dataset['@type'], 'Dataset', page);
    assert.ok(dataset.name.length > 0, page);
    assert.equal(dataset.description, collection.description, page);
    assert.ok(dataset.description.length >= 50 && dataset.description.length <= 5000, `${page} dataset description length`);
    assert.equal(dataset.creator['@type'], 'Person', page);
    assert.equal(dataset.creator.name, 'Miguel Cordero Collar', page);
    assert.equal(dataset.creator['@id'], 'https://miguelcorderocollar.com/#miguel-cordero-collar', page);
    assert.equal(dataset.creator.url, 'https://miguelcorderocollar.com/', page);
    assert.equal(dataset.license, 'https://opensource.org/license/mit', page);
    assert.ok(fs.existsSync(path.join(out, new URL(dataset.url).pathname)), `${page} dataset download exists`);
  }
});

test('every article has consistent canonical, social, and valid BlogPosting + breadcrumb structured data', () => {
  assert.ok(articles().length >= 1);
  for (const page of articles()) {
    const html = read(page);
    const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)[1];
    assert.equal(canonical, `https://miguelcorderocollar.com/${page.replace('index.html', '')}`, page);
    assert.equal(meta(html, 'og:url'), canonical, page);
    assert.equal(meta(html, 'og:type'), 'article', page);
    assert.equal(html.match(/<h1[ >]/g).length, 1, `${page} needs exactly one h1`);
    assert.ok((meta(html, 'description') ?? '').length >= 50 && meta(html, 'description').length <= 200, `${page} description length`);
    const nodes = jsonLd(html);
    const post = nodes.find(node => node['@type'] === 'BlogPosting');
    const crumbs = nodes.find(node => node['@type'] === 'BreadcrumbList');
    assert.ok(post && crumbs, page);
    assert.equal(post.headline, decode(html.match(/<h1[^>]*>(.*?)<\/h1>/s)[1].replace(/<[^>]+>/g, '').trim()), `${page} headline must match the visible h1`);
    assert.equal(post.url, canonical);
    assert.equal(post.mainEntityOfPage['@id'], canonical);
    assert.match(post.datePublished, iso);
    assert.match(post.dateModified, iso);
    assert.ok(post.dateModified >= post.datePublished, `${page} dateModified must not precede datePublished`);
    assert.equal(meta(html, 'article:published_time'), post.datePublished);
    assert.equal(meta(html, 'article:modified_time'), post.dateModified);
    assert.equal(post.author['@type'], 'Person');
    assert.equal(post.author.name, 'Miguel Cordero Collar');
    assert.equal(post.inLanguage, 'en');
    assert.ok(post.wordCount > 0);
    const [image] = post.image;
    assert.ok(image.startsWith('https://miguelcorderocollar.com/'), 'image must be absolute');
    assert.ok(fs.existsSync(path.join(out, new URL(image).pathname)), `${page} image must exist in the build`);
    assert.equal(meta(html, 'og:image'), image);
    assert.deepEqual(crumbs.itemListElement.map(item => item.position), [1, 2, 3]);
    assert.equal(crumbs.itemListElement.at(-1).item, canonical);
    for (const item of crumbs.itemListElement) assert.ok(item.item.startsWith('https://miguelcorderocollar.com/'));
  }
});

test('every page has its own 1200×630 social card, and pages without one use the home card', () => {
  const pages = ['index.html', ...['blog', 'projects', 'people', 'trends', 'quotes', 'videos', 'music', 'brand'].map(name => `${name}/index.html`), ...articles()];
  const images = pages.map(page => {
    const html = read(page), image = new URL(meta(html, 'og:image')).pathname, bytes = fs.readFileSync(path.join(out, image));
    assert.equal(bytes.toString('latin1', 1, 4), 'PNG', page);
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [1200, 630], page);
    assert.ok(bytes.length < 300_000, `${page} card is small enough for every platform`);
    assert.ok(meta(html, 'og:image:alt').length > 10, page);
    return image;
  });
  assert.equal(new Set(images).size, images.length, 'no two pages share a card');
  assert.match(meta(read('shader/index.html'), 'og:image'), /\/social\/home\.png$/);
});

test('blog index describes every article in structured data and advertises the feed', () => {
  const html = read('blog/index.html');
  const blog = jsonLd(html).find(node => node['@type'] === 'Blog');
  assert.ok(blog);
  assert.deepEqual(
    blog.blogPost.map(post => post.url).sort(),
    articles().map(page => `https://miguelcorderocollar.com/${page.replace('index.html', '')}`).sort(),
  );
  assert.match(html, /<link rel="alternate" type="application\/rss\+xml"[^>]*href="\/rss\.xml"/);
});

test('sitemap lists each article with an accurate lastmod and recorded dates elsewhere', () => {
  const entries = [...read('sitemap.xml').matchAll(/<url><loc>([^<]+)<\/loc>(?:<lastmod>([^<]+)<\/lastmod>)?<\/url>/g)].map(match => [match[1], match[2]]);
  const byUrl = new Map(entries);
  assert.equal(byUrl.size, entries.length, 'no duplicate URLs');
  for (const page of articles()) {
    const url = `https://miguelcorderocollar.com/${page.replace('index.html', '')}`;
    const lastmod = byUrl.get(url);
    assert.match(lastmod ?? '', /^\d{4}-\d{2}-\d{2}$/, url);
    const modified = jsonLd(read(page)).find(node => node['@type'] === 'BlogPosting').dateModified.slice(0, 10);
    assert.equal(lastmod, modified, `${url} sitemap lastmod must equal its dateModified`);
  }
  assert.match(byUrl.get('https://miguelcorderocollar.com/blog/') ?? '', /^\d{4}-\d{2}-\d{2}$/);
  // Pages outside /blog/ take their date from the source data that records it.
  const recorded = {
    '/': JSON.parse(fs.readFileSync('src/data/profile-schema.json', 'utf8'))[0].dateModified.slice(0, 10),
    '/people/': JSON.parse(fs.readFileSync('people/people-data.json', 'utf8')).updated,
    '/quotes/': JSON.parse(fs.readFileSync('quotes/quotes-data.json', 'utf8')).updated,
    '/trends/': JSON.parse(fs.readFileSync('trends/trends-data.json', 'utf8')).retrievedAt,
    '/projects/': JSON.parse(fs.readFileSync('projects/projects.json', 'utf8')).reviewedOn,
    '/brand/': JSON.parse(fs.readFileSync('brand/settings.json', 'utf8')).approvedOn,
  };
  for (const [path, expected] of Object.entries(recorded)) {
    assert.equal(byUrl.get(`https://miguelcorderocollar.com${path}`), expected, `${path} lastmod must come from its recorded date`);
  }
});

test('RSS feed is self-describing and stable for readers', () => {
  const xml = read('rss.xml');
  assert.match(xml, /<atom:link href="https:\/\/miguelcorderocollar\.com\/rss\.xml" rel="self" type="application\/rss\+xml"\s*\/>/);
  assert.match(xml, /<language>en<\/language>/);
  assert.match(xml, /<lastBuildDate>[A-Z][a-z]{2}, \d{2} [A-Z][a-z]{2} \d{4} 00:00:00 GMT<\/lastBuildDate>/);
  const items = xml.match(/<item>.*?<\/item>/gs);
  assert.equal(items.length, articles().length);
  for (const item of items) {
    assert.match(item, /<guid isPermaLink="true">https:\/\/miguelcorderocollar\.com\/blog\/[a-z0-9-]+\/<\/guid>/);
    assert.match(item, /<pubDate>/);
    assert.match(item, /<dc:creator>Miguel Cordero Collar<\/dc:creator>/);
  }
});

test('llms.txt lists every published article with its raw source and leaves no template placeholder', () => {
  const txt = read('llms.txt');
  assert.doesNotMatch(txt, /\{\{/);
  assert.match(txt, /^# Miguel Cordero Collar/m);
  for (const page of articles()) {
    const slug = page.split('/')[1];
    assert.match(txt, new RegExp(`\\]\\(https://miguelcorderocollar\\.com/blog/${slug}/\\): .+\\[Markdown\\]\\(https://miguelcorderocollar\\.com/blog/${slug}/index\\.md\\)`), slug);
    assert.ok(fs.existsSync(path.join(out, 'blog', slug, 'index.md')), `${slug} needs a text/markdown source`);
    assert.match(read(page), new RegExp(`<link rel="alternate" type="text/markdown" href="https://miguelcorderocollar\\.com/blog/${slug}/index\\.md"`));
  }
});

test('trend milestones are in order and fall inside their chart', () => {
  for (const signal of JSON.parse(fs.readFileSync('trends/trends-data.json', 'utf8')).signals) {
    const dates = [signal.personalInterestDate, ...(signal.milestones ?? []).map(milestone => milestone.date)];
    assert.deepEqual(dates, [...new Set(dates)].sort(), signal.id);
    for (const { date, label } of signal.milestones ?? []) {
      assert.match(date, /^\d{4}-\d{2}-\d{2}$/); assert.ok(label, signal.id);
      assert.ok(date <= (signal.displayUntil ?? signal.dateRange.split(' ')[1]), `${signal.id}: ${date}`);
    }
  }
});
