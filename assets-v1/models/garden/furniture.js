import { Mesh } from 'kit/mesh.js';
import { ring, bloom, planks, polar } from 'models/garden/_lib.js';

function planter() {
  const m = new Mesh();
  const W = 0.4, D = 0.3, H = 0.17;
  // Three plank courses with a dark shadow gap between them.
  for (let k = 0; k < 3; k++) {
    m.box(W - 0.016, D - 0.016, 0.046, { c: 'woodMid', at: [0, 0, 0.012 + k * 0.052], g: [0.2 + 0.12 * k, 0.75 + 0.12 * k], open: 'bt' });
    if (k) m.box(W - 0.024, D - 0.024, 0.006, { c: 'woodDark', at: [0, 0, 0.006 + k * 0.052], g: 0.05, open: 'bt' });
  }
  m.box(W - 0.05, D - 0.05, H, { c: 'soil', g: [0, 0.6] });
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) m.box(0.042, 0.042, H + 0.014, { c: 'woodDark', at: [sx * (W / 2 - 0.014), sy * (D / 2 - 0.014), 0], open: 'b' });
    m.box(0.034, D - 0.03, 0.014, { c: 'woodLight', at: [sx * (W / 2 - 0.012), 0, H - 0.004], g: [0.4, 1] });
    m.box(W - 0.03, 0.034, 0.014, { c: 'woodLight', at: [0, sx * (D / 2 - 0.012), H - 0.004], g: [0.4, 1] });
  }
  // Planting: two leafy mounds, ivy over the front corner, geraniums, marigolds and two tulips at the back.
  const C = [0, 0, H];
  m.blob(0.075, { c: 'leaf', seed: 4, at: [-0.085, 0.03, H + 0.028], s: [1.1, 1, 0.78], centre: C });
  m.blob(0.062, { c: 'leafDark', seed: 9, at: [0.095, 0.035, H + 0.024], s: [1.1, 1, 0.8], centre: C });
  m.blob(0.05, { c: 'leafLime', seed: 6, detail: 0, jitter: 0.18, at: [-0.135, -0.118, H - 0.012], s: [1.2, 0.75, 1] });
  m.blob(0.042, { c: 'leafLight', seed: 2, detail: 0, jitter: 0.18, at: [0.03, -0.07, H + 0.012], s: [1.3, 1, 0.7] });
  const blooms = [[-0.13, 0, 0.072, 'flowerRed'], [-0.075, -0.03, 0.082, 'flowerRed'], [-0.04, 0.045, 0.086, 'flowerRed'], [0.005, -0.085, 0.04, 'flowerYellow'], [0.06, -0.06, 0.038, 'flowerYellow'],
    [0.085, -0.01, 0.07, 'flowerPink'], [0.14, 0.04, 0.062, 'flowerPink'], [0.105, 0.075, 0.07, 'flowerWhite']];
  blooms.forEach(([x, y, z, c], i) => bloom(m, [x, y, H + z], c, 0.023, i + 2));
  const tulips = [[-0.012, 0.09, 0.008, 0.125, 'flowerPurple'], [0.032, 0.105, 0.012, 0.1, 'flowerOrange']];
  tulips.forEach(([x, y, lean, h, c], i) => {
    m.rod([x, y, H], [x + lean, y, H + h], 0.0045, { c: 'stem', sides: 3 });
    m.lathe([[0, 0], [0.015, 0.012], [0.011, 0.034]], { c, sides: 5, at: [x + lean, y, H + h - 0.004] });
  });
  // A trowel left standing in the soil.
  m.rod([0.15, -0.09, H - 0.005], [0.158, -0.098, H + 0.03], 0.004, { c: 'metalLight', sides: 4 });
  m.rod([0.158, -0.098, H + 0.03], [0.168, -0.108, H + 0.07], 0.0075, { c: 'woodRed', sides: 5 });
  return m;
}

