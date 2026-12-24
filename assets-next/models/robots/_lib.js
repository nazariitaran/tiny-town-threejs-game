// Hard-surface helpers for the robot: bevelled plates with pockets, discs on an axle, outlines, and armour
// patches that follow a lofted shell.
import { V } from 'kit/mesh.js';

const TAU = Math.PI * 2;
const area = (p) => p.reduce((a, q, i) => {
  const r = p[(i + 1) % p.length];
  return a + q[0] * r[1] - r[0] * q[1];
}, 0) / 2;
const ccw = (p) => (area(p) < 0 ? p.slice().reverse() : p);
const unit = (a) => {
  const l = Math.hypot(a[0], a[1]) || 1;
  return [a[0] / l, a[1] / l];
};

export const lighter = (hex, k = 1.16) => `#${[1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('')}`;

/** Two circles and the band round them (an arm, a link). */
export function capsule(a, ra, b, rb, n = 6) {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.atan2(b[1] - a[1], b[0] - a[0]), w = Math.acos((ra - rb) / d);
  const out = [];
  for (let i = 0; i <= n; i++) {
    const k = t - w + (2 * w * i) / n;
    out.push([b[0] + rb * Math.cos(k), b[1] + rb * Math.sin(k)]);
  }
  for (let i = 0; i <= n; i++) {
    const k = t + w + ((TAU - 2 * w) * i) / n;
    out.push([a[0] + ra * Math.cos(k), a[1] + ra * Math.sin(k)]);
  }
  return out;
}
/** A polygon with its corners rounded by r in n steps. */
export function rounded(poly, r, n = 2) {
  return poly.flatMap((p, i) => {
    const a = poly[(i + poly.length - 1) % poly.length], b = poly[(i + 1) % poly.length];
    const cut = (q) => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.min(r / l, 0.45);
      return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
    };
    const s = cut(a), e = cut(b);
    return Array.from({ length: n + 1 }, (_, k) => {
      const t = k / n;
      return [0, 1].map((c) => (1 - t) ** 2 * s[c] + 2 * t * (1 - t) * p[c] + t * t * e[c]);
    });
  });
}
export const mirror = (half) => [...half, ...half.slice().reverse().filter((p) => Math.abs(p[0]) > 0.01).map(([x, z]) => [-x, z])];

/** Moves every edge of a counter-clockwise polygon inwards by d. */
export function inset(poly, d) {
  const n = poly.length;
  return poly.map((p, i) => {
    const e0 = unit([p[0] - poly[(i + n - 1) % n][0], p[1] - poly[(i + n - 1) % n][1]]);
    const e1 = unit([poly[(i + 1) % n][0] - p[0], poly[(i + 1) % n][1] - p[1]]);
    const n0 = [-e0[1], e0[0]], n1 = [-e1[1], e1[0]];
    const k = d / Math.max(0.35, 1 + n0[0] * n1[0] + n0[1] * n1[1]);
    return [p[0] + (n0[0] + n1[0]) * k, p[1] + (n0[1] + n1[1]) * k];
  });
}

/** Ear clipping that copes with the doubled points a bridged hole leaves. Returns index triples. */
function triangulate(pts) {
  const idx = pts.map((_, i) => i), out = [];
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const same = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 1e-9;
  while (idx.length > 3) {
    let best = -1, score = -1;
    for (let i = 0; i < idx.length; i++) {
      const a = pts[idx[(i + idx.length - 1) % idx.length]], b = pts[idx[i]], c = pts[idx[(i + 1) % idx.length]];
      const k = cross(a, b, c);
      if (k <= 1e-9) continue;
      if (idx.some((j) => {
        const p = pts[j];
        return !same(p, a) && !same(p, b) && !same(p, c) && cross(a, b, p) > -1e-9 && cross(b, c, p) > -1e-9 && cross(c, a, p) > -1e-9;
      })) continue;
      // The fattest ear first keeps slivers out of the shading.
      const fat = k / (Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1]), Math.hypot(a[0] - c[0], a[1] - c[1])) ** 2);
      if (fat > score) {
        score = fat;
        best = i;
      }
    }
    if (best < 0) break;
    out.push([idx[(best + idx.length - 1) % idx.length], idx[best], idx[(best + 1) % idx.length]]);
    idx.splice(best, 1);
  }
  if (idx.length === 3) out.push(idx.slice());
  return out;
}
function withHoles(outline, holes) {
  let pts = outline.slice();
  for (const hole0 of holes) {
    const hole = ccw(hole0).slice().reverse();
    let best = [0, 0, Infinity];
    pts.forEach((p, i) => hole.forEach((q, j) => {
      const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (d < best[2]) best = [i, j, d];
    }));
    const [i, j] = best;
    pts = [...pts.slice(0, i + 1), ...hole.slice(j), ...hole.slice(0, j + 1), ...pts.slice(i)];
  }
  return pts;
}

