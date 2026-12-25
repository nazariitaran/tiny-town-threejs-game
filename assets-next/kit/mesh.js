// Polygon-soup builder for Tiny Town models.
//
// Authoring frame = Blender's: x east (right), y north (back), z up. A model's FRONT faces −y
// (that is +Z in the game). Units are game units: 1 = one road tile, a grid cell is 0.5.
//
// Every primitive takes the common options
//   c    swatch name from kit/palette.json                       (required)
//   at   [x, y, z] translation      rz / ry / rx  degrees        s  scale (number or [sx, sy, sz])
//   g    [bottom, top] gradient range inside the swatch cell, 0 = darkest, 1 = lightest (default [0, 1])
//   gz   [z0, z1] world heights the gradient runs between (default: the primitive's own height)
// c is either a flat palette swatch (kit/palette.json) or a textured material (kit/textures.mjs: 'brick',
// 'plaster', 'rooftile', ...). Textured faces get world-scale UVs by themselves, and take
//   tint '#rrggbb' multiplied over the texture (most textures are near-white detail maps made to be tinted)
//   uv   { scale: 1.5, rot: 90, off: [u, v] } to resize / turn / slide the texture,
//        or { fit: n } to stretch cell n of a sheet material (window) over a four-cornered face.
// Faces wind counter-clockwise seen from outside. Normals are flat unless a primitive says otherwise.

import { MATERIALS } from './materials.gen.js';

const RAD = Math.PI / 180;
const IDENT = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  norm: (a) => {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
};


const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** '#rrggbb' or [r, g, b] (sRGB 0..1) → linear RGB. */
export function tintOf(t) {
  if (!t) return null;
  const rgb = typeof t === 'string' ? [1, 3, 5].map((i) => parseInt(t.slice(i, i + 2), 16) / 255) : t;
  return rgb.map(srgbToLinear);
}
const newell = (p) => {
  const n = [0, 0, 0];
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    n[0] += (a[1] - b[1]) * (a[2] + b[2]);
    n[1] += (a[2] - b[2]) * (a[0] + b[0]);
    n[2] += (a[0] - b[0]) * (a[1] + b[1]);
  }
  return V.norm(n);
};
// World-scale UVs for a face: u runs level along the face and v up it (so brick courses lie level and roof
// tiles run up the slope); level faces follow the x axis of the frame they were built in. Soft-shaded
// faces share a box projection so a blob or a ball has few seams.
function planarUV(f, xAxis, scale, uvo) {
  const fn = newell(f.p);
  let n = fn;
  if (f.n) {
    const avg = V.norm(f.n.reduce((a, q) => V.add(a, q), [0, 0, 0]));
    if (V.dot(avg, fn) < 0.999 || f.n.some((q) => V.dot(q, fn) < 0.999)) {
      const ax = [Math.abs(avg[0]), Math.abs(avg[1]), Math.abs(avg[2])];
      const k = ax[2] >= ax[0] && ax[2] >= ax[1] ? 2 : ax[0] >= ax[1] ? 0 : 1;
      n = [0, 0, 0];
      n[k] = Math.sign(avg[k]) || 1;
    }
  }
  let u;
  if (Math.abs(n[2]) > 0.92) {
    u = V.norm([xAxis[0], xAxis[1], 0]);
    if (n[2] < 0) u = V.mul(u, -1);
  } else u = V.norm(V.cross([0, 0, 1], n));
  const v = V.cross(n, u);
  const rot = ((uvo.rot || 0) * Math.PI) / 180, cs = Math.cos(rot), sn = Math.sin(rot);
  const off = uvo.off || [0, 0];
  return f.p.map((q) => {
    const a = V.dot(q, u) / scale, b = V.dot(q, v) / scale;
    return [a * cs - b * sn + off[0], a * sn + b * cs + off[1]];
  });
}

