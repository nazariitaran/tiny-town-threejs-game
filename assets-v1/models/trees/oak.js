import { Mesh } from 'kit/mesh.js';
import { limb, crown, puff, roots, footGrass } from 'models/trees/_lib.js';

function oak() {
  const m = new Mesh();
  const TRUNK = [0, 0.6];

  limb(m, [[0, 0, 0], [0, 0, 0.08], [0.005, 0, 0.27], [-0.01, 0.01, 0.46]], [0.15, 0.118, 0.096, 0.09], { c: 'trunk', sides: 6, gz: TRUNK });
  roots(m, { n: 5, r0: 0.09, r1: 0.2, z: 0.13, thick: 0.06, gz: TRUNK, seed: 3, sides: 3, segs: 1 });
  // The fork: three limbs climbing into the crown.
  const FORK = [0.3, 0.9];
  limb(m, [[-0.02, 0, 0.42], [-0.12, -0.04, 0.6], [-0.2, -0.07, 0.79]], [0.076, 0.06, 0.044], { c: 'trunk', sides: 5, gz: FORK, g: [0.1, 0.7] });
  limb(m, [[0.02, 0.01, 0.44], [0.11, 0.07, 0.62], [0.18, 0.13, 0.8]], [0.072, 0.056, 0.042], { c: 'trunk', sides: 5, gz: FORK, g: [0.1, 0.7] });
  limb(m, [[0, -0.01, 0.46], [0.04, -0.1, 0.63], [0.08, -0.19, 0.8]], [0.06, 0.048, 0.036], { c: 'trunk', sides: 4, gz: FORK, g: [0.1, 0.7] });
  // A knot hole on the front.
  const KNOT = { c: 'trunkDark', at: [0, -0.1, 0.3], g: 0.1 };
  m.quad([0.03, 0, -0.034], [0.05, 0, -0.012], [0.012, 0, 0.014], [0.014, 0, -0.02], KNOT);
  m.quad([0.05, 0, -0.012], [0.046, 0, 0.022], [0.028, 0, 0.036], [0.012, 0, 0.014], KNOT);

  const o = { gz: [0.62, 1.55], centre: [0, 0, 0.94], seed: 4 };
  crown(m, [
    // the dark underside
    [0, 0, 0.87, 0.4, 'leafDark', 0, 0.5],
    // a ring of lobes at the widest point
    [-0.25, -0.1, 0.94, 0.225, 'leafDark', 1, 0.84],
    [0.14, -0.24, 0.9, 0.22, 'leaf', 1, 0.84],
    [0.26, 0.1, 0.96, 0.22, 'leafDark', 1, 0.84],
    [-0.1, 0.25, 0.92, 0.225, 'leaf', 1, 0.84],
    // the dome
    [0.0, 0.0, 1.21, 0.3, 'leaf', 1, 0.8],
  ], o);
  // Smaller clumps: the sunlit top, and leaves that break the outline. [x, y, z, r, swatch, squash]
  const clumps = [
    [-0.06, -0.05, 1.39, 0.18, 'leafLight', 0.7],
    [-0.12, -0.32, 1.1, 0.105, 'leaf', 0.9],
    [0.34, -0.14, 1.14, 0.1, 'leaf', 0.9],
    [-0.36, 0.14, 1.12, 0.1, 'leafDark', 0.9],
    [0.16, 0.33, 1.11, 0.105, 'leaf', 0.9],
  ];
  clumps.forEach(([x, y, z, r, c, squash], i) => puff(m, r, { c, at: [x, y, z], s: [1, 1, squash], rz: i * 53, seed: 30 + i, jitter: 0.18, centre: o.centre, gz: o.gz }));

  // A toadstool between the roots.
  m.cyl(0.011, 0.04, { c: 'flowerWhite', sides: 3, at: [0.17, -0.2, 0] });
  m.lathe([[0.036, 0.034], [0.024, 0.052], [0, 0.06]], { c: 'flowerRed', sides: 5, at: [0.17, -0.2, 0], smooth: 'all' });
  footGrass(m, { r: 0.2, n: 5, h: 0.1, seed: 2 });
  return m;
}

export const models = [
  {
    id: 'oak',
    title: 'Oak',
    category: 'trees',
    replaces: ['oak'],
    footprint: [2, 2],
    order: 10,
    notes: 'The big tree of the town: a thick trunk with spreading roots and a knot hole, forking into three limbs under a wide layered crown that runs from deep green in its shade to light green on top. A toadstool grows between the roots.',
    build: oak,
  },
];
