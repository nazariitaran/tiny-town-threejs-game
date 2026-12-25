import { Mesh } from 'kit/mesh.js';
import { gableRoof, chimney, shrub } from 'kit/arch.js';
import { body, garageDoor, lantern, slabs, hoop, mailbox, parasol, bbq, washing, bed, hedge, bush, bin, downpipe, winLite as win, roundWin, post, doorB, ridge } from 'models/homes/_b.js';

function suburbanA() {
  const m = new Mesh();
  const P = 0.06, S = 0.46, WALL = 'wallPeach', ROOF = 'roofBrown', RIDGE = 'trimBrown';
  const MW = 0.98, MD = 0.96, MX = 0.36, MY = 0.18, MH = 2 * S, RISE = 0.44;
  const GW = 0.76, GD = 0.8, GX = MX - MW / 2 - GW / 2 + 0.02, GY = -0.02, GH = 0.44;

  // Two-storey main block, its gable to the street.
  m.group({ at: [MX, MY, 0] }, () => {
    const gz = [P, P + MH + RISE];
    body(m, { w: MW, d: MD, h: MH, c: WALL, P, gz });
    m.box(MW + 0.024, MD + 0.024, 0.026, { c: 'trimWhite', at: [0, 0, P + S - 0.013] });
    gableRoof(m, { w: MW, d: MD, rise: RISE, c: ROOF, cWall: WALL, cBarge: 'trimWhite', at: [0, 0, P + MH], rows: 6, over: 0.08, overEnd: 0.07, gzWall: gz });
    ridge(m, MD + 0.152, P + MH + RISE, { c: RIDGE });
    chimney(m, { w: 0.11, d: 0.13, h: 0.4, at: [0.26, 0.16, P + MH + 0.1], pots: 1 });

    m.side('s', MW, MD, () => {
      const DX = -0.3;
      doorB(m, DX, P + 0.012, 0.17, 0.31, { c: 'doorNavy' });
      // Porch: a slab with a step, two posts and a lean-to canopy.
      m.box(0.44, 0.24, P + 0.014, { c: 'concrete', at: [DX, -0.12, 0], open: 'b' });
      m.box(0.3, 0.08, 0.04, { c: 'concrete', at: [DX, -0.27, 0], open: 'b' });
      for (const s of [-1, 1]) post(m, DX + s * 0.19, -0.205, P + 0.014, P + 0.37, {});
      m.box(0.44, 0.026, 0.03, { c: 'trimWhite', at: [DX, -0.205, P + 0.365] });
      m.box(0.48, 0.27, 0.028, { c: ROOF, at: [DX, -0.125, P + 0.4], rx: 14, g: [0.4, 1] });
      lantern(m, DX + 0.15, P + 0.25);
      m.box(0.11, 0.07, 0.006, { c: 'carpetRed', at: [DX, -0.07, P + 0.014] });

      win(m, 0.17, P + 0.13, 0.38, 0.25, { mull: [2, 1], box: { c: 'woodWhite', plants: ['flowerPink', 'leaf', 'flowerWhite', 'leaf', 'flowerPink'] } });
      for (const x of [-0.22, 0.22]) win(m, x, P + S + 0.13, 0.18, 0.24, { shutters: 'shutterWood' });
      roundWin(m, 0, P + MH + 0.17, 0.05);
    });
    m.side('e', MW, MD, () => {
      win(m, -0.2, P + 0.14, 0.18, 0.23, {});
      win(m, 0.22, P + 0.14, 0.18, 0.23, {});
      win(m, 0, P + S + 0.13, 0.26, 0.23, { mull: [2, 1] });
      downpipe(m, -MD / 2 + 0.045, P + MH - 0.05);
    });
    m.side('n', MW, MD, () => {
      win(m, -0.2, P + 0.14, 0.26, 0.23, { mull: [2, 1] });
      for (const x of [-0.22, 0.22]) win(m, x, P + S + 0.13, 0.17, 0.23, {});
      roundWin(m, 0, P + MH + 0.17, 0.05);
      // gas meter
      m.box(0.07, 0.03, 0.09, { c: 'metalWhite', at: [0.3, -0.015, P + 0.08] });
    });
    m.side('w', MW, MD, () => {
      doorB(m, -0.33, P + 0.012, 0.15, 0.3, { c: 'doorWood', panels: 1, step: 'concrete', stepH: 0.05 });
      win(m, -0.33, P + S + 0.14, 0.17, 0.22, {});
      lantern(m, -0.2, P + 0.26);
    });
  });

  // Garage wing, its ridge running into the main wall.
  m.group({ at: [GX, GY, 0] }, () => {
    body(m, { w: GW, d: GD, h: GH, c: WALL, P, notch: { x: 0, w: 0.47 } });
    gableRoof(m, { w: GD, d: GW, rise: 0.3, c: ROOF, cWall: WALL, cBarge: 'trimWhite', at: [0, 0, P + GH], rz: 90, rows: 4, over: 0.07, overEnd: 0.06 });
    ridge(m, GW + 0.13, P + GH + 0.3, { c: RIDGE, rz: 90 });
    m.side('s', GW, GD, () => {
      garageDoor(m, 0, 0.028, 0.42, 0.3, { rows: 4, lights: 4 });
      lantern(m, 0, 0.4, { s: 0.9 });
    });
    m.side('w', GW, GD, () => {
      win(m, 0.05, P + 0.15, 0.22, 0.2, { mull: [1, 0] });
    });
  });

  // Front yard.
  slabs(m, GX, -0.96, GY - GD / 2 - 0.012, 0.47, { n: 3 });
  slabs(m, MX - 0.3, -0.96, MY - MD / 2 - 0.33, 0.17, { n: 3, c: 'walkwayStone' });
  hoop(m, { at: [-0.86, -0.7, 0], rz: 90 });
  mailbox(m, { at: [0.24, -0.91, 0] });
  bed(m, { at: [0.55, -0.38, 0], w: 0.5, d: 0.1, n: 5, flowers: ['flowerRed', 'flowerYellow', 'flowerWhite'], seed: 3 });
  hedge(m, { at: [0.62, -0.89, 0], w: 0.58, d: 0.12, h: 0.12, c: 'hedgeDark' });
  bush(m, { at: [0.76, -0.64, 0.01], r: 0.095, flower: 'flowerPink', seed: 4 });

  // Back yard: a patio behind the garage, a washing line behind the house.
  m.box(0.74, 0.5, 0.032, { c: 'walkway', at: [GX, 0.65, 0], open: 'b', g: [0.5, 1] });
  parasol(m, { at: [GX - 0.05, 0.68, 0.03], c: 'awnOrange' });
  bbq(m, { at: [GX + 0.25, 0.82, 0.03] });
  bin(m, { at: [GX - 0.27, 0.46, 0.03], rz: 180, c: 'metalBlue' });
  washing(m, { x0: 0.2, x1: 0.84, y: 0.84 });
  shrub(m, { r: 0.08, c: 'hedgeDark', n: 1, seed: 7, at: [0.0, 0.84, 0.015] });
  return m;
}

export const models = [
  {
    id: 'garage-house-c',
    title: 'Suburban A',
    category: 'homes',
    replaces: ['garage-house-c'],
    footprint: [4, 4],
    order: 50,
    notes: 'Peach-rendered family house under a brown tiled gable, with a single garage wing, a porch with a lantern, a concrete driveway with a basketball hoop, a flower bed and mailbox in front, and a patio with a parasol, a barbecue and a washing line at the back.',
    build: suburbanA,
  },
];
