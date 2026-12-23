import { Mesh } from 'kit/mesh.js';
import { win, door, downpipe, text } from 'kit/real.js';
import { layeredWall, glazing, glassDoor, parapetRoof, canvasAwning, wheelieBin, condenser, roofVent, bistroTable, chair, parasol, aBoard, planter, wallBox, torus, torusPoint, GLASS, GLASS_SHOP } from 'models/shops/_lib.js';

const TAU = Math.PI * 2;
const WHITE = '#efe8da', PINK = '#dc9aa9', TILE = '#e2b3bb';
const STONE = { c: 'concrete', tint: '#d9d4c8' };
const STEEL = { c: 'metalLight' };

// The roof sign: a fibreglass ring doughnut standing on edge, iced on the street face, with sprinkles.
function doughnut(m, { at, tilt = 82 }) {
  const R = 0.108, r = 0.066, seg = 28, squash = 0.9, ICE = 0.008;
  const wave = (i, k, p) => 11 * Math.sin((i / seg) * TAU * k + p) + 6 * Math.sin((i / seg) * TAU * (k + 3) + p * 2);
  m.group({ at, rx: tilt }, () => {
    torus(m, R, r, { c: 'shopGlossDough', seg, tube: 12, squash, g: [0.25, 1] });
    // The icing stands ICE off the dough, far enough that its flat facets never come near the dough's, and
    // ends in a lip that drops straight into it.
    torus(m, R, r + ICE, { c: 'shopGlossPink', seg, tube: 7, t0: -6, t1: 186, edge0: (i) => wave(i, 5, 0.4), edge1: (i) => wave(i, 4, 2), squash, g: [0.35, 1] });
    for (const [t, edge] of [[-6, (i) => wave(i, 5, 0.4)], [186, (i) => wave(i, 4, 2)]]) {
      m._prim({ c: 'shopGlossPink', g: 0.35 }, (emit) => {
        for (let i = 0; i < seg; i++) {
          const q = [i, i + 1].map((k) => [torusPoint(R, r + ICE, (k / seg) * 360, t + edge(k % seg), squash), torusPoint(R, r - 0.006, (k / seg) * 360, t + edge(k % seg), squash)]);
          const pts = [q[0][0][0], q[1][0][0], q[1][1][0], q[0][1][0]], nrm = [q[0][0][1], q[1][0][1], q[1][1][1], q[0][1][1]];
          emit(t > 90 ? pts : pts.reverse(), t > 90 ? nrm : nrm.reverse());
        }
      });
    }
    const colours = ['white', 'flowerYellow', 'playBlue', 'flowerOrange', 'leafLime', 'flowerPurple'];
    for (let i = 0; i < 34; i++) {
      const ph = i * 137.5 + 11, t = 28 + ((i * 53) % 124), a = i * 1.9;
      const [p, n, u, v] = torusPoint(R, r + ICE + 0.002, ph, t, squash);
      const d = [0, 1, 2].map((k) => (u[k] * Math.cos(a) + v[k] * Math.sin(a)) * 0.012);
      const c = [0, 1, 2].map((k) => p[k] + n[k] * 0.001);
      m.rod([c[0] - d[0], c[1] - d[1], c[2] - d[2]], [c[0] + d[0], c[1] + d[1], c[2] + d[2]], 0.0034, { c: colours[i % colours.length], sides: 4 });
    }
  });
}

function breadTrays(m, { at, rz = 0, n = 3 }) {
  m.group({ at, rz }, () => {
    for (let k = 0; k < n; k++) m.box(0.08, 0.055, 0.016, { c: k % 2 ? 'playGreen' : 'playBlue', at: [0, 0, k * 0.018], rz: k * 3 - 3 });
  });
}

