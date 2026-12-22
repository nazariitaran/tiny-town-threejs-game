import { Mesh, hash } from 'kit/mesh.js';
import { ring, polar, bloom, rectLathe, face5, longBox, facetRing } from 'models/garden/_lib.js';

/** A jet of water that leaves a rim at r0, z0 on bearing `deg` and falls in an arc to r1, z1, with a splash where it lands. */
function arc(m, deg, r0, z0, r1, z1, th, splash, knees = [0.55]) {
  const at = (t) => polar(r0 + (r1 - r0) * t, deg, z0 + (z1 - z0) * t * t);
  m.pipe([at(0), ...knees.map(at), at(1)], th, { c: 'waterFoam', sides: 3, g: [0.3, 1] });
  ring(m, 0, splash, z1 + 0.004, { c: 'waterFoam', sides: 6, phase: deg, at: polar(r1, deg, 0) });
}

function fountain() {
  const m = new Mesh();
  const N = 12, WZ = 0.1;
  m.lathe([[0.415, 0], [0.385, 0.05], [0.385, 0.112]], { c: 'stone', sides: N, capTop: false });
  m.lathe([[0.405, 0.106], [0.405, 0.138], [0.393, 0.15], [0.335, 0.15], [0.335, WZ]], { c: 'plaster', sides: N, capTop: false, capBottom: false });
  ring(m, 0.17, 0.335, WZ, { c: 'water', sides: N });
  ring(m, 0.06, 0.17, WZ, { c: 'waterPool', sides: N });
  // A stemmed bowl in the middle with a bubbling jet; it spills over in four arcs.
  m.lathe([[0.09, WZ - 0.01], [0.07, 0.14], [0.034, 0.165], [0.05, 0.225]], { c: 'stone', sides: 8 });
  m.lathe([[0.05, 0.222], [0.115, 0.25], [0.14, 0.285], [0.112, 0.29], [0.108, 0.276]], { c: 'plaster', sides: 10, capTop: false, capBottom: false });
  ring(m, 0, 0.108, 0.276, { c: 'water', sides: 10 });
  m.lathe([[0.02, 0.27], [0.011, 0.33], [0.022, 0.352], [0, 0.366]], { c: 'waterFoam', sides: 6, smooth: 'all' });
  for (const a of [35, 125, 215, 305]) arc(m, a, 0.128, 0.287, 0.2, WZ, 0.0045, 0.024);
  // Lily pads, one in flower.
  ring(m, 0, 0.036, WZ + 0.004, { c: 'lilyPad', sides: 6, at: [0.24, -0.15, 0] });
  ring(m, 0, 0.028, WZ + 0.004, { c: 'lilyPad', sides: 6, at: [-0.2, 0.19, 0], phase: 10 });
  ring(m, 0, 0.03, WZ + 0.004, { c: 'lilyPad', sides: 6, at: [-0.26, 0.11, 0], phase: 40 });
  bloom(m, [0.245, -0.145, WZ + 0.012], 'flowerPink', 0.015, 3);
  return m;
}

function pigeon(m, at, rz, c = 'greyMid') {
  m.group({ at, rz }, () => {
    m.blob(0.022, { c, detail: 0, jitter: 0.08, seed: 3, at: [0, 0, 0.022], s: [1.5, 0.95, 0.95] });
    m.lathe([[0, -0.011], [0.012, 0], [0, 0.012]], { c: 'duckHead', sides: 4, smooth: 'all', at: [0.026, 0, 0.044] });
    m.cone(0.005, 0.014, { c: 'duckBill', sides: 3, at: [0.035, 0, 0.044], ry: 90 });
    m.tri([-0.024, -0.011, 0.026], [-0.058, 0, 0.016], [-0.024, 0.011, 0.026], { c: 'greyDark' });
  });
}

