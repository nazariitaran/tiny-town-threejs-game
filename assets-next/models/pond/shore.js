import { Mesh, V } from 'kit/mesh.js';
import { face, stone, ribbon, sliver, shade } from 'models/pond/_lib.js';

// A shore piece is the north-west quarter of a pond cell: x and y from −HALF to HALF, land to the north (+y)
// for an edge, to the north and west for an outer corner, at the north-west corner point for the inner notch.
const QUARTER = 0.25;
const HALF = QUARTER / 2;
const TOP = 0.02;
// The bank's section from the land boundary into the pond, as [distance, height]; every piece meets its
// neighbours with exactly this. The first point is the lip, where the flat top ends.
const SECTION = [[0.026, TOP], [0.046, 0.012], [0.066, 0]];
const LIP = SECTION[0][0];

// Bank textures repeat every 0.25 (sand) and 0.0625 (pebbles), so they run on across neighbouring pieces.
const SAND = { c: 'sand', uv: { scale: 0.5 } };
const PEBBLES = { c: 'cobble', uv: { scale: 0.0625 / 0.3 } };
const DRY = { ...SAND, tint: '#d9d1bd', g: shade(0.88, 1) };
const WET = { ...SAND, tint: '#a59b86', g: shade(0.66, 1) };
const BEACH = { ...SAND, tint: '#ece6d6', g: 1 };
const SHINGLE = [{ ...PEBBLES, tint: '#e9e2d3', g: shade(0.9, 1) }, { ...PEBBLES, tint: '#b9b1a1', g: shade(0.7, 1) }];
const BANDS = [DRY, WET];
// The game's water sheet lies at 0.008 and hides what is under it.
const WATER = 0.008;

// Pond-ward unit normals of a lip's segments; `first` is the offset on the first seam.
function pondward(lip, first) {
  const normals = [];
  for (let i = 0; i < lip.length - 1; i++) {
    const a = lip[i], b = lip[i + 1];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    normals.push([(b[1] - a[1]) / l, -(b[0] - a[0]) / l]);
  }
  if (normals[0][0] * first[0] + normals[0][1] * first[1] < 0) for (const n of normals) n.forEach((v, k) => (n[k] = -v));
  return normals;
}

// The height of what covers a plan point: the flat top, the bank or the water.
function coverAt(lip, first) {
  const normals = pondward(lip, first);
  return (x, y) => {
    let best = Infinity, d = 0;
    for (let i = 0; i < lip.length - 1; i++) {
      const a = lip[i], b = lip[i + 1];
      const ex = b[0] - a[0], ey = b[1] - a[1];
      const t = Math.min(1, Math.max(0, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey)));
      const dx = x - a[0] - ex * t, dy = y - a[1] - ey * t;
      const dist = Math.hypot(dx, dy);
      if (dist < best) {
        best = dist;
        d = dx * normals[i][0] + dy * normals[i][1] < 0 ? -dist : dist;
      }
    }
    if (d <= 0) return TOP;
    let z = 0;
    for (let i = 0; i < SECTION.length - 1; i++) {
      const [d0, z0] = SECTION[i], [d1, z1] = SECTION[i + 1];
      if (LIP + d <= d1) {
        z = z0 + ((z1 - z0) * (LIP + d - d0)) / (d1 - d0);
        break;
      }
    }
    return Math.max(z, WATER);
  };
}

// Builds things on a piece and drops the faces of them that end up wholly under the bank or the water.
function dress(m, fn) {
  const from = m.polys.length;
  fn();
  for (const f of m.polys.slice(from)) for (const p of f.p) p[2] = Math.max(p[2], 0);
  const hidden = (p) => p[2] < m.cover(p[0], p[1]) - 0.0004;
  m.polys = m.polys.filter((f, i) => i < from || !f.p.every(hidden));
  return m;
}

