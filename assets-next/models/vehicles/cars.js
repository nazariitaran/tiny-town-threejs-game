import { text } from 'kit/real.js';
import { makeCar, mirrors, plate, handles, FLAT_LIFT } from 'models/vehicles/_lib.js';

const GLASS = ['carGlass', [0, 0.4], '#a9b4bd'];
const TAIL = ['taillight', undefined, '#c8b4b4'];
const TAIL_DARK = ['taillight', undefined, '#9a8080'];

function hatchback() {
  const car = makeCar({
    paint: 'carRed',
    tint: '#e4d3d3',
    wheel: { r: 0.038, w: 0.026, front: -0.132, rear: 0.13 },
    stations: [
      { y: -0.215, hw: 0.088, zb: 0.034, z1: 0.048, z2: 0.063, top: 0.092, sh: 0.008 },
      { y: -0.202, hw: 0.1, zb: 0.028, z1: 0.054, z2: 0.078, top: 0.096, sh: 0.008 },
      { y: -0.176, hw: 0.1045, z2: 0.09, top: 0.101 },
      { y: -0.132, hw: 0.105, top: 0.109 },
      { y: -0.09, hw: 0.105, top: 0.117, sh: 0.006 },
      { y: 0.0, hw: 0.105, belt: 0.116, roof: 0.179, rw: 0.079 },
      { y: 0.018, hw: 0.105, belt: 0.116, roof: 0.184, rw: 0.08 },
      { y: 0.058, hw: 0.105, belt: 0.117, roof: 0.185, rw: 0.08 },
      { y: 0.068, hw: 0.105, belt: 0.117, roof: 0.185, rw: 0.08 },
      { y: 0.124, hw: 0.105, belt: 0.119, roof: 0.184, rw: 0.079 },
      { y: 0.142, hw: 0.105, belt: 0.119, roof: 0.178, rw: 0.078 },
      { y: 0.193, hw: 0.103, top: 0.124, sh: 0.006 },
      { y: 0.206, hw: 0.1, zb: 0.028, z1: 0.056, z2: 0.082, top: 0.114 },
      { y: 0.215, hw: 0.09, zb: 0.036, z1: 0.056, z2: 0.076, top: 0.108 },
    ],
    mat: (seg, k) => {
      if (seg === 4 && (k === 3 || k >= 5)) return GLASS;
      if ((seg === 5 || seg === 6 || seg === 8 || seg === 9) && k === 3) return GLASS;
      if (seg === 7 && k === 3) return 'carTrim';
      if (seg === 10 && k >= 5) return GLASS;
      if (seg === 0 && k === 2) return 'headlight';
      if (seg === 12 && k === 2) return TAIL_DARK;
      return null;
    },
    cap: (end, j) => {
      if (end === 'front') return [[[0, 0.66, 'carTrim'], [0.66, 1]], null, [[0, 0.42, 'carTrim'], [0.42, 0.5], [0.5, 1, 'headlight']]][j];
      return [[[0, 0.7, 'carTrim'], [0.7, 1]], null, [[0, 0.44, 'carTrim'], [0.44, 0.6, 'white'], [0.6, 1, TAIL_DARK]]][j];
    },
  });
  const { m } = car;
  car.line(-0.072, 0, 2);
  car.line(0.063, 0, 2, { v0: 0.3 });
  car.across('carTrim', -0.095, -0.09, 5, 7);
  car.strip('carTrim', 5, -0.2, -0.095, 0.9, 1, { g: 0.5 });
  car.strip('carTrim', 3, -0.086, 0.142, 0, 0.07, { g: 0.5 });
  handles(car, [0.038]);
  mirrors(car, -0.068);
  // Roof spoiler lip and a short aerial.
  m.box(0.146, 0.016, 0.005, { c: 'carRed', tint: '#e4d3d3', at: [0, 0.149, 0.1735], g: [0.7, 1] });
  m.box(0.004, 0.014, 0.004, { c: 'carTrim', at: [0, 0.108, 0.1855] });
  car.front(() => plate(m, 0.0488));
  car.rear(() => {
    plate(m, 0.058, { c: 'paintYellow' });
    m.cyl(0.003, 0.008, { c: 'metalDark', sides: 6, at: [0.05, 0.004, 0.03], rx: 90 });
  });
  return m;
}

