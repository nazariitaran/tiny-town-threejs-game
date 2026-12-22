import { Mesh } from 'kit/mesh.js';
import { limb, crown, puff, footGrass } from 'models/trees/_lib.js';

const lerp = (a, b, t) => a + (b - a) * t;

/** Centre and radius of a trunk (points + radii, bottom to top) at height z. */
function trunkAt(pts, radii, z) {
  let i = 0;
  while (i < pts.length - 2 && pts[i + 1][2] < z) i++;
  const t = Math.min(1, Math.max(0, (z - pts[i][2]) / (pts[i + 1][2] - pts[i][2])));
  return { x: lerp(pts[i][0], pts[i + 1][0], t), y: lerp(pts[i][1], pts[i + 1][1], t), r: lerp(radii[i], radii[i + 1], t) };
}

/** Dark lens-shaped marks hugging a birch trunk: each is [height, bearing in degrees, half-span in degrees, half-height]. */
function marks(m, pts, radii, list) {
  for (const [z, deg, span, hh] of list) {
    const { x, y, r } = trunkAt(pts, radii, z);
    const P = (d, lift, dz) => {
      const a = (d * Math.PI) / 180;
      return [x + Math.cos(a) * (r + lift), y + Math.sin(a) * (r + lift), z + dz];
    };
    const L = P(deg - span, 0.003, 0), R = P(deg + span, 0.003, 0), B = P(deg, 0.006, -hh), T = P(deg, 0.006, hh);
    m.tri(L, B, T, { c: 'trunkBirchMark', g: 0.6 });
    m.tri(B, R, T, { c: 'trunkBirchMark', g: 0.6 });
  }
}

function birch() {
  const m = new Mesh();
  const pts = [[0, 0, 0], [0.004, 0, 0.06], [-0.012, 0.004, 0.26], [0.008, -0.004, 0.46], [0, 0, 0.7]];
  const radii = [0.05, 0.034, 0.029, 0.023, 0.012];
  limb(m, pts, radii, { c: 'trunkBirch', sides: 6, gz: [0, 0.55] });
  // Thin boughs, each ending inside a leaf clump.
  const boughs = [
    [[0.004, 0, 0.36], [0.07, 0.03, 0.5], [0.125, 0.05, 0.61]],
    [[-0.004, 0, 0.3], [-0.065, -0.035, 0.43], [-0.115, -0.06, 0.54]],
    [[0, 0.004, 0.44], [-0.03, 0.07, 0.56], [-0.05, 0.12, 0.65]],
    [[0.004, -0.004, 0.5], [0.04, -0.06, 0.6], [0.06, -0.11, 0.69]],
  ];
  for (const b of boughs) limb(m, b, [0.014, 0.01, 0.006], { c: 'trunkBirch', sides: 3, g: [0.2, 0.7] });
  marks(m, pts, radii, [
    [0.035, 250, 62, 0.02],
    [0.1, 20, 50, 0.013],
    [0.15, 200, 44, 0.01],
    [0.2, 300, 48, 0.012],
    [0.25, 100, 40, 0.009],
    [0.3, 240, 44, 0.011],
    [0.36, 340, 40, 0.009],
    [0.41, 160, 40, 0.008],
    [0.45, 270, 38, 0.008],
  ]);

  const o = { gz: [0.34, 0.88], centre: [0, 0, 0.56], jitter: 0.16 };
  crown(m, [[0.0, 0.01, 0.77, 0.105, 'leafBirch', 1, 1.0]], { ...o, seed: 3 });
  // [x, y, z, r, swatch, stretch]: clumps at the bough ends, and smaller ones hanging below them.
  const clumps = [
    [0.125, 0.05, 0.63, 0.092, 'leafBirch', 0.95],
    [-0.115, -0.06, 0.56, 0.09, 'leafBirch', 0.95],
    [-0.05, 0.125, 0.67, 0.085, 'leafBirch', 1.0],
    [0.06, -0.115, 0.71, 0.082, 'leafLime', 1.0],
    [0.155, -0.01, 0.5, 0.066, 'leafBirch', 1.25],
    [-0.16, 0.0, 0.45, 0.062, 'leafBirch', 1.25],
    [-0.01, 0.165, 0.53, 0.06, 'leafLime', 1.25],
    [0.02, -0.16, 0.58, 0.06, 'leafBirch', 1.25],
    [-0.09, 0.04, 0.8, 0.06, 'leafLime', 1.0],
  ];
  clumps.forEach(([x, y, z, r, c, stretch], i) => puff(m, r, { c, at: [x, y, z], s: [1, 1, stretch], rz: i * 67, seed: 20 + i, jitter: 0.18, centre: o.centre, gz: o.gz }));

  footGrass(m, { r: 0.07, n: 5, h: 0.07, seed: 6 });
  return m;
}

