import { Mesh } from 'kit/mesh.js';
import { puff, grassBlade } from 'models/plants/_lib.js';

function rocks() {
  const m = new Mesh();
  m.blob(0.115, { c: 'rock', detail: 1, flat: true, seed: 7, jitter: 0.2, at: [-0.035, 0.03, 0.055], s: [1.15, 0.95, 0.85], rz: 25 });
  puff(m, 0.082, { c: 'rockDark', flat: true, seed: 4, jitter: 0.24, at: [0.1, -0.035, 0.035], s: [1.1, 0.9, 0.8], rz: 60 });
  m.blob(0.05, { c: 'rock', detail: 0, flat: true, seed: 12, jitter: 0.2, at: [-0.02, -0.105, 0.022], s: [1.2, 0.9, 0.75], rz: 10, g: [0.3, 1] });
  // Moss creeping over the shaded shoulder of the big boulder.
  puff(m, 0.078, { c: 'moss', seed: 5, jitter: 0.16, at: [-0.07, 0.04, 0.112], s: [1.2, 1, 0.45], rz: 40 });
  for (const [x, y, h, dir, lean] of [[0.045, -0.12, 0.075, -70, 0.3], [0.065, -0.115, 0.055, -30, 0.6], [-0.15, -0.03, 0.06, 200, 0.5]]) grassBlade(m, { at: [x, y, 0], h, w: 0.012, dir, lean });
  return m;
}

export const models = [
  {
    id: 'decor-rocks',
    title: 'Rocks',
    category: 'plants',
    replaces: ['decor-rocks'],
    footprint: [1, 1],
    order: 40,
    notes: 'Three faceted boulders for the edge of the world, the largest with a cushion of moss on its shoulder and grass at its foot.',
    build: rocks,
  },
];