function bench() {
  const m = new Mesh();
  const W = 0.3;
  // A cast-iron end, drawn from the side (y, z): two splayed legs, the seat rail and a back that leans.
  const end = [[-0.078, 0], [-0.056, 0], [-0.048, 0.062], [0.03, 0.062], [0.046, 0], [0.07, 0], [0.06, 0.075], [0.084, 0.19], [0.068, 0.196], [0.04, 0.086], [-0.07, 0.086]];
  for (const sx of [-1, 1]) {
    const x = sx * (W / 2 - 0.012);
    m.sweep(end, 0.014, { c: 'metalBlack', rz: 90, at: [x, 0, 0] });
    m.pipe([[x, 0.052, 0.132], [x, -0.05, 0.14], [x, -0.078, 0.128], [x, -0.076, 0.1], [x, -0.062, 0.084]], 0.0085, { c: 'metalBlack', sides: 5 });
  }
  m.rod([-W / 2 + 0.012, -0.01, 0.058], [W / 2 - 0.012, -0.01, 0.058], 0.006, { c: 'metalBlack', sides: 4 });
  [-0.058, -0.024, 0.01].forEach((y, i) => m.box(W, 0.028, 0.011, { c: 'woodLight', at: [0, y, 0.085], g: [0.3 + 0.12 * i, 0.8 + 0.1 * i] }));
  // Back slats follow the lean of the iron back.
  const A = [0.04, 0.086], B = [0.068, 0.196], lean = (Math.atan2(B[0] - A[0], B[1] - A[1]) * 180) / Math.PI;
  [0.3, 0.59, 0.88].forEach((t, i) => {
    m.group({ at: [0, A[0] + (B[0] - A[0]) * t - 0.0035, A[1] + (B[1] - A[1]) * t - 0.014], rx: -lean }, () => {
      m.box(W, 0.011, 0.028, { c: 'woodLight', g: [0.35 + 0.1 * i, 0.85 + 0.08 * i] });
      if (i === 2) m.box(0.05, 0.004, 0.013, { c: 'brass', at: [0, -0.0065, 0.0075] });
    });
  });
  // Someone's morning paper and coffee.
  m.box(0.06, 0.042, 0.006, { c: 'plaster', at: [-0.075, -0.026, 0.096], rz: 14 });
  m.box(0.05, 0.012, 0.002, { c: 'greyDark', at: [-0.079, -0.014, 0.102], rz: 14 });
  m.cyl(0.0095, 0.024, { c: 'cream', r2: 0.012, sides: 6, at: [0.085, -0.03, 0.096] });
  m.cyl(0.0135, 0.005, { c: 'woodDark', sides: 6, at: [0.085, -0.03, 0.12] });
  return m;
}

function longBench() {
  const m = new Mesh();
  const LEN = 0.45, TOP = 0.09, TH = 0.016;
  planks(m, LEN, 0.13, 3, TOP, TH, { c: 'woodLight', seed: 4 });
  for (const sx of [-1, 1]) {
    const x = sx * 0.16;
    for (const sy of [-1, 1]) m.sweep([[sy * 0.062 - 0.011, 0], [sy * 0.062 + 0.011, 0], [sy * 0.034 + 0.011, TOP - TH + 0.002], [sy * 0.034 - 0.011, TOP - TH + 0.002]], 0.026, { c: 'woodDark', rz: 90, at: [x, 0, 0] });
    m.box(0.02, 0.118, 0.02, { c: 'woodMid', at: [x - sx * 0.02, 0, TOP - TH - 0.018], g: [0.2, 0.7] });
    m.box(0.02, 0.118, 0.02, { c: 'woodMid', at: [x - sx * 0.02, 0, 0.03], g: [0.2, 0.7] });
    m.bar([sx * 0.128, 0, 0.044], [sx * 0.06, 0, TOP - TH + 0.002], 0.018, { c: 'woodDark', d: 0.018 });
  }
  m.box(0.3, 0.022, 0.018, { c: 'woodDark', at: [0, 0, 0.032], g: [0.2, 0.8] });
  // A straw sun hat, a book and an apple.
  m.group({ at: [-0.135, -0.008, TOP] }, () => {
    m.lathe([[0.04, 0.003], [0.037, 0.007], [0.02, 0.009], [0.019, 0.024], [0.013, 0.03], [0, 0.031]], { c: 'straw', sides: 9, smooth: 'all' });
    m.lathe([[0.0205, 0.009], [0.0202, 0.016]], { c: 'awnRed', sides: 9, capTop: false, capBottom: false });
  });
  m.group({ at: [0.12, 0.012, TOP], rz: 24 }, () => {
    m.box(0.05, 0.038, 0.012, { c: 'shutterBlue' });
    m.box(0.052, 0.034, 0.007, { c: 'plaster', at: [0.002, 0, 0.0025] });
  });
  m.blob(0.013, { c: 'tomato', detail: 0, jitter: 0.06, seed: 3, at: [0.055, -0.03, TOP + 0.011] });
  m.rod([0.055, -0.03, TOP + 0.02], [0.058, -0.03, TOP + 0.03], 0.002, { c: 'trunkDark', sides: 3 });
  return m;
}

