import { Mesh } from 'kit/mesh.js';
import { leafMass } from 'kit/flora.js';
import { ring, polar, face5, rectLathe, spray, pot, inlay, dropFace } from 'models/garden/_lib.js';

const CAST = { c: 'concrete', tint: '#dbd2c0' };
const FOAM = 'waterFoam';
const WATER = '#7fb6c8', WATER_BOWL = '#93c4d2';

/** Water that leaves a lip at r0, z0 on bearing `deg` and falls to r1, z1; knees: the points in between (0..1). */
function stream(m, deg, r0, z0, r1, z1, th, knees = []) {
  const at = (t) => polar(r0 + (r1 - r0) * Math.sqrt(t), deg, z0 + (z1 - z0) * t);
  m.pipe([at(0), ...knees.map(at), at(1)], th, { c: FOAM, sides: 3, g: [0.4, 1] });
}

/** A level water surface as one many-cornered face. */
function pool(m, r, z, sides, tint, o = {}) {
  m.poly(Array.from({ length: sides }, (_, i) => polar(r, (i + 0.5) * (360 / sides), z)), { c: 'water', tint, ...o });
}

function fountain() {
  const m = new Mesh();
  const N = 16, WZ = 0.066;
  // The basin: a rubble wall under a moulded cast-stone coping, the water well below the rim.
  m.lathe([[0.288, 0], [0.284, 0.062]], { c: 'stone', uv: { scale: 0.5 }, sides: N, capTop: false });
  m.lathe([[0.284, 0.062], [0.298, 0.062], [0.3, 0.076], [0.294, 0.08], [0.256, 0.08], [0.256, 0.05]], { ...CAST, sides: N, capTop: false, capBottom: false });
  pool(m, 0.256, WZ, N, WATER);
  // A baluster carrying a shallow bowl; a low jet wells up in it and spills over the lip.
  m.lathe([[0.058, 0.05], [0.058, 0.078], [0.036, 0.09], [0.026, 0.128], [0.036, 0.142]], { ...CAST, sides: 8, capTop: false });
  m.lathe([[0.036, 0.142], [0.09, 0.152], [0.118, 0.172], [0.109, 0.175], [0.104, 0.166]], { ...CAST, sides: 12, capTop: false, capBottom: false });
  pool(m, 0.104, 0.168, 12, WATER_BOWL);
  m.lathe([[0.012, 0.166], [0.008, 0.186], [0.013, 0.192]], { ...CAST, sides: 5 });
  m.cone(0.007, 0.014, { c: FOAM, sides: 5, at: [0, 0, 0.192] });
  for (let k = 0; k < 6; k++) {
    stream(m, k * 60 + 15, 0.115, 0.1745, 0.134, WZ, 0.0026, [0.22]);
    ring(m, 0, 0.012, WZ + 0.004, { c: FOAM, sides: 5, at: polar(0.134, k * 60 + 15, 0) });
  }
  // A lily pad in flower.
  ring(m, 0, 0.02, WZ + 0.004, { c: 'lilyPad', sides: 6, phase: 0, at: polar(0.2, -35, 0) });
  m.lathe([[0, -0.003], [0.006, 0], [0, 0.005]], { c: 'flowerPink', sides: 5, smooth: 'all', at: polar(0.203, -33, WZ + 0.008) });
  return m;
}

function pigeon(m, at, rz, c = 'greyMid') {
  m.group({ at, rz, s: 0.45 }, () => {
    m.blob(0.022, { c, detail: 0, jitter: 0.08, seed: 3, at: [0, 0, 0.022], s: [1.5, 0.95, 0.95] });
    m.lathe([[0, -0.011], [0.012, 0], [0, 0.012]], { c: 'greyDark', sides: 4, smooth: 'all', at: [0.026, 0, 0.044] });
    m.tri([-0.024, -0.011, 0.026], [-0.058, 0, 0.016], [-0.024, 0.011, 0.026], { c: 'greyDark' });
  });
}

