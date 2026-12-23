// Shared foliage helpers for the trees and plants: welded bark limbs, cut-out sprays laid over any grid
// of points, and leafy masses whose cards are tinted and shaded as one crown.
import { V, rng } from 'kit/mesh.js';
import { MATERIALS } from 'kit/materials.gen.js';
import { puff } from 'models/plants/_lib.js';

const hex = (h) => (typeof h === 'string' ? [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) : h);
export const mix = (a, b, t) => {
  const x = hex(a), y = hex(b);
  return x.map((v, i) => v + (y[i] - v) * t);
};
const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const rad = (d) => (d * Math.PI) / 180;

/**
 * A soft round limb through `pts` with its own radius at every point (a list, or [first, last]), welded at
 * the bends and wrapped in a tiling material. o.sides (default 6), o.cap closes the far end (default true).
 */
export function tube(m, pts, radii, { sides = 6, c = 'bark', tint, cap = true } = {}) {
  const last = pts.length - 1;
  const rs = radii.length === pts.length ? radii : pts.map((_, i) => radii[0] + ((radii[1] - radii[0]) * i) / last);
  const frames = [];
  let x = null;
  for (let i = 0; i <= last; i++) {
    const z = V.norm(V.sub(pts[Math.min(last, i + 1)], pts[Math.max(0, i - 1)]));
    if (!x) {
      x = V.cross([0, 0, 1], z);
      if (V.len(x) < 1e-6) x = [1, 0, 0];
    }
    x = V.norm(V.sub(x, V.mul(z, V.dot(x, z))));
    frames.push({ o: pts[i], x, y: V.cross(z, x), r: rs[i] });
  }
  const run = [0];
  for (let k = 1; k <= last; k++) run.push(run[k - 1] + V.len(V.sub(pts[k], pts[k - 1])));
  // The texture wraps a whole number of times round the thickest part.
  const tile = MATERIALS[c] ? MATERIALS[c].scale : 1;
  const girth = Math.max(1, Math.round((2 * Math.PI * Math.max(...rs)) / tile)) * tile;
  const ring = (f, i) => {
    const a = (i * 2 * Math.PI) / sides;
    const d = V.add(V.mul(f.x, Math.cos(a)), V.mul(f.y, Math.sin(a)));
    return [V.add(f.o, V.mul(d, f.r)), d];
  };
  return m._prim({ c, tint }, (emit) => {
    for (let k = 0; k < last; k++) {
      for (let i = 0; i < sides; i++) {
        const [p0, n0] = ring(frames[k], i), [p1, n1] = ring(frames[k], i + 1);
        const [p2, n2] = ring(frames[k + 1], i + 1), [p3, n3] = ring(frames[k + 1], i);
        const a = (i / sides) * girth, b = ((i + 1) / sides) * girth;
        emit([p0, p1, p2, p3], [n0, n1, n2, n3], [[a, run[k]], [b, run[k]], [b, run[k + 1]], [a, run[k + 1]]]);
      }
    }
    if (cap && frames[last].r > 1e-4) {
      for (let i = 1; i < sides - 1; i++) emit([ring(frames[last], 0)[0], ring(frames[last], i)[0], ring(frames[last], i + 1)[0]]);
    }
  });
}

/**
 * One cell of the leaf-spray sheet laid over a grid of points: `rows` run from the spray's base to its tip,
 * each row left to right as seen from the side that should face out. 0 broad leaves, 1 small hanging
 * leaves, 2 conifer needles, 3 flowering shrub. o.n: one shading normal for the whole spray.
 */
export function spray(m, rows, { cell = 0, tint, n = null } = {}) {
  const cx = cell % 2, cy = cell >> 1;
  const R = rows.length - 1, C = rows[0].length - 1;
  const uv = (c, r) => [(cx + c / C) / 2, 1 - (cy + 1 - r / R) / 2];
  return m._prim({ c: 'leafcard', tint, g: 1 }, (emit) => {
    for (let r = 0; r < R; r++) {
      for (let c = 0; c < C; c++) {
        emit([rows[r][c], rows[r][c + 1], rows[r + 1][c + 1], rows[r + 1][c]], n ? [n, n, n, n] : null, [uv(c, r), uv(c + 1, r), uv(c + 1, r + 1), uv(c, r + 1)]);
      }
    }
  });
}