// The slope runs square to the lip; first / last are the unit offsets on the two seams, which keeps the
// section there exact. cover(k): where shingle lies on lip segment k, as [upper band, lower band], each
// 'full', 'in' (a wedge widening along the lip), 'out' (narrowing) or null for plain sand.
function slope(m, lip, first, last, cover = () => null) {
  const normals = pondward(lip, first);
  m.cover = coverAt(lip, first);
  const mitres = [first];
  for (let i = 0; i < normals.length - 1; i++) {
    const mx = normals[i][0] + normals[i + 1][0], my = normals[i][1] + normals[i + 1][1];
    const k = 1 / (mx * normals[i][0] + my * normals[i][1]);
    mitres.push([mx * k, my * k]);
  }
  mitres.push(last);
  const falls = SECTION.slice(1).map(([d, z], i) => (SECTION[i][1] - z) / (d - SECTION[i][0]));
  // Soft from the flat top over both bands; normals that differ from the faces' own also make the kit
  // project the texture straight down, the same on every piece.
  const rowFall = [falls[0] * 0.5, (falls[0] + falls[1]) / 2, falls[1]];
  const rows = SECTION.map(([d, z], r) => ({
    p: lip.map((p, i) => [p[0] + mitres[i][0] * (d - LIP), p[1] + mitres[i][1] * (d - LIP), z]),
    n: mitres.map((q) => {
      const l = Math.hypot(q[0], q[1]);
      return V.norm([(q[0] / l) * rowFall[r], (q[1] / l) * rowFall[r], 1]);
    }),
  }));
  for (let b = 0; b < BANDS.length; b++) {
    const hi = rows[b], lo = rows[b + 1];
    const o = (surface) => ({ ...surface, gz: [SECTION[b + 1][1], SECTION[b][1]] });
    for (let k = 0; k < lip.length - 1; k++) {
      const P = [hi.p[k], hi.p[k + 1], lo.p[k + 1], lo.p[k]], N = [hi.n[k], hi.n[k + 1], lo.n[k + 1], lo.n[k]];
      const tri = (ids, surface) => face(m, ids.map((i) => P[i]), o(surface), ids.map((i) => N[i]));
      const how = (cover(k) || [])[b];
      if (how === 'in') {
        tri([0, 1, 3], BANDS[b]);
        tri([1, 2, 3], SHINGLE[b]);
      } else if (how === 'out') {
        tri([0, 2, 3], SHINGLE[b]);
        tri([0, 1, 2], BANDS[b]);
      } else tri([0, 1, 2, 3], how === 'full' ? SHINGLE[b] : BANDS[b]);
    }
  }
}

const flat = (m, outline, c) => m.extrude(outline, TOP, { c, walls: false, capBottom: false });

function landWall(m, a, b, out, grass) {
  face(m, [[a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], TOP], [a[0], a[1], TOP]], { c: grass }, null, [out[0], out[1], 0]);
}

/** A bank along the north side. shape: [along 0..1, the lip's distance from the land boundary]. */
function edge(grass, shape = [[0, LIP], [1, LIP]], cover = undefined) {
  const m = new Mesh();
  const lip = shape.map(([u, d]) => [-HALF + u * QUARTER, HALF - d]);
  flat(m, [[HALF, HALF], [-HALF, HALF], ...lip], grass);
  slope(m, lip, [0, -1], [0, -1], cover);
  landWall(m, [-HALF, HALF], [HALF, HALF], [0, 1], grass);
  return m;
}

// A corner's lip from the east seam to the south seam: a quarter circle round the cell centre, pulled
// towards it by cut · sin(2a)^power (nothing at the seams, most on the diagonal).
function arc(steps, cut = 0, power = 1) {
  return Array.from({ length: steps + 1 }, (_, k) => {
    const a = (k / steps) * (Math.PI / 2);
    const r = QUARTER - LIP - cut * Math.max(0, Math.sin(2 * a)) ** power;
    return [HALF - Math.sin(a) * r, -HALF + Math.cos(a) * r];
  });
}

/** A convex corner, land north and west. beach: { cut, power } stops the grass early and leaves a flat crescent of sand. */
function outer(grass, { steps = 8, cut = 0, power = 1, beach = null, cover = undefined } = {}) {
  const m = new Mesh();
  const lip = arc(steps, cut, power);
  const green = beach ? arc(steps, beach.cut, beach.power) : lip;
  flat(m, [[HALF, HALF], ...green, [-HALF, -HALF], [-HALF, HALF]], grass);
  if (beach) {
    for (let k = 0; k < steps; k++) {
      const quad = [green[k], green[k + 1], lip[k + 1], lip[k]].map((p) => [p[0], p[1], TOP]);
      face(m, quad, BEACH);
    }
  }
  slope(m, lip, [0, -1], [1, 0], cover);
  landWall(m, [-HALF, HALF], [HALF, HALF], [0, 1], grass);
  landWall(m, [-HALF, -HALF], [-HALF, HALF], [-1, 0], grass);
  return m;
}

