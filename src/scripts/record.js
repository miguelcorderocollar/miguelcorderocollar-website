import { clamp, dots } from 'miguel-personal-style/dots';

const TAU = Math.PI * 2;
const TILT = .8, ROLL = -.32; // how far the record leans back, and to the side
const HOLE = .05, LABEL = .31, INNER = .37, OUTER = .97;
const TURN = 60; // seconds
const LIGHT = -.9; // where the soft shine lies; it stays put while the record turns

/** Draws the record on a canvas and returns the kit's handle. `gap` is the share of each ring left quiet between songs; a small record has no room for it. `accent: false` leaves the label in plain ink. */
export function record(canvas, { cell = 5, gap = .2, accent = true } = {}) {
  const rings = JSON.parse(canvas.dataset.rings).map(levels => levels.map(level => level / 100));
  const place = (x, y, e) => {
    const size = Math.min(e.w, e.h) / 2 - e.cell / 2, dx = (x - e.w / 2) / size, dy = (y - e.h / 2) / size;
    const px = dx * Math.cos(ROLL) - dy * Math.sin(ROLL), py = (dx * Math.sin(ROLL) + dy * Math.cos(ROLL)) / TILT;
    return [Math.hypot(px, py), Math.atan2(py, px)];
  };
  const handle = dots(canvas, {
    cell,
    shade(x, y, e) {
      const [r, angle] = place(x, y, e);
      if (r > 1 || r < HOLE) return -1;
      if (r < LABEL) return e.onLight ? .1 : .9;
      const shine = Math.abs(Math.cos(angle - LIGHT)) ** 6;
      const at = (r - INNER) / (OUTER - INNER) * rings.length, ring = Math.floor(at);
      // The rim, the run-out by the label and the gaps between songs carry no sound.
      if (at < 0 || ring >= rings.length || at - ring < gap) return .14 + .12 * shine;
      const levels = rings[rings.length - 1 - ring], turn = ((angle - e.t * TAU / TURN) / TAU % 1 + 1) % 1;
      return clamp(.28 + .45 * levels[Math.floor(turn * levels.length)] + .2 * shine);
    },
    accent: accent && ((x, y, e) => place(x, y, e)[0] < LABEL),
  });
  new MutationObserver(() => handle.refresh()).observe(document.documentElement, { attributeFilter: ['class'] });
  return handle;
}

// On the Music page the record turns only while one of the players plays.
document.querySelectorAll('.record').forEach(canvas => {
  const handle = record(canvas), players = [...document.querySelectorAll('mcc-player')];
  let timer;
  const update = () => {
    clearTimeout(timer);
    if (players.some(player => player.hasAttribute('data-playing'))) handle.play(); else handle.pause();
  };
  // A paused canvas draws nothing, so it runs for a moment to arrive, and after a new size or theme.
  const settle = wait => { handle.play(); clearTimeout(timer); timer = setTimeout(update, wait); };
  settle(900);
  const changes = new MutationObserver(update);
  players.forEach(player => changes.observe(player, { attributeFilter: ['data-playing'] }));
  let width = canvas.clientWidth;
  new ResizeObserver(() => { if (canvas.clientWidth !== width) { width = canvas.clientWidth; settle(900); } }).observe(canvas);
  new MutationObserver(() => settle(900)).observe(document.documentElement, { attributeFilter: ['class'] });
});