function gardenTable() {
  const m = new Mesh();
  const LEN = 0.42, TOP = 0.155, SEAT = 0.09;
  planks(m, LEN, 0.2, 4, TOP, 0.016, { c: 'woodLight', seed: 3 });
  for (const sy of [-1, 1]) planks(m, LEN, 0.066, 2, SEAT, 0.014, { c: 'woodLight', seed: 6 + sy, at: [0, sy * 0.163, 0] });
  for (const sx of [-1, 1]) {
    const x = sx * 0.15;
    for (const sy of [-1, 1]) m.sweep([[sy * 0.15 - 0.012, 0], [sy * 0.15 + 0.012, 0], [sy * 0.05 + 0.012, TOP - 0.014], [sy * 0.05 - 0.012, TOP - 0.014]], 0.024, { c: 'woodDark', rz: 90, at: [x, 0, 0] });
    m.box(0.02, 0.39, 0.022, { c: 'woodMid', at: [x - sx * 0.02, 0, SEAT - 0.036], g: [0.15, 0.7] });
    m.box(0.02, 0.17, 0.02, { c: 'woodMid', at: [x - sx * 0.02, 0, TOP - 0.036], g: [0.15, 0.7] });
  }
  // A checked cloth across the middle, hanging over both long sides.
  const CX = 0.04, CW = 0.15, CD = 0.2035, NX = 3, NY = 4, Z = TOP + 0.003;
  const sw = (i, j) => ((i + j) % 2 ? 'awnRed' : 'awnWhite');
  for (let i = 0; i < NX; i++) {
    const x0 = CX - CW / 2 + (i * CW) / NX, x1 = x0 + CW / NX;
    for (let j = 0; j < NY; j++) {
      const y0 = -CD / 2 + (j * CD) / NY, y1 = y0 + CD / NY;
      m.quad([x0, y0, Z], [x1, y0, Z], [x1, y1, Z], [x0, y1, Z], { c: sw(i, j), g: 0.9 });
    }
    m.quad([x0, -CD / 2, Z - 0.04], [x1, -CD / 2, Z - 0.04], [x1, -CD / 2, Z], [x0, -CD / 2, Z], { c: sw(i, 1), g: [0.2, 0.8] });
    m.quad([x1, CD / 2, Z - 0.04], [x0, CD / 2, Z - 0.04], [x0, CD / 2, Z], [x1, CD / 2, Z], { c: sw(i, NY), g: [0.2, 0.8] });
  }
  for (const sx of [-1, 1]) {
    const x = CX + (sx * CW) / 2;
    m.quad([x, sx * CD / 2, Z - 0.04], [x, sx * CD / 2, Z], [x, sx * CD / 2 - sx * 0.004, Z], [x, sx * CD / 2 - sx * 0.004, Z - 0.04], { c: 'awnRed', g: 0.2 });
    m.quad([x, -sx * CD / 2 + sx * 0.004, Z - 0.04], [x, -sx * CD / 2 + sx * 0.004, Z], [x, -sx * CD / 2, Z], [x, -sx * CD / 2, Z - 0.04], { c: 'awnRed', g: 0.2 });
  }
  // A jug of lemonade and two beakers on the cloth.
  m.group({ at: [0.07, 0.035, Z] }, () => {
    m.lathe([[0.014, 0], [0.023, 0.014], [0.021, 0.032], [0.014, 0.046], [0.017, 0.054]], { c: 'glassTint', sides: 6, capTop: false, smooth: 'all' });
    ring(m, 0, 0.017, 0.054, { c: 'flowerYellow', sides: 6 });
    m.pipe([[0.014, 0, 0.044], [0.034, 0, 0.042], [0.036, 0, 0.022], [0.022, 0, 0.014]], 0.004, { c: 'glassTint', sides: 4 });
  });
  m.cyl(0.009, 0.02, { c: 'playRed', r2: 0.0115, sides: 6, at: [0.005, -0.04, Z] });
  m.cyl(0.009, 0.02, { c: 'playBlue', r2: 0.0115, sides: 6, at: [0.085, -0.055, Z] });
  // A wicker basket on the bare end: a loaf and apples.
  m.group({ at: [-0.135, 0.01, TOP], rz: -8 }, () => {
    m.box(0.085, 0.062, 0.034, { c: 'straw', g: [0, 0.7] });
    m.box(0.074, 0.051, 0.004, { c: 'awnWhite', at: [0, 0, 0.032] });
    m.pipe([[0, -0.031, 0.026], [0, -0.026, 0.066], [0, 0, 0.078], [0, 0.026, 0.066], [0, 0.031, 0.026]], 0.004, { c: 'woodMid', sides: 3 });
    m.rod([-0.03, 0.012, 0.03], [0.03, -0.006, 0.06], 0.0105, { c: 'bunDough', sides: 5 });
    m.blob(0.014, { c: 'tomato', detail: 0, jitter: 0.06, seed: 2, at: [0.02, 0.014, 0.042] });
    m.blob(0.014, { c: 'tomato', detail: 0, jitter: 0.06, seed: 5, at: [-0.016, -0.014, 0.04] });
  });
  return m;
}

