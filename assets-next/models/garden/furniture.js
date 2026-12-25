import { Mesh, V, hash } from 'kit/mesh.js';
import { leafMass } from 'kit/flora.js';
import { ring, polar, spray, inlay, dropFace, holed } from 'models/garden/_lib.js';

const OAK = '#b98b5e', TEAK = '#a87a50', PINE = '#c2a274', DARK = '#8a6244';
// The shadowed joint between two boards laid side by side.
const JOINT = '#4a3a2a';

/**
 * A timber board along x in the 'planks' texture: w long, d across, th thick, its top at `top`. The grain is
 * slid so that no joint of the texture falls on the board, and differs from board to board.
 * cut: [x0, x1] leaves the top face out between those x, for something that lies on the board there.
 */
function board(m, w, d, th, at, top, tint, seed = 1, { cut = null, ...o } = {}) {
  const k = 0.8;
  const wood = { c: 'planks', tint, uv: { scale: 2, off: [hash(seed, 3, 1), 1 / 12 - at[1] / k] }, at: [at[0], at[1], top - th], ...o };
  m.box(w, d, th, { ...wood, open: cut ? 't' : '' });
  if (!cut) return;
  for (const [x0, x1] of [[-w / 2, cut[0] - at[0]], [cut[1] - at[0], w / 2]]) {
    m.quad([x0, -d / 2, th], [x1, -d / 2, th], [x1, d / 2, th], [x0, d / 2, th], wood);
  }
}

function planter() {
  const m = new Mesh();
  const W = 0.25, D = 0.12, H = 0.07, CAP = 0.0045;
  // Four courses of boards between corner posts, under a mitred capping.
  const boards = { c: 'planks', tint: OAK, uv: { scale: 0.2475 } };
  m.box(W - 0.006, D - 0.006, H - CAP, { ...boards, open: 'bt' });
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) m.box(0.012, 0.012, H - CAP, { c: 'planks', tint: DARK, uv: { rot: 90, scale: 0.6 }, at: [sx * (W / 2 - 0.005), sy * (D / 2 - 0.005), 0], open: 'b' });
    m.box(0.013, D + 0.004, CAP, { c: 'planks', tint: PINE, uv: { rot: 90, scale: 2, off: [0.3, 0.04] }, at: [sx * (W / 2 - 0.0045), 0, H - CAP] });
    m.box(W - 0.022, 0.013, CAP, { c: 'planks', tint: PINE, uv: { scale: 2, off: [0.1, 0.04] }, at: [0, sx * (D / 2 - 0.0045), H - CAP] });
  }
  m.box(W - 0.014, D - 0.014, H - 0.007, { c: 'soil', tint: '#7a5c46', uv: { scale: 0.4 }, open: 'b' });
  // Planting: a flowering shrub, a taller leafy one and a second in flower, with ivy trailing over the front.
  const Z = H - 0.007;
  leafMass(m, { at: [-0.07, 0.004, Z + 0.024], r: [0.042, 0.036, 0.03], cards: 10, cell: 3, size: 0.062, seed: 3, detail: 0, dark: '#7d9a66' });
  leafMass(m, { at: [0.012, 0.006, Z + 0.034], r: [0.036, 0.034, 0.04], cards: 10, cell: 0, size: 0.06, seed: 5, detail: 0, dark: '#748f62', light: '#e3ecc4' });
  leafMass(m, { at: [0.08, -0.002, Z + 0.02], r: [0.034, 0.032, 0.026], cards: 8, cell: 3, size: 0.055, seed: 8, detail: 0, dark: '#7d9a66' });
  for (const [x, z, seed] of [[-0.112, 0.062, 1], [-0.088, 0.05, 2], [-0.1, 0.036, 3], [0.045, 0.06, 4]]) {
    spray(m, [x, -D / 2 - 0.003, z], [0.15 * (seed - 2), -1, 0.15], 0.04, { cell: 1, tint: '#a9c68a', seed });
  }
  // A trowel left standing in the soil.
  m.rod([0.108, -0.03, Z - 0.004], [0.111, -0.034, Z + 0.016], 0.0022, { c: 'metalLight', sides: 4 });
  m.rod([0.111, -0.034, Z + 0.016], [0.1135, -0.0375, Z + 0.03], 0.0028, { c: 'woodRed', sides: 5 });
  return m;
}

