import { Mesh, V } from 'kit/mesh.js';
import { face, stone, ribbon } from 'models/pond/_lib.js';

// A shore piece is the north-west quarter of a pond cell: x and y from −HALF to HALF, land to the north (+y)
// for an edge, to the north and west for an outer corner, at the north-west corner point for the inner notch.
const QUARTER = 0.25;
const HALF = QUARTER / 2;
const TOP = 0.02;
// The bank's section from the land boundary into the pond; every piece meets its neighbours with exactly this.
const LIP = 0.026;
const BANDS = [
  { d0: LIP, z0: TOP, d1: 0.046, z1: 0.012, c: 'sand', g: [0.3, 0.9] },
  { d0: 0.046, z0: 0.012, d1: 0.066, z1: 0, c: 'pondSandWet', g: [0, 1] },
];

// The slope runs square to the lip (the plan line where the flat top ends); first / last are the unit
// offsets on the two seams, which keeps the section there exact.
function slope(m, lip, first, last) {
  const normals = [];
  for (let i = 0; i < lip.length - 1; i++) {
    const a = lip[i], b = lip[i + 1];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    normals.push([(b[1] - a[1]) / l, -(b[0] - a[0]) / l]);
  }
  if (normals[0][0] * first[0] + normals[0][1] * first[1] < 0) for (const n of normals) n.forEach((v, k) => (n[k] = -v));
  const mitres = [first];
  for (let i = 0; i < normals.length - 1; i++) {
    const mx = normals[i][0] + normals[i + 1][0], my = normals[i][1] + normals[i + 1][1];
    const k = 1 / (mx * normals[i][0] + my * normals[i][1]);
    mitres.push([mx * k, my * k]);
  }
  mitres.push(last);
  const row = (d, z) => lip.map((p, i) => [p[0] + mitres[i][0] * (d - LIP), p[1] + mitres[i][1] * (d - LIP), z]);
  for (const band of BANDS) {
    const a = row(band.d0, band.z0), b = row(band.d1, band.z1);
    const fall = (band.z0 - band.z1) / (band.d1 - band.d0);
    const soft = mitres.map((q) => {
      const l = Math.hypot(q[0], q[1]);
      return V.norm([(q[0] / l) * fall, (q[1] / l) * fall, 1]);
    });
    for (let k = 0; k < lip.length - 1; k++) {
      face(m, [a[k], a[k + 1], b[k + 1], b[k]], { c: band.c, g: band.g, gz: [band.z1, band.z0] }, [soft[k], soft[k + 1], soft[k + 1], soft[k]]);
    }
  }
}

const flat = (m, outline, c, g) => m.extrude(outline, TOP, { c, g, walls: false, capBottom: false });

function landWall(m, a, b, out, grass) {
  face(m, [[a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], TOP], [a[0], a[1], TOP]], { c: grass }, null, [out[0], out[1], 0]);
}