function mmul(a, b) {
  const r = new Array(12);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 4; j++) {
      r[i * 4 + j] = a[i * 4] * b[j] + a[i * 4 + 1] * b[4 + j] + a[i * 4 + 2] * b[8 + j] + (j === 3 ? a[i * 4 + 3] : 0);
    }
  }
  return r;
}
const mpoint = (m, p) => [
  m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3],
  m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7],
  m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11],
];
const mdet = (m) => m[0] * (m[5] * m[10] - m[6] * m[9]) - m[1] * (m[4] * m[10] - m[6] * m[8]) + m[2] * (m[4] * m[9] - m[5] * m[8]);
function mnormal(m, n) {
  const [a, b, c, , d, e, f, , g, h, i] = m;
  const sign = mdet(m) < 0 ? -1 : 1;
  return V.norm([
    sign * ((e * i - f * h) * n[0] + (f * g - d * i) * n[1] + (d * h - e * g) * n[2]),
    sign * ((c * h - b * i) * n[0] + (a * i - c * g) * n[1] + (b * g - a * h) * n[2]),
    sign * ((b * f - c * e) * n[0] + (c * d - a * f) * n[1] + (a * e - b * d) * n[2]),
  ]);
}
function trs(o) {
  let m = IDENT;
  if (o.at) m = mmul(m, [1, 0, 0, o.at[0], 0, 1, 0, o.at[1], 0, 0, 1, o.at[2]]);
  if (o.rz) {
    const c = Math.cos(o.rz * RAD), s = Math.sin(o.rz * RAD);
    m = mmul(m, [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]);
  }
  if (o.ry) {
    const c = Math.cos(o.ry * RAD), s = Math.sin(o.ry * RAD);
    m = mmul(m, [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]);
  }
  if (o.rx) {
    const c = Math.cos(o.rx * RAD), s = Math.sin(o.rx * RAD);
    m = mmul(m, [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]);
  }
  if (o.s !== undefined) {
    const s = typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s;
    m = mmul(m, [s[0], 0, 0, 0, 0, s[1], 0, 0, 0, 0, s[2], 0]);
  }
  return m;
}

