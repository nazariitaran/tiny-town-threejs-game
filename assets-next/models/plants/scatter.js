import { Mesh, V } from 'kit/mesh.js';
import { grassBlade, leafFace, rad } from 'models/plants/_lib.js';

const GROUND = 0.02;

const GREENS = ['#c8d0a8', '#b0c098', '#d6d6a6', '#a4b88e'];

function grassTuft() {
  const m = new Mesh();
  // Long blades that arch over: [x, y, height above the ground, bearing, lean, arch].
  [[0.0, 0.002, 0.05, 80, 0.12, 0.34], [0.003, -0.003, 0.045, -40, 0.22, 0.42], [-0.004, 0.0, 0.047, 190, 0.18, 0.4], [0.001, 0.005, 0.04, 130, 0.3, 0.45]].forEach(([x, y, h, dir, lean, bend], i) => {
    grassBlade(m, { at: [x, y, 0.008], h: h + GROUND - 0.008, w: 0.0024, dir, lean, bend, fold: 0.3, tint: GREENS[i % 4] });
  });
  // Shorter folded blades round them and single fine ones filling in.
  [[0.004, 0.003, 0.034, 30, 0.5], [-0.004, 0.004, 0.03, 155, 0.6], [0.003, -0.005, 0.028, 310, 0.65], [-0.005, -0.004, 0.032, 235, 0.55]].forEach(([x, y, h, dir, lean], i) => {
    grassBlade(m, { at: [x, y, 0.008], h: h + GROUND - 0.008, w: 0.0024, dir, lean, fold: 0.3, tint: GREENS[(i + 2) % 4] });
  });
  [[0, 0.042, 0.2], [55, 0.036, 0.42], [100, 0.044, 0.26], [165, 0.038, 0.36], [215, 0.04, 0.3], [262, 0.036, 0.44], [300, 0.042, 0.24], [345, 0.034, 0.5]].forEach(([dir, h, lean], i) => {
    const d = [Math.cos(rad(dir)), Math.sin(rad(dir)), 0], side = [-d[1] * 0.0014, d[0] * 0.0014, 0];
    const base = [d[0] * 0.004, d[1] * 0.004, 0.008];
    leafFace(m, [V.sub(base, side), V.add(base, side), [base[0] + d[0] * h * lean, base[1] + d[1] * h * lean, GROUND + h]], { c: i % 3 === 2 ? 'grassDry' : 'grassBlade', tint: GREENS[(i + 1) % 4], out: d, g: [0.1, 1] });
  });
  return m;
}

/** A thin stem from the ground to `top`: one folded sliver. */
function stem(m, x, y, top, dir, tint = '#b9cfa2') {
  const side = [-Math.sin(rad(dir)), Math.cos(rad(dir)), 0], out = [Math.cos(rad(dir)), Math.sin(rad(dir)), 0];
  const base = [x, y, 0.008];
  leafFace(m, [V.sub(base, V.mul(side, 0.0016)), V.add(base, V.mul(side, 0.0016)), top], { c: 'stem', tint, out, g: [0.1, 0.9] });
}

/**
 * A flower head facing the sky and a little outwards: a flat ring of petals round a raised centre (a daisy),
 * or a shallow bowl (rise < 0: a poppy, a buttercup).
 */
function bloom(m, top, dir, { c, tint, centre = 'flowerCentre', r = 0.006, tilt = 0.3, rise = 0.002, n = 6 }) {
  const notch = rise > 0 ? 0.6 : 0.88;
  const out = [Math.cos(rad(dir)), Math.sin(rad(dir))];
  const P = (a, rr, dz) => {
    const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
    return [top[0] + x, top[1] + y, top[2] + dz - (x * out[0] + y * out[1]) * tilt];
  };
  const up = V.norm([out[0] * tilt, out[1] * tilt, 1]);
  const mid = P(0, 0, Math.max(0, rise));
  const rim = (i) => P(rad(dir) + (i / n) * Math.PI * 2, r * (i % 2 ? notch : 1), Math.max(0, -rise));
  const soft = (p) => V.norm(V.add(up, V.mul(V.norm(V.sub(p, mid)), rise > 0 ? 0.6 : -0.3)));
  for (let i = 0; i < n; i++) {
    const a = rim(i), b = rim(i + 1);
    m.poly([mid, a, b], { c, tint, g: [0.3, 1], gz: [top[2] - r * tilt, top[2] + r * tilt + Math.abs(rise)], n: [up, soft(a), soft(b)] });
  }
  if (centre) {
    const z = Math.max(0, rise) + 0.0012, k = Array.from({ length: 3 }, (_, i) => P(rad(dir) + 0.5 + (i / 3) * Math.PI * 2, r * 0.4, z));
    m.poly(k, { c: centre, g: 0.9, n: [up, up, up] });
  }
}

