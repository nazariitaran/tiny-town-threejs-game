import { Mesh } from 'kit/mesh.js';
import { gableRoof } from 'kit/arch.js';
import { body, lantern, winLite, doorB, ridge, gable, dormer, flecks, bloom } from 'models/homes/_b.js';

const FRAME = 'trimBrown', BEAM = 'wallTimberDark', TIMBER = 'wallTimber';
const win = (m, x, z, w, h, o = {}) => winLite(m, x, z, w, h, { frame: FRAME, sill: 'woodDark', flat: true, ...o });

// Lapped boards: a ring of planks round a w × d block, each shaded on its own.
function boards(m, w, d, z0, z1, n) {
  const ph = (z1 - z0) / n;
  for (let i = 0; i < n; i++) m.box(w, d, ph, { c: TIMBER, at: [0, 0, z0 + i * ph], open: 'bt', g: [0.15, 1] });
}

function corners(m, w, d, z0, z1, which = [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
  for (const [sx, sy] of which) m.box(0.05, 0.05, z1 - z0, { c: BEAM, at: [sx * (w / 2 - 0.017), sy * (d / 2 - 0.017), z0], open: 'bt' });
}

function chair(m, { at, rz = 0, c = 'woodRed' }) {
  m.group({ at, rz }, () => {
    m.box(0.075, 0.07, 0.04, { c, open: 'b', g: [0, 0.6] });
    m.box(0.085, 0.085, 0.012, { c, at: [0, -0.005, 0.04], rx: -7 });
    m.box(0.085, 0.014, 0.13, { c, at: [0, 0.04, 0.03], rx: -15 });
  });
}

function conifer(m, { at, h = 0.36, r = 0.1, c = 'pineDark' }) {
  m.group({ at }, () => {
    m.cyl(0.018, h * 0.3, { c: 'trunkDark', sides: 4, capBottom: false, capTop: false });
    m.cone(r, h * 0.5, { c, sides: 6, at: [0, 0, h * 0.2] });
    m.cone(r * 0.72, h * 0.45, { c, sides: 6, at: [0, 0, h * 0.5], phase: 0 });
  });
}

function lodge() {
  const m = new Mesh();
  const P = 0.06, S1 = 0.46, S2 = 0.44, STONE = 'stone', ROOF = 'roofPlum';
  const MW = 1.3, MD = 0.85, MX = 0.36, MY = 0.295, ZM = P + S1 + S2, RISE = 0.5;
  const WW = 0.82, WD = 1.14, WX = -0.69, WY = 0.12, ZW = P + S1 + 0.2, WRISE = 0.56;
  const DECK = 0.075, DD = 0.35;

  // Main hall: stone below, boards above, ridge along the street.
  m.group({ at: [MX, MY, 0] }, () => {
    body(m, { w: MW, d: MD, h: S1, c: STONE, P, base: 'stoneDark' });
    boards(m, MW, MD, P + S1, ZM, 5);
    m.box(MW + 0.03, MD + 0.03, 0.036, { c: BEAM, at: [0, 0, P + S1 - 0.018] });
    corners(m, MW, MD, P + S1, ZM, [[1, -1], [1, 1], [-1, 1]]);
    gableRoof(m, { w: MD, d: MW, rise: RISE, c: ROOF, cWall: TIMBER, cBarge: BEAM, at: [0, 0, ZM], rz: 90, rows: 6, over: 0.08, overEnd: 0.07 });
    ridge(m, MW + 0.15, ZM + RISE, { c: BEAM, rz: 90 });
    dormer(m, { w: 0.27, h: 0.17, depth: 0.27, rise: 0.11, c: TIMBER, roof: ROOF, trim: BEAM, at: [0.34, -0.275, ZM + 0.165], winOpts: { frame: FRAME, sill: null, flat: true } });

    m.side('s', MW, MD, () => {
      const DX = -0.1, zd = DECK;
      doorB(m, DX, zd, 0.18, 0.33, { c: 'doorGreen', frame: FRAME, panels: 2 });
      lantern(m, DX + 0.17, zd + 0.22);
      win(m, 0.36, P + 0.15, 0.34, 0.25, { mull: [2, 1], flat: false });
      win(m, -0.46, P + 0.15, 0.2, 0.25, { flat: false });
      win(m, -0.48, P + S1 + 0.11, 0.19, 0.23, { sill: null });
      flecks(m, MW, P + 0.04, P + S1 - 0.06, { c: 'stoneDark', n: 6, seed: 3, bw: 0.07, bh: 0.035 });
      // entrance porch: two posts and a gabled hood
      for (const s of [-1, 1]) m.box(0.04, 0.04, 0.42, { c: BEAM, at: [DX + s * 0.2, -DD + 0.05, zd], open: 'bt' });
      m.box(0.48, 0.04, 0.04, { c: BEAM, at: [DX, -DD + 0.05, zd + 0.4] });
      gable(m, { w: 0.46, d: DD - 0.02, rise: 0.19, c: ROOF, cWall: TIMBER, cBarge: BEAM, at: [DX, -(DD - 0.02) / 2, zd + 0.44], rows: 2, over: 0.05, overEnd: 0.04 });
    });
    m.side('e', MW, MD, () => {
      win(m, -0.25, P + S1 + 0.11, 0.18, 0.23, { sill: null });
      win(m, -0.25, P + 0.15, 0.18, 0.24, {});
      flecks(m, MD, P + 0.04, P + S1 - 0.06, { c: 'stoneDark', n: 4, seed: 5, bw: 0.07, bh: 0.035 });
    });
    m.side('n', MW, MD, () => {
      win(m, -0.3, P + 0.15, 0.28, 0.24, { mull: [2, 1] });
      win(m, 0.3, P + 0.15, 0.2, 0.24, {});
      for (const x of [-0.36, 0.2]) win(m, x, P + S1 + 0.11, 0.19, 0.23, { sill: null });
      flecks(m, MW, P + 0.04, P + S1 - 0.06, { c: 'stoneDark', n: 6, seed: 9, bw: 0.07, bh: 0.035 });
    });

    // River-stone chimney on the gable end.
    m.group({ at: [MW / 2 + 0.05, 0.14, 0] }, () => {
      const a0 = 0.1, b0 = 0.17, a1 = 0.075, b1 = 0.1, z0 = 0.62, z1 = 0.86, top = 1.6, C = 'stoneDark';
      m.box(2 * a0, 2 * b0, z0, { c: C, open: 'bt' });
      m.quad([-a0, -b0, z0], [a0, -b0, z0], [a1, -b1, z1], [-a1, -b1, z1], { c: C });
      m.quad([a0, -b0, z0], [a0, b0, z0], [a1, b1, z1], [a1, -b1, z1], { c: C });
      m.quad([a0, b0, z0], [-a0, b0, z0], [-a1, b1, z1], [a1, b1, z1], { c: C });
      m.box(2 * a1, 2 * b1, top - z1, { c: C, at: [0, 0, z1], open: 'bt' });
      m.box(2 * a1 + 0.04, 2 * b1 + 0.04, 0.03, { c: 'rockDark', at: [0, 0, top - 0.005] });
      m.box(0.07, 0.1, 0.03, { c: 'metalBlack', at: [0, 0, top + 0.02] });
      m.group({ at: [a0, 0, 0], rz: 90 }, () => flecks(m, 2 * b0 + 0.06, 0.06, z0 - 0.04, { c: 'rockLight', n: 5, seed: 2, bw: 0.06, bh: 0.045 }));
      m.group({ at: [0, -b0, 0] }, () => flecks(m, 2 * a0 + 0.06, 0.06, z0 - 0.04, { c: 'rockWarm', n: 3, seed: 4, bw: 0.05, bh: 0.045 }));
    });
  });

  // Cross wing: a storey and a half, its big gable to the street.
  m.group({ at: [WX, WY, 0] }, () => {
    body(m, { w: WW, d: WD, h: S1, c: STONE, P, base: 'stoneDark' });
    boards(m, WW, WD, P + S1, ZW, 2);
    m.box(WW + 0.03, WD + 0.03, 0.036, { c: BEAM, at: [0, 0, P + S1 - 0.018] });
    gableRoof(m, { w: WW, d: WD, rise: WRISE, c: ROOF, cWall: TIMBER, cBarge: BEAM, at: [0, 0, ZW], rows: 6, over: 0.06, overEnd: 0.07 });
    ridge(m, WD + 0.15, ZW + WRISE, { c: BEAM });
    m.side('s', WW, WD, () => {
      win(m, 0, P + 0.14, 0.38, 0.26, { mull: [2, 1], flat: false });
      m.box(0.42, 0.05, 0.045, { c: 'woodDark', at: [0, -0.03, P + 0.075], open: 't' });
      ['flowerRed', 'leaf', 'flowerYellow', 'leaf', 'flowerRed'].forEach((c, i) => bloom(m, [-0.16 + i * 0.08, -0.03, P + 0.125], 0.03, c, 5));
      win(m, 0, ZW + 0.03, 0.22, 0.24, {});
      // king-post truss in the gable
      const zt = ZW + 0.31;
      m.box(0.44, 0.02, 0.03, { c: BEAM, at: [0, -0.01, zt] });
      m.box(0.03, 0.02, WRISE - 0.33, { c: BEAM, at: [0, -0.01, zt + 0.03] });
      flecks(m, WW, P + 0.04, P + S1 - 0.06, { c: 'stoneDark', n: 5, seed: 7, bw: 0.07, bh: 0.035 });
    });
    m.side('w', WW, WD, () => {
      for (const x of [-0.3, 0.26]) win(m, x, P + 0.15, 0.2, 0.24, {});
      flecks(m, WD, P + 0.04, P + S1 - 0.06, { c: 'stoneDark', n: 6, seed: 11, bw: 0.07, bh: 0.035 });
    });
    m.side('n', WW, WD, () => {
      doorB(m, -0.2, P + 0.012, 0.16, 0.3, { c: 'doorWood', frame: FRAME, light: null, step: 'stoneDark', stepH: 0.05 });
      lantern(m, -0.04, P + 0.24);
      win(m, 0, ZW + 0.03, 0.22, 0.24, { sill: null });
    });
    m.side('e', WW, WD, () => {
      win(m, -0.44, P + 0.15, 0.16, 0.24, {});
    });
  });

  // The wide deck along the hall, with rails, steps and two chairs.
  const dx0 = WX + WW / 2 + 0.01, dx1 = MX + MW / 2, yw = MY - MD / 2, yf = yw - DD, sx = MX - 0.1;
  for (let i = 0; i < 4; i++) m.box(dx1 - dx0, DD / 4, DECK, { c: 'woodMid', at: [(dx0 + dx1) / 2, yw - (i + 0.5) * (DD / 4), 0], open: 'b', g: i % 2 ? [0.2, 0.8] : [0.45, 1] });
  for (const [w, y, h] of [[0.34, yf - 0.04, 0.05], [0.34, yf - 0.11, 0.026]]) m.box(w, 0.075, h, { c: 'woodMid', at: [sx, y, 0], open: 'b', g: [0.3, 0.9] });
  const rail = (x0, y0, x1, y1) => {
    for (const z of [0.07, 0.13]) m.bar([x0, y0, DECK + z], [x1, y1, DECK + z], 0.016, { c: 'woodDark' });
    for (const [x, y] of [[x0, y0], [x1, y1]]) m.box(0.03, 0.03, 0.155, { c: 'woodDark', at: [x, y, DECK], open: 'b' });
  };
  rail(dx0 + 0.03, yf + 0.02, sx - 0.23, yf + 0.02);
  rail(sx + 0.23, yf + 0.02, dx1 - 0.02, yf + 0.02);
  rail(dx1 - 0.02, yf + 0.02, dx1 - 0.02, yw - 0.03);
  chair(m, { at: [MX + 0.3, yw - 0.14, DECK], rz: 170, c: 'woodRed' });
  chair(m, { at: [MX + 0.48, yw - 0.15, DECK], rz: 195, c: 'woodRed' });

  // Front yard: flat stones to the steps, a fire ring with log seats, a canoe on trestles, two firs.
  [[sx, -0.68, 0.07, 10], [sx + 0.04, -0.78, 0.065, 40], [sx - 0.02, -0.88, 0.07, -15]].forEach(([x, y, r, rz]) => m.cyl(r, 0.03, { c: 'rockWarm', sides: 7, at: [x, y, 0], rz, s: [1.25, 0.85, 1], capBottom: false }));
  m.group({ at: [0.82, -0.76, 0] }, () => {
    m.lathe([[0.1, 0], [0.105, 0.045], [0.072, 0.052], [0.068, 0.03]], { c: 'rock', sides: 7, smooth: false, capBottom: false, capTop: false });
    m.cyl(0.07, 0.034, { c: 'ember', sides: 7, capBottom: false });
    m.bar([-0.05, -0.02, 0.04], [0.05, 0.03, 0.06], 0.02, { c: 'trunkDark' });
    m.bar([0.02, -0.05, 0.04], [-0.03, 0.05, 0.065], 0.02, { c: 'trunkDark' });
    for (const [x, y] of [[-0.17, 0.06], [0.06, 0.17], [0.17, -0.07]]) {
      m.cyl(0.036, 0.055, { c: 'trunk', sides: 6, at: [x, y, 0], capBottom: false, capTop: false });
      m.cyl(0.03, 0.004, { c: 'woodLight', sides: 6, at: [x, y, 0.054], capBottom: false });
    }
  });
  m.group({ at: [-0.72, -0.76, 0], rz: 8 }, () => {
    for (const s of [-1, 1]) m.box(0.022, 0.11, 0.05, { c: 'woodDark', at: [s * 0.1, 0, 0], open: 'b' });
    m.sphere(0.05, { c: 'playRed', seg: 6, rings: 4, at: [0, 0, 0.068], s: [3.6, 1, 0.62] });
    m.box(0.3, 0.012, 0.008, { c: 'woodLight', at: [0, 0, 0.096] });
  });
  conifer(m, { at: [1.08, -0.56, 0], h: 0.4, r: 0.1 });
  conifer(m, { at: [-0.3, -0.84, 0], h: 0.3, r: 0.085 });
  m.blob(0.06, { c: 'rock', detail: 0, flat: true, seed: 6, at: [1.02, -0.86, 0.03], s: [1.3, 1, 0.7] });
  m.blob(0.04, { c: 'rockLight', detail: 0, flat: true, seed: 9, at: [-1.05, -0.62, 0.02], s: [1.2, 1, 0.75] });

  // Back: a barrel hot tub behind the wing and a wood store on the hall.
  m.group({ at: [WX - 0.14, 0.83, 0] }, () => {
    m.cyl(0.115, 0.12, { c: 'woodMid', sides: 9, capBottom: false, capTop: false, g: [0.2, 1] });
    m.lathe([[0.115, 0.12], [0.115, 0.13], [0.095, 0.13]], { c: 'woodDark', sides: 9, capBottom: false, capTop: false });
    m.cyl(0.097, 0.11, { c: 'waterPool', sides: 9, capBottom: false });
    m.box(0.1, 0.06, 0.05, { c: 'woodMid', at: [0.15, -0.03, 0], open: 'b' });
  });
  m.group({ at: [MX + 0.38, MY + MD / 2, 0], rz: 180 }, () => {
    m.box(0.36, 0.09, 0.15, { c: 'woodDark', at: [0, -0.045, 0.02], open: 'b' });
    for (let i = 0; i < 10; i++) m.panel(0.05, 0.04, { c: 'woodLight', at: [-0.14 + (i % 5) * 0.07 + (i > 4 ? 0.02 : 0), -0.094, 0.04 + (i > 4 ? 0.06 : 0)], g: [0.3, 1] });
    m.box(0.42, 0.14, 0.02, { c: BEAM, at: [0, -0.07, 0.19], rx: 12 });
  });
  return m;
}

export const models = [
  {
    id: 'big-house-n',
    title: 'Big house (lodge)',
    category: 'homes',
    replaces: ['big-house-n'],
    footprint: [5, 4],
    order: 61,
    notes: 'A rambling lodge: stone ground floor, lapped boards above and plum roofs with dark timber bargeboards, a big trussed gable wing, a gabled porch and dormer, a river-stone chimney and a wide deck with rails and red chairs. A fire ring with log seats, a canoe and firs in front; a barrel hot tub and a wood store behind.',
    build: lodge,
  },
];
