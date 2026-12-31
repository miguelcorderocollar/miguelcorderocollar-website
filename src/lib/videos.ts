// The Videos collection. Everything about a video lives in videos/videos-data.json; its cover is public/images/videos/<id>.
import data from '../../videos/videos-data.json';

interface Entry { id: string; youtube: string; title: string; category: string; date: string; duration: number; note: string; context?: string; links: { label: string; url: string }[] }
export const VIDEOS_DESCRIPTION = 'Videos by Miguel Cordero Collar: the apps, tools and games he works on, and older music videos.';
/** The tabs, in order. A new category only needs a line here, and only shows once a video uses it. */
const CATEGORIES: Record<string, string> = { projects: 'Projects', niebla: 'Niebla', animation: '3D animation', 'music-videos': 'Music videos', other: 'Other' };

/** Newest first; videos from the same day keep the order of the file. */
export const videos = (data.videos as Entry[]).map(video => {
  if (!CATEGORIES[video.category]) throw new Error(`Video "${video.id}" has an unknown category "${video.category}".`);
  return { ...video, categoryLabel: CATEGORIES[video.category], watch: `https://youtu.be/${video.youtube}`, cover: `/images/videos/${video.id}` };
}).sort((a, b) => b.date.localeCompare(a.date));
export const categories = Object.entries(CATEGORIES).map(([id, label]) => ({ id, label })).filter(({ id }) => videos.some(video => video.category === id));
export const updated = data.updated;
export const channel = 'https://www.youtube.com/@MiguelCorderoDEV';
