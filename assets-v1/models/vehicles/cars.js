import { makeCar, bumper, lamps, mirrors, shutLine, disc } from 'models/vehicles/_lib.js';

// Blocky TAXI lettering on a frame facing −y, centred on x, baseline on z = 0.
function taxiText(m, c) {
  const H = 0.016, T = 0.003, W = 0.012, GAP = 0.004;
  let x = -(3 * W + T + 3 * GAP) / 2 + W / 2;
  m.panel(W, T, { c, at: [x, 0, H - T] });
  m.panel(T, H - T, { c, at: [x, 0, 0] });
  x += W + GAP;
  for (const s of [-1, 1]) m.panel(T, H, { c, at: [x + (s * (W - T)) / 2, 0, 0] });
  m.panel(W - 2 * T, T, { c, at: [x, 0, H - T] });
  m.panel(W - 2 * T, T, { c, at: [x, 0, H * 0.36] });
  x += W + GAP;
  const L = Math.hypot(H, W - T), a = (Math.atan2(W - T, H) * 180) / Math.PI;
  for (const s of [-1, 1]) m.group({ at: [x, s * 0.0004, H / 2], ry: s * a }, () => m.panel(T, L, { c, at: [0, 0, -L / 2] }));
  x += W / 2 + GAP + T / 2;
  m.panel(T, H, { c, at: [x, 0, 0] });
}

function hatchback() {
  const car = makeCar({
    paint: 'carRed',
    wheel: { r: 0.04, w: 0.042, front: -0.122, rear: 0.126 },
    stations: [
      { y: -0.205, hw: 0.088, bot: 0.05, top: 0.096 },
      { y: -0.18, hw: 0.107, bot: 0.034, top: 0.106 },
      { y: -0.07, hw: 0.108, bot: 0.034, top: 0.116 },
      { y: -0.005, hw: 0.108, bot: 0.034, top: 0.186, cabin: [0.116, 0.084] },
      { y: 0.132, hw: 0.108, bot: 0.034, top: 0.184, cabin: [0.118, 0.084] },
      { y: 0.19, hw: 0.106, bot: 0.034, top: 0.124 },
      { y: 0.205, hw: 0.09, bot: 0.05, top: 0.114 },
    ],
  });
  const { m } = car;
  // Glazing.
  car.panel('carGlass', 3, -0.064, -0.011, 0.04, 1);
  car.panel('carGlass', 3, 0.138, 0.184, 0.06, 1);
  car.panel('carGlass', 1, -0.046, 0.052, 0.1, 0.9);
  car.panel('carGlass', 1, 0.064, 0.124, 0.1, 0.9);
  // Twin stripes over the bonnet and roof.
  car.panel('carWhite', 3, -0.2, -0.074, 0.5, 0.84, { g: 0.9 });
  car.panel('carWhite', 3, -0.002, 0.128, 0.42, 0.8, { g: 0.9 });
  shutLine(car, -0.062);
  shutLine(car, 0.06, { handle: true });
  mirrors(car, -0.05);
  // Roof spoiler on two stubs.
  m.box(0.156, 0.022, 0.006, { c: 'carTrim', at: [0, 0.134, 0.188] });
  for (const s of [-1, 1]) m.box(0.008, 0.014, 0.008, { c: 'carTrim', at: [s * 0.05, 0.13, 0.181] });

  car.front(() => {
    lamps(m, 'headlight', 0.06, 0.064, 0.036, 0.02);
    m.panel(0.066, 0.014, { c: 'carTrim', at: [0, -0.003, 0.067] });
    bumper(m, 0.186, 0.04);
  });
  car.rear(() => {
    m.panel(0.168, 0.026, { c: 'carTrim', at: [0, -0.002, 0.076], g: [0.3, 0.9] });
    lamps(m, 'taillight', 0.058, 0.08, 0.04, 0.018);
    bumper(m, 0.186, 0.044);
    m.cyl(0.007, 0.014, { c: 'chrome', sides: 6, at: [0.055, -0.002, 0.036], rx: 90 });
  });
  return m;
}