/** The concave notch: land only at the north-west corner point, the bank rounding it. */
function inner(grass) {
  const m = new Mesh();
  const steps = 5;
  const lip = Array.from({ length: steps + 1 }, (_, k) => {
    const a = (k / steps) * (Math.PI / 2);
    return [-HALF + Math.sin(a) * LIP, HALF - Math.cos(a) * LIP];
  });
  flat(m, [[-HALF, HALF], ...lip], grass);
  slope(m, lip, [0, -1], [1, 0]);
  return m;
}

const BLADES = [{ c: 'reedDark', tint: '#c3cfa6' }, { c: 'reed', tint: '#b4bf90' }, { c: 'grassDry', tint: '#c9c79c' }];

// A tussock of sedge at [x, y, z]: thin blades fanning out of one root. blades: [direction°, height, lean, colour];
// the tall ones are folded along the midrib, the rest are flat slivers.
function sedge(m, x, y, z, blades) {
  blades.forEach(([dir, h, lean, colour], i) => {
    const a = (dir * Math.PI) / 180;
    const foot = [x + Math.cos(a) * 0.004, y + Math.sin(a) * 0.004, z - 0.002];
    const tip = [x + Math.cos(a) * h * lean, y + Math.sin(a) * h * lean, z + h];
    const o = { ...BLADES[colour], g: [0.1, 1] };
    if (i % 3 === 0) ribbon(m, [foot, tip], [0.003, 0], o);
    else sliver(m, foot, tip, 0.005, o);
  });
}

// An embedded boulder: an irregular soft lump, sunk so that only its crown shows.
function boulder(m, at, r, o = {}) {
  m.blob(r, { c: 'stone', detail: 0, jitter: 0.2, tint: '#b3b3ae', uv: { scale: 0.5 }, ...o, at });
}

// A pebble: a low five-sided cushion.
const pebble = (m, x, y, r, o) => stone(m, x, y, { c: 'stone', uv: { scale: 0.5 }, tint: '#c4c8cc', r, h: r * 0.85, sides: 5, profile: [[1, 0], [0, 1]], jitter: 0.25, squash: 0.8, ...o });

