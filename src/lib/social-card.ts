// Social preview cards (1200×630), drawn at build time by src/pages/social/[...card].png.ts.
// Same language as the site: black paper, JetBrains Mono, one form in dots with one orange slice.
import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { hash, solid, type Shape } from 'miguel-personal-style/dots';
import './play-shape.js';
import mix from '../data/till-its-over.json';

type Form = Shape | 'play';
export type CardArt = Form | 'forms' | 'mix' | 'mountain';
export interface Card { title: string; text: string; footer?: string; art: CardArt }

export const CARD = { width: 1200, height: 630 };
const INK = '#d3d3d3', WHITE = '#ffffff', MUTED = '#9a9a9a', ACCENT = '#ff8561';
const PAD = 72, CELL = 11;

const kit = path.resolve('node_modules/miguel-personal-style/skills/mikelon-design-system/assets');
const fontFiles = ['Medium', 'SemiBold', 'ExtraBold'].map(weight => path.join(kit, `fonts/JetBrainsMono-${weight}.ttf`));
const mark = fs.readFileSync(path.join(kit, 'mark.svg'), 'utf8').replace(/<\/?svg[^>]*>/g, '');

const escape = (text: string) => text.replace(/[&<>"]/g, char => `&#${char.charCodeAt(0)};`);
const circle = (x: number, y: number, r: number, fill: string) => r < .4 ? '' : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${fill}"/>`;

/** A kit form, held still with its orange slice a third of the way along. */
function form(shape: Form, left: number, top: number, side: number, cell = CELL, scan = true): string {
  const count = Math.floor(side / cell), offset = (side - count * cell) / 2 + cell / 2;
  const env = { t: 2, w: side, h: side, cell, cols: count, rows: count, ox: offset, oy: offset, pointer: { x: null, y: null } };
  const subject = solid({ shape: shape as Shape, size: .46 }) as any, G = subject.geometry;
  subject.before(env);
  const half = cell / G.R * 1.05, slice = G.lo - half + (G.hi - G.lo + 2 * half) / 3;
  let out = '';
  for (let j = 0; j < count; j++) for (let i = 0; i < count; i++) {
    const k = i + j * count, light = Math.min(1, G.b[k]);
    if (light < .06) continue;
    const orange = scan && Math.abs(G.oy[k] - slice) < half;
    const r = cell * .5 * light * (.9 + .2 * hash(i, j));
    out += circle(left + offset + i * cell, top + offset + j * cell, orange ? Math.max(r, cell * .3) : r, orange ? ACCENT : INK);
  }
  return out;
}

/** The six forms of the site; the orange slice is only in one of them. */
const forms = (left: number, top: number) => (['sphere', 'cube', 'cone', 'ring', 'diamond', 'cylinder'] as Shape[])
  .map((shape, i) => form(shape, left + (i % 2) * 190, top + Math.floor(i / 2) * 168, 160, 8, i === 1)).join('');

/** The four songs of the DJ mix, one under another, with an orange playhead. */
function songs(left: number, top: number, width: number): string {
  const cell = 10, columns = Math.floor(width / cell), rows = 9, head = Math.round(columns * .56);
  let out = '';
  mix.songs.forEach(({ levels }, song) => {
    for (let i = 0; i < columns; i++) {
      const level = Math.max(...levels.slice(Math.floor(i / columns * levels.length), Math.max(Math.floor(i / columns * levels.length) + 1, Math.floor((i + 1) / columns * levels.length))));
      if (level <= .02) continue;
      for (let row = 0; row < rows; row++) {
        const reach = level ** .8 * 5 - Math.abs(row - 4), size = Math.max(row === 4 ? .4 : 0, Math.min(1, reach));
        if (size > .1) out += circle(left + (i + .5) * cell, top + song * 108 + (row + .5) * cell, size * cell * .43, i === head || i === head + 1 ? ACCENT : INK);
      }
    }
  });
  return out;
}

/** The homepage's mountains across the foot of the card. */
async function mountain(): Promise<string> {
  const cell = 6, height = 342, columns = Math.floor(CARD.width / cell), rows = Math.floor(height / cell);
  const { data, info } = await sharp(path.resolve('public/images/bg/mountains-dots.webp')).greyscale().resize(columns, rows, { fit: 'cover' }).normalise().clahe({ width: 40, height: 20, maxSlope: 3 }).raw().toBuffer({ resolveWithObject: true });
  let out = '';
  for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) {
    // The top rows fade in, so the picture has no hard edge under the words.
    const light = (data[(i + j * columns) * info.channels] / 255) ** 1.05 * Math.min(1, (j + 1) / 12);
    out += circle((i + .5) * cell + (CARD.width - columns * cell) / 2, CARD.height - height + (j + .5) * cell, cell * .5 * light, INK);
  }
  return out;
}

/** Greedy wrap. The type is monospaced, so every character is .6em wide. */
function wrap(text: string, size: number, width: number): string[] {
  const limit = Math.floor(width / (size * .6)), lines: string[] = [];
  for (const word of text.split(/\s+/)) {
    const last = lines.at(-1);
    if (last !== undefined && last.length + 1 + word.length <= limit) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

/** As many whole sentences as fit in `max` lines; a single long sentence ends with an ellipsis. */
function summarise(text: string, size: number, width: number, max: number): string[] {
  const sentences = text.split(/(?<=[.!?])\s+/);
  for (let count = sentences.length; count > 0; count--) {
    const lines = wrap(sentences.slice(0, count).join(' '), size, width);
    if (lines.length <= max) return lines;
  }
  const lines = wrap(text, size, width).slice(0, max), limit = Math.floor(width / (size * .6)) - 1;
  lines[max - 1] = `${lines[max - 1].slice(0, limit).replace(/[\s,;:]+$/, '')}…`;
  return lines;
}

/** The largest size at which the title fits the height it has, with no word wider than the column. */
function fit(title: string, sizes: number[], width: number, height: number) {
  for (const size of sizes) {
    const lines = wrap(title, size, width);
    if (lines.length * size * 1.14 <= height && lines.every(line => line.length * size * .6 <= width)) return { size, lines };
  }
  throw new Error(`The title "${title}" does not fit on its social card. Shorten it.`);
}

const words = (lines: string[], x: number, y: number, size: number, leading: number, weight: number, fill: string) => lines
  .map((line, i) => `<text x="${x}" y="${(y + i * leading).toFixed(1)}" font-family="JetBrains Mono" font-size="${size}" font-weight="${weight}" fill="${fill}">${escape(line)}</text>`).join('');

export async function renderCard({ title, text, footer, art }: Card): Promise<Buffer> {
  const logo = (y: number) => `<g transform="translate(${PAD} ${y}) scale(${56 / 512})">${mark}</g>`;
  let body: string;
  if (art === 'mountain') {
    body = await mountain() + logo(60)
      + words([title], PAD, 206, 72, 0, 800, WHITE) + words([text], PAD, 262, 30, 0, 500, INK);
  } else {
    const column = 640, picture = 744;
    const drawing = art === 'forms' ? forms(picture + 20, 66) : art === 'mix' ? songs(picture - 6, 108, 400) : form(art, picture - 12, 108, 414);
    // Room between the logo and the footer: the title and three lines of text at most.
    const { size, lines } = fit(title, title.length < 12 ? [104] : [64, 58, 52, 46, 40], column, 230);
    const summary = summarise(text, 26, column, 3);
    const leading = size * 1.14, block = lines.length * leading + 20 + summary.length * 38;
    const top = 128 + (546 - 128 - block) / 2;
    body = drawing + logo(60) + words(lines, PAD, top + size * .8, size, leading, 800, WHITE)
      + words(summary, PAD, top + lines.length * leading + 20 + 26 * .8, 26, 38, 500, INK)
      + (footer ? words([footer], PAD, CARD.height - 60, 22, 0, 500, MUTED) : '');
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD.width}" height="${CARD.height}" viewBox="0 0 ${CARD.width} ${CARD.height}"><rect width="100%" height="100%" fill="#000"/>${body}</svg>`;
  const png = new Resvg(svg, { font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'JetBrains Mono' } }).render().asPng();
  return sharp(png).png({ palette: true, colours: 64, compressionLevel: 9 }).toBuffer();
}
