// Shared by the road models: a flat "surface" made of convex pieces that never overlap, so markings are
// cut into the road as adjacent faces. Pieces of one finish and level are joined into regions and each
// region is triangulated over the corners the drawing really has; kerb steps and outer walls follow from
// the region borders. A piece's finish is a name in FINISH (a textured material with its tint) or a flat
// palette swatch (road paint, metal covers, the game's grass).
import { Mesh } from 'kit/mesh.js';

export const Z_ROAD = 0.01;
export const Z_KERB = 0.02;
export const HI = { z: Z_KERB };

// The cross-section every road piece shares at a tile edge, as distances from the road's middle line.
export const KERB_IN = 0.4;
/** Back of the kerbstone: a course of paving flags fills the rest of the tile's edge strip. */
export const KERB_BACK = 0.4375;
export const GUTTER_IN = 0.3;
export const LINE = 0.015;
/** Lane centre the cars drive on (LANE_OFFSET in the game). */
export const LANE = 0.18;
/** Dash and half-gap of the centre line along one tile: two dashes, |y| from DASH[0] to DASH[1]. */
export const DASH = [0.125, 0.375];

const ROAD = '#6a6e78';
// Textures repeat every 0.5 (asphalt, paving), 1 (concrete) or, scaled here, 0.25 (flags, setts, gravel) and
// 0.125 (tactile blisters): all divide a tile and none is slid, so surfaces run on from piece to piece.
// flagsY is flags turned a quarter about the origin, which keeps that true: a kerb's course of flags is laid
// along the kerb whichever way it runs (Surface.flags). Stone (0.42) is kept to the path hub, which never
// butts against a copy of itself.
export const FINISH = {
  asphalt: { c: 'asphalt', tint: ROAD },
  gutter: { c: 'asphalt', tint: '#5f636c' },
  patch: { c: 'asphalt', tint: '#565962' },
  bay: { c: 'asphalt', tint: '#62656d' },
  kerb: { c: 'concrete', tint: '#d2cdc2' },
  kerbFace: { c: 'concrete', tint: '#aaa598' },
  paving: { c: 'paving', tint: '#cfc8ba' },
  flags: { c: 'paving', tint: '#c6bfb0', uv: { scale: 0.5 } },
  flagsY: { c: 'paving', tint: '#c6bfb0', uv: { scale: 0.5, rot: 90 } },
  tactile: { c: 'paving', tint: '#c9a860', uv: { scale: 0.25 } },
  setts: { c: 'cobble', tint: '#a9755f', uv: { scale: 5 / 6 } },
  settsGrey: { c: 'cobble', tint: '#8f8d89', uv: { scale: 5 / 6 } },
  gravel: { c: 'gravel', tint: '#f1e7d5', uv: { scale: 0.625 } },
  edging: { c: 'concrete', tint: '#bdb7aa' },
  flag: { c: 'stone', tint: '#cfc8bb' },
  slab: { c: 'concrete', tint: '#b9b1a1' },
  slabB: { c: 'concrete', tint: '#a8a295' },
  bed: { c: 'soil', tint: '#8a6a50' },
};
const WALL = { kerb: 'kerbFace', paving: 'kerbFace', flags: 'kerbFace', flagsY: 'kerbFace', tactile: 'kerbFace', grassField: 'soil', setts: 'setts', settsGrey: 'settsGrey' };
/** Options for a kit primitive in a finish: m.box(w, d, h, { ...finish('kerb'), at }). */
export const finish = (name) => FINISH[name] || { c: name };

const snap = (v) => Math.round(v * 1e6) / 1e6;
const key = (p) => `${Math.round(p[0] * 1e6)},${Math.round(p[1] * 1e6)}`;
const area2 = (p) => {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const q = p[(i + 1) % p.length];
    a += p[i][0] * q[1] - q[0] * p[i][1];
  }
  return a;
};
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

/** Points on a circle: centre c, radius r, at each angle (degrees, counter-clockwise from +x). Each is [x, y, angle]. */
export function arc(c, r, angles) {
  return angles.map((a) => [snap(c[0] + r * Math.cos((a * Math.PI) / 180)), snap(c[1] + r * Math.sin((a * Math.PI) / 180)), a]);
}
/** n + 1 evenly spaced numbers from a to b. */
export function steps(a, b, n) {
  return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
}

