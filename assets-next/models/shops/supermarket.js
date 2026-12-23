import { Mesh } from 'kit/mesh.js';
import { wall, door, downpipe, text } from 'kit/real.js';
import { leafMass } from 'kit/flora.js';
import { layeredWall, glazing, parapetRoof, tradeBin, carton, pallet, roofUnit, roofVent, rooflight, bollard, planter, wallBox, GLASS, GLASS_SHOP, GALV } from 'models/shops/_lib.js';

const PANEL = { c: 'metal', tint: '#e2e3e0' };
const DARK = { c: 'metal', tint: '#5a5f67' };
const ORANGE = { c: 'doorOrange', tint: '#f3ddd0' };
const ALU = { c: 'metalLight' };
const CONC = { c: 'concrete', tint: '#b9b4a8' };

// A shopping trolley, its handle to −x. Nested ones (full: false) show only their rear end.
function trolley(m, { at, full }) {
  m.group({ at }, () => {
    if (full) {
      m.sweep([[-0.04, 0.058], [0.05, 0.068], [0.058, 0.112], [-0.048, 0.112]], 0.06, { c: 'metalLight' });
      m.box(0.1, 0.05, 0.005, { c: 'metalMid', at: [0.005, 0, 0.02] });
      m.box(0.012, 0.056, 0.016, { c: 'rubber', at: [0.045, 0, 0] });
    } else {
      m.sweep([[-0.04, 0.058], [-0.008, 0.062], [-0.014, 0.112], [-0.048, 0.112]], 0.06, { c: 'metalLight' });
    }
    m.box(0.012, 0.07, 0.016, { c: 'rubber', at: [-0.044, 0, 0] });
    // The frame stands outside the baskets and behind this one's, clear of every basket face in the nested row.
    for (const s of [-1, 1]) m.bar([-0.048, s * 0.033, 0.016], [-0.054, s * 0.033, 0.112], 0.004, { c: 'metalMid' });
    m.rod([-0.054, -0.035, 0.118], [-0.054, 0.035, 0.118], 0.004, { c: 'doorOrange', sides: 4 });
  });
}

// Two rows of nested trolleys between hoop rails, under a sign.
function trolleyBay(m, { at }) {
  m.group({ at }, () => {
    for (const y of [-0.085, 0, 0.085]) m.pipe([[-0.21, y, 0], [-0.21, y, 0.1], [-0.2, y, 0.11], [0.2, y, 0.11], [0.21, y, 0.1], [0.21, y, 0]], 0.005, { c: 'metalLight', sides: 5 });
    [-0.0425, 0.0425].forEach((y, r) => {
      const n = r ? 4 : 6;
      for (let i = 0; i < n; i++) trolley(m, { at: [-0.14 + i * 0.032, y, 0], full: i === n - 1 });
    });
    m.cyl(0.005, 0.24, { c: 'metalLight', sides: 5, at: [-0.225, 0.085, 0] });
    m.box(0.07, 0.008, 0.06, { c: 'signBlue', at: [-0.225, 0.085, 0.2] });
    text(m, 'TROLLEYS', { h: 0.009, c: 'white', at: [-0.225, 0.081, 0.225] });
  });
}

// A free-standing sign pylon by the street.
function totem(m, { at }) {
  m.group({ at }, () => {
    m.box(0.15, 0.04, 0.02, { ...CONC, open: 'b' });
    m.box(0.13, 0.026, 0.56, { ...DARK, at: [0, 0, 0.02] });
    for (const s of [-1, 1]) {
      m.group({ rz: s > 0 ? 0 : 180 }, () => {
        m.panel(0.11, 0.13, { ...ORANGE, at: [0, -0.017, 0.43] });
        text(m, 'TINY', { h: 0.03, c: 'white', at: [0, -0.017, 0.505] });
        text(m, 'MART', { h: 0.03, c: 'white', at: [0, -0.017, 0.455] });
        m.panel(0.11, 0.05, { c: 'white', at: [0, -0.017, 0.36] });
        text(m, 'OPEN 7-23', { h: 0.014, c: 'trimDark', at: [0, -0.017, 0.378] });
        m.panel(0.11, 0.035, { c: 'signBlue', at: [0, -0.017, 0.31] });
        text(m, 'P', { h: 0.022, c: 'white', at: [-0.03, -0.017, 0.317] });
      });
    }
  });
}

