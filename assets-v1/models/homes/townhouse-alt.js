import { Mesh } from 'kit/mesh.js';
import { gableRoof, win, shrub } from 'kit/arch.js';
import { stoop, rail, bin, bed, lantern, flags, stack, entry, leanRoof, pot } from 'models/homes/_a.js';

function townhouseAlt() {
  const m = new Mesh();
  const W = 0.94, D = 1.12, Y0 = 0.1;
  const PZ = 0.09, F1 = 0.55, WT = 0.97, RISE = 0.55;
  const GZ = [PZ, WT + RISE];
  const WALL = 'wallSage';

  m.group({ at: [0, Y0, 0] }, () => {
    m.box(W + 0.04, D + 0.04, PZ + 0.015, { c: 'stoneDark', bevel: 0.012, open: 'b' });
    m.box(W, D, WT - PZ, { c: WALL, at: [0, 0, PZ], open: 'bt', gz: GZ });
    m.box(W + 0.02, D + 0.02, 0.026, { c: 'trimWhite', at: [0, 0, F1 - 0.026] });
    gableRoof(m, { w: W, d: D, rise: RISE, c: 'roofCharcoal', cWall: WALL, cBarge: 'trimWhite', cRidge: 'trimDark', at: [0, 0, WT], rows: 6, over: 0.075, overEnd: 0.065, gzWall: GZ });
    stack(m, { w: 0.13, d: 0.13, h: 0.3, c: 'plaster', cap: 'stoneDark', pots: 1, at: [0.2, 0.26, WT + RISE - 0.28] });
    // white corner boards frame the render
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) m.box(0.045, 0.045, WT - PZ - 0.055, { c: 'trimWhite', at: [sx * (W / 2 - 0.009), sy * (D / 2 - 0.009), PZ + 0.015], open: 'bt' });
    // solar panels on the east slope, a skylight on the west
    const PITCH = (Math.atan2(RISE, W / 2) * 180) / Math.PI;
    m.group({ at: [W / 4 + 0.01, -0.2, WT + RISE / 2 + 0.006], ry: PITCH }, () => {
      m.box(0.24, 0.4, 0.03, { c: 'metalLight' });
      for (const y of [-0.098, 0.098]) m.decal(0.21, 0.178, { c: 'glassDark', at: [0, y, 0.034] });
    });
    m.group({ at: [-W / 4, 0.12, WT + RISE / 2 + 0.006], ry: -PITCH }, () => {
      m.box(0.19, 0.17, 0.03, { c: 'trimDark' });
      m.decal(0.15, 0.13, { c: 'glassHome', at: [0, 0, 0.034] });
    });

    m.side('s', W, D, () => {
      // Door under a tiled canopy, up two steps.
      const DX = -0.25;
      entry(m, DX, PZ, 0.18, 0.32, { c: 'doorYellow' });
      stoop(m, DX, { w: 0.3, top: PZ, n: 2, run: 0.07, land: 0.12 });
      leanRoof(m, DX, PZ + 0.44, 0.3, { out: 0.13, drop: 0.055, c: 'roofCharcoal', rows: 2, th: 0.02, cFascia: 'trimWhite' });
      for (const s of [-1, 1]) m.bar([DX + s * 0.13, -0.004, PZ + 0.31], [DX + s * 0.13, -0.11, PZ + 0.375], 0.016, { c: 'trimWhite' });
      lantern(m, DX + 0.16, PZ + 0.22);

      // Canted bay; its flat roof is the balcony of the room above.
      const BX = 0.2, OUT = 0.14;
      const bay = (grow) => [[-0.22 - grow, 0.01], [-0.13 - grow * 0.6, -OUT - grow], [0.13 + grow * 0.6, -OUT - grow], [0.22 + grow, 0.01]];
      m.extrude(bay(0.018), PZ + 0.019, { c: 'stoneDark', at: [BX, 0, 0], capBottom: false });
      m.extrude(bay(0), F1 - PZ - 0.03, { c: WALL, at: [BX, 0, PZ], gz: GZ, capBottom: false, capTop: false });
      m.extrude(bay(0.03), 0.04, { c: 'trimWhite', at: [BX, 0, F1 - 0.036] });
      m.group({ at: [BX, -OUT, 0] }, () => win(m, 0, PZ + 0.12, 0.2, 0.25, { mull: [1, 1] }));
      for (const s of [-1, 1]) m.group({ at: [BX + s * 0.175, -OUT / 2, 0], rz: s * 57.3 }, () => win(m, 0, PZ + 0.12, 0.1, 0.25, { mull: [0, 1] }));
      const R = [[BX - 0.24, -0.005, F1 + 0.004], [BX - 0.145, -OUT - 0.02, F1 + 0.004], [BX + 0.145, -OUT - 0.02, F1 + 0.004], [BX + 0.24, -0.005, F1 + 0.004]];
      rail(m, R[0], R[1], { h: 0.105, n: 1, low: 0.02 });
      rail(m, R[1], R[2], { h: 0.105, n: 2, low: 0.02 });
      rail(m, R[2], R[3], { h: 0.105, n: 1, low: 0.02 });
      m.box(0.2, 0.04, 0.035, { c: 'terracottaPot', at: [BX, -OUT - 0.02, F1 + 0.045] });
      for (const [i, c] of ['flowerPink', 'leaf', 'flowerWhite', 'flowerPink'].entries()) {
        m.blob(0.026, { c, detail: 0, jitter: 0.15, seed: i + 2, at: [BX - 0.072 + i * 0.048, -OUT - 0.02, F1 + 0.09], s: [1.1, 1, 0.85] });
      }
      win(m, BX, F1 + 0.008, 0.25, 0.34, { mull: [1, 2], sill: null, lintel: 'trimWhite' });

      win(m, DX, F1 + 0.12, 0.17, 0.2, { shutters: 'shutterGreen', box: { c: 'woodDark', plants: ['flowerPink', 'leaf', 'flowerPink'] } });
      win(m, 0, WT + 0.13, 0.15, 0.18, { mull: [1, 1] });
    });
    m.side('e', W, D, () => {
      win(m, -0.27, PZ + 0.16, 0.17, 0.2);
      win(m, 0.24, PZ + 0.16, 0.17, 0.2);
      win(m, -0.27, F1 + 0.12, 0.17, 0.2, { shutters: 'shutterGreen' });
      win(m, 0.24, F1 + 0.12, 0.17, 0.2, { shutters: 'shutterGreen' });
    });
    m.side('w', W, D, () => {
      win(m, 0.2, PZ + 0.16, 0.17, 0.2);
      win(m, -0.2, F1 + 0.12, 0.17, 0.2, { shutters: 'shutterGreen' });
      win(m, 0.2, F1 + 0.12, 0.17, 0.2, { shutters: 'shutterGreen' });
      // meter box and a side tap
      m.box(0.07, 0.025, 0.09, { c: 'greyLight', at: [-0.36, -0.0125, PZ + 0.1] });
    });
    m.side('n', W, D, () => {
      // patio doors
      win(m, -0.17, PZ + 0.012, 0.32, 0.33, { mull: [1, 0], sill: null, lintel: 'trimWhite' });
      win(m, 0.26, PZ + 0.18, 0.15, 0.17, { mull: [1, 0] });
      win(m, -0.17, F1 + 0.12, 0.18, 0.2);
      win(m, 0.26, F1 + 0.12, 0.15, 0.2, { mull: [0, 1] });
      win(m, 0, WT + 0.13, 0.15, 0.18, { mull: [1, 1] });
    });
  });

  // Patio behind: a parasol table with two stools.
  m.box(0.74, 0.28, 0.03, { c: 'walkway', at: [0.08, 0.81, 0], open: 'b', g: [0.6, 1] });
  m.group({ at: [0.2, 0.81, 0.03] }, () => {
    m.cyl(0.07, 0.014, { c: 'woodLight', sides: 8, at: [0, 0, 0.075] });
    m.cyl(0.007, 0.31, { c: 'metalLight', sides: 4 });
    m.cone(0.17, 0.07, { c: 'awnYellow', sides: 8, at: [0, 0, 0.26], smooth: false, g: [0.3, 1] });
    for (const [x, y] of [[-0.11, 0.03], [0.1, -0.05]]) m.cyl(0.028, 0.05, { c: 'woodMid', sides: 6, at: [x, y, 0] });
  });
  pot(m, { at: [-0.22, 0.88, 0.03], plant: 'leafLime', seed: 4 });
  bin(m, { at: [-0.6, 0.5, 0.02], rz: -90, c: 'greyDark', lid: 'metalGreen' });

  // Front yard: clipped hedges either side of a flagged path, a bay tree by the steps.
  const DXW = -0.25;
  flags(m, DXW, -0.985, -0.67, { w: 0.19, n: 3 });
  m.box(0.3, 0.09, 0.13, { c: 'hedge', at: [-0.555, -0.915, 0], bevel: 0.025, open: 'b' });
  m.box(0.8, 0.09, 0.13, { c: 'hedge', at: [0.305, -0.915, 0], bevel: 0.025, open: 'b' });
  pot(m, { at: [-0.02, -0.6, 0.02], r: 0.04, h: 0.06, c: 'greyDark', plant: null });
  m.cyl(0.008, 0.12, { c: 'trunk', sides: 4, at: [-0.02, -0.6, 0.07] });
  m.blob(0.062, { c: 'leafDark', detail: 1, seed: 7, jitter: 0.06, at: [-0.02, -0.6, 0.23] });
  bed(m, { w: 0.34, d: 0.1, at: [0.42, -0.76, 0], plants: ['flowerPurple', 'leaf', 'flowerWhite', 'flowerPurple'], n: 4, seed: 5 });
  shrub(m, { r: 0.075, c: 'hedgeDark', n: 2, seed: 3, at: [-0.59, -0.66, 0.015] });
  return m;
}

export const models = [
  {
    id: 'townhouse-alt',
    title: 'Townhouse (rendered)',
    category: 'homes',
    replaces: ['townhouse-alt'],
    footprint: [3, 4],
    order: 21,
    notes: 'Gable-fronted town house in sage render with a charcoal roof: a canted bay whose roof is an iron-railed balcony with a flower trough, a yellow door under a tiled canopy, clipped hedges and a bay tree in front, a parasol table on the patio behind.',
    build: townhouseAlt,
  },
];