function bench() {
  const m = new Mesh();
  const W = 0.22, EX = 0.098, TH = 0.004, SEAT = 0.0555;
  // A cast-iron end drawn from the side (y, z): curved legs, the seat rail and a back that leans.
  const end = [[-0.034, 0], [-0.027, 0], [-0.029, 0.022], [-0.026, 0.04], [-0.021, 0.0455], [0.019, 0.0455], [0.025, 0.032], [0.031, 0], [0.038, 0],
    [0.033, 0.032], [0.0315, 0.052], [0.047, 0.102], [0.0415, 0.1035], [0.0265, 0.0515], [-0.031, 0.0515], [-0.0345, 0.04], [-0.0365, 0.022]];
  for (const sx of [-1, 1]) {
    const x = sx * EX;
    m.sweep(end, TH, { c: 'metalBlack', rz: 90, at: [x, 0, 0] });
    // The arm: a rail from the back that scrolls down to the front of the seat.
    m.pipe([[x, 0.038, 0.083], [x, 0.004, 0.0815], [x, -0.024, 0.0805], [x, -0.0325, 0.077], [x, -0.0345, 0.07], [x, -0.0315, 0.062], [x, -0.03, 0.05]], 0.0027, { c: 'metalBlack', sides: 5 });
  }
  m.rod([-EX, 0.022, 0.03], [EX, 0.022, 0.03], 0.0018, { c: 'metalBlack', sides: 4 });
  // Seat slats on the rails (0.004 thick, so their tops clear the rails by as much), back slats on the leaning uprights.
  [-0.0255, -0.0125, 0.0005, 0.0135].forEach((y, i) => board(m, W, 0.0104, 0.004, [0, y, 0], SEAT, TEAK, i + 1));
  const A = [0.0265, 0.0515], B = [0.0415, 0.1035], lean = (Math.atan2(B[0] - A[0], B[1] - A[1]) * 180) / Math.PI;
  // Each slat is let 0.0006 into the uprights and stands 0.004 proud of them; the plaque is set into the top one.
  const SD = 0.0046, SH = 0.0115, FRONT = -0.0052, cs = Math.cos((lean * Math.PI) / 180), sn = Math.sin((lean * Math.PI) / 180);
  [0.36, 0.63, 0.9].forEach((t, i) => {
    const z = A[1] + (B[1] - A[1]) * t - 0.006;
    m.group({ at: [0, A[0] + (B[0] - A[0]) * t - 0.0005, z], rx: -lean }, () => {
      const teak = { c: 'planks', tint: TEAK, uv: { scale: 2, off: [0.2 * i, 0.03 + 0.31 * i] } };
      const slat = () => m.box(W, SD, SH, { ...teak, at: [0, FRONT + SD / 2, 0] });
      if (i < 2) return slat();
      dropFace(m, slat, [0, -cs, sn]);
      const gz = [z - (FRONT + SD) * sn, z - FRONT * sn + SH * cs];
      m.group({ at: [0, FRONT, 0], rx: 90 }, () => inlay(m, [-W / 2, 0, W / 2, SH], 0, { ...teak, gz }, [{ r: [-0.011, 0.003, 0.011, 0.0085], c: 'brass' }]));
    });
  });
  // Someone's morning paper and a coffee; the print is part of the paper's top.
  m.group({ at: [-0.05, -0.007, SEAT], rz: 12 }, () => {
    m.box(0.03, 0.021, 0.004, { c: 'chalk', open: 't' });
    inlay(m, [-0.015, -0.0105, 0.015, 0.0105], 0.004, { c: 'chalk' }, [
      { r: [-0.012, 0.0025, 0.012, 0.0085], c: 'greyDark' },
      { r: [-0.012, -0.008, -0.001, 0], c: 'greyMid' },
    ]);
  });
  m.cyl(0.0042, 0.0115, { c: 'cream', r2: 0.0052, sides: 7, at: [0.058, -0.012, SEAT] });
  m.cyl(0.0056, 0.0018, { c: 'trimDark', sides: 7, at: [0.058, -0.012, SEAT + 0.0115] });
  return m;
}

