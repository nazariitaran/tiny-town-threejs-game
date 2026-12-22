// A car body lofted from stations along y (front = −y), with wheel arches cut into the side band,
// soft-shaded as one skin. Details are laid on the skin with car.panel() or built on the front / rear caps.
import { Mesh, V } from 'kit/mesh.js';

const RAD = Math.PI / 180;
const TUCK = 0.008;
const lerp = (a, b, t) => a + (b - a) * t;
const WHEEL_SIDES = 12;
const FLAT = Math.cos(Math.PI / WHEEL_SIDES);

// Half cross-section of a station, sill to centre line: [x, z] × 5.
function ringOf(s) {
  const { hw, bot, top } = s;
  if (s.cabin) {
    const [belt, roofW] = s.cabin;
    return [[hw - TUCK, bot], [hw, belt], [roofW, top - 0.012], [roofW - 0.02, top - 0.002], [0, top]];
  }
  const sh = s.sh === undefined ? 0.015 : s.sh;
  return [[hw - TUCK, bot], [hw, top - sh], [hw - 0.012, top - 0.005], [hw - 0.034, top - 0.001], [0, top]];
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

/**
 * spec: { paint, stations: [{ y, hw, bot, top, cabin?: [belt, roofHalfWidth], sh? }], wheel: { r, w, front, rear, gap },
 *         smooth: degrees }
 * Returns { m, yMin, yMax, top, ringAt, pt, panel, front, rear }.
 */
export function makeCar(spec) {
  const m = new Mesh();
  const st = spec.stations.map((s) => ({ y: s.y, r: ringOf(s) })).sort((a, b) => a.y - b.y);
  const yMin = st[0].y, yMax = st[st.length - 1].y;
  const top = Math.max(...st.map((s) => s.r[4][1]));
  const gz = [0.03, top];

  const ringIn = (list, y) => {
    let i = 0;
    while (i < list.length - 2 && list[i + 1].y < y) i++;
    const a = list[i], b = list[i + 1];
    const t = Math.min(1, Math.max(0, (y - a.y) / (b.y - a.y)));
    return a.r.map((p, k) => [lerp(p[0], b.r[k][0], t), lerp(p[1], b.r[k][1], t)]);
  };
  const base = st.slice();
  const ringAt = (y) => ringIn(base, y);

  // Wheel arches: each spans [ya, yb] on the sill line, snapped to a station when one is close.
  const W = spec.wheel;
  const wz = W.r * FLAT;
  const ra = W.r + (W.gap === undefined ? 0.009 : W.gap);
  const arches = [W.front, W.rear].map((yw) => {
    const ends = [-1, 1].map((d) => {
      const bot = ringAt(yw + d * ra)[0][1];
      const half = Math.sqrt(Math.max(1e-6, ra * ra - (bot - wz) * (bot - wz)));
      let y = yw + d * half;
      const near = st.find((s) => Math.abs(s.y - y) < 0.007);
      if (near) y = near.y;
      else {
        st.push({ y, r: ringAt(y) });
        st.sort((a, b) => a.y - b.y);
      }
      return y;
    });
    return { yw, ya: ends[0], yb: ends[1] };
  });

  const P = (s, k, side) => [side * s.r[k][0], s.y, s.r[k][1]];
  const faces = [];
  const face = (p, c = spec.paint) => {
    const ref = [0, Math.min(yMax - 0.04, Math.max(yMin + 0.04, centroid(p)[1])), 0.07];
    if (V.dot(newell(p), V.sub(centroid(p), ref)) < 0) p = p.slice().reverse();
    faces.push({ p, c });
  };
  for (const side of [1, -1]) {
    for (let i = 0; i < st.length - 1; i++) {
      const a = st[i], b = st[i + 1];
      const inArch = arches.some((ar) => a.y >= ar.ya - 1e-9 && b.y <= ar.yb + 1e-9);
      for (let k = inArch ? 1 : 0; k < 4; k++) face([P(a, k, side), P(b, k, side), P(b, k + 1, side), P(a, k + 1, side)]);
    }
    for (const ar of arches) {
      const upper = st.filter((s) => s.y >= ar.ya - 1e-9 && s.y <= ar.yb + 1e-9).map((s) => P(s, 1, side));
      const N = 6, lower = [];
      for (let i = 0; i <= N; i++) {
        let y, z;
        if (i === 0 || i === N) {
          y = i ? ar.yb : ar.ya;
          z = ringAt(y)[0][1];
        } else {
          const a0 = Math.asin((ringAt(ar.ya)[0][1] - wz) / ra);
          const a = Math.PI - a0 - ((Math.PI - 2 * a0) * i) / N;
          y = ar.yw + Math.cos(a) * ra;
          z = wz + Math.sin(a) * ra;
        }
        const r = ringAt(y);
        const t = (z - r[0][1]) / (r[1][1] - r[0][1]);
        lower.push([side * lerp(r[0][0], r[1][0], t), y, z]);
      }
      let i = 0, j = 0;
      while (i < upper.length - 1 || j < lower.length - 1) {
        const dl = j < lower.length - 1 ? V.len(V.sub(upper[i], lower[j + 1])) : Infinity;
        const du = i < upper.length - 1 ? V.len(V.sub(lower[j], upper[i + 1])) : Infinity;
        if (dl <= du) face([upper[i], lower[j], lower[++j]]);
        else face([upper[i], lower[j], upper[++i]]);
      }
    }
  }
  for (const s of [st[0], st[st.length - 1]]) {
    face([0, 1, 2, 3, 4].map((k) => P(s, k, 1)).concat([3, 2, 1, 0].map((k) => P(s, k, -1))));
  }

  // One soft skin: corner normals average the neighbours that bend by less than the smoothing angle.
  const cosT = Math.cos((spec.smooth === undefined ? 58 : spec.smooth) * RAD);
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
    m.poly(f.p, { c: f.c, n, gz });
  }

  // Dark chassis block behind the arches and under the sills.
  const mid = ringAt((W.front + W.rear) / 2);
  const fy0 = yMin + 0.022, fy1 = yMax - 0.022;
  const fTop = Math.min(ringAt(W.front)[1][1], ringAt(W.rear)[1][1]) - 0.01;
  m.box(2 * (mid[1][0] - 0.015), fy1 - fy0, fTop - 0.026, { c: 'carTrim', at: [0, (fy0 + fy1) / 2, 0.026], g: 0.3 });

  // Wheels: 12-sided tyres resting on z = 0, a dished side wall and a domed hub cap.
  const rh = W.r * 0.6;
  for (const yw of [W.front, W.rear]) {
    for (const side of [1, -1]) {
      const x = ringAt(yw)[1][0] + (W.proud === undefined ? 0.003 : W.proud);
      m.group({ s: [side, 1, 1] }, () => {
        m.group({ at: [x, yw, wz], ry: 90 }, () => {
          m.lathe([[W.r, -W.w], [W.r, -0.007], [W.r - 0.007, 0], [rh, -0.004]], { c: 'tyre', sides: WHEEL_SIDES, capTop: false, capBottom: false });
          m.lathe([[rh, -0.004], [0, 0.004]], { c: 'hubcap', sides: WHEEL_SIDES, smooth: 'all', capBottom: false });
        });
      });
    }
  }

  /** A point on band k (0 side, 1 glass / shoulder, 2 rail, 3 roof / bonnet) at y, v of the way from ring k to k + 1. */
  const pt = (k, y, v, side = 1) => {
    const r = ringAt(y);
    return [side * lerp(r[k][0], r[k + 1][0], v), y, lerp(r[k][1], r[k + 1][1], v)];
  };

  /**
   * Lay a patch of swatch c on band k between y0 and y1, from v0 to v1 across the band, lifted `off` off the
   * skin, on both sides (or o.sides: [1] right / [-1] left). It follows the skin across stations.
   */
  const panel = (c, k, y0, y1, v0, v1, o = {}) => {
    const off = o.off === undefined ? 0.003 : o.off;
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
        m.poly(q, { c, g: o.g, gz: o.gz });
      }
    }
  };

  /** Build in the frame of the front (or rear) cap: x across, z up, −y out of the car. */
  const front = (fn) => m.group({ at: [0, yMin, 0] }, fn);
  const rear = (fn) => m.group({ at: [0, yMax, 0], rz: 180 }, fn);

  return { m, yMin, yMax, top, ringAt, pt, panel, front, rear, paint: spec.paint };
}