function donutShop() {
  const m = new Mesh();
  const W = 0.84, D = 0.58, CX = -0.08, CY = 0.2, hw = W / 2, hd = D / 2;
  const H = 0.4, PAR = 0.055, DADO = 0.115, BAND = 0.09, FLOOR = 0.04;
  const layers = [
    { h: DADO, c: 'pooltile', tint: TILE, uv: { scale: 0.45 } },
    { h: H + PAR - DADO - BAND, c: 'plaster', tint: WHITE },
    { h: BAND, c: 'plaster', tint: PINK },
  ];
  const hole = (x, z, w, h) => ({ x, z, w, h });
  // A wall in its three bands, with the dado's capping rail broken at the openings.
  const kioskWall = (w, ops, ext) => {
    layeredWall(m, w, layers, ops);
    const cuts = ops.filter((p) => p.z < DADO + 0.004 && p.z + p.h > DADO - 0.004).map((p) => [p.x - p.w / 2, p.x + p.w / 2]).sort((a, b) => a[0] - b[0]);
    let x = -w / 2 - ext;
    for (const [a, b] of [...cuts, [w / 2 + ext, 0]]) {
      if (a - x > 0.005) m.box(a - x, 0.008, 0.008, { c: 'trimWhite', at: [(a + x) / 2, 0, DADO - 0.004] });
      x = b;
    }
  };

  // A paved forecourt to the street and a concrete pad at the back door.
  m.box(1.36, 0.64, 0.03, { c: 'paving', tint: '#d3ccbd', at: [0, -0.4, 0], open: 'b' });
  m.box(0.6, 0.2, 0.028, { c: 'concrete', tint: '#bdb7aa', at: [CX + 0.08, CY + hd + 0.1, 0], open: 'b' });

  m.group({ at: [CX, CY, 0] }, () => {
    m.box(W + 0.012, D + 0.012, 0.03, { c: 'concrete', tint: '#b9b4a8', open: 'b' });
    parapetRoof(m, { w: W, d: D, h: PAR, t: 0.028, at: [0, 0, H], coping: { c: 'metalWhite' }, inner: { c: 'plaster', tint: '#d6cfc0' } });

    m.side('s', W, D, () => {
      const ops = [hole(-0.13, DADO, 0.4, 0.165), hole(0.28, FLOOR, 0.12, 0.262)];
      kioskWall(W, ops, 0.004);
      // The serving hatch: sliding sashes over a steel counter on brackets, a tray of doughnuts on it.
      glazing(m, -0.13, DADO, 0.4, 0.165, { panes: 2, frame: STEEL, glass: GLASS, fw: 0.008 });
      m.box(0.44, 0.06, 0.008, { c: 'metalLight', at: [-0.13, -0.016, DADO - 0.008] });
      for (const x of [-0.31, 0.05]) m.bar([x, -0.002, DADO - 0.05], [x, -0.04, DADO - 0.01], 0.006, { c: 'metalMid' });
      m.box(0.085, 0.034, 0.004, { c: 'metalWhite', at: [-0.22, -0.024, DADO] });
      ['shopGlossPink', 'icingChoc', 'shopGlossDough', 'cream'].forEach((c, i) => m.cyl(0.0085, 0.006, { c, sides: 7, at: [-0.25 + i * 0.02, -0.024, DADO + 0.004] }));
      m.box(0.022, 0.018, 0.026, { c: 'chrome', at: [-0.02, -0.022, DADO] });
      glassDoor(m, 0.28, FLOOR, 0.12, 0.262, { c: { c: 'trimWhite' }, glass: GLASS_SHOP, handle: 'chrome', kick: 0.03, mid: true, side: -1 });
      m.box(0.17, 0.05, 0.012, { ...STONE, at: [0.28, -0.025, FLOOR - 0.012] });
      canvasAwning(m, -0.13, 0.352, 0.5, { out: 0.16, drop: 0.055, stripes: 10, tints: [PINK, '#f3ecdd'] });
      text(m, 'DONUTS', { h: 0.052, depth: 0.012, c: 'trimWhite', at: [-0.13, 0, H + PAR - BAND + 0.019] });
      // The menu on the wall, a lamp over the door.
      m.box(0.085, 0.008, 0.13, { c: 'trimDark', at: [0.145, -0.004, 0.15] });
      m.panel(0.065, 0.014, { c: 'shopGlossPink', at: [0.145, -0.012, 0.252] });
      for (let i = 0; i < 6; i++) m.panel(i % 2 ? 0.04 : 0.058, 0.005, { c: 'chalk', at: [0.145 - (i % 2 ? 0.009 : 0), -0.012, 0.165 + i * 0.014] });
      m.box(0.016, 0.02, 0.012, { c: 'metalWhite', at: [0.28, -0.01, 0.325] });
    });

    m.side('e', W, D, () => {
      kioskWall(D, [hole(-0.06, 0.13, 0.15, 0.16)], -0.004);
      win(m, -0.06, 0.13, 0.15, 0.16, { glass: 'glassDark', bars: [1, 0], sill: STONE });
      // A flower box under the shop window.
      planter(m, { at: [-0.06, -0.022, 0.085], w: 0.16, d: 0.03, h: 0.026, body: { c: 'trimWhite' }, plants: [{ cell: 3, r: 0.02 }, { cell: 3, r: 0.022 }, { cell: 3, r: 0.02 }], seed: 4 });
      downpipe(m, 0.26, 0.03, H - 0.01, { c: 'metalWhite' });
    });

    m.side('w', W, D, () => {
      kioskWall(D, [hole(0.08, 0.2, 0.11, 0.09)], -0.004);
      win(m, 0.08, 0.2, 0.11, 0.09, { glass: 'glassDark', bars: [1, 0], sill: STONE });
      wallBox(m, -0.17, 0.26, 0.05, 0.04, { c: 'metalLight', louvres: 3 });
      // The fryer's gas: two cylinders chained in a rack.
      for (const x of [-0.19, -0.145]) {
        m.cyl(0.018, 0.075, { c: 'metalRed', sides: 8, at: [x, -0.024, 0.02] });
        m.cyl(0.007, 0.012, { c: 'metalDark', sides: 6, at: [x, -0.024, 0.094] });
      }
      m.box(0.1, 0.006, 0.006, { c: 'metalDark', at: [-0.167, -0.045, 0.07] });
    });

    m.side('n', W, D, () => {
      kioskWall(W, [hole(0.2, FLOOR, 0.105, 0.255), hole(-0.18, 0.2, 0.12, 0.1)], 0.004);
      door(m, 0.2, FLOOR, 0.105, 0.255, { c: 'doorWhite', light: null, panels: [1, 2], handle: 'chrome' });
      win(m, -0.18, 0.2, 0.12, 0.1, { glass: 'glassDark', bars: [1, 0], sill: STONE });
      wallBox(m, 0.02, 0.08, 0.045, 0.065, { c: 'trimWhite' });
      // The oven flue: out through the wall and up past the parapet.
      m.pipe([[-0.33, 0.01, 0.3], [-0.33, -0.03, 0.3], [-0.33, -0.03, H + PAR + 0.1]], 0.014, { c: 'metalLight', sides: 8 });
      m.cone(0.026, 0.014, { c: 'metalMid', sides: 8, at: [-0.33, -0.03, H + PAR + 0.108] });
      m.box(0.034, 0.02, 0.008, { c: 'metalMid', at: [-0.33, -0.01, H - 0.02] });
    });

    // On the roof: the doughnut in a steel cradle with two floodlights, an air unit and a vent.
    m.group({ at: [0.03, 0.02, H + 0.004] }, () => {
      m.box(0.26, 0.13, 0.014, { c: 'metalDark', open: 'b' });
      for (const s of [-1, 1]) {
        m.box(0.012, 0.11, 0.07, { c: 'metalDark', at: [s * 0.075, 0.005, 0.014] });
        m.bar([s * 0.085, 0.05, 0.014], [s * 0.05, 0.028, 0.21], 0.008, { c: 'metalDark' });
      }
      doughnut(m, { at: [0, 0, 0.014 + 0.168] });
    });
    for (const s of [-1, 1]) {
      m.bar([0.03 + s * 0.2, -hd + 0.02, H + PAR + 0.007], [0.03 + s * 0.2, -hd + 0.02, H + PAR + 0.03], 0.004, { c: 'metalBlack' });
      m.box(0.022, 0.014, 0.016, { c: 'metalBlack', at: [0.03 + s * 0.2, -hd + 0.024, H + PAR + 0.028], rx: -35 });
    }
    condenser(m, { at: [-0.27, 0.13, H + 0.004], rz: 180 });
    roofVent(m, { at: [0.3, 0.16, H + 0.004] });

    wheelieBin(m, { at: [0.36, hd + 0.07, 0.028], rz: 180, c: 'metalGreen' });
    breadTrays(m, { at: [0.02, hd + 0.045, 0.028] });
    breadTrays(m, { at: [-0.075, hd + 0.05, 0.028], n: 2, rz: 6 });
  });

  // The forecourt: a table for two under a parasol, the day's board, planters and a litter bin.
  const TX = -0.5, TY = -0.5;
  bistroTable(m, { at: [TX, TY, 0.03], top: 'trimWhite' });
  chair(m, { at: [TX - 0.08, TY + 0.01, 0.03], rz: 90, c: 'shopGlossPink' });
  chair(m, { at: [TX + 0.08, TY - 0.01, 0.03], rz: -90, c: 'shopGlossPink' });
  parasol(m, { at: [TX, TY + 0.075, 0.03], r: 0.15, h: 0.29, tints: [PINK, '#f3ecdd'] });
  m.cyl(0.006, 0.012, { c: 'cream', sides: 6, at: [TX + 0.012, TY - 0.008, 0.122] });
  bistroTable(m, { at: [-0.2, -0.6, 0.03], top: 'trimWhite' });
  chair(m, { at: [-0.2, -0.52, 0.03], rz: 0, c: 'shopGlossPink' });
  chair(m, { at: [-0.12, -0.61, 0.03], rz: -90, c: 'shopGlossPink' });
  // A bench against the wall by the door.
  m.group({ at: [CX + 0.14, CY - 0.29 - 0.035, 0.03] }, () => {
    m.box(0.15, 0.04, 0.006, { c: 'planks', tint: '#d9c7a6', at: [0, 0, 0.05], uv: { scale: 0.3 } });
    for (const sx of [-1, 1]) m.box(0.008, 0.032, 0.05, { c: 'metalWhite', at: [sx * 0.047, 0, 0] });
  });
  aBoard(m, { at: [0.28, -0.52, 0.03], rz: -18, word: 'FRESH', th: 0.013, face: 'trimDark', ink: 'chalk', c: 'woodLight', lines: 3 });
  planter(m, { at: [-0.56, -0.13, 0.03], rz: 90, w: 0.18, d: 0.06, body: { c: 'planks', tint: '#d9c7a6' }, plants: [{ cell: 3 }, { cell: 0 }, { cell: 3 }], seed: 2 });
  planter(m, { at: [0.45, -0.13, 0.03], rz: 90, w: 0.18, d: 0.06, body: { c: 'planks', tint: '#d9c7a6' }, plants: [{ cell: 0 }, { cell: 3 }, { cell: 0 }], seed: 6 });
  m.cyl(0.024, 0.085, { c: 'metalDark', sides: 10, at: [0.4, -0.3, 0.03] });
  m.cyl(0.029, 0.008, { c: 'metalBlack', sides: 10, at: [0.4, -0.3, 0.115] });
  return m;
}

export const models = [
  {
    id: 'donut-shop',
    title: 'Donut shop',
    category: 'shops',
    replaces: ['donut-shop'],
    footprint: [3, 3],
    order: 20,
    notes: 'A small flat-roofed bakery kiosk: white render over a pink tiled dado, a pink parapet band with DONUTS in raised letters, a glazed serving hatch with a steel counter under a striped canvas awning, a glazed door and a wall menu. Its landmark is a glossy fibreglass iced doughnut with sprinkles in a steel cradle on the roof. A table for two under a parasol, planters and a board out front; the oven flue, gas cylinders, bread trays and a bin behind.',
    build: donutShop,
  },
];
