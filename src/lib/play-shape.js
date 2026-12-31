// The play sign as a solid, next to the kit's own forms: a thick triangle that sways but always points right.
import { shapes } from 'miguel-personal-style/dots';

const INNER = .4, DEPTH = .2, ROUND = .05;
shapes.play = {
  sdf(x, y, z) {
    const a = Math.max(-x - INNER, x * .5 + Math.abs(y) * .866 - INNER), b = Math.abs(z) - DEPTH;
    return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - ROUND;
  },
  pose: t => [.3, .5 * Math.sin(t * .4 + 1), 0], fill: .32,
};
