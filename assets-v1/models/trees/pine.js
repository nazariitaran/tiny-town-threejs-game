import { Mesh } from 'kit/mesh.js';
import { limb, boughTier } from 'models/trees/_lib.js';

function pine() {
  const m = new Mesh();
  limb(m, [[0, 0, 0], [0, 0, 0.07], [0, 0, 0.5]], [0.078, 0.052, 0.04], { c: 'trunkDark', sides: 6, gz: [0, 0.4] });
  // Fallen needles under the tree.
  m.lathe([[0.18, 0], [0.15, 0.027], [0, 0.033]], { c: 'mulch', sides: 7, smooth: 'all', g: [0.5, 1], s: [1, 0.9, 1], rz: 20 });

  const tiers = [
    // [rim height, tier height, reach, tips, swatch]
    [0.3, 0.4, 0.236, 9, 'pineDark'],
    [0.54, 0.38, 0.21, 8, 'pine'],
    [0.78, 0.36, 0.182, 8, 'pine'],
    [1.01, 0.34, 0.152, 7, 'pine'],
    [1.23, 0.31, 0.12, 6, 'pine'],
    [1.43, 0.27, 0.086, 5, 'pine'],
  ];
  tiers.forEach(([z, h, r, n, c], i) => boughTier(m, { z, h, r, n, c, rTop: 0.025, seed: 5 + i * 3, phase: i * 0.37, droop: 0.035 + r * 0.14, belly: 0.56, g: [1, 0] }));
  m.cone(0.05, 0.22, { c: 'pine', sides: 5, at: [0, 0, 1.58], smooth: 'all', g: [0.5, 1] });
  return m;
}

export const models = [
  {
    id: 'pine',
    title: 'Pine',
    category: 'trees',
    replaces: ['pine'],
    footprint: [1, 1],
    order: 20,
    notes: 'A tall conifer: six tiers of drooping boughs with ragged tips on a straight dark trunk, over a patch of fallen needles. Authored at its full 1.8 height, so it needs no vertical stretch in the game.',
    build: pine,
  },
];
