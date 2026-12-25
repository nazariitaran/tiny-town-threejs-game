import { Mesh, V } from 'kit/mesh.js';
import { ring } from 'models/garden/_lib.js';

function swing() {
  const m = new Mesh();
  const TOP = 0.44, EX = 0.415, FOOT = 0.2;
  m.rod([-EX - 0.03, 0, TOP], [EX + 0.03, 0, TOP], 0.015, { c: 'playBlue', sides: 6 });
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) m.rod([sx * (EX + 0.035), sy * FOOT, 0.0054], [sx * EX, sy * 0.008, TOP], 0.013, { c: 'playBlue', sides: 5 });
    const zb = 0.15, k = 1 - zb / TOP;
    m.rod([sx * (EX + 0.035 * k), -FOOT * k, zb], [sx * (EX + 0.035 * k), FOOT * k, zb], 0.009, { c: 'playBlue', sides: 4 });
    // The yellow gusset plate that ties the two legs to the beam.
    m.sweep([[-0.062, TOP - 0.1], [0.062, TOP - 0.1], [0.022, TOP + 0.026], [-0.022, TOP + 0.026]], 0.014, { c: 'playYellow', rz: 90, at: [sx * (EX + 0.012), 0, 0] });
  }
  // Two seats on chains; the red one caught mid-swing.
  const seats = [[-0.18, 'playRed', -16], [0.18, 'playYellow', 0]];
  for (const [x, c, swung] of seats) {
    m.group({ at: [x, 0, TOP], rx: swung }, () => {
      for (const sx of [-1, 1]) {
        m.lathe([[0.021, -0.011], [0.021, 0.011]], { c: 'playYellow', sides: 6, ry: 90, at: [sx * 0.06, 0, 0], capTop: false, capBottom: false });
        m.rod([sx * 0.06, 0, -0.015], [sx * 0.06, 0, -0.33], 0.0042, { c: 'metalMid', sides: 4 });
      }
      m.box(0.15, 0.06, 0.014, { c, at: [0, 0, -0.342] });
    });
    ring(m, 0, 0.085, 0.028, { c: 'mulch', sides: 10, at: [x, swung ? -0.03 : 0, 0], s: [1.2, 1.55, 1], g: 0.75 });
  }
  // A ball left behind by the leg.
  m.sphere(0.034, { c: 'playGreen', seg: 7, rings: 4, at: [0.33, -0.14, 0.052] });
  return m;
}

function slide() {
  const m = new Mesh();
  const PX = -0.2, DECK = 0.26, HX = 0.085, HY = 0.095, RAIL = 0.4;
  // Tower: four posts, a planked deck, two rails a side and a little red roof.
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) m.rod([PX + sx * HX, sy * HY, 0], [PX + sx * HX, sy * HY, RAIL + 0.012], 0.0115, { c: 'playBlue', sides: 5 });
  for (let i = 0; i < 3; i++) m.box(2 * HX + 0.012, 0.062, 0.016, { c: 'woodLight', at: [PX, (i - 1) * 0.066, DECK - 0.016], g: [0.3 + 0.15 * i, 0.8 + 0.1 * i] });
  for (const sy of [-1, 1]) {
    for (const z of [DECK + 0.05, DECK + 0.1]) m.rod([PX - HX, sy * HY, z], [PX + HX, sy * HY, z], 0.007, { c: 'playYellow', sides: 4 });
  }
  m.sweep([[-HX - 0.035, 0], [HX + 0.035, 0], [0, 0.075]], 2 * HY + 0.06, { c: 'playRed', at: [PX, 0, RAIL] });
  m.sweep([[-HX - 0.035, -0.012], [HX + 0.035, -0.012], [HX + 0.035, 0], [-HX - 0.035, 0]], 2 * HY + 0.06, { c: 'trimWhite', at: [PX, 0, RAIL] });
  // Ladder up the back.
  const L0 = [-0.462, 0.008], L1 = [PX - HX - 0.006, DECK - 0.004];
  for (const sy of [-1, 1]) m.rod([L0[0], sy * 0.058, L0[1]], [L1[0], sy * 0.058, L1[1]], 0.009, { c: 'playBlue', sides: 5 });
  for (let i = 1; i <= 4; i++) {
    const t = 0.1 + i * 0.19, x = L0[0] + (L1[0] - L0[0]) * t, z = L0[1] + (L1[1] - L0[1]) * t;
    m.rod([x, -0.058, z], [x, 0.058, z], 0.0065, { c: 'playRed', sides: 4 });
  }
  // The chute: a U section carried down a curve and levelled out at the bottom.
  const path = [[PX + HX - 0.006, DECK + 0.002], [-0.05, 0.25], [0.03, 0.206], [0.13, 0.14], [0.24, 0.083], [0.34, 0.054], [0.42, 0.045], [0.472, 0.045]];
  const sec = [[-0.074, -0.012], [0.074, -0.012], [0.074, 0.034], [0.058, 0.034], [0.058, 0], [-0.058, 0], [-0.058, 0.034], [-0.074, 0.034]];
  const last = path.length - 1;
  const tan = path.map((_, i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(last, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  });
  const P = (i, j) => [path[i][0], sec[j][0], path[i][1] + sec[j][1]];
  const o = { c: 'playYellow', gz: [0.03, 0.3], g: [0.35, 1] };
  for (let i = 0; i < last; i++) {
    for (let j = 0; j < sec.length; j++) {
      const k = (j + 1) % sec.length;
      const ey = sec[k][0] - sec[j][0], ez = sec[k][1] - sec[j][1], l = Math.hypot(ey, ez);
      const N = (s) => V.norm([(-tan[s][1] * -ey) / l, ez / l, (tan[s][0] * -ey) / l]);
      m.poly([P(i, j), P(i, k), P(i + 1, k), P(i + 1, j)], { ...o, n: [N(i), N(i), N(i + 1), N(i + 1)] });
    }
  }
  for (const q of [[0, 1, 4, 5], [1, 2, 3, 4], [5, 6, 7, 0]]) m.poly(q.map((j) => P(last, j)), { ...o, g: [0.2, 0.8] });
  for (const sy of [-1, 1]) m.rod([0.17, sy * 0.066, 0], [0.17, sy * 0.066, 0.118], 0.009, { c: 'playBlue', sides: 5 });
  m.rod([0.17, -0.066, 0.06], [0.17, 0.066, 0.06], 0.0065, { c: 'playBlue', sides: 4 });
  m.box(0.03, 0.12, 0.036, { c: 'playBlue', at: [0.44, 0, 0], open: 'b' });
  // A sand pit to land in.
  ring(m, 0, 0.1, 0.028, { c: 'sand', sides: 10, phase: 0, at: [0.37, 0, 0], s: [1.04, 1.8, 1], g: 0.8 });
  return m;
}

export const models = [
  {
    id: 'swing',
    title: 'Swing set',
    category: 'garden',
    replaces: ['swing'],
    footprint: [2, 1],
    order: 50,
    notes: 'A blue A-frame swing set along x with yellow gusset plates: a red and a yellow seat on chains (the red one caught mid-swing), worn bark patches under them and a green ball left by a leg.',
    build: swing,
  },
  {
    id: 'slide',
    title: 'Slide',
    category: 'garden',
    replaces: ['slide'],
    footprint: [2, 1],
    order: 51,
    notes: 'A playground slide along x: a ladder with red rungs up to a planked tower with yellow rails and a little red roof, a curved yellow chute on a blue trestle, and a sand pit to land in.',
    build: slide,
  },
];
