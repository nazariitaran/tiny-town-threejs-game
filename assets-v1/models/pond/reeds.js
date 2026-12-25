import { Mesh } from 'kit/mesh.js';
import { blade, clump, face, loft } from 'models/pond/_lib.js';

// A reed blade rising from [x, y] and arching towards `a` (radians): `lean` is how far its tip ends from its foot.
function reedBlade(m, x, y, a, h, lean, w, c, long = false) {
  const P = (t, k) => [x + Math.cos(a) * lean * k, y + Math.sin(a) * lean * k, h * t];
  const o = { c, gz: [0, h], keel: 0.3 };
  if (long) return blade(m, [P(0, 0), P(0.4, 0.07), P(0.76, 0.4), P(1, 1)], [w * 0.75, w, w * 0.7, 0], o);
  return blade(m, [P(0, 0), P(0.56, 0.2), P(1, 1)], [w * 0.8, w * 0.95, 0], o);
}

// A blade that has snapped and hangs from its kink.
function snappedBlade(m, x, y, a, h, w, c) {
  const P = (z, k) => [x + Math.cos(a) * k, y + Math.sin(a) * k, z];
  return blade(m, [P(0, 0), P(h, 0.022), P(h * 0.62, 0.095)], [w, w * 0.85, 0], { c, gz: [0, h] });
}

// A flowering stem: a thin stalk whose feathery plume bows over towards `a`. tall: where the plume starts.
function plume(m, x, y, a, tall, lean) {
  const dx = Math.cos(a), dy = Math.sin(a);
  const top = [x + dx * lean, y + dy * lean, tall];
  m.rod([x, y, 0], [top[0], top[1], tall + 0.01], 0.005, { c: 'reed', sides: 3, r2: 0, capBottom: false, gz: [0, tall] });
  // [along the lean, up, half width, half thickness, tilt of the section (0 upright .. 1 lying over)]
  const spine = [[-0.001, -0.006, 0, 0, 0], [0.005, 0.026, 0.0115, 0.006, 0.15], [0.027, 0.056, 0.0085, 0.0045, 0.6], [0.064, 0.06, 0, 0, 1]];
  const rings = spine.map(([along, up, r, thin, tilt]) => {
    const c = [top[0] + dx * along, top[1] + dy * along, tall + up];
    const tx = thin * (1 - tilt), tz = thin * tilt;
    return [[c[0] - dy * r, c[1] + dx * r, c[2]], [c[0] + dx * tx, c[1] + dy * tx, c[2] - tz], [c[0] + dy * r, c[1] - dx * r, c[2]]];
  });
  loft(m, rings, { c: (band) => (band === 0 ? 'roofThatch' : 'straw'), g: [0.1, 1] });
}

function reeds(count, tall, short, start, plumes = 0) {
  const m = new Mesh();
  clump(count, 0.09, start).forEach(([x, y, a, t], i) => {
    const h = tall - (tall - short) * t + (i % 2 ? 0.012 : -0.008);
    reedBlade(m, x, y, a, h, 0.03 + 0.075 * t, 0.034, i % 3 === 0 ? 'reedDark' : 'reed', i % 4 === 1);
  });
  clump(plumes, 0.06, start + 1.3).forEach(([x, y, a, t]) => plume(m, x, y, a, tall - 0.062 - 0.03 * t, 0.012 + 0.028 * t));
  return m;
}

// Leaning blades dip a hair under their own foot: bring them back to the base plane.
function grounded(m) {
  for (const f of m.polys) for (const p of f.p) if (p[2] < 0) p[2] = 0;
  return m;
}

function reedsA() {
  const m = reeds(11, 0.325, 0.2, 0);
  snappedBlade(m, 0.05, -0.085, -1.1, 0.17, 0.03, 'reed');
  return grounded(m);
}