function tieredFountain() {
  const m = new Mesh();
  const N = 16, WZ = 0.118;
  // A paved step, then the basin: a splayed base course, a rubble wall and a heavy cast-stone coping.
  m.lathe([[0.55, 0], [0.55, 0.04]], { ...CAST, tint: '#cfc7b6', sides: N, capTop: false });
  ring(m, 0.47, 0.55, 0.04, { c: 'paving', tint: '#d6cdbb', uv: { scale: 0.5 }, sides: N });
  m.lathe([[0.482, 0.04], [0.468, 0.058]], { ...CAST, sides: N, capTop: false, capBottom: false });
  m.lathe([[0.468, 0.058], [0.463, 0.114]], { c: 'stone', uv: { scale: 0.5 }, sides: N, capTop: false, capBottom: false });
  m.lathe([[0.463, 0.114], [0.482, 0.114], [0.486, 0.129], [0.478, 0.135], [0.432, 0.135], [0.432, 0.1]], { ...CAST, sides: N, capTop: false, capBottom: false });
  pool(m, 0.432, WZ, N, WATER);
  // The column: an octagonal plinth, then three bowls of falling size, each on a turned baluster.
  m.lathe([[0.09, 0.1], [0.09, 0.15], [0.07, 0.16]], { ...CAST, sides: 8, capTop: false, smooth: false });
  m.lathe([[0.07, 0.16], [0.05, 0.168], [0.064, 0.2], [0.04, 0.242], [0.052, 0.254]], { ...CAST, sides: 8, capTop: false, capBottom: false });
  m.lathe([[0.052, 0.254], [0.16, 0.272], [0.222, 0.298], [0.21, 0.302], [0.204, 0.29]], { ...CAST, sides: N, capTop: false, capBottom: false });
  pool(m, 0.204, 0.292, N, WATER_BOWL);
  m.lathe([[0.04, 0.288], [0.047, 0.326], [0.028, 0.372], [0.038, 0.384]], { ...CAST, sides: 8, capTop: false, capBottom: false });
  m.lathe([[0.038, 0.384], [0.098, 0.396], [0.138, 0.416], [0.129, 0.42], [0.125, 0.41]], { ...CAST, sides: 12, capTop: false, capBottom: false });
  pool(m, 0.125, 0.412, 12, WATER_BOWL);
  m.lathe([[0.03, 0.408], [0.022, 0.42], [0.03, 0.448], [0.024, 0.486]], { ...CAST, sides: 6, capTop: false, capBottom: false });
  m.lathe([[0.024, 0.486], [0.058, 0.494], [0.08, 0.508], [0.073, 0.511], [0.07, 0.503]], { ...CAST, sides: 10, capTop: false, capBottom: false });
  pool(m, 0.07, 0.505, 10, WATER_BOWL);
  // A bronze finial gone green, with the water welling out of its tip.
  m.lathe([[0.016, 0.503], [0.011, 0.522], [0.024, 0.54], [0.016, 0.566], [0.006, 0.582]], { c: 'roofCopper', sides: 6, smooth: 'all' });
  m.cone(0.007, 0.019, { c: FOAM, sides: 5, at: [0, 0, 0.581] });
  // Water falls from lip to lip in thin streams.
  for (let k = 0; k < 5; k++) stream(m, k * 72 + 20, 0.078, 0.51, 0.09, 0.412, 0.0022);
  for (let k = 0; k < 6; k++) stream(m, k * 60 + 5, 0.136, 0.419, 0.152, 0.292, 0.0026);
  for (let k = 0; k < 8; k++) {
    stream(m, k * 45 + 11, 0.22, 0.301, 0.25, WZ, 0.003, [0.35]);
    ring(m, 0, 0.016, WZ + 0.004, { c: FOAM, sides: 5, at: polar(0.25, k * 45 + 11, 0) });
  }
  pigeon(m, polar(0.459, 205, 0.135), 100);
  pigeon(m, polar(0.456, 229, 0.135), -40, 'greyLight');
  return m;
}

function lounger(m, at, tint, towel = null) {
  m.group({ at }, () => {
    const W = 0.082, L = 0.24, Z = 0.036, wood = { c: 'planks', tint: '#a87a50', uv: { rot: 90, scale: 0.35 } };
    // A slatted teak frame on two pairs of legs, the back propped up, a long cushion over both.
    m.box(W, 0.152, 0.005, { ...wood, at: [0, 0.044, Z - 0.005] });
    for (const y of [-0.022, 0.108]) m.box(W, 0.007, Z - 0.005, { ...wood, at: [0, y, 0] });
    m.box(W - 0.008, 0.15, 0.006, { c: 'fabric', tint, at: [0, 0.044, Z] });
    m.group({ at: [0, -0.031, Z - 0.004], rx: -36 }, () => {
      m.box(W, 0.094, 0.005, { ...wood, at: [0, -0.047, 0] });
      m.box(W - 0.008, 0.09, 0.006, { c: 'fabric', tint, at: [0, -0.047, 0.005] });
    });
    m.bar([0, -0.098, 0], [0, -0.092, 0.05], 0.05, { ...wood, d: 0.004 });
    if (towel) {
      // The folded towel lies 0.004 clear of the cushion and hangs 0.004 off the frame on both sides.
      m.box(W + 0.008, 0.07, 0.004, { c: 'fabric', tint: towel, at: [0, 0.07, Z + 0.006] });
      for (const sx of [-1, 1]) {
        const x = sx * (W / 2 + 0.004), y0 = 0.07 - sx * 0.035, y1 = 0.07 + sx * 0.035;
        m.quad([x, y0, Z - 0.016], [x, y1, Z - 0.016], [x, y1, Z + 0.006], [x, y0, Z + 0.006], { c: 'fabric', tint: towel });
      }
    }
  });
}

