// The Videos collection. Everything about a video lives in videos/videos-data.json; its cover is public/images/videos/<id>.
import data from '../../videos/videos-data.json';

export const VIDEOS_DESCRIPTION = 'Short films by Miguel Cordero Collar about the apps, tools and ideas he works on.';
/** A new type or channel only needs a name here. */
const TYPES: Record<string, string> = { film: 'Film', devlog: 'Dev log' };
const CHANNELS: Record<string, string> = { personal: 'https://www.youtube.com/@MiguelCorderoDEV', niebla: 'https://www.youtube.com/@nieblagame' };

/** Newest first; videos from the same day keep the order of the file. */
export const videos = data.videos.map(video => {
  if (!TYPES[video.type]) throw new Error(`Video "${video.id}" has an unknown type "${video.type}".`);
  if (!CHANNELS[video.channel]) throw new Error(`Video "${video.id}" has an unknown channel "${video.channel}".`);
  return { ...video, typeLabel: TYPES[video.type], channelUrl: CHANNELS[video.channel], watch: `https://youtu.be/${video.youtube}`, cover: `/images/videos/${video.id}` };
}).sort((a, b) => b.date.localeCompare(a.date));
export type Video = typeof videos[number];
export const updated = data.updated;
export const channel = CHANNELS.personal;
