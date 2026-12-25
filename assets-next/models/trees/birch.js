import { Mesh, V, rng } from 'kit/mesh.js';
import { tube, mass, card, mix, rad } from 'models/trees/_lib.js';

const PAL = { light: '#eef0c8', dark: '#829c70', warm: '#f6eaa6' };
const WHITE = '#efece3', TWIG = '#a39488';
const lerp = (a, b, t) => a + (b - a) * t;

/** Centre and radius of a trunk (points and radii, bottom to top) at height z. */
function trunkAt(pts, radii, z) {
  let i = 0;
  while (i < pts.length - 2 && pts[i + 1][2] < z) i++;
  const t = Math.min(1, Math.max(0, (z - pts[i][2]) / (pts[i + 1][2] - pts[i][2])));
  return { x: lerp(pts[i][0], pts[i + 1][0], t), y: lerp(pts[i][1], pts[i + 1][1], t), r: lerp(radii[i], radii[i + 1], t) };
}

/**
 * Dark lens-shaped scars wrapped round a birch trunk: each is [height, bearing in degrees, half-span in degrees,
 * half-height]. They follow the trunk's flat sides, a low ridge whose edges run into the bark, so nothing shows behind.
 */
function marks(m, pts, radii, sides, list) {
  const step = 360 / sides;
  // Where `tube` puts the trunk's first edge.
  const first = (Math.atan2(pts[1][0] - pts[0][0], pts[0][1] - pts[1][1]) * 180) / Math.PI;
  for (const [z, deg, span, hh] of list) {
    const bearings = [deg - span];
    for (let k = Math.ceil((deg - span - first) / step); first + k * step < deg + span; k++) {
      const edge = first + k * step;
      if (edge > deg - span + 8 && edge < deg + span - 8) bearings.push(edge);
    }
    bearings.push(deg + span);
    const P = (d, lift, dz) => {
      const { x, y, r } = trunkAt(pts, radii, z + dz);
      const off = (((d - first) % step) + step) % step;
      const side = (r * Math.cos(rad(step / 2))) / Math.cos(rad(off - step / 2)) + lift;
      return [x + Math.cos(rad(d)) * side, y + Math.sin(rad(d)) * side, z + dz];
    };
    const SUNK = -0.001, RIDGE = 0.0045;
    const cols = bearings.map((d, i) => {
      if (i === 0 || i === bearings.length - 1) return [P(d, SUNK, 0)];
      const h = hh * Math.sqrt(1 - ((d - deg) / span) ** 2);
      return [P(d, SUNK, -h), P(d, RIDGE, 0), P(d, SUNK, h)];
    });
    const o = { c: 'trunkBirchMark', g: 0.5 };
    for (let i = 0; i + 1 < cols.length; i++) {
      const [a, b] = [cols[i], cols[i + 1]];
      if (a.length === 1) {
        m.tri(a[0], b[0], b[1], o);
        m.tri(a[0], b[1], b[2], o);
      } else if (b.length === 1) {
        m.tri(a[0], b[0], a[1], o);
        m.tri(a[1], b[0], a[2], o);
      } else {
        m.poly([a[0], b[0], b[1], a[1]], o);
        m.poly([a[1], b[1], b[2], a[2]], o);
      }
    }
  }
}

/** Dark fissures climbing from the old bark at the foot onto the white: each is [bearing, half-span, height]. */
function fissures(m, pts, radii, z0, list) {
  for (const [deg, span, h] of list) {
    const a = trunkAt(pts, radii, z0), b = trunkAt(pts, radii, z0 + h);
    const P = (t, d, z, lift) => [t.x + Math.cos(rad(d)) * (t.r + lift), t.y + Math.sin(rad(d)) * (t.r + lift), z];
    // A ridge, its sides run into the bark.
    const foot = P(a, deg, z0, 0.006), top = P(b, deg + span * 0.2, z0 + h, -0.001);
    m.tri(P(a, deg - span, z0, -0.003), foot, top, { c: 'trunkBirchMark', g: 0.4 });
    m.tri(foot, P(a, deg + span, z0, -0.003), top, { c: 'trunkBirchMark', g: 0.4 });
  }
}

