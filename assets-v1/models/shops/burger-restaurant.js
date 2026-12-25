import { Mesh, rng } from 'kit/mesh.js';
import { door, awning } from 'kit/arch.js';
import { roundRect, roundWalls, roundBox, roundCoping, blockText, glazing, wheelieBin, acUnit, flue, downpipe, table, stool, parasol, planter } from 'models/shops/_lib.js';

const TAU = Math.PI * 2;
const DOME = [[0.2, 0.232], [0.262, 0.243], [0.285, 0.275], [0.275, 0.325], [0.235, 0.375], [0.16, 0.412], [0.07, 0.43], [0, 0.434]];

// The roof sign: sesame bun, tomato, cheese melting over the patty, a lettuce frill, on z = 0.
function burger(m, { at, s = 1 }) {
  const N = 16;
  m.group({ at, s }, () => {
    m.lathe([[0.19, 0], [0.25, 0.018], [0.272, 0.05], [0.268, 0.082], [0.245, 0.1]], { c: 'bunDough', sides: N, smooth: 'all', g: [0, 0.8] });
    m._prim({ c: 'lettuce' }, (emit) => {
      const K = 24;
      const P = (i, outer) => {
        const a = (i / K) * TAU, r = outer ? 0.33 + (i % 2 ? 0.016 : -0.012) : 0.2;
        return [r * Math.cos(a), r * Math.sin(a), outer ? 0.088 + (i % 2 ? 0.03 : -0.03) : 0.12];
      };
      for (let i = 0; i < K; i++) {
        // Triangles, not quads: the frill twists, and each face is seen from above and below.
        const [a, b, c, d] = [P(i, false), P(i, true), P(i + 1, true), P(i + 1, false)];
        for (const t of [[a, b, c], [a, c, d]]) {
          emit(t);
          emit(t.slice().reverse());
        }
      }
    });
    m.lathe([[0.235, 0.112], [0.27, 0.122], [0.281, 0.15], [0.27, 0.18], [0.24, 0.192]], { c: 'patty', sides: N, smooth: 'all' });
    // Cheese: a square slice laid cornerwise, its four corners hanging down over the patty.
    const C = 0.35, cut = 0.11, slab = [], flaps = [];
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + 0.3, c = [C * Math.cos(a), C * Math.sin(a)];
      const e = (da) => [Math.cos(a + da), Math.sin(a + da)];
      const p1 = [c[0] + e(-Math.PI * 0.75)[0] * cut, c[1] + e(-Math.PI * 0.75)[1] * cut], p2 = [c[0] + e(Math.PI * 0.75)[0] * cut, c[1] + e(Math.PI * 0.75)[1] * cut];
      slab.push(p1, p2);
      flaps.push([p1, p2, [c[0] * 0.87, c[1] * 0.87]]);
    }
    m.extrude(slab, 0.014, { c: 'cheese', at: [0, 0, 0.19], g: 0.9 });
    for (const [p1, p2, t] of flaps) {
      const a = [p1[0], p1[1], 0.204], b = [p2[0], p2[1], 0.204], tip = [t[0], t[1], 0.115];
      m.tri(a, tip, b, { c: 'cheese', g: [0.2, 0.9] });
      m.tri(b, tip, a, { c: 'cheese', g: [0, 0.5] });
    }
    m.cyl(0.264, 0.03, { c: 'tomato', sides: N, at: [0, 0, 0.204], bevel: 0.008 });
    m.lathe(DOME, { c: 'bunDough', sides: N, smooth: 'all' });
    const rand = rng(11);
    const rings = [[2.5, 6], [3.45, 6], [4.4, 4], [5.5, 2]];
    rings.forEach(([u, n], ri) => {
      const k = Math.floor(u), f = u - k;
      const [r0, z0] = DOME[k], [r1, z1] = DOME[k + 1];
      const r = r0 + (r1 - r0) * f, z = z0 + (z1 - z0) * f;
      const tilt = (Math.atan2(z1 - z0, -(r1 - r0)) * 180) / Math.PI;
      for (let i = 0; i < n; i++) {
        const ph = ((i + ri * 0.5 + rand.range(-0.15, 0.15)) / n) * 360;
        m.group({ at: [r * Math.cos((ph * Math.PI) / 180), r * Math.sin((ph * Math.PI) / 180), z], rz: ph, ry: 90 - tilt }, () => {
          m.lathe([[0.017, 0], [0.012, 0.007], [0, 0.01]], { c: 'sesame', sides: 4, smooth: 'all', at: [0, 0, -0.003], rz: rand.range(0, 180), s: [1.7, 1, 1] });
        });
      }
    });
  });
}

