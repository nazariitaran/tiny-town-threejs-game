import { Mesh } from 'kit/mesh.js';
import { hipRoof } from 'kit/arch.js';
import { body, slabs, garageDoor, lantern, bed, hedge, bin, downpipe, winLite, doorB, gable, stack, dormer, hipEnd, post, flecks, ivy } from 'models/homes/_b.js';

const TRIM = 'trimCream';
const win = (m, x, z, w, h, o = {}) => winLite(m, x, z, w, h, { frame: TRIM, sill: 'stone', lintel: 'stone', ...o });

function greenhouse(m, { at, w = 0.36, d = 0.26, h = 0.15, rise = 0.09 }) {
  m.group({ at }, () => {
    m.box(w + 0.024, d + 0.024, 0.045, { c: 'wallBrickDark', open: 'b' });
    m.box(w, d, h, { c: 'glassTint', at: [0, 0, 0.03], open: 'bt' });
    m.sweep([[-d / 2, 0], [d / 2, 0], [0, rise]], w, { c: 'glassTint', at: [0, 0, h + 0.03], rz: 90, g: [0.3, 1] });
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) m.box(0.016, 0.016, h, { c: 'woodWhite', at: [sx * w / 2, sy * d / 2, 0.03], open: 'bt' });
    for (const sy of [-1, 1]) m.box(w + 0.02, 0.018, 0.016, { c: 'woodWhite', at: [0, sy * d / 2, h + 0.022] });
    m.box(w + 0.02, 0.018, 0.016, { c: 'woodWhite', at: [0, 0, h + 0.03 + rise - 0.008] });
    for (const sx of [-1, 1]) m.box(0.014, 0.014, h, { c: 'woodWhite', at: [sx * 0.06, -d / 2, 0.03], open: 'bt' });
  });
}

