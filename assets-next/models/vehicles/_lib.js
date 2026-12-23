// A car body lofted from cross-sections along y (front = −y) as one soft-shaded skin. Glazing, lamps and
// grilles are cells of that skin (flush); shut lines, trims and liveries are patches laid LIFT off it, which
// never lie over each other; wheel arches are cut into the lower side.
// Each cross-section is a ring of nine points from the sill to the centre line:
//   0 sill · 1 rub line · 2 waist · 3 belt · 4 top of the side glass · 5 roof edge · 6 · 7 · 8 centre line
// so band 3 is the side glazing, band 4 the cant rail and pillars, bands 5-7 the roof, screens, bonnet and boot.
import { Mesh, V } from 'kit/mesh.js';

const RAD = Math.PI / 180;
const lerp = (a, b, t) => a + (b - a) * t;
const def = (v, d) => (v === undefined ? d : v);
const WHEEL_SIDES = 14;
const FLAT = Math.cos(Math.PI / WHEEL_SIDES);
const BANDS = 8;
/** How far a patch stands off the curved skin: 0.004 clear of it after the skin's facets have eaten their share. */
export const LIFT = 0.0045;
/** How far a flat panel stands off a flat end face, and off the panel under it. */
export const FLAT_LIFT = 0.004;

/**
 * A section without a cabin: { y, hw, top, zb, z1, z2, sh, crown } (bonnet, boot, nose, tail), or with one:
 * { y, hw, belt, roof, rw, gw, gt, zb, z1, z2, crown }. hw: half-width at the waist; rw / gw: half-width of
 * the roof and at the top of the side glass; gt: how far the glass stops below the roof.
 */
function ringOf(s) {
  const z1 = def(s.z1, 0.057), z2 = def(s.z2, 0.094);
  const low = [[s.hw - def(s.tuck, 0.007), def(s.zb, 0.024)], [s.hw - 0.0012, z1], [s.hw, z2]];
  if (s.roof !== undefined) {
    const gw = def(s.gw, s.rw + 0.007), c = def(s.crown, 0.0012);
    return [...low, [s.hw - 0.004, s.belt], [gw, s.roof - def(s.gt, 0.014)], [s.rw, s.roof - 0.006], [s.rw - 0.016, s.roof - 0.0015], [s.rw * 0.5, s.roof], [0, s.roof + c]];
  }
  const e = [s.hw - 0.0035, s.top - def(s.sh, 0.01)], c = def(s.crown, 0.002);
  return [...low, e, e, [s.hw - 0.013, s.top - 0.0035], [s.hw - 0.032, s.top - 0.001], [s.hw * 0.5, s.top + c * 0.7], [0, s.top + c]];
}

const newell = (p) => {
  const n = [0, 0, 0];
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    n[0] += (a[1] - b[1]) * (a[2] + b[2]);
    n[1] += (a[2] - b[2]) * (a[0] + b[0]);
    n[2] += (a[0] - b[0]) * (a[1] + b[1]);
  }
  return n;
};
const centroid = (p) => V.mul(p.reduce((a, q) => V.add(a, q), [0, 0, 0]), 1 / p.length);
const same = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-6;

/**
 * spec: { paint, tint (a multiplier over the paint, to deepen it), stations, wheel: { r, w, rim, front, rear, gap, style: 'alloy' | 'steel' }, smooth: degrees,
 *         mat(seg, band) → swatch (or [swatch, g, tint]) for that cell of the skin (seg = index of the section in front of it),
 *         cap('front' | 'rear', band) → [[from, to, swatch], ...] across the half-width of the end face }
 * Returns { m, yMin, yMax, top, ringAt, pt, strip, line, across, front, rear, paint }.
 */