function miniBurger(m, at) {
  m.cyl(0.02, 0.008, { c: 'bunDough', sides: 7, at });
  m.cyl(0.022, 0.006, { c: 'patty', sides: 7, at: [at[0], at[1], at[2] + 0.008] });
  m.lathe([[0.021, 0], [0.019, 0.01], [0, 0.016]], { c: 'bunDough', sides: 7, smooth: 'all', at: [at[0], at[1], at[2] + 0.014] });
}

function burgerBar() {
  const m = new Mesh();
  const W = 1.5, D = 0.9, CY = 0.34, RC = 0.16;
  const P = 0.05, ZT = 0.66, PAR = 0.06;
  const hw = W / 2, hd = D / 2;
  const R = (x) => [RC + x, RC + x, 0, 0];
  const WALL = 'wallCream';

  // Patio with a path to the door.
  roundBox(m, 1.86, 0.64, 0.12, 0.032, { c: 'walkway', at: [0, -0.64, 0] });
  m.box(0.42, 0.24, 0.032, { c: 'walkway', at: [0, -0.2, 0], open: 'b' });
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) m.decal(0.05, 0.05, { c: (i + j) % 2 ? 'black' : 'white', at: [-0.125 + i * 0.05, -0.2 + j * 0.05, 0.0355] });

  m.group({ at: [0, CY, 0] }, () => {
    roundBox(m, W + 0.04, D + 0.04, R(0.02), P + 0.012, { c: 'concreteDark' });
    roundWalls(m, W, D, R(0), P, ZT + PAR, { c: WALL, gz: [0, ZT + PAR] });
    // Mint dado under a chrome rail, two red speed stripes, a chrome coping.
    roundWalls(m, W + 0.014, D + 0.014, R(0.007), P, 0.18, { c: 'awnMint' });
    roundBox(m, W + 0.03, D + 0.03, R(0.015), 0.014, { c: 'chrome', at: [0, 0, 0.18] });
    for (const z of [0.535, 0.575]) roundWalls(m, W + 0.01, D + 0.01, R(0.005), z, z + 0.02, { c: 'tomato', g: 0.6 });
    roundWalls(m, W + 0.026, D + 0.026, R(0.013), ZT + PAR - 0.006, ZT + PAR + 0.012, { c: 'chrome' });
    roundCoping(m, W + 0.026, D + 0.026, R(0.013), 0.058, ZT + PAR + 0.012, { c: 'chrome', g: 0.8 });
    roundWalls(m, W - 0.09, D - 0.09, R(-0.045), ZT, ZT + PAR + 0.012, { c: WALL, inward: true, g: [0, 0.6] });
    m.extrude(roundRect(W - 0.09, D - 0.09, R(-0.045)), 0.002, { c: 'roofFlat', at: [0, 0, ZT + 0.01], walls: false, capBottom: false });
    // Glazing that wraps the two street corners.
    roundWalls(m, W + 0.008, D + 0.008, R(0.004), 0.21, 0.45, { c: 'glassShop', arcs: [0, 1] });
    for (const z of [0.2, 0.445]) roundWalls(m, W + 0.02, D + 0.02, R(0.01), z, z + 0.016, { c: 'chrome', arcs: [0, 1] });
    for (const sx of [-1, 1]) {
      for (const a of [0, 30, 60, 90]) {
        const th = ((270 + a) * Math.PI) / 180;
        m.box(0.018, 0.018, 0.25, { c: 'chrome', at: [sx * (hw - RC + (RC + 0.006) * Math.cos(th)), -hd + RC + (RC + 0.006) * Math.sin(th), 0.205], rz: sx * a });
      }
    }

    m.side('s', W, D, () => {
      for (const sx of [-1, 1]) glazing(m, sx * 0.385, 0.2, 0.39, 0.26, { bays: 2, frame: 'chrome', bar: 0.018 });
      // Double door with a chrome surround and a porthole in each leaf.
      m.frame(0.36, 0.385, 0.024, 0.03, { c: 'chrome', at: [0, 0, P - 0.004] });
      for (const s of [-1, 1]) {
        m.panel(0.155, 0.335, { c: 'awnMint', at: [s * 0.078, -0.006, P + 0.018] });
        m.cyl(0.045, 0.006, { c: 'chrome', sides: 10, at: [s * 0.078, -0.006, P + 0.24], rx: 90 });
        m.cyl(0.035, 0.004, { c: 'glassShop', sides: 10, at: [s * 0.078, -0.012, P + 0.24], rx: 90 });
        m.box(0.012, 0.014, 0.09, { c: 'chrome', at: [s * 0.022, -0.016, P + 0.12] });
      }
      m.box(0.008, 0.008, 0.335, { c: 'chrome', at: [0, -0.008, P + 0.018] });
      awning(m, 0, 0.51, 1.16, { out: 0.2, drop: 0.09, stripes: 11, c: ['awnMint', 'awnWhite'], valance: 0.035 });
      // The sign, standing through the parapet line.
      const ZS = 0.675;
      m.box(0.86, 0.028, 0.2, { c: 'tomato', at: [0, -0.012, ZS - 0.1] });
      m.box(0.86, 0.02, 0.228, { c: 'chrome', at: [0, -0.006, ZS - 0.114] });
      for (const sx of [-1, 1]) {
        m.cyl(0.1, 0.028, { c: 'tomato', sides: 14, at: [sx * 0.43, 0.003, ZS], rx: 90 });
        m.cyl(0.114, 0.02, { c: 'chrome', sides: 14, at: [sx * 0.43, 0.005, ZS], rx: 90 });
      }
      blockText(m, 'BURGERS', { px: 0.021, depth: 0.012, c: 'cream', at: [0, -0.026, ZS - 0.0735] });
    });

    m.side('e', W, D, () => {
      // Take-away hatch: a dark opening, a counter with an order on it, its own awning and a menu.
      m.panel(0.26, 0.19, { c: 'glassDark', at: [0.1, -0.004, 0.23] });
      m.frame(0.3, 0.23, 0.022, 0.022, { c: 'chrome', at: [0.1, 0, 0.21] });
      m.box(0.34, 0.085, 0.02, { c: 'chrome', at: [0.1, -0.042, 0.2] });
      m.box(0.045, 0.035, 0.06, { c: 'woodLight', at: [0.04, -0.05, 0.22] });
      m.cyl(0.014, 0.035, { c: 'tomato', r2: 0.017, sides: 7, at: [0.15, -0.055, 0.22] });
      m.cyl(0.018, 0.005, { c: 'white', sides: 7, at: [0.15, -0.055, 0.255] });
      awning(m, 0.1, 0.5, 0.38, { out: 0.12, drop: 0.055, stripes: 4, c: ['awnMint', 'awnWhite'], valance: 0.028 });
      m.box(0.13, 0.014, 0.19, { c: 'chrome', at: [0.37, -0.007, 0.23] });
      m.panel(0.106, 0.166, { c: 'trimDark', at: [0.37, -0.0175, 0.242] });
      for (let i = 0; i < 4; i++) m.panel(i % 2 ? 0.05 : 0.076, 0.01, { c: i === 3 ? 'cheese' : 'chalk', at: [0.37 - (i % 2 ? 0.012 : 0), -0.02, 0.265 + i * 0.034], g: 0.8 });
    });
    m.side('w', W, D, () => {
      glazing(m, -0.06, 0.2, 0.46, 0.26, { bays: 2, frame: 'chrome', bar: 0.018 });
      downpipe(m, 0.38, P, ZT, { c: 'metalLight' });
    });
    m.side('n', W, D, () => {
      door(m, -0.3, P, 0.17, 0.3, { c: 'awnMint', frame: 'trimWhite', light: 'glassDark', panels: 1, knob: 'chrome', step: 'concrete' });
      glazing(m, 0.42, 0.3, 0.24, 0.15, { bays: 2, frame: 'chrome', bar: 0.016, glint: false });
      // Kitchen extract: a duct up the wall to a stack on the roof.
      m.box(0.09, 0.05, ZT + PAR - 0.26, { c: 'metalLight', at: [0.05, -0.025, 0.3] });
      m.box(0.13, 0.03, 0.09, { c: 'metalMid', at: [0.05, -0.015, 0.25] });
      for (let k = 0; k < 3; k++) m.panel(0.1, 0.012, { c: 'metalBlack', at: [0.05, -0.0335, 0.265 + k * 0.024] });
      m.box(0.09, 0.16, 0.05, { c: 'metalLight', at: [0.05, 0.03, ZT + PAR + 0.012] });
    });

    // On the roof: the burger on its stand, the extract stack, an air unit and the sign's stays.
    const ZR = ZT + 0.012;
    m.cyl(0.15, 0.04, { c: 'awnMint', sides: 14, at: [0, -0.04, ZR], bevel: 0.01 });
    m.cyl(0.045, 0.13, { c: 'chrome', sides: 10, at: [0, -0.04, ZR + 0.04] });
    m.lathe([[0.05, 0], [0.19, 0.03], [0.2, 0.045], [0.19, 0.05]], { c: 'chrome', sides: 14, at: [0, -0.04, ZR + 0.15] });
    burger(m, { at: [0, -0.04, ZR + 0.185], s: 1.12 });
    flue(m, { at: [-0.05, hd - 0.12, ZR + 0.05], h: 0.22, r: 0.034, c: 'chrome', cap: 'metalMid' });
    acUnit(m, { at: [0.52, 0.2, ZR], w: 0.24, d: 0.17, h: 0.12, rz: 90 });
    m.box(0.14, 0.14, 0.035, { c: 'metalMid', at: [-0.52, 0.22, ZR], bevel: 0.008, open: 'b' });
    for (const sx of [-1, 1]) m.rod([sx * 0.36, -hd + 0.03, ZT + PAR + 0.03], [sx * 0.36, -hd + 0.2, ZR], 0.008, { c: 'metalMid', sides: 4 });

    // Round the back: bins, bottle crates and the gas.
    wheelieBin(m, { c: 'metalGreen', at: [-0.55, hd + 0.085, 0], rz: 180 });
    wheelieBin(m, { c: 'metalDark', lid: 'tomato', at: [-0.7, hd + 0.085, 0], rz: 186 });
    for (let k = 0; k < 3; k++) m.box(0.13, 0.1, 0.045, { c: k === 1 ? 'playRed' : 'playYellow', at: [-0.38 + (k === 2 ? 0.006 : 0), hd + 0.08, k * 0.047], rz: k * 5 - 3, open: 'b' });
    for (const x of [0.55, 0.63]) {
      m.lathe([[0.03, 0], [0.03, 0.11], [0.02, 0.135], [0.01, 0.14], [0.01, 0.155]], { c: 'metalRed', sides: 6, at: [x, hd + 0.05, 0], smooth: 'all' });
    }
  });

  // Patio: two tables under parasols, stools, an order on each table, planters at the path.
  for (const sx of [-1, 1]) {
    const tx = sx * 0.56, ty = -0.64, z = 0.032;
    table(m, { at: [tx, ty, z], r: 0.1 });
    parasol(m, { at: [tx, ty, z], r: 0.27, h: 0.47, c: ['tomato', 'awnWhite'], pole: 'metalLight', foot: false, phase: sx * 0.25 });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + (sx > 0 ? 0.5 : 2.1);
      stool(m, { at: [tx + Math.cos(a) * 0.175, ty + Math.sin(a) * 0.175, z], seat: 'tomato' });
    }
    miniBurger(m, [tx + 0.045, ty - 0.03, z + 0.138]);
    m.cyl(0.012, 0.03, { c: sx > 0 ? 'tomato' : 'awnMint', r2: 0.015, sides: 6, at: [tx - 0.04, ty + 0.035, z + 0.138] });
    planter(m, { at: [sx * 0.3, -0.9, z], w: 0.2, d: 0.09, c: 'woodWhite', plants: ['hedge', 'flowerRed'], details: [1, 0], seed: sx + 4 });
  }
  return m;
}

export const models = [
  {
    id: 'burger-restaurant',
    title: 'Burger bar',
    category: 'shops',
    replaces: ['burger-restaurant'],
    footprint: [4, 4],
    order: 40,
    notes: 'Cream 1950s diner with rounded, glazed street corners, a mint dado, red speed stripes and chrome trim; a big burger on a chrome stand on the roof (sesame bun, tomato, melting cheese, patty, lettuce frill), BURGERS in raised letters on a red sign, a mint and white awning over porthole doors, a take-away hatch on the side, a patio with two tables under red and white parasols, and a kitchen door, extract duct, bins, crates and gas bottles at the back.',
    build: burgerBar,
  },
];
