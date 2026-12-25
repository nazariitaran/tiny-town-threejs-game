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
const AX = 1.3, AY1 = 0.58, AH = 1.74;

// The escape stair, in the back wall's frame (x along the wall, −y out of it). The game's robot drives up it and off
// the open end, so nothing may stand between YI and YO, over the treads or on the ground beyond FOOT.
// Its pitch line runs from the ground at FOOT to the landing at TOP; the landing ends, open, at END.
const FOOT = 0.95, TOP = -0.2, END = -0.65, DECK = 0.58, GROUND = 0.02;
const YI = -0.036, YO = -0.38, STEPS = 24, RAIL = 0.1375;
const EXIT = -0.425;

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

/** Black and yellow diagonals over an a × b rectangle, cut as neighbouring faces; `at(u, v)` places its points. */
function hazard(m, a, b, n, at) {
  const p = b / n;
  const clip = (pts, side) => pts.flatMap((q, i) => {
    const r = pts[(i + 1) % pts.length], dq = side(q), dr = side(r);
    const cross = (dq > 0 && dr < 0) || (dq < 0 && dr > 0);
    const t = dq / (dq - dr);
    return [...(dq >= 0 ? [q] : []), ...(cross ? [[q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]] : [])];
  });
  for (let k = 0; k * p < a + b; k++) {
    let pts = [[0, 0], [a, 0], [a, b], [0, b]];
    pts = clip(pts, ([u, v]) => u + v - k * p);
    pts = clip(pts, ([u, v]) => (k + 1) * p - u - v);
    if (pts.length > 2) m.poly(pts.map(([u, v]) => at(u, v)), { c: k % 2 ? 'black' : 'signYellow', g: 1 });
  }
}