function clip(poly, a, b, inside) {
  const out = [];
  const side = (p) => cross(a, b, p) * (inside ? 1 : -1);
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const sp = side(p), sq = side(q);
    if (sp >= -1e-9) out.push(p);
    if ((sp > 1e-9 && sq < -1e-9) || (sp < -1e-9 && sq > 1e-9)) {
      const t = sp / (sp - sq);
      out.push([snap(p[0] + (q[0] - p[0]) * t), snap(p[1] + (q[1] - p[1]) * t)]);
    }
  }
  return dedupe(out);
}
function dedupe(p) {
  const out = [];
  for (const q of p) {
    const last = out[out.length - 1];
    if (!last || Math.abs(last[0] - q[0]) + Math.abs(last[1] - q[1]) > 2e-6) out.push(q);
  }
  while (out.length > 1 && Math.abs(out[0][0] - out[out.length - 1][0]) + Math.abs(out[0][1] - out[out.length - 1][1]) <= 2e-6) out.pop();
  return out;
}
function straighten(p) {
  let out = p;
  for (let pass = 0; pass < 2; pass++) {
    out = out.filter((q, i, arr) => Math.abs(cross(arr[(i + arr.length - 1) % arr.length], q, arr[(i + 1) % arr.length])) > 1e-9);
  }
  return out;
}
const same = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 2e-6;
/** Triangles of a simple outline (counter-clockwise); it may touch itself along the bridges to its holes. */
function earclip(pts) {
  const idx = pts.map((_, i) => i);
  const tris = [];
  const blocked = (a, b, c, strict) => {
    const e = strict ? 1e-10 : -1e-10;
    for (const j of idx) {
      const p = pts[j];
      if (same(p, a) || same(p, b) || same(p, c)) continue;
      if (cross(a, b, p) >= e && cross(b, c, p) >= e && cross(c, a, p) >= e) return true;
    }
    return false;
  };
  while (idx.length > 3) {
    let cut = -1;
    for (const strict of [false, true]) {
      for (let i = 0; i < idx.length && cut < 0; i++) {
        const a = pts[idx[(i + idx.length - 1) % idx.length]], b = pts[idx[i]], c = pts[idx[(i + 1) % idx.length]];
        if (cross(a, b, c) > 1e-10 && !blocked(a, b, c, strict)) cut = i;
      }
      if (cut >= 0) break;
    }
    if (cut < 0) {
      // What is left has no area: a run of corners along one line.
      if (Math.abs(area2(idx.map((i) => pts[i]))) < 1e-9) return tris;
      throw new Error(`surface: a region could not be triangulated near ${pts[idx[0]]}`);
    }
    tris.push([pts[idx[(cut + idx.length - 1) % idx.length]], pts[idx[cut]], pts[idx[(cut + 1) % idx.length]]]);
    idx.splice(cut, 1);
  }
  if (idx.length === 3 && cross(pts[idx[0]], pts[idx[1]], pts[idx[2]]) > 1e-10) tris.push(idx.map((i) => pts[i]));
  return tris;
}

// Does the way from corner p (between prev and next on a loop with its inside on the left) to q start inside the loop?
function inCone(prev, p, next, q) {
  const turn = cross(prev, p, next);
  const left = cross(p, next, q), right = cross(p, q, prev);
  if (turn > 1e-12) return left > 1e-12 && right > 1e-12;
  if (turn < -1e-12) return left > 1e-12 || right > 1e-12;
  return left > 1e-12;
}
function segmentsCross(a, b, c, d) {
  if (same(a, c) || same(a, d) || same(b, c) || same(b, d)) return false;
  const d1 = cross(a, b, c), d2 = cross(a, b, d), d3 = cross(c, d, a), d4 = cross(c, d, b);
  const on = (p, q, r, v) => Math.abs(v) < 1e-10 && Math.min(p[0], q[0]) - 1e-9 <= r[0] && r[0] <= Math.max(p[0], q[0]) + 1e-9 && Math.min(p[1], q[1]) - 1e-9 <= r[1] && r[1] <= Math.max(p[1], q[1]) + 1e-9;
  if (on(a, b, c, d1) || on(a, b, d, d2) || on(c, d, a, d3) || on(c, d, b, d4)) return true;
  return d1 > 0 !== d2 > 0 && d3 > 0 !== d4 > 0;
}
/** Join a hole (clockwise) into its outline (counter-clockwise) along a bridge neither of them crosses. */
function bridge(outer, hole, others) {
  const edges = [];
  for (const loop of [outer, hole, ...others]) loop.forEach((a, i) => edges.push([a, loop[(i + 1) % loop.length]]));
  let best = null;
  hole.forEach((m, hi) => {
    outer.forEach((p, oi) => {
      const d = Math.hypot(p[0] - m[0], p[1] - m[1]);
      if (best && d >= best.d) return;
      if (!inCone(outer[(oi + outer.length - 1) % outer.length], p, outer[(oi + 1) % outer.length], m)) return;
      if (!inCone(hole[(hi + hole.length - 1) % hole.length], m, hole[(hi + 1) % hole.length], p)) return;
      if (edges.some(([a, b]) => segmentsCross(m, p, a, b))) return;
      if (edges.some(([a]) => !same(a, m) && !same(a, p) && Math.abs(cross(m, p, a)) < 1e-10 && (a[0] - m[0]) * (a[0] - p[0]) + (a[1] - m[1]) * (a[1] - p[1]) < 0)) return;
      best = { d, hi, oi };
    });
  });
  if (!best) throw new Error(`surface: no bridge to the hole at ${hole[0]}`);
  const turned = [...hole.slice(best.hi), ...hole.slice(0, best.hi), hole[best.hi]];
  return [...outer.slice(0, best.oi + 1), ...turned, ...outer.slice(best.oi)];
}

