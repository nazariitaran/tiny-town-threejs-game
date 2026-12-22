import { Mesh, V, rng } from 'kit/mesh.js';
import { clump, face, grounded, loft, ribbon, sliver } from 'models/pond/_lib.js';

const GREENS = [{ c: 'reed', tint: '#b9c4a4' }, { c: 'reedDark', tint: '#cfc8a6' }, { c: 'reed', tint: '#a6b290' }];
const CANE = { c: 'reed', tint: '#c9c8a0' };
const DEAD = { c: 'fabricCream', tint: '#e2d6b8' };
const PLUME = [{ c: 'fabricCream', tint: '#b09a94' }, { c: 'fabricCream', tint: '#d2c0b4' }];

// A reed leaf off a cane at `node`: a narrow folded blade that rises towards `a` (radians); a long one arches over and droops.
function reedLeaf(m, node, a, len, o, long) {
  const dx = Math.cos(a), dy = Math.sin(a);
  const P = (out, up) => [node[0] + dx * len * out, node[1] + dy * len * out, node[2] + len * up];
  if (long) ribbon(m, [P(0, 0), P(0.45, 0.4), P(1, 0.12)], [0.0026, 0.0032, 0], { ...o, fold: 0.5, g: [0.25, 1] });
  else ribbon(m, [P(0, 0), P(0.7, 0.72)], [0.0028, 0], { ...o, fold: 0.5, g: [0.25, 1] });
}

// A reed's flower head: a feathery panicle that nods over towards `a`.
function panicle(m, top, a, k) {
  const dx = Math.cos(a), dy = Math.sin(a);
  // [along the lean, up, half width, half thickness, tilt of the section (0 upright .. 1 lying over)]
  const spine = [[0, -0.002, 0, 0, 0], [0.003, 0.012, 0.0036, 0.0026, 0.2], [0.012, 0.027, 0.003, 0.002, 0.6], [0.028, 0.032, 0, 0, 1]];
  const rings = spine.map(([along, up, r, thin, tilt]) => {
    const c = [top[0] + dx * along * k, top[1] + dy * along * k, top[2] + up * k];
    const tx = thin * (1 - tilt) * k, tz = thin * tilt * k;
    return [[c[0] - dy * r * k, c[1] + dx * r * k, c[2]], [c[0] + dx * tx, c[1] + dy * tx, c[2] - tz], [c[0] + dy * r * k, c[1] - dx * r * k, c[2]]];
  });
  loft(m, rings, { c: (band) => PLUME[band === 0 ? 0 : 1], g: [0.2, 1] });
}

/**
 * One reed: a thin cane from [x, y] leaning `lean` towards `a`, with leaves set alternately up its top half.
 * o.leaves, o.dead (a straw-coloured cane from last year), o.plume (scale of its flower head, 0 for none).
 */
function reed(m, x, y, a, h, lean, rand, o = {}) {
  const foot = [x, y, 0], top = [x + Math.cos(a) * lean, y + Math.sin(a) * lean, h];
  const cane = o.dead ? DEAD : CANE;
  m.rod(foot, top, 0.0021, { ...cane, sides: 3, r2: 0.001, capTop: false, capBottom: false, g: [0.2, 1] });
  const leaves = o.leaves === undefined ? 3 : o.leaves;
  for (let i = 0; i < leaves; i++) {
    const t = 0.38 + (0.56 * (i + 0.6 * rand())) / leaves;
    const colour = o.dead ? DEAD : GREENS[Math.floor(rand() * GREENS.length)];
    reedLeaf(m, V.lerp(foot, top, t), a + 0.6 + i * 2.5 + rand(), 0.04 + 0.022 * rand(), colour, i === 0);
  }
  if (o.plume) panicle(m, top, a + rand() * 0.8, o.plume);
  else sliver(m, top, [top[0] + Math.cos(a) * 0.004, top[1] + Math.sin(a) * 0.004, h + 0.022], 0.003, { ...GREENS[0], g: [0.4, 1] });
}