export function makeCar(spec) {
  const m = new Mesh();
  const base = spec.stations.map((s, i) => ({ y: s.y, r: ringOf(s), seg: i }));
  const st = base.slice();
  const yMin = base[0].y, yMax = base[base.length - 1].y;
  const top = Math.max(...base.map((s) => s.r[8][1]));
  const gz = [0.02, top];
  const paint = spec.paint;

  const ringAt = (y) => {
    let i = 0;
    while (i < base.length - 2 && base[i + 1].y < y) i++;
    const a = base[i], b = base[i + 1];
    const t = Math.min(1, Math.max(0, (y - a.y) / (b.y - a.y)));
    return a.r.map((p, k) => [lerp(p[0], b.r[k][0], t), lerp(p[1], b.r[k][1], t)]);
  };
  const segAt = (y) => {
    let i = 0;
    while (i < base.length - 2 && base[i + 1].y <= y) i++;
    return i;
  };

  // Wheel arches: each spans [ya, yb] along the sill, snapped to a section when one is close.
  const W = spec.wheel;
  const wz = W.r * FLAT;
  const ra = W.r + def(W.gap, 0.007);
  const arches = [W.front, W.rear].map((yw) => {
    const ends = [-1, 1].map((d) => {
      const bot = ringAt(yw + d * ra)[0][1];
      let y = yw + d * Math.sqrt(Math.max(1e-6, ra * ra - (bot - wz) * (bot - wz)));
      const near = st.find((s) => Math.abs(s.y - y) < 0.008);
      if (near) y = near.y;
      else {
        st.push({ y, r: ringAt(y), seg: segAt(y) });
        st.sort((a, b) => a.y - b.y);
      }
      return y;
    });
    return { yw, ya: ends[0], yb: ends[1] };
  });

  const faces = [];
  const tri = (p, sw) => {
    if (same(p[0], p[1]) || same(p[1], p[2]) || same(p[0], p[2])) return;
    const [c, g, tint] = Array.isArray(sw) ? sw : [sw, undefined, sw === paint ? spec.tint : undefined];
    const n = newell(p);
    if (V.len(n) < 1e-9) return;
    const ref = [0, Math.min(yMax - 0.05, Math.max(yMin + 0.05, centroid(p)[1])), 0.07];
    if (V.dot(n, V.sub(centroid(p), ref)) < 0) p = [p[0], p[2], p[1]];
    faces.push({ p, c, g, tint });
  };
  // Lofted quads are rarely flat: they go in as two triangles, split along the shorter diagonal.
  const quad = (a, b, c, d, sw) => {
    if (V.len(V.sub(a, c)) <= V.len(V.sub(b, d))) {
      tri([a, b, c], sw);
      tri([a, c, d], sw);
    } else {
      tri([a, b, d], sw);
      tri([b, c, d], sw);
    }
  };
  const P = (s, k, side) => [side * s.r[k][0], s.y, s.r[k][1]];
  const mat = (seg, k) => (spec.mat && spec.mat(seg, k)) || paint;

  for (const side of [1, -1]) {
    for (let i = 0; i < st.length - 1; i++) {
      const a = st[i], b = st[i + 1];
      const inArch = arches.some((ar) => a.y >= ar.ya - 1e-9 && b.y <= ar.yb + 1e-9);
      for (let k = inArch ? 2 : 0; k < BANDS; k++) quad(P(a, k, side), P(b, k, side), P(b, k + 1, side), P(a, k + 1, side), mat(a.seg, k));
    }
    // Over each wheel the lower side is a fan between the waist line and the arch.
    for (const ar of arches) {
      const inside = st.filter((s) => s.y >= ar.ya - 1e-9 && s.y <= ar.yb + 1e-9);
      const sa = inside[0], sb = inside[inside.length - 1];
      const upper = inside.map((s) => P(s, 2, side));
      const lower = [P(sa, 1, side), P(sa, 0, side)];
      const a0 = Math.PI - Math.asin(Math.min(1, Math.max(0, (sa.r[0][1] - wz) / ra))), a1 = Math.asin(Math.min(1, Math.max(0, (sb.r[0][1] - wz) / ra)));
      const N = 8;
      for (let i = 1; i < N; i++) {
        const a = lerp(a0, a1, i / N), y = ar.yw + Math.cos(a) * ra, z = wz + Math.sin(a) * ra, r = ringAt(y);
        const k = z <= r[1][1] ? 0 : 1;
        lower.push([side * lerp(r[k][0], r[k + 1][0], (z - r[k][1]) / (r[k + 1][1] - r[k][1])), y, z]);
      }
      lower.push(P(sb, 0, side), P(sb, 1, side));
      let i = 0, j = 0;
      while (i < upper.length - 1 || j < lower.length - 1) {
        const dl = j < lower.length - 1 ? V.len(V.sub(upper[i], lower[j + 1])) : Infinity;
        const du = i < upper.length - 1 ? V.len(V.sub(lower[j], upper[i + 1])) : Infinity;
        if (dl <= du) tri([upper[i], lower[j], lower[++j]], paint);
        else tri([upper[i], lower[j], upper[++i]], paint);
      }
    }
  }
  // End faces, band by band, each split across its half-width into cells.
  for (const [s, end] of [[st[0], 'front'], [st[st.length - 1], 'rear']]) {
    for (let j = 0; j < BANDS; j++) {
      const a = s.r[j], b = s.r[j + 1];
      const cells = (spec.cap && spec.cap(end, j)) || [[0, 1, paint]];
      for (const [f0, f1, c] of cells) {
        const row = (x0, x1) => quad([x0 * a[0], s.y, a[1]], [x1 * a[0], s.y, a[1]], [x1 * b[0], s.y, b[1]], [x0 * b[0], s.y, b[1]], c || paint);
        if (f0 === 0) row(-f1, f1);
        else {
          row(f0, f1);
          row(-f1, -f0);
        }
      }
    }
  }

  // One soft skin: corner normals average the neighbours that bend by less than the smoothing angle.
  const cosT = Math.cos(def(spec.smooth, 50) * RAD);
  const key = (p) => `${Math.round(p[0] * 1e4)},${Math.round(p[1] * 1e4)},${Math.round(p[2] * 1e4)}`;
  const at = new Map();
  for (const f of faces) {
    const n = newell(f.p);
    f.area = V.len(n) / 2;
    f.fn = V.norm(n);
    for (const p of f.p) {
      const k = key(p);
      if (!at.has(k)) at.set(k, []);
      at.get(k).push(f);
    }
  }
  for (const f of faces) {
    const n = f.p.map((p) => {
      let s = [0, 0, 0];
      for (const g of at.get(key(p))) if (V.dot(g.fn, f.fn) >= cosT) s = V.add(s, V.mul(g.fn, g.area));
      return V.norm(s);
    });
    m.poly(f.p, { c: f.c, n, gz, g: f.g, tint: f.tint });
  }

  // Dark chassis block behind the arches and under the sills.
  const mid = ringAt((W.front + W.rear) / 2);
  const fy0 = yMin + 0.024, fy1 = yMax - 0.024;
  const fTop = Math.min(ringAt(W.front)[2][1], ringAt(W.rear)[2][1]) - 0.004;
  m.box(2 * (mid[2][0] - 0.02), fy1 - fy0, fTop - 0.02, { c: 'carTrim', at: [0, (fy0 + fy1) / 2, 0.02], g: 0.25 });

  for (const yw of [W.front, W.rear]) {
    for (const side of [1, -1]) {
      const x = ringAt(yw)[2][0] - def(W.inset, 0.002);
      m.group({ s: [side, 1, 1] }, () => m.group({ at: [x, yw, wz], ry: 90 }, () => wheel(m, W)));
    }
  }

  /** A point on band k at y, v of the way from ring point k to k + 1. */
  const pt = (k, y, v, side = 1) => {
    const r = ringAt(y);
    return [side * lerp(r[k][0], r[k + 1][0], v), y, lerp(r[k][1], r[k + 1][1], v)];
  };

  /**
   * Lay a patch of swatch c on band k between y0 and y1, from v0 to v1 across the band, lifted `off` off the
   * skin, on both sides (or o.sides: [1] right / [-1] left). It follows the skin across sections.
   */
  const strip = (c, k, y0, y1, v0, v1, o = {}) => {
    const off = def(o.off, LIFT);
    const ys = [y0, ...base.map((s) => s.y).filter((y) => y > y0 + 1e-6 && y < y1 - 1e-6), y1];
    for (const side of o.sides || [1, -1]) {
      const lo = ys.map((y) => pt(k, y, v0, side)), hi = ys.map((y) => pt(k, y, v1, side));
      const ns = [];
      for (let i = 0; i < ys.length - 1; i++) {
        let n = V.norm(newell([lo[i], lo[i + 1], hi[i + 1], hi[i]]));
        const c0 = centroid([lo[i], lo[i + 1], hi[i + 1], hi[i]]);
        if (V.dot(n, V.sub(c0, [0, c0[1], 0.07])) < 0) n = V.mul(n, -1);
        ns.push(n);
      }
      const vn = ys.map((_, i) => V.norm(V.add(ns[Math.max(0, i - 1)], ns[Math.min(ns.length - 1, i)])));
      const L = lo.map((p, i) => V.add(p, V.mul(vn[i], off))), H = hi.map((p, i) => V.add(p, V.mul(vn[i], off)));
      for (let i = 0; i < ys.length - 1; i++) {
        let q = [L[i], L[i + 1], H[i + 1], H[i]];
        if (V.dot(newell(q), ns[i]) < 0) q = q.reverse();
        m.poly(q, { c, g: o.g, gz: o.gz, n: o.soft === false ? null : [ns[i], ns[i], ns[i], ns[i]] });
      }
    }
  };

  /** A shut line across bands k0..k1 (inclusive) at y. */
  const line = (y, k0, k1, o = {}) => {
    const w = def(o.w, 0.0018);
    for (let k = k0; k <= k1; k++) strip(def(o.c, 'carTrim'), k, y - w / 2, y + w / 2, k === k0 ? def(o.v0, 0) : 0, k === k1 ? def(o.v1, 1) : 1, { g: 0.5, sides: o.sides });
  };

    /** A patch right across bands k0..k1 between y0 and y1 (a scuttle panel, a boot shut line). */
  const across = (c, y0, y1, k0, k1, o = {}) => {
    for (let k = k0; k <= k1; k++) strip(c, k, y0, y1, 0, 1, { g: 0.5, ...o });
  };

  /** Build in the frame of the front (or rear) end face: x across, z up, −y out of the car. */
  const front = (fn) => m.group({ at: [0, yMin, 0] }, fn);
  const rear = (fn) => m.group({ at: [0, yMax, 0], rz: 180 }, fn);

  return { m, yMin, yMax, top, ringAt, pt, strip, line, across, front, rear, paint, tint: spec.tint };
}