const ROT = [[1, 0, 0, 1], [0, -1, 1, 0], [-1, 0, 0, -1], [0, 1, -1, 0]];

export class Surface {
  constructor() {
    /** @type {{p:number[][], sw:string, z:number, g:number, wall:(string|undefined)}[]} sw: a FINISH name or a palette swatch */
    this.pieces = [];
    this.pins = [];
    this.frames = [[1, 0, 0, 1, 0, 0]];
  }

  /** Run fn in a turned / moved / mirrored frame: turn = quarter turns counter-clockwise, mirror flips x first. */
  frame({ turn = 0, at = [0, 0], mirror = false }, fn) {
    const [a, b, c, d] = ROT[((turn % 4) + 4) % 4];
    const s = mirror ? -1 : 1;
    const local = [a * s, b, c * s, d, at[0], at[1]];
    const t = this.frames[this.frames.length - 1];
    this.frames.push([
      t[0] * local[0] + t[1] * local[2], t[0] * local[1] + t[1] * local[3],
      t[2] * local[0] + t[3] * local[2], t[2] * local[1] + t[3] * local[3],
      t[0] * local[4] + t[1] * local[5] + t[4], t[2] * local[4] + t[3] * local[5] + t[5],
    ]);
    try {
      fn();
    } finally {
      this.frames.pop();
    }
    return this;
  }
  _pt(p) {
    const t = this.frames[this.frames.length - 1];
    return [snap(t[0] * p[0] + t[1] * p[1] + t[4]), snap(t[2] * p[0] + t[3] * p[1] + t[5])];
  }
  _raw(p, sw, o) {
    let q = dedupe(p);
    if (q.length < 3) return;
    const a = area2(q);
    if (Math.abs(a) < 2e-9) return;
    if (a < 0) q = q.slice().reverse();
    this.pieces.push({ p: q, sw, z: o.z === undefined ? Z_ROAD : o.z, g: o.g === undefined ? 1 : o.g, wall: o.wall });
  }

  /** The flags finish whose courses run along the current frame's 'x' or 'y' axis. */
  flags(axis) {
    const t = this.frames[this.frames.length - 1];
    return Math.abs(axis === 'y' ? t[3] : t[2]) > 0.5 ? 'flagsY' : 'flags';
  }

  /** A corner every edge through this point must have: the corners a neighbouring tile has on a shared edge. */
  pin(x, y) {
    this.pins.push(this._pt([x, y]));
    return this;
  }

