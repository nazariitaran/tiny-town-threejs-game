import { Mesh } from 'kit/mesh.js';
import { puff, grassBlade } from 'models/plants/_lib.js';

const ROCK = { c: 'concrete', uv: { scale: 0.6 } };

/** A few blades of grass from one point: [x, y], bearing of the clump, seed-like spread. */
function clump(m, x, y, dir, h) {
  [[0, 1, 0.35, '#c9d6a6'], [38, 0.78, 0.6, '#a9c090'], [-44, 0.66, 0.7, '#bccd9c']].forEach(([da, k, lean, tint]) => {
    grassBlade(m, { at: [x, y, 0.015], h: h * k, w: 0.0042, dir: dir + da, lean, tint });
  });
}

function rocks() {
  const m = new Mesh();
  // Three weathered boulders, half sunk in the ground.
  m.blob(0.105, { ...ROCK, tint: '#aca69a', detail: 1, seed: 7, jitter: 0.2, at: [-0.035, 0.03, 0.06], s: [1.2, 0.95, 0.82], rz: 25 });
  m.blob(0.076, { ...ROCK, tint: '#989287', detail: 1, seed: 4, jitter: 0.2, at: [0.088, -0.03, 0.038], s: [1.15, 0.9, 0.8], rz: 60 });
  puff(m, 0.045, { ...ROCK, tint: '#a39d91', seed: 12, jitter: 0.16, at: [-0.03, -0.105, 0.026], s: [1.25, 0.9, 0.7], rz: 10 });
  // Moss on the shaded shoulder of the big one, grass in the lee of the stones.
  puff(m, 0.075, { c: 'leaves', tint: '#5f6b42', uv: { scale: 0.3 }, seed: 5, jitter: 0.22, at: [-0.075, 0.05, 0.103], s: [1.25, 0.95, 0.4], rz: 40 });
  clump(m, 0.035, -0.105, -60, 0.075);
  clump(m, -0.155, -0.04, 200, 0.065);
  clump(m, 0.155, 0.03, 30, 0.06);
  clump(m, 0.02, 0.125, 95, 0.065);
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
    notes: 'Three weathered boulders half sunk in the ground, the largest about 1.9 m long with a cushion of moss on its shoulder, and grass growing in their lee.',
    build: rocks,
  },
];
