import { Mesh, V } from 'kit/mesh.js';
import { face, loft, TAU } from 'models/pond/_lib.js';

// A body section at y: eight points round an egg that is flat underneath. w: half width; z0 / z1: keel and back.
function hull(y, w, z0, z1) {
  const zc = z0 + (z1 - z0) * 0.44, up = z1 - zc, down = zc - z0;
  return Array.from({ length: 8 }, (_, i) => {
    const a = ((i + 0.5) / 8) * TAU - Math.PI / 2;
    const s = Math.sin(a);
    // the two lowest points sit exactly on the keel line, so the model's base is z0
    return [Math.cos(a) * w * (s < 0 ? 0.92 : 1), y, s < -0.9 ? z0 : zc + s * (s < 0 ? down : up)];
  });
}
const point = (y, z) => Array.from({ length: 8 }, () => [0, y, z]);

// A mallard drake afloat, bill towards −y. Pale flanks and grey wings, so the game's brown tint makes a hen of it.
function duck() {
  const m = new Mesh();
  // Rings from the tail to the breast. Sides run right bilge, right flank, right wing, back, left wing, left flank, left bilge, keel.
  const rings = [point(0.066, 0.046), hull(0.054, 0.013, 0.03, 0.047), hull(0.036, 0.028, 0.012, 0.047), hull(0.017, 0.036, 0.004, 0.05), hull(-0.018, 0.04, 0, 0.051), hull(-0.04, 0.033, 0.002, 0.048), hull(-0.055, 0.017, 0.012, 0.04), point(-0.06, 0.025)];
  const wing = (band, side) => {
    if (band <= 0) return 'white';
    if (band === 1) return 'black';
    if (band >= 5) return 'duckBrown';
    const upper = side === 2 || side === 4;
    if (band === 2 && upper) return 'signBlue';
    if (side === 3) return 'greyMid';
    if (upper) return 'woodGrey';
    return 'duckBody';
  };
  loft(m, rings, { c: wing, gz: [0, 0.052] });

  // the drake's curled tail feather
  face(m, [[-0.004, 0.055, 0.046], [0.004, 0.055, 0.046], [0.0035, 0.064, 0.056], [-0.0035, 0.064, 0.056]], { c: 'black' });
  face(m, [[-0.0035, 0.064, 0.056], [0.0035, 0.064, 0.056], [0, 0.055, 0.063]], { c: 'black' }, null, [0, 1, 0.2]);

  // neck with its white ring, head, bill, eyes
  const neck = (z, y, r) => Array.from({ length: 6 }, (_, i) => [Math.cos((i / 6) * TAU) * r, y + Math.sin((i / 6) * TAU) * r, z]);
  loft(m, [neck(0.04, -0.038, 0.0155), neck(0.05, -0.04, 0.0125), neck(0.056, -0.041, 0.0115), neck(0.066, -0.042, 0.012)], {
    c: (band) => ['duckBrown', 'white', 'duckHead'][band],
    g: [0.3, 1],
  });
  m.sphere(0.0195, { c: 'duckHead', seg: 8, rings: 5, at: [0, -0.045, 0.074], s: [0.95, 1.12, 0.95], g: [0.25, 1] });
  const bill = (y, w, z0, z1) => [[-w, y, z0], [w, y, z0], [w, y, z1], [-w, y, z1]];
  loft(m, [bill(-0.06, 0.0085, 0.066, 0.076), bill(-0.071, 0.0095, 0.0655, 0.071), bill(-0.078, 0.007, 0.066, 0.069)], { c: 'duckBill', caps: [null, 'duckBill'], g: [0.2, 1] });
  const HEAD = [0, -0.045, 0.074], R = [0.0185, 0.0218, 0.0185];
  for (const s of [-1, 1]) {
    const d = V.norm([s * 0.84, -0.4, 0.36]);
    const c = [HEAD[0] + d[0] * R[0] * 1.005, HEAD[1] + d[1] * R[1] * 1.005, HEAD[2] + d[2] * R[2] * 1.005];
    const u = V.norm(V.cross([0, 0, 1], d)), w = V.cross(d, u);
    const eye = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([a, b]) => V.add(c, V.add(V.mul(u, a * 0.0034), V.mul(w, b * 0.0034))));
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
    notes: 'A mallard drake afloat, bill to the front: green head, white neck ring, chestnut breast, pale flanks, grey wings with a blue patch, black rump with a curled feather. Soft-shaded; the game tints it brown for hens.',
    ground: false,
    build: duck,
  },
];