  /** A convex piece (either winding). o: { z (default the road level), g: tone (a swatch's gradient, a texture's shade), wall: finish of its walls }. */
  add(p, sw, o = {}) {
    this._raw(p.map((q) => this._pt(q)), sw, o);
    return this;
  }
  rect(x0, y0, x1, y1, sw, o = {}) {
    return this.add([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], sw, o);
  }
  /** Any simple outline, concave included: stored as triangles. */
  poly(p, sw, o = {}) {
    let q = dedupe(p.map((pt) => this._pt(pt)));
    if (area2(q) < 0) q = q.slice().reverse();
    for (const t of earclip(q)) this._raw(t, sw, o);
    return this;
  }
  /** Triangles from one point to a run of points. o may be a function of the step index, and may then also return sw. */
  fan(c, run, sw, o = {}) {
    for (let i = 0; i < run.length - 1; i++) {
      const oo = typeof o === 'function' ? o(i) : o;
      this.add([c, run[i], run[i + 1]], oo.sw || sw, oo);
    }
    return this;
  }
  /**
   * The strip between two runs of [x, y, t] points that advance together (t rising on both): quads where
   * their t match, triangles where one run has more points. o may be a function of the step index, and
   * may then also return sw to change the swatch of that step.
   */
  band(A, B, sw, o = {}) {
    let i = 0, j = 0, k = 0;
    while (i < A.length - 1 || j < B.length - 1) {
      const ta = i < A.length - 1 ? A[i + 1][2] : Infinity, tb = j < B.length - 1 ? B[j + 1][2] : Infinity;
      const oo = typeof o === 'function' ? o(k) : o;
      const c = oo.sw || sw;
      if (Math.abs(ta - tb) < 1e-7) {
        this.add([A[i], A[i + 1], B[j + 1], B[j]], c, oo);
        i++;
        j++;
      } else if (ta < tb) {
        this.add([A[i], A[i + 1], B[j]], c, oo);
        i++;
      } else {
        this.add([A[i], B[j + 1], B[j]], c, oo);
        j++;
      }
      k++;
    }
    return this;
  }

  /**
   * Cut a convex shape out of whatever lies there and put a piece of swatch sw in its place.
   * o.over(piece) limits what is cut; o.z / o.g / o.wall as add; sw null only cuts the hole.
   */
  paint(p, sw, o = {}) {
    let q = dedupe(p.map((pt) => this._pt(pt)));
    if (area2(q) < 0) q = q.slice().reverse();
    // Cut along the shape's long sides first, so a line leaves whole lanes beside it instead of slivers.
    let start = 0, longest = 0;
    for (let i = 0; i < q.length; i++) {
      const b = q[(i + 1) % q.length];
      const l = Math.hypot(b[0] - q[i][0], b[1] - q[i][1]);
      if (l > longest + 1e-9) {
        longest = l;
        start = i;
      }
    }
    const order = q.length === 4 ? [start, (start + 2) % 4, (start + 1) % 4, (start + 3) % 4] : q.map((_, i) => (start + i) % q.length);
    // The shape's bounding box is cut out first, so what a slanted side cuts off stays inside the box.
    const xs = q.map((v) => v[0]), ys = q.map((v) => v[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const box = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    const boxOrder = y1 - y0 >= x1 - x0 ? [1, 3, 0, 2] : [0, 2, 1, 3];
    const cuts = [...boxOrder.map((i) => [box[i], box[(i + 1) % 4]]), ...order.map((i) => [q[i], q[(i + 1) % q.length]])];
    const next = [];
    for (const piece of this.pieces) {
      if (o.over && !o.over(piece)) {
        next.push(piece);
        continue;
      }
      let inter = piece.p;
      for (let i = 0; i < q.length && inter.length >= 3; i++) inter = clip(inter, q[i], q[(i + 1) % q.length], true);
      if (inter.length < 3 || Math.abs(area2(inter)) < 2e-9) {
        next.push(piece);
        continue;
      }
      let rem = piece.p;
      for (const [a, b] of cuts) {
        const outside = clip(rem, a, b, false);
        if (outside.length >= 3 && Math.abs(area2(outside)) > 2e-9) next.push({ ...piece, p: outside });
        rem = clip(rem, a, b, true);
        if (rem.length < 3) break;
      }
    }
    this.pieces = next;
    if (sw) this._raw(q, sw, o);
    return this;
  }
  paintRect(x0, y0, x1, y1, sw, o = {}) {
    return this.paint([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], sw, o);
  }

  _grid(cell) {
    const map = new Map();
    const put = (ix, iy, v) => {
      const k = `${ix},${iy}`;
      let list = map.get(k);
      if (!list) map.set(k, (list = []));
      list.push(v);
    };
    return { map, put, at: (x, y) => map.get(`${Math.floor(x / cell)},${Math.floor(y / cell)}`) || [] };
  }

  /** Give every edge the corners of its neighbours that lie along it, so no edge ends in the middle of another. */
  tfix() {
    const CELL = 0.1;
    const grid = this._grid(CELL);
    const seen = new Set();
    for (const piece of [{ p: this.pins }, ...this.pieces]) {
      for (const q of piece.p) {
        const k = key(q);
        if (seen.has(k)) continue;
        seen.add(k);
        grid.put(Math.floor(q[0] / CELL), Math.floor(q[1] / CELL), q);
      }
    }
    for (const piece of this.pieces) {
      const out = [];
      for (let i = 0; i < piece.p.length; i++) {
        const a = piece.p[i], b = piece.p[(i + 1) % piece.p.length];
        out.push(a);
        const dx = b[0] - a[0], dy = b[1] - a[1], len2 = dx * dx + dy * dy;
        const on = [];
        const x0 = Math.floor((Math.min(a[0], b[0]) - 1e-6) / CELL), x1 = Math.floor((Math.max(a[0], b[0]) + 1e-6) / CELL);
        const y0 = Math.floor((Math.min(a[1], b[1]) - 1e-6) / CELL), y1 = Math.floor((Math.max(a[1], b[1]) + 1e-6) / CELL);
        for (let ix = x0; ix <= x1; ix++) {
          for (let iy = y0; iy <= y1; iy++) {
            for (const v of grid.map.get(`${ix},${iy}`) || []) {
              const t = ((v[0] - a[0]) * dx + (v[1] - a[1]) * dy) / len2;
              if (t <= 1e-6 || t >= 1 - 1e-6) continue;
              if (Math.abs((v[0] - a[0]) * dy - (v[1] - a[1]) * dx) / Math.sqrt(len2) > 2e-6) continue;
              on.push([t, v]);
            }
          }
        }
        on.sort((p, q) => p[0] - q[0]);
        for (const [, v] of on) out.push(v);
      }
      piece.p = dedupe(out);
    }
    return this;
  }

  // Corners that should be one point but differ in the last digits become one point.
  _weld() {
    const grid = new Map();
    const canon = (q) => {
      const ix = Math.round(q[0] * 1e5), iy = Math.round(q[1] * 1e5);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          for (const v of grid.get(`${ix + dx},${iy + dy}`) || []) if (Math.abs(v[0] - q[0]) + Math.abs(v[1] - q[1]) < 4e-6) return v;
        }
      }
      const k = `${ix},${iy}`;
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(q);
      return q;
    };
    this.pins = this.pins.map(canon);
    for (const piece of this.pieces) piece.p = dedupe(piece.p.map(canon));
    this.pieces = this.pieces.filter((piece) => piece.p.length >= 3 && Math.abs(area2(piece.p)) > 2e-9);
  }

