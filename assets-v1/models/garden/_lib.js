// Shared parts for the garden set.
import { V, hash } from 'kit/mesh.js';

/** A flat ring (or a disc when r0 = 0) facing up at height z: water surfaces, foam rings, mats. */
export function ring(m, r0, r1, z, o) {
  return m.lathe([[r1, z], [r0, z]], { capTop: false, capBottom: false, ...o });
}

/** A small flower head: a soft five-sided bud centred on `at`. */
export function bloom(m, at, c, r = 0.022, seed = 1) {
  m.lathe([[0, -r * 0.55], [r, 0], [0, r * 0.75]], { c, sides: 5, smooth: 'all', phase: seed * 37, at });
}

/** A row of timber planks lying side by side along x: n planks over total depth d, each `len` long and `th` thick, top at z. */
export function planks(m, len, d, n, z, th, { c = 'woodMid', gap = 0.006, at = [0, 0, 0], seed = 1, bevel = 0 } = {}) {
  const w = (d - gap * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    const y = -d / 2 + w / 2 + i * (w + gap);
    const k = 0.25 * hash(i + 1, seed, 7);
    m.box(len, w, th, { c, at: [at[0], at[1] + y, at[2] + z - th], g: [0.35 + k, 0.75 + k], bevel });
  }
}

/** A point on a circle in the x-y plane. */
export const polar = (r, deg, z = 0) => [r * Math.cos((deg * Math.PI) / 180), r * Math.sin((deg * Math.PI) / 180), z];

/**
 * A flat four-sided face with a fifth corner on the middle of its first edge (a hair outside it, so it stays convex).
 * The finish step shades a five-cornered face as it is, where it would cut a long quad into many: use it for long
 * crisp faces (rails, copings, basin walls) on models that must stay light. Pass nudge 0 when the first edge borders
 * another face in the same plane.
 */
export function face5(m, a, b, c, d, o, nudge = 1e-4) {
  const mid = V.lerp(a, b, 0.5), away = V.norm(V.sub(mid, V.lerp(d, c, 0.5)));
  return m.poly([a, V.add(mid, V.mul(away, nudge)), b, c, d], o);
}

/** A box along x, centred in x and y on z = 0, made of face5 faces: top, front, back and the two ends (no underside). */
export function longBox(m, w, d, h, { at = [0, 0, 0], ...o }) {
  const [x, y, z] = at, x0 = x - w / 2, x1 = x + w / 2, y0 = y - d / 2, y1 = y + d / 2, z1 = z + h;
  face5(m, [x0, y0, z], [x1, y0, z], [x1, y0, z1], [x0, y0, z1], o);
  face5(m, [x1, y1, z], [x0, y1, z], [x0, y1, z1], [x1, y1, z1], o);
  face5(m, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], { ...o, g: Array.isArray(o.g) ? o.g[1] : o.g });
  m.quad([x0, y1, z], [x0, y0, z], [x0, y0, z1], [x0, y1, z1], o);
  m.quad([x1, y0, z], [x1, y1, z], [x1, y1, z1], [x1, y0, z1], o);
}

/** A lathe with flat sides built from face5 faces: profile [[r, z], ...] as for lathe, sides, phase in degrees. */
export function facetRing(m, profile, { sides = 8, phase, ...o }) {
  const ph = ((phase === undefined ? 180 / sides : phase) * Math.PI) / 180;
  const P = ([r, z], i) => [r * Math.cos(ph + (i * 2 * Math.PI) / sides), r * Math.sin(ph + (i * 2 * Math.PI) / sides), z];
  const zs = profile.map((q) => q[1]);
  const gz = o.gz || [Math.min(...zs), Math.max(...zs)];
  for (let k = 0; k < profile.length - 1; k++) {
    for (let i = 0; i < sides; i++) face5(m, P(profile[k], i), P(profile[k], i + 1), P(profile[k + 1], i + 1), P(profile[k + 1], i), { ...o, gz });
  }
}

/**
 * A rectangular "lathe": a profile [[inset, z], ...] carried round the rectangle [x0, y0, x1, y1] with mitred corners.
 * List the profile from the outer foot, up and over to the inside (inset grows inwards): copings, kerbs, basin walls.
 * Built from face5 faces, so the long sides stay one face each.
 */
export function rectLathe(m, [x0, y0, x1, y1], profile, o) {
  const corners = (d, z) => [[x0 + d, y0 + d, z], [x1 - d, y0 + d, z], [x1 - d, y1 - d, z], [x0 + d, y1 - d, z]];
  for (let k = 0; k < profile.length - 1; k++) {
    const a = corners(...profile[k]), b = corners(...profile[k + 1]);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      face5(m, a[i], a[j], b[j], b[i], o);
    }
  }
}
