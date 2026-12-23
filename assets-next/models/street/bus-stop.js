import { Mesh } from 'kit/mesh.js';
import { text } from 'kit/real.js';

const FRAME = 'trimDark';

// Flat layers stand this far off what they lie on, and off each other.
const LIFT = 0.004;

// An advertising poster facing −y, bottom centre on the origin, its sheet LIFT off the wall behind it: a sun
// over hills. The sky and the hills are one layer, cut round each other; the sun is the next.
function poster(m, w, h, sky, hill) {
  m.panel(w, h, { c: 'paintWhite', at: [0, -LIFT, 0] });
  const iw = w - 0.012, a = iw / 2, y = -2 * LIFT;
  const P = (x, z) => [x, y, h * z];
  const blue = { c: sky, g: [0.3, 1], gz: [h * 0.32, h * 0.92] };
  m.tri(P(-a, 0.42), P(iw * 0.1, 0.55), P(-a, 0.92), blue);
  m.quad(P(iw * 0.1, 0.55), P(a, 0.4), P(a, 0.92), P(-a, 0.92), blue);
  m.poly([P(-a, 0.32), P(a, 0.32), P(a, 0.4), P(iw * 0.1, 0.55), P(-a, 0.42)], { c: hill, g: [0.2, 0.8] });
  m.lathe([[w * 0.13, 0], [0, 0.0005]], { c: 'paintYellow', sides: 6, at: [-iw * 0.18, y - LIFT - 0.0004, h * 0.72], rx: 90, capBottom: false });
  m.panel(iw, h * 0.1, { c: 'signRed', at: [0, y, h * 0.12] });
}