function saloon(paint, taxi) {
  const car = makeCar({
    paint,
    wheel: { r: 0.04, w: 0.042, front: -0.136, rear: 0.138 },
    stations: [
      { y: -0.22, hw: 0.09, bot: 0.05, top: 0.098 },
      { y: -0.195, hw: 0.109, bot: 0.034, top: 0.108 },
      { y: -0.086, hw: 0.11, bot: 0.034, top: 0.118 },
      { y: -0.028, hw: 0.11, bot: 0.034, top: 0.188, cabin: [0.118, 0.086] },
      { y: 0.09, hw: 0.11, bot: 0.034, top: 0.188, cabin: [0.12, 0.086] },
      { y: 0.152, hw: 0.11, bot: 0.034, top: 0.128 },
      { y: 0.199, hw: 0.108, bot: 0.034, top: 0.122 },
      { y: 0.22, hw: 0.092, bot: 0.05, top: 0.114 },
    ],
  });
  const { m } = car;
  car.panel('carGlass', 3, -0.08, -0.034, 0.04, 1);
  car.panel('carGlass', 3, 0.096, 0.146, 0.06, 1);
  car.panel('carGlass', 1, -0.064, 0.024, 0.1, 0.9);
  car.panel('carGlass', 1, 0.036, 0.086, 0.1, 0.9);
  car.panel('carGlass', 1, 0.096, 0.122, 0.16, 0.86);
  shutLine(car, -0.078);
  shutLine(car, 0.03, { handle: true });
  shutLine(car, 0.098, { handle: true, v0: 0.45 });
  mirrors(car, -0.066);

  car.front(() => {
    lamps(m, 'headlight', 0.064, 0.066, 0.034, 0.02);
    m.panel(0.072, 0.016, { c: taxi ? 'carTrim' : 'chrome', at: [0, -0.003, 0.068] });
    if (!taxi) for (let i = 0; i < 3; i++) m.panel(0.064, 0.0022, { c: 'carTrim', at: [0, -0.005, 0.0705 + i * 0.0045] });
    bumper(m, 0.192, 0.04, { c: taxi ? 'bumper' : 'chrome' });
  });
  car.rear(() => {
    lamps(m, 'taillight', 0.064, 0.082, 0.038, 0.018);
    bumper(m, 0.192, 0.044, { c: taxi ? 'bumper' : 'chrome' });
    m.cyl(0.0065, 0.014, { c: 'chrome', sides: 6, at: [-0.06, -0.002, 0.036], rx: 90 });
  });

  if (taxi) {
    // Checker band along the doors, a roof sign.
    for (let i = 0; i < 11; i++) {
      const y = -0.076 + i * 0.015, up = i % 2;
      car.panel('carTrim', 0, y, y + 0.015, 0.56 + up * 0.1, 0.66 + up * 0.1, { off: 0.002, g: 0.5 });
    }
    m.group({ at: [0, 0.02, 0.186] }, () => {
      m.box(0.086, 0.034, 0.008, { c: 'carTrim' });
      m.box(0.076, 0.026, 0.028, { c: 'lampGlass', at: [0, 0, 0.006], bevel: 0.004 });
      for (const s of [-1, 1]) m.group({ at: [0, s * 0.016, 0.012], rz: s < 0 ? 0 : 180 }, () => taxiText(m, 'carTrim'));
    });
  } else {
    // Sunroof and a boot-lid line.
    car.panel('carGlass', 3, -0.01, 0.036, 0.3, 1, { g: [0, 0.5] });
    car.panel('carTrim', 3, 0.156, 0.159, 0, 1, { off: 0.0015 });
    car.panel('chrome', 0, -0.08, 0.084, 0.02, 0.15, { off: 0.0025 });
  }
  return m;
}