/** A white limb that turns into a dark twig arching over and hanging: returns the points of the hanging part. */
function bough(m, from, az, { rise, out, hang, r }) {
  const d = [Math.cos(rad(az)), Math.sin(rad(az))];
  const P = (o, z) => [from[0] + d[0] * o, from[1] + d[1] * o, from[2] + z];
  const elbow = P(out * 0.62, rise);
  tube(m, [from, P(out * 0.3, rise * 0.55), elbow], [r, r * 0.6], { sides: 4, c: 'plaster', tint: WHITE, cap: false });
  const droop = [elbow, P(out * 0.9, rise * 1.08), P(out * 1.06, rise * 0.86), P(out * 1.1, rise - hang)];
  tube(m, droop, [r * 0.55, r * 0.16], { sides: 3, tint: TWIG });
  return droop;
}

/** Curtains of hanging leaves along a drooping twig. */
function curtain(m, pts, { size, seed, crown, n }) {
  const rand = rng(seed);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.35) / n, k = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1)));
    const p = V.lerp(pts[k], pts[k + 1], t * (pts.length - 1) - k);
    const a = rand.range(0, Math.PI * 2);
    const nrm = [Math.cos(a), Math.sin(a), 0.25];
    const lit = Math.min(1, Math.max(0, (p[2] - crown.z[0]) / (crown.z[1] - crown.z[0]) + rand.range(-0.15, 0.15)));
    const out = V.norm(V.sub(p, crown.centre));
    card(m, [p[0], p[1], p[2] - size * 0.08], nrm, [0, 0, 1], size * rand.range(0.8, 1), size * rand.range(0.95, 1.2), { cell: 1, tint: mix(PAL.dark, PAL.light, lit), soft: V.norm([out[0] + nrm[0] * 0.4, out[1] + nrm[1] * 0.4, out[2] + 0.5]) });
  }
}

function birch() {
  const m = new Mesh();
  const pts = [[0, 0, 0], [0.004, 0, 0.07], [-0.012, 0.006, 0.3], [0.01, -0.006, 0.58], [-0.004, 0.004, 0.82], [0, 0, 1.02]];
  const radii = [0.042, 0.028, 0.024, 0.018, 0.011, 0.004];
  // The foot is old, dark and furrowed; above it the bark is white. The old bark ends in a shoulder that runs
  // into the white trunk, which starts level with it: the two skins never lie one over the other.
  tube(m, [pts[0], [0.003, 0, 0.05], [0.0033, 0, 0.057]], [radii[0] + 0.003, 0.033, 0.027], { sides: 7, tint: '#8f8a86', cap: false });
  tube(m, [[0.003, 0, 0.05], ...pts.slice(1)], [0.03, ...radii.slice(1)], { sides: 7, c: 'plaster', tint: WHITE });
  fissures(m, pts, radii, 0.045, [[25, 22, 0.05], [100, 14, 0.028], [155, 26, 0.1], [225, 16, 0.035], [285, 24, 0.07]]);
  marks(m, pts, radii, 7, [
    [0.15, 250, 64, 0.012], [0.2, 30, 50, 0.008], [0.25, 150, 46, 0.007], [0.31, 300, 56, 0.009], [0.37, 90, 44, 0.006],
    [0.43, 220, 52, 0.009], [0.49, 340, 44, 0.007], [0.56, 150, 46, 0.007], [0.62, 60, 40, 0.006], [0.68, 270, 44, 0.007],
    [0.75, 180, 40, 0.005], [0.8, 40, 40, 0.006],
  ]);

  const crown = { centre: [0, 0, 0.66], z: [0.4, 1.1] };
  // Ascending boughs whose ends arch over and weep: [height, bearing, rise, reach, length of the hanging end].
  const boughs = [
    [0.4, 200, 0.2, 0.17, 0.17],
    [0.46, 20, 0.22, 0.17, 0.19],
    [0.54, 110, 0.2, 0.16, 0.16],
    [0.6, 290, 0.2, 0.16, 0.17],
    [0.7, 240, 0.17, 0.13, 0.13],
    [0.76, 60, 0.16, 0.12, 0.12],
  ];
  boughs.forEach(([z, az, rise, out, hang], i) => {
    const t = trunkAt(pts, radii, z);
    const droop = bough(m, [t.x, t.y, z], az, { rise, out, hang, r: t.r * 0.62 });
    const top = droop[1];
    mass(m, { at: [top[0] * 0.86, top[1] * 0.86, top[2] - 0.01], r: [0.085, 0.085, 0.07], cards: 9, cell: 1, size: 0.12, seed: 50 + i, pal: PAL, crown, core: i % 2 ? false : 0, fill: 0.42, hang: true, low: -0.2, reach: 0.243 });
    curtain(m, droop.slice(1), { size: 0.1, seed: 70 + i, crown, n: 4 });
  });
  // The top of the crown.
  mass(m, { at: [0, 0, 0.99], r: [0.09, 0.09, 0.1], cards: 14, cell: 1, size: 0.115, seed: 61, pal: PAL, crown, core: 0, fill: 0.45, hang: true, low: -0.4 });
  mass(m, { at: [-0.01, 0.01, 0.84], r: [0.11, 0.11, 0.09], cards: 14, cell: 1, size: 0.12, seed: 62, pal: PAL, crown, core: 0, fill: 0.5, hang: true, low: -0.3 });
  return m;
}