/** [x, y, height above the ground, lean bearing, swatch, tint, radius, centre swatch, rise, petals] */
function flowers(m, list) {
  for (const [x, y, h, dir, c, tint, r, centre, rise, n] of list) {
    const top = [x + Math.cos(rad(dir)) * h * 0.2, y + Math.sin(rad(dir)) * h * 0.2, GROUND + h];
    stem(m, x, y, top, dir);
    bloom(m, top, dir, { c, tint, r, centre, rise, n });
  }
}

function meadowFlowers() {
  const m = new Mesh();
  // Daisies, a buttercup and a poppy, low in the grass.
  flowers(m, [
    [-0.016, 0.014, 0.04, 150, 'flowerWhite', '#f6f4ea', 0.0062, 'flowerCentre', 0.0016, 8],
    [0.02, 0.016, 0.033, 40, 'flowerYellow', '#fbeeb8', 0.0048, null, -0.003, 5],
    [0.021, -0.017, 0.037, -40, 'flowerWhite', '#f6f4ea', 0.0058, 'flowerCentre', 0.0016, 8],
    [-0.015, -0.021, 0.042, 240, 'flowerRed', '#f0d0c8', 0.0066, 'black', -0.0042, 5],
    [0.001, 0.001, 0.028, 90, 'flowerYellow', '#fbeeb8', 0.0046, null, -0.003, 5],
  ]);
  [[0.007, 0.01, 0.035, 100, 0.5], [-0.007, -0.006, 0.03, 200, 0.6], [0.012, -0.004, 0.026, -10, 0.7], [-0.02, 0.0, 0.028, 170, 0.6]].forEach(([x, y, h, dir, lean], k) => {
    grassBlade(m, { at: [x, y, 0.008], h: h + GROUND - 0.008, w: 0.0026, dir, lean, tint: GREENS[k % 4], fold: 0.3 });
  });
  return m;
}

function meadowFlowersTall() {
  const m = new Mesh();
  // Two spikes of purple flowers.
  for (const [x, y, h, dir] of [[-0.014, 0.017, 0.082, 130], [0.011, 0.024, 0.068, 60]]) {
    const lean = [Math.cos(rad(dir)) * 0.007, Math.sin(rad(dir)) * 0.007];
    stem(m, x, y, [x + lean[0], y + lean[1], GROUND + h - 0.022], dir);
    m.lathe([[0, 0], [0.0032, 0.006], [0.0026, 0.019], [0, 0.03]], { c: 'flowerPurple', tint: '#dccdea', sides: 3, smooth: 'all', at: [x + lean[0], y + lean[1], GROUND + h - 0.03], rz: h * 700, g: [0.15, 1] });
  }
  // An ox-eye daisy, a poppy and a buttercup.
  flowers(m, [
    [0.024, -0.01, 0.074, -20, 'flowerWhite', '#f6f4ea', 0.0068, 'flowerCentre', 0.0018, 6],
    [-0.022, -0.014, 0.064, 215, 'flowerRed', '#f0d0c8', 0.0072, 'black', -0.0046, 5],
    [0.003, -0.027, 0.052, 280, 'flowerYellow', '#fbeeb8', 0.005, null, -0.003, 5],
  ]);
  [[0.0, 0.0, 0.058, 80, 0.2, 0.4], [-0.008, 0.004, 0.046, 190, 0.4, 0], [0.01, 0.006, 0.04, 10, 0.5, 0], [0.004, -0.01, 0.034, 300, 0.6, 0]].forEach(([x, y, h, dir, lean, bend], k) => {
    grassBlade(m, { at: [x, y, 0.008], h: h + GROUND - 0.008, w: 0.0026, dir, lean, bend, tint: GREENS[k % 4], fold: 0.3 });
  });
  return m;
}

export const models = [
  {
    id: 'grass-tuft',
    title: 'Grass tuft',
    category: 'plants',
    replaces: ['grass-tuft'],
    footprint: [1, 1],
    order: 30,
    notes: 'One clump of sixteen fine grass blades up to 40 cm tall, the long ones arching over, in several greens and a few dry ones: scattered on every lawn cell.',
    build: grassTuft,
  },
  {
    id: 'meadow-flowers',
    title: 'Meadow flowers',
    category: 'plants',
    replaces: ['meadow-flowers'],
    footprint: [1, 1],
    order: 31,
    notes: 'A low clump of wildflowers for meadow cells, about 30 cm tall: two daisies, two buttercups and a poppy on thin stems among a few blades of grass.',
    build: meadowFlowers,
  },
  {
    id: 'meadow-flowers-tall',
    title: 'Meadow flowers, tall',
    category: 'plants',
    replaces: ['meadow-flowers-tall'],
    footprint: [1, 1],
    order: 32,
    notes: 'A taller wildflower clump, about 65 cm: two purple flower spikes, an ox-eye daisy, a poppy and a buttercup among long grass.',
    build: meadowFlowersTall,
  },
];
