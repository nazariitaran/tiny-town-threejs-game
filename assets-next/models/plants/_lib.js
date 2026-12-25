// Small-plant helpers: folded blades and leaves, flower cups and a cheap lumpy ball. Everything here is
// built from single faces seen from both sides, wound to face the sky and shaded like the ground they grow from.
import { V, hash } from 'kit/mesh.js';

const UP = [0, 0, 1];
export const rad = (d) => (d * Math.PI) / 180;

/** One face of a leaf, blade or petal: wound so it faces the sky (or `o.out`), with a normal leaning up. */
export function leafFace(m, pts, o) {
  let n = [0, 0, 0];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    n[0] += (a[1] - b[1]) * (a[2] + b[2]);
    n[1] += (a[2] - b[2]) * (a[0] + b[0]);
    n[2] += (a[0] - b[0]) * (a[1] + b[1]);
  }
  n = V.norm(n);
  let p = pts;
  const back = n[2] < -0.02 || (Math.abs(n[2]) <= 0.02 && o.out && V.dot(n, o.out) < 0);
  if (back) {
    p = pts.slice().reverse();
    n = V.mul(n, -1);
  }
  const soft = V.norm(V.add(n, V.mul(UP, o.lift === undefined ? 0.45 : o.lift)));
  return m.poly(p, { c: o.c, tint: o.tint, g: o.g, gz: o.gz, n: p.map(() => soft) });
}

/**
 * A blade or strap leaf along a spine of points, folded along its midrib so its two halves catch
 * different light. widths: half-width at each spine point (0 at the tip). o.fold: depth of the crease
 * as a share of the width (default 0.45).
 */
export function blade(m, spine, widths, o) {
  const fold = o.fold === undefined ? 0.45 : o.fold;
  const zs = spine.map((p) => p[2]);
  const opt = { ...o, gz: o.gz || [Math.min(...zs), Math.max(...zs)] };
  const rows = spine.map((p, i) => {
    const t = V.norm(V.sub(spine[Math.min(spine.length - 1, i + 1)], spine[Math.max(0, i - 1)]));
    let side = o.side || V.cross(t, UP);
    if (V.len(side) < 1e-6) side = [1, 0, 0];
    side = V.norm(side);
    const face = V.norm(V.cross(side, t));
    const w = widths[i];
    return { l: V.sub(p, V.mul(side, w)), r: V.add(p, V.mul(side, w)), mid: V.sub(p, V.mul(face, w * fold)) };
  });
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i], b = rows[i + 1];
    const tip = widths[i + 1] < 1e-6;
    leafFace(m, tip ? [a.l, a.mid, b.mid] : [a.l, a.mid, b.mid, b.l], opt);
    leafFace(m, tip ? [a.mid, a.r, b.mid] : [a.mid, a.r, b.r, b.mid], opt);
  }
  return m;
}

/**
 * A blade of grass rising from `at`, leaning `lean` (a share of its height) towards `dir` degrees.
 * o.bend adds a second segment that arches over.
 */
export function grassBlade(m, { at = [0, 0, 0], h = 0.05, w = 0.005, dir = 0, lean = 0.3, bend = 0, fold, c = 'grassBlade', tint, g, gz }) {
  const d = [Math.cos(rad(dir)), Math.sin(rad(dir)), 0];
  const P = (along, up) => [at[0] + d[0] * along, at[1] + d[1] * along, at[2] + up];
  const o = { c, tint, g, gz: gz || [at[2], at[2] + h], side: [-d[1], d[0], 0], out: d, fold };
  if (bend > 0) return blade(m, [P(0, 0), P(h * lean * 0.5, h * 0.6), P(h * (lean + bend), h)], [w, w * 0.74, 0], o);
  return blade(m, [P(0, 0), P(h * lean, h)], [w, 0], o);
}

const OCTA = (() => {
  const verts = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const faces = [];
  const mid = new Map();
  const M = (a, b) => {
    const key = a < b ? `${a}_${b}` : `${b}_${a}`;
    if (!mid.has(key)) {
      verts.push(V.norm(V.add(verts[a], verts[b])));
      mid.set(key, verts.length - 1);
    }
    return mid.get(key);
  };
  for (const [a, b, c] of [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]]) {
    const ab = M(a, b), bc = M(b, c), ca = M(c, a);
    faces.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
  }
  return { verts, faces };
})();

/** A 32-triangle soft lumpy ball: between the kit blob's detail 0 (20) and 1 (80). Options as blob. */
export function puff(m, r, { c, tint, uv, at = [0, 0, 0], s = 1, rz = 0, seed = 1, jitter = 0.14, g, gz }) {
  const sc = typeof s === 'number' ? [s, s, s] : s;
  const cs = Math.cos(rad(rz)), sn = Math.sin(rad(rz));
  const turn = (v) => [v[0] * cs - v[1] * sn, v[0] * sn + v[1] * cs, v[2]];
  const pts = OCTA.verts.map((v, i) => {
    const k = r * (1 + jitter * (hash(i + 1, seed * 5.17, 7) * 2 - 1));
    return V.add(at, turn([v[0] * k * sc[0], v[1] * k * sc[1], v[2] * k * sc[2]]));
  });
  const nrm = OCTA.verts.map((v) => V.norm(turn([v[0] / sc[0], v[1] / sc[1], v[2] / sc[2]])));
  for (const f of OCTA.faces) m.poly(f.map((i) => pts[i]), { c, tint, uv, g, gz, n: f.map((i) => nrm[i]) });
  return m;
}

/**
 * A flower cup turned about z: `profile` is [[r, z], ...] from the base up; the last ring is the rim, whose
 * every other corner is a petal tip pushed out and up by `tip` ([dr, dz]). Soft-shaded, open at the top.
 */
export function cup(m, profile, { c, tint, at = [0, 0, 0], sides = 6, tip = [0, 0], rz = 0, lean = [0, 0], g, gz }) {
  const top = profile[profile.length - 1][1];
  const rings = profile.map(([r, z], k) => {
    const rim = k === profile.length - 1;
    return Array.from({ length: sides }, (_, i) => {
      const a = rad(rz) + (i / sides) * Math.PI * 2;
      const up = rim && i % 2 === 0;
      const rr = r + (up ? tip[0] : 0), zz = z + (up ? tip[1] : 0);
      const p = [at[0] + Math.cos(a) * rr + (lean[0] * zz) / top, at[1] + Math.sin(a) * rr + (lean[1] * zz) / top, at[2] + zz];
      const dz = k === 0 ? -0.8 : rim ? 0.25 : 0;
      return { p, n: V.norm([Math.cos(a), Math.sin(a), dz]) };
    });
  });
  const o = { c, tint, g, gz: gz || [at[2], at[2] + top + tip[1]] };
  for (let k = 0; k < rings.length - 1; k++) {
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const a = rings[k][i], b = rings[k][j], d = rings[k + 1][i], e = rings[k + 1][j];
      m.poly([a.p, b.p, e.p, d.p], { ...o, n: [a.n, b.n, e.n, d.n] });
    }
  }
  return m;
}
