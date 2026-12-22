import { Mesh, V, hash, rng } from 'kit/mesh.js';
import { face, TAU } from 'models/pond/_lib.js';

// The pads lie a hair above the model's base, which the game sets just above the water.
const SURF = 0.003;
const SLIT = 0.085; // half angle of a pad's slit, radians
// [light sector, dark sector]: the two tones that suggest the veins.
const GREENS = [['#b9ae98', '#a89d88'], ['#aeaa92', '#9d9980'], ['#beb292', '#ada182']];
const BRONZE = ['#cf9c7c', '#bd8a6c'];

/**
 * A water-lily pad: a thin, slightly cupped disc slit to the heart towards `turn` (degrees), paler at the
 * heart, its sectors in two tones. o.curl: [where along the rim 0..1, how high] lifts a fold of the edge.
 */
function pad(m, x, y, r, turn, o = {}) {
  const sides = o.sides || (r > 0.03 ? 10 : r > 0.022 ? 9 : 7);
  const seed = o.seed || 1;
  const a0 = (turn * Math.PI) / 180;
  const cup = 0.0026 * (r / 0.03);
  const tones = o.tones || GREENS[0];
  const rim = Array.from({ length: sides + 1 }, (_, k) => {
    const u = k / sides, a = a0 + SLIT + u * (TAU - 2 * SLIT);
    const wobble = 1 + 0.05 * (hash(k + 1, seed * 5.3, 2) * 2 - 1);
    let rr = r * wobble, z = SURF + cup * (0.75 + 0.5 * hash(k + 1, seed * 3.1, 7));
    if (o.curl) {
      const near = Math.max(0, 1 - Math.abs(u - o.curl[0]) / 0.16);
      rr *= 1 - 0.2 * near;
      z += o.curl[1] * near;
    }
    return [x + Math.cos(a) * rr, y + Math.sin(a) * rr, z];
  });
  const heart = [x - Math.cos(a0) * r * 0.04, y - Math.sin(a0) * r * 0.04, SURF];
  const outline = [[x + Math.cos(a0) * r * 0.16, y + Math.sin(a0) * r * 0.16, SURF + cup * 0.2], ...rim];
  const soft = (p) => V.norm([(x - p[0]) / r * 0.22, (y - p[1]) / r * 0.22, 1]);
  for (let k = 0; k < outline.length; k++) {
    const a = outline[k], b = outline[(k + 1) % outline.length];
    face(m, [heart, a, b], { c: 'lilyPad', tint: tones[k % 2], g: [1, 0.25], gz: [SURF, SURF + cup] }, [[0, 0, 1], soft(a), soft(b)]);
  }
}

// A petal: a kite from the flower's heart out to its pointed tip, cupped along the midrib.
function petal(m, x, y, dir, o) {
  const a = (dir * Math.PI) / 180;
  const at = (r, side, z) => [x + Math.cos(a) * r - Math.sin(a) * side, y + Math.sin(a) * r + Math.cos(a) * side, z];
  const base = at(o.r0, 0, o.z0), tip = at(o.r1, 0, o.z1);
  const mid = o.r0 + (o.r1 - o.r0) * 0.45, zm = o.z0 + (o.z1 - o.z0) * 0.55 + o.w * 0.4;
  const left = at(mid, o.w, zm), right = at(mid, -o.w, zm);
  const opt = { c: 'flowerWhite', tint: o.tint, g: o.g || [0.2, 1], gz: [o.z0, o.z1] };
  for (const tri of [[base, right, tip], [base, tip, left]]) {
    let n = V.norm(V.cross(V.sub(tri[1], tri[0]), V.sub(tri[2], tri[0])));
    if (n[2] < 0) n = V.mul(n, -1);
    const soft = V.norm(V.add(n, [0, 0, 0.6]));
    face(m, tri, opt, [soft, soft, soft]);
  }
}

// An open water lily on the water at [x, y]: three whorls of pointed petals, each steeper and shorter than
// the last, round a boss of yellow stamens. r: the reach of the outer petals.
function lily(m, x, y, r, turn = 0) {
  const z = SURF;
  const k = r / 0.022;
  for (let i = 0; i < 8; i++) petal(m, x, y, turn + i * 45, { r0: 0.003 * k, r1: r, w: 0.0046 * k, z0: z, z1: z + 0.0055 * k, g: [0.35, 1] });
  for (let i = 0; i < 7; i++) petal(m, x, y, turn + i * (360 / 7) + 20, { r0: 0.0025 * k, r1: r * 0.76, w: 0.004 * k, z0: z + 0.002 * k, z1: z + 0.0115 * k, g: [0.5, 1] });
  for (let i = 0; i < 5; i++) petal(m, x, y, turn + i * 72 + 8, { r0: 0.002 * k, r1: r * 0.44, w: 0.0032 * k, z0: z + 0.004 * k, z1: z + 0.015 * k, tint: '#fff6dc', g: [0.6, 1] });
  m.cone(0.0042 * k, 0.0075 * k, { c: 'flowerCentre', sides: 5, smooth: 'all', at: [x, y, z + 0.0045 * k] });
}