/**
 * A plate drawn as [y, z] in the side plane, from x0 (its hidden side) out to x1, with a chamfered face at x1.
 * o.bevel; o.back closes the hidden side too; o.pockets: [{ poly, depth, c, tint }] sunk into the face.
 * Edges that turn by less than 40° shade as one curve.
 */
export function plate(m, poly0, x0, x1, o) {
  const poly = ccw(poly0), n = poly.length, b = o.bevel === undefined ? 2 : o.bevel;
  const face = b ? inset(poly, b) : poly;
  const rim = { ...o, tint: o.tint && lighter(o.tint), g: 0.95 };
  const edge = poly.map((p, i) => unit([poly[(i + 1) % n][1] - p[1], p[0] - poly[(i + 1) % n][0]]));
  const soft = (i, j) => {
    const a = edge[(i + n) % n], c = edge[(j + n) % n];
    return a[0] * c[0] + a[1] * c[1] > 0.766 ? unit([a[0] + c[0], a[1] + c[1]]) : a;
  };
  const P = (p, x) => [x, p[0], p[1]];
  const holes = (o.pockets || []).map((k) => ccw(k.poly));
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, na = soft(i, i - 1), nb = soft(i, i + 1);
    const A = [0, ...na], B = [0, ...nb], up = 0.7;
    m.quad(P(poly[i], x0), P(poly[j], x0), P(poly[j], x1 - b), P(poly[i], x1 - b), { ...o, g: 0.8, n: [A, B, B, A] });
    if (b) {
      const A2 = V.norm([up, na[0], na[1]]), B2 = V.norm([up, nb[0], nb[1]]);
      m.quad(P(poly[i], x1 - b), P(poly[j], x1 - b), P(face[j], x1), P(face[i], x1), { ...rim, n: [A2, B2, B2, A2] });
    }
  }
  const outer = withHoles(face, holes);
  for (const t of triangulate(outer)) m.poly(t.map((i) => P(outer[i], x1)), { ...o, g: 0.9 });
  if (o.back) for (const t of triangulate(poly)) m.poly([t[2], t[1], t[0]].map((i) => P(poly[i], x0)), { ...o, g: 0.6 });
  (o.pockets || []).forEach((k, h) => {
    const top = holes[h], floor = inset(top, k.slope === undefined ? k.depth * 0.6 : k.slope), z = x1 - k.depth;
    for (let i = 0; i < top.length; i++) {
      const j = (i + 1) % top.length;
      m.quad(P(top[i], x1), P(top[j], x1), P(floor[j], z), P(floor[i], z), { c: o.c, tint: o.tint, ...k, g: 0.55 });
    }
    for (const t of triangulate(floor)) m.poly(t.map((i) => P(floor[i], z)), { c: o.c, tint: o.tint, ...k, g: 0.5 });
  });
}
/** The same plate standing across the robot: drawn as [x, z], from y0 forward to y1 (more negative). */
export const plateFront = (m, poly, y0, y1, o) => m.group({ rz: -90 }, () => plate(m, poly, -y0, -y1, o));

/** A turned part on an axle along x: profile [[r, x], ...] from the inside out. */
export function disc(m, [y, z], profile, o) {
  m.group({ at: [0, y, z], ry: 90 }, () => m.lathe(profile, { sides: 14, g: 0.85, capBottom: false, ...o }));
}
/** A hexagonal bolt head standing out of an x face. */
export const bolt = (m, [y, z], x, r, h, o) => disc(m, [y, z], [[r, x - 0.5], [r, x + h * 0.6], [r * 0.7, x + h]], { sides: 6, smooth: false, ...o });

/** A small fastener: a low hexagonal stud on an x face. */
export const stud = (m, [y, z], x, r, h, o) => disc(m, [y, z], [[r, x - 0.5], [r * 0.8, x + h]], { sides: 6, smooth: false, ...o });
/** A flat spot of another colour just off an x face (a drilled hole, a painted dot). */
export const spot = (m, [y, z], x, r, o, n = 6) => m.poly(Array.from({ length: n }, (_, i) => [x, y + r * Math.cos((i / n) * TAU), z + r * Math.sin((i / n) * TAU)]), { g: 0.8, ...o });