// A cattail: a stalk leaning `tilt` degrees towards `a`, a brown seed head and a spike. sides: facets of the head.
function cattail(m, x, y, a, h, tilt, sides) {
  const head0 = h - 0.105, head1 = h - 0.035;
  m.group({ at: [x, y, 0], rz: (a * 180) / Math.PI, ry: tilt }, () => {
    m.cyl(0.005, head0 + 0.004, { c: 'reedDark', sides: 3, capTop: false, capBottom: false, gz: [0, head0] });
    m.lathe([[0.0165, 0], [0.0165, head1 - head0 - 0.011], [0.0065, head1 - head0]], { c: 'cattail', sides, smooth: 'all', at: [0, 0, head0], capBottom: false });
    m.cone(0.0045, h - head1 + 0.002, { c: 'reed', sides: 3, at: [0, 0, head1 - 0.002] });
  });
}

function cattails(stems, leaves, tall, start, sides) {
  const m = new Mesh();
  const tops = [];
  clump(stems, 0.072, start).forEach(([x, y, a, t], i) => {
    const h = tall - 0.07 * t - (i % 2 ? 0.02 : 0);
    const tilt = 1.5 + 5 * t;
    cattail(m, x, y, a, h, tilt, sides);
    const off = Math.sin((tilt * Math.PI) / 180) * h;
    tops.push([x + Math.cos(a) * off, y + Math.sin(a) * off, Math.cos((tilt * Math.PI) / 180) * h]);
  });
  clump(leaves, 0.105, start + 0.7).forEach(([x, y, a, t], i) => {
    const h = tall * 0.8 - 0.07 * t + (i % 2 ? 0.012 : 0);
    reedBlade(m, x, y, a, h, 0.035 + 0.06 * t, 0.032, i % 3 ? 'reed' : 'reedDark');
  });
  return { m, tops };
}

// A dragonfly at rest on a spike's tip.
function dragonfly(m, at, turn) {
  m.group({ at, rz: turn }, () => {
    m.rod([0, -0.012, 0.003], [0, 0.024, 0.008], 0.0028, { c: 'metalBlue', sides: 3, r2: 0.0012 });
    for (const sx of [-1, 1]) {
      face(m, [[0, -0.008, 0.005], [sx * 0.026, -0.013, 0.011], [sx * 0.027, -0.005, 0.011], [0, -0.001, 0.005]], { c: 'ice', g: [0.5, 1] });
      face(m, [[0, 0, 0.0055], [sx * 0.023, 0.002, 0.01], [sx * 0.022, 0.01, 0.01], [0, 0.006, 0.0055]], { c: 'ice', g: [0.5, 1] });
    }
  });
}

function cattailsA() {
  const { m, tops } = cattails(3, 6, 0.31, 0, 6);
  dragonfly(m, tops[1], 35);
  return grounded(m);
}

const common = { category: 'pond', footprint: [1, 1], ground: false };

export const models = [
  {
    ...common,
    id: 'reeds-a',
    title: 'Reeds',
    replaces: ['reeds-a'],
    order: 70,
    notes: 'A clump of arching reed blades in two greens, tallest in the middle, with one snapped blade hanging from its kink.',
    build: reedsA,
  },
  {
    ...common,
    id: 'reeds-b',
    title: 'Reeds, in plume',
    replaces: ['reeds-b'],
    order: 71,
    notes: 'A lower clump of reed blades with three flowering stems carrying drooping straw plumes.',
    build: () => grounded(reeds(7, 0.295, 0.19, 0.9, 3)),
  },
  {
    ...common,
    id: 'cattails-a',
    title: 'Cattails, three',
    replaces: ['cattails-a'],
    order: 80,
    notes: 'Three cattail stalks with brown seed heads in a skirt of blades; a dragonfly rests on one spike.',
    build: cattailsA,
  },
  {
    ...common,
    id: 'cattails-b',
    title: 'Cattails, five',
    replaces: ['cattails-b'],
    order: 81,
    notes: 'A bigger stand: five stalks of different heights with seed heads, and six blades.',
    build: () => grounded(cattails(5, 6, 0.32, 2.1, 5).m),
  },
];