function longBench() {
  const m = new Mesh();
  const LEN = 0.3, TOP = 0.055, TH = 0.0055, LX = 0.112;
  [-0.0158, 0, 0.0158].forEach((y, i) => board(m, LEN, 0.0146, TH, [0, y, 0], TOP, OAK, i + 4, { bevel: 0.0008 }));
  // The joints between the planks are closed at the foot of their chamfers: nothing shows through.
  for (const y of [-0.0079, 0.0079]) board(m, LEN - 0.0016, 0.0012, TH - 0.0008, [0, y, 0], TOP - 0.0008, JOINT, 9);
  // Slab ends with an arched foot, tied by a stretcher whose tenons come through.
  const leg = [[-0.021, 0], [-0.012, 0], [-0.0085, 0.031], [0.0085, 0.031], [0.012, 0], [0.021, 0], [0.019, TOP - TH], [-0.019, TOP - TH]];
  for (const sx of [-1, 1]) m.sweep(leg, 0.0075, { c: 'planks', tint: DARK, uv: { rot: 90, scale: 1.2 }, rz: 90, at: [sx * LX, 0, 0] });
  m.box(2 * LX + 0.03, 0.0065, 0.012, { c: 'planks', tint: DARK, uv: { scale: 1.4, off: [0, 0.05] }, at: [0, 0, 0.033] });
  // A straw sun hat and a book.
  // The hat's brim turns down to rest on the bench and its band is a ring of the crown itself.
  m.group({ at: [-0.085, -0.002, TOP] }, () => {
    const hat = { sides: 10, smooth: 'all', capTop: false, capBottom: false, gz: [TOP, TOP + 0.016] };
    m.lathe([[0.021, 0], [0.0175, 0.004], [0.011, 0.0048]], { ...hat, c: 'straw' });
    m.lathe([[0.011, 0.0048], [0.0108, 0.0085]], { ...hat, c: 'awnNavy', smooth: 'around', gz: undefined });
    m.lathe([[0.0108, 0.0085], [0.0105, 0.012], [0.007, 0.0155], [0, 0.016]], { ...hat, c: 'straw' });
  });
  // The book: red boards and spine, the page edges showing between them on the other three sides.
  m.group({ at: [0.075, 0.006, TOP], rz: 24 }, () => {
    const hx = 0.0105, hy = 0.0075, zs = [0, 0.0006, 0.0034, 0.004], gz = [TOP, TOP + 0.004];
    const corners = [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]];
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % 4];
      for (let k = 0; k < 3; k++) {
        if (i === 3 && k > 0) break;
        const z0 = zs[k], z1 = i === 3 ? zs[3] : zs[k + 1];
        m.quad([...a, z0], [...b, z0], [...b, z1], [...a, z1], { c: k === 1 ? 'chalk' : 'shutterRed', gz });
      }
    });
    m.decal(2 * hx, 2 * hy, { c: 'shutterRed', at: [0, 0, zs[3]] });
  });
  return m;
}

/**
 * A splayed leg from a to b in the y-z plane, w wide (x) and d deep, without its hidden ends. The side that
 * faces the table (sx: which end of the table it stands at) has a corner between the bearers that cross it:
 * the finish step looks from the corners of a face to decide whether anything can see it.
 */
