import { Mesh, V } from 'kit/mesh.js';
import { pad } from 'models/garden/_lib.js';

const FRAME = 'trimBlue';
// Wet-pour rubber safety surfacing inside a concrete edging.
const SURFACING = { rim: { c: 'concrete', tint: '#c9c4b8' }, surface: { c: 'asphalt', tint: '#a8604a', uv: { scale: 0.5 } } };
const MAT_Z = 0.027;

function swing() {
  const m = new Mesh();
  const TOP = 0.285, EX = 0.335, FY = 0.165, SPLAY = 0.03;
  pad(m, 0.93, 0.43, MAT_Z, SURFACING);
  // A steel A-frame at each end of the top beam, braced across.
  m.rod([-EX - 0.014, 0, TOP], [EX + 0.014, 0, TOP], 0.0056, { c: FRAME, sides: 6, smooth: 'all' });
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const foot = [sx * (EX + SPLAY), sy * FY, 0.02], head = [sx * EX, sy * 0.003, TOP - 0.001];
      m.rod(foot, head, 0.0047, { c: FRAME, sides: 5, smooth: 'all' });
      m.box(0.022, 0.022, 0.004, { c: 'metalMid', at: [foot[0], foot[1], MAT_Z] });
    }
    const t = 0.36, bx = sx * (EX + SPLAY * (1 - t)), by = FY * (1 - t), bz = 0.02 + (TOP - 0.02) * t;
    m.rod([bx, -by, bz], [bx, by, bz], 0.0032, { c: FRAME, sides: 5 });
  }
  // Two belt seats on chains; the left one caught mid-swing.
  for (const [x, swung] of [[-0.14, -13], [0.14, 0]]) {
    m.group({ at: [x, 0, TOP - 0.0056], rx: swung }, () => {
      for (const sx of [-1, 1]) {
        m.box(0.005, 0.009, 0.007, { c: 'metalMid', at: [sx * 0.027, 0, -0.007] });
        m.rod([sx * 0.027, 0, -0.007], [sx * 0.029, 0, -0.192], 0.0011, { c: 'metalLight', sides: 4 });
      }
      m.sweep([[-0.031, -0.19], [-0.014, -0.1965], [0.014, -0.1965], [0.031, -0.19], [0.031, -0.1935], [0.014, -0.2], [-0.014, -0.2], [-0.031, -0.1935]], 0.019, { c: 'rubber' });
    });
  }
  // A football left by a leg.
  m.sphere(0.014, { c: 'chalk', seg: 7, rings: 4, at: [0.25, -0.12, MAT_Z + 0.014] });
  return m;
}