function busStop() {
  const m = new Mesh();
  // Paved pad.
  const PZ = 0.032;
  m.box(0.94, 0.44, PZ, { c: 'paving', tint: '#cfc9bc', open: 'b' });

  // Shelter: three posts along the back, rafters cantilevered forward under a tinted glass roof.
  const X0 = -0.3, XM = -0.04, X1 = 0.22, YB = 0.15, PH = 0.2925;
  const RB = [YB + 0.03, 0.3], RF = [-0.06, 0.326], OV = 0.022;
  const roofZ = (y) => RB[1] + ((RF[1] - RB[1]) * (y - RB[0])) / (RF[0] - RB[0]);
  for (const x of [X0, XM, X1]) {
    m.box(0.012, 0.016, PH, { c: FRAME, at: [x, YB, 0], open: 'b' });
    m.bar([x, RB[0] - 0.004, roofZ(RB[0]) - 0.005], [x, RF[0] + 0.004, roofZ(RF[0]) - 0.005], 0.009, { c: FRAME, d: 0.016 });
  }
  const L = X1 - X0 + 2 * OV, XC = (X0 + X1) / 2;
  // The glass spans between the two edge beams, low enough for the rafters to stand clear of it as glazing bars.
  const GB = RB[0] - 0.004, GF = RF[0] + 0.004;
  m.sweep([[GB, roofZ(GB)], [GF, roofZ(GF)], [GF, roofZ(GF) + 0.005], [GB, roofZ(GB) + 0.005]], L, { c: 'glassDark', at: [XC, 0, -0.0065], rz: 90, g: [0.3, 1] });
  m.box(L + 0.004, 0.008, 0.016, { c: FRAME, at: [XC, RF[0], RF[1] - 0.012] });
  m.box(L + 0.004, 0.008, 0.016, { c: FRAME, at: [XC, RB[0], RB[1] - 0.011] });

  // Glazed back between a bottom and a top rail, flush with them: a step of a hair would flicker along the rails.
  m.box(X1 - X0, 0.008, 0.209, { c: 'glassShop', at: [XC, YB, PZ + 0.031], g: [0.2, 1] });
  for (const z of [PZ + 0.024, PZ + 0.24]) m.box(X1 - X0, 0.008, 0.007, { c: FRAME, at: [XC, YB, z] });

  // End screen: a double-sided advertising case.
  const EW = 0.125, EZ = PZ + 0.022, EH = 0.225;
  m.box(0.012, EW, EH, { c: FRAME, at: [X0, YB - 0.008 - EW / 2, EZ] });
  m.group({ at: [X0 - 0.006, YB - 0.008 - EW / 2, EZ + 0.012], rz: -90 }, () => poster(m, EW - 0.02, EH - 0.024, 'awnOrange', 'leaf'));
  m.group({ at: [X0 + 0.006, YB - 0.008 - EW / 2, EZ + 0.012], rz: 90 }, () => poster(m, EW - 0.02, EH - 0.024, 'signBlue', 'leafDark'));

  // Perch bench: two timber slats on steel legs.
  const BX = -0.03, BW = 0.4, BZ = PZ + 0.052;
  for (const x of [BX - 0.15, BX + 0.15]) m.box(0.008, 0.036, BZ - PZ, { c: FRAME, at: [x, 0.112, PZ] });
  for (const y of [0.1, 0.122]) m.box(BW, 0.017, 0.006, { c: 'planks', tint: '#b98b5e', at: [BX, y, BZ] });
  // The gap between the slats is a shadow line, not a slit to see the paving through.
  m.decal(BW, 0.009, { c: FRAME, at: [BX, 0.111, BZ + 0.0015], g: 0.3 });

  m.box(0.022, 0.015, LIFT, { c: 'chalk', at: [BX + 0.09, 0.108, BZ + 0.006], rz: 14 });

  // Timetable case on the right-hand post.
  m.box(0.044, 0.006, 0.064, { c: 'metalWhite', at: [X1, YB - 0.011, 0.15] });
  m.panel(0.036, 0.012, { c: 'busBlue', at: [X1, YB - 0.014 - LIFT, 0.196] });
  for (let i = 0; i < 3; i++) m.panel(0.032, 0.006, { c: 'greyMid', at: [X1, YB - 0.014 - LIFT, 0.158 + i * 0.012] });

  // Route flag on its own pole at the kerb: a bus pictogram over the route numbers.
  const SX = 0.39, SY = -0.15;
  m.cyl(0.0045, 0.37 - PZ, { c: 'metal', tint: '#b4bac2', sides: 6, at: [SX, SY, PZ], capBottom: false });
  m.group({ at: [SX - 0.036, SY, 0.285] }, () => {
    m.box(0.064, 0.005, 0.078, { c: 'busBlue' });
    for (const rz of [0, 180]) {
      m.group({ rz, at: [0, rz ? 0.0025 : -0.0025, 0] }, () => {
        m.panel(0.04, 0.02, { c: 'paintWhite', at: [0, -LIFT, 0.046] });
        m.panel(0.032, 0.007, { c: 'busBlue', at: [0, -2 * LIFT, 0.056] });
        for (const x of [-0.011, 0.011]) m.panel(0.007, 0.005, { c: 'black', at: [x, -2 * LIFT, 0.0435] });
        m.group({ at: [0, 0, 0.012] }, () => text(m, '7 · 41', { h: 0.014, c: 'paintWhite' }));
      });
    }
  });

  // Litter bin at the other end.
  m.group({ at: [-0.4, -0.12, PZ] }, () => {
    m.lathe([[0.019, 0], [0.0205, 0.074]], { c: 'metalGreen', sides: 8, capTop: false, capBottom: false });
    m.lathe([[0.0225, 0.073], [0.019, 0.084], [0.008, 0.094]], { c: 'black', sides: 8, capBottom: false });
    m.panel(0.016, 0.005, { c: 'postGold', at: [0, -0.0185 - LIFT, 0.05] });
  });
  return m;
}

export const models = [
  {
    id: 'bus-stop',
    title: 'Bus stop',
    category: 'street',
    replaces: ['bus-stop'],
    footprint: [2, 1],
    order: 30,
    notes: 'A modern glazed bus shelter open to the road (−y), 2.6 m tall: a tinted glass roof on cantilevered rafters over three slim anthracite posts, a glazed back, a double-sided advertising end screen, a timber perch bench with a forgotten newspaper, a timetable case, a route flag on a pole (a bus pictogram over routes 7 and 41) and a litter bin, on a paved pad.',
    build: busStop,
  },
];
