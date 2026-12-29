// The parts of the site, in one place for the header and the homepage.
import { isBlogLive } from './blog';

export interface Section { href: string; name: string; text: string; form?: 'sphere' | 'cube' | 'cone' | 'ring' | 'diamond' }
const blog: Section = { href: '/blog/', name: 'Blog', text: 'Notes on things I build, try, and learn.', form: 'sphere' };
/** What most visitors come for. */
export const mainSections: Section[] = [
  ...((await isBlogLive()) ? [blog] : []),
  { href: '/projects/', name: 'Projects', text: 'Apps, tools and agent skills I’ve made.', form: 'cube' },
];
/** For people who want to dive deeper. Music has no form: its page draws a record from its own loudness. */
export const deeperSections: Section[] = [
  { href: '/music/', name: 'Music', text: 'Mixes and mashups, made with AI.' },
  { href: '/trends/', name: 'Trends', text: 'Ideas I’m following, and when I first noticed them.', form: 'cone' },
  { href: '/people/', name: 'People', text: 'Public figures who have shaped how I think and work.', form: 'ring' },
  { href: '/quotes/', name: 'Quotes', text: 'Lines I return to, browsed or left to chance.', form: 'diamond' },
];