function saloon(paint, taxi) {
  const car = makeCar({
    paint,
    tint: taxi ? undefined : '#bfbfc2',
    wheel: { r: 0.039, w: 0.026, front: -0.152, rear: 0.142, style: taxi ? 'steel' : 'alloy' },
    stations: [
      { y: -0.239, hw: 0.09, zb: 0.034, z1: 0.047, z2: 0.062, top: 0.089, sh: 0.008 },
      { y: -0.226, hw: 0.103, zb: 0.028, z1: 0.054, z2: 0.076, top: 0.092, sh: 0.008 },
      { y: -0.202, hw: 0.1075, z2: 0.09, top: 0.098 },
      { y: -0.152, hw: 0.108, top: 0.106 },
      { y: -0.1, hw: 0.108, top: 0.114, sh: 0.006 },
      { y: -0.01, hw: 0.108, belt: 0.114, roof: 0.171, rw: 0.08 },
      { y: 0.008, hw: 0.108, belt: 0.114, roof: 0.1755, rw: 0.081 },
      { y: 0.035, hw: 0.108, belt: 0.115, roof: 0.176, rw: 0.081 },
      { y: 0.045, hw: 0.108, belt: 0.115, roof: 0.176, rw: 0.081 },
      { y: 0.1, hw: 0.108, belt: 0.116, roof: 0.175, rw: 0.08 },
      { y: 0.122, hw: 0.108, belt: 0.117, roof: 0.171, rw: 0.078 },
      { y: 0.182, hw: 0.107, top: 0.126, sh: 0.006 },
      { y: 0.222, hw: 0.105, zb: 0.026, top: 0.122 },
      { y: 0.231, hw: 0.101, zb: 0.03, z1: 0.056, z2: 0.086, top: 0.116 },
      { y: 0.239, hw: 0.091, zb: 0.038, z1: 0.056, z2: 0.08, top: 0.11 },
    ],
    mat: (seg, k) => {
      if (seg === 4 && (k === 3 || k >= 5)) return GLASS;
      if ((seg === 5 || seg === 6 || seg === 8) && k === 3) return GLASS;
      if (seg === 7 && k === 3) return 'carTrim';
      if (seg === 10 && k >= 5) return GLASS;
      if (seg === 0 && k === 2) return 'headlight';
      if (seg === 13 && k === 2) return TAIL;
      return null;
    },
    cap: (end, j) => {
      if (end === 'front') return [[[0, 0.66, 'carTrim'], [0.66, 1]], null, [[0, 0.4, taxi ? 'carTrim' : 'chrome'], [0.4, 0.48], [0.48, 1, 'headlight']]][j];
      return [[[0, 0.7, 'carTrim'], [0.7, 1]], null, [[0, 0.36], [0.36, 0.5, 'white'], [0.5, 1, TAIL]]][j];
    },
  });
  const { m } = car;
  car.line(-0.082, 0, 2);
  car.line(0.04, 0, 2);
  car.line(0.118, 2, 2, { v0: 0.1 });
  car.across('carTrim', -0.105, -0.1, 5, 7);
  car.strip('carTrim', 5, -0.224, -0.105, 0.9, 1, { g: 0.5 });
  car.across('carTrim', 0.186, 0.188, 5, 7);
  car.strip(taxi ? 'carTrim' : 'chrome', 3, -0.096, 0.1, 0, 0.07, { g: 0.6 });
  handles(car, [0.016, 0.092]);
  mirrors(car, -0.078);
  car.front(() => plate(m, 0.0478));
  car.rear(() => {
    plate(m, 0.059, { c: taxi ? 'plate' : 'paintYellow' });
    m.cyl(0.003, 0.008, { c: 'metalDark', sides: 6, at: [-0.052, 0.004, 0.031], rx: 90 });
  });

  if (taxi) {
    // Roof sign and door lettering.
    m.group({ at: [0, 0.02, 0.1765] }, () => {
      m.box(0.07, 0.022, 0.005, { c: 'carTrim' });
      m.box(0.062, 0.016, 0.015, { c: 'white', at: [0, 0, 0.005] });
      for (const rz of [0, 180]) m.group({ rz }, () => m.group({ at: [0, -0.008, 0.008] }, () => text(m, 'TAXI', { h: 0.0095, c: 'black' })));
    });
    for (const s of [-1, 1]) {
      m.group({ at: [s * 0.1078, -0.02, 0.066], rz: s * 90 }, () => text(m, 'TAXI', { h: 0.018, c: 'black' }));
    }
  } else {
    m.box(0.004, 0.014, 0.006, { c: 'carTrim', at: [0, 0.1, 0.176] });
  }
  return m;
}

