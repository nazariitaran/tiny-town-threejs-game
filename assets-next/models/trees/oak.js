import { Mesh } from 'kit/mesh.js';
import { tube, mass, roots } from 'models/trees/_lib.js';

const PAL = { light: '#eef0c4', dark: '#64805a', warm: '#f6e9a8' };
const BARK = '#ddd6cc';

function oak() {
  const m = new Mesh();
  // A short, stout bole with a flared foot.
  m.lathe([[0.135, 0], [0.09, 0.05], [0.071, 0.15], [0.063, 0.34], [0.061, 0.48], [0.046, 0.66]], { c: 'bark', tint: BARK, sides: 8, smooth: 'all' });
  roots(m, { n: 5, r0: 0.045, r1: 0.175, z: 0.12, thick: 0.035, seed: 3, sides: 4, tint: BARK });

  const crown = { centre: [0, 0, 0.98], z: [0.64, 1.62] };
  const leafy = { pal: PAL, crown, coreTint: '#5a7450', reach: 0.49 };
  // Each main limb ends in a leaf mass: [limb points, start radius, mass radius, cards, core detail].
  const limbs = [
    [[[-0.01, 0, 0.4], [-0.15, 0.05, 0.69], [-0.25, 0.09, 0.9]], 0.043, [0.2, 0.19, 0.17], 37, 0],
    [[[0.01, 0, 0.44], [0.16, -0.03, 0.72], [0.26, -0.05, 0.93]], 0.042, [0.19, 0.2, 0.17], 37, 0],
    [[[0, -0.01, 0.36], [-0.02, -0.14, 0.71], [-0.04, -0.25, 0.95]], 0.038, [0.2, 0.18, 0.16], 33, 0],
    [[[0, 0.01, 0.42], [0.05, 0.15, 0.76], [0.09, 0.25, 0.98]], 0.04, [0.2, 0.19, 0.17], 35, 0],
    [[[0, 0, 0.6], [-0.02, 0.01, 0.9], [-0.01, 0.0, 1.16]], 0.044, [0.3, 0.29, 0.23], 52, 1],
  ];
  limbs.forEach(([pts, r0, R, cards, core], i) => {
    tube(m, pts, [r0, r0 * 0.66, r0 * 0.3], { sides: 5, tint: BARK });
    const at = pts[pts.length - 1];
    mass(m, { at: [at[0], at[1], at[2] + R[2] * 0.3], r: R, cards, size: 0.136, seed: 11 + i, ...leafy, core });
  });
  // The top of the crown, off-centre, and two shoulders that keep the dome from being a ball.
  mass(m, { at: [0.08, -0.05, 1.41], r: [0.2, 0.2, 0.15], cards: 29, size: 0.134, seed: 21, ...leafy, core: 0 });
  mass(m, { at: [-0.2, -0.16, 1.2], r: [0.17, 0.16, 0.13], cards: 23, size: 0.13, seed: 22, ...leafy, core: 0 });
  mass(m, { at: [0.19, 0.17, 1.24], r: [0.16, 0.16, 0.13], cards: 22, size: 0.13, seed: 23, ...leafy, core: 0 });
  // Two outlying boughs below the crown.
  const boughs = [
    [[[0.05, 0.0, 0.5], [0.22, 0.12, 0.6], [0.33, 0.17, 0.65]], [0.1, 0.09, 0.07]],
    [[[-0.05, 0.0, 0.47], [-0.2, -0.11, 0.56], [-0.32, -0.16, 0.6]], [0.09, 0.09, 0.065]],
  ];
  boughs.forEach(([pts, R], i) => {
    tube(m, pts, [0.022, 0.015, 0.007], { sides: 4, tint: BARK });
    mass(m, { at: [pts[2][0], pts[2][1], pts[2][2] + 0.03], r: R, cards: 10, size: 0.11, seed: 31 + i, ...leafy, core: false });
  });
  return m;
}

/** The oak of the background ring: the same crown in fewer, larger sprays, on a plain trunk. */
function oakFar() {
  const m = new Mesh();
  m.lathe([[0.12, 0], [0.068, 0.14], [0.056, 0.5], [0.03, 1.1]], { c: 'bark', tint: BARK, sides: 6, smooth: 'all' });
  for (const [x, y, z] of [[-0.25, 0.09, 0.92], [0.26, -0.05, 0.95], [-0.04, -0.25, 0.97], [0.09, 0.25, 1.0]]) tube(m, [[x * 0.08, y * 0.08, 0.42], [x, y, z]], [0.036, 0.016], { sides: 4, tint: BARK, cap: false });
  const crown = { centre: [0, 0, 0.98], z: [0.64, 1.62] };
  const leafy = { pal: PAL, crown, coreTint: '#5a7450', reach: 0.49, core: 0, fill: 0.86 };
  const masses = [
    [[-0.25, 0.09, 0.95], [0.2, 0.19, 0.17], 9],
    [[0.26, -0.05, 0.98], [0.19, 0.2, 0.17], 9],
    [[-0.04, -0.25, 1.0], [0.2, 0.18, 0.16], 8],
    [[0.09, 0.25, 1.03], [0.2, 0.19, 0.17], 8],
    [[-0.01, 0, 1.23], [0.3, 0.29, 0.23], 13],
    [[0.08, -0.05, 1.41], [0.2, 0.2, 0.15], 8],
  ];
  masses.forEach(([at, r, cards], i) => mass(m, { at, r, cards, size: 0.24, seed: 11 + i, ...leafy }));
  return m;
}

export const models = [
  { id: 'oak-far', title: 'Oak, far', category: 'trees', replaces: [], footprint: [2, 2], order: 11, notes: 'The oak of the background ring and its hedgerows: the same outline at about a third of the triangles.', build: oakFar },
  { id: 'oak', title: 'Oak', category: 'trees', replaces: ['oak'], footprint: [2, 2], order: 10, notes: 'A broad oak about 13 m tall: a stout, rooted bole forking into five limbs, a wide irregular dome of dark inner masses wrapped in cut-out leaf sprays, two outlying boughs below it.', build: oak },
];
