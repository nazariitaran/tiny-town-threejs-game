import { Mesh, V } from 'kit/mesh.js';
import { face, loft, TAU } from 'models/pond/_lib.js';

const lerp = (a, b, t) => a + (b - a) * t;

// The body's sections from tail to breast: [y, half width, keel, back].
const HULL = [
  [0.0585, 0.007, 0.0325, 0.0405],
  [0.05, 0.014, 0.0245, 0.0425],
  [0.04, 0.0205, 0.015, 0.0445],
  [0.027, 0.0262, 0.007, 0.047],
  [0.011, 0.0298, 0.0015, 0.0495],
  [-0.006, 0.0312, 0, 0.0498],
  [-0.021, 0.0302, 0.0003, 0.0485],
  [-0.034, 0.0268, 0.002, 0.045],
  [-0.0445, 0.0205, 0.0065, 0.0395],
  [-0.051, 0.012, 0.0125, 0.0325],
];
const TAIL = [0, 0.064, 0.0395], BREAST = [0, -0.0535, 0.0225];

// The section at y, between the listed ones.
function sectionAt(y) {
  for (let i = 0; i < HULL.length - 1; i++) {
    const a = HULL[i], b = HULL[i + 1];
    if (y <= a[0] && y >= b[0]) return a.map((v, k) => lerp(v, b[k], (a[0] - y) / (a[0] - b[0])));
  }
  return y > HULL[0][0] ? HULL[0] : HULL[HULL.length - 1];
}

const SIDES = 12;
// Corner i of the body's section at y (0 and 11 on the keel, 5 and 6 on the back; it may lie between two);
// `lift` stands it off the skin.
function corner(y, i, lift = 0) {
  const [, w, z0, z1] = sectionAt(y);
  const a = ((i + 0.5) / SIDES) * TAU - Math.PI / 2;
  const zc = z0 + (z1 - z0) * 0.44;
  const c = Math.cos(a), s = Math.sin(a);
  // the two lowest corners sit on the keel line, so the model's base is the keel
  return [c * (w * (s < 0 ? 0.92 : 1) + lift), y, s < -0.9 ? z0 : zc + s * ((s < 0 ? zc - z0 : z1 - zc) + lift)];
}
const point = (p, n) => Array.from({ length: n }, () => p);

/** Feathers lying back along the body, on its right (s 1), its left (s −1) or its back (s 0). */
const plumage = (tint, s = 0, scale = 1) => ({ c: 'feathers', tint, uv: { rot: s === 0 ? 180 : s * 90, scale } });
const sideOf = (i) => (i >= 4 && i <= 6 ? 0 : i < 4 ? 1 : -1);

/** What tells the two apart; tints of 'feathers' by the part of the body. */
const DRAKE = {
  breast: '#8a4f38', flank: '#e4e3de', back: '#a59a8e', rump: { c: 'black' }, belly: '#d8d6d0',
  shoulder: '#b3a89b', wing: '#cfc8bf', primaries: '#6b625a', tail: '#f4f1ea',
  head: { c: 'duckHead' }, crown: { c: 'duckHead', tint: '#c4d8d0' }, eyeStripe: null, throat: { c: 'duckHead' },
  collar: { c: 'white' }, neck: '#8a4f38', bill: { c: 'duckBill' }, saddle: null, curl: true,
};
const HEN = {
  breast: '#b98a5c', flank: '#c79f6f', back: '#8f6a48', rump: plumage('#94704d'), belly: '#cfac7e',
  shoulder: '#93694a', wing: '#a98058', primaries: '#6a4f39', tail: '#d3b48a',
  head: { c: 'duckBrown', tint: '#fff0d8' }, crown: { c: 'duckBrown', tint: '#8c7463' }, eyeStripe: { c: 'duckBrown', tint: '#5d4a40' }, throat: { c: 'duckBody', tint: '#ecd6b2' },
  collar: null, neck: '#c39a6c', bill: { c: 'duckBill', tint: '#d8a184' }, saddle: { c: 'trunkDark' }, curl: false,
};

/** A long feather lying on the body from `root` to `tip`, `w` wide, its blade level across `side`. */
function quill(m, root, tip, w, side, o, tipColour = o) {
  const at = (t) => V.lerp(root, tip, t), half = (k) => V.mul(side, w * k);
  const row = (t, k) => [V.sub(at(t), half(k)), V.add(at(t), half(k))];
  const rows = [row(0, 0.34), row(0.45, 0.5), row(0.82, 0.42)];
  for (let i = 0; i < 2; i++) face(m, [rows[i][0], rows[i][1], rows[i + 1][1], rows[i + 1][0]], o);
  face(m, [rows[2][0], rows[2][1], at(1)], tipColour);
}