function van() {
  const cab = { hw: 0.1175, belt: 0.142, rw: 0.1, gw: 0.108, gt: 0.034 };
  const car = makeCar({
    paint: 'carWhite',
    wheel: { r: 0.04, w: 0.028, front: -0.158, rear: 0.14, style: 'steel', c: 'carTrim' },
    stations: [
      { y: -0.239, hw: 0.098, zb: 0.036, z1: 0.054, z2: 0.074, top: 0.106, sh: 0.01 },
      { y: -0.226, hw: 0.111, zb: 0.028, z1: 0.056, z2: 0.084, top: 0.113 },
      { y: -0.2, hw: 0.115, zb: 0.026, top: 0.124 },
      { y: -0.158, hw: 0.1175, zb: 0.026, top: 0.138 },
      { y: -0.132, hw: 0.1175, zb: 0.026, top: 0.146, sh: 0.006 },
      { y: -0.055, zb: 0.026, ...cab, roof: 0.254, rw: 0.098, gw: 0.106, gt: 0.03 },
      { y: -0.012, zb: 0.026, ...cab, roof: 0.26 },
      { y: -0.002, zb: 0.026, ...cab, roof: 0.26 },
      { y: 0.224, zb: 0.026, ...cab, roof: 0.262 },
      { y: 0.239, zb: 0.034, ...cab, hw: 0.111, belt: 0.14, roof: 0.258, rw: 0.094, gw: 0.102 },
    ],
    mat: (seg, k) => {
      if (seg === 4 && (k === 3 || k >= 5)) return GLASS;
      if (seg === 5 && k === 3) return GLASS;
      if (seg === 6 && k === 3) return 'carTrim';
      if (seg === 0 && k === 2) return 'headlight';
      if (seg === 8 && k === 2) return TAIL;
      if ((seg <= 1 || seg === 8) && k === 0) return 'bumper';
      if (seg === 0 && k === 1) return 'bumper';
      return null;
    },
    cap: (end, j) => {
      if (end === 'front') return [[[0, 1, 'bumper']], [[0, 0.72, 'carTrim'], [0.72, 1, 'bumper']], [[0, 0.5, 'carTrim'], [0.5, 1, 'headlight']]][j];
      return [[[0, 1, 'bumper']], null, [[0, 0.84], [0.84, 1, TAIL]]][j];
    },
  });
  const { m } = car;
  const DOOR = 0.086, GRIP = 0.064;
  car.line(-0.09, 0, 2);
  car.line(-0.007, 0, 2);
  car.line(DOOR, 0, 3);
  car.across('carTrim', -0.137, -0.132, 5, 7);
  handles(car, [-0.03, GRIP], { c: 'carTrim' });
  mirrors(car, -0.098, { c: 'carTrim', dz: 0.006 });

  // Livery: a stripe along the load bay under the company name. It lies in the same layer as the sliding
  // door's shut line and handle, so it is laid in pieces round them.
  const d0 = DOOR - 0.0009, d1 = DOOR + 0.0009, g0 = GRIP, g1 = GRIP + 0.017;
  for (const [y0, y1, v0, v1] of [[-0.002, g0, 0.5, 0.92], [g0, g1, 0.5, 0.72], [g0, g1, 0.82, 0.92], [g1, d0, 0.5, 0.92], [d1, 0.224, 0.5, 0.92]]) car.strip('carTeal', 2, y0, y1, v0, v1);
  for (const [y0, y1] of [[-0.002, d0], [d1, 0.224]]) car.strip('carOrange', 2, y0, y1, 0.3, 0.5);
  for (const s of [-1, 1]) {
    m.group({ at: [s * 0.1125, 0.155, 0.16], rz: s * 90, rx: -3.7 }, () => text(m, 'TINY POST', { h: 0.016, c: 'carTeal' }));
  }

  car.front(() => plate(m, 0.038));
  car.rear(() => {
    plate(m, 0.062, { c: 'paintYellow' });
    // Twin doors: a centre gap, glazing, handles.
    m.panel(0.003, 0.17, { c: 'carTrim', at: [0, -FLAT_LIFT, 0.08], g: 0.5 });
    for (const s of [-1, 1]) m.panel(0.07, 0.056, { c: 'carGlass', g: [0.1, 0.4], tint: '#a9b4bd', at: [s * 0.046, -FLAT_LIFT, 0.165] });
    m.panel(0.014, 0.005, { c: 'carTrim', at: [0.012, -FLAT_LIFT, 0.125] });
  });
  return m;
}

const car = (id, title, order, notes, build) => ({ id, title, category: 'vehicles', replaces: [], footprint: null, order, notes, ground: false, build });

export const models = [
  car('car-hatchback', 'Hatchback', 10, 'A red supermini hatchback, 3.4 m long: a lofted body with a raked screen, flush glazing with black pillars, a roof spoiler, alloy wheels, lamp lenses wrapped round the corners. Replaces public/assets/models/cars/hatchback-sports.glb.', hatchback),
  car('car-sedan', 'Saloon', 11, 'A blue four-door saloon, 3.9 m long: three-box body with a chrome grille, flush glazing, alloy wheels, mirrors, handles and plates. Replaces public/assets/models/cars/sedan.glb.', () => saloon('carBlue', false)),
  car('car-taxi', 'Taxi', 12, 'A yellow taxi on the saloon body: an unlit white roof sign and the doors lettered TAXI, steel wheels with trims, a black grille. Replaces public/assets/models/cars/taxi.glb.', () => saloon('carYellow', true)),
  car('car-van', 'Delivery van', 13, 'A white panel van, 2.1 m tall: a short sloping bonnet under a big raked screen, a load bay with a teal and orange livery stripe and TINY POST lettering, twin glazed rear doors, grey bumpers, steel wheels. Replaces public/assets/models/cars/van.glb.', van),
];