function van() {
  const car = makeCar({
    paint: 'carWhite',
    wheel: { r: 0.042, w: 0.044, front: -0.138, rear: 0.128 },
    stations: [
      { y: -0.228, hw: 0.096, bot: 0.052, top: 0.116 },
      { y: -0.205, hw: 0.115, bot: 0.036, top: 0.128 },
      { y: -0.152, hw: 0.116, bot: 0.036, top: 0.142 },
      { y: -0.088, hw: 0.116, bot: 0.036, top: 0.238, cabin: [0.142, 0.098] },
      { y: 0.0, hw: 0.116, bot: 0.036, top: 0.245, cabin: [0.144, 0.101] },
      { y: 0.211, hw: 0.116, bot: 0.036, top: 0.245, cabin: [0.144, 0.101] },
      { y: 0.228, hw: 0.107, bot: 0.052, top: 0.24, cabin: [0.144, 0.094] },
    ],
  });
  const { m } = car;
  car.panel('carGlass', 3, -0.145, -0.095, 0.04, 1);
  car.panel('carGlass', 1, -0.12, -0.012, 0.1, 0.88);
  shutLine(car, -0.084, { v0: 0.3, v1: 0.64 });
  shutLine(car, -0.004, { handle: true, v1: 0.64 });
  mirrors(car, -0.116, { c: 'carTrim' });

  // Livery: a teal band along the side and a roundel on the load bay.
  car.panel('carTeal', 0, -0.195, 0.219, 0.66, 0.84, { off: 0.002 });
  car.panel('carOrange', 0, -0.195, 0.219, 0.84, 0.91, { off: 0.002 });
  for (const s of [-1, 1]) {
    m.group({ s: [s, 1, 1] }, () => {
      const r = car.ringAt(0.104);
      const p = car.pt(1, 0.104, 0.5);
      const lean = (Math.atan2(r[1][0] - r[2][0], r[2][1] - r[1][1]) * 180) / Math.PI;
      m.group({ at: p, ry: 90 - lean }, () => {
        disc(m, 0.032, 10, { c: 'carTeal', at: [0, 0, 0.003] });
        disc(m, 0.021, 10, { c: 'carWhite', at: [0, 0, 0.006] });
        disc(m, 0.013, 4, { c: 'carOrange', at: [0, 0, 0.009] });
      });
    });
  }
  // Roof bars with a ladder.
  for (const y of [0.03, 0.185]) m.box(0.19, 0.012, 0.009, { c: 'metalDark', at: [0, y, 0.244] });
  for (const x of [0.03, 0.062]) m.box(0.008, 0.195, 0.007, { c: 'brass', at: [x, 0.108, 0.253] });
  for (let i = 0; i < 4; i++) m.box(0.036, 0.007, 0.006, { c: 'brass', at: [0.046, 0.04 + i * 0.045, 0.253] });

  car.front(() => {
    lamps(m, 'headlight', 0.068, 0.076, 0.036, 0.022);
    m.panel(0.08, 0.018, { c: 'carTrim', at: [0, -0.003, 0.078] });
    bumper(m, 0.204, 0.042, { h: 0.026 });
  });
  car.rear(() => {
    for (const s of [-1, 1]) {
      m.box(0.016, 0.006, 0.05, { c: 'taillight', at: [s * 0.093, -0.001, 0.098], bevel: 0.004 });
      m.panel(0.062, 0.052, { c: 'carGlass', at: [s * 0.043, -0.003, 0.154] });
      m.panel(0.014, 0.004, { c: 'chrome', at: [s * 0.014, -0.004, 0.124] });
    }
    m.panel(0.0035, 0.172, { c: 'carTrim', at: [0, -0.002, 0.058], g: 0.6 });
    bumper(m, 0.204, 0.044, { h: 0.024 });
  });
  return m;
}

const car = (id, title, order, notes, build) => ({ id, title, category: 'vehicles', replaces: [], footprint: null, order, notes, ground: false, build });

export const models = [
  car('car-hatchback', 'Hatchback', 10, 'A small sporty hatchback in red with twin white stripes, a roof spoiler and a dark air dam. Replaces public/assets/models/cars/hatchback-sports.glb.', hatchback),
  car('car-sedan', 'Saloon', 11, 'A family saloon in blue: four doors, a sunroof, a chrome grille, bumpers and sill strips. Replaces public/assets/models/cars/sedan.glb.', () => saloon('carBlue', false)),
  car('car-taxi', 'Taxi', 12, 'A yellow taxi: the saloon body with a checker band along the doors and a TAXI roof sign (lampGlass, so it can glow at night). Replaces public/assets/models/cars/taxi.glb.', () => saloon('carYellow', true)),
  car('car-van', 'Delivery van', 13, 'A white delivery van with a teal and orange livery band, a roundel on the load bay, roof bars with a ladder and glazed rear doors. Replaces public/assets/models/cars/van.glb.', van),
];
