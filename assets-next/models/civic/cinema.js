import { Mesh } from 'kit/mesh.js';
import { win, door, downpipe, text } from 'kit/real.js';
import { leafMass } from 'kit/flora.js';
import { wallA, strip } from 'models/civic/_lib.js';

const RENDER = { c: 'plaster', tint: '#ede4cf' };
const BRICK = { c: 'brick', tint: '#d8cec6', uv: { scale: 0.7 } };
const STONE = { c: 'concrete', tint: '#d6d0c2' };
const OX = { c: 'doorRed', tint: '#a87c7c' };
const FELT = { c: 'asphalt', tint: '#74767c' };
const TERRAZZO = { c: 'concrete', tint: '#c9c2b4' };

// The foyer block: two wings and a centre bay that steps forward, in front of the brick auditorium.
const HW = 1.42, BAY = 0.78, FY = -0.55, CY = -0.59, FB = -0.1;
const WING = 1.46, CEN = 1.6, PAR = 0.07, FLOOR = 0.06;
const AX = 1.3, AY1 = 0.78, AH = 1.74;

// Poster slots: flat, 0.48 × 0.64, 0.02 back in a recess, each in a swatch nothing else on the model uses.
const PW = 0.48, PH = 0.64, PZ = 0.68, RECESS = 0.02;
const POSTERS = [[-1.1, 'awnOrange'], [-0.46, 'wallTeal'], [0.46, 'awnPink'], [1.1, 'awnNavy']];

function poster(m, x, c) {
  m.panel(PW, PH, { c, at: [x, RECESS, PZ], g: 0.6 });
  m.frame(PW + 0.032, PH + 0.032, 0.016, 0.007, { c: 'trimDark', at: [x, 0, PZ - 0.016] });
  // A picture light on two arms over the frame.
  for (const s of [-1, 1]) m.bar([x + s * 0.1, 0, PZ + PH + 0.03], [x + s * 0.1, -0.03, PZ + PH + 0.045], 0.005, { c: 'brass' });
  m.box(0.3, 0.018, 0.01, { c: 'brass', at: [x, -0.032, PZ + PH + 0.042] });
  m.box(0.27, 0.01, 0.005, { c: 'lampGlass', at: [x, -0.032, PZ + PH + 0.037] });
}

/** A parapet band on top of a wall panel that ends PAR below `top`, with its coping. */
function parapet(m, x0, x1, top, { d = 0.05, mat = RENDER } = {}) {
  m.box(x1 - x0 + 0.008, d, PAR, { ...mat, at: [(x0 + x1) / 2, d / 2 - 0.004, top - PAR] });
  m.box(x1 - x0 + 0.022, d + 0.014, 0.012, { ...STONE, at: [(x0 + x1) / 2, d / 2 - 0.004, top] });
}

function wing(m, s) {
  // In the wing's facade frame, mirrored for the left one: x runs from the centre bay out to the corner.
  const w = HW - BAY, xc = (BAY + HW) / 2, wx = 1.1;
  const slots = [-0.1, 0, 0.1].map((dx) => ({ x: wx + dx - xc, z: 0.13, w: 0.055, h: 0.3 }));
  m.group({ at: [xc, 0, 0] }, () => {
    wallA(m, w, WING - PAR, [...slots, { x: wx - xc, z: PZ, w: PW, h: PH, depth: RECESS }], RENDER);
    for (const p of slots) win(m, p.x, p.z, p.w, p.h, { glass: 'glassDark', frame: 'trimDark', bars: [0, 3], sill: STONE, fw: 0.008 });
  });
  poster(m, wx, POSTERS[s < 0 ? 0 : 3][1]);
  m.box(w + 0.016, 0.012, 0.05, { c: 'trimDark', at: [xc + 0.004, -0.006, 0] });
  for (const z of [0.51, 0.545, 0.58]) m.box(w, 0.006, 0.012, { ...OX, at: [xc, -0.003, z] });
  // Corner pier with a stepped cap, and three flutes over the poster.
  m.box(0.07, 0.016, WING + 0.03, { ...RENDER, at: [HW - 0.035, -0.008, 0] });
  m.box(0.05, 0.03, 0.03, { ...RENDER, at: [HW - 0.035, -0.002, WING + 0.03] });
  for (const dx of [-0.05, 0, 0.05]) m.box(0.014, 0.008, 0.05, { ...OX, at: [wx + dx, -0.005, WING - PAR + 0.01] });
  parapet(m, BAY, HW, WING);
}