function suburbanD() {
  const m = new Mesh();
  const P = 0.06, S = 0.46, WALL = 'wallBrickDark', ROOF = 'roofCharcoal', BASE = 'stoneDark';
  const MW = 0.9, MD = 0.88, MX = -0.42, MY = 0.24, MH = 2 * S, RISE = 0.46;
  const GW = 0.86, GD = 0.82, GX = MX + MW / 2 + GW / 2 - 0.02, GY = 0.07, GH = 0.46;

  // Two-storey brick block under a hipped roof.
  m.group({ at: [MX, MY, 0] }, () => {
    body(m, { w: MW, d: MD, h: MH, c: WALL, P, base: BASE });
    m.box(MW + 0.024, MD + 0.024, 0.03, { c: 'stone', at: [0, 0, P + S - 0.015] });
    hipRoof(m, { w: MW, d: MD, rise: RISE, c: ROOF, over: 0.07, rows: 5, at: [0, 0, P + MH], cFascia: TRIM });
    // weathervane
    m.group({ at: [0, 0, P + MH + RISE - 0.01] }, () => {
      m.cyl(0.03, 0.03, { c: 'metalDark', sides: 4, r2: 0.012 });
      m.cyl(0.006, 0.15, { c: 'metalBlack', sides: 3 });
      m.box(0.13, 0.008, 0.01, { c: 'metalBlack', at: [0, 0, 0.11], rz: 25 });
      m.box(0.04, 0.008, 0.04, { c: 'brass', at: [-0.05, 0, 0.095], rz: 25 });
    });
    stack(m, { w: 0.13, d: 0.16, h: 0.44, c: WALL, at: [-0.24, 0.12, P + MH + 0.14], pots: 2 });
    dormer(m, { w: 0.25, h: 0.15, depth: 0.24, rise: 0.09, c: TRIM, roof: ROOF, trim: TRIM, at: [0, -0.31, P + MH + 0.17], winOpts: { frame: TRIM, sill: null, flat: true } });

    m.side('s', MW, MD, () => {
      doorB(m, 0, P + 0.012, 0.17, 0.31, { c: 'doorYellow', frame: TRIM });
      // Porch: brick piers, cream posts, a little gabled roof and a lantern hanging in it.
      m.box(0.46, 0.25, P + 0.014, { c: BASE, at: [0, -0.125, 0], open: 'b' });
      m.box(0.3, 0.08, 0.04, { c: BASE, at: [0, -0.28, 0], open: 'b' });
      for (const s of [-1, 1]) {
        m.box(0.075, 0.075, 0.15, { c: WALL, at: [s * 0.185, -0.205, P + 0.014], open: 'b' });
        m.box(0.09, 0.09, 0.016, { c: 'stone', at: [s * 0.185, -0.205, P + 0.16] });
        post(m, s * 0.185, -0.205, P + 0.176, P + 0.385, { c: TRIM, w: 0.034, cap: false });
      }
      m.box(0.44, 0.04, 0.035, { c: TRIM, at: [0, -0.205, P + 0.375] });
      gable(m, { w: 0.44, d: 0.27, rise: 0.14, c: ROOF, cWall: TRIM, cBarge: TRIM, at: [0, -0.125, P + 0.41], rows: 2, over: 0.04, overEnd: 0.03 });
      m.box(0.006, 0.006, 0.04, { c: 'metalBlack', at: [0, -0.215, P + 0.335], open: 'bt' });
      m.box(0.04, 0.04, 0.055, { c: 'lampGlass', at: [0, -0.215, P + 0.28], open: 'b' });
      m.cone(0.036, 0.022, { c: 'metalBlack', sides: 4, at: [0, -0.215, P + 0.335] });
      m.box(0.11, 0.07, 0.006, { c: 'carpetOrange', at: [0, -0.07, P + 0.014] });
      for (const x of [-0.31, 0.31]) win(m, x, P + 0.14, 0.17, 0.24, {});
      for (const x of [-0.24, 0.24]) win(m, x, P + S + 0.13, 0.19, 0.24, { flat: true });
      flecks(m, MW, P + S + 0.05, P + MH - 0.04, { n: 5, seed: 2 });
      ivy(m, -0.39, P + 0.1, P + MH - 0.12, { n: 5, seed: 3, spread: 0.045 });
    });
    m.side('w', MW, MD, () => {
      win(m, 0, P + 0.14, 0.28, 0.24, { mull: [2, 1], flat: true });
      for (const x of [-0.2, 0.2]) win(m, x, P + S + 0.13, 0.17, 0.24, { flat: true });
      downpipe(m, -MD / 2 + 0.05, P + MH - 0.02, { c: 'metalDark' });
      flecks(m, MW, P + 0.06, P + MH - 0.04, { n: 7, seed: 5 });
      ivy(m, 0.4, P + 0.08, P + S + 0.2, { n: 3, seed: 6 });
    });
    m.side('n', MW, MD, () => {
      win(m, 0.18, P + 0.14, 0.26, 0.24, { mull: [2, 1], flat: true });
      for (const x of [-0.22, 0.22]) win(m, x, P + S + 0.13, 0.17, 0.24, { flat: true });
      flecks(m, MW, P + 0.06, P + MH - 0.04, { n: 7, seed: 8 });
      // wood pile
      m.box(0.24, 0.07, 0.11, { c: 'woodDark', at: [-0.25, -0.035, 0.02], open: 'b' });
      for (let i = 0; i < 8; i++) m.panel(0.04, 0.036, { c: 'woodLight', at: [-0.34 + (i % 4) * 0.06 + (i > 3 ? 0.02 : 0), -0.074, 0.035 + (i > 3 ? 0.05 : 0)], g: [0.3, 1] });
    });
    m.side('e', MW, MD, () => {
      win(m, 0.2, P + S + 0.13, 0.17, 0.24, { flat: true });
    });
  });

  // Double garage with a hipped roof running into the house wall.
  m.group({ at: [GX, GY, 0] }, () => {
    body(m, { w: GW, d: GD, h: GH, c: WALL, P, base: BASE, notch: { x: 0, w: 0.67 } });
    hipEnd(m, { x0: -GW / 2, x1: GW / 2 + 0.06, d: GD, rise: 0.34, c: ROOF, rows: 4, at: [0, 0, P + GH], cFascia: TRIM });
    m.side('s', GW, GD, () => {
      garageDoor(m, 0, 0.028, 0.62, 0.3, { rows: 4, lights: 6, frame: TRIM });
      m.box(0.72, 0.022, 0.03, { c: 'stone', at: [0, -0.011, 0.355] });
      lantern(m, 0.385, 0.27);
      lantern(m, -0.385, 0.27);
    });
    m.side('e', GW, GD, () => {
      for (const x of [-0.2, 0.2]) win(m, x, P + 0.17, 0.18, 0.19, { flat: true, mull: [1, 0] });
      flecks(m, GW, P + 0.04, P + GH - 0.04, { n: 6, seed: 4 });
    });
    m.side('n', GW, GD, () => {
      doorB(m, 0.24, P + 0.012, 0.15, 0.3, { c: 'doorWood', frame: TRIM, light: null, step: BASE, stepH: 0.05 });
      win(m, -0.14, P + 0.17, 0.2, 0.19, { flat: true });
    });
  });

  // Front yard: tarmac drive with a kerb, a flagged path between clipped hedges and two cones.
  const yd = GY - GD / 2 - 0.012;
  slabs(m, GX, -0.96, yd, 0.64, { c: 'cobble', n: 3, cols: 2, gap: 0.01 });
  for (const s of [-1, 1]) m.box(0.03, yd + 0.96, 0.038, { c: 'stoneDark', at: [GX + s * 0.34, (yd - 0.96) / 2, 0], open: 'b' });
  for (let i = 0; i < 3; i++) m.box(0.19, 0.125, 0.032, { c: 'walkwayStone', at: [MX, -0.895 + i * 0.137, 0], open: 'b', g: [0.5, 1] });
  for (const s of [-1, 1]) {
    hedge(m, { at: [MX + s * 0.31, -0.88, 0], w: 0.3, d: 0.11, h: 0.11, c: 'hedgeDark' });
    m.cone(0.065, 0.24, { c: 'pine', sides: 7, at: [MX + s * 0.135, -0.88, 0.03] });
    m.cyl(0.05, 0.045, { c: 'terracottaPot', sides: 7, r2: 0.058, at: [MX + s * 0.135, -0.88, 0], capBottom: false });
    bed(m, { at: [MX + s * 0.31, MY - MD / 2 - 0.075, 0], w: 0.24, d: 0.09, n: 3, flowers: ['flowerWhite', 'flowerPurple'], leaf: 'leafDark', seed: s + 2 });
  }
  bin(m, { at: [GX + 0.39, GY - GD / 2 - 0.085, 0], rz: 0, c: 'metalDark', lid: 'metalDark' });

  // Back: a greenhouse behind the garage and a bench under the windows.
  greenhouse(m, { at: [GX + 0.14, 0.76, 0] });
  m.group({ at: [MX - 0.12, 0.84, 0] }, () => {
    m.box(0.22, 0.07, 0.014, { c: 'woodMid', at: [0, 0, 0.05] });
    m.box(0.22, 0.014, 0.07, { c: 'woodMid', at: [0, 0.035, 0.064] });
    for (const s of [-1, 1]) m.box(0.016, 0.07, 0.05, { c: 'metalBlack', at: [s * 0.09, 0, 0], open: 'b' });
  });
  return m;
}

export const models = [
  {
    id: 'garage-house-u',
    title: 'Suburban D',
    category: 'homes',
    replaces: ['garage-house-u'],
    footprint: [4, 4],
    order: 53,
    notes: 'Dark-brick house with stone bands and lintels under hipped charcoal roofs: a double garage, a gabled porch on brick piers with a hanging lantern, a dormer and a tall stack. Tarmac drive, clipped hedges and potted cones in front; a greenhouse, a wood pile and a bench behind.',
    build: suburbanD,
  },
];