function tieredFountain() {
  const m = new Mesh();
  const WZ = 0.15;
  // The octagonal basin: a dark step, a battered wall and a pale coping.
  facetRing(m, [[0.76, 0], [0.76, 0.045]], { c: 'stoneDark' });
  m.poly([0, 1, 2, 3, 4, 5, 6, 7].map((i) => polar(0.76, 22.5 + i * 45, 0.045)), { c: 'stoneDark' });
  facetRing(m, [[0.692, 0.04], [0.672, 0.17]], { c: 'stone' });
  facetRing(m, [[0.708, 0.164], [0.708, 0.204], [0.696, 0.216], [0.605, 0.216], [0.605, WZ]], { c: 'plaster' });
  facetRing(m, [[0.605, WZ], [0.1, WZ]], { c: 'water' });
  // The turned column: a drum, a baluster, the wide lower bowl, a second baluster, the upper bowl and a copper finial.
  m.lathe([[0.15, WZ - 0.01], [0.15, 0.2], [0.09, 0.225]], { c: 'stone', sides: 8, capTop: false });
  m.lathe([[0.09, 0.225], [0.1, 0.29], [0.06, 0.39], [0.107, 0.437]], { c: 'stone', sides: 6, capTop: false, capBottom: false });
  m.lathe([[0.105, 0.435], [0.3, 0.474], [0.375, 0.546], [0.34, 0.552], [0.334, 0.528]], { c: 'plaster', sides: 12, capTop: false, capBottom: false });
  facetRing(m, [[0.334, 0.528], [0.05, 0.528]], { c: 'water', sides: 12 });
  m.lathe([[0.07, 0.52], [0.075, 0.61], [0.048, 0.685], [0.065, 0.715]], { c: 'stone', sides: 6, capTop: false, capBottom: false });
  m.lathe([[0.065, 0.713], [0.14, 0.735], [0.2, 0.778], [0.174, 0.786], [0.168, 0.768]], { c: 'plaster', sides: 8, capTop: false, capBottom: false });
  ring(m, 0.03, 0.168, 0.768, { c: 'water', sides: 8 });
  m.lathe([[0.045, 0.765], [0.034, 0.8], [0.058, 0.835], [0.04, 0.875], [0.02, 0.89], [0, 0.932]], { c: 'roofCopper', sides: 5, smooth: 'all' });
  // Water leaves each bowl in arcs and splashes where it lands.
  for (let k = 0; k < 4; k++) arc(m, k * 90 + 22.5, 0.186, 0.783, 0.26, 0.528, 0.005, 0.024);
  for (let k = 0; k < 8; k++) arc(m, k * 45, 0.36, 0.548, 0.47, WZ, 0.0062, 0.034, [0.45, 0.78]);
  pigeon(m, polar(0.655, 205, 0.216), 100);
  pigeon(m, polar(0.65, 232, 0.216), -40, 'greyLight');
  return m;
}

function lounger(m, at, c) {
  m.group({ at }, () => {
    m.group({ rz: 90 }, () => longBox(m, 0.3, 0.112, 0.012, { c: 'woodLight', at: [-0.01, 0, 0.034], g: [0.4, 1] }));
    for (const y of [-0.12, 0.11]) m.box(0.1, 0.016, 0.04, { c: 'woodLight', at: [0, y, 0], g: [0.1, 0.7] });
    m.box(0.1, 0.2, 0.016, { c, at: [0, 0.04, 0.044] });
    m.group({ at: [0, -0.058, 0.046], rx: -38 }, () => {
      m.box(0.1, 0.115, 0.016, { c, at: [0, -0.0575, 0] });
      m.box(0.07, 0.034, 0.01, { c: 'awnWhite', at: [0, -0.09, 0.016] });
    });
  });
}

function pottedPalm(m, at, r, seed) {
  m.group({ at }, () => {
    m.lathe([[r * 0.62, 0], [r, r * 1.5]], { c: 'terracottaPot', sides: 6 });
    m.blob(r * 1.5, { c: 'leafDark', detail: 0, jitter: 0.12, seed, at: [0, 0, r * 2.5], s: [1, 1, 0.85], centre: [0, 0, r * 2] });
    m.blob(r * 1.05, { c: 'leaf', detail: 0, jitter: 0.12, seed: seed + 3, at: [r * 0.5, -r * 0.3, r * 3.6], centre: [0, 0, r * 2] });
  });
}