function wingSide(m) {
  // The foyer's end wall, in its own frame (x from the front corner to the auditorium): a porthole and a meter box.
  const w = FB - FY;
  wallA(m, w, WING - PAR, [], RENDER);
  m.box(w + 0.024, 0.012, 0.05, { c: 'trimDark', at: [0, -0.006, 0] });
  for (const z of [0.51, 0.545, 0.58]) m.box(w, 0.006, 0.012, { ...OX, at: [0, -0.003, z] });
  m.lathe([[0.068, 0], [0.068, 0.012], [0.052, 0.012], [0.052, 0.002]], { ...STONE, sides: 12, at: [0, 0, 1.0], rx: 90, capTop: false, capBottom: false });
  m.cyl(0.053, 0.004, { c: 'glassDark', sides: 12, at: [0, 0, 1.0], rx: 90 });
  m.box(0.006, 0.008, 0.104, { c: 'trimDark', at: [0, -0.004, 0.948] });
  m.box(0.104, 0.008, 0.006, { c: 'trimDark', at: [0, -0.004, 0.997] });
  parapet(m, -w / 2, w / 2, WING);
}

function wingBack(m) {
  // The strip of the foyer's back wall that shows beside the auditorium, in its own frame.
  const w = HW - AX;
  wallA(m, w, WING - PAR, [], RENDER);
  m.box(w + 0.012, 0.012, 0.05, { c: 'trimDark', at: [-0.006, -0.006, 0] });
  parapet(m, -w / 2, w / 2, WING);
}

function entrance(m) {
  // Six glazed brass leaves at the back of the recess, a sunburst transom over them.
  const n = 6, lw = 0.118, lh = 0.27, y = 0.085, z0 = FLOOR;
  m.panel(n * lw + 0.06, 0.39, { c: 'brass', at: [0, y + 0.004, z0 - 0.01], g: [0.1, 0.7] });
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * lw, s = i % 2 ? -1 : 1;
    m.panel(lw - 0.022, lh - 0.05, { c: 'glassShop', at: [x, y, z0 + 0.04] });
    m.box(0.008, 0.008, 0.11, { c: 'brass', at: [x + s * (lw / 2 - 0.022), y - 0.008, z0 + 0.1] });
  }
  const tz = z0 + lh + 0.012, th = 0.075;
  m.panel(n * lw - 0.02, th, { c: 'glassShop', at: [0, y, tz] });
  for (let i = -4; i <= 4; i++) strip(m, [[i * 0.02, tz], [i * 0.085, tz + th]], 0.006, y - 0.004, { c: 'brass' });
}

function ticketWindow(m, x) {
  win(m, x, 0.19, 0.11, 0.13, { glass: 'glassShop', frame: 'brass', bars: [0, 0], sill: { c: 'brass' }, fw: 0.01 });
  m.box(0.15, 0.012, 0.032, { ...OX, at: [x, -0.006, 0.35] });
  m.panel(0.1, 0.012, { c: 'brass', at: [x, -0.016, 0.36] });
}

function canopy(m, z) {
  const hw = 0.76, out = 0.3, r = 0.09, n = 4;
  const outline = (g) => {
    const pts = [[-hw - g, 0.02], [hw + g, 0.02]];
    for (let i = 0; i <= n; i++) pts.push([hw - r + (r + g) * Math.cos((i * Math.PI) / 2 / n), -out + r - (r + g) * Math.sin((i * Math.PI) / 2 / n)]);
    for (let i = n; i >= 0; i--) pts.push([-hw + r - (r + g) * Math.cos((i * Math.PI) / 2 / n), -out + r - (r + g) * Math.sin((i * Math.PI) / 2 / n)]);
    return pts;
  };
  m.extrude(outline(0), 0.075, { ...RENDER, at: [0, 0, z], smooth: true });
  m.extrude(outline(0.004), 0.022, { ...OX, at: [0, 0, z + 0.014], smooth: true });
  m.extrude(outline(0.007), 0.007, { c: 'neonPink', at: [0, 0, z + 0.05], smooth: true });
  m.extrude(outline(-0.012), 0.004, { ...FELT, at: [0, 0, z + 0.075], capBottom: false });
  m.panel(0.6, 0.034, { c: 'chalk', at: [0, -out - 0.008, z + 0.008] });
  text(m, 'NOW SHOWING', { h: 0.02, c: 'trimDark', at: [0, -out - 0.008, z + 0.015] });
  for (let i = 0; i < 9; i++) m.box(0.016, 0.016, 0.01, { c: 'lampGlass', at: [(i - 4) * 0.15, -out + 0.03, z - 0.01] });
  for (const s of [-1, 1]) m.rod([s * 0.6, -out + 0.06, z + 0.075], [s * 0.6, 0, z + 0.3], 0.005, { c: 'metalDark', sides: 5 });
}