function bikeStands(m, { at, n = 3 }) {
  m.group({ at }, () => {
    for (let i = 0; i < n; i++) m.pipe([[i * 0.08, -0.04, 0], [i * 0.08, -0.04, 0.085], [i * 0.08, -0.03, 0.095], [i * 0.08, 0.03, 0.095], [i * 0.08, 0.04, 0.085], [i * 0.08, 0.04, 0]], 0.0045, { c: 'metalLight', sides: 5 });
  });
}

function supermarket() {
  const m = new Mesh();
  const W = 1.96, D = 1.1, CX = -0.1, CY = 0.13, hw = W / 2, hd = D / 2;
  const H = 0.46, PAR = 0.06, BRICK = 0.2;
  const layers = [{ h: BRICK, c: 'brick' }, { h: 0.2, ...PANEL }, { h: 0.035, ...ORANGE }, { h: H + PAR - BRICK - 0.235, ...PANEL }];
  const hole = (x, z, w, h) => ({ x, z, w, h });
  // Panel joints on the cladding band, left out where an opening is in the way.
  const joints = (w, step, ops = []) => {
    for (let x = -w / 2 + step; x < w / 2 - 0.02; x += step) {
      if (ops.some((p) => Math.abs(x - p.x) < p.w / 2 + 0.02 && p.z < BRICK + 0.2 && p.z + p.h > BRICK)) continue;
      m.panel(0.004, 0.2, { c: 'greyMid', at: [x, -0.004, BRICK] });
    }
  };

  // Paved forecourt, an asphalt service lane up the east side and the delivery yard behind.
  m.box(2.44, 0.55, 0.032, { c: 'paving', tint: '#cfc8ba', at: [0, -0.695, 0], open: 'b' });
  m.box(0.34, 1.39, 0.027, { c: 'asphalt', tint: '#6a6e78', at: [1.05, 0.275, 0], open: 'b' });
  m.box(1.38, 0.29, 0.027, { c: 'asphalt', tint: '#6a6e78', at: [0.19, 0.825, 0], open: 'b' });
  // Markings lie in the asphalt's plane: finish cuts the asphalt out under them.
  for (let i = 0; i < 4; i++) m.decal(0.012, 0.22, { c: 'paintYellow', at: [1.06, 0.66 + i * 0.075, 0.027], rz: 55 });
  m.decal(0.012, 1.2, { c: 'paintWhite', at: [0.9, 0.2, 0.027] });

  m.group({ at: [CX, CY, 0] }, () => {
    parapetRoof(m, { w: W, d: D, h: PAR, t: 0.03, at: [0, 0, H], coping: { c: 'metalWhite' }, inner: PANEL });

    // The entrance pavilion: a taller dark-clad box pushed through the front wall, carrying the sign.
    const PW = 0.8, PD = 0.42, PH = 0.66, PX = -0.38, PY = -hd - 0.1 + PD / 2;
    m.group({ at: [PX, PY, 0] }, () => {
      parapetRoof(m, { w: PW, d: PD, h: 0.05, t: 0.026, at: [0, 0, PH - 0.05], coping: { c: 'metalDark' }, inner: DARK });
      for (const sd of ['e', 'w', 'n']) m.side(sd, PW, PD, () => wall(m, sd === 'n' ? PW : PD, PH, [], DARK));
      m.side('s', PW, PD, () => {
        wall(m, PW, PH, [hole(0, 0.036, 0.64, 0.328)], { ...DARK, depth: 0.04 });
        glazing(m, 0, 0.036, 0.64, 0.328, { depth: 0.04, panes: 4, transom: 0.055, frame: ALU, glass: GLASS_SHOP, fw: 0.009, bw: 0.007 });
        // Sliding doors: heavier stiles, the sensor housing over them, safety dots across the glass.
        for (const x of [-0.156, -0.004, 0.004, 0.156]) m.box(0.008, 0.014, 0.26, { c: 'metalMid', at: [x, 0.03, 0.045] });
        m.box(0.33, 0.014, 0.018, { c: 'metalMid', at: [0, 0.026, 0.292] });
        for (const x of [-0.24, -0.08, 0.08, 0.24]) m.panel(0.11, 0.006, { c: 'white', at: [x, 0.0305, 0.16] });
        m.box(0.72, 0.014, 0.21, { ...ORANGE, at: [0, -0.007, 0.405] });
        text(m, 'TINY MART', { h: 0.086, depth: 0.012, c: 'white', at: [0, -0.014, 0.467] });
        // The canopy on two posts.
        m.box(0.92, 0.27, 0.02, { c: 'metal', tint: '#d5d8da', at: [0, -0.135, 0.372] });
        m.box(0.928, 0.006, 0.032, { ...ORANGE, at: [0, -0.273, 0.366] });
        for (const s of [-1, 1]) {
          m.cyl(0.007, 0.342, { c: 'metalLight', sides: 8, at: [s * 0.43, -0.245, 0.03] });
          m.rod([s * 0.385, 0, 0.52], [s * 0.385, -0.22, 0.392], 0.003, { c: 'metalLight', sides: 4 });
        }
      });
      m.decal(0.34, 0.07, { c: 'rubber', at: [0, -PD / 2 - 0.06, 0.036] });
    });

    m.side('s', W, D, () => {
      const ops = [hole(0.52, BRICK, 0.76, 0.17)];
      layeredWall(m, W, layers, ops);
      glazing(m, 0.52, BRICK, 0.76, 0.17, { panes: 4, frame: ALU, glass: GLASS_SHOP, sill: CONC });
      joints(W, 0.245, [...ops, hole(PX, 0, PW, 1)]);
      // Offers in the windows, a cash machine and a notice board.
      [[0.235, 'signRed'], [0.615, 'awnGreen'], [0.805, 'signRed']].forEach(([x, c]) => {
        m.panel(0.085, 0.11, { c: 'white', at: [x, 0.0145, BRICK + 0.03] });
        m.panel(0.085, 0.03, { c, at: [x, 0.0105, BRICK + 0.11] });
        m.panel(0.05, 0.03, { c: 'signYellow', at: [x - 0.008, 0.0105, BRICK + 0.045] });
      });
      m.box(0.07, 0.012, 0.1, { c: 'signBlue', at: [0.085, -0.006, 0.08] });
      m.panel(0.04, 0.03, { c: 'glassDark', at: [0.085, -0.016, 0.135] });
      m.panel(0.04, 0.02, { c: 'metalLight', at: [0.085, -0.016, 0.1] });
      m.box(0.13, 0.008, 0.11, { c: 'metalLight', at: [-0.88, -0.004, 0.1] });
      m.panel(0.115, 0.095, { c: 'woodLight', at: [-0.88, -0.008, 0.1075] });
      [[-0.91, 0.16, 'white'], [-0.86, 0.15, 'signYellow'], [-0.9, 0.115, 'awnPink'], [-0.855, 0.112, 'white']].forEach(([x, z, c]) => m.panel(0.03, 0.036, { c, at: [x, -0.012, z] }));
    });

    m.side('e', W, D, () => {
      layeredWall(m, D, layers, [hole(0.36, 0.03, 0.115, 0.265)]);
      joints(D, 0.22);
      door(m, 0.36, 0.03, 0.115, 0.265, { c: 'garageGrey', frame: 'metalMid', light: null, panels: [1, 1], handle: 'metalDark', step: null });
      m.panel(0.05, 0.02, { c: 'signGreen', at: [0.36, 0, 0.31] });
      // Two poster frames facing the lane.
      [[-0.3, 'awnGreen', 'FRESH'], [-0.02, 'roofTeal', 'OFFERS']].forEach(([x, c, word]) => {
        m.box(0.17, 0.01, 0.2, { c: 'metalLight', at: [x, -0.005, 0.07] });
        m.panel(0.15, 0.18, { c: 'cream', at: [x, -0.01, 0.08] });
        m.panel(0.15, 0.095, { c, at: [x, -0.014, 0.165] });
        text(m, word, { h: 0.024, c: 'white', at: [x, -0.014, 0.2] });
        for (let k = 0; k < 3; k++) m.panel(k === 2 ? 0.07 : 0.11, 0.006, { c: 'greyMid', at: [x - (k === 2 ? 0.02 : 0), -0.014, 0.1 + k * 0.018] });
      });
      downpipe(m, 0.5, 0.03, H, { c: 'metalMid' });
    });

    m.side('w', W, D, () => {
      layeredWall(m, D, layers, [hole(-0.3, 0.03, 0.115, 0.265)]);
      joints(D, 0.22);
      door(m, -0.3, 0.03, 0.115, 0.265, { c: 'garageGrey', frame: 'metalMid', light: null, panels: [1, 1], handle: 'metalDark' });
      m.panel(0.05, 0.02, { c: 'signGreen', at: [-0.3, 0, 0.31] });
      wallBox(m, 0.1, 0.24, 0.1, 0.07, { c: 'metalLight', louvres: 4 });
      wallBox(m, 0.3, 0.24, 0.1, 0.07, { c: 'metalLight', louvres: 4 });
      wallBox(m, 0.42, 0.03, 0.08, 0.1, { c: 'metalMid', out: 0.03 });
      downpipe(m, -0.5, 0.03, H, { c: 'metalMid' });
    });

    m.side('n', W, D, () => {
      const DX = -0.62, DH = 0.13;
      const ops = [hole(DX, DH, 0.36, 0.3), hole(-0.2, DH, 0.11, 0.26), hole(0.42, 0.3, 0.44, 0.075)];
      layeredWall(m, W, layers, ops);
      joints(W, 0.245, ops);
      // The loading dock: a platform with bumpers and steps, a roller shutter under its hood, a canopy.
      m.box(0.86, 0.18, DH, { ...CONC, at: [DX + 0.17, -0.09, 0] });
      m.panel(0.86, 0.016, { c: 'paintYellow', at: [DX + 0.17, -0.18, DH - 0.016] });
      for (const x of [-0.13, 0.13]) m.box(0.03, 0.014, 0.06, { c: 'rubber', at: [DX + x, -0.187, 0.055] });
      for (let k = 0; k < 3; k++) m.box(0.036, 0.1, DH - (k + 1) * 0.0325, { ...CONC, at: [DX + 0.618 + k * 0.036, -0.05, 0] });
      // The rail is two rods: a pipe bent square between a short and a long leg flattens its short leg.
      m.rod([DX + 0.6, -0.17, DH], [DX + 0.6, -0.17, DH + 0.114], 0.004, { c: 'paintYellow', sides: 5 });
      m.rod([DX + 0.604, -0.17, DH + 0.11], [DX - 0.24, -0.17, DH + 0.11], 0.004, { c: 'paintYellow', sides: 5 });
      m.pipe([[DX + 0.6, -0.105, DH + 0.11], [DX + 0.72, -0.105, 0.12], [DX + 0.72, -0.105, 0.03]], 0.004, { c: 'paintYellow', sides: 5 });
      m.rod([DX + 0.6, -0.105, DH], [DX + 0.6, -0.105, DH + 0.11], 0.004, { c: 'paintYellow', sides: 5 });
      m.panel(0.36, 0.3, { c: 'seam', tint: '#a3a9ae', uv: { rot: 90, scale: 0.35 }, at: [DX, 0.02, DH] });
      for (const s of [-1, 1]) m.box(0.012, 0.022, 0.3, { c: 'metalMid', at: [DX + s * 0.174, 0.011, DH] });
      m.box(0.34, 0.006, 0.012, { c: 'metalDark', at: [DX, 0.015, DH] });
      m.box(0.4, 0.034, 0.04, { ...GALV, at: [DX, -0.017, DH + 0.3] });
      m.box(0.9, 0.24, 0.014, { c: 'seam', tint: '#c3c8cc', at: [DX + 0.17, -0.12, 0.49] });
      // Tie rods: they run clear above the canopy and drop into it, never lying in its sheet.
      for (const x of [-0.2, 0.17, 0.54]) m.pipe([[DX + x, 0, 0.518], [DX + x, -0.2, 0.513], [DX + x, -0.2, 0.5]], 0.003, { c: 'metalMid', sides: 4 });
      door(m, -0.2, DH, 0.11, 0.26, { c: 'garageGrey', frame: 'metalMid', light: 'glassDark', panels: [1, 1], handle: 'metalDark', step: null });
      glazing(m, 0.42, 0.3, 0.44, 0.075, { panes: 4, frame: ALU, glass: GLASS, sill: CONC });
      // Pallets and a stack of cartons waiting on the dock, a camera on the corner.
      pallet(m, { at: [DX - 0.3, -0.08, DH], rz: 4 });
      for (const [x, y, z, r] of [[-0.33, -0.08, 0, 4], [-0.265, -0.085, 0, -6], [-0.3, -0.08, 0.04, 10]]) carton(m, { at: [DX + x, y, DH + 0.017 + z], rz: r });
      pallet(m, { at: [DX + 0.34, -0.09, DH], rz: -3 });
      pallet(m, { at: [DX + 0.34, -0.09, DH + 0.018], rz: 5 });
      m.bar([-0.96, 0, 0.42], [-0.96, -0.04, 0.42], 0.005, { c: 'metalMid' });
      m.box(0.016, 0.034, 0.016, { c: 'white', at: [-0.96, -0.045, 0.404], rz: 20, rx: -15 });
      downpipe(m, 0.94, 0.03, H, { c: 'metalMid' });
    });

    // Roof plant: two air units with their duct, the chillers' condenser pack, vents, a hatch and rooflights.
    const R = H + 0.004;
    roofUnit(m, { at: [0.55, 0.3, R], rz: 0 });
    roofUnit(m, { at: [0.2, 0.3, R], rz: 0 });
    m.box(0.2, 0.05, 0.04, { ...GALV, at: [0.375, 0.3, R + 0.03] });
    m.box(0.05, 0.14, 0.04, { ...GALV, at: [0.2, 0.19, R] });
    roofUnit(m, { at: [0.68, -0.25, R], w: 0.34, d: 0.13, h: 0.075, fans: 3, tint: '#aeb5bb' });
    for (const x of [-0.82, -0.72, -0.62]) roofVent(m, { at: [x, 0.42, R] });
    m.box(0.09, 0.09, 0.03, { c: 'metalLight', at: [0.86, 0.42, R], bevel: 0.004 });
    for (const y of [-0.1, 0.12, 0.34]) rooflight(m, { at: [-0.25, y, R], w: 0.56, d: 0.11, h: 0.04 });
    m.pipe([[0.42, -0.25, R + 0.005], [0.42, 0.2, R + 0.005]], 0.006, { c: 'metalMid', sides: 5 });
  });

  // The forecourt: trolleys, bollards across the entrance, planters, cycle stands, a litter bin and the totem.
  trolleyBay(m, { at: [0.42, -0.6, 0.032] });
  for (let i = 0; i < 5; i++) bollard(m, { at: [-0.84 + i * 0.18, -0.9, 0.032], c: 'metalLight', band: null });
  planter(m, { at: [-0.98, -0.5, 0.032], w: 0.2, d: 0.07, plants: [{ cell: 0, r: 0.045 }, { cell: 3, r: 0.04 }], seed: 3 });
  planter(m, { at: [0.0, -0.5, 0.032], w: 0.2, d: 0.07, plants: [{ cell: 3, r: 0.04 }, { cell: 0, r: 0.045 }], seed: 8 });
  bikeStands(m, { at: [0.9, -0.6, 0.032] });
  m.cyl(0.024, 0.085, { c: 'metalDark', sides: 10, at: [-0.08, -0.6, 0.032] });
  m.cyl(0.029, 0.008, { c: 'metalBlack', sides: 10, at: [-0.08, -0.6, 0.117] });
  totem(m, { at: [-1.1, -0.86, 0.032] });

  // The yard: trade bins by the dock, a hedge screening the plant side.
  tradeBin(m, { at: [-0.3, 0.76, 0.027], rz: 180, c: 'metalBlue' });
  tradeBin(m, { at: [-0.42, 0.855, 0.027], rz: 96, c: 'metalGreen' });
  m.box(0.56, 0.09, 0.14, { c: 'leaves', tint: '#9db88a', at: [-0.86, 0.8, 0], bevel: 0.02, open: 'b' });
  for (let i = 0; i < 4; i++) leafMass(m, { at: [-1.08 + i * 0.15, 0.8, 0.14], r: [0.07, 0.045, 0.02], cards: 5, size: 0.09, seed: 11 + i, inner: false, dark: '#8fb07a' });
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
    notes: 'A modern single-storey supermarket: white composite panels with an orange band over a brick base, a taller dark-clad entrance pavilion with TINY MART in raised letters over glazed sliding doors and a deep canopy; a window band with offers, a cash machine, a trolley bay, bollards, cycle stands and a sign pylon out front; rooflights, air units, a condenser pack and vents behind the parapet; a loading dock with a roller shutter, a staff door, trade bins and pallets in the yard behind.',
    build: supermarket,
  },
];
