import { Mesh, V, rng } from 'kit/mesh.js';
import { win, door, awning } from 'kit/arch.js';
import { torus, torusPoint, dripBand, blockText, glazing, wheelieBin, carton, flatRoof, flue, downpipe, table, stool, planter, aBoard } from 'models/shops/_lib.js';

const SPRINKLES = ['flowerYellow', 'flowerBlue', 'white', 'leafLime', 'flowerPurple', 'flowerOrange'];

// The roof sign: a ring doughnut on its edge, iced on the street side, with sprinkles.
function giantDonut(m, { at, R = 0.2, r = 0.108, tilt = 9 }) {
  m.group({ at, rx: 90 - tilt }, () => {
    torus(m, R, r, { c: 'bunDough', seg: 24, tube: 10 });
    const wave = (k) => (i) => 13 * Math.sin(i * 1.9 + k) + 9 * Math.sin(i * 0.8 + k * 2.3);
    torus(m, R, r + 0.012, { c: 'icingPink', seg: 24, tube: 6, t0: -6, t1: 186, edge0: (i) => -Math.abs(wave(1)(i)), edge1: (i) => Math.abs(wave(4)(i)) * 0.7, sink: 0.016 });
    const rand = rng(7);
    for (let i = 0; i < 26; i++) {
      const [p, n, eu, ev] = torusPoint(R, r + 0.014, i * (360 / 26) + rand.range(-5, 5), rand.range(24, 156));
      const a = rand.range(0, Math.PI), d = V.add(V.mul(eu, Math.cos(a)), V.mul(ev, Math.sin(a)));
      m.bar(V.sub(p, V.mul(d, 0.02)), V.add(p, V.mul(d, 0.02)), 0.013, { c: SPRINKLES[i % SPRINKLES.length], g: [0.4, 1] });
    }
  });
}

// A small doughnut for the counter and the table.
function miniDonut(m, at, icing) {
  m.cyl(0.021, 0.012, { c: 'bunDough', sides: 8, at, bevel: 0.004 });
  m.cyl(0.018, 0.005, { c: icing, sides: 8, at: [at[0], at[1], at[2] + 0.011], bevel: 0.003 });
  m.cyl(0.006, 0.003, { c: 'bunDough', sides: 5, at: [at[0], at[1], at[2] + 0.0155], g: 0.2 });
}