function fin(m, z0) {
  // The sign tower on the centre bay: stepped shoulders, a fluted head, CINEMA in neon down its face.
  const w = 0.28, d = 0.12, top = 1.96;
  for (const [hw, h] of [[0.62, 0.07], [0.42, 0.14]]) {
    m.box(2 * hw, 0.06, h, { ...RENDER, at: [0, 0.03, CEN] });
    m.box(2 * hw + 0.014, 0.074, 0.012, { ...STONE, at: [0, 0.03, CEN + h] });
  }
  m.box(w, d + 0.06, top - z0, { ...RENDER, at: [0, -d / 2 + 0.03, z0] });
  m.box(w - 0.07, d + 0.02, 0.05, { ...RENDER, at: [0, -d / 2 + 0.03, top] });
  m.box(w - 0.15, d - 0.02, 0.045, { ...RENDER, at: [0, -d / 2 + 0.03, top + 0.05] });
  for (let k = 0; k < 3; k++) m.box(w + 0.01, d + 0.07, 0.012, { ...OX, at: [0, -d / 2 + 0.03, top - 0.035 - k * 0.03] });
  const f = -d;
  m.box(0.2, 0.006, 1.0, { c: 'trimDark', at: [0, f - 0.003, z0 + 0.14] });
  [...'CINEMA'].forEach((ch, i) => text(m, ch, { h: 0.105, c: 'neonYellow', at: [0, f - 0.006, z0 + 0.2 + (5 - i) * 0.155] }));
  for (const s of [-1, 1]) m.box(0.007, 0.007, 0.98, { c: 'neonPink', at: [s * 0.088, f - 0.0085, z0 + 0.15] });
}

function condenser(m, at, rz = 0) {
  m.group({ at, rz }, () => {
    for (const x of [-0.05, 0.05]) m.box(0.012, 0.09, 0.012, { c: 'metalDark', at: [x, 0, 0] });
    m.box(0.14, 0.1, 0.085, { c: 'metal', tint: '#c2c7cc', at: [0, 0, 0.012] });
    m.cyl(0.036, 0.004, { c: 'trimDark', sides: 12, at: [0, 0, 0.097] });
    m.cyl(0.01, 0.009, { c: 'metalMid', sides: 6, at: [0, 0, 0.097] });
    m.panel(0.1, 0.045, { c: 'metalDark', at: [0, -0.054, 0.03], g: [0, 0.5] });
  });
}

function fireStair(m) {
  // In the back wall's frame: a landing at the balcony exit and one steel flight down to the yard.
  const X0 = -0.62, N = 18, run = 0.04, Z = 0.62, rise = (Z - 0.02) / N, y1 = -0.02, y0 = -0.13;
  const steel = { c: 'metalDark' };
  m.box(0.22, y1 - y0, 0.008, { c: 'metalMid', at: [X0 - 0.11, (y0 + y1) / 2, Z - 0.008] });
  // The ground is the last step.
  for (let i = 1; i < N; i++) {
    const x = X0 + (i - 0.5) * run, z = Z - i * rise;
    m.quad([x - run / 2, y0, z], [x + run / 2, y0, z], [x + run / 2, y1, z], [x - run / 2, y1, z], { c: 'metalMid' });
    m.quad([x - run / 2, y0, z - 0.006], [x + run / 2, y0, z - 0.006], [x + run / 2, y0, z], [x - run / 2, y0, z], steel);
  }
  const xe = X0 + N * run;
  for (const y of [y0, y1]) m.bar([X0, y, Z - 0.02], [xe, y, 0.01], 0.006, { ...steel, d: 0.03 });
  const rail = [[xe, y0, 0.14], [X0, y0, Z + 0.12], [X0 - 0.22, y0, Z + 0.12], [X0 - 0.22, y1 + 0.016, Z + 0.12]];
  m.pipe(rail, 0.005, { ...steel, sides: 5 });
  m.pipe(rail.map(([x, y, z]) => [x, y, z - 0.06]), 0.003, { ...steel, sides: 4 });
  for (const t of [0, 0.34, 0.67]) m.rod([xe + (X0 - xe) * t, y0 + 0.004, 0.02 + (Z - 0.02) * t], [xe + (X0 - xe) * t, y0 + 0.004, 0.14 + (Z - 0.02) * t], 0.004, { ...steel, sides: 4 });
  for (const x of [X0 - 0.01, X0 - 0.21]) {
    m.box(0.012, 0.012, Z - 0.008, { ...steel, at: [x, y0 + 0.006, 0] });
    m.rod([x, y0 + 0.004, Z], [x, y0 + 0.004, Z + 0.12], 0.004, { ...steel, sides: 4 });
  }
  m.bar([X0 - 0.21, y0 + 0.006, 0.3], [X0 - 0.21, -0.004, Z - 0.02], 0.008, steel);
}

