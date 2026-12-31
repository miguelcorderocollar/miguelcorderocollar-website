// The Music collection. Words live in music/music-data.json; each piece's audio path and measurements
// live in src/data/<id>.json, so the published JSON stays readable.
import data from '../../music/music-data.json';

export interface Track { title: string; by: string; src: string; duration: number; levels: number[]; songs: { name: string; levels: number[] }[]; notes: (string | number)[][] }
const tracks = import.meta.glob<Track>('../data/*.json', { eager: true, import: 'default' });

export const MUSIC_DESCRIPTION = 'Mixes and mashups of songs I love, made with AI and ready to play.';
/** A new type only needs a name here. Only types that have a piece are ever shown. */
const TYPES: Record<string, string> = { mix: 'Mix', mashup: 'Mashup', original: 'Original' };

/** Newest first; pieces from the same day keep the order of the file. */
export const pieces = data.pieces.map(piece => {
  const track = tracks[`../data/${piece.id}.json`];
  if (!track) throw new Error(`Music piece "${piece.id}" has no measurements in src/data/${piece.id}.json.`);
  if (!TYPES[piece.type]) throw new Error(`Music piece "${piece.id}" has an unknown type "${piece.type}".`);
  return { ...piece, typeLabel: TYPES[piece.type], track };
}).sort((a, b) => b.date.localeCompare(a.date));
export const updated = data.updated;
/** Audio under /work/ exists only on Miguel's computer and is never published. */
export const isPublished = (track: Track) => !track.src.startsWith('/work/');

/** The newest songs as the rings of a record: how loud each one is, 0 to 100, at `steps` points around a turn. */
export const songRings = (count: number, steps: number) => pieces.flatMap(piece => piece.track.songs).slice(0, count).map(({ levels }) =>
  Array.from({ length: steps }, (_, i) => Math.round(100 * Math.max(...levels.slice(Math.floor(i * levels.length / steps), Math.ceil((i + 1) * levels.length / steps))))));