/** A flat n-sided disc facing +z of the current frame. */
export function disc(m, r, n, o) {
  m.poly(Array.from({ length: n }, (_, i) => [r * Math.cos((i * 2 * Math.PI) / n), r * Math.sin((i * 2 * Math.PI) / n), 0]), o);
}

/** A bumper bar across a cap frame, with a number plate on it. */
export function bumper(m, w, z, { h = 0.022, d = 0.016, c = 'bumper', plate = true } = {}) {
  m.box(w, d, h, { c, at: [0, -d / 2 + 0.006, z], bevel: 0.005 });
  if (plate) {
    m.box(0.05, 0.004, 0.017, { c: 'plate', at: [0, -d + 0.005, z + (h - 0.017) / 2] });
    m.panel(0.034, 0.005, { c: 'carTrim', at: [0, -d + 0.0015, z + h / 2 - 0.0025] });
  }
}

/** A pair of lamp lenses on a cap frame, mirrored in x. */
export function lamps(m, c, x, z, w, h, { d = 0.006 } = {}) {
  for (const s of [-1, 1]) m.box(w, d, h, { c, at: [s * x, -d / 2 + 0.002, z], bevel: Math.min(0.004, h / 3) });
}

/** Door mirrors at the foot of the windscreen pillars. */
export function mirrors(car, y, { c = null, z = null } = {}) {
  const r = car.ringAt(y);
  for (const s of [-1, 1]) {
    car.m.box(0.015, 0.012, 0.013, { c: c || car.paint, at: [s * (r[1][0] + 0.0035), y, (z === null ? r[1][1] : z) + 0.002], bevel: 0.004, g: [0.3, 0.9] });
  }
}

/** A vertical shut line on the side band at y; handle: a chrome handle just ahead of it. */
export function shutLine(car, y, { handle = false, v0 = 0.06, v1 = 0.97 } = {}) {
  car.panel('carTrim', 0, y - 0.0018, y + 0.0018, v0, v1, { off: 0.0015, g: 0.6 });
  if (handle) car.panel('chrome', 0, y - 0.03, y - 0.012, 0.8, 0.87, { off: 0.004 });
}
