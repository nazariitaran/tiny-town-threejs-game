import { Mesh, V, rng } from 'kit/mesh.js';
import { tube, spray, mix, rad } from 'models/trees/_lib.js';

const LIGHT = '#dbe8d8', DARK = '#6f8c80';
const BODY_LIGHT = '#486a5a', BODY_DARK = '#2c463c';
const REACH = 0.244;

/**
 * One whorl of boughs: a ragged skirt of dense foliage (`n` boughs with gaps between them) that leaves the
 * trunk at z + h, bellies out and hangs to z − droop at the tips, with a needle spray lying along every
 * bough and reaching past its tip.
 */
function whorl(m, { z, h, r, rTop, n, droop, phase, seed, lit, lift, belly }) {
  const rand = rng(seed);
  const k = n * 2;
  const rings = [[], [], []];
  for (let i = 0; i < k; i++) {
    const a = ((i + (i % 2 ? 0 : rand.range(-0.22, 0.22))) / k) * Math.PI * 2 + phase;
    const d = [Math.cos(a), Math.sin(a)];
    const tip = i % 2 === 0;
    const rr = tip ? r * rand.range(0.8, 1.0) : r * rand.range(0.42, 0.56);
    const zz = tip ? z - droop * rand.range(0.5, 1.1) : z + h * 0.3;
    const rm = rTop + (rr - rTop) * (tip ? 0.56 : 0.6);
    rings[0].push({ p: [d[0] * rr, d[1] * rr, zz], d, tip });
    rings[1].push({ p: [d[0] * rm, d[1] * rm, z + h * (tip ? 0.52 : 0.6)], d });
    rings[2].push({ p: [d[0] * rTop, d[1] * rTop, z + h], d });
  }
  const slope = (a, b) => {
    const dr = Math.hypot(b.p[0], b.p[1]) - Math.hypot(a.p[0], a.p[1]), dz = b.p[2] - a.p[2];
    const l = Math.hypot(dr, dz) || 1;
    return [dz / l, -dr / l];
  };
  const normal = (ring, i) => {
    const v = rings[ring][i];
    const lo = slope(rings[Math.max(0, ring - 1)][i], rings[Math.max(1, ring)][i]);
    const hi = slope(rings[Math.min(1, ring)][i], rings[Math.min(2, ring + 1)][i]);
    const nr = lo[0] + hi[0], nz = lo[1] + hi[1];
    const l = Math.hypot(nr, nz) || 1;
    return [(v.d[0] * nr) / l, (v.d[1] * nr) / l, nz / l];
  };
  const quad = (lo, hi, i, j, shade) => {
    m.poly([rings[lo][i].p, rings[lo][j].p, rings[hi][j].p, rings[hi][i].p], { c: 'leaves', tint: mix(BODY_DARK, BODY_LIGHT, lit * shade), uv: { scale: 0.26 }, g: 1, n: [normal(lo, i), normal(lo, j), normal(hi, j), normal(hi, i)] });
  };
  for (let i = 0; i < k; i++) {
    const j = (i + 1) % k;
    if (belly) {
      quad(0, 1, i, j, 1);
      quad(1, 2, i, j, 0.5);
    } else quad(0, 2, i, j, 0.8);
  }
  for (let i = 0; i < k; i++) {
    const rimP = rings[0][i].p, midP = rings[1][i].p, d = rings[0][i].d;
    const rr = Math.hypot(rimP[0], rimP[1]), side = [-d[1], d[0], 0];
    const tint = mix(DARK, LIGHT, Math.min(1, lit + rand.range(-0.1, 0.25)));
    const n = V.norm([d[0] * 0.7, d[1] * 0.7, 0.72]);
    // Left to right as seen from above, so the spray's face is its upper side.
    const row = (p, hw) => [V.add(p, V.mul(side, hw)), V.sub(p, V.mul(side, hw))];
    if (rings[0][i].tip) {
      // Along the bough and past its tip.
      const hw = Math.max(0.05, rr * 0.5) * rand.range(0.9, 1.1);
      const out = Math.min(rr * 1.24, Math.sqrt(REACH * REACH - hw * hw * 0.81));
      const spine = [
        [midP[0] * 0.8, midP[1] * 0.8, midP[2] + 0.02],
        [d[0] * rr * 0.86, d[1] * rr * 0.86, rimP[2] + (midP[2] - rimP[2]) * 0.2 + 0.016],
        [d[0] * out, d[1] * out, rimP[2] + droop * lift],
      ];
      spray(m, spine.map((p, q) => row(p, hw * [0.7, 1, 0.9][q])), { cell: 2, tint, n });
    } else {
      // A shorter spray over the gap between two boughs, higher up the skirt.
      const top = rings[2][i].p;
      const hw = Math.max(0.045, rr * 0.62) * rand.range(0.9, 1.1);
      const out = Math.min(rr * 1.3, Math.sqrt(REACH * REACH - hw * hw));
      spray(m, [row([top[0] + d[0] * 0.01, top[1] + d[1] * 0.01, top[2] - h * 0.12], hw * 0.6), row([d[0] * out, d[1] * out, rimP[2] - h * 0.06], hw)], { cell: 2, tint, n });
    }
  }
}

