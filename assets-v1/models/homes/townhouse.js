import { Mesh } from 'kit/mesh.js';
import { gableRoof, win, shrub } from 'kit/arch.js';
import { stoop, rail, dormer, bin, bike, bed, lantern, flags, lowWall, pier, climber, stack, entry, roundel, leanRoof } from 'models/homes/_a.js';

// A cluster of odd-coloured bricks on a wall frame, to break up a big brick face.
function bricks(m, x, z, flip = 1) {
  const o = (c, g) => ({ c, g });
  m.panel(0.052, 0.02, { ...o('wallBrickDark', 0.85), at: [x, -0.003, z] });
  m.panel(0.052, 0.02, { ...o('roofTerracotta', 0.7), at: [x + flip * 0.034, -0.003, z + 0.026] });
  m.panel(0.03, 0.02, { ...o('wallBrickDark', 1), at: [x + flip * 0.085, -0.003, z + 0.004] });
}

// The scullery's slate lean-to, drawn on its outer wall frame so that it falls away from the house.
function leanRoofOn(m, w, h) {
  m.group({ at: [0, 0.27, 0] }, () => leanRoof(m, 0, h + 0.1, w + 0.06, { out: 0.31, drop: 0.12, c: 'roofSlate', rows: 2 }));
}

function townhouse() {
  const m = new Mesh();
  const W = 0.98, D = 0.98, Y0 = 0.14, BAY = 0.3;
  const PZ = 0.14, F1 = 0.58, WT = 1.0, RISE = 0.46;
  const TG = 0.075, A = D / 2;
  const GZ = [PZ, WT + RISE];

  m.group({ at: [0, Y0, 0] }, () => {
    m.box(W + 0.04, D + 0.04, PZ, { c: 'stone', bevel: 0.012, open: 'b' });
    m.box(W, D, WT - PZ, { c: 'wallBrick', at: [0, 0, PZ], open: 'bt', gz: GZ });
    m.box(W + 0.022, D + 0.022, 0.028, { c: 'stone', at: [0, 0, F1 - 0.014] });
    m.box(W - 0.002, D + 0.036, 0.05, { c: 'trimWhite', at: [0, 0, WT - 0.075] });

    // Slate roof between two parapet gables, each with a stone coping, kneelers and a stack on the ridge.
    gableRoof(m, { w: D, d: W - 2 * TG + 0.02, rise: RISE, c: 'roofSlate', cRidge: 'roofCharcoal', at: [0, 0, WT], rz: 90, rows: 6, over: 0.06, overEnd: 0 });
    const UP = 0.042;
    for (const s of [-1, 1]) {
      const x = s * (W / 2 - TG / 2);
      m.sweep([[-A, 0], [A, 0], [A, UP], [0, RISE + UP], [-A, UP]], TG, { c: 'wallBrick', rz: 90, at: [x, 0, WT], gz: GZ });
      m.sweep([[A + 0.014, UP], [0, RISE + UP], [-A - 0.014, UP], [-A - 0.014, UP + 0.024], [0, RISE + UP + 0.026], [A + 0.014, UP + 0.024]], TG + 0.026, { c: 'stone', rz: 90, at: [x, 0, WT], g: [0.3, 1] });
      for (const f of [-1, 1]) m.box(TG + 0.03, 0.105, 0.11, { c: 'stone', at: [x + s * 0.004, f * (A + 0.03), WT - 0.06] });
      stack(m, { w: TG - 0.012, d: 0.24, h: 0.25, at: [x, 0, WT + RISE - 0.1], pots: s > 0 ? 3 : 2 });
    }
    m.pipe([[W / 2 - 0.03, -A - 0.022, WT - 0.07], [W / 2 - 0.03, -A - 0.022, 0.02]], 0.011, { c: 'metalDark', sides: 5 });

    dormer(m, { w: 0.3, h: 0.17, rise: 0.1, depth: 0.3, at: [0, -A + 0.1, WT + 0.094], cRoof: 'roofSlate', cRidge: 'roofCharcoal', glazing: { mull: [1, 1] } });

    m.side('s', W, D, () => {
      entry(m, -BAY, PZ, 0.19, 0.33, { c: 'doorNavy' });
      stoop(m, -BAY, { w: 0.36, top: PZ - 0.004, n: 3, run: 0.075, land: 0.15 });
      // door hood on two brackets
      m.box(0.34, 0.085, 0.026, { c: 'trimWhite', at: [-BAY, -0.0425, PZ + 0.39] });
      for (const s of [-1, 1]) m.box(0.022, 0.05, 0.05, { c: 'trimWhite', at: [-BAY + s * 0.135, -0.025, PZ + 0.342] });
      lantern(m, -0.145, PZ + 0.25);
      for (const s of [-1, 1]) rail(m, [-BAY + s * 0.165, -0.02, PZ], [-BAY + s * 0.165, -0.14, PZ], { h: 0.13, n: 1 });
      for (const x of [0, BAY]) {
        win(m, x, PZ + 0.13, 0.2, 0.26, { mull: [1, 1], sill: 'stone', lintel: 'stone', box: { c: 'metalBlack', plants: ['flowerRed', 'leaf', 'flowerRed'] } });
      }
      for (const x of [-BAY, 0, BAY]) win(m, x, F1 + 0.1, 0.19, 0.25, { mull: [1, 1], sill: 'stone', lintel: 'stone' });
      // basement light
      m.frame(0.2, 0.075, 0.016, 0.03, { c: 'stoneDark', at: [0.02, 0, 0.045] });
      m.panel(0.17, 0.045, { c: 'glassHome', at: [0.02, -0.022, 0.06] });
      bricks(m, -0.17, PZ + 0.08);
      bricks(m, 0.14, F1 + 0.03, -1);
      bricks(m, -0.2, F1 + 0.3);
    });
    // Side and back windows: the same sashes with a flat stone lintel.
    const sash = (x, z, w = 0.17, h = 0.2, mull = [1, 1]) => {
      win(m, x, z, w, h, { mull, sill: 'stone' });
      m.panel(w + 0.036, 0.034, { c: 'stone', at: [x, -0.004, z + h + 0.002], g: [0.4, 1] });
    };
    m.side('e', W, D, () => {
      sash(-0.2, PZ + 0.16);
      sash(-0.2, F1 + 0.13);
      sash(0.22, F1 + 0.13);
      roundel(m, 0, WT + 0.2, 0.052, { frame: 'stone' });
      bricks(m, 0.2, PZ + 0.1);
      bricks(m, 0.02, F1 + 0.28, -1);
      bricks(m, -0.3, WT + 0.02);
    });
    m.side('w', W, D, () => {
      sash(0.2, PZ + 0.16);
      sash(0.2, F1 + 0.13);
      roundel(m, 0, WT + 0.2, 0.052, { frame: 'stone' });
      climber(m, -0.22, 0.3, 0.8, { n: 5, seed: 4 });
      bricks(m, 0.26, WT + 0.02, -1);
    });
    m.side('n', W, D, () => {
      entry(m, 0.27, PZ - 0.06, 0.17, 0.32, { c: 'doorWood', light: null, step: 'stone' });
      sash(0.27, F1 + 0.13);
      sash(-0.2, F1 + 0.16, 0.14, 0.16, [0, 1]);
      bricks(m, 0.05, PZ + 0.2);
      bricks(m, 0.02, F1 + 0.3, -1);
    });
    // skylight on the back slope
    const slope = (Math.atan2(RISE, A) * 180) / Math.PI;
    m.group({ at: [-0.18, A * 0.5, WT + RISE * 0.5], rx: -slope }, () => {
      m.box(0.17, 0.2, 0.03, { c: 'metalDark', at: [0, 0, 0.004] });
      m.decal(0.13, 0.16, { c: 'glassHome', at: [0, 0, 0.038] });
    });

    // Scullery lean-to on the back wall, its door facing the yard.
    const SW = 0.42, SD = 0.27, SH = 0.36;
    m.group({ at: [W / 2 - SW / 2 - 0.02, A + SD / 2, 0] }, () => {
      m.box(SW, SD, SH, { c: 'wallBrick', open: 'b', gz: GZ });
      m.box(SW + 0.02, SD + 0.02, 0.05, { c: 'stone', open: 'b' });
      m.side('n', SW, SD, () => leanRoofOn(m, SW, SH));
      m.side('w', SW, SD, () => entry(m, 0, 0.03, 0.14, 0.27, { c: 'doorGreen', light: null, panels: 1 }));
      m.side('n', SW, SD, () => win(m, 0, 0.14, 0.17, 0.15, { mull: [1, 0], sill: 'stone' }));
    });
  });

  // Back yard: bins by the back door.
  bin(m, { at: [-0.06, 0.84, 0.02], rz: 180, c: 'metalGreen' });
  bin(m, { at: [-0.17, 0.84, 0.02], rz: 180, c: 'greyDark', lid: 'metalBlue' });

  // Front yard behind a dwarf wall: a flagged path to the steps, a bed, clipped shrubs and a bike.
  const FY = -0.93;
  lowWall(m, [-0.705, FY], [-BAY - 0.14, FY]);
  lowWall(m, [-BAY + 0.14, FY], [0.705, FY]);
  lowWall(m, [0.68, FY], [0.68, -0.66], { th: 0.045, h: 0.104 });
  lowWall(m, [-0.68, FY], [-0.68, -0.66], { th: 0.045, h: 0.104 });
  pier(m, [-BAY - 0.14, FY, 0], { point: true });
  pier(m, [-BAY + 0.14, FY, 0], { point: true });
  flags(m, -BAY, -0.985, -0.67, { w: 0.2, n: 3 });
  bed(m, { w: 0.5, d: 0.09, at: [0.3, -0.84, 0], plants: ['flowerYellow', 'leaf', 'flowerWhite', 'leafDark', 'flowerYellow'], n: 5, seed: 3 });
  shrub(m, { r: 0.075, c: 'hedgeDark', n: 1, seed: 2, at: [-0.58, -0.76, 0.015], squash: 0.95 });
  shrub(m, { r: 0.095, c: 'hedge', n: 1, seed: 6, at: [0.54, -0.5, 0.015] });
  bike(m, { at: [0.3, -0.42, 0.02], rz: 4, lean: -12, c: 'metalBlue' });
  return m;
}

export const models = [
  {
    id: 'townhouse',
    title: 'Townhouse',
    category: 'homes',
    replaces: ['townhouse'],
    footprint: [3, 4],
    order: 20,
    notes: 'Tall red-brick town house on a stone basement: slate roof between two parapet gables with ridge stacks, a white dormer, sash windows with stone lintels and geranium boxes, a navy door up three railed steps, a walled front yard with a bike, an outhouse and bins at the back.',
    build: townhouse,
  },
];