const ring = (r, z, n = WHEEL_SIDES) => Array.from({ length: n }, (_, i) => {
  const a = Math.PI / n + (i * 2 * Math.PI) / n;
  return [r * Math.cos(a), r * Math.sin(a), z];
});

// A wheel about z, its outer face toward +z at z = 0: a soft tyre, then an alloy (a dished rim with five
// spokes over a dark well) or a steel wheel under a domed trim.
function wheel(m, W) {
  const rim = def(W.rim, W.r * 0.66);
  m.lathe([[W.r, -W.w], [W.r, -0.005], [rim + 0.0015, 0.0008]], { c: 'tyre', sides: WHEEL_SIDES, smooth: 'all', capTop: false, capBottom: false });
  if (W.style === 'steel') {
    // A pressed steel wheel: a dished disc with slots round a raised centre cap.
    m.lathe([[rim + 0.0015, 0.0008], [rim * 0.4, -0.0015]], { c: def(W.c, 'hubcap'), sides: WHEEL_SIDES, capBottom: false, capTop: false });
    m.lathe([[rim * 0.4, -0.0015], [rim * 0.3, 0.003]], { c: 'hubcap', sides: 7, capBottom: false });
    for (let i = 0; i < 7; i++) {
      m.group({ rz: i * (360 / 7) }, () => m.poly([[rim * 0.58, -0.0026, 0.0034], [rim * 0.82, -0.0034, 0.0042], [rim * 0.82, 0.0034, 0.0042], [rim * 0.58, 0.0026, 0.0034]], { c: 'black', g: 0.3 }));
    }
    return;
  }
  m.lathe([[rim + 0.0015, 0.0008], [rim - 0.0025, -0.006]], { c: 'hubcap', sides: WHEEL_SIDES, capTop: false, capBottom: false });
  m.poly(ring(rim - 0.0025, -0.006), { c: 'carTrim', g: 0.2 });
  for (let i = 0; i < 5; i++) {
    m.group({ rz: 90 + i * 72 }, () => {
      m.poly([[0.004, -0.0042, -0.002], [rim - 0.001, -0.003, -0.0008], [rim - 0.001, 0.003, -0.0008], [0.004, 0.0042, -0.002]], { c: 'hubcap' });
    });
  }
  m.poly(ring(0.0085, 0.0002, 10), { c: 'hubcap', g: [0.6, 1] });
}

