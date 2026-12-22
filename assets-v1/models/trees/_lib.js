import { rng } from 'kit/mesh.js';
import { limb, puff, grassBlade } from 'models/plants/_lib.js';

export { limb, puff };

/**
 * A crown: soft blobs shaded as one volume. Each blob is [x, y, z, r, swatch, detail?, squash?];
 * the swatch gradient runs across the whole crown (gz) and the normals aim away from `centre`.
 */
export function crown(m, blobs, { gz, centre, g = [0, 1], jitter = 0.13, seed = 1 }) {
  blobs.forEach(([x, y, z, r, c, detail = 1, squash = 0.9], i) => {
    m.blob(r, { c, detail, seed: seed * 11 + i * 3, jitter, at: [x, y, z], s: [1, 1, squash], rz: (seed * 37 + i * 71) % 360, centre, g, gz });
  });
}

/** Roots spreading from the foot of a trunk and diving into the ground. */
export function roots(m, { n = 5, r0 = 0.08, r1 = 0.2, z = 0.14, thick = 0.045, c = 'trunk', gz, g, seed = 1, sides = 5, segs = 2 }) {
  const rnd = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = ((i + rnd.range(-0.25, 0.25)) / n) * Math.PI * 2 + seed;
    const reach = r1 * rnd.range(0.82, 1.08);
    const d = [Math.cos(a), Math.sin(a)];
    const top = [d[0] * r0 * 0.4, d[1] * r0 * 0.4, z * rnd.range(0.9, 1.2)], toe = [d[0] * reach, d[1] * reach, -0.01];
    if (segs === 1) limb(m, [top, toe], [thick, thick * 0.42], { c, sides, gz, g });
    else limb(m, [top, [d[0] * (r0 + reach) * 0.5, d[1] * (r0 + reach) * 0.5, z * 0.42], toe], [thick, thick * 0.74, thick * 0.4], { c, sides, gz, g });
  }
}

/** A skirt of longer, darker grass around the foot of a tree, where the mower does not reach. */
export function footGrass(m, { r = 0.12, n = 7, h = 0.07, seed = 1, c = 'grassBlade', g = [0.1, 0.85] }) {
  const rnd = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = ((i + rnd.range(-0.3, 0.3)) / n) * 360 + seed * 20;
    const rr = r * rnd.range(0.85, 1.2);
    grassBlade(m, { at: [Math.cos((a * Math.PI) / 180) * rr, Math.sin((a * Math.PI) / 180) * rr, 0], h: h * rnd.range(0.7, 1.15), w: h * 0.2, dir: a + rnd.range(-35, 35), lean: rnd.range(0.2, 0.5), c, g });
  }
}

/**
 * One tier of conifer boughs: a soft bell whose lower edge hangs in ragged points.
 * z: height of the rim, h: height of the tier, r: reach of the bough tips, rTop: radius where it meets the trunk,
 * n: number of tips. The swatch runs light at the tips to dark under the tier above.
 */
export function boughTier(m, { z, h, r, rTop = 0.02, n = 7, c = 'pine', g = [1, 0.2], seed = 1, droop = 0.05, notch = 0.3, phase = 0, belly = 0.6 }) {
  const rnd = rng(seed);
  const k = n * 2;
  const rings = [[], [], []];
  for (let i = 0; i < k; i++) {
    const a = ((i + phase) / k) * Math.PI * 2;
    const d = [Math.cos(a), Math.sin(a)];
    const tip = i % 2 === 0;
    const rr = tip ? r * rnd.range(0.86, 1.04) : r * (1 - notch * rnd.range(0.75, 1.1));
    const zz = tip ? z - droop * rnd.range(0.4, 1.2) : z + h * 0.14;
    const rs = (rTop + (r - rTop) * belly) * (tip ? 1.04 : 0.94);
    rings[0].push({ p: [d[0] * rr, d[1] * rr, zz], d });
    rings[1].push({ p: [d[0] * rs, d[1] * rs, z + h * 0.5], d });
    rings[2].push({ p: [d[0] * rTop, d[1] * rTop, z + h], d });
  }
  const slope = (a, b) => {
    const dr = Math.hypot(b.p[0], b.p[1]) - Math.hypot(a.p[0], a.p[1]), dz = b.p[2] - a.p[2];
    const l = Math.hypot(dr, dz) || 1;
    return [dz / l, -dr / l];
  };
  const normal = (ring, i) => {
    const v = rings[ring][i];
    const lo = slope(rings[Math.max(0, ring - 1)][i], rings[Math.max(1, ring)][i]);
    const hi = slope(rings[Math.min(1, ring)][i], rings[Math.min(2, ring + 1)][i]);
    const nr = lo[0] + hi[0], nz = lo[1] + hi[1];
    const l = Math.hypot(nr, nz) || 1;
    return [(v.d[0] * nr) / l, (v.d[1] * nr) / l, nz / l];
  };
  const gz = [z - droop, z + h];
  for (let ring = 0; ring < 2; ring++) {
    for (let i = 0; i < k; i++) {
      const j = (i + 1) % k;
      m.poly([rings[ring][i].p, rings[ring][j].p, rings[ring + 1][j].p, rings[ring + 1][i].p], { c, g, gz, n: [normal(ring, i), normal(ring, j), normal(ring + 1, j), normal(ring + 1, i)] });
    }
  }
}
