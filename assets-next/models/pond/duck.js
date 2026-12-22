import { Mesh, V } from 'kit/mesh.js';
import { face, loft, TAU } from 'models/pond/_lib.js';

const lerp = (a, b, t) => a + (b - a) * t;

// The body's sections from tail to breast: [y, half width, keel, back].
const HULL = [
  [0.057, 0.008, 0.031, 0.04],
  [0.045, 0.017, 0.02, 0.043],
  [0.029, 0.0255, 0.008, 0.0465],
  [0.008, 0.03, 0.001, 0.049],
  [-0.014, 0.031, 0, 0.049],
  [-0.032, 0.028, 0.001, 0.0455],
  [-0.046, 0.0195, 0.007, 0.038],
];
const TAIL = [0, 0.066, 0.04], BREAST = [0, -0.0535, 0.021];

// The section at y, between the listed ones.
function sectionAt(y) {
  for (let i = 0; i < HULL.length - 1; i++) {
    const a = HULL[i], b = HULL[i + 1];
    if (y <= a[0] && y >= b[0]) return a.map((v, k) => lerp(v, b[k], (a[0] - y) / (a[0] - b[0])));
  }
  return y > HULL[0][0] ? HULL[0] : HULL[HULL.length - 1];
}

const SIDES = 10;
// Corner i of the body's section at y (0 and 9 on the keel, 2 at the widest point of the right side, 4 and 5
// on the back); `lift` stands it off the skin.
function corner(y, i, lift = 0) {
  const [, w, z0, z1] = sectionAt(y);
  const a = ((i + 0.5) / SIDES) * TAU - Math.PI / 2;
  const zc = z0 + (z1 - z0) * 0.44;
  const c = Math.cos(a), s = Math.sin(a);
  // the two lowest corners sit on the keel line, so the model's base is the keel
  return [c * (w * (s < 0 ? 0.92 : 1) + lift), y, s < -0.9 ? z0 : zc + s * ((s < 0 ? zc - z0 : z1 - zc) + lift)];
}
const hull = ([y]) => Array.from({ length: SIDES }, (_, i) => corner(y, i));
const point = (p, n) => Array.from({ length: n }, () => p);

const GREY = { c: 'duckBody', tint: '#d6d8da' };
const MANTLE = { c: 'woodGrey', tint: '#cfc4b8' };
const WING = { c: 'woodGrey', tint: '#e6dfd6' };
const CHESTNUT = { c: 'duckBrown', tint: '#b8948a' };

// A folded wing on the right (mirror: −1 for the left): a shell over the body's shoulder, from corner 3
// (above the flank) to corner 4 (beside the spine), swelling off the skin and standing clear of it
// towards the tip, which lies over the rump. Greyer below, with the blue wing patch at the back.
function wing(m, mirror) {
  // [y, lift of the lower edge, the middle, the upper edge]
  const rows = [[-0.02, 0.0004, 0.0032, 0.0006], [0.001, 0.0008, 0.004, 0.0008], [0.022, 0.0016, 0.004, 0.001], [0.04, 0.0026, 0.0038, 0.0016]];
  const P = (y, i, lift) => {
    const p = corner(y, i, lift);
    return [p[0] * mirror, p[1], p[2]];
  };
  const rings = [point(P(-0.036, 3.5, 0.0008), 3), ...rows.map(([y, lo, mid, hi]) => [P(y, 2.9, lo), P(y, 3.45, mid), P(y, 4, hi)]), point(P(0.0555, 3.7, 0.0045), 3)];
  for (let j = 0; j < rings.length - 1; j++) {
    for (let i = 0; i < 2; i++) {
      const pts = [rings[j][i], rings[j][i + 1], rings[j + 1][i + 1], rings[j + 1][i]].filter((p, k, all) => V.len(V.sub(p, all[(k + 1) % all.length])) > 1e-7);
      const colour = j === 4 ? { c: 'trunkDark' } : i === 0 && j === 3 ? { c: 'signBlue', tint: '#a8a4c4' } : i === 0 ? WING : MANTLE;
      const mid = V.mul(pts.reduce((a, q) => V.add(a, q), [0, 0, 0]), 1 / pts.length);
      face(m, pts, { ...colour, g: [0.3, 1], gz: [0.02, 0.055] }, pts.map((q) => V.norm(V.sub(q, [0, q[1], 0.022]))), V.sub(mid, [0, mid[1], 0.022]));
    }
  }
}

