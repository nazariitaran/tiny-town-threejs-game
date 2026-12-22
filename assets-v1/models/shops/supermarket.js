import { Mesh } from 'kit/mesh.js';
import { win, door, pixelText } from 'kit/arch.js';
import { glazing, glassDoor, blockText, carton, acUnit, roofVent, flatRoof, downpipe, planter, bollard } from 'models/shops/_lib.js';

const BRAND = 'playOrange', DARK = 'wallCharcoal', STEEL = 'metalDark';

// One shopping trolley, its handle to +x; they nest along x.
function trolley() {
  const t = new Mesh();
  t.box(0.1, 0.064, 0.016, { c: 'metalBlack', at: [0, 0, 0.004] });
  t.box(0.012, 0.06, 0.07, { c: 'chrome', at: [0.045, 0, 0.018], g: [0.2, 1] });
  t.cyl(0.046, 0.055, { c: 'chrome', r2: 0.058, sides: 4, smooth: false, s: [1.45, 1, 1], at: [0, 0, 0.06] });
  t.decal(0.1, 0.066, { c: 'metalMid', at: [0, 0, 0.1185] });
  t.box(0.014, 0.088, 0.014, { c: BRAND, at: [0.068, 0, 0.122] });
  return t;
}

// A four-wheel trade bin with a sloping lid, its front to −y.
function tradeBin(m, { at, rz = 0, c = 'metalGreen', lid = 'metalDark' }) {
  m.group({ at, rz }, () => {
    for (const sx of [-1, 1]) m.box(0.03, 0.11, 0.022, { c: 'tyre', at: [sx * 0.075, 0, 0] });
    m.box(0.21, 0.14, 0.12, { c, at: [0, 0, 0.02], bevel: 0.008 });
    m.sweep([[-0.075, 0], [0.075, 0], [0.075, 0.045], [-0.075, 0.016]], 0.22, { c: lid, at: [0, 0, 0.138], rz: 90 });
    m.box(0.07, 0.01, 0.012, { c: 'black', at: [0, -0.076, 0.105] });
  });
}

function pallet(m, { at, rz = 0, n = 1 }) {
  m.group({ at, rz }, () => {
    for (let k = 0; k < n; k++) {
      m.box(0.17, 0.14, 0.012, { c: 'woodLight', at: [0, 0, k * 0.034 + 0.02] });
      for (const sx of [-1, 0, 1]) m.box(0.022, 0.14, 0.02, { c: 'woodMid', at: [sx * 0.07, 0, k * 0.034] });
    }
  });
}

// A long rooflight: an upstand and a glazed ridge, running along y.
function rooflight(m, { at, len = 0.6, w = 0.15 }) {
  m.group({ at }, () => {
    m.box(w, len, 0.03, { c: 'metalLight', open: 'b' });
    m.sweep([[-w / 2 + 0.014, 0.03], [w / 2 - 0.014, 0.03], [0, 0.07]], len - 0.03, { c: 'glassShop', g: [0.3, 1] });
    for (const i of [-0.5, 0.5]) m.sweep([[-w / 2 + 0.008, 0.03], [w / 2 - 0.008, 0.03], [0, 0.076]], 0.012, { c: 'metalLight', at: [0, (i * (len - 0.03)) / 1.5, 0] });
  });
}

