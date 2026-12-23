import { Mesh } from 'kit/mesh.js';
import { wall, win, door, roof, chimney, downpipe, text } from 'kit/real.js';
import { leafMass } from 'kit/flora.js';
import { glazing, glassDoor, canvasAwning, wheelieBin, produceCrate, carton, condenser, aBoard, wallBox, GLASS_SHOP } from 'models/shops/_lib.js';

const GREEN = { c: 'doorGreen', tint: '#a3b8aa' };
const GREEN_DK = { c: 'doorGreen', tint: '#869a8d' };
const STONE = { c: 'concrete', tint: '#d9d4c8' };
const PAVING = { c: 'paving', tint: '#cfc8ba' };
const Z1 = 0.455, Z2 = 0.82, FLOOR = 0.047, HEAD = 0.35, PW = 0.04;

// A painted timber shop front on a wall frame, from xL to xR in an opening cut up to z = 0.445:
// pilasters with consoles, a fascia and cornice, and bays = [{ x0, x1, panes } | { x0, x1, door: true }].
function timberFront(m, xL, xR, { bays, sign = null, signH = 0.04, pil = [true, true] }) {
  const xc = (xL + xR) / 2, a = xL + (pil[0] ? PW : 0), b = xR - (pil[1] ? PW : 0);
  m.box(xR - xL, 0.036, 0.084, { ...GREEN, at: [xc, 0.006, HEAD] });
  m.box(xR - xL + 0.02, 0.05, 0.016, { ...GREEN, at: [xc, -0.004, 0.432] });
  m.box(xR - xL + 0.028, 0.058, 0.005, { c: 'metalDark', at: [xc, -0.004, 0.448] });
  if (sign) text(m, sign, { h: signH, c: 'trimCream', at: [(a + b) / 2, -0.012, HEAD + (0.082 - signH) / 2] });
  for (const [on, x] of [[pil[0], xL + PW / 2], [pil[1], xR - PW / 2]]) {
    if (!on) continue;
    m.box(PW, 0.04, HEAD, { ...GREEN, at: [x, 0.004, 0] });
    // The base is as wide as the brick plinth is proud of the wall, so that an end pilaster's side lies in the plinth's.
    m.box(PW + 0.012, 0.046, 0.05, { ...GREEN, at: [x, 0.003, 0] });
    m.panel(PW - 0.018, 0.23, { ...GREEN_DK, at: [x, -0.02, 0.08] });
    m.box(PW + 0.008, 0.058, 0.098, { ...GREEN, at: [x, -0.005, HEAD] });
    m.box(PW + 0.016, 0.066, 0.01, { ...GREEN, at: [x, -0.005, 0.448] });
  }
  for (const bay of bays) {
    const w = bay.x1 - bay.x0, c = (bay.x0 + bay.x1) / 2;
    if (!bay.door) {
      m.box(w, 0.034, 0.078, { ...GREEN, at: [c, 0.007, 0] });
      for (let i = 0; i < bay.panes; i++) m.panel((w / bay.panes) * 0.78, 0.036, { ...GREEN_DK, at: [bay.x0 + (w * (i + 0.5)) / bay.panes, -0.014, 0.026] });
      m.box(w, 0.038, 0.008, { ...GREEN, at: [c, 0.003, 0.078] });
      glazing(m, c, 0.086, w, HEAD - 0.086, { depth: 0.018, panes: bay.panes, transom: 0.048, frame: GREEN, glass: GLASS_SHOP, fw: 0.011, bw: 0.008 });
      continue;
    }
    // A recessed doorway: tiled threshold, glazed cheeks over timber, the door and a fanlight.
    // Its cheeks start at the face of the window frames beside it and run into the back of the recess.
    const R = 0.05, B = R + 0.004, F = 0.005, dz = HEAD - FLOOR;
    m.box(w, B + 0.032, FLOOR, { c: 'pooltile', tint: '#a9a79f', at: [c, B / 2 - 0.014, 0], uv: { scale: 0.35 } });
    for (const [x, s] of [[bay.x0, 1], [bay.x1, -1]]) {
      const q = (z0, z1, o) => (s > 0 ? m.quad([x, F, z0], [x, B, z0], [x, B, z1], [x, F, z1], o) : m.quad([x, B, z0], [x, F, z0], [x, F, z1], [x, B, z1], o));
      q(FLOOR, 0.09, { ...GREEN, g: 0.6 });
      q(0.09, HEAD, GLASS_SHOP);
    }
    m.panel(w, dz, { ...GREEN, at: [c, B, FLOOR] });
    glassDoor(m, c, FLOOR, 0.116, 0.252, { depth: R + 0.005, c: GREEN, glass: GLASS_SHOP, handle: 'brass', kick: 0.04, side: -1 });
    m.panel(0.1, dz - 0.268, { ...GLASS_SHOP, at: [c, R, FLOOR + 0.26] });
    m.panel(0.05, 0.018, { c: 'white', at: [c, R - 0.004, FLOOR + 0.15] });
    m.panel(0.04, 0.006, { c: 'signRed', at: [c, R - 0.008, FLOOR + 0.156] });
  }
}