/** A bank along the north side. shape: [along 0..1, the lip's distance from the land boundary]. */
function edge(grass, shape = [[0, LIP], [1, LIP]]) {
  const m = new Mesh();
  const lip = shape.map(([u, d]) => [-HALF + u * QUARTER, HALF - d]);
  flat(m, [[HALF, HALF], [-HALF, HALF], ...lip], grass);
  slope(m, lip, [0, -1], [0, -1]);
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
function outer(grass, { steps = 8, cut = 0, power = 1, beach = null } = {}) {
  const m = new Mesh();
  const lip = arc(steps, cut, power);
  const green = beach ? arc(steps, beach.cut, beach.power) : lip;
  flat(m, [[HALF, HALF], ...green, [-HALF, -HALF], [-HALF, HALF]], grass);
  if (beach) {
    for (let k = 0; k < steps; k++) {
      const quad = [green[k], green[k + 1], lip[k + 1], lip[k]].map((p) => [p[0], p[1], TOP]);
      face(m, quad, { c: 'sand', g: 1 });
    }
  }
  slope(m, lip, [0, -1], [1, 0]);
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

// A tuft of sedge: thin folded leaves fanning out of one root. leaves: [direction°, height, lean, swatch].
function sedge(m, x, y, leaves) {
  for (const [dir, h, lean, c] of leaves) {
    const a = (dir * Math.PI) / 180;
    const tip = [x + Math.cos(a) * h * lean, y + Math.sin(a) * h * lean, TOP + h];
    ribbon(m, [[x + Math.cos(a) * 0.005, y + Math.sin(a) * 0.005, TOP - 0.002], tip], [0.011, 0], { c, g: [0.25, 1] });
  }
}

// A pebble: a low four-sided cushion.
const pebble = (m, x, y, r, o) => stone(m, x, y, { r, h: r * 0.42, sides: 4, profile: [[1, 0], [0, 1]], jitter: 0.22, ...o });

const BUILDERS = {
  'pond-edge-a': (grass) => edge(grass),
  'pond-edge-b': (grass) => {
    const m = edge(grass);
    stone(m, -0.05, HALF - 0.055, { r: 0.024, h: 0.021, z0: 0.002, sides: 5, squash: 0.8, turn: 20, tilt: [0.12, -0.1], seed: 3, c: 'rock' });
    stone(m, 0.034, HALF - 0.061, { r: 0.017, h: 0.015, z0: 0.001, sides: 4, turn: 55, tilt: [-0.1, -0.08], seed: 5, c: 'rockWarm' });
    pebble(m, 0.074, HALF - 0.043, 0.012, { z0: 0.011, turn: 10, seed: 7, c: 'rockDark' });
    pebble(m, -0.012, HALF - 0.04, 0.009, { z0: 0.013, turn: 40, seed: 11, c: 'rockLight' });
    return m;
  },
  'pond-edge-c': (grass) => {
    const bulge = 0.04;
    const m = edge(grass, [[0, 0], [0.12, 0], [0.36, 0.92], [0.62, 0.96], [0.88, 0], [1, 0]].map(([u, a]) => [u, LIP + bulge * a]));
    sedge(m, -0.004, HALF - 0.046, [[205, 0.05, 0.55, 'reed'], [320, 0.064, 0.32, 'grassBlade'], [80, 0.046, 0.5, 'reedDark'], [265, 0.07, 0.16, 'reed'], [15, 0.04, 0.7, 'grassBlade'], [140, 0.056, 0.4, 'reed']]);
    return m;
  },
  'pond-edge-d': (grass) => {
    const m = edge(grass, [[0, LIP], [0.16, 0.016], [0.34, 0.01], [0.52, 0.032], [0.69, 0.062], [0.86, 0.048], [1, LIP]]);
    pebble(m, -0.052, HALF - 0.042, 0.014, { z0: 0.007, turn: 30, seed: 2, c: 'rock' });
    return m;
  },
  'pond-outer-a': (grass) => outer(grass),
  'pond-outer-b': (grass) => {
    const m = outer(grass);
    stone(m, -0.06, 0.06, { r: 0.037, h: 0.046, z0: TOP - 0.004, sides: 5, squash: 0.85, turn: 28, tilt: [0.2, -0.25], seed: 6, profile: [[1, 0], [0.9, 0.5], [0.5, 1]], c: 'rock' });
    return m;
  },
  'pond-outer-c': (grass) => {
    const m = outer(grass, { cut: 0.068, power: 1.8 });
    sedge(m, -0.022, 0.014, [[250, 0.058, 0.45, 'reed'], [330, 0.072, 0.28, 'grassBlade'], [130, 0.05, 0.55, 'reedDark'], [40, 0.062, 0.35, 'reed'], [190, 0.044, 0.7, 'grassBlade']]);
    stone(m, 0.03, -0.053, { r: 0.013, h: 0.009, z0: 0.009, sides: 4, turn: 15, seed: 9, c: 'rockWarm' });
    return m;
  },
  'pond-outer-d': (grass) => {
    const m = outer(grass, { steps: 7, cut: 0.092, power: 1.7, beach: { cut: 0.02, power: 2.6 } });
    pebble(m, -0.022, 0.034, 0.014, { z0: TOP - 0.002, turn: 40, seed: 3, c: 'rock' });
    pebble(m, 0.04, -0.002, 0.01, { z0: TOP - 0.002, turn: 10, seed: 5, c: 'rockWarm' });
    m.rod([0.0, -0.012, TOP + 0.004], [0.034, 0.012, TOP + 0.007], 0.0055, { c: 'woodGrey', sides: 3, r2: 0.004 });
    return m;
  },
  'pond-inner': (grass) => inner(grass),
};

const INFO = {
  'pond-edge-a': ['Bank, plain', 'The plain straight bank: flat grass, a dry sand slope and a dark wet strip that runs under the water.'],
  'pond-edge-b': ['Bank, stones', 'Two water-worn stones and two pebbles at the waterline.'],
  'pond-edge-c': ['Bank, bulge', 'A lobe of bank pushed into the pond, with a tuft of sedge on it.'],
  'pond-edge-d': ['Bank, cove', 'A cove and a point, with a pebble washed into the cove.'],
  'pond-outer-a': ['Corner, plain', 'The rounded convex corner; its land keeps to the rim of the cell.'],
  'pond-outer-b': ['Corner, boulder', 'The rounded corner with a boulder on the bank; its land keeps to the rim of the cell.'],
  'pond-outer-c': ['Corner, wide', 'A wider cut across the corner with sedge on the bank and a pebble at the waterline.'],
  'pond-outer-d': ['Corner, beach', 'A lobe of land with a flat crescent of pale dry sand, two pebbles and a stick of driftwood.'],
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
