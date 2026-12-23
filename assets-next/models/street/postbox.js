import { Mesh } from 'kit/mesh.js';
import { tuft } from 'models/street/_lib.js';
import { CYPHERS } from 'models/street/cyphers.gen.js';

/** Where the cypher sits on the pillar: its middle's height, and the box it fits in, laid round the pillar. */
const CYPHER = { z: 0.0855, w: 0.043, h: 0.046, relief: 0.004 };

/** The part of a polygon of [u, v] points on one side of u = at. */
function clip(points, at, side) {
  const out = [];
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length], a = (p[0] - at) * side, b = (q[0] - at) * side;
    if (a >= 0) out.push(p);
    if (a * b < 0) out.push([at, p[1] + ((q[1] - p[1]) * a) / (a - b)]);
  });
  return out;
}

/** The share of the way from a to b that lies between lo and hi, [from, to], or null. */
function within(a, b, lo, hi) {
  if (Math.abs(b - a) < 1e-9) return a >= lo && a < hi ? [0, 1] : null;
  const s = [(lo - a) / (b - a), (hi - a) / (b - a)].sort((x, y) => x - y);
  const from = Math.max(0, s[0]), to = Math.min(1, s[1]);
  return to - from > 1e-6 ? [from, to] : null;
}

/** A royal cypher in raised iron, folded round the flats of an n-sided pillar whose flats lie `face` from its axis. */
function cypher(m, id, n, face) {
  const { points, tris } = CYPHERS[id];
  const span = (k) => 2 * Math.max(...points.map((p) => Math.abs(p[k])));
  const size = Math.min(CYPHER.w / span(0), CYPHER.h / span(1));
  const at = points.map(([u, v]) => [u * size, v * size]);
  const flat = 2 * face * Math.tan(Math.PI / n), o = { c: 'postRelief' };
  const flats = Array.from({ length: 5 }, (_, i) => i - 2);
  // The relief's face is a little wider than the flat under it, so that it closes at the folds.
  const back = -face + 0.001, front = -face - CYPHER.relief, spread = -front / face;
  const once = new Map();
  for (const t of tris) {
    for (const k of flats) {
      const piece = clip(clip(t.map((i) => at[i]), (k - 0.5) * flat, 1), (k + 0.5) * flat, -1);
      if (piece.length > 2) m.group({ rz: (k * 360) / n }, () => m.poly(piece.map(([u, v]) => [(u - k * flat) * spread, front, CYPHER.z + v]), { ...o, g: 1 }));
    }
    t.forEach((a, i) => {
      const b = t[(i + 1) % 3];
      if (!once.delete(`${b},${a}`)) once.set(`${a},${b}`, [a, b]);
    });
  }
  // The outline's edges are those only one triangle has; the cypher lies to their left.
  for (const ends of once.values()) {
    const [p, q] = ends.map((i) => at[i]);
    for (const k of flats) {
      const share = within(p[0], q[0], (k - 0.5) * flat, (k + 0.5) * flat);
      if (!share) continue;
      const [e, f] = share.map((t) => [p[0] + (q[0] - p[0]) * t - k * flat, CYPHER.z + p[1] + (q[1] - p[1]) * t]);
      m.group({ rz: (k * 360) / n }, () => m.quad([e[0], back, e[1]], [f[0], back, f[1]], [f[0] * spread, front, f[1]], [e[0] * spread, front, e[1]], { ...o, g: 0 }));
    }
  }
}

function postbox(id) {
  const m = new Mesh();
  // A 16-sided pillar with a flat on the front (−y), 1.6 m tall and 0.46 m across.
  const N = 16, R = 0.029, FACE = R * Math.cos(Math.PI / N);
  const red = { c: 'postRed', sides: N };
  m.lathe([[0.032, 0], [0.032, 0.046], [0.0295, 0.05]], { c: 'postBlack', sides: N, capBottom: false, capTop: false });
  m.lathe([[R, 0.05], [R, 0.163]], { ...red, capBottom: false, capTop: false });
  // Cap: a moulded rim, then a shallow dome with a small boss.
  m.lathe([[R, 0.163], [0.0335, 0.167], [0.0335, 0.175], [0.031, 0.178]], { ...red, capBottom: false, capTop: false });
  m.lathe([[0.031, 0.178], [0.025, 0.19], [0.013, 0.1975], [0, 0.2]], { ...red, smooth: 'all', capBottom: false });

  // Front: a hooded posting slot and the white collection plate. The royal cypher goes below.
  m.group({ at: [0, -FACE, 0] }, () => {
    m.box(0.03, 0.007, 0.004, { c: 'postRed', at: [0, -0.002, 0.1565], g: [0.6, 1] });
    m.panel(0.024, 0.006, { c: 'black', at: [0, -0.004, 0.15] });
    m.box(0.02, 0.0045, 0.021, { c: 'plate', at: [0, -0.00225, 0.119] });
    for (const z of [0.1335, 0.129, 0.1245]) m.panel(0.014, 0.0016, { c: 'postBlack', at: [0, -0.0085, z] });
  });

  cypher(m, id, N, FACE);

  // Grass growing against the base at the back.
  tuft(m, { at: [0.012, 0.035, 0.018], n: 4, h: 0.026, r: 0.004, seed: 3 });
  tuft(m, { at: [-0.014, 0.032, 0.018], n: 3, h: 0.02, r: 0.003, seed: 7, c: 'grassDry' });
  return m;
}

/** In the order of ObjectDef.variantWeights: the catalog id, the cypher and whose it is. */
const REIGNS = [
  ['postbox', 'eiir', 'Elizabeth II'], ['postbox-vr', 'vr', 'Victoria'], ['postbox-evii', 'evii', 'Edward VII'], ['postbox-gr', 'gr', 'George V'],
  ['postbox-eviii', 'eviii', 'Edward VIII'], ['postbox-gvir', 'gvir', 'George VI'], ['postbox-ciiir', 'ciiir', 'Charles III'],
];

export const models = REIGNS.map(([id, reign, name], i) => ({
  id,
  title: `Postbox (${name})`,
  category: 'street',
  replaces: [id],
  footprint: [1, 1],
  order: 40 + i / 10,
  notes: `A British pillar box at true size (1.6 m tall, 0.46 m across): a red 16-sided pillar on a black base, a moulded cap with a shallow dome, a hooded posting slot and a white collection plate on the front (−y), and below it the cypher of ${name} in raised iron, folded round the pillar.`,
  build: () => postbox(reign),
}));