/** A flat spray centred on `p` and facing `n`, its leaves growing towards `grow` (projected into the card). */
export function card(m, p, n, grow, w, h, { cell = 0, tint, soft = null } = {}) {
  const nn = V.norm(n);
  let v = V.sub(grow, V.mul(nn, V.dot(grow, nn)));
  if (V.len(v) < 1e-3) v = V.cross(nn, Math.abs(nn[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]);
  v = V.norm(v);
  const u = V.cross(v, nn);
  const P = (a, b) => [p[0] + u[0] * a * w + v[0] * b * h, p[1] + u[1] * a * w + v[1] * b * h, p[2] + u[2] * a * w + v[2] * b * h];
  return spray(m, [[P(-0.5, -0.5), P(0.5, -0.5)], [P(-0.5, 0.5), P(0.5, 0.5)]], { cell, tint, n: soft });
}

/**
 * One leafy mass of a crown: a dark inner body in the 'leaves' texture and `cards` sprays set over it,
 * tilted every way so some always face the camera at the outline.
 *   r: radius or [rx, ry, rz]; size: a card's edge; pal: { light, dark, warm } tints (sunlit, shaded, and an
 *   occasional off-hue spray); crown: { centre, z: [bottom, top] } of the whole tree, so the masses are lit
 *   and shaded as one volume; core: detail of the inner blob (0 = 20 triangles, 'puff' = 32, 1 = 80) or false;
 *   low: how far under the equator the sprays go (−1..1); tilt: how far the sprays turn off the surface;
 *   hang: the sprays keep their top up (hanging leaves); reach: no spray goes further than this from the z axis;
 *   sink: sets the sprays that much deeper into the mass (a share of its radius).
 */
export function mass(m, { at, r, cards = 20, cell = 0, size = 0.15, seed = 1, pal, crown = null, core = 1, low = -0.5, tilt = 1.0, lift = 0.35, fill = 0.78, hang = false, reach = 0, coreTint = null, sink = 0 }) {
  const R = typeof r === 'number' ? [r, r, r] : r;
  const rand = rng(seed * 131 + 7);
  const centre = crown ? crown.centre : at;
  const z0 = crown ? crown.z[0] : at[2] - R[2], z1 = crown ? crown.z[1] : at[2] + R[2];
  if (core !== false) {
    const body = { c: 'leaves', tint: coreTint || mix(pal.dark, pal.light, 0.22), seed, jitter: 0.16, at, s: R.map((x) => x * fill), rz: seed * 47, uv: { scale: 0.5 } };
    if (core === 'puff') puff(m, 1, body);
    else m.blob(1, { ...body, detail: core });
  }
  for (let i = 0; i < cards; i++) {
    const z = 1 - ((i + 0.5) / cards) * (1 - low), ring = Math.sqrt(Math.max(0, 1 - z * z)), a = i * 2.399963 + rand() * 0.6 + seed;
    const dir = [ring * Math.cos(a), ring * Math.sin(a), z];
    const k = 0.84 - sink + 0.24 * rand();
    const p = [at[0] + dir[0] * R[0] * k, at[1] + dir[1] * R[1] * k, at[2] + dir[2] * R[2] * k];
    const j = () => rand() - 0.5;
    const s = size * (0.74 + 0.5 * rand());
    const far = Math.hypot(p[0], p[1]) + s * 0.62;
    if (reach && far > reach) {
      const q = Math.max(0, reach - s * 0.62) / Math.hypot(p[0], p[1]);
      p[0] *= q;
      p[1] *= q;
    }
    const n = V.norm([dir[0] + j() * tilt, dir[1] + j() * tilt, dir[2] * 0.8 + lift + j() * tilt * 0.6]);
    const grow = hang ? [j() * 0.5, j() * 0.5, 1] : [dir[0] * 0.6 + j(), dir[1] * 0.6 + j(), 0.45 + j() * 0.6];
    const out = V.norm(V.sub(p, centre));
    const lit = clamp01(0.62 * ((p[2] - z0) / (z1 - z0)) + 0.38 * (0.5 + 0.5 * dir[2]) + 0.24 * j());
    let tint = mix(pal.dark, pal.light, lit);
    if (pal.warm && rand() < 0.22) tint = mix(tint, mix(pal.dark, pal.warm, lit), 0.7);
    const soft = V.norm([out[0] + n[0] * 0.35, out[1] + n[1] * 0.35, out[2] + n[2] * 0.35 + 0.4]);
    card(m, p, n, grow, s, s, { cell, tint, soft });
  }
}

/** Buttress roots running from the foot of a trunk into the ground. */
export function roots(m, { n = 5, r0 = 0.05, r1 = 0.16, z = 0.1, thick = 0.03, seed = 1, sides = 5, tint, c = 'bark' }) {
  const rand = rng(seed * 17 + 3);
  for (let i = 0; i < n; i++) {
    const a = ((i + rand.range(-0.25, 0.25)) / n) * Math.PI * 2 + seed;
    const reach = r1 * rand.range(0.8, 1.1), d = [Math.cos(a), Math.sin(a)];
    const from = [d[0] * r0, d[1] * r0, z * rand.range(0.85, 1.2)], to = [d[0] * reach, d[1] * reach, -0.01];
    // The root starts as a point inside the trunk, so its top is closed where a corner of it shows.
    const tip = V.sub(from, V.mul(V.norm(V.sub(to, from)), thick * 0.9));
    tube(m, [tip, from, to], [0, thick, thick * 0.4], { sides, tint, c, cap: false });
  }
}