/** Door mirrors on short stalks at the foot of the windscreen pillars. */
export function mirrors(car, y, { c = null, dz = 0.002 } = {}) {
  const r = car.ringAt(y);
  for (const s of [-1, 1]) {
    // The shell is open at the back and the glass closes it: no shell face lies behind the glass.
    const x = s * (r[3][0] + 0.0065), z = r[3][1] + dz;
    car.m.box(0.014, 0.009, 0.008, { c: c || car.paint, tint: c ? undefined : car.tint, at: [x, y - 0.004, z + 0.0045], rx: -90, open: 't', g: [0.3, 0.9] });
    car.m.panel(0.014, 0.009, { c: 'carTrim', at: [x, y + 0.004, z], rz: 180, g: 0.4 });
  }
}

/**
 * A number plate on an end-face frame, 0.006 off it (the car's length includes it): a pale or yellow plate
 * with a line of dark characters. The characters are cells of the plate, not laid over it, and every cell
 * meets its neighbours corner to corner.
 */
export function plate(m, z, { c = 'plate', w = 0.056, h = 0.0135, y = -0.006 } = {}) {
  const z0 = z, z1 = z + h * 0.29, z2 = z + h * 0.71, z3 = z + h;
  const xs = [-w / 2, ...[[-0.016, 0.014], [0.003, 0.009], [0.017, 0.012]].flatMap(([x, cw]) => [x - cw / 2, x + cw / 2]), w / 2];
  const P = (x, zz) => [x, y, zz];
  const pale = { c, g: 0.9 };
  for (let i = 0; i < xs.length - 1; i++) m.quad(P(xs[i], z1), P(xs[i + 1], z1), P(xs[i + 1], z2), P(xs[i], z2), i % 2 ? { c: 'black' } : pale);
  // The margins under and over the characters, as fans that take in every corner of the row between them.
  for (let i = xs.length - 1; i > 0; i--) m.tri(P(xs[0], z0), i === xs.length - 1 ? P(xs[i], z0) : P(xs[i + 1], z1), P(xs[i], z1), pale);
  m.tri(P(xs[0], z0), P(xs[1], z1), P(xs[0], z1), pale);
  for (let i = 0; i < xs.length - 1; i++) m.tri(P(xs[xs.length - 1], z3), i === 0 ? P(xs[0], z3) : P(xs[i - 1], z2), P(xs[i], z2), pale);
  m.tri(P(xs[xs.length - 1], z3), P(xs[xs.length - 2], z2), P(xs[xs.length - 1], z2), pale);
}

/** Door handles: small bright bars on band k at the given heights across it, just behind each y. */
export function handles(car, ys, { k = 2, v = 0.72, c = 'chrome' } = {}) {
  for (const y of ys) car.strip(c, k, y, y + 0.017, v, v + 0.1);
}