function bin(m, at, rz, c) {
  m.group({ at, rz }, () => {
    m.box(0.07, 0.085, 0.1, { c, at: [0, 0, 0.012], open: 'b' });
    m.box(0.08, 0.097, 0.01, { c, at: [0, 0.002, 0.112], rx: 3, tint: '#cfcfcf' });
    for (const x of [-0.03, 0.03]) m.cyl(0.012, 0.01, { c: 'rubber', sides: 8, at: [x, 0.04, 0.012], ry: 90 });
  });
}

function auditorium(m) {
  const W = 2 * AX, D = AY1 - FB, WH = AH - PAR;
  const piers = (xs, h = WH - 0.1) => xs.forEach((x) => m.box(0.09, 0.028, h, { ...BRICK, at: [x, -0.014, 0] }));
  const exit = (x, z = 0.03, leaf = 0.1, c = 'doorRed') => {
    for (const s of [-1, 1]) door(m, x + s * leaf / 2, z, leaf, 0.27, { c, frame: 'metalDark', light: null, handle: 'metalLight', panels: [1, 2], step: null, fw: 0.008 });
    m.box(0.07, 0.008, 0.022, { c: 'signGreen', at: [x, -0.004, z + 0.3] });
    m.box(0.02, 0.014, 0.014, { c: 'lampGlass', at: [x, -0.008, z + 0.345] });
  };
  const exitOp = (x, z = 0.03, leaf = 0.1) => ({ x, z, w: 2 * leaf, h: 0.27 });
  m.group({ at: [0, (FB + AY1) / 2, 0] }, () => {
    m.box(W + 0.016, D + 0.016, 0.05, { ...BRICK, tint: '#b9aea6', open: 'b' });
    m.side('s', W, D, () => wallA(m, W, WH, [], BRICK));
    m.side('e', W, D, () => {
      wallA(m, D, WH, [exitOp(0.2)], BRICK);
      exit(0.2);
      m.box(0.26, 0.07, 0.012, { ...TERRAZZO, at: [0.2, -0.035, 0.018] });
      piers([-D / 2 + 0.035, -0.08, D / 2 - 0.035]);
      downpipe(m, -0.3, 0.02, WH, { c: 'metalBlack' });
      m.box(0.1, 0.01, 0.07, { c: 'metalMid', at: [-0.19, -0.005, 1.25], g: [0, 0.6] });
    });
    m.side('w', W, D, () => {
      wallA(m, D, WH, [exitOp(-0.2)], BRICK);
      exit(-0.2);
      m.box(0.26, 0.07, 0.012, { ...TERRAZZO, at: [-0.2, -0.035, 0.018] });
      piers([-D / 2 + 0.035, 0.08, D / 2 - 0.035]);
      downpipe(m, 0.3, 0.02, WH, { c: 'metalBlack' });
      m.box(0.07, 0.03, 0.1, { c: 'metalLight', at: [0.2, -0.015, 0.16] });
      m.box(0.1, 0.01, 0.07, { c: 'metalMid', at: [0.19, -0.005, 1.25], g: [0, 0.6] });
    });
    m.side('n', W, D, () => {
      const stage = { x: 0.78, z: 0.03, w: 0.26, h: 0.3 }, bal = { x: -0.73, z: 0.62, w: 0.1, h: 0.27 };
      wallA(m, W, WH, [stage, bal], BRICK);
      for (const s of [-1, 1]) door(m, 0.78 + s * 0.065, 0.03, 0.13, 0.3, { c: 'garageGrey', frame: 'metalDark', light: null, handle: 'metalDark', panels: [1, 3], step: null, fw: 0.008 });
      m.box(0.34, 0.07, 0.012, { ...TERRAZZO, at: [0.78, -0.035, 0.018] });
      m.box(0.02, 0.014, 0.014, { c: 'lampGlass', at: [0.78, -0.008, 0.38] });
      door(m, -0.73, 0.62, 0.1, 0.27, { c: 'doorRed', frame: 'metalDark', light: null, handle: 'metalLight', panels: [1, 2], step: null, fw: 0.008 });
      m.box(0.07, 0.008, 0.022, { c: 'signGreen', at: [-0.73, -0.004, 0.92] });
      piers([-W / 2 + 0.035, -0.26, 0.42, W / 2 - 0.035]);
      fireStair(m);
      for (const x of [-0.5, 0.1, 0.62]) m.box(0.12, 0.01, 0.07, { c: 'metalMid', at: [x, -0.005, 1.3], g: [0, 0.6] });
      downpipe(m, 1.12, 0.02, WH, { c: 'metalBlack' });
      // The boiler flue climbs the back wall.
      m.cyl(0.014, WH + 0.2, { c: 'metal', tint: '#aab0b6', sides: 8, at: [0.55, -0.024, 0.02] });
      for (const z of [0.5, 1.1, 1.6]) m.box(0.04, 0.024, 0.008, { c: 'metalDark', at: [0.55, -0.012, z] });
      m.cyl(0.02, 0.012, { c: 'metalDark', sides: 8, at: [0.55, -0.024, WH + 0.21] });
      bin(m, [0.36, -0.09, 0.01], 4, 'metalGreen');
      bin(m, [0.46, -0.085, 0.01], -6, 'metalBlue');
      // Film transit cases by the stage door.
      m.box(0.07, 0.07, 0.03, { c: 'metalMid', at: [1.02, -0.07, 0.02], rz: 8 });
      m.box(0.07, 0.07, 0.03, { c: 'metalLight', at: [1.025, -0.072, 0.05], rz: -5 });
    });
    // A rendered frieze under the parapet ties the brick box to the front.
    m.box(W + 0.008, D + 0.008, 0.1, { ...RENDER, at: [0, 0, WH - 0.1], open: 'b' });
    // Parapet, coping and the flat roof with its plant.
    for (const [w, d, x, y] of [[W + 0.008, 0.04, 0, -D / 2 + 0.016], [W + 0.008, 0.04, 0, D / 2 - 0.016], [0.04, D - 0.064, -W / 2 + 0.016, 0], [0.04, D - 0.064, W / 2 - 0.016, 0]]) {
      m.box(w, d, PAR, { ...BRICK, at: [x, y, WH] });
      m.box(w + 0.014, d + (w > 1 ? 0.014 : -0.002), 0.012, { ...STONE, at: [x, y, AH] });
    }
    m.box(W - 0.06, D - 0.06, 0.01, { ...FELT, at: [0, 0, WH - 0.005] });
    const RZ = WH + 0.005;
    condenser(m, [0.55, 0.12, RZ]);
    condenser(m, [0.8, 0.12, RZ]);
    // The duct turns a corner to the fan unit, on sleepers.
    m.box(0.045, 0.3125, 0.045, { c: 'metal', tint: '#b9bec4', at: [0.55, -0.10625, RZ + 0.012] });
    m.box(0.5, 0.045, 0.045, { c: 'metal', tint: '#b9bec4', at: [0.3, -0.24, RZ + 0.012] });
    for (const [x, y, rz] of [[0.55, -0.02, 0], [0.55, -0.16, 0], [0.42, -0.24, 90], [0.2, -0.24, 90]]) m.box(0.065, 0.016, 0.014, { c: 'metalDark', at: [x, y, RZ], rz });
    m.box(0.09, 0.09, 0.07, { c: 'metal', tint: '#c2c7cc', at: [0.03, -0.24, RZ] });
    // Stair head with the roof door, two cowls, a roof light and an aerial.
    m.group({ at: [-0.9, 0.14, RZ] }, () => {
      m.box(0.2, 0.2, 0.3, { ...BRICK });
      m.box(0.224, 0.224, 0.012, { ...STONE, at: [0, 0, 0.3] });
      m.side('s', 0.2, 0.2, () => m.panel(0.085, 0.24, { c: 'garageGrey', at: [0, -0.005, 0.006] }));
    });
    for (const x of [-0.45, -0.2]) {
      m.cyl(0.022, 0.05, { c: 'metalMid', sides: 8, at: [x, 0.1, RZ] });
      m.cyl(0.036, 0.02, { c: 'metalLight', r2: 0.012, sides: 10, at: [x, 0.1, RZ + 0.05] });
    }
    m.box(0.3, 0.16, 0.02, { ...STONE, at: [-0.3, -0.2, RZ] });
    m.sweep([[-0.14, 0.02], [0, 0.06], [0.14, 0.02]], 0.14, { c: 'glassDark', at: [-0.3, -0.2, RZ] });
    m.rod([1.1, -0.25, RZ], [1.1, -0.25, RZ + 0.22], 0.004, { c: 'metalDark', sides: 4 });
    for (const z of [0.14, 0.19]) m.bar([1.05, -0.25, RZ + z], [1.15, -0.25, RZ + z], 0.004, { c: 'metalDark' });
  });
}