/** A coil from z = 0 up to `length` round the frame's z axis. */
export function coil(m, r, wire, length, turns, o) {
  const steps = o.steps || 7, pts = [];
  for (let i = 0; i <= turns * steps; i++) {
    const a = (i / steps) * TAU;
    pts.push([r * Math.cos(a), r * Math.sin(a), wire + ((length - 2 * wire) * i) / (turns * steps)]);
  }
  m.pipe(pts, wire, { sides: 4, g: 0.85, ...o });
}

/**
 * A shell lofted through stations along y. Each station is { y, ring }, ring = [[x, z], ...] from the top centre round
 * the +x side to the bottom centre. Points on it are addressed as [s, r]: s along the stations, r round the ring.
 */
export class Shell {
  constructor(stations) {
    this.st = stations;
    this.rows = stations[0].ring.length;
    const S = stations.length - 1, R = this.rows - 1;
    const P = (i, j) => [this.st[i].ring[j][0], this.st[i].y, this.st[i].ring[j][1]];
    this.facet = Array.from({ length: S }, (_, i) => Array.from({ length: R }, (_, j) => V.norm(V.cross(V.sub(P(i + 1, j + 1), P(i, j)), V.sub(P(i + 1, j), P(i, j + 1))))));
    // Outward is +x on this side.
    for (const row of this.facet) row.forEach((n, j) => {
      if (n[0] < -1e-6 || (Math.abs(n[0]) <= 1e-6 && (j === 0) !== n[2] > 0)) row[j] = V.mul(n, -1);
    });
    this.P = P;
  }
  at([s, r]) {
    const i = Math.min(this.st.length - 2, Math.max(0, Math.floor(s))), j = Math.min(this.rows - 2, Math.max(0, Math.floor(r)));
    const a = V.lerp(this.P(i, j), this.P(i, j + 1), r - j), b = V.lerp(this.P(i + 1, j), this.P(i + 1, j + 1), r - j);
    return V.lerp(a, b, s - i);
  }
  /** The facet normal at grid corner (i, j) as facet (ci, cj) sees it: blended with neighbours that turn gently. */
  corner(i, j, ci, cj, limit = 0.86) {
    const own = this.facet[ci][cj];
    let sum = own;
    for (const [a, b] of [[i - 1, j - 1], [i - 1, j], [i, j - 1], [i, j]]) {
      const n = this.facet[a] && this.facet[a][b];
      if (n && n !== own && V.dot(n, own) > limit) sum = V.add(sum, n);
    }
    return V.norm(sum);
  }
  normal([s, r], ci, cj, limit) {
    const u = s - ci, v = r - cj;
    return V.norm(V.lerp(V.lerp(this.corner(ci, cj, ci, cj, limit), this.corner(ci, cj + 1, ci, cj, limit), v), V.lerp(this.corner(ci + 1, cj, ci, cj, limit), this.corner(ci + 1, cj + 1, ci, cj, limit), v), u));
  }
  /** Outward offset that agrees between facets, for lifted patches. */
  lift(q, d) {
    const i = Math.min(this.st.length - 2, Math.max(0, Math.floor(q[0]))), j = Math.min(this.rows - 2, Math.max(0, Math.floor(q[1])));
    return V.add(this.at(q), V.mul(this.normal(q, i, j, -1), d));
  }
  skin(m, o, { from = 0, to = this.st.length - 1, r0 = 0, r1 = this.rows - 1 } = {}) {
    for (let i = from; i < to; i++) {
      for (let j = r0; j < r1; j++) {
        const q = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]];
        m.poly(q.map((k) => this.at(k)), { ...o, g: 0.85, n: q.map((k) => this.normal(k, i, j)) });
      }
    }
  }
  /** Side view (y, z) → [s, r] on the flank (r ≥ 1). */
  side([y, z]) {
    const s = this.along(y), i = Math.min(this.st.length - 2, Math.floor(s)), f = s - i;
    const h = (j) => this.st[i].ring[j][1] * (1 - f) + this.st[i + 1].ring[j][1] * f;
    for (let j = 1; j < this.rows - 1; j++) if (z >= h(j + 1) || j === this.rows - 2) return [s, j + Math.min(1, Math.max(0, (h(j) - z) / (h(j) - h(j + 1) || 1)))];
    return [s, 1];
  }
  /** Top view (y, x) → [s, r] on the flat top (r ≤ 1). */
  top([y, x]) {
    const s = this.along(y), i = Math.min(this.st.length - 2, Math.floor(s)), f = s - i;
    return [s, Math.min(1, x / (this.st[i].ring[1][0] * (1 - f) + this.st[i + 1].ring[1][0] * f))];
  }
  along(y) {
    for (let i = 0; i < this.st.length - 1; i++) if (y <= this.st[i + 1].y) return i + Math.max(0, (y - this.st[i].y) / (this.st[i + 1].y - this.st[i].y));
    return this.st.length - 1;
  }
  /**
   * An armour plate over the region `poly` ([s, r] corners): lifted by `lift` over the shell with a chamfered rim.
   * Edges lying on r = 0 (the centre line) get no rim, so a mirrored half joins its twin.
   */
  patch(m, poly0, { lift = 4, bevel = 3, base = -1, ...o }) {
    // Work in a frame where both coordinates are about as long as they are on the robot.
    const kx = 100, ky = 45;
    let poly = ccw(poly0.map(([s, r]) => [s * kx, r * ky]));
    const n = poly.length;
    const seam = poly.map((p, i) => p[1] < 1e-6 && poly[(i + 1) % n][1] < 1e-6);
    let top = inset(poly, bevel);
    seam.forEach((on, i) => {
      if (!on) return;
      top[i] = [top[i][0], 0];
      top[(i + 1) % n] = [top[(i + 1) % n][0], 0];
    });
    const Q = ([a, b]) => [Math.min(this.st.length - 1, Math.max(0, a / kx)), Math.min(this.rows - 1, Math.max(0, b / ky))];
    const s1 = this.st.length - 1, r1 = this.rows - 1;
    for (let i = 0; i < s1; i++) {
      for (let j = 0; j < r1; j++) {
        let piece = top;
        const cut = (axis, limit, sign) => {
          const out = [];
          piece.forEach((p, k) => {
            const q = piece[(k + 1) % piece.length], dp = sign * (p[axis] - limit), dq = sign * (q[axis] - limit);
            if (dp >= -1e-9) out.push(p);
            if ((dp > 1e-9 && dq < -1e-9) || (dp < -1e-9 && dq > 1e-9)) {
              const t = dp / (dp - dq);
              out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
            }
          });
          piece = out;
        };
        cut(0, i * kx, 1);
        cut(0, (i + 1) * kx, -1);
        cut(1, j * ky, 1);
        cut(1, (j + 1) * ky, -1);
        piece = piece.filter((p, k) => Math.hypot(p[0] - piece[(k + 1) % piece.length][0], p[1] - piece[(k + 1) % piece.length][1]) > 1e-6);
        if (piece.length < 3 || area(piece) < 0.5) continue;
        const pts = piece.map((p) => this.lift(Q(p), lift)), nrm = piece.map((p) => this.normal(Q(p), i, j));
        for (const t of triangulate(piece)) this.face(m, t.map((k) => pts[k]), t.map((k) => nrm[k]), { ...o, g: 0.9 });
      }
    }
    const rim = { ...o, tint: o.tint && lighter(o.tint), g: 0.95 };
    for (let i = 0; i < n; i++) {
      if (seam[i]) continue;
      const j = (i + 1) % n;
      const at = (t) => [0, 1].map((k) => poly[i][k] + (poly[j][k] - poly[i][k]) * t);
      const inner = (t) => [0, 1].map((k) => top[i][k] + (top[j][k] - top[i][k]) * t);
      const stops = new Set([0, 1]);
      for (const [axis, size] of [[0, kx], [1, ky]]) {
        const a = top[i][axis] / size, b = top[j][axis] / size;
        for (let g = Math.ceil(Math.min(a, b) + 1e-6); g < Math.max(a, b) - 1e-6; g++) stops.add((g - a) / (b - a));
      }
      const list = [...stops].sort((a, b) => a - b);
      for (let k = 0; k < list.length - 1; k++) {
        const [t0, t1] = [list[k], list[k + 1]];
        this.face(m, [this.lift(Q(at(t0)), base), this.lift(Q(at(t1)), base), this.lift(Q(inner(t1)), lift), this.lift(Q(inner(t0)), lift)], null, rim, this.lift(Q(inner((t0 + t1) / 2)), 0), this.lift(Q(at((t0 + t1) / 2)), lift * 3));
      }
    }
  }
  /** Emits a face turned to look outwards: along its normals, or away from `inner` towards `outer`. */
  face(m, pts, nrm, o, inner, outer) {
    const fn = V.cross(V.sub(pts[1], pts[0]), V.sub(pts[2], pts[0]));
    const want = nrm ? nrm[0] : V.sub(outer, inner);
    const flip = V.dot(fn, want) < 0;
    m.poly(flip ? pts.slice().reverse() : pts, { ...o, n: nrm ? (flip ? nrm.slice().reverse() : nrm) : null });
  }
}