function swimmingPool() {
  const m = new Mesh();
  const Z = 0.02, WZ = 0.008, COPE = 0.027, CW = 0.04;
  const X0 = -0.7, X1 = 0.5, Y0 = -0.14, Y1 = 0.46;
  const HOLE = [X0 - CW, Y0 - CW, X1 + CW, Y1 + CW];
  // The slab fills the lot: sandstone paving round the basin.
  const edge = { c: 'concrete', tint: '#c9c4b8' };
  face5(m, [-1, -0.75, 0], [1, -0.75, 0], [1, -0.75, Z], [-1, -0.75, Z], edge);
  face5(m, [1, 0.75, 0], [-1, 0.75, 0], [-1, 0.75, Z], [1, 0.75, Z], edge);
  face5(m, [1, -0.75, 0], [1, 0.75, 0], [1, 0.75, Z], [1, -0.75, Z], edge);
  face5(m, [-1, 0.75, 0], [-1, -0.75, 0], [-1, -0.75, Z], [-1, 0.75, Z], edge);
  const paving = { c: 'paving', tint: '#dcd2bf', uv: { scale: 0.6 } };
  const slab = (x0, y0, x1, y1) => m.quad([x0, y0, Z], [x1, y0, Z], [x1, y1, Z], [x0, y1, Z], paving);
  slab(-1, -0.75, 1, HOLE[1]);
  slab(-1, HOLE[3], 1, 0.75);
  slab(-1, HOLE[1], HOLE[0], HOLE[3]);
  slab(HOLE[2], HOLE[1], 1, HOLE[3]);
  // The basin: a bullnosed coping, a band of blue tile down to the water.
  rectLathe(m, HOLE, [[0, Z], [0, COPE - 0.002], [0.003, COPE], [CW - 0.004, COPE], [CW, COPE - 0.004]], { c: 'concrete', tint: '#e9e3d6' });
  rectLathe(m, HOLE, [[CW, COPE - 0.004], [CW, WZ - 0.002]], { c: 'pooltile', tint: '#5fa9cf', uv: { scale: 0.2 } });
  // Water: three submerged steps at the shallow end show paler, and the floor falls away towards the board.
  const xs = [X0, X0 + 0.035, X0 + 0.07, X0 + 0.105, -0.25, 0.12, X1];
  const tints = ['#d3eef3', '#bfe6f0', '#abdfed', '#93d4e9', '#7fc8e3', '#6dbcdc'];
  for (let i = 0; i < 6; i++) face5(m, [xs[i], Y0, WZ], [xs[i + 1], Y0, WZ], [xs[i + 1], Y1, WZ], [xs[i], Y1, WZ], { c: 'water', tint: tints[i] }, 0);
  // Grab rails at the steps and a chrome ladder on the far side.
  for (const y of [Y0 + 0.1, Y1 - 0.1]) m.pipe([[X0 - 0.075, y, Z], [X0 - 0.075, y, 0.105], [X0 - 0.045, y, 0.118], [X0 + 0.03, y, 0.075], [X0 + 0.05, y, WZ]], 0.0028, { c: 'chrome', sides: 4 });
  for (const x of [0.17, 0.225]) m.pipe([[x, Y1 + 0.075, Z], [x, Y1 + 0.075, 0.108], [x, Y1 + 0.04, 0.126], [x, Y1 + 0.004, 0.108], [x, Y1 - 0.006, WZ]], 0.0028, { c: 'chrome', sides: 4 });
  m.box(0.055, 0.012, 0.002, { c: 'chrome', at: [0.1975, Y1 - 0.007, 0.012] });
  // The diving board over the deep end: a concrete anchor block, a steel fulcrum, handrails.
  const BY = 0.16, BZ = 0.082;
  m.box(0.1, 0.09, 0.03, { ...edge, at: [0.83, BY, Z], bevel: 0.004 });
  m.box(0.012, 0.07, BZ - Z, { c: 'metalMid', at: [0.66, BY, Z] });
  m.box(0.016, 0.06, BZ - Z - 0.03, { c: 'metalMid', at: [0.83, BY, Z + 0.03] });
  m.group({ at: [0.635, BY, BZ] }, () => {
    // The blue tread is a face of the board's top.
    dropFace(m, () => m.box(0.47, 0.058, 0.0065, { c: 'white', bevel: 0.0015 }));
    inlay(m, [-0.2335, -0.0275, 0.2335, 0.0275], 0.0065, { c: 'white' }, [{ r: [-0.215, -0.022, 0.145, 0.022], c: 'seatBlue' }]);
  });
  for (const sy of [-1, 1]) m.pipe([[0.86, BY + sy * 0.038, Z + 0.03], [0.86, BY + sy * 0.038, 0.17], [0.8, BY + sy * 0.038, 0.182], [0.72, BY + sy * 0.038, 0.17], [0.7, BY + sy * 0.038, BZ]], 0.0028, { c: 'chrome', sides: 4 });
  // The sunny side: two loungers under a canvas parasol, a table with a drink, a ball.
  lounger(m, [-0.54, -0.42, Z], '#e9e2d0', '#4f7fa8');
  lounger(m, [-0.26, -0.42, Z], '#e9e2d0');
  const PX = -0.4, PY = -0.46, RIM = 0.262, APEX = 0.312, PR = 0.165;
  m.cyl(0.03, 0.012, { ...edge, sides: 8, at: [PX, PY, Z], bevel: 0.003 });
  m.rod([PX, PY, Z], [PX, PY, APEX + 0.012], 0.0032, { c: 'woodLight', sides: 5 });
  const canvas = { c: 'fabric', uv: { scale: 0.5 } };
  for (let k = 0; k < 8; k++) {
    const a = polar(PR, k * 45, 0), b = polar(PR, (k + 1) * 45, 0);
    const A = [PX + a[0], PY + a[1]], B = [PX + b[0], PY + b[1]], tint = k % 2 ? '#e9e0cc' : '#f1e9d8';
    m.tri([...A, RIM], [...B, RIM], [PX, PY, APEX], { ...canvas, tint });
    m.quad([...A, RIM - 0.016], [...B, RIM - 0.016], [...B, RIM], [...A, RIM], { ...canvas, tint: '#dfd4bd' });
    m.tri([...B, RIM], [...A, RIM], [PX, PY, APEX - 0.004], { ...canvas, tint: '#b9ae98' });
  }
  m.cyl(0.024, 0.003, { c: 'planks', tint: '#a87a50', uv: { scale: 0.4 }, sides: 8, at: [PX, -0.37, Z + 0.05] });
  m.rod([PX, -0.37, Z], [PX, -0.37, Z + 0.05], 0.003, { c: 'woodMid', sides: 4 });
  m.cyl(0.0045, 0.014, { c: 'glassTint', r2: 0.0055, sides: 6, at: [PX + 0.006, -0.366, Z + 0.053] });
  m.sphere(0.02, { c: 'playYellow', tint: '#e8dcc0', seg: 6, rings: 4, at: [0.2, -0.33, Z + 0.02] });
  // A teak table and two chairs on the open side of the terrace.
  const teak = { c: 'planks', tint: '#a87a50', uv: { scale: 0.35 } };
  m.group({ at: [0.5, -0.47, Z] }, () => {
    m.cyl(0.046, 0.004, { ...teak, sides: 10, at: [0, 0, 0.088] });
    m.rod([0, 0, 0], [0, 0, 0.088], 0.004, { c: 'metalDark', sides: 5 });
    m.cyl(0.024, 0.004, { c: 'metalDark', sides: 6 });
    for (const [a, turn] of [[200, 14], [-15, -10]]) {
      m.group({ at: polar(0.075, a, 0), rz: a + 90 + turn }, () => {
        m.box(0.05, 0.048, 0.004, { ...teak, at: [0, 0, 0.052] });
        m.box(0.05, 0.004, 0.05, { ...teak, at: [0, 0.024, 0.062] });
        for (const sx of [-1, 1]) {
          m.bar([sx * 0.023, -0.022, 0], [sx * 0.023, -0.022, 0.052], 0.004, teak);
          m.bar([sx * 0.023, 0.024, 0], [sx * 0.023, 0.024, 0.112], 0.004, teak);
        }
      });
    }
    m.cyl(0.0045, 0.014, { c: 'glassShop', r2: 0.0055, sides: 5, at: [0.014, -0.012, 0.092] });
  });
  // A ring left floating.
  m.lathe([[0.04, 0], [0.036, 0.007], [0.026, 0.009], [0.018, 0.005], [0.017, 0]], { c: 'signRed', sides: 8, smooth: 'all', capTop: false, capBottom: false, at: [0.0, 0.27, WZ] });
  // A clipped hedge in a bed along the back, and potted shrubs.
  const HX0 = -0.92, HX1 = 0.46, HY = 0.665;
  m.box(HX1 - HX0 + 0.04, 0.13, 0.008, { c: 'soil', tint: '#7a5c46', at: [(HX0 + HX1) / 2, HY, Z] });
  const leaves = { c: 'leaves', tint: '#6c8763', uv: { scale: 0.45 } };
  face5(m, [HX0, HY - 0.04, Z], [HX1, HY - 0.04, Z], [HX1, HY - 0.038, 0.15], [HX0, HY - 0.038, 0.15], leaves);
  face5(m, [HX1, HY + 0.04, Z], [HX0, HY + 0.04, Z], [HX0, HY + 0.038, 0.15], [HX1, HY + 0.038, 0.15], leaves);
  face5(m, [HX0, HY - 0.038, 0.15], [HX1, HY - 0.038, 0.15], [HX1, HY + 0.038, 0.15], [HX0, HY + 0.038, 0.15], { ...leaves, tint: '#86a078' });
  m.quad([HX0, HY + 0.04, Z], [HX0, HY - 0.04, Z], [HX0, HY - 0.038, 0.15], [HX0, HY + 0.038, 0.15], leaves);
  m.quad([HX1, HY - 0.04, Z], [HX1, HY + 0.04, Z], [HX1, HY + 0.038, 0.15], [HX1, HY - 0.038, 0.15], leaves);
  for (let k = 0; k < 14; k++) {
    const x = HX0 + 0.05 + ((HX1 - HX0 - 0.1) * (k + 0.5)) / 14, s = k % 2 ? 1 : -1;
    spray(m, [x, HY + s * 0.026, 0.1528 + 0.001 * (k % 3)], [0, -s * 0.12, 1], 0.05, { cell: 0, tint: '#a3c08c', seed: k + 3, soft: [0, 0, 1] });
  }
  for (const [x, y, r, seed] of [[0.86, 0.62, 0.034, 3], [0.88, -0.62, 0.03, 7], [-0.88, -0.62, 0.03, 5]]) {
    pot(m, [x, y, Z], r, r * 1.5);
    leafMass(m, { at: [x, y, Z + r * 1.5 + r * 1.3], r: [r * 1.5, r * 1.5, r * 1.6], cards: 9, cell: seed === 3 ? 3 : 0, size: r * 2.2, seed, detail: 0, dark: '#7d9a66' });
  }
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
    notes: 'A round garden fountain 4.8 m across: a rubble-stone basin under a moulded cast-stone coping, water with a lily in flower set well below the rim, and a baluster carrying a shallow bowl whose low jet spills over the lip in thin streams.',
    build: fountain,
  },
  {
    id: 'tiered-fountain',
    title: 'Town-square fountain',
    category: 'garden',
    replaces: ['tiered-fountain'],
    footprint: [3, 3],
    order: 61,
    notes: 'The town-square fountain, 4.8 m tall: a wide stone basin with a heavy coping on a paved step, three cast-stone bowls of falling size on turned balusters, water in each and thin streams falling from lip to lip, a green bronze finial, two pigeons on the coping.',
    build: tieredFountain,
  },
  {
    id: 'swimming-pool',
    title: 'Swimming pool',
    category: 'garden',
    replaces: ['swimming-pool'],
    footprint: [4, 3],
    order: 70,
    notes: 'A garden pool on a sandstone terrace that fills its lot: a bullnosed coping and a band of blue tile round water that deepens towards the diving board, submerged steps with grab rails, a chrome ladder, a floating ring; two teak loungers under a canvas parasol, a table and two chairs, a ball, a clipped hedge along the back and potted shrubs.',
    ground: false,
    build: swimmingPool,
  },
];
