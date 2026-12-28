// Rows of round dots as SVG paths, for pictures drawn from measured levels. Zero-length strokes with round caps
// are dots, so one path holds every dot of a size and the markup stays small.
export interface DotPath { width: number; d: string }

const collect = () => {
  const paths = new Map<number, string>();
  return {
    add(x: number, y: number, diameter: number) {
      const width = Math.round(diameter * 2) / 2;
      if (width >= 1) paths.set(width, `${paths.get(width) ?? ''}M${x} ${y}h.01`);
    },
    paths: (): DotPath[] => [...paths].map(([width, d]) => ({ width, d })),
  };
};

/** Levels (0 to 1) that light `rows` dots outward from the middle of a lane, `pitch` apart. */
export function lane(levels: number[], rows: number, pitch: number): DotPath[] {
  const dots = collect();
  const middle = (rows - 1) / 2;
  levels.forEach((level, i) => {
    if (level <= .02) return;
    for (let row = 0; row < rows; row++) {
      const reach = (level ** .8 - Math.abs(row - middle) / (middle + .5)) * (middle + .5);
      const size = Math.max(row === middle ? .4 : 0, Math.min(1, reach));
      dots.add((i + .5) * pitch, (row + .5) * pitch, size * pitch * .86);
    }
  });
  return dots.paths();
}

/** Stretches a part so its quiet passages stay a thin line and its loudest fill the lane. */
export function spread(levels: number[]): number[] {
  const heard = levels.filter(level => level > .04).sort((a, b) => a - b);
  const low = heard[Math.floor(heard.length * .1)], high = heard[Math.floor(heard.length * .85)];
  return levels.map(level => level <= .04 ? 0 : Math.min(1, .12 + .88 * Math.max(0, (level - low) / (high - low))));
}

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
