// Shared parts for the garden set.
import { Mesh, V, rng } from 'kit/mesh.js';

/** A flat ring (or a disc when r0 = 0) facing up at height z: water surfaces, mats, plates. */
export function ring(m, r0, r1, z, o) {
  return m.lathe([[r1, z], [r0, z]], { capTop: false, capBottom: false, ...o });
}

/** A point on a circle in the x-y plane. */
export const polar = (r, deg, z = 0) => [r * Math.cos((deg * Math.PI) / 180), r * Math.sin((deg * Math.PI) / 180), z];

/**
 * A flat four-sided face with a fifth corner on the middle of its first edge (a hair outside it, so it stays convex).
 * The finish step shades a five-cornered face as it is, where it would cut a long quad into many: use it for long
 * crisp faces on models that must stay light. Pass nudge 0 when the first edge borders a face in the same plane.
 */
export function face5(m, a, b, c, d, o, nudge = 1e-4) {
  const mid = V.lerp(a, b, 0.5), away = V.norm(V.sub(mid, V.lerp(d, c, 0.5)));
  return m.poly([a, V.add(mid, V.mul(away, nudge)), b, c, d], o);
}

/** A box along x from face5 faces: top, front, back and the two ends (no underside). `at` is the centre of its foot. */
export function longBox(m, w, d, h, { at = [0, 0, 0], ends = true, ...o }) {
  const [x, y, z] = at, x0 = x - w / 2, x1 = x + w / 2, y0 = y - d / 2, y1 = y + d / 2, z1 = z + h;
  face5(m, [x0, y0, z], [x1, y0, z], [x1, y0, z1], [x0, y0, z1], o);
  face5(m, [x1, y1, z], [x0, y1, z], [x0, y1, z1], [x1, y1, z1], o);
  face5(m, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], o);
  if (!ends) return;
  m.quad([x0, y1, z], [x0, y0, z], [x0, y0, z1], [x0, y1, z1], o);
  m.quad([x1, y0, z], [x1, y1, z], [x1, y1, z1], [x1, y0, z1], o);
}

/**
 * A rectangular "lathe": a profile [[inset, z], ...] carried round the rectangle [x0, y0, x1, y1] with mitred
 * corners. List the profile from the outer foot, up and over to the inside (inset grows inwards).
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

/**
 * A level rectangle [x0, y0, x1, y1] at height z of the current frame, cut so that every patch
 * ({ r: [x0, y0, x1, y1], ...options }) is a face of its own lying in the surface, never over it.
 * Patches lie inside the rectangle and do not overlap. For an upright face, call it inside a group with rx: 90.
 */
export function inlay(m, [x0, y0, x1, y1], z, base, patches) {
  const ys = [...new Set([y0, y1, ...patches.flatMap((q) => [q.r[1], q.r[3]])])].sort((a, b) => a - b);
  for (let j = 0; j < ys.length - 1; j++) {
    const a = ys[j], b = ys[j + 1], mid = (a + b) / 2;
    const face = (xa, xb, o) => {
      if (xb - xa > 1e-9) m.quad([xa, a, z], [xb, a, z], [xb, b, z], [xa, b, z], o);
    };
    let x = x0;
    for (const { r, ...o } of patches.filter((q) => q.r[1] < mid && q.r[3] > mid).sort((q, w) => q.r[0] - w.r[0])) {
      face(x, r[0], base);
      face(r[0], r[2], o);
      x = r[2];
    }
    face(x, x1, base);
  }
}

/**
 * A level rectangle [x0, y0, x1, y1] at height z with a hole in it: `hole` is a convex outline [[x, y], ...]
 * listed counter-clockwise, inside the rectangle. Two faces, split through the hole's leftmost and rightmost corners.
 */
export function holed(m, [x0, y0, x1, y1], z, hole, o) {
  const n = hole.length;
  let l = 0, r = 0;
  hole.forEach((q, i) => {
    if (q[0] < hole[l][0]) l = i;
    if (q[0] > hole[r][0]) r = i;
  });
  const arc = (from, to) => {
    const out = [];
    for (let i = from; ; i = (i + n - 1) % n) {
      out.push(hole[i]);
      if (i === to) break;
    }
    return out;
  };
  const L = [x0, hole[l][1]], R = [x1, hole[r][1]];
  m.poly([[x0, y0], [x1, y0], R, ...arc(r, l), L].map((q) => [...q, z]), o);
  m.poly([R, [x1, y1], [x0, y1], L, ...arc(l, r)].map((q) => [...q, z]), o);
}