/** Deterministic 0..1 hash of up to three numbers. */
export function hash(a, b = 0, c = 0) {
  let h = Math.imul((a * 73856093) | 0, 1) ^ Math.imul((b * 19349663) | 0, 1) ^ Math.imul((c * 83492791) | 0, 1);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
/** A seeded generator: rng() → 0..1, rng.range(a, b), rng.pick(list). */
export function rng(seed = 1) {
  let s = (seed * 2654435761) >>> 0 || 1;
  const f = () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
  f.range = (a, b) => a + (b - a) * f();
  f.pick = (list) => list[Math.floor(f() * list.length)];
  return f;
}

function earclip(pts) {
  const n = pts.length;
  const idx = pts.map((_, i) => i);
  const tris = [];
  const area = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const inside = (p, a, b, c) => area(a, b, p) >= -1e-12 && area(b, c, p) >= -1e-12 && area(c, a, p) >= -1e-12;
  let guard = 0;
  while (idx.length > 3 && guard++ < n * n) {
    let cut = false;
    for (let i = 0; i < idx.length; i++) {
      const ia = idx[(i + idx.length - 1) % idx.length], ib = idx[i], ic = idx[(i + 1) % idx.length];
      const a = pts[ia], b = pts[ib], c = pts[ic];
      if (area(a, b, c) <= 1e-12) continue;
      let ear = true;
      for (const j of idx) {
        if (j === ia || j === ib || j === ic) continue;
        if (inside(pts[j], a, b, c)) {
          ear = false;
          break;
        }
      }
      if (!ear) continue;
      tris.push([ia, ib, ic]);
      idx.splice(i, 1);
      cut = true;
      break;
    }
    if (!cut) break;
  }
  if (idx.length === 3) tris.push([idx[0], idx[1], idx[2]]);
  return tris;
}

export class Mesh {
  constructor() {
    /** @type {{p:number[][], n:(number[][]|null), sw:string, t:number[]}[]} */
    this.polys = [];
    this.stack = [IDENT];
    this.batch = null;
  }

  get tris() {
    return this.polys.reduce((a, f) => a + f.p.length - 2, 0);
  }

  // ---- transform scopes -------------------------------------------------

  /** Run fn with an extra transform ({at, rz, ry, rx, s}); everything built inside is placed by it. */
  group(o, fn) {
    this.stack.push(mmul(this.stack[this.stack.length - 1], trs(o)));
    try {
      fn(this);
    } finally {
      this.stack.pop();
    }
    return this;
  }

  /**
   * A frame on one side of a w × d block centred on the origin: 's' front (−y), 'n' back, 'e' right (+x), 'w' left.
   * Inside fn, x runs along the wall to the right as seen from outside, z is up and −y points out of the wall.
   */
  side(which, w, d, fn) {
    const o = { s: { at: [0, -d / 2, 0] }, e: { at: [w / 2, 0, 0], rz: 90 }, n: { at: [0, d / 2, 0], rz: 180 }, w: { at: [-w / 2, 0, 0], rz: -90 } }[which];
    return this.group(o, fn);
  }

  /** Copy another Mesh in, placed by {at, rz, ry, rx, s}. Its gradients are kept. */
  add(other, o = {}) {
    const m = mmul(this.stack[this.stack.length - 1], trs(o));
    const flip = mdet(m) < 0;
    for (const f of other.polys) {
      const p = f.p.map((q) => mpoint(m, q));
      const n = f.n ? f.n.map((q) => mnormal(m, q)) : null;
      const t = f.t.slice();
      const uv = f.uv ? f.uv.slice() : null;
      if (flip) {
        p.reverse();
        t.reverse();
        if (n) n.reverse();
        if (uv) uv.reverse();
      }
      this.polys.push({ p, n, sw: f.sw, t, uv, tint: f.tint });
    }
    return this;
  }

  _prim(o, fn) {
    if (!o.c) throw new Error('primitive needs a swatch or material: {c: "wallCream"} / {c: "brick"}');
    const m = mmul(this.stack[this.stack.length - 1], trs(o));
    const flip = mdet(m) < 0;
    const out = [];
    const tex = MATERIALS[o.c] || null;
    const uvo = o.uv || {};
    const tint = tintOf(o.tint);
    fn((pts0, normals0 = null, uvs0 = null) => {
      // Collapsed edges (a ring closing to a point) are dropped; a polygon left with under 3 corners is skipped.
      const keep = pts0.map((q, i) => {
        const r = pts0[(i + 1) % pts0.length];
        return Math.abs(q[0] - r[0]) + Math.abs(q[1] - r[1]) + Math.abs(q[2] - r[2]) > 1e-7;
      });
      const pts = pts0.filter((_, i) => keep[i]);
      if (pts.length < 3) return;
      const normals = normals0 ? normals0.filter((_, i) => keep[i]) : null;
      const p = pts.map((q) => mpoint(m, q));
      const n = normals ? normals.map((q) => mnormal(m, q)) : null;
      // Explicit UVs arrive in world lengths (a lathe's girth and height); a fitted face takes one cell of a sheet.
      let uv = null;
      if (tex && uvo.fit !== undefined && pts0.length === 4 && pts.length === 4) {
        const [cols, rows] = tex.fit || [1, 1];
        const cell = uvo.fit === true ? 0 : uvo.fit, cx = cell % cols, cy = Math.floor(cell / cols) % rows;
        uv = [[0, 1], [1, 1], [1, 0], [0, 0]].map(([a, b]) => [(cx + a) / cols, 1 - (cy + b) / rows]);
      } else if (tex && uvs0) {
        const k = tex.scale * (uvo.scale || 1);
        uv = uvs0.filter((_, i) => keep[i]).map(([a, b]) => [a / k, b / k]);
      }
      if (flip) {
        p.reverse();
        if (n) n.reverse();
        if (uv) uv.reverse();
      }
      out.push({ p, n, sw: o.c, t: null, uv, tint });
    });
    if (tex) {
      const xAxis = [m[0], m[4], m[8]];
      for (const f of out) if (!f.uv) f.uv = planarUV(f, xAxis, tex.scale * (uvo.scale || 1), uvo);
    }
    let z0 = Infinity, z1 = -Infinity;
    if (o.gz) [z0, z1] = o.gz;
    else {
      for (const f of out) {
        for (const q of f.p) {
          z0 = Math.min(z0, q[2]);
          z1 = Math.max(z1, q[2]);
        }
      }
    }
    const [g0, g1] = o.g === undefined ? [0, 1] : typeof o.g === 'number' ? [o.g, o.g] : o.g;
    const span = z1 - z0;
    for (const f of out) {
      f.t = f.p.map((q) => (span < 1e-9 ? g1 : g0 + (g1 - g0) * Math.min(1, Math.max(0, (q[2] - z0) / span))));
      this.polys.push(f);
    }
    return this;
  }

  // ---- primitives -------------------------------------------------------

  /** One flat polygon from 3D points (counter-clockwise seen from its visible side). o.n: per-corner normals. */
  poly(pts, o) {
    return this._prim(o, (emit) => emit(pts, o.n || null));
  }
  quad(a, b, c, d, o) {
    return this.poly([a, b, c, d], o);
  }
  tri(a, b, c, o) {
    return this.poly([a, b, c], o);
  }

  /**
   * A box w (x) × d (y) × h (z), centred in x and y, standing on z = 0.
   * o.bevel: chamfer width on its edges, shaded smooth (a soft highlight); the bottom edges stay sharp when o.open has 'b'.
   * o.open: 'b' and/or 't' leaves out the bottom / top face. (Hidden faces are culled at finish anyway.)
   */
  box(w, d, h, o) {
    const hx = w / 2, hy = d / 2;
    const open = o.open || '';
    const b = Math.min(o.bevel || 0, 0.49 * Math.min(w, d, h));
    const bb = open.includes('b') ? 0 : b;
    const bt = open.includes('t') ? 0 : b;
    return this._prim(o, (emit) => {
      const sm = b > 0;
      const N = (n) => (sm ? n : null);
      const sides = [[0, -1], [1, 0], [0, 1], [-1, 0]];
      const UP = [0, 0, 1], DOWN = [0, 0, -1];
      const P = (n, t, along, out, z) => [n[0] * out + t[0] * along, n[1] * out + t[1] * along, z];
      if (!open.includes('t')) {
        emit([[-hx + b, -hy + b, h], [hx - b, -hy + b, h], [hx - b, hy - b, h], [-hx + b, hy - b, h]], N([UP, UP, UP, UP]));
      }
      if (!open.includes('b')) {
        emit([[-hx + b, -hy + b, 0], [-hx + b, hy - b, 0], [hx - b, hy - b, 0], [hx - b, -hy + b, 0]], N([DOWN, DOWN, DOWN, DOWN]));
      }
      sides.forEach((n2, k) => {
        const n = [n2[0], n2[1], 0];
        const t = [-n2[1], n2[0], 0];
        const R = n2[0] ? hx : hy;
        const L = (n2[0] ? hy : hx) - b;
        emit([P(n, t, -L, R, bb), P(n, t, L, R, bb), P(n, t, L, R, h - bt), P(n, t, -L, R, h - bt)], N([n, n, n, n]));
        if (!sm) return;
        if (bt > 0) emit([P(n, t, -L, R, h - bt), P(n, t, L, R, h - bt), P(n, t, L, R - b, h), P(n, t, -L, R - b, h)], [n, n, UP, UP]);
        if (bb > 0) emit([P(n, t, -L, R - b, 0), P(n, t, L, R - b, 0), P(n, t, L, R, bb), P(n, t, -L, R, bb)], [DOWN, DOWN, n, n]);
        // The vertical edge between this side and the next one (counter-clockwise from above).
        const m2 = sides[(k + 1) % 4];
        const nb = [m2[0], m2[1], 0];
        const tb = [-m2[1], m2[0], 0];
        const Rb = m2[0] ? hx : hy;
        const Lb = (m2[0] ? hy : hx) - b;
        const A = (z) => P(n, t, L, R, z);
        const B = (z) => P(nb, tb, -Lb, Rb, z);
        emit([A(bb), B(bb), B(h - bt), A(h - bt)], [n, nb, nb, n]);
        if (bt > 0) emit([A(h - bt), B(h - bt), P(n, t, L, R - b, h)], [n, nb, UP]);
        if (bb > 0) emit([B(bb), A(bb), P(n, t, L, R - b, 0)], [nb, n, DOWN]);
      });
    });
  }

  /**
   * A surface of revolution about z from a profile [[r, z], ...] listed bottom to top.
   * o.sides (default 12); o.smooth: 'around' (default: round, with crisp rings), 'all' (fully soft) or false (faceted);
   * o.capTop / o.capBottom (default true where the radius is not 0); o.phase degrees.
   */
  lathe(profile, o) {
    const n = o.sides || 12;
    const smooth = o.smooth === undefined ? 'around' : o.smooth;
    const phase = (o.phase === undefined ? 180 / n : o.phase) * RAD;
    const ang = (i) => phase + (i * 2 * Math.PI) / n;
    const segN = [];
    for (let k = 0; k < profile.length - 1; k++) {
      const dr = profile[k + 1][0] - profile[k][0], dz = profile[k + 1][1] - profile[k][1];
      const l = Math.hypot(dr, dz) || 1;
      segN.push([dz / l, -dr / l]);
    }
    const ptN = profile.map((_, k) => {
      const a = segN[Math.max(0, k - 1)], b = segN[Math.min(segN.length - 1, k)];
      const x = a[0] + b[0], z = a[1] + b[1];
      const l = Math.hypot(x, z) || 1;
      return [x / l, z / l];
    });
    return this._prim(o, (emit) => {
      const P = (k, i) => [profile[k][0] * Math.cos(ang(i)), profile[k][0] * Math.sin(ang(i)), profile[k][1]];
      const Nn = (rn, i) => [rn[0] * Math.cos(ang(i)), rn[0] * Math.sin(ang(i)), rn[1]];
      // Texture wraps a whole number of times round the widest girth and runs up the profile's length.
      const tex = MATERIALS[o.c];
      const rMax = Math.max(...profile.map((q) => q[0]));
      const tile = tex ? tex.scale * ((o.uv && o.uv.scale) || 1) : 1;
      const girth = Math.max(1, Math.round((2 * Math.PI * rMax) / tile)) * tile;
      const run = [0];
      for (let k = 1; k < profile.length; k++) run.push(run[k - 1] + Math.hypot(profile[k][0] - profile[k - 1][0], profile[k][1] - profile[k - 1][1]));
      for (let k = 0; k < profile.length - 1; k++) {
        const r0 = profile[k][0], r1 = profile[k + 1][0];
        if (r0 < 1e-9 && r1 < 1e-9) continue;
        for (let i = 0; i < n; i++) {
          const pts = [], nrm = [], uvs = [];
          const push = (kk, ii) => {
            pts.push(P(kk, ii));
            nrm.push(Nn(smooth === 'all' ? ptN[kk] : segN[k], ii));
            uvs.push([(ii / n) * girth, run[kk]]);
          };
          if (r0 < 1e-9) {
            push(k, i);
            push(k + 1, i + 1);
            push(k + 1, i);
            nrm[0] = Nn(smooth === 'all' ? ptN[k] : segN[k], i + 0.5);
          } else if (r1 < 1e-9) {
            push(k, i);
            push(k, i + 1);
            push(k + 1, i);
            nrm[2] = Nn(smooth === 'all' ? ptN[k + 1] : segN[k], i + 0.5);
          } else {
            push(k, i);
            push(k, i + 1);
            push(k + 1, i + 1);
            push(k + 1, i);
          }
          emit(pts, smooth ? nrm : null, tex ? uvs : null);
        }
      }
      const last = profile.length - 1;
      if (o.capTop !== false && profile[last][0] > 1e-9) emit(Array.from({ length: n }, (_, i) => P(last, i)));
      if (o.capBottom !== false && profile[0][0] > 1e-9) emit(Array.from({ length: n }, (_, i) => P(0, n - 1 - i)));
    });
  }

  /** A cylinder (or cone / frustum with o.r2) of radius r and height h on z = 0. o.sides, o.bevel (top rim), o.smooth, caps as lathe. */
  cyl(r, h, o) {
    const r2 = o.r2 === undefined ? r : o.r2;
    const b = Math.min(o.bevel || 0, r2 * 0.9, h * 0.45);
    const profile = b > 0 ? [[r, 0], [r2, h - b], [r2 - b, h]] : [[r, 0], [r2, h]];
    return this.lathe(profile, o);
  }
  cone(r, h, o) {
    return this.lathe([[r, 0], [0, h]], o);
  }

  /** A ball centred on the origin. o.seg (around, default 10), o.rings (default 6). Squash it with s: [1, 1, 0.7]. */
  sphere(r, o) {
    const seg = o.seg || 10, rings = o.rings || 6;
    const profile = [];
    for (let k = 0; k <= rings; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / rings;
      profile.push([k === 0 || k === rings ? 0 : r * Math.cos(a), r * Math.sin(a)]);
    }
    return this.lathe(profile, { smooth: 'all', ...o, sides: seg });
  }

  /**
   * A lumpy ball for foliage, rocks and clouds: an icosphere with seeded jitter, centred on the origin.
   * o.detail 0 (20 tris), 1 (80, default) or 2 (320); o.jitter 0..0.4 of the radius; o.seed; o.flat for facets
   * (rocks), otherwise soft normals that point away from o.centre (default: its own centre), which shades a
   * clump of blobs as one soft volume.
   */
  blob(r, o) {
    const detail = o.detail === undefined ? 1 : o.detail;
    const seed = o.seed || 1;
    const T = (1 + Math.sqrt(5)) / 2;
    let verts = [[-1, T, 0], [1, T, 0], [-1, -T, 0], [1, -T, 0], [0, -1, T], [0, 1, T], [0, -1, -T], [0, 1, -T], [T, 0, -1], [T, 0, 1], [-T, 0, -1], [-T, 0, 1]].map(V.norm);
    let faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    for (let d = 0; d < detail; d++) {
      const mid = new Map();
      const M = (a, b) => {
        const key = a < b ? `${a}_${b}` : `${b}_${a}`;
        if (!mid.has(key)) {
          verts.push(V.norm(V.add(verts[a], verts[b])));
          mid.set(key, verts.length - 1);
        }
        return mid.get(key);
      };
      const next = [];
      for (const [a, b, c] of faces) {
        const ab = M(a, b), bc = M(b, c), ca = M(c, a);
        next.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
      }
      faces = next;
    }
    const jit = o.jitter === undefined ? 0.12 : o.jitter;
    const pts = verts.map((v, i) => V.mul(v, r * (1 + jit * (hash(i + 1, seed * 7.31, 3) * 2 - 1))));
    const centre = o.centre || null;
    return this._prim(o, (emit) => {
      for (const [a, b, c] of faces) {
        if (o.flat) emit([pts[a], pts[b], pts[c]]);
        else emit([pts[a], pts[b], pts[c]], [verts[a], verts[b], verts[c]]);
      }
    })._recentreNormals(centre, faces.length);
  }

  // Soft-volume normals: re-aim the last `count` polys' normals away from a world point.
  _recentreNormals(centre, count) {
    if (!centre) return this;
    const c = mpoint(this.stack[this.stack.length - 1], centre);
    for (let i = this.polys.length - count; i < this.polys.length; i++) {
      const f = this.polys[i];
      if (f.n) f.n = f.p.map((q, k) => V.norm(V.add(V.norm(V.sub(q, c)), V.mul(f.n[k], 0.6))));
    }
    return this;
  }

  /**
   * A 2D outline [[x, y], ...] (either winding; concave is fine) pushed up from z = 0 to h.
   * o.capTop / o.capBottom default true; o.walls: false leaves only the caps; o.smooth rounds the walls (for curved outlines).
   */
  extrude(outline0, h, o) {
    let area = 0;
    for (let i = 0; i < outline0.length; i++) {
      const a = outline0[i], b = outline0[(i + 1) % outline0.length];
      area += a[0] * b[1] - b[0] * a[1];
    }
    const outline = area < 0 ? outline0.slice().reverse() : outline0;
    const n = outline.length;
    const tris = earclip(outline);
    return this._prim(o, (emit) => {
      for (let i = 0; i < n && o.walls !== false; i++) {
        const a = outline[i], b = outline[(i + 1) % n];
        let nrm = null;
        if (o.smooth) {
          const en = (p, q) => V.norm([q[1] - p[1], -(q[0] - p[0]), 0]);
          const prev = outline[(i + n - 1) % n], nxt = outline[(i + 2) % n];
          const na = V.norm(V.add(en(prev, a), en(a, b))), nb = V.norm(V.add(en(a, b), en(b, nxt)));
          nrm = [na, nb, nb, na];
        }
        emit([[a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], h], [a[0], a[1], h]], nrm);
      }
      if (o.capTop !== false) for (const t of tris) emit(t.map((i) => [outline[i][0], outline[i][1], h]));
      if (o.capBottom !== false) for (const t of tris) emit([t[2], t[1], t[0]].map((i) => [outline[i][0], outline[i][1], 0]));
    });
  }

  /**
   * A cross-section [[x, z], ...] drawn as seen from the front (either winding), swept along y over
   * `len`, centred on y = 0. For a section that runs along x instead, add rz: 90. Roofs, kerbs, gutters, beams.
   */
  sweep(section, len, o) {
    return this.group({ at: o.at, rz: o.rz, ry: o.ry, rx: o.rx, s: o.s }, () => {
      this.extrude(section, len, { ...o, at: [0, len / 2, 0], rz: 0, ry: 0, rx: 90, s: undefined });
    });
  }

  /** A box beam from point a to point b, w wide and d deep (default w). */
  bar(a, b, w, o) {
    const len = V.len(V.sub(b, a));
    return this._along(a, b, () => this.box(w, o.d || w, len, { ...o, at: undefined, rz: 0, ry: 0, rx: 0, s: undefined }));
  }
  /** A round rod from a to b. o.sides (default 6), o.r2 for a taper. */
  rod(a, b, r, o) {
    const len = V.len(V.sub(b, a));
    return this._along(a, b, () => this.cyl(r, len, { sides: 6, ...o, at: undefined, rz: 0, ry: 0, rx: 0, s: undefined }));
  }
  _along(a, b, fn) {
    const z = V.norm(V.sub(b, a));
    let x = V.cross([0, 0, 1], z);
    if (V.len(x) < 1e-6) x = [1, 0, 0];
    x = V.norm(x);
    const y = V.cross(z, x);
    const top = this.stack[this.stack.length - 1];
    this.stack.push(mmul(top, [x[0], y[0], z[0], a[0], x[1], y[1], z[1], a[1], x[2], y[2], z[2], a[2]]));
    try {
      fn();
    } finally {
      this.stack.pop();
    }
    return this;
  }

  /** A round tube along a polyline of 3D points, soft-shaded, with capped ends. o.sides (default 6). */
  pipe(points, r, o) {
    const n = o.sides || 6;
    const frames = [];
    let x = null;
    for (let i = 0; i < points.length; i++) {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
      const z = V.norm(V.sub(b, a));
      if (!x) {
        x = V.cross([0, 0, 1], z);
        if (V.len(x) < 1e-6) x = [1, 0, 0];
      }
      x = V.norm(V.sub(x, V.mul(z, V.dot(x, z))));
      frames.push({ o: points[i], x, y: V.cross(z, x) });
    }
    return this._prim(o, (emit) => {
      const R = (f, i) => {
        const a = (i * 2 * Math.PI) / n;
        const d = V.add(V.mul(f.x, Math.cos(a)), V.mul(f.y, Math.sin(a)));
        return [V.add(f.o, V.mul(d, r)), d];
      };
      const tex = MATERIALS[o.c];
      const tile = tex ? tex.scale * ((o.uv && o.uv.scale) || 1) : 1;
      const girth = Math.max(1, Math.round((2 * Math.PI * r) / tile)) * tile;
      const run = [0];
      for (let k = 1; k < points.length; k++) run.push(run[k - 1] + V.len(V.sub(points[k], points[k - 1])));
      for (let k = 0; k < frames.length - 1; k++) {
        for (let i = 0; i < n; i++) {
          const [p0, n0] = R(frames[k], i), [p1, n1] = R(frames[k], i + 1);
          const [p2, n2] = R(frames[k + 1], i + 1), [p3, n3] = R(frames[k + 1], i);
          const a = (i / n) * girth, b = ((i + 1) / n) * girth;
          emit([p0, p1, p2, p3], [n0, n1, n2, n3], tex ? [[a, run[k]], [b, run[k]], [b, run[k + 1]], [a, run[k + 1]]] : null);
        }
      }
      emit(Array.from({ length: n }, (_, i) => R(frames[frames.length - 1], i)[0]));
      emit(Array.from({ length: n }, (_, i) => R(frames[0], n - 1 - i)[0]));
    });
  }

  /**
   * A flat picture frame in the x-z plane facing −y: outer w × h, bars `bar` wide, `depth` thick, bottom edge on z = 0.
   * o.outer: false leaves out its outer walls, for a frame set in an opening: there they would lie back to back with the reveal.
   */
  frame(w, h, bar, depth, o) {
    const x0 = -w / 2, x1 = w / 2, xi0 = x0 + bar, xi1 = x1 - bar, zi0 = bar, zi1 = h - bar;
    return this._prim(o, (emit) => {
      const F = (x, z) => [x, -depth, z], K = (x, z) => [x, 0, z];
      emit([F(x0, 0), F(x1, 0), F(xi1, zi0), F(xi0, zi0)]);
      emit([F(x1, 0), F(x1, h), F(xi1, zi1), F(xi1, zi0)]);
      emit([F(x1, h), F(x0, h), F(xi0, zi1), F(xi1, zi1)]);
      emit([F(x0, h), F(x0, 0), F(xi0, zi0), F(xi0, zi1)]);
      // outer and inner walls
      if (o.outer !== false) {
        emit([K(x0, 0), K(x1, 0), F(x1, 0), F(x0, 0)]);
        emit([K(x1, 0), K(x1, h), F(x1, h), F(x1, 0)]);
        emit([K(x1, h), K(x0, h), F(x0, h), F(x1, h)]);
        emit([K(x0, h), K(x0, 0), F(x0, 0), F(x0, h)]);
      }
      emit([F(xi0, zi0), F(xi1, zi0), K(xi1, zi0), K(xi0, zi0)]);
      emit([F(xi1, zi0), F(xi1, zi1), K(xi1, zi1), K(xi1, zi0)]);
      emit([F(xi1, zi1), F(xi0, zi1), K(xi0, zi1), K(xi1, zi1)]);
      emit([F(xi0, zi1), F(xi0, zi0), K(xi0, zi0), K(xi0, zi1)]);
    });
  }

  /** A flat rectangle in the x-z plane facing −y, bottom edge on z = 0 (glass panes, signs, decals); keep it at least 0.004 off the wall behind it. */
  panel(w, h, o) {
    return this.poly([[-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, 0, h], [-w / 2, 0, h]], o);
  }
  /** A flat rectangle lying on z = 0 facing up (rugs, paint, puddles); keep it at least 0.004 above what it lies on. */
  decal(w, d, o) {
    return this.poly([[-w / 2, -d / 2, 0], [w / 2, -d / 2, 0], [w / 2, d / 2, 0], [-w / 2, d / 2, 0]], o);
  }
}