// A mallard drake afloat, bill towards −y. Pale flanks and grey wings, so the game's brown tint makes a hen of it.
function duck() {
  const m = new Mesh();
  // Rings from the tail to the breast. Sides run right bilge, right flank lower and upper, under the right wing,
  // the back, under the left wing, left flank upper and lower, left bilge, keel.
  const rings = [point(TAIL, SIDES), ...HULL.map(hull), point(BREAST, SIDES)];
  const coat = (band, side) => {
    if (band === 0) return side >= 3 && side <= 5 ? { c: 'duckBody' } : { c: 'white' };
    if (band === 1) return { c: 'black' };
    if (band >= 6) return CHESTNUT;
    if (side >= 3 && side <= 5) return band === 2 ? { c: 'black' } : MANTLE;
    if (band === 5 && (side === 0 || side >= 8)) return CHESTNUT;
    return GREY;
  };
  loft(m, rings, { c: coat, gz: [0, 0.052] });
  wing(m, 1);
  wing(m, -1);

  // the drake's curled tail feathers
  face(m, [[-0.0014, 0.052, 0.0435], [0.0014, 0.052, 0.0435], [0.0012, 0.0585, 0.0485], [-0.0012, 0.0585, 0.0485]], { c: 'black' });
  face(m, [[-0.0012, 0.0585, 0.0485], [0.0012, 0.0585, 0.0485], [0, 0.055, 0.0525]], { c: 'black' }, null, [0, 1, 0.3]);

  // neck: chestnut below the white ring, green above
  const neck = (y, z, r) => Array.from({ length: 6 }, (_, i) => [Math.cos((i / 6) * TAU) * r, y + Math.sin((i / 6) * TAU) * r * 1.1, z]);
  loft(m, [neck(-0.035, 0.036, 0.013), neck(-0.0385, 0.0525, 0.0089), neck(-0.039, 0.0555, 0.0086), neck(-0.04, 0.068, 0.008)], {
    c: (band) => [CHESTNUT, { c: 'white' }, { c: 'duckHead' }][band],
    g: [0.3, 1],
  });

  // head: sections from the bill back to the nape: [y, half width, chin, crown]
  const HEAD = [[-0.0555, 0.0056, 0.0682, 0.0802], [-0.0485, 0.0085, 0.0661, 0.0852], [-0.041, 0.0091, 0.0656, 0.0868], [-0.034, 0.0075, 0.067, 0.0845]];
  const oval = ([y, w, z0, z1]) => Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * TAU) * w, y, (z0 + z1) / 2 + (Math.sin((i / 8) * TAU) * (z1 - z0)) / 2]);
  loft(m, [point([0, -0.0595, 0.0742], 8), ...HEAD.map(oval), point([0, -0.029, 0.0762], 8)], { c: 'duckHead', g: [0.25, 1] });

  // bill: broad and flat, a little wider towards the tip
  const bill = (y, w, z0, z1) => [[-w, y, z0], [w, y, z0], [w * 0.8, y, z1], [-w * 0.8, y, z1]];
  loft(m, [bill(-0.056, 0.0046, 0.0694, 0.0776), bill(-0.068, 0.0052, 0.0692, 0.0734), bill(-0.0765, 0.0045, 0.0695, 0.0717), bill(-0.078, 0.0028, 0.0698, 0.0711)], { c: 'duckBill', caps: [null, 'duckBill'], g: [0.2, 1] });

  for (const s of [-1, 1]) {
    const c = [s * 0.0077, -0.0505, 0.0795];
    const d = V.norm([s * 0.9, -0.25, 0.35]);
    const u = V.norm(V.cross([0, 0, 1], d)), w = V.cross(d, u);
    const eye = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([a, b]) => V.add(c, V.add(V.mul(u, a * 0.0018), V.mul(w, b * 0.0018))));
    face(m, eye, { c: 'black' }, eye.map(() => d), d);
  }
  return m;
}

export const models = [
  {
    id: 'duck',
    title: 'Duck',
    category: 'pond',
    replaces: ['duck'],
    footprint: null,
    order: 95,
    notes: 'A mallard drake afloat, bill to the front, with real proportions: a green head with a sloping forehead and a broad flat bill, a white neck ring, chestnut breast, pale grey flanks, folded wings raised off the back with a blue patch, black rump with curled feathers and a pale tail. Soft-shaded; the game tints it brown for hens.',
    ground: false,
    build: duck,
  },
];