function swimmingPool() {
  const m = new Mesh();
  const Z = 0.02, WZ = 0.008, COPE = 0.056, IN = 0.056;
  const HOLE = [-0.75, -0.25, 0.5, 0.5];
  m.box(2, 1.5, Z, { c: 'stone', open: 't' });
  // Terrace: 0.25 tiles with the joints cut in; the rows of joints run through, the tiles sit between them.
  const J = 0.007;
  const xs = [-1], ys = [-0.75];
  for (let k = 0; k < 7; k++) xs.push(-0.75 + k * 0.25 - J, -0.75 + k * 0.25 + J);
  for (let k = 0; k < 5; k++) ys.push(-0.5 + k * 0.25 - J, -0.5 + k * 0.25 + J);
  xs.push(1);
  ys.push(0.75);
  const inHole = (x, y) => x > HOLE[0] && x < HOLE[2] && y > HOLE[1] && y < HOLE[3];
  const JOINT = { c: 'greyLight', g: 0.15 };
  for (let j = 0; j < ys.length - 1; j++) {
    const y0 = ys[j], y1 = ys[j + 1], cy = (y0 + y1) / 2;
    if (j % 2) {
      const spans = inHole(0, cy) ? [[-1, HOLE[0] + J], [HOLE[2] - J, 1]] : [[-1, 1]];
      for (const [x0, x1] of spans) face5(m, [x0, y0, Z], [x1, y0, Z], [x1, y1, Z], [x0, y1, Z], JOINT, 0);
      continue;
    }
    for (let i = 0; i < xs.length - 1; i++) {
      const x0 = xs[i], x1 = xs[i + 1];
      if (inHole((x0 + x1) / 2, cy)) continue;
      m.quad([x0, y0, Z], [x1, y0, Z], [x1, y1, Z], [x0, y1, Z], i % 2 ? JOINT : { c: 'poolTile', g: 0.5 + 0.5 * hash(i, j, 4) });
    }
  }
  // The basin: a stone coping, a band of blue tile, and water that deepens towards the board.
  rectLathe(m, HOLE, [[0, Z], [0, COPE - 0.007], [0.007, COPE], [IN - 0.007, COPE], [IN, COPE - 0.007], [IN, 0.04]], { c: 'kerb', gz: [Z, COPE] });
  rectLathe(m, HOLE, [[IN, 0.04], [IN, WZ - 0.001]], { c: 'poolBlue', g: [0.2, 1] });
  const X0 = HOLE[0] + IN, X1 = HOLE[2] - IN, Y0 = HOLE[1] + IN, Y1 = HOLE[3] - IN, DIP = 0.0006;
  const wz = (x) => WZ - (DIP * (x - X0)) / (X1 - X0);
  const wx = [X0, -0.5, 0.3, X1], wy = [Y0, -0.046, -0.024, 0.274, 0.296, Y1];
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 5; j++) {
      const line = i === 1 && j % 2 === 1;
      face5(m, [wx[i], wy[j], wz(wx[i])], [wx[i + 1], wy[j], wz(wx[i + 1])], [wx[i + 1], wy[j + 1], wz(wx[i + 1])], [wx[i], wy[j + 1], wz(wx[i])],
        line ? { c: 'poolBlue', g: 0.6 } : { c: 'waterPool', gz: [WZ - DIP, WZ], g: [0.15, 1] }, 0);
    }
  }
  // Steps down into the shallow end.
  [0.036, 0.025, 0.014].forEach((top, k) => m.box(0.05, 0.26, top, { c: 'poolTile', at: [X0 + 0.02 + k * 0.045, Y0 + 0.124, 0], g: [0.2, 1 - 0.3 * k] }));
  // A chrome ladder on the far side.
  for (const x of [0.17, 0.25]) m.pipe([[x, 0.53, Z], [x, 0.53, 0.135], [x, 0.49, 0.162], [x, 0.44, 0.135], [x, 0.436, WZ]], 0.007, { c: 'chrome', sides: 3 });
  for (const z of [0.03, 0.075]) m.rod([0.17, 0.437, z], [0.25, 0.437, z], 0.0055, { c: 'chrome', sides: 3 });
  // The rope that marks the deep end, and a ring left floating.
  const RX = -0.18, NF = 6, FL = (Y1 - Y0) / NF;
  for (let k = 0; k < NF; k++) m.rod([RX, Y0 + k * FL, wz(RX) + 0.004], [RX, Y0 + (k + 1) * FL, wz(RX) + 0.004], 0.011, { c: k % 2 ? 'white' : 'playRed', sides: 4 });
  m.lathe([[0.05, 0], [0.072, 0.013], [0.05, 0.027], [0.028, 0.013], [0.05, 0]], { c: 'playOrange', sides: 8, smooth: 'all', capTop: false, capBottom: false, at: [0.12, 0.3, WZ - 0.004] });
  // Diving board over the deep end.
  const BY = 0.125;
  m.box(0.17, 0.14, 0.06, { c: 'concrete', at: [0.76, BY, 0] });
  m.box(0.03, 0.11, 0.086, { c: 'metalBlue', at: [0.6, BY, 0] });
  longBox(m, 0.5, 0.1, 0.014, { c: 'trimWhite', at: [0.59, BY, 0.086], g: [0.3, 1] });
  face5(m, [0.35, BY - 0.036, 0.1035], [0.82, BY - 0.036, 0.1035], [0.82, BY + 0.036, 0.1035], [0.35, BY + 0.036, 0.1035], { c: 'seatBlue' });
  for (const sy of [-1, 1]) m.pipe([[0.83, BY + sy * 0.062, 0.05], [0.83, BY + sy * 0.062, 0.2], [0.74, BY + sy * 0.062, 0.2], [0.69, BY + sy * 0.062, 0.095]], 0.007, { c: 'chrome', sides: 3 });
  // The sunny side: two loungers under a parasol, a table with a drink, a towel and a ball.
  lounger(m, [-0.53, -0.5, Z], 'awnBlue');
  lounger(m, [-0.19, -0.5, Z], 'awnYellow');
  const PX = -0.36, PY = -0.53, RIM = 0.37, APEX = 0.445, PR = 0.185;
  m.cyl(0.042, 0.022, { c: 'concreteDark', sides: 7, at: [PX, PY, Z], r2: 0.034 });
  for (let k = 0; k < 3; k++) m.rod([PX, PY, Z + (k * (APEX - Z)) / 3], [PX, PY, Z + ((k + 1) * (APEX - Z)) / 3], 0.008, { c: 'woodLight', sides: 4, gz: [Z, APEX] });
  m.cone(0.014, 0.03, { c: 'woodLight', sides: 4, at: [PX, PY, APEX - 0.004] });
  for (let k = 0; k < 8; k++) {
    const a = PX + PR * Math.cos((k * Math.PI) / 4), b = PY + PR * Math.sin((k * Math.PI) / 4);
    const c = PX + PR * Math.cos(((k + 1) * Math.PI) / 4), d = PY + PR * Math.sin(((k + 1) * Math.PI) / 4);
    const sw = k % 2 ? 'awnWhite' : 'awnRed';
    m.tri([a, b, RIM], [c, d, RIM], [PX, PY, APEX], { c: sw, g: [0.45, 1] });
    m.quad([a, b, RIM - 0.026], [c, d, RIM - 0.026], [c, d, RIM], [a, b, RIM], { c: sw, g: [0.1, 0.55] });
    m.tri([c, d, RIM - 0.026], [a, b, RIM - 0.026], [PX, PY, APEX - 0.012], { c: sw, g: 0.05 });
  }
  m.cyl(0.04, 0.008, { c: 'woodLight', sides: 6, at: [PX, -0.39, Z + 0.06] });
  m.rod([PX, -0.39, Z], [PX, -0.39, Z + 0.062], 0.007, { c: 'woodMid', sides: 4 });
  m.cyl(0.011, 0.026, { c: 'flowerOrange', r2: 0.013, sides: 5, at: [PX + 0.008, -0.385, Z + 0.068] });
  m.rod([PX + 0.008, -0.385, Z + 0.085], [PX + 0.02, -0.378, Z + 0.112], 0.0025, { c: 'playRed', sides: 3 });
  const TOWEL = [0.22, -0.52];
  ['awnPink', 'fabricCream', 'awnPink', 'fabricCream', 'awnPink'].forEach((c, k) => {
    m.group({ at: [TOWEL[0], TOWEL[1], Z + 0.004], rz: -18 }, () => m.decal(0.032, 0.2, { c, at: [(k - 2) * 0.032, 0, 0], g: 0.9 }));
  });
  m.sphere(0.04, { c: 'playYellow', seg: 7, rings: 4, at: [0.44, -0.45, Z + 0.04] });
  pottedPalm(m, [-0.88, 0.62, Z], 0.05, 3);
  pottedPalm(m, [0.87, -0.62, Z], 0.042, 7);
  return m;
}

