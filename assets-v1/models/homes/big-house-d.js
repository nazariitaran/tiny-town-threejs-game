import { Mesh } from 'kit/mesh.js';
import { gableRoof, hipRoof } from 'kit/arch.js';
import { body, slabs, hedge, parasol, winLite, roundWin, doorB, ridge, railing, stack, bloom } from 'models/homes/_b.js';

const SHUT = 'doorNavy';
const win = (m, x, z, w, h, o = {}) => winLite(m, x, z, w, h, { flat: true, sill: 'stone', ...o });

// A fanlight: half a disc of glass in a white arch, standing on z of a wall frame.
function fanlight(m, x, z, r) {
  const arc = (k) => Array.from({ length: 7 }, (_, i) => [k * Math.cos((i * Math.PI) / 6), k * Math.sin((i * Math.PI) / 6)]);
  m.extrude(arc(r), 0.014, { c: 'trimWhite', at: [x, 0, z], rx: 90, capBottom: false });
  m.poly(arc(r - 0.024).map(([a, b]) => [x + a, -0.017, z + b + 0.004]), { c: 'glassHome' });
  for (const a of [60, 120]) m.bar([x, -0.019, z + 0.004], [x + (r - 0.024) * Math.cos((a * Math.PI) / 180), -0.019, z + 0.004 + (r - 0.024) * Math.sin((a * Math.PI) / 180)], 0.009, { c: 'trimWhite', d: 0.004 });
}

function column(m, x, y, z0, z1) {
  m.box(0.08, 0.08, 0.03, { c: 'stone', at: [x, y, z0], open: 'b' });
  m.cyl(0.031, z1 - z0 - 0.055, { c: 'trimWhite', r2: 0.025, sides: 6, at: [x, y, z0 + 0.03], capTop: false, capBottom: false });
  m.box(0.074, 0.074, 0.026, { c: 'trimWhite', at: [x, y, z1 - 0.026], open: 't' });
}

