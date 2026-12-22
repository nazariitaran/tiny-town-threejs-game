// Foliage for the realistic pass: crowns made of a few dark inner masses wrapped in cut-out leaf cards,
// so a tree or a shrub gets a leafy outline and depth without thousands of triangles.
import { V, rng } from './mesh.js';

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const mixHex = (a, b, t) => {
  const x = hex(a), y = hex(b);
  return x.map((v, i) => v + (y[i] - v) * t);
};

/**
 * One leafy mass centred on `at`: an inner blob in the 'leaves' texture and `cards` cut-out sprays set
 * over its surface, leaning outwards and up.
 *   r: radius or [rx, ry, rz]; cell: which spray of the leafcard sheet (0 broad leaves, 1 small hanging
 *   leaves, 2 conifer needles, 3 flowering shrub); size: a card's edge; light / dark: tints for the sunlit
 *   top and the shaded underside; inner: false leaves the blob out (thin, airy crowns).
 */
export function leafMass(m, { at = [0, 0, 0], r = 0.3, cards = 24, cell = 0, size = 0.2, light = '#ffffff', dark = '#8fa37a', seed = 1, inner = true, detail = 1, droop = 0 }) {
  const R = typeof r === 'number' ? [r, r, r] : r;
  const rand = rng(seed * 97 + 5);
  if (inner) {
    m.blob(1, { c: 'leaves', tint: mixHex(dark, light, 0.35), detail, seed, jitter: 0.14, at, s: R.map((x) => x * 0.8), uv: { scale: 0.5 } });
  }
  for (let i = 0; i < cards; i++) {
    const z = 1 - ((i + 0.5) / cards) * 1.55, ring = Math.sqrt(Math.max(0, 1 - z * z)), a = i * 2.399963 + rand() * 0.5;
    const dir = [ring * Math.cos(a), ring * Math.sin(a), z];
    const k = 0.9 + 0.18 * rand();
    const p = [at[0] + dir[0] * R[0] * k, at[1] + dir[1] * R[1] * k, at[2] + dir[2] * R[2] * k];
    const n = V.norm([dir[0] + (rand() - 0.5) * 0.5, dir[1] + (rand() - 0.5) * 0.5, dir[2] * 0.7 + 0.35 - droop]);
    let u = V.cross(n, [rand() - 0.5, rand() - 0.5, rand() - 0.5]);
    if (V.len(u) < 1e-3) u = V.cross(n, [1, 0, 0]);
    u = V.norm(u);
    const v = V.cross(n, u);
    const s = size * (0.8 + 0.45 * rand()) * 0.5;
    const P = (a1, b1) => [p[0] + u[0] * a1 * s + v[0] * b1 * s, p[1] + u[1] * a1 * s + v[1] * b1 * s, p[2] + u[2] * a1 * s + v[2] * b1 * s];
    const soft = V.norm([dir[0], dir[1], dir[2] + 0.35]);
    m.poly([P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)], { c: 'leafcard', uv: { fit: cell }, tint: mixHex(dark, light, Math.min(1, Math.max(0, 0.5 + 0.6 * dir[2] + 0.2 * (rand() - 0.5)))), n: [soft, soft, soft, soft], g: 1 });
  }
}

/** A tapering limb in the 'bark' texture through a list of points; r0 at the first point, r1 at the last. */
export function limb(m, points, r0, r1, { sides = 7, tint = undefined, c = 'bark' } = {}) {
  for (let i = 0; i < points.length - 1; i++) {
    const t0 = i / (points.length - 1), t1 = (i + 1) / (points.length - 1);
    m.rod(points[i], points[i + 1], r0 + (r1 - r0) * t0, { c, tint, sides, r2: r0 + (r1 - r0) * t1, smooth: 'all', capTop: i === points.length - 2, capBottom: i === 0 });
  }
}
