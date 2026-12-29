import { clamp, dots } from 'miguel-personal-style/dots';

const TAU = Math.PI * 2;
const TILT = .8, ROLL = -.32; // how far the record leans back, and to the side
const HOLE = .05, LABEL = .31, INNER = .37, OUTER = .97;
const TURN = 60; // seconds
const LIGHT = -.9; // where the soft shine lies; it stays put while the record turns

for (const canvas of document.querySelectorAll('.record')) {
  const rings = JSON.parse(canvas.dataset.rings).map(levels => levels.map(level => level / 100));
  const place = (x, y, e) => {
    const size = Math.min(e.w, e.h) / 2 - e.cell / 2, dx = (x - e.w / 2) / size, dy = (y - e.h / 2) / size;
    const px = dx * Math.cos(ROLL) - dy * Math.sin(ROLL), py = (dx * Math.sin(ROLL) + dy * Math.cos(ROLL)) / TILT;
    return [Math.hypot(px, py), Math.atan2(py, px)];
  };
  const handle = dots(canvas, {
    cell: 5,
    shade(x, y, e) {
      const [r, angle] = place(x, y, e);
      if (r > 1 || r < HOLE) return -1;
      if (r < LABEL) return e.onLight ? .1 : .9;
      const shine = Math.abs(Math.cos(angle - LIGHT)) ** 6;
      const at = (r - INNER) / (OUTER - INNER) * rings.length, ring = Math.floor(at);
      // The rim, the run-out by the label and the gaps between songs carry no sound.
      if (at < 0 || ring >= rings.length || at - ring < .2) return .14 + .12 * shine;
      const levels = rings[rings.length - 1 - ring], turn = ((angle - e.t * TAU / TURN) / TAU % 1 + 1) % 1;
      return clamp(.28 + .45 * levels[Math.floor(turn * levels.length)] + .2 * shine);
    },
    accent: (x, y, e) => place(x, y, e)[0] < LABEL,
  });
  new MutationObserver(() => handle.refresh()).observe(document.documentElement, { attributeFilter: ['class'] });
}
