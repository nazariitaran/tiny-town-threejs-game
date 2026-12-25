import { Mesh } from 'kit/mesh.js';
import { gableRoof, win, shrub } from 'kit/arch.js';
import { boards, stoop, balustrade, bed, bench, lantern, flags, entry, leanRoof, mailbox, bin } from 'models/homes/_a.js';

function familyHome() {
  const m = new Mesh();
  const W = 1.3, D = 0.92, Y0 = 0.16;
  const PZ = 0.09, F1 = 0.56, WT = 1.0, RISE = 0.42;
  const B = D / 2;
  const WALL = 'wallSky', ROOF = 'roofSlate', GABLE = 'wallWhite';
  const N = 11;

  m.group({ at: [0, Y0, 0] }, () => {
    m.box(W + 0.04, D + 0.04, PZ, { c: 'stone', bevel: 0.012, open: 'b' });
    boards(m, W, D, WT - PZ, { c: WALL, n: N, at: [0, 0, PZ] });
    for (const [sx, sy] of [[-1, -1], [-1, 1], [1, 1]]) m.box(0.045, 0.045, WT - PZ - 0.05, { c: 'trimWhite', at: [sx * (W / 2 - 0.01), sy * (B - 0.01), PZ], open: 'bt' });
    gableRoof(m, { w: D, d: W, rise: RISE, c: ROOF, cWall: GABLE, cBarge: 'trimWhite', cRidge: 'roofCharcoal', at: [0, 0, WT], rz: 90, rows: 5, over: 0.075, overEnd: 0.06 });

    m.side('s', W, D, () => {
      // Two-storey gabled bay on the right with the attic window in its peak.
      const BX = 0.34, BW = 0.58, BD = 0.14;
      m.box(BW + 0.04, BD + 0.04, PZ, { c: 'stone', at: [BX, -BD / 2, 0], open: 'b' });
      boards(m, BW, BD + 0.04, WT - PZ, { c: WALL, n: N, at: [BX, -BD / 2 + 0.02, PZ] });
      for (const s of [-1, 1]) m.box(0.045, 0.045, WT - PZ - 0.05, { c: 'trimWhite', at: [BX + s * (BW / 2 - 0.01), -BD + 0.01, PZ], open: 'bt' });
      gableRoof(m, { w: BW, d: 0.56, rise: 0.36, c: ROOF, cWall: GABLE, cBarge: 'trimWhite', cRidge: 'roofCharcoal', at: [BX, 0.14, WT], rows: 4, over: 0.065, overEnd: 0.06 });
      m.group({ at: [BX, -BD, 0] }, () => {
        win(m, 0, PZ + 0.13, 0.32, 0.24, { mull: [2, 1], box: { c: 'woodWhite', plants: ['flowerRed', 'leaf', 'flowerRed'] } });
        win(m, 0, F1 + 0.13, 0.2, 0.2, { shutters: 'doorNavy' });
        win(m, 0, WT + 0.07, 0.14, 0.16, { mull: [1, 1] });
      });

      // White porch across the rest of the front.
      const PX0 = -0.64, PXM = -0.27, PX1 = 0.02, PY = -0.255, DECK = PZ - 0.01, BEAM = F1 - 0.105;
      m.box(0.76, 0.3, DECK, { c: 'woodGrey', at: [-0.31, -0.14, 0], open: 'b', g: [0.3, 1] });
      leanRoof(m, -0.31, F1 + 0.04, 0.8, { out: 0.315, drop: 0.085, c: ROOF, rows: 2, th: 0.024, cFascia: 'trimWhite' });
      m.box(0.74, 0.04, 0.036, { c: 'trimWhite', at: [-0.31, PY, BEAM] });
      for (const x of [PX0, PXM, PX1]) m.box(0.04, 0.04, BEAM - DECK, { c: 'trimWhite', at: [x, PY, DECK], open: 'b' });
      balustrade(m, [PX0, PY, DECK], [PXM, PY, DECK], { h: 0.115, n: 3 });
      balustrade(m, [PX0, PY, DECK], [PX0, 0, DECK], { h: 0.115, n: 1 });
      m.group({ at: [(PXM + PX1) / 2, PY - 0.02, 0] }, () => stoop(m, 0, { w: 0.25, top: DECK - 0.005, n: 2, run: 0.075, land: 0.02, c: 'woodGrey' }));
      entry(m, -0.125, PZ, 0.19, 0.32, { c: 'doorRed' });
      lantern(m, -0.27, PZ + 0.22);
      win(m, -0.47, PZ + 0.13, 0.2, 0.2);
      for (const x of [-0.47, -0.125]) win(m, x, F1 + 0.13, 0.19, 0.2);
    });
    bench(m, { at: [-0.47, -B - 0.07, PZ - 0.01], w: 0.22, c: 'woodWhite', leg: 'woodWhite' });

    m.side('e', W, D, () => {
      win(m, -0.2, PZ + 0.15, 0.17, 0.2);
      win(m, -0.2, F1 + 0.13, 0.17, 0.2);
      win(m, 0.2, F1 + 0.13, 0.17, 0.2);
      win(m, 0, WT + 0.1, 0.13, 0.15, { mull: [1, 0] });
      // heat pump by the back corner
      m.box(0.15, 0.06, 0.11, { c: 'greyLight', at: [0.25, -0.05, 0.02] });
      m.cyl(0.04, 0.004, { c: 'greyDark', sides: 8, at: [0.25, -0.08, 0.075], rx: 90, capBottom: false });
    });
    m.side('w', W, D, () => {
      // brick chimney breast with shoulders
      m.sweep([[-0.12, 0], [0.12, 0], [0.12, 0.74], [0.075, 0.84], [0.075, 1.6], [-0.075, 1.6], [-0.075, 0.84], [-0.12, 0.74]], 0.1, { c: 'wallBrick', at: [0, -0.04, 0], g: [0.2, 1] });
      m.box(0.19, 0.14, 0.03, { c: 'stone', at: [0, -0.04, 1.596] });
      m.cyl(0.026, 0.06, { c: 'terracottaPot', r2: 0.02, sides: 6, at: [0, -0.04, 1.62], capBottom: false });
      win(m, -0.28, PZ + 0.15, 0.17, 0.2);
      win(m, 0.28, F1 + 0.13, 0.17, 0.2);
    });
    m.side('n', W, D, () => {
      entry(m, 0, PZ, 0.18, 0.31, { c: 'doorWhite', light: 'glassHome' });
      stoop(m, 0, { w: 0.3, top: PZ - 0.005, n: 2, run: 0.07, land: 0.09, c: 'woodGrey' });
      win(m, -0.38, PZ + 0.17, 0.26, 0.18, { mull: [2, 0] });
      win(m, 0.4, PZ + 0.15, 0.17, 0.2);
      win(m, 0, F1 + 0.13, 0.17, 0.2);
    });
  });

  // Back yard: a swing and a sandpit.
  m.group({ at: [-0.6, 0.8, 0] }, () => {
    const o = { c: 'playBlue', sides: 4 };
    for (const x of [-0.19, 0.19]) for (const y of [-0.08, 0.08]) m.rod([x * 1.08, y, 0], [x, 0, 0.3], 0.008, o);
    m.rod([-0.21, 0, 0.3], [0.21, 0, 0.3], 0.009, o);
    for (const x of [-0.05, 0.05]) m.rod([x, 0, 0.1], [x, 0, 0.3], 0.003, { c: 'greyLight', sides: 3 });
    m.box(0.13, 0.045, 0.012, { c: 'playRed', at: [0, 0, 0.09] });
  });
  m.group({ at: [0.62, 0.8, 0] }, () => {
    m.box(0.3, 0.26, 0.045, { c: 'woodLight', open: 'b' });
    m.decal(0.26, 0.22, { c: 'sand', at: [0, 0, 0.049] });
    m.cyl(0.02, 0.03, { c: 'playRed', r2: 0.026, sides: 6, at: [0.06, -0.03, 0.045] });
  });
  bin(m, { at: [0.9, 0.3, 0.02], rz: 90, c: 'greyDark', lid: 'metalBlue' });

  // Front yard: a path to the porch steps, hydrangeas under the bay, a letterbox and a ball on the lawn.
  flags(m, -0.125, -0.985, -0.68, { w: 0.2, n: 2 });
  mailbox(m, { at: [0.04, -0.93, 0], rz: 90, c: 'metalBlue' });
  shrub(m, { r: 0.085, c: 'leafBlossom', n: 2, seed: 3, at: [0.2, -0.57, 0.015] });
  shrub(m, { r: 0.085, c: 'hedge', n: 1, seed: 5, at: [0.52, -0.56, 0.015] });
  bed(m, { w: 0.4, d: 0.09, at: [-0.5, -0.64, 0], plants: ['flowerYellow', 'leaf', 'flowerWhite', 'flowerYellow'], n: 4, seed: 6 });
  shrub(m, { r: 0.09, c: 'hedgeDark', n: 1, seed: 8, at: [-0.86, -0.5, 0.015] });
  m.sphere(0.036, { c: 'playRed', seg: 7, rings: 4, at: [0.62, -0.82, 0.056] });
  return m;
}

export const models = [
  {
    id: 'family-home',
    title: 'Family home',
    category: 'homes',
    replaces: ['family-home'],
    footprint: [4, 4],
    order: 40,
    notes: 'Two-storey family house in sky-blue weatherboard with white corner boards and gables under a slate-blue roof: a gabled bay with the attic window, a white porch with a bench and a red door, a shouldered brick chimney; a swing and a sandpit behind, hydrangeas, a letterbox and a ball in front.',
    build: familyHome,
  },
];