const BUILDERS = {
  'pond-edge-a': (grass) => edge(grass),
  'pond-edge-b': (grass) => {
    const m = edge(grass);
    return dress(m, () => {
      boulder(m, [-0.05, HALF - 0.054, 0.004], 0.026, { s: [1.2, 0.9, 0.8], rz: 25, rx: 12, seed: 3 });
      boulder(m, [0.036, HALF - 0.06, 0.001], 0.018, { s: [1.15, 0.85, 0.8], rz: 70, rx: -8, seed: 8, tint: '#a9a8a2' });
      pebble(m, 0.076, HALF - 0.045, 0.01, { z0: 0.01, turn: 10, seed: 7, tint: '#a9adb2' });
      pebble(m, -0.006, HALF - 0.042, 0.008, { z0: 0.012, turn: 40, seed: 11 });
    });
  },
  'pond-edge-c': (grass) => {
    const bulge = 0.04;
    const m = edge(grass, [[0, 0], [0.12, 0], [0.36, 0.92], [0.62, 0.96], [0.88, 0], [1, 0]].map(([u, a]) => [u, LIP + bulge * a]));
    sedge(m, -0.004, HALF - 0.05, TOP, [[205, 0.062, 0.5, 0], [320, 0.05, 0.42, 1], [80, 0.04, 0.6, 0], [262, 0.07, 0.2, 1], [15, 0.036, 0.8, 2], [140, 0.05, 0.45, 0], [240, 0.074, 0.1, 0], [175, 0.034, 0.9, 1], [295, 0.04, 0.75, 2]]);
    return m;
  },
  'pond-edge-d': (grass) => {
    const shape = [[0, LIP], [0.16, 0.016], [0.34, 0.01], [0.52, 0.032], [0.69, 0.062], [0.86, 0.048], [1, LIP]];
    const m = edge(grass, shape, (k) => [[null, 'in'], ['in', 'full'], ['out', 'full'], [null, 'out']][k]);
    return dress(m, () => pebble(m, -0.052, HALF - 0.04, 0.012, { z0: 0.007, turn: 30, seed: 2 }));
  },
  'pond-outer-a': (grass) => outer(grass),
  'pond-outer-b': (grass) => {
    const m = outer(grass);
    return dress(m, () => {
      boulder(m, [-0.06, 0.058, TOP + 0.004], 0.036, { s: [1.15, 0.9, 0.72], rz: 28, rx: -10, seed: 6 });
      pebble(m, -0.012, 0.074, 0.013, { z0: TOP - 0.003, turn: 20, seed: 4, tint: '#a9adb2' });
      sedge(m, -0.1, 0.04, TOP, [[205, 0.036, 0.5, 0], [250, 0.044, 0.3, 1]]);
    });
  },
  'pond-outer-c': (grass) => {
    const m = outer(grass, { cut: 0.068, power: 1.8, cover: (k) => [[null, 'in'], ['in', 'full'], ['full', 'full'], ['out', 'full'], [null, 'out']][k - 2] });
    sedge(m, -0.022, 0.014, TOP, [[250, 0.062, 0.45, 0], [330, 0.05, 0.4, 1], [130, 0.04, 0.6, 0], [40, 0.07, 0.25, 1], [190, 0.036, 0.8, 2], [290, 0.074, 0.12, 0], [85, 0.034, 0.9, 1]]);
    return dress(m, () => pebble(m, 0.03, -0.053, 0.012, { z0: 0.008, turn: 15, seed: 9 }));
  },
  'pond-outer-d': (grass) => {
    const m = outer(grass, { steps: 7, cut: 0.092, power: 1.7, beach: { cut: 0.02, power: 2.6 } });
    return dress(m, () => {
      pebble(m, -0.022, 0.034, 0.012, { z0: TOP - 0.002, turn: 40, seed: 3 });
      pebble(m, 0.04, -0.002, 0.009, { z0: TOP - 0.002, turn: 10, seed: 5, tint: '#a9adb2' });
      m.rod([0.0, -0.012, TOP + 0.003], [0.036, 0.013, TOP + 0.006], 0.0045, { c: 'woodGrey', tint: '#e9e4da', sides: 3, r2: 0.003, capBottom: false });
    });
  },
  'pond-inner': (grass) => inner(grass),
};

const INFO = {
  'pond-edge-a': ['Bank, plain', 'The plain straight bank: flat grass, a slope of pale sand and a darker wet strip that runs under the water.'],
  'pond-edge-b': ['Bank, boulders', 'Two rounded boulders bedded in the wet sand at the waterline, and two pebbles.'],
  'pond-edge-c': ['Bank, bulge', 'A lobe of bank pushed into the pond, with a tussock of sedge on it.'],
  'pond-edge-d': ['Bank, cove', 'A cove with a strand of shingle, a point beside it and a pebble washed into the cove.'],
  'pond-outer-a': ['Corner, plain', 'The rounded convex corner; its land keeps to the rim of the cell.'],
  'pond-outer-b': ['Corner, boulder', 'The rounded corner with a boulder bedded in the grass, a pebble and a few blades at its foot.'],
  'pond-outer-c': ['Corner, wide', 'A wider cut across the corner with shingle at the waterline, sedge on the bank and a pebble.'],
  'pond-outer-d': ['Corner, beach', 'A lobe of land with a flat crescent of pale dry sand, two pebbles and a bleached stick of driftwood.'],
  'pond-inner': ['Inner notch', 'The concave notch round a corner point of land.'],
};

export const models = [false, true].flatMap((lawn) =>
  Object.keys(BUILDERS).map((id, i) => ({
    id: lawn ? `${id}-lawn` : id,
    title: `${INFO[id][0]}${lawn ? ' (lawn)' : ''}`,
    category: 'pond',
    replaces: [lawn ? `${id}-lawn` : id],
    footprint: null,
    order: lawn ? 40 + i : id.includes('edge') ? 10 + i : id.includes('outer') ? 20 + i - 4 : 30,
    notes: `${INFO[id][1]}${lawn ? ' Lawn colourway: the same piece with its grass in the lawn green.' : ''} Shore piece for the north-west quarter of a pond cell.`,
    ground: false,
    ao: false,
    build: () => BUILDERS[id](lawn ? 'grassLawn' : 'grassField'),
  })),
);