function slide() {
  const m = new Mesh();
  const PX = -0.125, HX = 0.044, HY = 0.046, DECK = 0.16, RAIL = 0.25;
  pad(m, 0.86, 0.32, MAT_Z, SURFACING);
  m.group({ at: [0.03, 0, 0] }, () => {
    // The tower: four posts, a boarded deck, infill panels and a top rail on each side, a bar over the chute.
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) m.rod([PX + sx * HX, sy * HY, 0.02], [PX + sx * HX, sy * HY, RAIL + 0.004], 0.0042, { c: FRAME, sides: 5, smooth: 'all' });
    m.box(2 * HX + 0.01, 2 * HY + 0.01, 0.005, { c: 'planks', tint: '#b59a72', uv: { scale: 0.3 }, at: [PX, 0, DECK - 0.005] });
    for (const sy of [-1, 1]) {
      m.box(2 * HX, 0.004, 0.06, { c: 'doorRed', at: [PX, sy * HY, DECK + 0.012] });
      m.rod([PX - HX, sy * HY, RAIL], [PX + HX, sy * HY, RAIL], 0.003, { c: FRAME, sides: 4 });
    }
    m.rod([PX + HX, -HY, RAIL], [PX + HX, HY, RAIL], 0.003, { c: FRAME, sides: 4 });
    // The ladder: two stringers, five treads and a handrail each side.
    const L0 = [-0.33, 0.022], L1 = [PX - HX - 0.004, DECK - 0.003], LY = 0.038;
    for (const sy of [-1, 1]) {
      m.bar([L0[0], sy * LY, L0[1]], [L1[0], sy * LY, L1[1]], 0.004, { c: FRAME, d: 0.011 });
      m.pipe([[L0[0] + 0.014, sy * LY, L0[1] + 0.018], [L0[0] + 0.01, sy * LY, L0[1] + 0.074], [PX - HX, sy * LY, DECK + 0.078]], 0.0028, { c: FRAME, sides: 4 });
    }
    for (let i = 0; i < 5; i++) {
      const t = (i + 0.7) / 5.4;
      m.box(0.016, 2 * LY - 0.004, 0.003, { c: 'metalMid', at: [L0[0] + (L1[0] - L0[0]) * t, 0, L0[1] + (L1[1] - L0[1]) * t] });
    }
    // The chute: a stainless U section that starts flush at the edge of the deck, is carried down a curve and
    // levels out at the bottom.
    const path = [[PX + HX + 0.005, DECK], [-0.058, 0.158], [-0.022, 0.14], [0.05, 0.093], [0.11, 0.066], [0.18, 0.055], [0.27, 0.053]];
    const sec = [[-0.034, -0.004], [0.034, -0.004], [0.034, 0.017], [0.029, 0.017], [0.029, 0], [-0.029, 0], [-0.029, 0.017], [-0.034, 0.017]];
    const last = path.length - 1;
    const tan = path.map((_, i) => {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(last, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    });
    const P = (i, j) => [path[i][0], sec[j][0], path[i][1] + sec[j][1]];
    const steel = { c: 'metal', tint: '#cfd4da', uv: { rot: 90 }, gz: [0.04, 0.2], g: [0.5, 1] };
    for (let i = 0; i < last; i++) {
      for (let j = 0; j < sec.length; j++) {
        const k = (j + 1) % sec.length;
        const ey = sec[k][0] - sec[j][0], ez = sec[k][1] - sec[j][1], l = Math.hypot(ey, ez);
        const N = (s) => V.norm([(-tan[s][1] * -ey) / l, ez / l, (tan[s][0] * -ey) / l]);
        m.poly([P(i, j), P(i, k), P(i + 1, k), P(i + 1, j)], { ...steel, n: [N(i), N(i), N(i + 1), N(i + 1)] });
      }
    }
    for (const q of [[0, 1, 4, 5], [1, 2, 3, 4], [5, 6, 7, 0]]) m.poly(q.map((j) => P(last, j)), steel);
    for (const q of [[4, 3, 2, 1], [0, 7, 6, 5]]) m.poly(q.map((j) => P(0, j)), steel);
    // Trestles under the chute.
    for (const [x, z] of [[0.08, 0.074], [0.24, 0.05]]) {
      for (const sy of [-1, 1]) m.rod([x, sy * 0.03, 0.02], [x, sy * 0.03, z], 0.0034, { c: FRAME, sides: 4 });
      m.rod([x, -0.03, z - 0.004], [x, 0.03, z - 0.004], 0.003, { c: FRAME, sides: 3 });
    }
  });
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
    notes: 'A blue steel A-frame swing set along x, 2.3 m tall: two black belt seats on chains (one caught mid-swing), braced end frames on foot plates, rubber safety surfacing inside a concrete edging, a football left by a leg.',
    build: swing,
  },
  {
    id: 'slide',
    title: 'Slide',
    category: 'garden',
    replaces: ['slide'],
    footprint: [2, 1],
    order: 51,
    notes: 'A playground slide along x: a ladder with handrails up to a boarded tower with red infill panels and top rails, a stainless-steel chute on two trestles, all on rubber safety surfacing inside a concrete edging.',
    build: slide,
  },
];
