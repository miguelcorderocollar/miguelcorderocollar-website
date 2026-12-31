// Draws the valley of ValleyLayers.astro on a canvas so it can be turned and seen closer. It loads when the picture comes into view and starts from the baked view.
// Colours, dot sizes and which layers show are read from the SVG's own CSS, so both drawings follow the same rules.
import data from '../data/niebla-valley-3d.json';

const { size: [EAST, NORTH], cell: CELL, columns: COLS, view } = data;
const WIDTH = 720, HEIGHT = 488;
const STEP = 20, REACH = 3100, STEPS = 2 * REACH / STEP; // the horizon is found from near to far, in metres
const BIN = 2; // the horizon is kept per 2 px of the picture
const ROW = 70, DOT = 30; // metres between rows of ground dots, and between the dots of a row
const CLOSEST = 8; // times the size of the whole valley
const LOW = .3, HIGH = 1.3; // radians above the horizon

const undelta = (list: number[], stride = 1) => {
  const out = Float32Array.from(list);
  for (let i = stride; i < out.length; i++) out[i] += out[i - stride];
  return out;
};
const heights = undelta(data.heights);
const ROWS = heights.length / COLS;
const ground = (x: number, y: number) => {
  const col = Math.min(Math.max(x / CELL, 0), COLS - 1.001), row = Math.min(Math.max(y / CELL, 0), ROWS - 1.001);
  const i = col | 0, j = row | 0, a = col - i, b = row - j, at = j * COLS + i;
  return (heights[at] * (1 - a) + heights[at + 1] * a) * (1 - b) + (heights[at + COLS] * (1 - a) + heights[at + COLS + 1] * a) * b;
};

// Every point is x, y and z in metres from the middle of the valley, with the height already exaggerated.
const points = (flat: ArrayLike<number>) => {
  const out = new Float32Array(flat.length / 2 * 3);
  for (let i = 0, o = 0; i < flat.length; i += 2) {
    out[o++] = flat[i] - view.centre[0];
    out[o++] = flat[i + 1] - view.centre[1];
    out[o++] = (ground(flat[i], flat[i + 1]) - view.centre[2]) * view.exaggeration;
  }
  return out;
};
const lattice = () => {
  const [rx, ry, ax, ay] = [Math.cos(view.azimuth), -Math.sin(view.azimuth), Math.sin(view.azimuth), Math.cos(view.azimuth)];
  const flat: number[] = [];
  for (let ahead = -REACH; ahead < REACH; ahead += ROW) for (let across = -REACH - 20; across < REACH; across += DOT) {
    const x = view.centre[0] + across * rx + ahead * ax, y = view.centre[1] + across * ry + ahead * ay;
    if (x >= 0 && x < EAST && y >= 0 && y < NORTH) flat.push(x, y);
  }
  return flat;
};
// Long straight pieces get points in between, so the line follows the ground.
const line = (list: number[]) => {
  const flat = undelta(list, 2), out = [flat[0], flat[1]];
  for (let i = 2; i < flat.length; i += 2) {
    const dx = flat[i] - flat[i - 2], dy = flat[i + 1] - flat[i - 1], pieces = Math.ceil(Math.hypot(dx, dy) / 40);
    for (let n = 1; n <= pieces; n++) out.push(flat[i - 2] + dx * n / pieces, flat[i - 1] + dy * n / pieces);
  }
  return points(out);
};