function leg(m, a, b, w, d, sx, o) {
  const dir = V.norm(V.sub(b, a)), across = V.cross(dir, [1, 0, 0]);
  const P = (end, s, t) => V.add(end, [(s * w) / 2, (across[1] * t * d) / 2, (across[2] * t * d) / 2]);
  const mid = (s, t) => V.lerp(P(a, s, t), P(b, s, t), 0.72);
  m.quad(P(a, 1, 1), P(a, -1, 1), P(b, -1, 1), P(b, 1, 1), o);
  m.quad(P(a, -1, -1), P(a, 1, -1), P(b, 1, -1), P(b, -1, -1), o);
  const side = (s) => (s > 0 ? [P(a, 1, -1), P(a, 1, 1), mid(1, 1), P(b, 1, 1), P(b, 1, -1), mid(1, -1)] : [P(a, -1, 1), P(a, -1, -1), mid(-1, -1), P(b, -1, -1), P(b, -1, 1), mid(-1, 1)]);
  m.poly(side(-sx), o);
  m.quad(...side(sx).filter((_, i) => i % 3 !== 2), o);
}

function gardenTable() {
  const m = new Mesh();
  const LEN = 0.23, TOP = 0.095, SEAT = 0.055, TH = 0.0048, LX = 0.083, T = PINE;
  // The cloth lies across the middle of the top, edge to edge: the boards have no top face under it.
  const CX = 0.03, CW = 0.085, CD = 2 * (0.036 + 0.0084), CLOTH = 0.0012, Z = TOP + CLOTH;
  const under = { cut: [CX - CW / 2, CX + CW / 2] };
  for (let i = 0; i < 5; i++) board(m, LEN, 0.0168, TH, [0, (i - 2) * 0.018, 0], TOP, T, i + 1, under);
  for (const sy of [-1, 1]) for (let i = 0; i < 2; i++) board(m, LEN, 0.0168, TH, [0, sy * (0.078 + i * 0.018), 0], SEAT, T, 7 + i + sy);
  // The joints between the boards are closed with a dark strip level with them: nothing shows through.
  for (let i = 0; i < 4; i++) board(m, LEN, 0.0012, TH, [0, (i - 1.5) * 0.018, 0], TOP, JOINT, 11, under);
  for (const sy of [-1, 1]) board(m, LEN, 0.0012, TH, [0, sy * 0.087, 0], SEAT, JOINT, 12);
  const frame = { c: 'planks', tint: '#a88a62', uv: { scale: 1.6, off: [0.2, 0.05] } };
  for (const sx of [-1, 1]) {
    const x = sx * LX;
    // The A-frame: two splayed legs, the bearer under the top and the long bearer that carries both seats.
    for (const sy of [-1, 1]) leg(m, [x, sy * 0.092, 0], [x, sy * 0.03, TOP - TH], 0.0052, 0.0125, sx, frame);
    m.box(0.0052, 0.086, 0.011, { ...frame, at: [x - sx * 0.0054, 0, TOP - TH - 0.011] });
    m.box(0.0052, 0.21, 0.011, { ...frame, at: [x - sx * 0.0054, 0, SEAT - TH - 0.011] });
    m.bar([sx * 0.074, 0, SEAT - TH - 0.006], [sx * 0.03, 0, TOP - TH - 0.001], 0.005, { ...frame, d: 0.011 });
  }
  // Laid for lunch: a cloth across the middle, a jug of lemonade with two glasses, a basket with a loaf.
  m.group({ at: [CX, 0, TOP] }, () => {
    const red = { c: 'fabric', tint: '#b5544a' }, SX = CW / 2 - 0.009;
    m.box(CW, CD, CLOTH, { ...red, open: 't' });
    inlay(m, [-CW / 2, -CD / 2, CW / 2, CD / 2], CLOTH, red, [-1, 1].map((s) => ({ r: [s * SX - 0.003, -CD / 2, s * SX + 0.003, CD / 2], c: 'fabricCream' })));
  });
  m.group({ at: [0.04, 0.012, Z] }, () => {
    m.lathe([[0.0055, 0], [0.0085, 0.006], [0.008, 0.016], [0.0058, 0.023], [0.0066, 0.027]], { c: 'glassTint', sides: 8, capTop: false, smooth: 'all' });
    ring(m, 0, 0.0062, 0.021, { c: 'cheese', sides: 8 });
    m.pipe([[0.006, 0, 0.022], [0.013, 0, 0.021], [0.0135, 0, 0.011], [0.008, 0, 0.007]], 0.0013, { c: 'glassTint', sides: 4 });
  });
  for (const [x, y] of [[0.012, -0.018], [0.052, -0.026]]) {
    m.cyl(0.0034, 0.0105, { c: 'glassShop', r2: 0.0042, sides: 6, at: [x, y, Z] });
    ring(m, 0, 0.0036, 0.008, { c: 'cheese', sides: 6, at: [x, y, Z] });
  }
  m.group({ at: [-0.062, 0.004, TOP], rz: -10 }, () => {
    m.lathe([[0.018, 0], [0.021, 0.014], [0.0195, 0.014], [0.0175, 0.008]], { c: 'woodLight', sides: 8, s: [1.25, 0.9, 1], g: [0.1, 0.9], capTop: false });
    ring(m, 0, 0.0178, 0.008, { c: 'awnWhite', sides: 8, s: [1.25, 0.9, 1] });
    m.pipe([[0, -0.019, 0.013], [0, -0.014, 0.03], [0, 0, 0.035], [0, 0.014, 0.03], [0, 0.019, 0.013]], 0.0013, { c: 'woodMid', sides: 4 });
    m.sphere(0.0062, { c: 'bunDough', seg: 5, rings: 3, s: [2, 1, 0.9], at: [0.002, 0.002, 0.013], rz: 25 });
  });
  return m;
}