function birchSmall() {
  const m = new Mesh();
  const pts = [[0, 0, 0], [0.003, 0.002, 0.2], [-0.004, 0, 0.42], [0.002, -0.002, 0.6], [0, 0, 0.72]];
  const radii = [0.02, 0.015, 0.011, 0.007, 0.003];
  tube(m, pts, radii, { sides: 6, c: 'plaster', tint: WHITE });
  marks(m, pts, radii, 6, [[0.06, 240, 60, 0.008], [0.12, 40, 50, 0.006], [0.19, 300, 50, 0.006], [0.26, 140, 46, 0.005], [0.33, 250, 46, 0.005], [0.4, 20, 44, 0.004]]);

  // Planted a few years ago: a mulched pit, two round stakes and a rubber tie.
  m.lathe([[0.115, 0.014], [0.108, 0.027], [0.05, 0.029], [0, 0.029]], { c: 'soil', tint: '#7a5c46', sides: 12, capBottom: false });
  for (const sx of [-1, 1]) {
    m.lathe([[0.0095, 0], [0.0095, 0.196], [0.006, 0.2], [0, 0.2]], { c: 'woodLight', sides: 6, at: [sx * 0.062, 0.004 * sx, 0], capBottom: false });
  }
  for (const sx of [-1, 1]) m.bar([sx * 0.074, sx * 0.005, 0.165], [sx * 0.004, 0, 0.165], 0.006, { c: 'rubber', d: 0.014 });

  const crown = { centre: [0, 0, 0.5], z: [0.3, 0.78] };
  // Short upswept twigs, each in a small spray of leaves.
  const twigs = [[0.3, 30, 0.1, 0.1], [0.35, 200, 0.11, 0.1], [0.42, 120, 0.1, 0.09], [0.47, 290, 0.1, 0.09], [0.54, 60, 0.08, 0.07], [0.58, 240, 0.08, 0.06]];
  twigs.forEach(([z, az, rise, out], i) => {
    const t = trunkAt(pts, radii, z), d = [Math.cos(rad(az)), Math.sin(rad(az))];
    const end = [t.x + d[0] * out, t.y + d[1] * out, z + rise];
    tube(m, [[t.x, t.y, z], [t.x + d[0] * out * 0.5, t.y + d[1] * out * 0.5, z + rise * 0.62], end], [t.r * 0.55, t.r * 0.18], { sides: 3, tint: TWIG });
    mass(m, { at: [end[0], end[1], end[2] + 0.01], r: [0.07, 0.07, 0.075], cards: 9, cell: 1, size: 0.1, seed: 80 + i, pal: PAL, crown, core: false, hang: true, low: -0.5 });
  });
  mass(m, { at: [0, 0, 0.67], r: [0.07, 0.07, 0.09], cards: 14, cell: 1, size: 0.1, seed: 90, pal: PAL, crown, core: 0, fill: 0.4, hang: true, low: -0.5 });
  return m;
}

export const models = [
  {
    id: 'birch',
    title: 'Birch',
    category: 'trees',
    replaces: ['birch'],
    footprint: [1, 1],
    order: 30,
    notes: 'A slender silver birch about 9 m tall: a white trunk with dark scars and an old furrowed foot, ascending boughs whose dark twigs arch over and weep, an airy crown of small hanging leaves.',
    build: birch,
  },
  {
    id: 'birch-small',
    title: 'Young birch',
    category: 'trees',
    replaces: ['birch-small'],
    footprint: [1, 1],
    order: 31,
    notes: 'A young birch about 6 m tall, a few years after planting: a thin white stem between two round stakes with a rubber tie, in a mulched pit, with short upswept twigs and a small upright crown.',
    build: birchSmall,
  },
];