// A projecting sign on a wrought-iron bracket, hanging from z: a board painted on both faces with an apple.
function hangingSign(m, x, z) {
  m.bar([x, 0, z], [x, -0.13, z], 0.006, { c: 'metalBlack' });
  m.bar([x, -0.002, z - 0.045], [x, -0.034, z - 0.004], 0.004, { c: 'metalBlack' });
  for (const y of [-0.05, -0.11]) m.bar([x, y, z - 0.016], [x, y, z], 0.003, { c: 'metalBlack' });
  const y0 = -0.122, y1 = -0.038, z0 = z - 0.09, z1 = z - 0.016;
  m.box(0.008, y1 - y0, z1 - z0, { ...GREEN, at: [x, (y0 + y1) / 2, z0] });
  for (const s of [-1, 1]) {
    const px = x + s * 0.008, i = 0.008;
    const pts = [[px, y0 + i, z0 + i], [px, y1 - i, z0 + i], [px, y1 - i, z1 - i], [px, y0 + i, z1 - i]];
    m.poly(s > 0 ? pts : pts.reverse(), { c: 'trimCream' });
    m.sphere(0.017, { c: 'tomato', seg: 8, rings: 5, at: [x + s * 0.009, -0.08, z - 0.056], s: [0.3, 1, 0.95] });
    m.box(0.003, 0.012, 0.006, { c: 'leaf', at: [x + s * 0.011, -0.074, z - 0.04], rx: 25 });
  }
}

function newsRack(m, { at, rz = 0 }) {
  m.group({ at, rz }, () => {
    for (const s of [-1, 1]) m.bar([s * 0.042, 0, 0], [s * 0.042, 0.036, 0.14], 0.004, { c: 'metalDark' });
    const heads = ['signRed', 'trimDark', 'signBlue'];
    for (let k = 0; k < 3; k++) {
      m.group({ at: [0, 0.004 + k * 0.011, 0.014 + k * 0.042], rx: -14 }, () => {
        m.box(0.09, 0.016, 0.004, { c: 'metalDark', at: [0, -0.008, -0.002] });
        for (const s of [-1, 1]) {
          m.box(0.037, 0.006, 0.04, { c: 'chalk', at: [s * 0.021, -0.004, 0.002] });
          m.panel(0.033, 0.008, { c: heads[(k + (s > 0 ? 1 : 0)) % 3], at: [s * 0.021, -0.011, 0.031] });
        }
      });
    }
  });
}

function bucket(m, at, seed) {
  m.cyl(0.013, 0.032, { c: 'metalLight', r2: 0.017, sides: 8, at });
  leafMass(m, { at: [at[0], at[1], at[2] + 0.046], r: 0.02, cards: 6, cell: 3, size: 0.046, seed, detail: 0, dark: '#8fa87a' });
}

