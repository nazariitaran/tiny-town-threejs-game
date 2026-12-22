import { Mesh } from 'kit/mesh.js';
import { puff } from 'models/plants/_lib.js';

function bush() {
  const m = new Mesh();
  const centre = [0, 0, 0.04];
  const o = { centre, gz: [0.02, 0.3], jitter: 0.09 };
  const C = [0.0, 0.015, 0.105], R = 0.15, TALL = 1.22;
  m.blob(R, { c: 'hedge', detail: 1, seed: 4, at: C, s: [1, 1, TALL], ...o });
  m.blob(0.125, { c: 'hedge', detail: 1, seed: 7, at: [0.105, -0.065, 0.055], rz: 40, ...o });
  puff(m, 0.112, { c: 'hedgeDark', seed: 11, at: [-0.12, -0.02, 0.05], rz: 110, ...o, jitter: 0.1 });
  m.blob(0.09, { c: 'hedgeDark', detail: 0, seed: 6, at: [0.03, 0.14, 0.045], rz: 70, ...o });

  // Blossoms pressed into the leaves of the main dome: [bearing, elevation, swatch].
  const blossoms = [[-95, 42, 'flowerPink'], [-150, 66, 'flowerWhite'], [-20, 60, 'flowerPink'], [50, 36, 'flowerPink'], [140, 50, 'flowerWhite'], [100, 74, 'flowerPink']];
  for (const [az, el, c] of blossoms) {
    const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180;
    const d = [Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)];
    m.group({ at: [C[0] + d[0] * R * 0.98, C[1] + d[1] * R * 0.98, C[2] + d[2] * R * TALL * 0.98], rz: az, ry: 90 - el * 1.1 }, () => {
      m.sphere(0.027, { c, seg: 5, rings: 2, s: [1, 1, 0.6] });
    });
  }
  // One more on the side clump.
  m.sphere(0.024, { c: 'flowerPink', seg: 5, rings: 2, at: [0.15, -0.11, 0.14], s: [1, 1, 0.7], rz: 20 });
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
    notes: 'A round garden bush of soft clumps, shaded as one volume, in bloom with pink and white blossoms.',
    build: bush,
  },
];