// A folded wing on the right (s 1) or the left (s −1): the shoulder's small feathers, two rows of longer ones with
// the blue patch between white bars, and the flight feathers crossing over the rump.
function wing(m, s, coat) {
  const on = (y, i, lift) => {
    const p = corner(y, i, lift);
    return [p[0] * s, p[1], p[2]];
  };
  const skin = (rows, from, to, o, lifts) => {
    for (let j = 0; j < rows.length - 1; j++) {
      for (let k = 0; k < 3; k++) {
        const i0 = lerp(from, to, k / 3), i1 = lerp(from, to, (k + 1) / 3);
        const swell = (q) => 0.0012 + lifts * Math.sin(Math.PI * Math.min(1, Math.max(0.06, q)));
        const at = (y, i, e) => on(y, i, swell(e) * (0.35 + 0.65 * Math.sin((Math.PI * (j + (y === rows[j] ? 0 : 1) + 0.4)) / (rows.length + 0.2))));
        const pts = [at(rows[j], i0, k / 3), at(rows[j], i1, (k + 1) / 3), at(rows[j + 1], i1, (k + 1) / 3), at(rows[j + 1], i0, k / 3)];
        const mid = V.mul(pts.reduce((a, q) => V.add(a, q), [0, 0, 0]), 0.25);
        face(m, pts, { ...o(j, k), g: [0.3, 1], gz: [0.02, 0.055] }, pts.map((q) => V.norm(V.sub(q, [0, q[1], 0.022]))), V.sub(mid, [0, mid[1], 0.022]));
      }
    }
  };
  // the shoulder, over the front half of the back
  skin([-0.034, -0.024, -0.01, 0.006, 0.02], 5.35, 2.75, (j, k) => plumage(coat.shoulder, k === 0 ? 0 : s, 1), 0.0042);
  // the flight feathers behind it, the patch low on the side
  const bar = (j, k) => (k < 2 ? plumage(coat.wing, k === 0 ? 0 : s, 1.5) : j === 1 ? { c: 'signBlue', tint: '#8f8cc0' } : j === 0 || j === 2 ? { c: 'white' } : plumage(coat.wing, s, 1.5));
  skin([0.0165, 0.0195, 0.031, 0.034, 0.043], 5.1, 3, bar, 0.0034);
  const side = V.norm([s * 0.8, 0.1, -0.35]);
  for (let i = 0; i < 4; i++) {
    const root = on(0.034 + i * 0.002, 4.7 - i * 0.45, 0.0036 + 0.0004 * i);
    quill(m, root, [s * (0.0015 + i * 0.0036), 0.0685 - i * 0.0052, 0.0492 - i * 0.0014], 0.0075, side, { ...plumage(coat.primaries, 0, 2), g: 1 });
  }
}