  /**
   * Write the surface into a kit Mesh: the tops, a step wall wherever a region borders a lower one, and a wall
   * down to `base` where it borders nothing, unless o.open(mx, my) says that edge joins a neighbouring tile.
   * Where an open edge cuts a raised strip that has such a wall along it, the strip gets an end wall, so nothing
   * looks in under a footway from the tile's end; o.ends(mx, my) asks for one on every raised piece of that edge,
   * where a neighbour lies lower.
   * o.lift raises everything; o.walls: false leaves only the tops.
   */
  emit(mesh, o = {}) {
    this._weld();
    this.tfix();
    const lift = o.lift || 0, base = o.base === undefined ? 0 : o.base;
    const pieces = this.pieces;
    const ids = new Map(), pts = [];
    const id = (q) => {
      const k = key(q);
      let i = ids.get(k);
      if (i === undefined) {
        i = pts.length;
        ids.set(k, i);
        pts.push(q);
      }
      return i;
    };
    const kind = pieces.map((p) => `${p.sw}|${p.z}|${p.g}|${p.wall || ''}`);
    const rings = pieces.map((p) => p.p.map(id));
    const half = new Map();
    rings.forEach((ring, i) => {
      ring.forEach((u, k) => {
        const e = `${u}>${ring[(k + 1) % ring.length]}`;
        if (half.has(e)) throw new Error(`surface: two pieces overlap at ${pts[u]} (${pieces[i].sw} over ${pieces[half.get(e)].sw})`);
        half.set(e, i);
      });
    });
    const parent = pieces.map((_, i) => i);
    const find = (i) => {
      while (parent[i] !== i) i = parent[i] = parent[parent[i]];
      return i;
    };
    rings.forEach((ring, i) => {
      ring.forEach((u, k) => {
        const j = half.get(`${ring[(k + 1) % ring.length]}>${u}`);
        if (j !== undefined && kind[j] === kind[i]) parent[find(i)] = find(j);
      });
    });
    // The borders of each region, and which corners a border really needs.
    const borders = new Map(), meets = new Map();
    const meet = (u, v) => {
      if (!meets.has(u)) meets.set(u, new Set());
      meets.get(u).add(v);
    };
    rings.forEach((ring, i) => {
      ring.forEach((u, k) => {
        const v = ring[(k + 1) % ring.length];
        const j = half.get(`${v}>${u}`);
        if (j !== undefined && kind[j] === kind[i]) return;
        const r = find(i);
        if (!borders.has(r)) borders.set(r, []);
        borders.get(r).push([u, v, j === undefined ? -1 : j]);
        meet(u, v);
        meet(v, u);
      });
    });
    const pinned = new Set(this.pins.map((q) => ids.get(key(q))));
    const needed = (u) => {
      if (pinned.has(u)) return true;
      const around = [...meets.get(u)];
      if (around.length !== 2) return true;
      const a = pts[around[0]], b = pts[around[1]];
      // Cut points are rounded to the grid, so "on the line" allows for that.
      return Math.abs(cross(a, pts[u], b)) / Math.hypot(b[0] - a[0], b[1] - a[1]) > 3e-6;
    };
    const inside = (x, y) => pieces.some((piece) => piece.p.every((a, i) => cross(a, piece.p[(i + 1) % piece.p.length], [x, y]) >= -1e-12));

    const ends = [], walled = new Set();
    for (const [r, edges] of borders) {
      const piece = pieces[r];
      const from = new Map();
      edges.forEach((e, i) => {
        if (!from.has(e[0])) from.set(e[0], []);
        from.get(e[0]).push(i);
      });
      const used = new Set();
      const loops = [];
      edges.forEach((start, si) => {
        if (used.has(si)) return;
        const loop = [];
        let ei = si;
        while (!used.has(ei)) {
          used.add(ei);
          const [u, v, other] = edges[ei];
          loop.push({ u, v, other });
          const next = from.get(v).filter((i) => !used.has(i) || i === si);
          if (!next.length) throw new Error(`surface: an open border at ${pts[v]}`);
          // Where a region touches itself at a corner, the sharpest left turn keeps each loop simple.
          let pick = next[0], bestTurn = -Infinity;
          for (const i of next) {
            const w = edges[i][1];
            const turn = Math.atan2(cross(pts[u], pts[v], pts[w]), (pts[v][0] - pts[u][0]) * (pts[w][0] - pts[v][0]) + (pts[v][1] - pts[u][1]) * (pts[w][1] - pts[v][1]));
            if (turn > bestTurn) {
              bestTurn = turn;
              pick = i;
            }
          }
          ei = pick;
        }
        loops.push(loop.filter((e) => needed(e.u)));
      });
      const outline = (loop) => loop.map((e) => pts[e.u]);
      const outers = loops.filter((l) => l.length >= 3 && area2(outline(l)) > 0);
      const holes = loops.filter((l) => l.length >= 3 && area2(outline(l)) < 0).map(outline);
      if (outers.length !== 1) throw new Error(`surface: a ${piece.sw} region has ${outers.length} outlines near ${pts[edges[0][0]]}`);
      let shape = outline(outers[0]);
      holes.sort((a, b) => Math.max(...b.map((q) => q[0])) - Math.max(...a.map((q) => q[0])));
      holes.forEach((hole, i) => {
        shape = bridge(shape, hole, holes.slice(i + 1));
      });
      const z = piece.z + lift;
      for (const t of earclip(shape)) mesh.poly(t.map((q) => [q[0], q[1], z]), { ...finish(piece.sw), g: piece.g });
      if (o.walls === false) continue;
      const wall = finish(piece.wall || WALL[piece.sw] || piece.sw);
      for (const loop of loops) {
        loop.forEach((e, i) => {
          const a = pts[e.u], b = pts[loop[(i + 1) % loop.length].u];
          let low, g;
          if (e.other >= 0) {
            if (pieces[e.other].z >= piece.z - 1e-9) return;
            low = pieces[e.other].z + lift;
            g = [0.1, 0.8];
          } else {
            const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
            const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
            if (inside(mx + ((b[1] - a[1]) / len) * 3e-4, my - ((b[0] - a[0]) / len) * 3e-4)) throw new Error(`surface: pieces do not meet at ${[mx, my]}`);
            if (o.open && o.open(mx, my)) {
              if (piece.z > Z_ROAD + 1e-9) ends.push({ a, b, z, wall, all: !!(o.ends && o.ends(mx, my)) });
              return;
            }
            low = base;
            g = [0, 0.8];
            walled.add(key(a)).add(key(b));
          }
          mesh.quad([a[0], a[1], low], [b[0], b[1], low], [b[0], b[1], z], [a[0], a[1], z], { ...wall, g });
        });
      }
    }
    // One end wall per run of raised pieces that reaches a walled side: a kerbstone and the flags behind it share one.
    const startsAt = new Map(ends.map((e) => [key(e.a), e]));
    const runsOn = (e, f) => f && f !== e && f.wall === e.wall && Math.abs(f.z - e.z) < 1e-9 && Math.abs(cross(e.a, e.b, f.b)) < 1e-9;
    const continued = new Set(ends.filter((e) => runsOn(e, startsAt.get(key(e.b)))).map((e) => startsAt.get(key(e.b))));
    for (const first of ends) {
      if (continued.has(first)) continue;
      let last = first;
      while (runsOn(last, startsAt.get(key(last.b)))) last = startsAt.get(key(last.b));
      const a = first.a, b = last.b;
      const tunnel = walled.has(key(a)) || walled.has(key(b));
      if (!tunnel && !first.all) continue;
      // Beside a walled side it closes the space under the footway; elsewhere it only has to reach the road.
      const low = tunnel ? base : Z_ROAD + lift;
      mesh.quad([a[0], a[1], low], [b[0], b[1], low], [b[0], b[1], first.z], [a[0], a[1], first.z], { ...first.wall, g: [0, 0.8] });
    }
    return mesh;
  }