// A cane that has snapped: it stands to the break, then hangs to the water.
function snapped(m, x, y, a, h) {
  const dx = Math.cos(a), dy = Math.sin(a);
  const knee = [x + dx * 0.008, y + dy * 0.008, h];
  m.rod([x, y, 0], knee, 0.0021, { ...DEAD, sides: 3, capTop: false, capBottom: false, g: [0.2, 1] });
  m.rod(knee, [x + dx * 0.075, y + dy * 0.075, h * 0.42], 0.0018, { ...DEAD, sides: 3, r2: 0.001, capTop: false, capBottom: false });
  reedLeaf(m, [x + dx * 0.05, y + dy * 0.05, h * 0.63], a + 0.5, 0.04, DEAD, false);
}

/** A stand of reeds: `count` canes, tallest in the middle, with `young` short shoots round the rim. */
function reeds({ seed, count, young, tall, plumes = 0, dead = [], spread = 0.08, start = 0 }) {
  const m = new Mesh();
  const rand = rng(seed);
  clump(count, spread, start).forEach(([x, y, a, t], i) => {
    const h = tall * (1 - 0.2 * t) * (0.92 + 0.12 * rand());
    reed(m, x + (rand() - 0.5) * 0.016, y + (rand() - 0.5) * 0.016, a + (rand() - 0.5), h, 0.006 + 0.022 * t * (0.5 + rand()), rand, { dead: dead.includes(i), plume: i < plumes ? 0.9 + 0.3 * rand() : 0 });
  });
  clump(young, spread * 1.25, start + 1.1).forEach(([x, y, a]) => {
    reed(m, x * (0.7 + 0.3 * rand()), y * (0.7 + 0.3 * rand()), a, tall * (0.4 + 0.2 * rand()), 0.012 + 0.012 * rand(), rand, { leaves: 1 });
  });
  return m;
}

function reedsA() {
  const m = reeds({ seed: 5, count: 13, young: 5, tall: 0.255, dead: [4, 9] });
  snapped(m, 0.06, -0.07, -0.9, 0.12);
  return grounded(m);
}

const reedsB = () => grounded(reeds({ seed: 11, count: 12, young: 4, tall: 0.24, plumes: 6, dead: [7], start: 0.9 }));

const TYPHA = [{ c: 'reed', tint: '#9fb0b4' }, { c: 'moss', tint: '#cdd6be' }, { c: 'reed', tint: '#8c9f9c' }];

// A cattail leaf: a long, narrow, upright blade from the base, leaning `lean` towards `a`. bent: it kinks and its end hangs.
function typhaLeaf(m, x, y, a, h, lean, o, bent = false) {
  const dx = Math.cos(a), dy = Math.sin(a);
  const P = (t, k) => [x + dx * lean * k, y + dy * lean * k, h * t];
  const opt = { ...o, fold: 0.35, g: [0.15, 1] };
  if (bent) {
    const knee = P(0.7, 0.5);
    return ribbon(m, [P(0, 0), knee, [knee[0] + dx * 0.028, knee[1] + dy * 0.028, knee[2] - 0.04]], [0.0028, 0.0026, 0], { ...opt, gz: [0, h] });
  }
  return ribbon(m, [P(0, 0), P(0.58, 0.22), P(1, 1)], [0.0028, 0.0027, 0], opt);
}

// A flowering stalk: a thin stem, the brown seed head and the bare spike above it. Returns the spike's tip.
function cattail(m, x, y, a, h, tilt) {
  const head = 0.0235, spike = 0.015, stem = h - head - spike;
  m.group({ at: [x, y, 0], rz: (a * 180) / Math.PI, ry: tilt }, () => {
    m.cyl(0.0017, stem + 0.001, { c: 'reed', tint: '#a9b8a8', sides: 3, r2: 0.0013, capTop: false, capBottom: false, g: [0.2, 1] });
    m.lathe([[0.0044, 0], [0.0048, 0.019], [0.0016, head]], { c: 'cattail', tint: '#e6d8cc', sides: 5, smooth: 'all', at: [0, 0, stem], g: [0.2, 1] });
    m.cone(0.0013, spike, { c: 'straw', tint: '#c9c09c', sides: 3, at: [0, 0, stem + head - 0.001] });
  });
  const t = (tilt * Math.PI) / 180;
  return [x + Math.cos(a) * Math.sin(t) * h, y + Math.sin(a) * Math.sin(t) * h, Math.cos(t) * h];
}