function birchSmall() {
  const m = new Mesh();
  const pts = [[0, 0, 0], [0.002, 0, 0.05], [0.01, 0.004, 0.22], [-0.004, 0, 0.4], [0.002, 0, 0.56]];
  const radii = [0.034, 0.024, 0.02, 0.015, 0.008];
  limb(m, pts, radii, { c: 'trunkBirch', sides: 5, gz: [0, 0.45] });
  marks(m, pts, radii, [
    [0.03, 240, 60, 0.014],
    [0.09, 40, 46, 0.01],
    [0.15, 290, 44, 0.009],
    [0.21, 150, 40, 0.008],
    [0.27, 260, 40, 0.008],
    [0.33, 20, 38, 0.007],
  ]);
  const boughs = [
    [[0.004, 0, 0.3], [0.05, -0.03, 0.38], [0.085, -0.05, 0.44]],
    [[-0.002, 0, 0.26], [-0.05, 0.03, 0.34], [-0.08, 0.055, 0.4]],
  ];
  for (const b of boughs) limb(m, b, [0.01, 0.008, 0.005], { c: 'trunkBirch', sides: 3, g: [0.2, 0.7] });

  // Still tied to its planting stake.
  const SX = -0.062, SY = -0.035;
  m.cyl(0.013, 0.3, { c: 'woodLight', sides: 4, at: [SX, SY, 0], rz: 20, bevel: 0.004 });
  m.bar([SX, SY, 0.235], [0.006, 0.002, 0.25], 0.012, { c: 'rubber', d: 0.02 });

  const o = { gz: [0.28, 0.65], centre: [0, 0, 0.45], jitter: 0.16 };
  crown(m, [[0.0, 0.0, 0.545, 0.092, 'leafBirch', 1, 1.1]], { ...o, centre: [0, 0, 0.5], seed: 2, jitter: 0.12 });
  const clumps = [
    [0.09, -0.05, 0.45, 0.075, 'leafBirch', 1.0],
    [-0.085, 0.06, 0.42, 0.072, 'leafBirch', 1.0],
    [0.04, 0.08, 0.46, 0.062, 'leafLime', 1.1],
    [-0.08, -0.06, 0.47, 0.058, 'leafLime', 1.1],
    [0.11, -0.01, 0.35, 0.05, 'leafBirch', 1.25],
    [-0.11, 0.03, 0.33, 0.048, 'leafBirch', 1.25],
  ];
  clumps.forEach(([x, y, z, r, c, stretch], i) => puff(m, r, { c, at: [x, y, z], s: [1, 1, stretch], rz: i * 83, seed: 40 + i, jitter: 0.18, centre: o.centre, gz: o.gz }));

  footGrass(m, { r: 0.06, n: 4, h: 0.06, seed: 9 });
  return m;
}

export const models = [
  {
    id: 'birch',
    title: 'Birch',
    category: 'trees',
    replaces: ['birch'],
    footprint: [1, 1],
    order: 30,
    notes: 'A slender birch: a white trunk with dark lens marks, two thin boughs and an airy crown of small yellow-green leaf clumps that hang a little.',
    build: birch,
  },
  {
    id: 'birch-small',
    title: 'Young birch',
    category: 'trees',
    replaces: ['birch-small'],
    footprint: [1, 1],
    order: 31,
    notes: 'A young birch a few years after planting: a thin white trunk still tied to its wooden stake, two twigs and a small upright crown.',
    build: birchSmall,
  },
];