function donutShop() {
  const m = new Mesh();
  const W = 1.0, D = 0.78, CY = 0.14;
  const P = 0.05, ZT = 0.63, PAR = 0.075;
  const hw = W / 2, hd = D / 2;
  const WALL = 'wallSky';

  // Terrace in front of the counter.
  m.box(1.06, 0.5, 0.032, { c: 'walkway', at: [0, -0.47, 0], bevel: 0.008, open: 'b' });
  for (const x of [-0.27, 0, 0.27]) m.decal(0.008, 0.44, { c: 'pavementJoint', at: [x, -0.48, 0.0355] });

  m.group({ at: [0, CY, 0] }, () => {
    m.box(W + 0.05, D + 0.05, P + 0.015, { c: 'stone', bevel: 0.012, open: 'b' });
    m.box(W, D, ZT - P, { c: WALL, at: [0, 0, P], open: 'bt' });
    // Pink dado with a cream rail, white corner posts.
    m.box(W + 0.016, D + 0.016, 0.11, { c: 'wallRose', at: [0, 0, P], open: 'b' });
    m.box(W + 0.03, D + 0.03, 0.018, { c: 'cream', at: [0, 0, P + 0.11], bevel: 0.005 });
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) m.box(0.07, 0.07, ZT - P - 0.128, { c: 'trimWhite', at: [sx * (hw - 0.02), sy * (hd - 0.02), P + 0.128], open: 'bt' });

    // Icing for a parapet, running down the walls.
    flatRoof(m, { w: W + 0.03, d: D + 0.03, h: PAR, t: 0.045, c: 'icingPink', cap: 'cream', deck: 'roofFlat', at: [0, 0, ZT] });
    const long = [[-0.44, 0.07], [-0.33, 0.035], [-0.2, 0.09], [-0.07, 0.04], [0.05, 0.06], [0.19, 0.03], [0.3, 0.085], [0.43, 0.05]];
    const short = [[-0.32, 0.05], [-0.2, 0.085], [-0.06, 0.035], [0.08, 0.07], [0.21, 0.04], [0.32, 0.08]];
    // Short drips over the sign.
    const front = long.map(([x, l]) => [x, Math.abs(x) < 0.26 ? 0.028 : l]);
    for (const sd of ['s', 'n']) m.side(sd, W + 0.03, D + 0.03, () => dripBand(m, W + 0.03, ZT - 0.012, ZT + PAR, sd === 's' ? front : long.map(([x, l]) => [-x, l])));
    for (const sd of ['e', 'w']) m.side(sd, W + 0.03, D + 0.03, () => dripBand(m, D + 0.03, ZT - 0.012, ZT + PAR, sd === 'e' ? short : short.map(([x, l]) => [-x, l * 0.9])));

    m.side('s', W, D, () => {
      // Serving window with a counter, the door beside it.
      glazing(m, -0.16, 0.2, 0.5, 0.22, { bays: 2, frame: 'trimWhite', bar: 0.022 });
      m.box(0.56, 0.08, 0.022, { c: 'woodLight', at: [-0.16, -0.04, 0.18], bevel: 0.005 });
      for (const x of [-0.36, 0.04]) m.box(0.02, 0.05, 0.05, { c: 'trimWhite', at: [x, -0.025, 0.132] });
      m.box(0.2, 0.06, 0.008, { c: 'cream', at: [-0.26, -0.045, 0.202] });
      miniDonut(m, [-0.32, -0.045, 0.21], 'icingPink');
      miniDonut(m, [-0.26, -0.045, 0.21], 'icingChoc');
      miniDonut(m, [-0.2, -0.045, 0.21], 'cream');
      m.cyl(0.016, 0.03, { c: 'brass', sides: 8, at: [-0.02, -0.045, 0.2], r2: 0.004 });
      door(m, 0.3, P, 0.18, 0.31, { c: 'doorPink', light: 'glassShop', knob: 'brass' });
      awning(m, -0.01, 0.475, 0.9, { out: 0.2, drop: 0.09, stripes: 9, c: ['awnPink', 'awnWhite'], valance: 0.035 });
      m.box(0.5, 0.014, 0.1, { c: 'cream', at: [0, -0.007, 0.482], bevel: 0.004 });
      blockText(m, 'DONUTS', { px: 0.011, depth: 0.008, c: 'icingChoc', g: 0.7, at: [0, -0.014, 0.494] });
    });

    m.side('e', W, D, () => {
      win(m, -0.08, 0.24, 0.24, 0.24, { glass: 'glassShop', shutters: 'doorPink', box: { c: 'woodWhite', plants: ['flowerPink', 'leaf', 'flowerWhite', 'leaf', 'flowerPink'] } });
      downpipe(m, 0.3, P, ZT, { c: 'metalWhite' });
    });
    m.side('w', W, D, () => {
      win(m, 0.06, 0.26, 0.2, 0.2, { glass: 'glassShop', sill: 'trimWhite' });
      // Today's specials in a frame.
      m.box(0.16, 0.012, 0.2, { c: 'woodWhite', at: [-0.2, -0.006, 0.22] });
      m.panel(0.13, 0.17, { c: 'icingChoc', at: [-0.2, -0.0155, 0.235] });
      for (let i = 0; i < 4; i++) m.panel(i % 2 ? 0.07 : 0.1, 0.01, { c: i === 3 ? 'icingPink' : 'chalk', at: [-0.2 - (i % 2 ? 0.015 : 0), -0.018, 0.26 + i * 0.034], g: 0.8 });
    });
    m.side('n', W, D, () => {
      door(m, -0.22, P, 0.17, 0.3, { c: 'doorWhite', light: null, frame: 'cream' });
      win(m, 0.2, 0.3, 0.18, 0.16, { glass: 'glassShop', mull: [1, 0] });
      m.box(0.1, 0.02, 0.07, { c: 'metalLight', at: [-0.02, -0.01, 0.4], bevel: 0.005 });
      for (let k = 0; k < 3; k++) m.panel(0.08, 0.01, { c: 'metalDark', at: [-0.02, -0.0235, 0.412 + k * 0.02] });
    });

    // On the roof: the doughnut on its plinth with two stays behind, the oven flue and a hatch.
    const ZR = ZT + 0.012;
    m.box(0.36, 0.2, 0.07, { c: 'cream', at: [0, 0, ZR], bevel: 0.012, open: 'b' });
    m.box(0.39, 0.23, 0.02, { c: 'icingPink', at: [0, 0, ZR], open: 'b' });
    giantDonut(m, { at: [0, 0.005, ZR + 0.05 + 0.3] });
    for (const sx of [-1, 1]) m.rod([sx * 0.21, 0.26, ZR], [sx * 0.16, 0.09, ZR + 0.38], 0.009, { c: 'metalLight' });
    flue(m, { at: [-0.33, 0.2, ZR], h: 0.26, r: 0.032 });
    m.box(0.14, 0.14, 0.035, { c: 'metalMid', at: [0.33, 0.22, ZR], bevel: 0.008, open: 'b' });
    m.box(0.02, 0.07, 0.012, { c: 'metalDark', at: [0.33, 0.22, ZR + 0.035] });

    // Round the back: a bin and the morning's delivery.
    wheelieBin(m, { c: 'metalDark', lid: 'awnPink', at: [0.1, hd + 0.09, 0], rz: 176 });
    for (let k = 0; k < 3; k++) m.box(0.15, 0.11, 0.036, { c: k === 1 ? 'awnMint' : 'awnBlue', at: [0.33, hd + 0.085, k * 0.038], rz: k * 5 - 4, open: 'b' });
    for (const [x, y] of [[-0.04, -0.02], [0.03, 0.02], [0, -0.01]]) m.blob(0.03, { c: 'bunDough', detail: 0, jitter: 0.08, seed: 4, at: [0.33 + x, hd + 0.085 + y, 0.118], s: [1, 1, 0.6] });
    carton(m, { at: [-0.4, hd + 0.075, 0], rz: 8, w: 0.13, d: 0.1, h: 0.05, c: 'wallRose' });
    carton(m, { at: [-0.39, hd + 0.075, 0.05], rz: -6, w: 0.12, d: 0.09, h: 0.045, c: 'cream' });
  });

  // On the terrace: a table for two, the menu board, planters by the door.
  table(m, { at: [-0.3, -0.5, 0.032], r: 0.08, top: 'cream', rim: 'awnPink', leg: 'metalWhite' });
  miniDonut(m, [-0.32, -0.49, 0.172], 'icingPink');
  m.cyl(0.014, 0.022, { c: 'white', sides: 7, at: [-0.26, -0.52, 0.17] });
  stool(m, { at: [-0.44, -0.47, 0.032], seat: 'awnPink', leg: 'metalWhite' });
  stool(m, { at: [-0.19, -0.6, 0.032], seat: 'awnMint', leg: 'metalWhite' });
  aBoard(m, { at: [0.1, -0.6, 0.032], rz: -14, c: 'woodWhite', face: 'icingChoc', ink: 'chalk', head: 'icingPink', lines: 4 });
  planter(m, { at: [0.45, -0.34, 0.032], rz: 90, w: 0.18, d: 0.09, c: 'woodWhite', plants: ['leafBlossom', 'leaf'], seed: 2 });
  planter(m, { at: [-0.47, -0.3, 0.032], rz: 90, w: 0.1, d: 0.09, c: 'woodWhite', plants: ['leafBlossom'], seed: 6 });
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
    notes: 'Pastel bakery kiosk: sky-blue walls with a pink dado, a parapet of pink icing that drips down the walls, a giant iced doughnut with sprinkles on the roof, a serving window with doughnuts on the counter under a pink and white awning, a pink door, a menu board and a table for two on the terrace, the oven flue, a bin and bread crates at the back.',
    build: donutShop,
  },
];