function cinema() {
  const m = new Mesh();
  // Wings.
  for (const s of [-1, 1]) {
    m.group({ at: [0, FY, 0], s: [s, 1, 1] }, () => wing(m, s));
    m.group({ at: [s * HW, (FY + FB) / 2, 0], rz: s * 90 }, () => wingSide(m));
    m.group({ at: [0, FB, 0], s: [s, 1, 1] }, () => m.group({ at: [(AX + HW) / 2, 0, 0], rz: 180 }, () => wingBack(m)));
    // The felt stops under the parapets and runs into the auditorium and the centre bay.
    const felt = [[BAY - 0.01, FY + 0.01], [HW - 0.01, FY + 0.01], [HW - 0.01, FB - 0.01], [AX + 0.01, FB - 0.01], [AX + 0.01, FB + 0.004], [BAY - 0.01, FB + 0.004]];
    m.extrude(felt.map(([x, y]) => [s * x, y]), 0.01, { ...FELT, at: [0, 0, WING - PAR - 0.005] });
    // The centre bay's return over the wing roof, and its forward step.
    m.group({ at: [s * BAY, (CY + FB) / 2, WING - PAR], rz: s * 90 }, () => {
      wallA(m, FB - CY, CEN - WING, [], RENDER);
      parapet(m, -(FB - CY) / 2, (FB - CY) / 2, CEN - WING + PAR);
    });
    m.box(0.012, FY - CY, WING - PAR, { ...RENDER, at: [s * (BAY - 0.006), (CY + FY) / 2, 0] });
  }
  // Centre bay.
  m.group({ at: [0, CY, 0] }, () => {
    const ent = { x: 0, z: FLOOR, w: 0.76, h: 0.37, depth: 0.085 };
    const tick = [-0.6, 0.6].map((x) => ({ x, z: 0.19, w: 0.11, h: 0.13 }));
    wallA(m, 2 * BAY, CEN - PAR, [ent, ...tick, ...[-0.46, 0.46].map((x) => ({ x, z: PZ, w: PW, h: PH, depth: RECESS }))], RENDER);
    for (const s of [-1, 1]) m.box(BAY - 0.38 + 0.008, 0.012, 0.05, { c: 'trimDark', at: [s * (BAY + 0.38) / 2, -0.006, 0] });
    entrance(m);
    tick.forEach((p) => ticketWindow(m, p.x));
    poster(m, -0.46, POSTERS[1][1]);
    poster(m, 0.46, POSTERS[2][1]);
    for (const s of [-1, 1]) for (const dx of [-0.05, 0, 0.05]) m.box(0.014, 0.006, 0.07, { ...OX, at: [s * 0.46 + dx, -0.003, 1.4] });
    parapet(m, -BAY, BAY, CEN);
    canopy(m, 0.455);
    fin(m, 0.53);
  });
  m.box(2 * BAY - 0.02, FB - CY - 0.006, 0.01, { ...FELT, at: [0, (CY + FB) / 2 + 0.007, CEN - PAR - 0.005] });
  auditorium(m);

  // Out front: two terrazzo steps, the carpet, planters and rope stanchions.
  m.box(1.0, 0.22, 0.02, { ...TERRAZZO, at: [0, CY - 0.04, 0.02] });
  m.box(0.86, 0.2, 0.02, { ...TERRAZZO, at: [0, CY + 0.01, 0.04] });
  const carpet = { c: 'carpetRed', tint: '#c9a3a3' };
  const cw = 0.2, C = (y0, y1, z) => m.quad([-cw, y0, z], [cw, y0, z], [cw, y1, z], [-cw, y1, z], carpet);
  const R = (y, z0, z1) => m.quad([-cw, y, z0], [cw, y, z0], [cw, y, z1], [-cw, y, z1], carpet);
  // On the ground it is a thin mat with edges of its own.
  const foot = CY - 0.15 - 0.004, MAT = 0.027;
  m.box(2 * cw, foot + 0.97, MAT, { ...carpet, at: [0, (foot - 0.97) / 2, 0], open: 'b' });
  R(foot, MAT, 0.044);
  C(CY - 0.15 - 0.004, CY - 0.09 - 0.004, 0.044);
  R(CY - 0.09 - 0.004, 0.044, 0.064);
  C(CY - 0.09 - 0.004, CY + 0.08, 0.064);
  for (const s of [-1, 1]) {
    const ys = [-0.93, -0.8];
    for (const y of ys) m.lathe([[0.014, 0.02], [0.004, 0.03], [0.004, 0.108], [0.008, 0.116]], { c: 'brass', sides: 6, at: [s * 0.26, y, 0] });
    m.pipe([[s * 0.26, ys[0], 0.106], [s * 0.26, ys[0] * 0.7 + ys[1] * 0.3, 0.09], [s * 0.26, ys[0] * 0.3 + ys[1] * 0.7, 0.09], [s * 0.26, ys[1], 0.106]], 0.004, { ...carpet, sides: 4 });
    m.group({ at: [s * 1.1, FY - 0.07, 0] }, () => {
      m.box(0.34, 0.09, 0.075, { ...TERRAZZO, open: 'b', bevel: 0.006 });
      m.box(0.31, 0.06, 0.008, { c: 'soil', tint: '#7a5e48', at: [0, 0, 0.072] });
      for (const [i, x] of [-0.1, 0, 0.1].entries()) leafMass(m, { at: [x, 0, 0.11], r: 0.042, cards: 7, cell: 1, size: 0.05, seed: 3 + i + s, dark: '#6f8f62', light: '#cfe0a8', detail: 0 });
    });
  }
  return m;
}

