import { Mesh, V } from 'kit/mesh.js';
import { grassBlade, leafFace } from 'models/plants/_lib.js';

const rad = (d) => (d * Math.PI) / 180;

function grassTuft() {
  const m = new Mesh();
  // [x, y, height, bearing, lean, arch]
  const blades = [
    [0.0, 0.004, 0.1, 80, 0.16, 0.34, 1],
    [0.008, -0.006, 0.09, -35, 0.3, 0.5, 0.9],
    [-0.01, -0.002, 0.094, 195, 0.26, 0.46, 1],
    [0.002, 0.012, 0.08, 125, 0.4, 0.55, 0.85],
    [-0.004, -0.012, 0.076, 262, 0.5, 0.5, 0.8],
    [0.012, 0.006, 0.062, 25, 0.8, 0, 0.7],
    [-0.012, 0.01, 0.056, 160, 0.9, 0, 0.65],
    [0.01, -0.014, 0.05, 320, 1.0, 0, 0.6],
  ];
  for (const [x, y, h, dir, lean, bend, light] of blades) grassBlade(m, { at: [x, y, 0], h, w: 0.0085, dir, lean, bend, fold: 0.22, g: [0, light], gz: [0.01, h] });
  return m;
}

/** A thin stem from the ground to `top`: one folded blade. */
function stem(m, x, y, top, dir) {
  const side = [-Math.sin(rad(dir)), Math.cos(rad(dir)), 0];
  const o = { c: 'stem', side, out: [Math.cos(rad(dir)), Math.sin(rad(dir)), 0], g: [0.1, 0.9] };
  const s = V.mul(side, 0.0055), f = V.mul(o.out, -0.004);
  const base = [x, y, 0];
  leafFace(m, [V.sub(base, s), V.add(base, f), top], o);
  leafFace(m, [V.add(base, f), V.add(base, s), top], o);
}

/**
 * A flower head facing the sky and a little outwards: six separate petals falling back from the centre
 * (rise > 0, a daisy) or a five-sided bowl (rise < 0, a poppy or buttercup), with a small raised centre.
 */
function bloom(m, top, dir, { c, cCentre = 'flowerCentre', r = 0.024, tilt = 0.35, rise = 0.011 }) {
  const n = rise > 0 ? 6 : 5, gap = rise > 0 ? 0.36 : 0;
  const out = [Math.cos(rad(dir)), Math.sin(rad(dir))];
  const P = (a, rr, dz) => {
    const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
    return [top[0] + x, top[1] + y, top[2] + dz - (x * out[0] + y * out[1]) * tilt];
  };
  const up = V.norm([out[0] * tilt, out[1] * tilt, 1]);
  const soft = (p, mid) => V.norm(V.add(up, V.mul(V.norm(V.sub(p, mid)), rise > 0 ? 0.7 : -0.3)));
  const mid = P(0, 0, Math.max(0, rise));
  const rim = (i) => P(rad(dir) + (i / n) * Math.PI * 2, r, Math.max(0, -rise));
  const gz = [top[2] - r * tilt, top[2] + Math.abs(rise) + r * tilt];
  for (let i = 0; i < n; i++) {
    const a = rim(i + gap / 2), b = rim(i + 1 - gap / 2);
    m.poly([mid, a, b], { c, g: [0.25, 1], gz, n: [up, soft(a, mid), soft(b, mid)] });
  }
  if (cCentre) {
    const f = 0.42, base = Math.max(0, rise) - f * rise - 0.002;
    const tipTop = P(0, 0, Math.max(Math.max(0, rise), base) + 0.008);
    const k = Array.from({ length: 3 }, (_, i) => P(rad(dir) + 0.5 + (i / 3) * Math.PI * 2, r * f, base));
    for (let i = 0; i < 3; i++) m.poly([tipTop, k[i], k[(i + 1) % 3]], { c: cCentre, g: 0.9, n: [up, soft(k[i], tipTop), soft(k[(i + 1) % 3], tipTop)] });
  }
}

/** [x, y, height, lean bearing, swatch, radius, centre swatch, rise] */
function flowers(m, list) {
  for (const [x, y, h, dir, c, r, cCentre, rise] of list) {
    const top = [x + Math.cos(rad(dir)) * h * 0.18, y + Math.sin(rad(dir)) * h * 0.18, h - 0.016];
    stem(m, x, y, [top[0], top[1], top[2] + 0.004], dir);
    bloom(m, top, dir, { c, r, cCentre, rise });
  }
}

function meadowFlowers() {
  const m = new Mesh();
  flowers(m, [
    [-0.035, 0.03, 0.1, 150, 'flowerWhite', 0.027, 'flowerCentre', 0.011],
    [0.04, 0.035, 0.085, 40, 'flowerYellow', 0.022, 'flowerOrange', -0.012],
    [0.045, -0.035, 0.095, -40, 'flowerPurple', 0.024, 'flowerCentre', 0.012],
    [-0.03, -0.045, 0.072, 240, 'flowerRed', 0.023, 'black', -0.013],
    [0.0, 0.0, 0.06, 90, 'flowerWhite', 0.021, 'flowerCentre', 0.01],
  ]);
  for (const [x, y, h, dir, lean] of [[0.012, 0.02, 0.06, 100, 0.5], [-0.012, -0.012, 0.055, 200, 0.6]]) grassBlade(m, { at: [x, y, 0], h, w: 0.011, dir, lean, gz: [0.01, 0.1] });
  return m;
}

function meadowFlowersTall() {
  const m = new Mesh();
  // Two purple flower spikes.
  for (const [x, y, h, dir] of [[-0.03, 0.035, 0.17, 130], [0.022, 0.05, 0.14, 60]]) {
    const lean = [Math.cos(rad(dir)) * 0.014, Math.sin(rad(dir)) * 0.014];
    stem(m, x, y, [x + lean[0], y + lean[1], h - 0.06], dir);
    m.lathe([[0, 0], [0.0145, 0.02], [0, 0.078]], { c: 'flowerPurple', sides: 4, smooth: 'all', at: [x + lean[0], y + lean[1], h - 0.078], rz: h * 300, g: [0.1, 1] });
  }
  flowers(m, [
    [0.05, -0.02, 0.15, -20, 'flowerWhite', 0.027, 'flowerCentre', 0.011],
    [-0.045, -0.03, 0.125, 215, 'flowerRed', 0.027, 'black', -0.014],
    [0.005, -0.055, 0.1, 280, 'flowerYellow', 0.022, 'flowerOrange', -0.011],
  ]);
  for (const [x, y, h, dir, lean] of [[0.0, 0.0, 0.09, 80, 0.35]]) grassBlade(m, { at: [x, y, 0], h, w: 0.012, dir, lean, gz: [0.01, 0.12] });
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
    notes: 'One clump of eight folded grass blades, the tall ones arching over: scattered on every lawn cell.',
    build: grassTuft,
  },
  {
    id: 'meadow-flowers',
    title: 'Meadow flowers',
    category: 'plants',
    replaces: ['meadow-flowers'],
    footprint: [1, 1],
    order: 31,
    notes: 'A low clump of wildflowers for meadow cells: white, yellow, purple and red blooms on thin stems among a few blades of grass.',
    build: meadowFlowers,
  },
  {
    id: 'meadow-flowers-tall',
    title: 'Meadow flowers, tall',
    category: 'plants',
    replaces: ['meadow-flowers-tall'],
    footprint: [1, 1],
    order: 32,
    notes: 'A taller wildflower clump: two purple flower spikes, an ox-eye daisy, a poppy and a buttercup.',
    build: meadowFlowersTall,
  },
];