function barbecue() {
  const m = new Mesh();
  const R = 0.076, RIM = 0.182, N = 9;
  m.group({ at: [-0.007, 0.048, 0], s: 0.9 }, () => {
    m.lathe([[0.02, 0.113], [0.062, 0.136], [R, 0.176]], { c: 'metalRed', sides: N, smooth: 'all', capTop: false });
    m.lathe([[R + 0.003, 0.171], [R + 0.003, RIM], [R - 0.005, RIM - 0.006]], { c: 'chrome', sides: N, capTop: false, capBottom: false });
    // Coals: a glowing bed with black lumps on it, under a wire grate.
    ring(m, 0, R - 0.005, RIM - 0.006, { c: 'ember', sides: N });
    for (let i = 0; i < 3; i++) m.blob(0.014, { c: 'black', detail: 0, jitter: 0.25, seed: i + 2, flat: true, at: polar(0.04, i * 120 + 80, RIM - 0.006), s: [1.1, 1.1, 0.5] });
    for (const y of [-0.042, -0.014, 0.014, 0.042]) {
      const hx = Math.sqrt((R - 0.006) ** 2 - y * y);
      m.rod([-hx, y, RIM + 0.002], [hx, y, RIM + 0.002], 0.0034, { c: 'metalDark', sides: 3 });
    }
    m.rod([-0.04, -0.03, RIM + 0.011], [0.004, -0.04, RIM + 0.011], 0.0068, { c: 'roofBrown', sides: 4 });
    m.rod([-0.02, -0.004, RIM + 0.011], [0.026, -0.012, RIM + 0.011], 0.0068, { c: 'roofBrown', sides: 4 });
    // The lid, propped open on its back edge.
    m.group({ at: [0, R, RIM + 0.004], rx: -30 }, () => {
      m.group({ at: [0, -R, 0] }, () => {
        m.lathe([[R + 0.004, 0], [0.069, 0.028], [0.04, 0.052], [0, 0.06]], { c: 'metalRed', sides: N, smooth: 'all', capBottom: false });
        m.lathe([[R + 0.004, 0], [0, 0]], { c: 'charcoalGrill', sides: N, capTop: false, capBottom: false, g: 0.1 });
        for (const sx of [-1, 1]) m.rod([sx * 0.02, 0, 0.05], [sx * 0.02, 0, 0.073], 0.004, { c: 'metalBlack', sides: 4 });
        m.box(0.06, 0.013, 0.011, { c: 'woodDark', at: [0, 0, 0.07] });
      });
    });
    // Three legs, the back pair on wheels, and an ash pan.
    m.rod(polar(0.05, 270, 0.125), polar(0.1, 270, 0.006), 0.006, { c: 'metalLight', sides: 4 });
    for (const a of [30, 150]) m.rod(polar(0.05, a, 0.125), polar(0.1, a, 0.042), 0.006, { c: 'metalLight', sides: 4 });
    m.rod([-0.094, 0.05, 0.042], [0.094, 0.05, 0.042], 0.004, { c: 'metalDark', sides: 3 });
    for (const sx of [-1, 1]) {
      m.cyl(0.022, 0.012, { c: 'rubber', sides: 7, at: [sx * 0.098 - 0.006, 0.05, 0.042], ry: 90 });
      m.poly([0, 1, 2, 3, 4].map((i) => [sx * 0.1075, 0.05 + 0.01 * Math.cos(sx * i * 1.2566), 0.042 + 0.01 * Math.sin(sx * i * 1.2566)]), { c: 'metalLight' });
    }
    m.lathe([[0.014, 0.08], [0.036, 0.09]], { c: 'metalLight', sides: 6 });
    // Side shelf with a plate, a bun and the sauces.
    const SX = R + 0.046, SZ = 0.178;
    planks(m, 0.084, 0.1, 3, SZ, 0.01, { c: 'woodLight', seed: 2, at: [SX, 0, 0] });
    for (const sy of [-1, 1]) m.rod([0.058, sy * 0.034, 0.142], [R + 0.078, sy * 0.034, SZ - 0.008], 0.004, { c: 'metalBlack', sides: 3 });
    m.cyl(0.024, 0.004, { c: 'plaster', sides: 6, at: [SX - 0.008, 0.016, SZ] });
    m.lathe([[0.013, 0], [0.011, 0.008], [0, 0.012]], { c: 'bunDough', sides: 5, smooth: 'all', at: [SX - 0.008, 0.016, SZ + 0.004] });
    m.cyl(0.0075, 0.024, { c: 'tomato', sides: 5, at: [SX + 0.022, -0.03, SZ] });
    m.cone(0.006, 0.011, { c: 'white', sides: 5, at: [SX + 0.022, -0.03, SZ + 0.024] });
    m.cyl(0.0075, 0.02, { c: 'cheese', sides: 5, at: [SX - 0.004, -0.036, SZ] });
    m.cone(0.006, 0.01, { c: 'white', sides: 5, at: [SX - 0.004, -0.036, SZ + 0.02] });
    // A sack of charcoal on the grass.
    m.group({ at: [-0.1, -0.15, 0], rz: 24 }, () => {
      m.sweep([[-0.04, 0], [0.04, 0], [0.042, 0.07], [0.022, 0.092], [0.026, 0.104], [-0.026, 0.104], [-0.022, 0.092], [-0.042, 0.07]], 0.05, { c: 'mulch' });
      m.panel(0.05, 0.034, { c: 'awnRed', at: [0, -0.028, 0.028] });
      m.panel(0.03, 0.008, { c: 'black', at: [0, -0.0285, 0.068] });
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
    notes: 'A raised timber planter: three plank courses between corner posts under a pale capping, overflowing with geraniums, marigolds, ivy and two tulips, a trowel left in the soil.',
    build: planter,
  },
  {
    id: 'bench',
    title: 'Park bench',
    category: 'garden',
    replaces: ['bench'],
    footprint: [1, 1],
    order: 30,
    notes: 'A park bench facing the front: black cast-iron ends with scrolled arms, timber seat and back slats, a brass plaque, and a newspaper and a coffee left on the seat.',
    build: bench,
  },
  {
    id: 'long-bench',
    title: 'Picnic bench',
    category: 'garden',
    replaces: ['long-bench'],
    footprint: [1, 1],
    order: 31,
    notes: 'A backless trestle bench along x: three planks on braced legs with a stretcher, a straw sun hat, a book and an apple on it.',
    build: longBench,
  },
  {
    id: 'garden-table',
    title: 'Picnic table',
    category: 'garden',
    replaces: ['garden-table'],
    footprint: [1, 1],
    order: 32,
    notes: 'An A-frame picnic table with its two benches, laid for lunch: a red checked cloth, a jug of lemonade, two beakers and a wicker basket with a loaf and apples.',
    build: gardenTable,
  },
  {
    id: 'barbecue',
    title: 'Barbecue',
    category: 'garden',
    replaces: ['barbecue'],
    footprint: [1, 1],
    order: 40,
    notes: 'A red kettle barbecue on three legs (two wheeled) with the lid propped open: glowing coals under a wire grate, two sausages on it, a side shelf with a bun on a plate and the sauces, a sack of charcoal beside it.',
    build: barbecue,
  },
];