function cornerShop() {
  const m = new Mesh();
  const W = 1.0, D = 0.84, CX = -0.1, CY = 0.1, hw = W / 2, hd = D / 2;
  const brick = { c: 'brick' };
  const sash = (x, z, w, h, o = {}) => win(m, x, z, w, h, { glass: 'glassDark', bars: [1, 1], lintel: STONE, ...o });
  const hole = (x, z, w, h) => ({ x, z, w, h });

  // Paving along the shop front and the side street, a concrete yard behind.
  m.extrude([[-0.72, -0.72], [0.72, -0.72], [0.72, 0.56], [0.4, 0.56], [0.4, -0.32], [-0.72, -0.32]], 0.03, { ...PAVING, capBottom: false });
  m.box(0.76, 0.2, 0.026, { c: 'concrete', tint: '#bdb7aa', at: [0.02, 0.62, 0], open: 'b' });

  m.group({ at: [CX, CY, 0] }, () => {
    m.box(W + 0.012, D + 0.012, 0.042, { c: 'brickDark', open: 'b' });
    m.box(W + 0.016, D + 0.016, 0.012, { ...STONE, at: [0, 0, Z1 - 0.004] });
    m.box(W + 0.014, D + 0.014, 0.014, { c: 'brickDark', at: [0, 0, Z2 - 0.014], uv: { off: [0.1, 0.3] } });
    roof(m, { type: 'hip', w: W, d: D, rise: 0.25, c: 'slate', tint: '#626a78', at: [0, 0, Z2], over: 0.05 });
    chimney(m, { w: 0.085, d: 0.11, h: Z2 + 0.33, at: [-0.39, 0.02, 0], pots: 2 });
    // A television aerial on two brackets off the stack, clear of its oversailing courses, and a rooflight over the stairs.
    const AX = -0.334;
    m.rod([AX, 0.02, Z2 + 0.22], [AX, 0.02, Z2 + 0.46], 0.0035, { c: 'metalMid', sides: 4 });
    for (const z of [0.24, 0.28]) m.box(0.022, 0.014, 0.006, { c: 'metalMid', at: [AX - 0.0045, 0.02, Z2 + z] });
    m.rod([AX, -0.05, Z2 + 0.44], [AX, 0.09, Z2 + 0.44], 0.0025, { c: 'metalMid', sides: 3 });
    for (let i = 0; i < 5; i++) m.rod([AX - 0.03, -0.04 + i * 0.03, Z2 + 0.44], [AX + 0.03, -0.04 + i * 0.03, Z2 + 0.44], 0.002, { c: 'metalMid', sides: 3 });
    m.group({ at: [0.12, hd - 0.21, Z2 + 0.133], rx: -30.8 }, () => {
      m.box(0.085, 0.11, 0.008, { c: 'metalDark' });
      m.decal(0.065, 0.09, { c: 'glassDark', at: [0, 0, 0.012] });
    });

    // The corner post both shop fronts meet on.
    m.group({ at: [hw, -hd, 0] }, () => {
      m.box(0.056, 0.056, HEAD, { ...GREEN, at: [-0.012, 0.012, 0] });
      m.box(0.064, 0.064, 0.05, { ...GREEN, at: [-0.012, 0.012, 0] });
      m.box(0.08, 0.08, 0.098, { ...GREEN, at: [-0.006, 0.006, HEAD] });
      m.box(0.088, 0.088, 0.01, { ...GREEN, at: [-0.006, 0.006, 0.448] });
    });

    m.side('s', W, D, () => {
      const ups = [-0.3, 0, 0.3].map((x) => hole(x, 0.57, 0.125, 0.19));
      wall(m, W, Z2, [hole(0, 0, W, 0.445), ...ups], brick);
      timberFront(m, -hw, hw - PW, { pil: [true, false], sign: 'CORNER SHOP', signH: 0.042, bays: [{ x0: -0.46, x1: 0.05, panes: 3 }, { x0: 0.05, x1: 0.2, door: true }, { x0: 0.2, x1: 0.46, panes: 2 }] });
      ups.forEach((p, i) => {
        sash(p.x, p.z, p.w, p.h, i === 1 ? {} : { bars: [0, 1] });
        if (i !== 1) m.panel(p.w - 0.026, p.h * 0.3, { c: 'trimCream', at: [p.x, 0.015, p.z + p.h * 0.62] });
      });
      canvasAwning(m, -0.205, HEAD - 0.002, 0.52, { out: 0.17, drop: 0.07, stripes: 9, tints: ['#44705a', '#eee5d0'] });
      hangingSign(m, 0.15, 0.74);
      // Posters in the window.
      m.panel(0.05, 0.065, { c: 'signYellow', at: [0.4, 0.009, 0.11] });
      m.panel(0.04, 0.012, { c: 'signRed', at: [0.4, 0.005, 0.15] });
      m.panel(0.045, 0.05, { c: 'white', at: [0.27, 0.009, 0.2] });
      m.panel(0.035, 0.008, { c: 'signBlue', at: [0.27, 0.005, 0.232] });
    });

    m.side('e', W, D, () => {
      const ups = [-0.2, 0.2].map((x) => hole(x, 0.57, 0.125, 0.19));
      wall(m, D, Z2, [hole(-0.23, 0, 0.38, 0.445), hole(0.2, FLOOR, 0.115, 0.265), ...ups], brick);
      timberFront(m, -hd + PW, -0.04, { pil: [false, true], sign: 'GROCERIES', signH: 0.032, bays: [{ x0: -hd + PW, x1: -0.08, panes: 2 }] });
      ups.forEach((p) => sash(p.x, p.z, p.w, p.h));
      // The doors' steps are blocks that stand in the ground, not slabs hanging at floor level.
      door(m, 0.2, FLOOR, 0.115, 0.265, { c: 'doorRed', light: 'glassDark', step: null });
      m.box(0.165, 0.05, FLOOR - 0.028, { c: 'concrete', tint: '#cfc9bc', at: [0.2, -0.025, 0.028] });
      m.box(0.022, 0.004, 0.008, { c: 'brass', at: [0.2, 0.017, FLOOR + 0.1] });
      m.box(0.16, 0.05, 0.008, { ...STONE, at: [0.2, -0.025, FLOOR + 0.285] });
      for (const s of [-1, 1]) m.bar([0.2 + s * 0.07, -0.002, FLOOR + 0.25], [0.2 + s * 0.07, -0.04, FLOOR + 0.283], 0.007, { c: 'trimWhite' });
      // A wall post box and the flat's light.
      m.box(0.034, 0.02, 0.05, { c: 'postRed', at: [0.055, -0.01, 0.14], bevel: 0.003 });
      m.panel(0.02, 0.004, { c: 'black', at: [0.055, -0.024, 0.172] });
      m.box(0.014, 0.014, 0.022, { c: 'metalBlack', at: [0.3, -0.007, 0.27] });
      m.panel(0.01, 0.014, { c: 'cream', at: [0.3, -0.014, 0.272] });
      downpipe(m, 0.385, 0.03, Z2 - 0.012, { c: 'metalBlack' });
      // A bay tree in a pot by the flat's door and a bench on the side street.
      m.cyl(0.02, 0.04, { c: 'terracottaPot', r2: 0.026, sides: 10, at: [0.1, -0.045, 0.03] });
      m.cyl(0.004, 0.06, { c: 'trunkDark', sides: 4, at: [0.1, -0.045, 0.07] });
      leafMass(m, { at: [0.1, -0.045, 0.155], r: 0.034, cards: 8, cell: 1, size: 0.06, seed: 7, detail: 0, dark: '#7d9a66' });
      m.group({ at: [-0.02, -0.2, 0.03], rz: 180 }, () => {
        m.box(0.17, 0.045, 0.006, { c: 'planks', tint: '#8a6244', at: [0, 0, 0.05], uv: { scale: 0.3 } });
        m.box(0.17, 0.006, 0.035, { c: 'planks', tint: '#8a6244', at: [0, 0.024, 0.07], uv: { scale: 0.3 } });
        for (const s of [-1, 1]) {
          m.box(0.008, 0.04, 0.05, { c: 'metalBlack', at: [s * 0.07, 0, 0] });
          m.box(0.008, 0.006, 0.022, { c: 'metalBlack', at: [s * 0.07, 0.024, 0.05] });
        }
      });
    });

    m.side('w', W, D, () => {
      wall(m, D, Z2, [hole(-0.22, 0.2, 0.12, 0.09)], brick);
      win(m, -0.22, 0.2, 0.12, 0.09, { glass: 'glassDark', bars: [2, 0], lintel: STONE });
      // A painted advertisement on the blind wall.
      // Painted on the brick: both panels lie in the wall's plane, which finish cuts out under them.
      m.panel(0.46, 0.2, { ...GREEN, at: [0.05, 0, 0.545] });
      m.panel(0.44, 0.18, { c: 'plaster', tint: '#ece0c4', at: [0.05, 0, 0.555] });
      text(m, 'FRUIT & VEG', { h: 0.042, c: 'doorGreen', tint: '#a3b8aa', at: [0.05, 0, 0.645] });
      text(m, 'FRESH EVERY DAY', { h: 0.022, c: 'signRed', at: [0.05, 0, 0.588] });
      wallBox(m, 0.3, 0.08, 0.05, 0.07, { c: 'trimWhite' });
      wallBox(m, 0.05, 0.3, 0.035, 0.03, { c: 'metalLight', louvres: 3 });
      downpipe(m, -0.385, 0.03, Z2 - 0.012, { c: 'metalBlack' });
    });

    m.side('n', W, D, () => {
      const ops = [hole(-0.27, FLOOR, 0.105, 0.255), hole(0.12, 0.17, 0.15, 0.13), hole(-0.2, 0.57, 0.125, 0.19), hole(0.24, 0.62, 0.085, 0.11)];
      wall(m, W, Z2, ops, brick);
      door(m, -0.27, FLOOR, 0.105, 0.255, { c: 'doorWood', light: null, panels: [1, 2], step: null });
      m.box(0.155, 0.05, FLOOR - 0.024, { c: 'concrete', tint: '#cfc9bc', at: [-0.27, -0.025, 0.024] });
      sash(0.12, 0.17, 0.15, 0.13, { bars: [2, 0] });
      for (let i = 0; i < 4; i++) m.bar([0.063 + i * 0.038, 0.004, 0.17], [0.063 + i * 0.038, 0.004, 0.3], 0.003, { c: 'metalBlack' });
      sash(-0.2, 0.57, 0.125, 0.19);
      sash(0.24, 0.62, 0.085, 0.11, { bars: [0, 0], glass: 'glassShop' });
      // Extract fan, soil pipe, a dish and the chiller's condenser on brackets.
      m.box(0.05, 0.016, 0.05, { c: 'metalLight', at: [-0.06, -0.008, 0.33] });
      m.cyl(0.018, 0.004, { c: 'metalDark', sides: 10, at: [-0.06, -0.017, 0.355], rx: 90 });
      m.pipe([[0.38, -0.01, 0.03], [0.38, -0.01, 0.5], [0.38, -0.01, Z2 - 0.03]], 0.008, { c: 'metalBlack', sides: 6 });
      m.bar([0.02, 0, 0.76], [0.02, -0.03, 0.775], 0.005, { c: 'metalMid' });
      m.lathe([[0.03, 0.016], [0.022, 0.006], [0, 0]], { c: 'metalWhite', sides: 10, at: [0.02, -0.03, 0.775], rx: 62, capBottom: false, smooth: 'all' });
      condenser(m, { at: [0.36, -0.03, 0.34], rz: 0 });
      for (const s of [-1, 1]) m.bar([0.36 + s * 0.04, 0, 0.335], [0.36 + s * 0.04, -0.05, 0.335], 0.005, { c: 'metalDark' });
    });

    // Bins, flattened boxes and stacked trays by the back door.
    wheelieBin(m, { at: [-0.03, hd + 0.07, 0.026], rz: 180, c: 'metalGreen' });
    wheelieBin(m, { at: [0.07, hd + 0.072, 0.026], rz: 174, c: 'charcoalGrill', lid: 'metalBlue' });
    carton(m, { at: [0.465, hd + 0.05, 0.026], rz: 8 });
    carton(m, { at: [0.46, hd + 0.05, 0.066], rz: -10, w: 0.05, d: 0.04, h: 0.03 });
    for (let k = 0; k < 3; k++) m.box(0.075, 0.05, 0.022, { c: k === 1 ? 'playBlue' : 'playGreen', at: [0.39, hd + 0.045, 0.026 + k * 0.024], rz: k * 4 - 3 });

    // Out front: produce on a stepped stand under the awning, flower buckets, the papers and a headline board.
    const fy = -hd;
    m.box(0.36, 0.062, 0.07, { c: 'planks', tint: '#7d6248', at: [-0.205, fy - 0.045, 0.03], open: 'b' });
    m.box(0.36, 0.06, 0.036, { c: 'planks', tint: '#7d6248', at: [-0.205, fy - 0.106, 0.03], open: 'b' });
    const produce = [['flowerOrange'], ['tomato', 'lettuce'], ['flowerYellow'], ['lettuce', 'leafLime'], ['tomato'], ['flowerPurple', 'flowerRed'], ['leafLime', 'flowerYellow'], ['flowerOrange', 'woodLight']];
    produce.forEach((fruit, i) => {
      const row = i < 4 ? 0 : 1;
      produceCrate(m, { at: [-0.34 + (i % 4) * 0.09, fy - 0.045 - row * 0.061, row ? 0.07 : 0.104], rx: 13, fruit, seed: i + 1 });
    });
    bucket(m, [-0.44, fy - 0.035, 0.03], 2);
    bucket(m, [-0.425, fy - 0.085, 0.03], 5);
    newsRack(m, { at: [0.33, fy - 0.045, 0.03] });
    aBoard(m, { at: [0.52, fy - 0.24, 0.03], rz: 28, word: 'NEWS', face: 'chalk', ink: 'trimDark', head: 'signRed', c: 'metalDark', lines: 2 });
  });
  return m;
}

export const models = [
  {
    id: 'corner-shop',
    title: 'Corner shop',
    category: 'shops',
    replaces: ['corner-shop'],
    footprint: [3, 3],
    order: 10,
    notes: 'A two-storey red-brick corner shop with a flat above under a slate hip roof: a green painted timber shop front on both street sides (pilasters, stallriser, recessed doorway, fascia lettering), a striped canvas awning over crates of produce, a hanging apple sign, papers and a headline board outside, the flat\'s red door and a wall post box on the side street, a painted advertisement on the blind wall, bins and a condenser in the yard behind.',
    build: cornerShop,
  },
];
