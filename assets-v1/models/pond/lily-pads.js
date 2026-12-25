import { Mesh, V } from 'kit/mesh.js';
import { face, TAU } from 'models/pond/_lib.js';

const THICK = 0.005;
const DOME = 0.0012;
const NOTCH = 0.34; // half angle of a pad's notch, radians

// A round pad with a V notch towards `turn` (degrees): a slightly domed top that is paler at the heart, a dark rim.
function pad(m, x, y, r, turn, sides, c = 'lilyPad') {
  const a0 = (turn * Math.PI) / 180;
  const rim = Array.from({ length: sides + 1 }, (_, k) => {
    const a = a0 + NOTCH + (k / sides) * (TAU - 2 * NOTCH);
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });
  const outline = [[x + Math.cos(a0) * r * 0.24, y + Math.sin(a0) * r * 0.24], ...rim];
  const heart = [x - Math.cos(a0) * r * 0.08, y - Math.sin(a0) * r * 0.08, THICK + DOME];
  const soft = (p) => V.norm([(p[0] - x) / r * 0.3, (p[1] - y) / r * 0.3, 1]);
  const n = outline.length;
  for (let k = 0; k < n; k++) {
    const a = outline[k], b = outline[(k + 1) % n];
    face(m, [heart, [...a, THICK], [...b, THICK]], { c, g: [0.4, 1], gz: [THICK, THICK + DOME] }, [[0, 0, 1], soft(a), soft(b)]);
    const out = V.norm([b[1] - a[1], a[0] - b[0], 0]);
    face(m, [[...a, 0], [...b, 0], [...b, THICK], [...a, THICK]], { c, g: [0, 0.4] }, null, out);
  }
}

// A petal: a kite from the flower's heart out to its tip, cupped along the midrib.
function petal(m, x, y, dir, o) {
  const a = (dir * Math.PI) / 180;
  const at = (r, side, z) => [x + Math.cos(a) * r - Math.sin(a) * side, y + Math.sin(a) * r + Math.cos(a) * side, z];
  const base = at(o.r0, 0, o.z0), tip = at(o.r1, 0, o.z1);
  const mid = (o.r0 + o.r1) * 0.5, zm = o.z0 + (o.z1 - o.z0) * 0.62 + o.w * 0.35;
  const left = at(mid, o.w, zm), right = at(mid, -o.w, zm);
  const opt = { c: o.c, g: o.g || [0.2, 1], gz: [o.z0, o.z1] };
  for (const tri of [[base, right, tip], [base, tip, left]]) {
    let n = V.norm(V.cross(V.sub(tri[1], tri[0]), V.sub(tri[2], tri[0])));
    if (n[2] < 0) n = V.mul(n, -1);
    const soft = V.norm(V.add(n, [0, 0, 0.6]));
    face(m, tri, opt, [soft, soft, soft]);
  }
}

// An open water lily floating at z0: three whorls of petals round a yellow heart.
function lily(m, x, y, z0) {
  for (let k = 0; k < 8; k++) petal(m, x, y, k * 45, { c: 'flowerWhite', r0: 0.006, r1: 0.052, w: 0.016, z0: z0 + 0.001, z1: z0 + 0.015 });
  for (let k = 0; k < 6; k++) petal(m, x, y, k * 60 + 22, { c: 'flowerWhite', r0: 0.005, r1: 0.037, w: 0.013, z0: z0 + 0.005, z1: z0 + 0.031, g: [0.45, 1] });
  for (let k = 0; k < 4; k++) petal(m, x, y, k * 90 + 50, { c: 'flowerPink', r0: 0.004, r1: 0.02, w: 0.0095, z0: z0 + 0.009, z1: z0 + 0.043, g: [0.5, 1] });
  m.cone(0.009, 0.02, { c: 'flowerCentre', sides: 5, at: [x, y, z0 + 0.011] });
}

// A closed bud standing just clear of the water on a short stalk.
function bud(m, x, y) {
  m.group({ at: [x, y, 0], ry: 14, rz: 40 }, () => {
    m.lathe([[0.006, 0], [0.0125, 0.016]], { c: 'stem', sides: 4, smooth: 'all', capTop: false, capBottom: false });
    m.lathe([[0.0125, 0.016], [0.01, 0.031], [0, 0.046]], { c: 'flowerPink', sides: 4, smooth: 'all', g: [0.3, 1] });
  });
}

// A frog sunning itself: a squat body tipped up at the head (towards `turn` degrees), eyes, folded hind legs.
function frog(m, x, y, turn) {
  m.group({ at: [x, y, THICK + DOME], rz: turn }, () => {
    m.blob(0.013, { c: 'leafLime', detail: 0, jitter: 0.05, seed: 4, s: [1.05, 1.45, 0.78], at: [0, 0, 0.0085], rx: -16 });
    for (const sx of [-1, 1]) {
      m.cone(0.0042, 0.0055, { c: 'flowerCentre', sides: 4, smooth: 'all', at: [sx * 0.0068, -0.0105, 0.0135] });
      face(m, [[sx * 0.008, 0.008, 0.0005], [sx * 0.023, 0.002, 0.0005], [sx * 0.012, 0.015, 0.009]], { c: 'leafLime', g: [0, 0.6] });
    }
  });
}

function padsA() {
  const m = new Mesh();
  pad(m, -0.075, 0.055, 0.085, -30, 10);
  pad(m, 0.085, -0.015, 0.068, -140, 9, 'leaf');
  pad(m, -0.03, -0.105, 0.058, 115, 8);
  frog(m, -0.088, 0.066, 150);
  return m;
}

function padsB() {
  const m = new Mesh();
  pad(m, -0.105, 0.085, 0.058, -60, 7, 'leaf');
  pad(m, 0.02, 0.11, 0.05, -170, 7);
  pad(m, 0.12, 0.02, 0.062, 70, 7);
  pad(m, -0.05, -0.045, 0.07, -150, 8);
  pad(m, 0.075, -0.115, 0.052, -10, 6, 'leaf');
  bud(m, 0.036, 0.022);
  return m;
}

function padsC() {
  const m = new Mesh();
  pad(m, -0.062, 0.05, 0.09, -62, 10);
  pad(m, 0.105, 0.06, 0.056, 155, 8, 'leaf');
  pad(m, 0.04, -0.105, 0.066, 45, 9);
  lily(m, 0.024, -0.012, 0.001);
  return m;
}

const common = { category: 'pond', footprint: [1, 1], ground: false };

export const models = [
  {
    ...common,
    id: 'lily-pads-a',
    title: 'Lily pads, three',
    replaces: ['lily-pads-a'],
    order: 60,
    notes: 'Three notched pads in two greens, paler at the heart, with a small frog sunning itself on the biggest. Floats: 0.005 thick, underside at z = 0.',
    build: padsA,
  },
  {
    ...common,
    id: 'lily-pads-b',
    title: 'Lily pads, five',
    replaces: ['lily-pads-b'],
    order: 61,
    notes: 'Five smaller pads in a loose ring with a pink bud rising between them.',
    build: padsB,
  },
  {
    ...common,
    id: 'lily-pads-c',
    title: 'Lily pads, in flower',
    replaces: ['lily-pads-c'],
    order: 62,
    notes: 'Three pads and an open water lily floating between them: white petals in two whorls, a blush of pink round a yellow heart.',
    build: padsC,
  },
];
