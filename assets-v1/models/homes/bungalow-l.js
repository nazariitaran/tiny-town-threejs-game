import { Mesh } from 'kit/mesh.js';
import { gableRoof, win, shrub } from 'kit/arch.js';
import { bed, bench, lantern, flags, stack, entry, pot, roundel } from 'models/homes/_a.js';

// A slim cypress: a soft cone standing on the ground.
function cypress(m, at, h = 0.44, r = 0.062) {
  m.lathe([[r * 0.7, 0], [r, h * 0.22], [r * 0.72, h * 0.62], [0, h]], { c: 'pineDark', sides: 7, smooth: 'all', at, capBottom: false });
}

function bungalowL() {
  const m = new Mesh();
  const PZ = 0.05, WT = 0.54, RISE = 0.31;
  const W1 = 1.68, D1 = 0.66, Y1 = 0.47;
  const W2 = 0.66, D2 = 0.76, X2 = 0.45, Y2 = -0.22;
  const WALL = 'wallOchre', SHUT = 'shutterBlue';
  const GZ = [PZ, WT + RISE];
  const roof = { c: 'roofBrown', cWall: WALL, cBarge: 'trimCream', cRidge: 'woodDark', gzWall: GZ, over: 0.07, overEnd: 0.06 };
  const shuttered = (x, w = 0.19, o = {}) => win(m, x, PZ + 0.15, w, 0.2, { frame: 'trimCream', sill: 'stone', shutters: SHUT, ...o });

  // Long wing across the back of the lot.
  m.group({ at: [0, Y1, 0] }, () => {
    m.box(W1 + 0.04, D1 + 0.04, PZ + 0.02, { c: 'stone', bevel: 0.012, open: 'b' });
    m.box(W1, D1, WT - PZ, { c: WALL, at: [0, 0, PZ], open: 'bt', gz: GZ });
    gableRoof(m, { ...roof, w: D1, d: W1, rise: RISE, at: [0, 0, WT], rz: 90, rows: 5 });
    stack(m, { w: 0.14, d: 0.14, h: 0.3, c: WALL, pots: 1, at: [-0.46, 0, WT + RISE - 0.14] });
    m.side('s', W1, D1, () => {
      entry(m, -0.08, PZ, 0.18, 0.31, { c: SHUT, frame: 'trimCream', step: 'stone' });
      lantern(m, -0.24, PZ + 0.22);
      shuttered(-0.54, 0.2);
    });
    m.side('w', W1, D1, () => {
      shuttered(0);
      roundel(m, 0, WT + 0.1, 0.04, { frame: 'trimCream' });
    });
    m.side('e', W1, D1, () => {
      shuttered(0.02);
    });
    m.side('n', W1, D1, () => {
      entry(m, 0.5, PZ, 0.17, 0.3, { c: 'doorWood', frame: 'trimCream', light: null, step: 'stone' });
      shuttered(-0.5);
      shuttered(0);
      // log store against the wall
      m.box(0.3, 0.09, 0.13, { c: 'trunk', at: [-0.2, -0.05, 0], open: 'b', g: [0.2, 0.9] });
      m.box(0.34, 0.12, 0.016, { c: 'roofBrown', at: [-0.2, -0.06, 0.135], rx: 8 });
      for (let i = 0; i < 5; i++) m.cyl(0.022, 0.004, { c: 'woodLight', sides: 6, at: [-0.31 + i * 0.055, -0.095, 0.045 + (i % 2) * 0.046], rx: 90, capBottom: false });
    });
  });

  // Short wing running forward to the street, its gable on the front.
  m.group({ at: [X2, Y2, 0] }, () => {
    m.box(W2 + 0.04, D2 + 0.04, PZ + 0.024, { c: 'stone', bevel: 0.012, open: 'b' });
    m.box(W2, D2, WT - PZ, { c: WALL, at: [0, 0, PZ], open: 'bt', gz: GZ });
    gableRoof(m, { ...roof, w: W2, d: 1.0, rise: RISE - 0.012, at: [0, -D2 / 2 + 0.5, WT], rows: 5 });
    m.side('s', W2, D2, () => {
      shuttered(0, 0.26, { mull: [2, 1], box: { c: 'terracottaPot', plants: ['flowerPurple', 'leafOlive', 'flowerPink', 'flowerPurple'] } });
      roundel(m, 0, WT + 0.11, 0.042, { frame: 'trimCream' });
    });
    m.side('e', W2, D2, () => {
      shuttered(-0.14);
      win(m, 0.2, PZ + 0.19, 0.13, 0.15, { frame: 'trimCream', sill: 'stone', mull: [0, 1] });
    });
    m.side('w', W2, D2, () => {
      win(m, 0.08, PZ + 0.03, 0.26, 0.32, { frame: 'trimCream', sill: null, mull: [1, 1] });
    });
  });

  // Courtyard in the angle: paving, a vine-covered pergola with a bench, pots and a little fountain.
  m.box(0.98, 0.52, 0.03, { c: 'walkway', at: [-0.36, -0.105, 0], open: 'b', g: [0.6, 1] });
  const PX0 = -0.8, PX1 = -0.3, PYF = -0.3, PYW = 0.13, PH = 0.42;
  for (const x of [PX0, PX1]) m.box(0.032, 0.032, PH, { c: 'woodDark', at: [x, PYF, 0.03], open: 'b' });
  m.bar([PX0 - 0.05, PYF, PH + 0.03], [PX1 + 0.05, PYF, PH + 0.03], 0.026, { c: 'woodDark', d: 0.032 });
  for (let i = 0; i < 5; i++) {
    const x = PX0 + 0.02 + (i * (PX1 - PX0 - 0.04)) / 4;
    m.bar([x, PYW, PH + 0.056], [x, PYF - 0.06, PH + 0.056], 0.018, { c: 'woodMid', d: 0.022 });
  }
  m.blob(0.13, { c: 'leafDark', detail: 1, jitter: 0.22, seed: 5, at: [-0.66, -0.02, PH + 0.105], s: [1.25, 1.05, 0.62] });
  const clumps = [[-0.44, -0.2, 'leaf', 0.085], [-0.36, 0.04, 'leafDark', 0.075], [-0.75, -0.27, 'leaf', 0.07], [-0.55, -0.31, 'flowerPurple', 0.05], [-0.31, -0.3, 'flowerPurple', 0.045]];
  clumps.forEach(([x, y, c, r], i) => m.blob(r, { c, detail: 0, jitter: 0.22, seed: i + 3, at: [x, y, PH + (c === 'flowerPurple' ? 0.03 : 0.095)], s: c === 'flowerPurple' ? [0.8, 0.8, 1.2] : [1.1, 1, 0.72] }));
  bench(m, { at: [-0.55, 0.06, 0.03], w: 0.24, c: 'woodMid', leg: 'woodDark', rz: 180 });
  pot(m, { at: [0.03, 0.05, 0.03], r: 0.04, h: 0.055, plant: 'leafDark', pr: 0.055, seed: 6, tall: 1.2 });
  m.blob(0.016, { c: 'flowerYellow', detail: 0, seed: 4, at: [0.0, 0.01, 0.15] });
  m.blob(0.016, { c: 'flowerYellow', detail: 0, seed: 5, at: [0.07, 0.04, 0.12] });
  pot(m, { at: [-0.78, -0.37, 0.03], r: 0.034, h: 0.045, plant: 'flowerRed', pr: 0.036, seed: 9, detail: 0 });

  m.group({ at: [-0.52, -0.7, 0] }, () => {
    m.cyl(0.115, 0.075, { c: 'stone', sides: 9, capBottom: false });
    m.cyl(0.09, 0.004, { c: 'waterPool', sides: 9, at: [0, 0, 0.074], capBottom: false });
    m.cyl(0.02, 0.14, { c: 'stone', sides: 6, capBottom: false });
    m.cyl(0.04, 0.014, { c: 'stone', sides: 8, at: [0, 0, 0.14], r2: 0.05 });
    m.cyl(0.036, 0.003, { c: 'waterPool', sides: 8, at: [0, 0, 0.1545], capBottom: false });
  });

  // Street side: flags to the door, lavender under the gable window, cypresses.
  flags(m, -0.08, -0.985, -0.38, { w: 0.19, n: 4 });
  bed(m, { w: 0.56, d: 0.1, at: [X2, -0.69, 0], plants: ['flowerPurple', 'leafOlive', 'flowerPurple', 'flowerPurple', 'leafOlive'], n: 5, seed: 4, r: 0.038 });
  cypress(m, [-0.89, -0.42, 0], 0.5);
  cypress(m, [-0.89, -0.14, 0], 0.42, 0.055);
  cypress(m, [0.89, -0.78, 0], 0.46);
  shrub(m, { r: 0.085, c: 'leafOlive', n: 1, seed: 7, at: [-0.84, -0.86, 0.015] });
  return m;
}

export const models = [
  {
    id: 'bungalow-l',
    title: 'Bungalow (L-plan)',
    category: 'homes',
    replaces: ['bungalow-l'],
    footprint: [4, 4],
    order: 31,
    notes: 'L-shaped single storey in ochre render under low brown roofs, blue shutters and door; the angle holds a paved courtyard with a vine-covered pergola, a bench, a potted lemon tree and a small fountain; lavender, cypresses and a log store round it.',
    build: bungalowL,
  },
];