// A closed bud standing just clear of the water on its stalk: green sepals, the white tip showing.
function bud(m, x, y, lean, turn, k = 1) {
  m.group({ at: [x, y, 0], rz: turn, ry: lean }, () => {
    m.cyl(0.0016, 0.008, { c: 'stem', tint: '#b9c7a0', sides: 3, capTop: false, capBottom: false });
    m.lathe([[0.003 * k, 0.007], [0.006 * k, 0.012], [0.0055 * k, 0.018]], { c: 'stem', tint: '#aebf93', sides: 5, smooth: 'all', capTop: false, capBottom: false, g: [0.2, 1] });
    m.lathe([[0.0055 * k, 0.018], [0.0036 * k, 0.0235], [0, 0.028]], { c: 'flowerWhite', tint: '#fbeef0', sides: 5, smooth: 'all', g: [0.5, 1] });
  });
}

/**
 * Scatters pads that do not touch: a tight raft packed round `centre`, then `loose` stragglers further out.
 * radii: biggest first; reach: [rx, ry] of the patch; keep: [[x, y, r], ...] spots to leave clear (flowers, buds).
 */
function patch(m, { seed, radii, centre = [0, 0], reach = [0.19, 0.19], loose = 2, keep = [], bronze = [], curls = {} }) {
  const rand = rng(seed);
  const placed = keep.map(([x, y, r]) => [x, y, r]);
  radii.forEach((r, i) => {
    const straggler = i >= radii.length - loose;
    let best = null;
    for (let attempt = 0; attempt < 240; attempt++) {
      const a = rand() * TAU, d = Math.sqrt(rand());
      const x = centre[0] + Math.cos(a) * d * reach[0], y = centre[1] + Math.sin(a) * d * reach[1];
      if (Math.abs(x) + r > 0.215 || Math.abs(y) + r > 0.215) continue;
      if (placed.some(([px, py, pr]) => Math.hypot(px - x, py - y) < pr + r + 0.0035)) continue;
      const score = straggler ? -Math.min(...placed.map(([px, py, pr]) => Math.hypot(px - x, py - y) - pr - r)) : d;
      if (!best || score < best[2]) best = [x, y, score];
      if (straggler && attempt > 40) break;
    }
    if (!best) return;
    placed.push([best[0], best[1], r]);
    pad(m, best[0], best[1], r, rand() * 360, { seed: seed * 17 + i, tones: bronze.includes(i) ? BRONZE : GREENS[i % GREENS.length], curl: curls[i] });
  });
}

function padsA() {
  const m = new Mesh();
  patch(m, { seed: 3, radii: [0.037, 0.034, 0.032, 0.03, 0.028, 0.026, 0.025, 0.023, 0.021, 0.019, 0.018, 0.016], centre: [-0.02, 0.01], bronze: [9], curls: { 1: [0.3, 0.004], 5: [0.7, 0.0035] } });
  return m;
}

function padsB() {
  const m = new Mesh();
  const buds = [[0.03, 0.02, 0.012], [-0.06, -0.05, 0.01]];
  patch(m, { seed: 7, radii: [0.031, 0.029, 0.027, 0.026, 0.024, 0.023, 0.022, 0.021, 0.02, 0.019, 0.018, 0.017, 0.016, 0.015, 0.014], centre: [0.01, 0], loose: 3, keep: buds, bronze: [9, 13], curls: { 3: [0.55, 0.004] } });
  bud(m, buds[0][0], buds[0][1], 12, 40);
  bud(m, buds[1][0], buds[1][1], -9, 200, 0.8);
  return m;
}

function padsC() {
  const m = new Mesh();
  const flowers = [[0.02, -0.015, 0.024], [-0.085, 0.07, 0.013]];
  patch(m, { seed: 12, radii: [0.036, 0.033, 0.031, 0.029, 0.027, 0.025, 0.023, 0.021, 0.019, 0.017, 0.015], centre: [0.01, 0], keep: flowers, bronze: [8], curls: { 2: [0.4, 0.004] } });
  lily(m, flowers[0][0], flowers[0][1], 0.022, 10);
  bud(m, flowers[1][0], flowers[1][1], 10, 120);
  return m;
}

const common = { category: 'pond', footprint: [1, 1], ground: false };

export const models = [
  {
    ...common,
    id: 'lily-pads-a',
    title: 'Lily pads',
    replaces: ['lily-pads-a'],
    order: 60,
    notes: 'A raft of twelve water-lily pads at true size, none touching: thin cupped discs slit to the heart, paler at the heart, their sectors in two greens for the veins; one young bronze pad and two with a curled edge. Floats: the pads lie 0.003 above the base.',
    build: padsA,
  },
  {
    ...common,
    id: 'lily-pads-b',
    title: 'Lily pads, in bud',
    replaces: ['lily-pads-b'],
    order: 61,
    notes: 'Fifteen smaller pads with two closed buds standing clear of the water on their stalks.',
    build: padsB,
  },
  {
    ...common,
    id: 'lily-pads-c',
    title: 'Lily pads, in flower',
    replaces: ['lily-pads-c'],
    order: 62,
    notes: 'Eleven pads with an open white water lily between them (three whorls of pointed petals round yellow stamens) and a bud coming up beside it.',
    build: padsC,
  },
];