function supermarket() {
  const m = new Mesh();
  const W = 2.32, D = 1.12, HY = 0.2;
  const PW = 1.2, PD = 0.6, PX = -0.32, PY = -0.2;
  const P = 0.04, ZH = 0.7, ZP = 0.96;
  const hw = W / 2, hd = D / 2;

  // Forecourt with a striped crossing to the doors, and the service yard behind.
  m.box(2.4, 0.64, 0.032, { c: 'pavement', at: [0, -0.65, 0], bevel: 0.008, open: 'b' });
  for (let i = 0; i < 5; i++) m.decal(0.05, 0.19, { c: 'paintWhite', at: [PX - 0.2 + i * 0.1, -0.865, 0.0355] });
  for (const x of [-0.98, 0.42, 0.9]) m.decal(0.008, 0.6, { c: 'pavementJoint', at: [x, -0.65, 0.0355] });
  m.box(2.36, 0.22, 0.03, { c: 'concreteDark', at: [0, 0.85, 0], open: 'b' });

  // ---- main hall -------------------------------------------------------
  m.group({ at: [0, HY, 0] }, () => {
    m.box(W + 0.04, D + 0.04, P + 0.012, { c: 'concrete', bevel: 0.01, open: 'b' });
    m.box(W, D, ZH - P, { c: 'wallWhite', at: [0, 0, P], open: 'bt' });
    m.box(W + 0.014, D + 0.014, 0.12, { c: 'wallGrey', at: [0, 0, P], open: 'b' });
    m.box(W + 0.014, D + 0.014, 0.05, { c: BRAND, at: [0, 0, 0.6] });
    flatRoof(m, { w: W, d: D, h: 0.06, t: 0.04, c: 'wallWhite', cap: 'concrete', deck: 'roofGrey', at: [0, 0, ZH] });

    const pilaster = (x) => m.box(0.05, 0.02, 0.44, { c: 'concrete', at: [x, -0.004, 0.16] });
    const strip = (x, w) => win(m, x, 0.41, w, 0.11, { glass: 'glassShop', frame: STEEL, mull: [2, 0], sill: null, bar: 0.016 });

    m.side('s', W, D, () => {
      // Right wing: shop windows with posters behind the glass. Left wing: a cash machine.
      glazing(m, 0.72, 0.19, 0.74, 0.33, { bays: 3, frame: STEEL, bar: 0.022 });
      m.panel(0.13, 0.17, { c: BRAND, at: [0.5, -0.0085, 0.27] });
      m.panel(0.09, 0.02, { c: 'white', at: [0.5, -0.012, 0.36] });
      m.panel(0.06, 0.02, { c: 'white', at: [0.485, -0.012, 0.32] });
      m.panel(0.13, 0.17, { c: 'signGreen', at: [0.955, -0.0085, 0.27] });
      m.cyl(0.035, 0.004, { c: 'paintYellow', sides: 10, at: [0.955, -0.0085, 0.355], rx: 90 });
      pilaster(0.31);
      pilaster(1.13);
      m.box(0.17, 0.03, 0.24, { c: STEEL, at: [-1.04, -0.015, 0.17], bevel: 0.006 });
      m.panel(0.11, 0.07, { c: 'glassDark', at: [-1.04, -0.034, 0.3] });
      m.panel(0.11, 0.04, { c: 'metalLight', at: [-1.04, -0.034, 0.23] });
      m.box(0.2, 0.05, 0.02, { c: BRAND, at: [-1.04, -0.025, 0.42] });
    });

    m.side('e', W, D, () => {
      for (const x of [-0.34, 0.02]) strip(x, 0.26);
      for (const x of [-0.52, -0.16, 0.2, 0.52]) pilaster(x);
      door(m, 0.36, P, 0.15, 0.3, { c: 'garageGrey', frame: STEEL, light: null, panels: 1, step: null, knob: 'metalLight' });
      m.box(0.1, 0.012, 0.012, { c: 'signGreen', at: [0.36, -0.016, P + 0.15] });
      downpipe(m, -0.43, P, ZH, { c: 'metalLight' });
    });
    m.side('w', W, D, () => {
      for (const x of [-0.02, 0.34]) strip(x, 0.26);
      for (const x of [-0.52, -0.2, 0.16, 0.52]) pilaster(x);
      m.box(0.13, 0.03, 0.15, { c: 'metalLight', at: [-0.36, -0.015, 0.18], bevel: 0.006 });
      m.panel(0.09, 0.03, { c: 'paintYellow', at: [-0.36, -0.034, 0.27] });
      downpipe(m, 0.43, P, ZH, { c: 'metalLight' });
    });

    m.side('n', W, D, () => {
      // Loading dock: a platform with bumpers and a hazard edge, a roller shutter under a canopy, steps at one end.
      const DX = -0.66, DD = 0.18;
      m.box(0.78, DD, 0.13, { c: 'concrete', at: [DX, -DD / 2, 0], bevel: 0.008, open: 'b' });
      m.decal(0.76, 0.022, { c: 'paintYellow', at: [DX, -DD + 0.016, 0.1335] });
      for (const x of [-0.24, 0.24]) m.box(0.06, 0.014, 0.07, { c: 'rubber', at: [DX + x, -DD - 0.007, 0.045] });
      for (let k = 0; k < 2; k++) m.box(0.14, 0.07, 0.065 * (2 - k) - 0.02 * k, { c: 'concrete', at: [DX + 0.46, -0.035 - k * 0.07, 0], open: 'b' });
      m.frame(0.5, 0.42, 0.024, 0.022, { c: STEEL, at: [DX - 0.04, 0, 0.13] });
      for (let k = 0; k < 9; k++) m.panel(0.456, 0.0415, { c: 'garageGrey', at: [DX - 0.04, -0.005, 0.152 + k * 0.0415], g: [1, 0.25] });
      m.box(0.3, 0.012, 0.02, { c: 'paintYellow', at: [DX - 0.04, -0.008, 0.152] });
      m.box(0.82, 0.19, 0.026, { c: 'metalMid', at: [DX, -0.095, 0.58], bevel: 0.006 });
      for (const x of [-0.36, 0.36]) m.rod([DX + x, -0.17, 0.6], [DX + x, 0, 0.68], 0.006, { c: STEEL, sides: 4 });
      // Staff door, a strip window and the pipes.
      door(m, 0.1, P, 0.16, 0.3, { c: 'garageGrey', frame: STEEL, light: 'glassDark', panels: 1, knob: 'metalLight', step: 'concrete' });
      strip(0.62, 0.3);
      pilaster(-0.16);
      pilaster(0.34);
      pilaster(0.92);
      downpipe(m, -1.1, 0.13, ZH, { c: 'metalLight' });
      downpipe(m, 1.1, P, ZH, { c: 'metalLight' });
    });

    // Roof plant: rooflights over the aisles, air units on a duct, vents, walkway pads, a hatch and a dish.
    const ZR = ZH + 0.012;
    for (const x of [0.5, 0.76, 1.0]) rooflight(m, { at: [x, 0.02, ZR], len: 0.74 });
    m.decal(0.09, 0.84, { c: 'roofFlat', at: [-1.02, 0, ZR + 0.004] });
    m.decal(0.6, 0.09, { c: 'roofFlat', at: [-0.67, 0.02, ZR + 0.004] });
    acUnit(m, { at: [-0.82, 0.3, ZR], w: 0.3, d: 0.2, h: 0.13, fans: 2 });
    acUnit(m, { at: [-0.44, 0.3, ZR], w: 0.3, d: 0.2, h: 0.13, fans: 2 });
    m.box(0.84, 0.07, 0.055, { c: 'metalLight', at: [-0.5, 0.15, ZR + 0.012], bevel: 0.008 });
    for (const x of [-0.82, -0.44]) m.box(0.09, 0.08, 0.05, { c: 'metalLight', at: [x, 0.2, ZR + 0.012] });
    for (const x of [-0.72, -0.28]) m.box(0.014, 0.082, 0.067, { c: 'metalMid', at: [x, 0.15, ZR + 0.006] });
    m.box(0.09, 0.09, 0.1, { c: 'metalLight', at: [-0.06, 0.15, ZR], bevel: 0.008, open: 'b' });
    for (const x of [-0.06, 0.12, 0.3]) roofVent(m, { at: [x, 0.4, ZR], r: 0.04, h: 0.06 });
    m.box(0.15, 0.15, 0.04, { c: 'metalMid', at: [0.32, 0.12, ZR], bevel: 0.008, open: 'b' });
    m.box(0.02, 0.08, 0.012, { c: STEEL, at: [0.32, 0.12, ZR + 0.04] });
    m.rod([-1.04, -0.42, ZR], [-1.04, -0.42, ZR + 0.07], 0.008, { c: 'metalMid' });
    m.lathe([[0, 0], [0.045, 0.012], [0.065, 0.032]], { c: 'metalWhite', sides: 10, at: [-1.04, -0.43, ZR + 0.085], rx: 55, rz: 20, capTop: false, smooth: 'all' });
    m.lathe([[0.065, 0.032], [0.045, 0.012], [0, 0]], { c: 'greyLight', sides: 10, at: [-1.04, -0.43, ZR + 0.0845], rx: 55, rz: 20, capTop: false, capBottom: false, smooth: 'all' });

    // Yard: trade bins, pallets and the day's delivery on the dock.
    tradeBin(m, { at: [-0.6, hd + 0.1, 0.03], rz: 180, c: 'metalGreen' });
    tradeBin(m, { at: [-0.84, hd + 0.1, 0.03], rz: 176, c: 'metalBlue' });
    pallet(m, { at: [-1.05, hd + 0.1, 0.03], rz: 4, n: 3 });
    pallet(m, { at: [0.96, hd + 0.1, 0.13], rz: -6 });
    carton(m, { at: [0.93, hd + 0.1, 0.162], rz: -6, w: 0.09, d: 0.1, h: 0.075 });
    carton(m, { at: [1.015, hd + 0.105, 0.162], rz: -2, w: 0.07, d: 0.09, h: 0.06, c: 'woodMid' });
    carton(m, { at: [0.94, hd + 0.1, 0.24], rz: 10, w: 0.08, d: 0.08, h: 0.05, c: 'woodMid' });
    for (let k = 0; k < 3; k++) m.box(0.13, 0.1, 0.04, { c: k === 1 ? 'playBlue' : 'playGreen', at: [0.42, hd + 0.12, 0.13 + k * 0.042], rz: k * 4, open: 'b' });
  });

  // ---- entrance pavilion --------------------------------------------------
  m.group({ at: [PX, PY, 0] }, () => {
    m.box(PW + 0.03, PD + 0.03, P + 0.012, { c: 'concrete', bevel: 0.01, open: 'b' });
    m.box(PW, PD, ZP - P, { c: DARK, at: [0, 0, P], open: 'bt' });
    flatRoof(m, { w: PW, d: PD, h: 0.05, t: 0.04, c: DARK, cap: 'metalLight', deck: 'roofFlat', at: [0, 0, ZP] });
    acUnit(m, { at: [0.3, 0.06, ZP + 0.012], w: 0.2, d: 0.15, h: 0.1 });
    m.box(0.13, 0.13, 0.035, { c: 'metalMid', at: [-0.3, 0.08, ZP + 0.012], bevel: 0.008, open: 'b' });
    // Clerestory over the hall roof.
    for (const sd of ['e', 'w']) m.side(sd, PW, PD, () => win(m, sd === 'e' ? 0.1 : -0.1, 0.8, 0.3, 0.1, { glass: 'glassShop', frame: 'metalLight', mull: [2, 0], sill: null, bar: 0.014 }));
    m.side('n', PW, PD, () => win(m, 0, 0.8, 0.8, 0.1, { glass: 'glassShop', frame: 'metalLight', mull: [4, 0], sill: null, bar: 0.014 }));

    m.side('s', PW, PD, () => {
      glazing(m, 0, 0.05, 1.08, 0.46, { bays: 4, frame: STEEL, transom: 0.08, bar: 0.024 });
      // Sliding doors.
      m.frame(0.47, 0.4, 0.022, 0.034, { c: 'chrome', at: [0, 0, 0.04] });
      for (const s of [-1, 1]) glassDoor(m, s * 0.106, 0.052, 0.208, 0.356, { c: 'chrome', glass: 'glassDark', handle: STEEL, kick: 0, depth: 0.026, bar: 0.018, side: -s });
      m.box(0.2, 0.03, 0.028, { c: STEEL, at: [0, -0.02, 0.44], bevel: 0.006 });
      m.box(0.4, 0.12, 0.026, { c: 'rubber', at: [0, -0.07, 0.03], g: [0.4, 1] });
      // The sign.
      m.box(1.1, 0.03, 0.24, { c: BRAND, at: [0, -0.015, 0.665], bevel: 0.008 });
      blockText(m, 'TINY MART', { px: 0.02, depth: 0.014, c: 'white', at: [0, -0.03, 0.715] });
      // Canopy on two columns.
      m.box(1.36, 0.34, 0.06, { c: 'metalWhite', at: [0, -0.17, 0.54] });
      m.box(1.39, 0.355, 0.03, { c: BRAND, at: [0, -0.1725, 0.555] });
      m.decal(1.2, 0.2, { c: 'glassTint', at: [0, -0.18, 0.6035] });
      for (const x of [-0.3, 0, 0.3]) m.box(0.016, 0.22, 0.012, { c: 'metalLight', at: [x, -0.18, 0.6] });
      for (const x of [-0.62, 0.62]) {
        m.cyl(0.018, 0.51, { c: 'metalLight', sides: 8, at: [x, -0.3, 0.03] });
        m.cyl(0.03, 0.03, { c: STEEL, sides: 8, at: [x, -0.3, 0.03] });
      }
    });
  });

  // ---- forecourt ---------------------------------------------------------------
  // Trolley bay: two nested rows between hoop rails, with its sign on a post.
  const cart = trolley();
  m.group({ at: [0.78, -0.62, 0.032] }, () => {
    for (const y of [-0.075, 0.075]) for (let i = 0; i < 4; i++) m.add(cart, { at: [-0.13 + i * 0.05 + (y > 0 ? 0.035 : 0), y, 0] });
    for (const y of [-0.155, 0, 0.155]) m.pipe([[-0.25, y, 0], [-0.25, y, 0.1], [0.24, y, 0.1], [0.24, y, 0]], 0.008, { c: 'metalLight', sides: 5 });
    m.rod([-0.25, 0.155, 0], [-0.25, 0.155, 0.34], 0.008, { c: 'metalLight', sides: 5 });
    m.box(0.13, 0.016, 0.1, { c: 'signBlue', at: [-0.25, 0.155, 0.27], bevel: 0.005 });
    m.panel(0.05, 0.05, { c: 'white', at: [-0.25, 0.144, 0.295] });
  });
  for (const x of [-0.62, -0.02, 0.18]) bollard(m, { at: [PX + 0.32 + x, -0.92, 0.032], c: 'metalLight', band: BRAND });
  m.cyl(0.032, 0.09, { c: STEEL, sides: 6, at: [-0.86, -0.42, 0.032] });
  m.cyl(0.036, 0.014, { c: BRAND, sides: 6, at: [-0.86, -0.42, 0.122] });
  planter(m, { at: [0.36, -0.9, 0.032], w: 0.22, d: 0.1, c: 'concrete', plants: ['hedge', 'leafBlossom'], seed: 5 });
  // Totem sign at the kerb.
  m.box(0.05, 0.05, 0.62, { c: 'metalLight', at: [-1.08, -0.88, 0.03] });
  m.box(0.2, 0.07, 0.2, { c: BRAND, at: [-1.08, -0.88, 0.62], bevel: 0.01 });
  for (const s of [-1, 1]) {
    m.group({ at: [-1.08, -0.88 - s * 0.035, 0], rz: s === 1 ? 0 : 180 }, () => {
      pixelText(m, 'T', { px: 0.016, c: 'white', g: 0.9, at: [0, 0, 0.666] });
    });
  }
  m.box(0.17, 0.06, 0.07, { c: 'signBlue', at: [-1.08, -0.88, 0.53] });
  return m;
}

export const models = [
  {
    id: 'supermarket',
    title: 'Supermarket',
    category: 'shops',
    replaces: ['supermarket'],
    footprint: [5, 4],
    order: 30,
    notes: 'Modern low supermarket: a white hall with an orange band and a charcoal entrance pavilion carrying TINY MART in raised letters over sliding doors and a deep canopy; shop windows, a cash machine, a trolley bay with nested trolleys between hoop rails, bollards and a totem sign out front; rooflights, air units on a duct and vents on the roof; a loading dock with a roller shutter, a staff door, trade bins and pallets in the yard behind.',
    build: supermarket,
  },
];