export function turnable(root: HTMLElement, begin: () => void) {
  const frame = root.querySelector<HTMLElement>('.valley__frame')!;
  const picture = root.querySelector<HTMLElement>('.valley__picture')!;
  const part = (name: string) => root.querySelector(`.valley__${name}`)!;
  const dots = [
    { el: part('ground'), at: points(lattice()), lift: 0 },
    { el: part('trees'), at: points(undelta(data.trees, 2).map(v => v * data.treeUnit)), lift: .5 },
  ];
  const houses = { el: part('houses'), at: points(undelta(data.houses, 2)), lift: .5 };
  const lines = [{ el: part('water'), at: data.water.map(line) }, { el: part('roads'), at: data.roads.map(line) }];
  const names = [...root.querySelectorAll<HTMLElement>('.valley__name')].map(el => ({
    el, up: Number(el.dataset.up), left: el.classList.contains('is-left'), at: points(data.places[el.textContent as keyof typeof data.places]),
  }));
  const coarse: number[] = [];
  for (let y = 0; y <= NORTH; y += 150) for (let x = 0; x <= EAST; x += 125) coarse.push(x, y);
  const outline = points(coarse);
  // How wide and high the valley looks from a side, and the middle of that, in metres.
  const extent = (azimuth: number, elevation: number) => {
    const rx = Math.cos(azimuth), ry = -Math.sin(azimuth), sin = Math.sin(elevation), cos = Math.cos(elevation);
    let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < outline.length; i += 3) {
      const x = outline[i] * rx + outline[i + 1] * ry, y = (outline[i + 1] * rx - outline[i] * ry) * sin + outline[i + 2] * cos;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    return { wide: x1 - x0, high: y1 - y0, x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
  };
  const home = extent(view.azimuth, view.elevation);
  let horizon = new Float32Array(0);

  const canvas = document.createElement('canvas');
  canvas.className = 'valley__turn';
  canvas.tabIndex = 0;
  canvas.role = 'slider';
  canvas.ariaLabel = 'Turn the valley';
  canvas.ariaValueMin = '0';
  canvas.ariaValueMax = '359';
  frame.append(canvas);
  const pen = canvas.getContext('2d')!;
  const layer = document.createElement('canvas'), layerPen = layer.getContext('2d')!;
  let image: ImageData, pixels: Uint32Array;
  const swatch = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  const rgb = (colour: string) => {
    swatch.fillStyle = colour;
    swatch.fillRect(0, 0, 1, 1);
    return swatch.getImageData(0, 0, 1, 1).data;
  };
  let azimuth = view.azimuth, elevation = view.elevation, zoom = 1, panX = 0, panY = 0, queued = 0, turned = false;
  const compass = () => {
    const degrees = Math.round(((azimuth * 180 / Math.PI) % 360 + 360) % 360) % 360;
    canvas.ariaValueNow = String(degrees);
    canvas.ariaValueText = `Looking ${['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(degrees / 45) % 8]}`;
  };
  compass();

  // A point on the ground that stays at its place in the picture while the valley turns or grows.
  let held: { x: number; y: number; z: number; px: number; py: number } | undefined;
  let scale = view.scale, midX = 0, midY = 0;
  const place = () => {
    const now = extent(azimuth, elevation), sin = Math.sin(elevation), cos = Math.cos(elevation), rx = Math.cos(azimuth), ry = -Math.sin(azimuth);
    // The valley is wider from some sides, so it is scaled to stay inside the picture.
    scale = zoom * view.scale * Math.min(1, Math.max(home.wide, WIDTH / view.scale) / now.wide, Math.max(home.high, HEIGHT / view.scale) / now.high);
    midX = WIDTH / 2 + home.x * view.scale * zoom - now.x * scale;
    midY = HEIGHT / 2 + (view.middle - home.y * view.scale - HEIGHT / 2) * zoom + now.y * scale;
    if (held) {
      panX = held.px - midX - (held.x * rx + held.y * ry) * scale;
      panY = held.py - midY + ((held.y * rx - held.x * ry) * sin + held.z * cos) * scale;
    }
    // The whole valley sits in the middle; the closer it is, the further it can move.
    const [mostX, mostY] = [(zoom - 1) * WIDTH / 2, (zoom - 1) * HEIGHT / 2];
    midX += panX = Math.min(Math.max(panX, -mostX), mostX);
    midY += panY = Math.min(Math.max(panY, -mostY), mostY);
  };
  // Walks from near to far until the ground reaches this height in the picture.
  const hold = (px: number, py: number) => {
    held = undefined;
    place();
    const rx = Math.cos(azimuth), ry = -Math.sin(azimuth), across = (px - midX) / scale;
    for (let ahead = -REACH; ahead < REACH; ahead += 5) {
      const x = across * rx - ahead * ry, y = across * ry + ahead * rx, mx = x + view.centre[0], my = y + view.centre[1];
      if (mx < 0 || mx > EAST || my < 0 || my > NORTH) continue;
      const z = (ground(mx, my) - view.centre[2]) * view.exaggeration;
      if (midY - (ahead * Math.sin(elevation) + z * Math.cos(elevation)) * scale <= py) { held = { x, y, z, px, py }; return; }
    }
  };

  const draw = () => {
    queued = 0;
    const box = frame.getBoundingClientRect(), whole = picture.getBoundingClientRect();
    if (!box.width || !box.height) return;
    // On a large screen fewer pixels keep the turning smooth.
    const ratio = Math.min(devicePixelRatio || 1, 2, Math.max(Math.sqrt(4e6 / (box.width * box.height)), 1));
    const k = whole.width / WIDTH * ratio, shift = (whole.left - box.left) * ratio, drop = (whole.top - box.top) * ratio;
    const w = Math.round(box.width * ratio), h = Math.round(box.height * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = layer.width = w;
      canvas.height = layer.height = h;
      image = layerPen.createImageData(w, h);
      pixels = new Uint32Array(image.data.buffer);
    }
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, w, h);

    const rx = Math.cos(azimuth), ry = -Math.sin(azimuth), sin = Math.sin(elevation), cos = Math.cos(elevation);
    place();

    // horizon[n] is the highest ground in each part of the picture before step n: what lies below it is hidden.
    // It covers what the canvas shows, which can be more or less than the picture.
    const edge = -shift / k, BINS = Math.ceil(w / k / BIN);
    if (horizon.length < (STEPS + 1) * BINS) horizon = new Float32Array((STEPS + 1) * BINS);
    horizon.fill(Infinity, 0, BINS);
    for (let n = 0; n < STEPS; n++) {
      const ahead = n * STEP - REACH, from = n * BINS;
      for (let b = 0; b < BINS; b++) {
        const across = ((b + .5) * BIN + edge - midX) / scale;
        const x = across * rx - ahead * ry + view.centre[0], y = across * ry + ahead * rx + view.centre[1];
        let top = horizon[from + b];
        if (x >= 0 && x <= EAST && y >= 0 && y <= NORTH) {
          top = Math.min(top, midY - (ahead * sin + (ground(x, y) - view.centre[2]) * view.exaggeration * cos) * scale);
        }
        horizon[from + BINS + b] = top;
      }
    }
    let px = 0, py = 0;
    const seen = (at: Float32Array, i: number, spare: number) => {
      const ahead = at[i + 1] * rx - at[i] * ry;
      px = midX + (at[i] * rx + at[i + 1] * ry) * scale;
      py = midY - (ahead * sin + at[i + 2] * cos) * scale;
      const bin = Math.min(Math.max((px - edge) / BIN | 0, 0), BINS - 1), n = Math.min(Math.max((ahead + REACH) / STEP | 0, 0), STEPS);
      return py <= horizon[n * BINS + bin] + spare;
    };

    const look = (el: Element) => {
      const style = getComputedStyle(el);
      return { alpha: Number(style.opacity), wide: parseFloat(style.strokeWidth) / 2 * k * Math.sqrt(zoom), colour: style.stroke };
    };
    const drawDots = ({ el, at, lift }: typeof houses) => {
      const { alpha, wide, colour } = look(el);
      if (!alpha || !wide) return;
      // Written straight into the pixels of a layer: much faster than thousands of circles, and dots that overlap don't add up.
      const [red, green, blue] = rgb(colour);
      const ink = blue << 16 | green << 8 | red, reach = wide / 2 + .5;
      pixels.fill(0);
      for (let i = 0; i < at.length; i += 3) {
        if (!seen(at, i, .8)) continue;
        const x = px * k + shift - .5, y = (py - lift) * k + drop - .5;
        for (let v = Math.max(Math.ceil(y - reach), 0); v <= y + reach && v < h; v++) for (let u = Math.max(Math.ceil(x - reach), 0); u <= x + reach && u < w; u++) {
          const cover = Math.min(reach - Math.hypot(u - x, v - y), 1) * 255 | 0, spot = v * w + u;
          if (cover > pixels[spot] >>> 24) pixels[spot] = cover << 24 | ink;
        }
      }
      layerPen.putImageData(image, 0, 0);
      pen.globalAlpha = alpha;
      pen.drawImage(layer, 0, 0);
    };
    dots.forEach(drawDots);
    pen.lineCap = pen.lineJoin = 'round';
    for (const { el, at } of lines) {
      const { alpha, wide, colour } = look(el);
      if (!alpha) continue;
      pen.globalAlpha = alpha;
      pen.lineWidth = wide;
      pen.strokeStyle = colour;
      pen.beginPath();
      for (const run of at) {
        let on = false;
        for (let i = 0; i < run.length; i += 3) {
          const shown = seen(run, i, 1.2);
          if (shown) pen[on ? 'lineTo' : 'moveTo'](px * k + shift, py * k + drop);
          on = shown;
        }
      }
      pen.stroke();
    }
    drawDots(houses);

    pen.globalAlpha = 1;
    pen.lineCap = 'butt';
    pen.lineWidth = ratio;
    pen.strokeStyle = getComputedStyle(root).color;
    pen.beginPath();
    for (const { el, at, up, left } of names) {
      const shown = seen(at, 0, 6);
      const x = px * k + shift, y = py * k + drop, tip = (py - up) * k + drop, room = 90 * ratio;
      el.hidden = !shown;
      if (!shown) continue;
      pen.moveTo(x, y);
      pen.lineTo(x, tip);
      el.classList.toggle('is-left', x > w - room || (left && x > room));
      el.style.left = `${px / WIDTH * 100}%`;
      el.style.top = `${(py - up) / HEIGHT * 100}%`;
    }
    pen.stroke();
  };
  const redraw = () => { if (turned && !queued) queued = requestAnimationFrame(draw); };
  const start = () => {
    if (!turned) {
      turned = true;
      begin();
      root.classList.add('is-turned');
      root.querySelectorAll('.is-left-on-phone').forEach(name => name.classList.remove('is-left-on-phone'));
    }
  };
  const turn = (right: number, down: number) => {
    start();
    azimuth += right * .007;
    elevation = Math.min(Math.max(elevation + down * .005, LOW), HIGH);
    redraw();
  };

  const grow = (times: number, px: number, py: number) => {
    start();
    hold(px, py);
    zoom = Math.min(Math.max(zoom * times, 1), CLOSEST);
    place();
    held = undefined;
    if (last) hold(WIDTH / 2, HEIGHT / 2);
    redraw();
  };
  // The wheel scrolls the page until the valley has been clicked or dragged, and again once the pointer leaves it.
  let engaged = false;
  canvas.addEventListener('pointerleave', () => { engaged = false; });
  let handled: WheelEvent | undefined;
  const wheel = (event: WheelEvent) => {
    if (event.target !== canvas || event === handled) return;
    handled = event;
    const pinch = event.ctrlKey; // how browsers report a trackpad pinch
    if ((!engaged && !pinch && !figure.classList.contains('is-full')) || !event.deltaY) return;
    if (event.cancelable) event.preventDefault();
    const whole = picture.getBoundingClientRect(), pixels = event.deltaY * (event.deltaMode === 1 ? 33 : 1);
    grow(Math.exp(-Math.min(Math.max(pixels, -120), 120) * (pinch ? .01 : .002)), (event.clientX - whole.left) / whole.width * WIDTH, (event.clientY - whole.top) / whole.width * WIDTH);
  };
  canvas.addEventListener('wheel', wheel, { passive: false });

  // The whole figure goes full screen, so the layers and the credit stay with it. Where the browser can't (iPhones), it fills the window.
  const figure = root.parentElement!;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'mcc-button mcc-button--outline mcc-button--small valley__full';
  button.textContent = 'Full screen';
  frame.append(button);
  const full = (on: boolean) => {
    figure.classList.toggle('is-full', on);
    document.documentElement.classList.toggle('has-full-valley', on);
    button.textContent = on ? 'Close' : 'Full screen';
    // In full screen Chrome sends no wheel events to the canvas unless the window has a passive listener too.
    if (on) window.addEventListener('wheel', wheel, { passive: true });
    else window.removeEventListener('wheel', wheel);
    if (on) start();
    // Out of full screen a phone has no way to zoom out again.
    else zoom = 1;
    redraw();
  };
  button.addEventListener('click', async () => {
    if (document.fullscreenElement === figure) return void document.exitFullscreen();
    if (figure.classList.contains('is-full')) return full(false);
    try { await figure.requestFullscreen(); } catch { full(true); }
  });
  document.addEventListener('fullscreenchange', () => full(document.fullscreenElement === figure));
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && figure.classList.contains('is-full') && !document.fullscreenElement) full(false); });

  let last: PointerEvent | undefined, second: PointerEvent | undefined;
  canvas.addEventListener('pointerdown', event => {
    if (event.button) return;
    if (last) {
      if (event.pointerType === 'touch' && !second) { second = event; canvas.setPointerCapture(event.pointerId); }
      return;
    }
    last = event;
    engaged = true;
    hold(WIDTH / 2, HEIGHT / 2);
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (last && second && [last.pointerId, second.pointerId].includes(event.pointerId)) {
      // Two fingers: the distance between them zooms around their middle.
      const apart = () => Math.hypot(last!.clientX - second!.clientX, last!.clientY - second!.clientY), before = apart();
      if (event.pointerId === last.pointerId) last = event; else second = event;
      const whole = picture.getBoundingClientRect(), to = WIDTH / whole.width;
      if (before) grow(apart() / before, ((last.clientX + second.clientX) / 2 - whole.left) * to, ((last.clientY + second.clientY) / 2 - whole.top) * to);
      return;
    }
    if (event.pointerId !== last?.pointerId) return;
    turn(event.clientX - last.clientX, event.clientY - last.clientY);
    last = event;
  });
  canvas.addEventListener('lostpointercapture', event => {
    // The finger that stays goes on turning.
    if (second) { if (event.pointerId === last?.pointerId) last = second; second = undefined; return; }
    last = held = undefined;
    compass();
  });
  canvas.addEventListener('keydown', event => {
    if ('+=-'.includes(event.key) && !event.ctrlKey && !event.metaKey) return grow(event.key === '-' ? 1 / 1.3 : 1.3, WIDTH / 2, HEIGHT / 2);
    const move = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[event.key];
    if (!move || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    hold(WIDTH / 2, HEIGHT / 2);
    turn(move[0], move[1]);
    place();
    held = undefined;
    compass();
  });
  new ResizeObserver(redraw).observe(frame);
  const changes = new MutationObserver(redraw);
  changes.observe(root, { attributeFilter: ['data-up-to'] });
  changes.observe(document.documentElement, { attributeFilter: ['class'] });
}