export const models = [
  {
    id: 'fountain',
    title: 'Garden fountain',
    category: 'garden',
    replaces: ['fountain'],
    footprint: [2, 2],
    order: 60,
    notes: 'A low round garden fountain: a stone basin with a pale coping, water with lily pads, and a stemmed bowl in the middle whose bubbling jet spills over in four arcs.',
    build: fountain,
  },
  {
    id: 'tiered-fountain',
    title: 'Town-square fountain',
    category: 'garden',
    replaces: ['tiered-fountain'],
    footprint: [3, 3],
    order: 61,
    notes: 'The town-square fountain: an octagonal basin with a pale coping on a dark step, a turned column carrying two bowls and a copper finial, water falling from bowl to bowl in arcs, and two pigeons on the coping.',
    build: tieredFountain,
  },
  {
    id: 'swimming-pool',
    title: 'Swimming pool',
    category: 'garden',
    replaces: ['swimming-pool'],
    footprint: [4, 3],
    order: 70,
    notes: 'A garden pool on a tiled terrace that fills its lot: a stone coping round blue water that deepens towards the diving board, steps, a chrome ladder, a rope across the deep end and a floating ring; two loungers under a striped parasol, a drink, a towel, a ball and two potted shrubs.',
    ground: false,
    build: swimmingPool,
  },
];