function villa() {
  const m = new Mesh();
  const P = 0.08, S = 0.5, WALL = 'wallWhite', ROOF = 'roofRed';
  const W = 2.06, D = 0.9, BY = 0.25, H = 2 * S, RISE = 0.42, ZE = P + H;
  const PW = 0.82, PY = -D / 2 - 0.17;

  m.group({ at: [0, BY, 0] }, () => {
    body(m, { w: W, d: D, h: H, c: WALL, P, grow: 0.03 });
    m.box(W + 0.05, D + 0.05, 0.045, { c: 'stone', at: [0, 0, ZE - 0.05] });
    hipRoof(m, { w: W, d: D, rise: RISE, c: ROOF, over: 0.07, rows: 5, at: [0, 0, ZE], cFascia: 'trimWhite' });
    ridge(m, W - D + 0.06, ZE + RISE - 0.004, { c: 'shutterRed', rz: 90 });
    for (const s of [-1, 1]) stack(m, { w: 0.14, d: 0.2, h: 0.4, c: WALL, at: [s * 0.74, 0, ZE + 0.2], pots: 2 });

    // Portico: four tall columns under a pediment, a lamp hanging between them.
    m.box(PW + 0.04, 0.36, P + 0.02, { c: 'stone', at: [0, PY - 0.01, 0], open: 'b' });
    m.box(PW - 0.04, 0.06, 0.068, { c: 'stone', at: [0, PY - 0.22, 0], open: 'b' });
    m.box(PW - 0.04, 0.06, 0.036, { c: 'stone', at: [0, PY - 0.28, 0], open: 'b' });
    for (const x of [-0.34, -0.155, 0.155, 0.34]) column(m, x, PY - 0.1, P + 0.02, ZE - 0.09);
    m.box(PW, 0.34, 0.09, { c: 'trimWhite', at: [0, PY, ZE - 0.09], open: 'b' });
    gableRoof(m, { w: PW, d: 0.685, rise: 0.36, c: ROOF, cWall: WALL, cBarge: 'trimWhite', at: [0, PY - 0.17 + 0.3425, ZE], rows: 4, over: 0.05, overEnd: 0.045 });
    ridge(m, 0.76, ZE + 0.36, { c: 'shutterRed', at: [0, PY - 0.17 + 0.3425, 0] });
    m.group({ at: [0, PY - 0.17, 0] }, () => roundWin(m, 0, ZE + 0.14, 0.075));
    m.box(0.006, 0.006, 0.1, { c: 'metalBlack', at: [0, PY - 0.06, ZE - 0.19], open: 'bt' });
    m.box(0.045, 0.045, 0.06, { c: 'lampGlass', at: [0, PY - 0.06, ZE - 0.25], open: 'b' });
    m.cone(0.04, 0.024, { c: 'metalBlack', sides: 4, at: [0, PY - 0.06, ZE - 0.19] });

    m.side('s', W, D, () => {
      doorB(m, 0, P + 0.02, 0.22, 0.34, { c: SHUT, panels: 2, light: null });
      m.panel(0.008, 0.33, { c: 'trimDark', at: [0, -0.012, P + 0.024], g: 0.2 });
      fanlight(m, 0, P + 0.385, 0.125);
      // french window and a little iron balcony over the door
      winLite(m, 0, P + S + 0.05, 0.26, 0.37, { mull: [1, 2], sill: null });
      m.box(0.4, 0.07, 0.022, { c: 'stone', at: [0, -0.035, P + S + 0.028] });
      railing(m, [-0.19, -0.062, P + S + 0.05], [0.19, -0.062, P + S + 0.05], { c: 'metalBlack', n: 5, h: 0.12, rail: 0.012, bal: 0.008, ends: '' });
      for (const x of [-0.85, -0.54, 0.54, 0.85]) {
        win(m, x, P + 0.14, 0.16, 0.31, { mull: [1, 2], shutters: SHUT, lintel: 'stone' });
        win(m, x, P + S + 0.11, 0.16, 0.31, { mull: [1, 2], shutters: SHUT });
      }
    });
    for (const side of ['e', 'w']) {
      m.side(side, W, D, () => {
        win(m, 0, P + 0.14, 0.2, 0.31, { mull: [1, 2], shutters: SHUT, sill: null });
        win(m, 0, P + S + 0.11, 0.2, 0.31, { mull: [1, 2], shutters: SHUT, sill: null });
      });
    }
    m.side('n', W, D, () => {
      // garden doors onto the terrace
      winLite(m, 0, P + 0.02, 0.36, 0.4, { mull: [3, 1], sill: null });
      m.box(0.46, 0.09, 0.06, { c: 'stone', at: [0, -0.045, 0.045], open: 'b' });
      for (const x of [-0.74, -0.42, 0.42, 0.74]) win(m, x, P + 0.14, 0.18, 0.31, { mull: [1, 1], sill: null });
      for (const x of [-0.74, -0.42, 0, 0.42, 0.74]) win(m, x, P + S + 0.11, 0.18, 0.31, { mull: [1, 1], sill: null });
    });
  });

  // Forecourt: a flagged walk between two lamp piers, clipped hedges, rose beds and potted cones.
  const yf = BY + PY - 0.31 - 0.012;
  slabs(m, 0, -0.96, yf, 0.34, { n: 2, cols: 2, c: 'walkwayStone', gap: 0.01 });
  for (const s of [-1, 1]) {
    m.box(0.085, 0.085, 0.17, { c: WALL, at: [s * 0.235, -0.9, 0], open: 'bt' });
    m.box(0.105, 0.105, 0.02, { c: 'stone', at: [s * 0.235, -0.9, 0.17] });
    m.box(0.04, 0.04, 0.05, { c: 'lampGlass', at: [s * 0.235, -0.9, 0.19], open: 'b' });
    m.cone(0.036, 0.024, { c: 'metalBlack', sides: 4, at: [s * 0.235, -0.9, 0.24] });
    hedge(m, { at: [s * 0.72, -0.9, 0], w: 0.86, d: 0.1, h: 0.12, c: 'hedgeDark' });
    m.cyl(0.05, 0.05, { c: 'stone', sides: 6, r2: 0.06, at: [s * 0.5, yf - 0.02, 0], capBottom: false });
    m.cone(0.062, 0.25, { c: 'pine', sides: 7, at: [s * 0.5, yf - 0.02, 0.035] });
    // a round bed with a standard rose
    m.group({ at: [s * 0.82, -0.52, 0] }, () => {
      m.cyl(0.14, 0.04, { c: 'soil', sides: 9, capBottom: false, g: [0.4, 1] });
      m.cyl(0.011, 0.17, { c: 'trunk', sides: 4, capBottom: false });
      m.sphere(0.07, { c: 'leafDark', seg: 6, rings: 4, at: [0, 0, 0.2] });
      for (let i = 0; i < 4; i++) bloom(m, [0.06 * Math.cos(i * 1.7 + 0.4), 0.06 * Math.sin(i * 1.7 + 0.4), 0.215 + 0.022 * (i % 2)], 0.024, 'flowerRed');
      for (let i = 0; i < 4; i++) bloom(m, [0.095 * Math.cos(i * 1.571 + 0.6), 0.095 * Math.sin(i * 1.571 + 0.6), 0.052], 0.03, i % 2 ? 'flowerWhite' : 'flowerPink');
    });
  }

  // Garden terrace behind the house.
  m.box(1.5, 0.23, 0.045, { c: 'walkwayStone', at: [0, BY + D / 2 + 0.135, 0], open: 'b', g: [0.5, 1] });
  for (const s of [-1, 1]) {
    m.cyl(0.035, 0.085, { c: 'stone', sides: 6, r2: 0.06, at: [s * 0.68, BY + D / 2 + 0.2, 0.045], capBottom: false });
    m.blob(0.062, { c: 'leaf', detail: 0, seed: 4 + s, jitter: 0.2, at: [s * 0.68, BY + D / 2 + 0.2, 0.17] });
  }
  parasol(m, { at: [0.4, BY + D / 2 + 0.125, 0.045], c: 'awnNavy', c2: 'awnWhite', r: 0.12, stools: 2 });
  return m;
}

export const models = [
  {
    id: 'big-house-d',
    title: 'Big house',
    category: 'homes',
    replaces: ['big-house-d'],
    footprint: [5, 4],
    order: 60,
    notes: 'The grandest home in town: a wide white villa under a red hipped roof, with a four-column portico and pediment, a fanlight door, an iron balcony, tall navy-shuttered windows and two chimneys. Lamp piers, clipped hedges, rose beds and potted cones in the forecourt; a garden terrace behind.',
    build: villa,
  },
];