  toMesh(o = {}) {
    return this.emit(new Mesh(), o);
  }
}

/** open() for a tile whose listed sides ('n', 'e', 's', 'w') continue into a neighbour: no wall on those edges. */
export function openSides(sides, hx = 0.5, hy = hx) {
  return (x, y) =>
    (sides.includes('n') && y > hy - 1e-5) || (sides.includes('s') && y < -hy + 1e-5) || (sides.includes('e') && x > hx - 1e-5) || (sides.includes('w') && x < -hx + 1e-5);
}

/**
 * A four-sided patch inside the quad between two runs' steps: a0-a1 along the inner run, b0-b1 along the
 * outer one; u runs along the step (0-1), v from the inner run (0) to the outer (1). Its sides stay on the
 * quad's own straight sides, so a patch that reaches v = 1 touches the outer run exactly.
 */
export function patch(a0, a1, b0, b1, u0, u1, v0, v1) {
  const at = (u, v) => {
    const a = [a0[0] + (a1[0] - a0[0]) * u, a0[1] + (a1[1] - a0[1]) * u], b = [b0[0] + (b1[0] - b0[0]) * u, b0[1] + (b1[1] - b0[1]) * u];
    return [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v];
  };
  return [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
}

/** A regular polygon outline, for covers and stones. */
export function ngon(cx, cy, r, n, phase = 0) {
  return Array.from({ length: n }, (_, i) => {
    const a = ((phase + (i * 360) / n) * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
}

/**
 * Lower the kerb to the road at the given [x, y] corners of a finished mesh: a dropped kerb. The kerb's top
 * slopes down to them and its face closes to nothing there.
 */
export function dropKerb(mesh, spots) {
  const hit = (q) => Math.abs(q[2] - Z_KERB) < 1e-6 && spots.some((s) => Math.abs(s[0] - q[0]) + Math.abs(s[1] - q[1]) < 2e-6);
  const out = [];
  for (const f of mesh.polys) {
    const p = f.p.map((q) => (hit(q) ? [q[0], q[1], Z_ROAD] : q));
    const keep = p.map((q, i) => {
      const r = p[(i + 1) % p.length];
      return Math.abs(q[0] - r[0]) + Math.abs(q[1] - r[1]) + Math.abs(q[2] - r[2]) > 1e-7;
    });
    const pick = (list) => (list ? list.filter((_, i) => keep[i]) : list);
    if (keep.filter(Boolean).length >= 3) out.push({ ...f, p: pick(p), t: pick(f.t), uv: pick(f.uv), n: pick(f.n) });
  }
  mesh.polys = out;
  return mesh;
}