function pine() {
  const m = new Mesh();
  const H = 1.8;
  // A straight trunk, bare for the first metre and a half, over a mat of fallen needles.
  tube(m, [[0, 0, 0], [0, 0, 0.05], [0, 0, 0.5], [0, 0, 1.2]], [0.06, 0.042, 0.034, 0.016], { sides: 7, tint: '#c9b8a6', cap: false });
  const mat = Array.from({ length: 11 }, (_, i) => {
    const a = (i / 11) * Math.PI * 2, r = 0.135 + 0.02 * Math.sin(i * 2.3) * Math.cos(i * 0.9);
    return [Math.cos(a) * r, Math.sin(a) * r * 0.92];
  });
  mat.forEach(([x, y], i) => {
    const [x1, y1] = mat[(i + 1) % mat.length], k = 0.45;
    m.poly([[x * k, y * k, 0.027], [x, y, 0.027], [x1, y1, 0.027], [x1 * k, y1 * k, 0.027]], { c: 'soil', tint: '#75624e', g: 1 });
    m.tri([0, 0, 0.027], [x * k, y * k, 0.027], [x1 * k, y1 * k, 0.027], { c: 'soil', tint: '#75624e', g: 1 });
  });

  const N = 10, z0 = 0.27, z1 = 1.55;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const z = z0 + (z1 - z0) * t ** 0.94;
    const r = 0.185 * (1 - t) ** 0.72 + 0.03;
    whorl(m, { z, h: 0.27 - 0.08 * t, r, rTop: 0.03 - 0.02 * t, n: Math.round(7 - 2.4 * t), droop: r * (0.42 - 0.3 * t), phase: i * 2.3, seed: 40 + i * 7, lit: 0.2 + 0.7 * t, lift: 0.5 * t, belly: i < 5 });
  }
  // The leader: a slim spire and two crossed upright sprays.
  m.cone(0.022, 0.2, { c: 'leaves', tint: BODY_LIGHT, sides: 5, smooth: 'all', at: [0, 0, H - 0.24], uv: { scale: 0.42 } });
  for (const a of [25, 115]) {
    const d = [Math.cos(rad(a)), Math.sin(rad(a)), 0];
    const P = (s, zz) => [d[0] * s * 0.065, d[1] * s * 0.065, zz];
    spray(m, [[P(-1, H - 0.19), P(1, H - 0.19)], [P(-1, H), P(1, H)]], { cell: 2, tint: mix(DARK, LIGHT, 1), n: [0, 0, 1] });
  }
  return m;
}

/** The spruce of the background ring: six whorls instead of ten, without the needle mat. */
function pineFar() {
  const m = new Mesh();
  const H = 1.8;
  tube(m, [[0, 0, 0], [0, 0, 1.0]], [0.045, 0.02], { sides: 5, tint: '#c9b8a6', cap: false });
  const N = 6, z0 = 0.27, z1 = 1.5;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const r = 0.19 * (1 - t) ** 0.72 + 0.035;
    whorl(m, { z: z0 + (z1 - z0) * t ** 0.94, h: 0.38 - 0.1 * t, r, rTop: 0.03 - 0.02 * t, n: Math.round(5 - 1.4 * t), droop: r * (0.42 - 0.3 * t), phase: i * 2.3, seed: 40 + i * 7, lit: 0.2 + 0.7 * t, lift: 0.5 * t, belly: false });
  }
  m.cone(0.024, 0.24, { c: 'leaves', tint: BODY_LIGHT, sides: 4, smooth: 'all', at: [0, 0, H - 0.24], uv: { scale: 0.42 } });
  return m;
}

export const models = [
  { id: 'pine-far', title: 'Pine, far', category: 'trees', replaces: [], footprint: [1, 1], order: 21, notes: 'The spruce of the background ring: the same outline in six whorls, about a third of the triangles.', build: pineFar },
  {
    id: 'pine',
    title: 'Pine',
    category: 'trees',
    replaces: ['pine'],
    footprint: [1, 1],
    order: 20,
    notes: 'A tall spruce: a straight bark trunk, ten whorls of downswept boughs carrying needle sprays, narrowing to a leader, over a mat of fallen needles. Authored at its full 1.8 height, so it needs no vertical stretch in the game.',
    build: pine,
  },
];