/**
 * Builds with fn, then takes away the faces it made that lie flat on the far side of what it built in the
 * direction `dir` (model axes; default: the top). An inlay goes in their place.
 */
export function dropFace(m, fn, dir = [0, 0, 1]) {
  const from = m.polys.length;
  fn();
  let far = -Infinity;
  for (let i = from; i < m.polys.length; i++) for (const q of m.polys[i].p) far = Math.max(far, V.dot(q, dir));
  m.polys = m.polys.filter((f, i) => i < from || f.p.some((q) => V.dot(q, dir) < far - 1e-7));
}

/** One cut-out leaf spray: a card `size` across centred on p, facing n (it shows from both sides). */
export function spray(m, p, n0, size, { cell = 0, tint = '#ffffff', seed = 1, soft = null } = {}) {
  const rand = rng(seed * 31 + 7);
  const n = V.norm(n0);
  let u = V.cross(n, [rand() - 0.5, rand() - 0.5, rand() - 0.5]);
  if (V.len(u) < 1e-3) u = V.cross(n, [1, 0, 0]);
  u = V.norm(u);
  const v = V.cross(n, u), s = size / 2;
  const P = (a, b) => [p[0] + (u[0] * a + v[0] * b) * s, p[1] + (u[1] * a + v[1] * b) * s, p[2] + (u[2] * a + v[2] * b) * s];
  const sn = V.norm(soft || [n[0], n[1], n[2] + 0.4]);
  m.poly([P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)], { c: 'leafcard', uv: { fit: cell }, tint, n: [sn, sn, sn, sn], g: 1 });
}

/** The mesh moved along y so its bounds straddle y = 0 evenly (the game centres an edge piece on its bounds). */
export function centredOnEdge(mesh) {
  let lo = Infinity, hi = -Infinity;
  for (const f of mesh.polys) {
    for (const q of f.p) {
      lo = Math.min(lo, q[1]);
      hi = Math.max(hi, q[1]);
    }
  }
  return new Mesh().add(mesh, { at: [0, -(lo + hi) / 2, 0] });
}

/** A terracotta pot standing on z = 0 of the current frame, filled with soil. */
export function pot(m, at, r, h, { c = 'terracottaPot', sides = 7 } = {}) {
  m.lathe([[r * 0.68, 0], [r, h * 0.86], [r * 1.08, h * 0.86], [r * 1.08, h]], { c, sides, capTop: false, at });
  ring(m, 0, r * 1.08, h * 0.97, { c: 'soil', tint: '#7a5c46', sides, at });
}

/**
 * A ground pad with rounded corners, centred on the origin: an edging `edge` wide ({ c, tint }) round a surface
 * ({ c, tint, uv }), both topping out at z. The surface is one many-cornered face, which the finish step keeps whole.
 */
export function pad(m, w, d, z, { r = 0.03, edge = 0.008, rim, surface }) {
  const outline = (hw, hd, rr) => {
    const pts = [];
    [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], q) => {
      for (let k = 0; k <= 2; k++) {
        const a = ((q * 90 + k * 45) * Math.PI) / 180;
        pts.push([sx * (hw - rr) + rr * Math.cos(a), sy * (hd - rr) + rr * Math.sin(a)]);
      }
    });
    return pts;
  };
  const out = outline(w / 2, d / 2, r), inn = outline(w / 2 - edge, d / 2 - edge, r - edge), n = out.length;
  const strip = (a, b, c, e, o) => (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.19 ? face5(m, a, b, c, e, o) : m.quad(a, b, c, e, o));
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    strip([...out[i], 0], [...out[j], 0], [...out[j], z], [...out[i], z], rim);
    strip([...out[i], z], [...out[j], z], [...inn[j], z], [...inn[i], z], rim);
  }
  m.poly(inn.map((q) => [...q, z]), surface);
}