function barbecue() {
  const m = new Mesh();
  const R = 0.036, RIM = 0.088, N = 12, ENAMEL = 'black';
  m.group({ at: [-0.03, 0.02, 0] }, () => {
    // The kettle bowl: black enamel, with the coals glowing under a wire grate.
    // One skin: the enamel wall up to the floor of the fire, a steel rim band round it from there, and the
    // lining running from the top of the band back down to the floor.
    const FLOOR = RIM - 0.006, RF = 0.034, RB = R + 0.0012;
    m.lathe([[0.009, 0.054], [0.028, 0.064], [RF, FLOOR]], { c: ENAMEL, sides: N, smooth: 'all', capTop: false });
    m.lathe([[RF, FLOOR], [RB, FLOOR], [RB, RIM + 0.001]], { c: 'metalMid', sides: N, capTop: false, capBottom: false });
    m.lathe([[RB, RIM + 0.001], [RF, FLOOR]], { c: 'charcoalGrill', sides: N, capTop: false, capBottom: false, g: 0.2 });
    ring(m, 0.028, RF, FLOOR, { c: 'black', sides: N, g: 0.9 });
    m.lathe([[0.0295, FLOOR - 0.002], [0.024, RIM - 0.0042], [0.01, RIM - 0.0034], [0, RIM - 0.003]], { c: 'ember', sides: 8, smooth: false, capBottom: false });
    for (const i of [-1.5, -0.5, 0.5, 1.5]) {
      const y = i * 0.0135, hx = Math.sqrt((R - 0.001) ** 2 - y * y);
      m.rod([-hx, y, RIM - 0.0012], [hx, y, RIM - 0.0012], 0.0007, { c: 'metalLight', sides: 3 });
    }
    for (const [x, y, a] of [[-0.011, -0.006, 14], [0.008, 0.008, -12]]) {
      m.group({ at: [x, y, RIM + 0.0008], rz: a }, () => m.rod([-0.0078, 0, 0], [0.0078, 0, 0], 0.002, { c: 'roofBrown', sides: 4 }));
    }
    // The lid stands in its holder behind the bowl.
    m.group({ at: [0, R + 0.0075, RIM - 0.002], rx: -82 }, () => {
      m.lathe([[R + 0.001, 0], [R - 0.003, 0.011], [0.019, 0.0225], [0, 0.0275]], { c: ENAMEL, sides: N, smooth: 'all', capBottom: false });
      ring(m, 0, R + 0.001, 0, { c: 'charcoalGrill', sides: N, rx: 180, g: 0.15 });
      for (const sx of [-1, 1]) m.rod([sx * 0.008, 0, 0.0255], [sx * 0.008, 0, 0.034], 0.0011, { c: 'metalLight', sides: 3 });
      m.box(0.024, 0.0045, 0.0042, { c: 'woodDark', at: [0, 0, 0.033] });
    });
    // Three legs, the back pair on wheels, and an ash catcher.
    const foot = [polar(0.043, 270, 0.004), polar(0.046, 35, 0.03), polar(0.046, 145, 0.03)];
    [270, 35, 145].forEach((a, i) => m.rod(polar(0.016, a, 0.06), foot[i], 0.0017, { c: 'metalLight', sides: 4 }));
    m.rod([foot[1][0] + 0.004, foot[1][1], 0.03], [foot[2][0] - 0.004, foot[2][1], 0.03], 0.0011, { c: 'metalMid', sides: 3 });
    for (const sx of [-1, 1]) {
      const x = sx * (foot[1][0] + 0.0052);
      m.cyl(0.0095, 0.0045, { c: 'rubber', sides: 7, at: [x - 0.00225, foot[1][1], 0.03], ry: 90 });
    }
    m.lathe([[0.004, 0.04], [0.013, 0.046]], { c: 'metalLight', sides: 5 });
    // A slatted side shelf with the tongs, a bun on a plate and the sauces.
    const SX = R + 0.022, SZ = RIM - 0.004;
    // The plate is let into the shelf: the boards have no top under it.
    const PLATE = [SX - 0.004, 0.005], PR = 0.0078, pine = { c: 'planks', tint: PINE, uv: { scale: 0.153 } };
    m.box(0.036, 0.0306, 0.0026, { ...pine, at: [SX, 0, SZ - 0.0026], open: 't' });
    holed(m, [SX - 0.018, -0.0153, SX + 0.018, 0.0153], SZ, Array.from({ length: 7 }, (_, i) => [PLATE[0] + polar(PR, (i + 0.5) * (360 / 7))[0], PLATE[1] + polar(PR, (i + 0.5) * (360 / 7))[1]]), pine);
    for (const sy of [-1, 1]) m.rod([R - 0.006, sy * 0.011, 0.07], [SX + 0.012, sy * 0.011, SZ - 0.003], 0.0011, { c: 'metalMid', sides: 3 });
    ring(m, 0, PR, SZ, { c: 'chalk', sides: 7, at: [...PLATE, 0] });
    m.lathe([[0.0036, 0], [0.003, 0.0034], [0, 0.0044]], { c: 'bunDough', sides: 5, smooth: 'all', at: [...PLATE, SZ] });
    for (const [x, y, h, c] of [[0.009, -0.009, 0.01, 'signRed'], [0.0025, -0.0105, 0.0085, 'cheese']]) {
      m.cyl(0.0024, h, { c, sides: 4, at: [SX + x, y, SZ] });
      m.cone(0.002, 0.004, { c: 'white', sides: 4, at: [SX + x, y, SZ + h] });
    }
    for (const d of [-1, 1]) m.rod([SX - 0.012, -0.004 + d * 0.0012, SZ + 0.001], [SX + 0.014, 0.012 + d * 0.003, SZ + 0.001], 0.0007, { c: 'chrome', sides: 3 });
  });
  // A sack of charcoal on the grass.
  m.group({ at: [0.07, -0.07, 0], rz: 28 }, () => {
    const sack = { c: 'woodDark', g: [0.2, 0.9], gz: [0, 0.064] };
    m.sweep([[-0.018, 0], [0.018, 0], [0.019, 0.05], [0.012, 0.064], [-0.012, 0.064], [-0.019, 0.05]], 0.022, { ...sack, capTop: false });
    // Its front, with the label printed in it: the red panel and the white band are faces of the front itself.
    m.group({ at: [0, -0.011, 0], rx: 90 }, () => {
      const L = [-0.013, 0.028, 0.013, 0.045], C = [-0.0085, 0.0345, 0.0085, 0.0387];
      const ex = (z) => 0.018 + (0.001 * z) / 0.05, F = (pts, o) => m.poly(pts.map(([x, z]) => [x, z, 0]), o);
      F([[-0.018, 0], [0.018, 0], [ex(L[1]), L[1]], [L[2], L[1]], [L[0], L[1]], [-ex(L[1]), L[1]]], sack);
      F([[L[2], L[1]], [ex(L[1]), L[1]], [ex(L[3]), L[3]], [L[2], L[3]]], sack);
      F([[-ex(L[1]), L[1]], [L[0], L[1]], [L[0], L[3]], [-ex(L[3]), L[3]]], sack);
      F([[-ex(L[3]), L[3]], [L[0], L[3]], [L[2], L[3]], [ex(L[3]), L[3]], [0.019, 0.05], [0.012, 0.064], [-0.012, 0.064], [-0.019, 0.05]], sack);
      const red = { c: 'signRed', gz: [L[1], L[3]] };
      F([[L[0], L[1]], [L[2], L[1]], [C[2], C[1]], [C[0], C[1]]], red);
      F([[L[2], L[1]], [L[2], L[3]], [C[2], C[3]], [C[2], C[1]]], red);
      F([[L[2], L[3]], [L[0], L[3]], [C[0], C[3]], [C[2], C[3]]], red);
      F([[L[0], L[3]], [L[0], L[1]], [C[0], C[1]], [C[0], C[3]]], red);
      F([[C[0], C[1]], [C[2], C[1]], [C[2], C[3]], [C[0], C[3]]], { c: 'chalk' });
    });
  });
  return m;
}