function fireStair(m) {
  const run = (FOOT - TOP) / STEPS, rise = (DECK - GROUND) / STEPS, k = rise / run;
  const pitch = (x) => GROUND + (FOOT - x) * k;
  const steel = { c: 'metalDark' }, plate = { c: 'greyMid', g: 1 }, rail = { c: 'metalLight' }, yellow = { c: 'signYellow' };

  // Treads, and the ground is the first of them.
  for (let i = 1; i < STEPS; i++) {
    const x1 = FOOT - i * run, x0 = x1 - run - 0.004, z = GROUND + i * rise, a = YO - 0.002, b = YI + 0.002;
    m.quad([x0, a, z], [x1, a, z], [x1, b, z], [x0, b, z], plate);
    m.quad([x1, a, z - 0.009], [x1, b, z - 0.009], [x1, b, z], [x1, a, z], steel);
  }

  // The landing reaches the wall; its open end is a striped loading edge.
  const edge = 0.05, a = YO - 0.002;
  m.quad([END + edge, a, DECK], [TOP, a, DECK], [TOP, 0, DECK], [END + edge, 0, DECK], plate);
  m.quad([TOP, a, DECK - 0.009], [TOP, 0, DECK - 0.009], [TOP, 0, DECK], [TOP, a, DECK], steel);
  hazard(m, edge, -a, 9, (u, v) => [END + u, a + v, DECK]);
  hazard(m, 0.036, -a, 9, (u, v) => [END, a + v, DECK - 0.036 + u]);

  // Stringers: one plate each side of the flight, carried on along the landing.
  const low = 0.036, under = (z) => FOOT - (z + 0.046 - GROUND) / k;
  const stringer = (y, lip) => m.sweep([
    [END + 0.002, DECK - low], [under(DECK - low), DECK - low], [under(0), 0], [FOOT + 0.012, 0], [FOOT + 0.012, pitch(FOOT + 0.012) + 0.012],
    [TOP, DECK + 0.006], ...(lip ? [[END + 0.002, DECK + 0.006]] : [[TOP, DECK - 0.012], [END + 0.002, DECK - 0.012]]),
  ], 0.01, { ...steel, at: [0, y, 0] });
  stringer(YO - 0.005, true);
  stringer(YI + 0.005, false);

  // Trestles under the landing and halfway up the flight, braced.
  const yo = YO - 0.001, yi = YI + 0.003;
  const trestle = (x, top) => {
    for (const y of [yo, yi]) {
      m.box(0.014, 0.014, top, { ...steel, at: [x, y, 0] });
      m.box(0.03, 0.024, 0.03, { ...STONE, at: [x, y, 0], open: 'b' });
    }
    m.box(0.01, yi - yo, 0.02, { ...steel, at: [x, (yo + yi) / 2, top - 0.034] });
  };
  const X = [END + 0.014, TOP - 0.012], mid = 0.4;
  X.forEach((x) => trestle(x, DECK - low + 0.004));
  trestle(mid, pitch(mid) - 0.036);
  m.bar([X[0], yo - 0.003, 0.09], [X[1], yo - 0.003, DECK - 0.07], 0.006, steel);
  m.bar([X[1], yo + 0.003, 0.09], [X[0], yo + 0.003, DECK - 0.07], 0.006, steel);
  m.bar([X[1], yo, 0.3], [TOP + 0.13, yo, pitch(TOP + 0.13) - 0.036], 0.008, steel);

  // The outer railing, up the flight and along the landing to a yellow post at the open end.
  const yr = YO - 0.005, line = (h) => [[FOOT - 0.01, yr, pitch(FOOT - 0.01) + h], [TOP, yr, DECK + h], [END + 0.008, yr, DECK + h]];
  m.pipe([[FOOT + 0.02, yr, GROUND + RAIL - 0.035], ...line(RAIL)], 0.006, { ...rail, sides: 6 });
  for (const h of [0.05, 0.094]) m.pipe(line(h), 0.0032, { ...rail, sides: 4 });
  for (let i = 0; i <= 6; i++) {
    const x = FOOT - 0.01 + (TOP - FOOT + 0.01) * (i / 6);
    m.rod([x, yr, pitch(x) - 0.004], [x, yr, pitch(x) + RAIL], 0.0045, { ...rail, sides: 5 });
  }
  m.rod([(TOP + END) / 2, yr, DECK], [(TOP + END) / 2, yr, DECK + RAIL], 0.0045, { ...rail, sides: 5 });
  m.box(0.015, 0.014, RAIL + 0.012, { ...yellow, at: [END + 0.008, yr + 0.002, DECK + 0.002] });

  // A handrail on the wall side.
  const yw = -0.021, hold = (x) => pitch(Math.max(x, TOP)) + 0.115;
  m.pipe([[FOOT - 0.02, yw, hold(FOOT - 0.02)], [TOP, yw, hold(TOP)], [EXIT + 0.13, yw, hold(TOP)]], 0.005, { ...rail, sides: 5 });
  for (const x of [0.88, 0.62, 0.36, 0.1, -0.16]) m.rod([x, 0.002, hold(x) - 0.02], [x, yw, hold(x) - 0.002], 0.003, { ...rail, sides: 4 });

  // The loading gate, swung right back and hooked to the wall past the open end.
  const g0 = END - 0.012, g1 = g0 - 0.335, z0 = DECK + 0.012, z1 = DECK + RAIL;
  m.box(0.015, 0.014, RAIL + 0.012, { ...yellow, at: [END + 0.008, -0.019, DECK + 0.002] });
  m.pipe([[g0, yw, z0], [g1, yw, z0], [g1, yw, z1], [g0, yw, z1], [g0, yw, z0]], 0.0055, { ...yellow, sides: 5 });
  for (let i = 1; i < 5; i++) m.rod([g0 + (g1 - g0) * i / 5, yw, z0], [g0 + (g1 - g0) * i / 5, yw, z1], 0.0032, { ...yellow, sides: 4 });
  for (const z of [z0 + 0.02, z1 - 0.02]) m.box(0.016, 0.008, 0.01, { ...steel, at: [END - 0.0065, yw, z - 0.005] });
  m.box(0.01, 0.026, 0.01, { ...steel, at: [g1 + 0.03, -0.012, z1 - 0.004] });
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
      wallA(m, D, WH, [exitOp(0.13)], BRICK);
      exit(0.13);
      m.box(0.24, 0.07, 0.012, { ...TERRAZZO, at: [0.13, -0.035, 0.018] });
      piers([-D / 2 + 0.035, -0.06, D / 2 - 0.035]);
      downpipe(m, -0.235, 0.02, WH, { c: 'metalBlack' });
      m.box(0.1, 0.01, 0.07, { c: 'metalMid', at: [-0.165, -0.005, 1.25], g: [0, 0.6] });
    });
    m.side('w', W, D, () => {
      wallA(m, D, WH, [exitOp(-0.13)], BRICK);
      exit(-0.13);
      m.box(0.24, 0.07, 0.012, { ...TERRAZZO, at: [-0.13, -0.035, 0.018] });
      piers([-D / 2 + 0.035, 0.06, D / 2 - 0.035]);
      downpipe(m, 0.235, 0.02, WH, { c: 'metalBlack' });
      m.box(0.07, 0.03, 0.1, { c: 'metalLight', at: [0.165, -0.015, 0.16] });
      m.box(0.1, 0.01, 0.07, { c: 'metalMid', at: [0.165, -0.005, 1.25], g: [0, 0.6] });
    });
    m.side('n', W, D, () => {
      const stage = { x: -0.98, z: 0.03, w: 0.26, h: 0.3 }, bal = { x: EXIT, z: DECK, w: 0.2, h: 0.27 };
      const COURSE = 0.98, corner = W / 2 - 0.035;
      wallA(m, W, WH, [stage, bal], BRICK);
      for (const s of [-1, 1]) door(m, stage.x + s * 0.065, 0.03, 0.13, 0.3, { c: 'garageGrey', frame: 'metalDark', light: null, handle: 'metalDark', panels: [1, 3], step: null, fw: 0.008 });
      m.box(0.32, 0.07, 0.012, { ...TERRAZZO, at: [stage.x, -0.035, 0.018] });
      m.box(0.02, 0.014, 0.014, { c: 'lampGlass', at: [stage.x, -0.008, 0.4] });
      m.box(0.17, 0.006, 0.03, { c: 'trimDark', at: [stage.x, -0.003, 0.35] });
      text(m, 'STAGE DOOR', { h: 0.016, c: 'chalk', at: [stage.x, -0.006, 0.357] });
      exit(EXIT, DECK);
      fireStair(m);
      // The corner piers run full height. The others start on a stone course, clear of the stair.
      piers([-corner, corner]);
      m.box(2 * corner - 0.09, 0.02, 0.03, { ...STONE, at: [0, -0.01, COURSE] });
      for (const x of [-0.42, 0.42]) m.box(0.09, 0.016, WH - 0.1 - COURSE - 0.03, { ...BRICK, at: [x, -0.008, COURSE + 0.03] });
      for (const x of [-0.82, 0, 0.82]) m.box(0.12, 0.01, 0.07, { c: 'metalMid', at: [x, -0.005, 1.3], g: [0, 0.6] });
      // The boiler room breathes through a louvre under the landing.
      m.box(0.2, 0.01, 0.16, { c: 'metalMid', at: [EXIT, -0.005, 0.16], g: [0, 0.6] });
      for (let i = 0; i < 5; i++) m.box(0.18, 0.006, 0.008, { c: 'metalDark', at: [EXIT, -0.013, 0.178 + i * 0.028] });
      downpipe(m, -1.19, 0.02, WH, { c: 'metalBlack' });
      // The boiler flue leaves the wall over the course and climbs past the parapet.
      const fx = 0.58, fz = 1.08;
      m.box(0.05, 0.008, 0.05, { c: 'metalDark', at: [fx, -0.004, fz - 0.007] });
      m.rod([fx, 0, fz + 0.018], [fx, -0.024, fz + 0.018], 0.012, { c: 'metal', tint: '#aab0b6', sides: 8 });
      m.cyl(0.014, WH + 0.22 - fz, { c: 'metal', tint: '#aab0b6', sides: 8, at: [fx, -0.024, fz] });
      for (const z of [1.25, 1.52]) m.box(0.04, 0.024, 0.008, { c: 'metalDark', at: [fx, -0.012, z] });
      m.cyl(0.02, 0.012, { c: 'metalDark', sides: 8, at: [fx, -0.024, WH + 0.21] });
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
      'A 1930s art-deco picture house: a stepped, symmetrical foyer front in cream render with oxblood speed lines over a black plinth, a sign tower with CINEMA in neon lettering, a round-cornered canopy with a neon tube, a lamp row and a NOW SHOWING board over six glazed brass doors in a recess, two pay-box windows, terrazzo steps and a red carpet between rope stanchions, slot windows and planters on the wings, portholes on the returns; behind it the taller brick auditorium with piers, a rendered frieze, fire exits, a labelled stage door, a louvred boiler room and a flue; along its back wall a wide steel escape stair climbs 4.5 m in one straight flight to a landing at a double exit door, railed on the outside only, its far end an open loading edge with hazard stripes and the yellow gate swung back against the wall (the robot can drive up it and jump off, so the stair, the landing and the ground at its foot stay clear); on its felt roof a stair head, condensers, ducts, cowls, a roof light and an aerial. Windows are dark glass; only the sign, the canopy lamps and the small exit and picture lights glow. ' +
      'Poster slots: four flat quads 0.48 wide x 0.64 tall, 0.02 back in recesses cut into the wall, facing -y; centres (x, z) left to right: (-1.10, 1.00) at y -0.53 in awnOrange, (-0.46, 1.00) at y -0.57 in wallTeal, (0.46, 1.00) at y -0.57 in awnPink, (1.10, 1.00) at y -0.53 in awnNavy. Each swatch is used nowhere else on the model.',
    ground: true,
    peekViews: [['hero', 38, 30], ['low', -32, 14], ['back', 180, 22], ['stair', 146, 34], ['yard', 208, 24], ['top', 0, 89]],
    build: cinema,
  },
];