// A mallard afloat, bill towards −y.
function duck(coat) {
  const m = new Mesh();
  const rings = [point(TAIL, SIDES), ...HULL.map(([y]) => Array.from({ length: SIDES }, (_, i) => corner(y, i))), point(BREAST, SIDES)];
  // Bands run from the tail to the breast, sides from the keel up the right, over the back and down the left.
  loft(m, rings, {
    gz: [0, 0.052],
    c: (band, i) => {
      const s = sideOf(i), low = i <= 0 || i >= 10, top = s === 0;
      if (band === 0) return plumage(coat.tail, s, 1.4);
      if (band <= 2) return coat.rump;
      if (band >= 8 || (band === 7 && !top)) return plumage(coat.breast, s, 0.9);
      if (top) return plumage(coat.back, 0, 1.2);
      return plumage(low ? coat.belly : coat.flank, s, 1.1);
    },
  });
  wing(m, 1, coat);
  wing(m, -1, coat);

  // the tail, a fan of pointed feathers
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.24;
    quill(m, [Math.sin(a) * 0.012, 0.055, 0.0412 - Math.abs(i) * 0.0008], [Math.sin(a) * 0.03, 0.055 + Math.cos(a) * 0.0195, 0.0452 - Math.abs(i) * 0.0014], 0.0085, [Math.cos(a), -Math.sin(a), 0], { ...plumage(coat.tail, 0, 2), g: 1 });
  }
  if (coat.curl) {
    for (const x of [-0.0022, 0.0022]) {
      const path = [[x, 0.05, 0.0452], [x, 0.057, 0.0492], [x * 0.8, 0.0585, 0.0535], [x * 0.6, 0.055, 0.0555], [x * 0.6, 0.0525, 0.0535]];
      for (let i = 0; i < path.length - 1; i++) {
        const w = [0.0016, 0.0016, 0.0013, 0.001, 0.0005];
        face(m, [[path[i][0] - w[i], ...path[i].slice(1)], [path[i][0] + w[i], ...path[i].slice(1)], [path[i + 1][0] + w[i + 1], ...path[i + 1].slice(1)], [path[i + 1][0] - w[i + 1], ...path[i + 1].slice(1)]], { c: 'black' }, null, [0, 0.4, 1]);
      }
    }
  }

  // neck: a soft S from the breast to the head, the drake's with a white ring
  const NECK = [[-0.0325, 0.034, 0.0165, 0.0185], [-0.037, 0.0455, 0.0112, 0.0122], [-0.0385, 0.0525, 0.0092, 0.0098], [-0.0388, 0.0555, 0.0089, 0.0094], [-0.0392, 0.062, 0.0083, 0.0088], [-0.0402, 0.0695, 0.0082, 0.0088]];
  const neck = ([y, z, rx, ry]) => Array.from({ length: 10 }, (_, i) => [Math.cos((i / 10) * TAU) * rx, y + Math.sin((i / 10) * TAU) * ry, z]);
  loft(m, NECK.map(neck), {
    g: [0.35, 1],
    c: (band) => (band < 2 ? plumage(coat.neck, 1, 0.8) : band === 2 ? coat.collar || plumage(coat.neck, 1, 0.8) : coat.head),
  });

  // head: sections from the bill back to the nape: [y, half width, chin, crown]
  const HEAD = [[-0.0578, 0.0048, 0.0688, 0.0778], [-0.054, 0.0066, 0.0672, 0.082], [-0.0485, 0.0084, 0.066, 0.0856], [-0.043, 0.0093, 0.0652, 0.0872], [-0.0375, 0.009, 0.0655, 0.0868], [-0.0325, 0.0071, 0.0672, 0.084]];
  const oval = ([y, w, z0, z1]) => Array.from({ length: 12 }, (_, i) => [Math.cos(((i + 0.5) / 12) * TAU) * w, y, (z0 + z1) / 2 + (Math.sin(((i + 0.5) / 12) * TAU) * (z1 - z0)) / 2]);
  loft(m, [point([0, -0.0595, 0.0742], 12), ...HEAD.map(oval), point([0, -0.0292, 0.076], 12)], {
    g: [0.25, 1],
    // sides 1-4 go over the crown, 0 and 5 run through the eye, 7-10 under the chin
    c: (band, i) => (i >= 1 && i <= 4 ? coat.crown : (i === 0 || i === 5) && coat.eyeStripe ? coat.eyeStripe : i >= 7 && i <= 10 && band < 4 ? coat.throat : coat.head),
  });

  // bill: broad and flat, a little wider towards the tip, with a dark nail and nostrils
  const bill = (y, w, z0, z1) => Array.from({ length: 8 }, (_, i) => {
    const a = ((i + 0.5) / 8) * TAU, c = Math.cos(a), s = Math.sin(a);
    return [Math.sign(c) * Math.abs(c) ** 0.6 * w, y, (z0 + z1) / 2 + (Math.sign(s) * Math.abs(s) ** 0.8 * (z1 - z0)) / 2];
  });
  loft(m, [bill(-0.0565, 0.0044, 0.0694, 0.0782), bill(-0.063, 0.0045, 0.0692, 0.0752), bill(-0.0695, 0.0052, 0.0692, 0.0732), bill(-0.0755, 0.0051, 0.0694, 0.0722), bill(-0.0785, 0.0034, 0.0697, 0.0713)], {
    c: (band, i) => (band === 1 && coat.saddle && i >= 1 && i <= 2 ? coat.saddle : coat.bill), caps: [null, coat.bill], g: [0.2, 1],
  });
  face(m, [[-0.0013, -0.0762, 0.0724], [0.0013, -0.0762, 0.0724], [0.001, -0.0789, 0.0714], [-0.001, -0.0789, 0.0714]], { c: 'black' });
  for (const s of [-1, 1]) {
    face(m, [[s * 0.0018, -0.0615, 0.0764], [s * 0.0027, -0.0615, 0.0758], [s * 0.0027, -0.0645, 0.0749], [s * 0.0018, -0.0645, 0.0755]], { c: 'trunkDark' });
    // eye: a dark bead with a glint
    const d = V.norm([s * 0.95, -0.24, 0.2]), c = [s * 0.0083, -0.0492, 0.0782];
    const u = V.norm(V.cross([0, 0, 1], d)), w = V.cross(d, u);
    const disc = (r, n, at) => Array.from({ length: n }, (_, i) => V.add(at, V.add(V.mul(u, Math.cos((i / n) * TAU) * r), V.mul(w, Math.sin((i / n) * TAU) * r))));
    face(m, disc(0.0019, 7, c), { c: 'black' }, null, d);
    face(m, disc(0.0006, 4, V.add(c, V.add(V.mul(d, 0.0006), V.add(V.mul(w, 0.0008), V.mul(u, -0.0005 * s))))), { c: 'white' }, null, d);
  }
  return m;
}

export const models = [
  {
    id: 'duck',
    title: 'Duck (drake)',
    category: 'pond',
    replaces: ['duck'],
    footprint: null,
    order: 95,
    notes: 'A mallard drake afloat, bill to the front: a glossy green head, white collar, chestnut breast, pale grey flanks and brown-grey back in small overlapping feathers, folded wings with a blue patch between white bars, long flight feathers crossed over a black rump with curled feathers, and a fan of pale tail feathers.',
    ground: false,
    build: () => duck(DRAKE),
  },
  {
    id: 'duck-hen',
    title: 'Duck (hen)',
    category: 'pond',
    replaces: [],
    footprint: null,
    order: 96,
    notes: 'The mallard hen: mottled brown feathers with pale fringes, a dark crown and a dark stripe through the eye, a buff throat, an orange bill with a dark saddle, and the same blue wing patch.',
    ground: false,
    build: () => duck(HEN),
  },
];