export const models = [
  {
    id: 'planter',
    title: 'Planter',
    category: 'garden',
    replaces: ['planter'],
    footprint: [1, 1],
    order: 20,
    notes: 'A raised timber planter trough, 2 m long: four courses of oak boards between corner posts under a pale capping, planted with two flowering shrubs and a leafy one, ivy trailing over the front, a trowel left in the soil.',
    build: planter,
  },
  {
    id: 'bench',
    title: 'Park bench',
    category: 'garden',
    replaces: ['bench'],
    footprint: [1, 1],
    order: 30,
    notes: 'A park bench facing the front, seat at 44 cm: black cast-iron ends with curved legs and scrolled arms, teak seat and back slats, a brass plaque, and a newspaper and a coffee left on the seat.',
    build: bench,
  },
  {
    id: 'long-bench',
    title: 'Plank bench',
    category: 'garden',
    replaces: ['long-bench'],
    footprint: [1, 1],
    order: 31,
    notes: 'A backless oak bench along x, 2.4 m long: three planks on slab ends with arched feet, a through-tenoned stretcher, a straw sun hat and a book left on it.',
    build: longBench,
  },
  {
    id: 'garden-table',
    title: 'Picnic table',
    category: 'garden',
    replaces: ['garden-table'],
    footprint: [1, 1],
    order: 32,
    notes: 'An A-frame pine picnic table with its two attached benches, laid for lunch: a red cloth across the middle, a jug of lemonade with two glasses and a wicker basket with a loaf.',
    build: gardenTable,
  },
  {
    id: 'barbecue',
    title: 'Barbecue',
    category: 'garden',
    replaces: ['barbecue'],
    footprint: [1, 1],
    order: 40,
    notes: 'A black enamel kettle barbecue on three legs (two wheeled): glowing coals under a wire grate with two sausages on it, the lid parked in its holder behind the bowl, a slatted side shelf with tongs, buns and sauces, a sack of charcoal beside it.',
    build: barbecue,
  },
];
