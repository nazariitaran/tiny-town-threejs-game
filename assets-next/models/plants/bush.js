import { Mesh } from 'kit/mesh.js';
import { tube, mass } from 'models/trees/_lib.js';

const PAL = { light: '#ffffff', dark: '#93a888' };

function bush() {
  const m = new Mesh();
  // A few woody stems from one stool.
  for (const [x, y, z, r] of [[-0.05, 0.03, 0.12, 0.009], [0.045, -0.03, 0.1, 0.008]]) {
    tube(m, [[x * 0.25, y * 0.25, 0], [x, y, z]], [r, r * 0.5], { sides: 3, tint: '#b0a090', cap: false });
  }
  const crown = { centre: [0, 0, 0.06], z: [0.03, 0.26] };
  const o = { crown, pal: PAL, cell: 3, coreTint: '#4c6646', core: 'puff', fill: 0.8, low: -0.6, tilt: 0.32, lift: 0.1, sink: 0.1, reach: 0.243 };
  // The flowering dome and two lower shoulders that run into it.
  mass(m, { ...o, at: [-0.01, 0.015, 0.12], r: [0.14, 0.13, 0.115], cards: 30, size: 0.092, seed: 3 });
  mass(m, { ...o, at: [0.08, -0.06, 0.08], r: [0.1, 0.095, 0.075], cards: 12, size: 0.085, seed: 5 });
  mass(m, { ...o, at: [-0.09, -0.04, 0.07], r: [0.085, 0.085, 0.065], cards: 8, size: 0.085, seed: 8 });
  return m;
}

export const models = [
  {
    id: 'bush',
    title: 'Bush',
    category: 'plants',
    replaces: ['bush'],
    footprint: [1, 1],
    order: 10,
    notes: 'A garden shrub about 1.8 m tall, in flower: a dome and two lower shoulders of pink-flowered sprays over dark inner masses, on woody stems.',
    build: bush,
  },
];