/** A stand of cattails: `stalks` flowering stems among `leaves` blades. bent: indices of leaves that have kinked over. */
function cattails({ seed, stalks, leaves, tall, spread, start = 0, bent = [] }) {
  const m = new Mesh();
  const rand = rng(seed);
  const tips = clump(stalks, spread * 0.75, start).map(([x, y, a, t]) => cattail(m, x, y, a, tall * (0.8 + 0.2 * rand()) - 0.03 * t, 1 + 5 * t));
  clump(leaves, spread, start + 0.7).forEach(([x, y, a, t], i) => {
    const h = tall * (0.78 + 0.3 * rand()) - 0.05 * t;
    typhaLeaf(m, x + (rand() - 0.5) * 0.012, y + (rand() - 0.5) * 0.012, a + (rand() - 0.5) * 1.2, h, 0.012 + 0.05 * t * (0.4 + rand()), TYPHA[i % TYPHA.length], bent.includes(i));
  });
  return { m, tips };
}

// A dragonfly at rest on a spike's tip.
function dragonfly(m, at, turn) {
  m.group({ at, rz: turn }, () => {
    m.rod([0, -0.004, 0.001], [0, 0.011, 0.004], 0.0011, { c: 'metalBlue', sides: 3, r2: 0.0005 });
    for (const sx of [-1, 1]) {
      face(m, [[0, -0.003, 0.002], [sx * 0.011, -0.0055, 0.0045], [sx * 0.0115, -0.002, 0.0045], [0, -0.0005, 0.002]], { c: 'ice', g: [0.5, 1] });
      face(m, [[0, 0, 0.0022], [sx * 0.0095, 0.001, 0.0042], [sx * 0.009, 0.0042, 0.0042], [0, 0.0025, 0.0022]], { c: 'ice', g: [0.5, 1] });
    }
  });
}

function cattailsA() {
  const { m, tips } = cattails({ seed: 4, stalks: 4, leaves: 13, tall: 0.25, spread: 0.075, bent: [10] });
  dragonfly(m, tips[2], 35);
  return grounded(m);
}

const cattailsB = () => grounded(cattails({ seed: 9, stalks: 7, leaves: 18, tall: 0.262, spread: 0.1, start: 2.1, bent: [13, 16] }).m);

const common = { category: 'pond', footprint: [1, 1], ground: false };

export const models = [
  {
    ...common,
    id: 'reeds-a',
    title: 'Reeds',
    replaces: ['reeds-a'],
    order: 70,
    notes: 'A stand of common reed at true size (about 2 m): thin canes carrying narrow folded leaves up their top halves, young shoots round the rim, two straw-coloured canes from last year and one that has snapped and hangs to the water.',
    build: reedsA,
  },
  {
    ...common,
    id: 'reeds-b',
    title: 'Reeds, in flower',
    replaces: ['reeds-b'],
    order: 71,
    notes: 'A stand of reeds with six canes carrying nodding, feathery flower heads in buff and mauve.',
    build: reedsB,
  },
  {
    ...common,
    id: 'cattails-a',
    title: 'Cattails',
    replaces: ['cattails-a'],
    order: 80,
    notes: 'Four cattail stalks with slim brown seed heads and bare spikes among long upright blades, one blade kinked over; a dragonfly rests on one spike.',
    build: cattailsA,
  },
  {
    ...common,
    id: 'cattails-b',
    title: 'Cattails, a stand',
    replaces: ['cattails-b'],
    order: 81,
    notes: 'A bigger stand: seven stalks of different heights with seed heads, among eighteen blades.',
    build: cattailsB,
  },
];