export const models = [
  {
    id: 'cinema',
    title: 'Cinema',
    category: 'civic',
    replaces: ['cinema'],
    footprint: [6, 4],
    order: 20,
    notes:
      'A 1930s art-deco picture house: a stepped, symmetrical foyer front in cream render with oxblood speed lines over a black plinth, a sign tower with CINEMA in neon lettering, a round-cornered canopy with a neon tube, a lamp row and a NOW SHOWING board over six glazed brass doors in a recess, two pay-box windows, terrazzo steps and a red carpet between rope stanchions, slot windows and planters on the wings, portholes on the returns; behind it the taller brick auditorium with piers, a rendered frieze, fire exits, a steel escape stair, stage doors, bins, a boiler flue, and on its felt roof a stair head, condensers, ducts, cowls, a roof light and an aerial. Windows are dark glass; only the sign, the canopy lamps and the small exit and picture lights glow. ' +
      'Poster slots: four flat quads 0.48 wide x 0.64 tall, 0.02 back in recesses cut into the wall, facing -y; centres (x, z) left to right: (-1.10, 1.00) at y -0.53 in awnOrange, (-0.46, 1.00) at y -0.57 in wallTeal, (0.46, 1.00) at y -0.57 in awnPink, (1.10, 1.00) at y -0.53 in awnNavy. Each swatch is used nowhere else on the model.',
    ground: true,
    peekViews: [['hero', 38, 30], ['low', -32, 14], ['back', 180, 22], ['top', 0, 89]],
    build: cinema,
  },
];
