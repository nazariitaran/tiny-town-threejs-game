import { Mesh } from 'kit/mesh.js';

function busStop() {
  const m = new Mesh();
  const FRAME = 'metalDark';
  // Paved pad.
  m.box(0.93, 0.43, 0.034, { c: 'pavementAlt', at: [0, 0.005, 0], open: 'b' });

  // Shelter: three cantilever posts along the back, an arched roof, glazed back and end.
  const X0 = -0.33, X1 = 0.25, YB = 0.165, PH = 0.415;
  const posts = [X0, (X0 + X1) / 2, X1];
  for (const x of posts) m.box(0.024, 0.024, PH, { c: FRAME, at: [x, YB, 0], open: 'b' });
  for (const x of [X0, X1]) m.bar([x, YB, 0.36], [x, YB - 0.1, 0.44], 0.014, { c: FRAME });
  const roof = [];
  const RY0 = -0.185, RY1 = 0.205, RT = 0.016;
  for (let i = 0; i <= 5; i++) {
    const t = i / 5, y = RY1 + (RY0 - RY1) * t;
    roof.push([y, 0.412 + 0.052 * Math.sin(Math.PI * (0.12 + 0.76 * t)) + 0.012 * t]);
  }
  const section = [...roof.map(([y, z]) => [y, z + RT]), ...roof.slice().reverse()];
  m.sweep(section, X1 - X0 + 0.09, { c: 'busBlue', at: [(X0 + X1) / 2, 0, 0], rz: 90, g: [0.3, 1] });
  // Pale fascia strips along the front and back roof edges.
  m.box(X1 - X0 + 0.1, 0.012, 0.024, { c: 'metalWhite', at: [(X0 + X1) / 2, RY0 - 0.002, roof[5][1] - 0.006] });
  m.box(X1 - X0 + 0.1, 0.012, 0.024, { c: 'metalWhite', at: [(X0 + X1) / 2, RY1 + 0.002, roof[0][1] - 0.006] });

  m.box(X1 - X0, 0.008, 0.25, { c: 'glassShop', at: [(X0 + X1) / 2, YB, 0.105] });
  m.box(X1 - X0, 0.016, 0.014, { c: FRAME, at: [(X0 + X1) / 2, YB, 0.092] });
  m.box(X1 - X0, 0.016, 0.014, { c: FRAME, at: [(X0 + X1) / 2, YB, 0.354] });
  // A poster on the back of the left bay: a sun over hills.
  m.group({ at: [(X0 + posts[1]) / 2, YB + 0.0075, 0.13], rz: 180 }, () => {
    m.panel(0.2, 0.2, { c: 'awnOrange', g: [0.2, 1] });
    m.panel(0.2, 0.05, { c: 'leaf', at: [0, -0.003, 0], g: [0.2, 0.9] });
    m.lathe([[0.04, 0], [0, 0.001]], { c: 'paintYellow', sides: 6, at: [0.03, -0.003, 0.12], rx: 90, capBottom: false });
    m.panel(0.2, 0.014, { c: 'paintWhite', at: [0, -0.003, 0.182] });
  });
  // End screen on the left: glass over a poster panel.
  m.box(0.008, 0.2, 0.25, { c: 'glassShop', at: [X0, YB - 0.112, 0.105] });
  m.box(0.016, 0.2, 0.014, { c: FRAME, at: [X0, YB - 0.112, 0.092] });
  m.box(0.02, 0.02, 0.37, { c: FRAME, at: [X0, YB - 0.222, 0], open: 'b' });

  // Bench: two seat slats and a back slat on metal legs, with a forgotten newspaper.
  const BX = -0.06, BW = 0.4;
  for (const x of [BX - 0.15, BX + 0.15]) m.box(0.016, 0.08, 0.1, { c: FRAME, at: [x, 0.09, 0.02] });
  m.box(BW, 0.034, 0.014, { c: 'woodLight', at: [BX, 0.064, 0.118] });
  m.box(BW, 0.034, 0.014, { c: 'woodLight', at: [BX, 0.104, 0.118] });
  m.box(BW, 0.012, 0.042, { c: 'woodLight', at: [BX, YB - 0.018, 0.168] });
  m.box(0.05, 0.036, 0.007, { c: 'chalk', at: [BX + 0.1, 0.07, 0.132], rz: 14 });

  // Timetable case on the right-hand post.
  m.box(0.07, 0.014, 0.1, { c: 'metalWhite', at: [X1, YB - 0.02, 0.19] });
  m.panel(0.058, 0.02, { c: 'busBlue', at: [X1, YB - 0.0305, 0.264] });
  for (let i = 0; i < 3; i++) m.panel(0.05, 0.008, { c: 'greyMid', at: [X1, YB - 0.0305, 0.204 + i * 0.018] });

  // Route flag on its own pole at the kerb.
  const SX = 0.39, SY = -0.13;
  m.cyl(0.011, 0.545, { c: 'metalLight', sides: 6, at: [SX, SY, 0], capBottom: false, bevel: 0.004 });
  m.group({ at: [SX, SY, 0.415] }, () => {
    m.box(0.125, 0.016, 0.115, { c: 'busBlue' });
    for (const s of [-1, 1]) {
      m.group({ rz: s < 0 ? 0 : 180, at: [0, s * 0.0112, 0] }, () => {
        // A little bus: body, window band, wheels.
        m.panel(0.086, 0.05, { c: 'paintWhite', at: [0, 0, 0.042] });
        m.panel(0.07, 0.018, { c: 'busBlue', at: [0, -0.003, 0.066] });
        for (const x of [-0.024, 0.024]) m.panel(0.016, 0.014, { c: 'paintWhite', at: [x, 0, 0.03] });
      });
    }
  });

  // Litter bin at the other end.
  m.group({ at: [-0.41, -0.11, 0] }, () => {
    m.lathe([[0.027, 0], [0.032, 0.098]], { c: 'metalGreen', sides: 8, capTop: false, capBottom: false });
    m.lathe([[0.037, 0.095], [0.03, 0.112]], { c: 'metalBlack', sides: 8, g: [0.3, 1] });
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
    notes: 'A glazed bus shelter open to the road (−y): an arched blue roof on cantilever posts, glass back and end screens, a slatted bench with a forgotten newspaper, a timetable case, a poster on the back, a route flag on a pole at the kerb and a litter bin, all on a paved pad.',
    build: busStop,
  },
];
