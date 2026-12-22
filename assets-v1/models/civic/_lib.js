// Parts shared by the civic models. Wall-mounted parts are drawn in a wall frame, like kit/arch.js:
// x along the wall, z up, −y out of the wall.

/** A pointed-arch outline [[x, z], ...]: w wide, straight to hs, then two arcs that meet `rise` higher. */
export function archOutline(w, hs, rise, n = 3) {
  const c = (rise * rise - (w * w) / 4) / w, R = w / 2 + c;
  const a1 = Math.atan2(rise, c);
  const pts = [[-w / 2, 0], [w / 2, 0]];
  for (let i = 0; i <= n; i++) pts.push([-c + R * Math.cos((a1 * i) / n), hs + R * Math.sin((a1 * i) / n)]);
  for (let i = n - 1; i >= 0; i--) pts.push([c - R * Math.cos((a1 * i) / n), hs + R * Math.sin((a1 * i) / n)]);
  return pts;
}

/** A raised surround between two outlines with the same number of points (outer, inner), `depth` proud of the wall. */
export function surround(m, outer, inner, depth, o) {
  const n = outer.length;
  m._prim(o, (emit) => {
    const F = (p) => [p[0], -depth, p[1]], K = (p) => [p[0], 0, p[1]];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      emit([F(outer[i]), F(outer[j]), F(inner[j]), F(inner[i])]);
      emit([K(outer[i]), K(outer[j]), F(outer[j]), F(outer[i])]);
      emit([F(inner[i]), F(inner[j]), K(inner[j]), K(inner[i])]);
    }
  });
}

const inset = (w, h, rise, bar, n) => archOutline(w - 2 * bar, h - rise - bar, (rise * (w - 2 * bar)) / w - bar * 0.4, n).map(([x, z]) => [x, z + bar]);

/** A pointed-arch (lancet) window: a stone surround, dark glass, a tinted light in the head, a mullion and a sill. */
export function lancet(m, x, z, w, h, { frame = 'stone', glass = 'glassDark', tint = 'glassTint', bar = 0.022, depth = 0.016, rise = w * 0.85, sill = 'stone', mull = true, n = 3 } = {}) {
  m.group({ at: [x, 0, z] }, () => {
    const outer = archOutline(w, h - rise, rise, n), inner = inset(w, h, rise, bar, n);
    surround(m, outer, inner, depth, { c: frame });
    m.poly(inner.map(([px, pz]) => [px, -0.004, pz]), { c: glass });
    const iw = w - 2 * bar, top = inner[2 + n][1];
    if (tint) {
      const r = iw * 0.3, cz = h - rise - r * 0.2;
      m.poly([[0, -0.0075, cz - r], [r, -0.0075, cz], [0, -0.0075, cz + r], [-r, -0.0075, cz]], { c: tint, g: [0.3, 1] });
    }
    if (mull) m.panel(0.01, (tint ? h - rise - iw * 0.36 : top) - bar, { c: frame, at: [0, -0.009, bar], g: 0.8 });
    if (sill) m.box(w + 0.03, depth + 0.016, 0.018, { c: sill, at: [0, -(depth + 0.016) / 2, -0.018] });
  });
}

/** A pointed double door in a stone surround with strap hinges and ring handles. */
export function archDoor(m, x, z, w, h, { c = 'doorWood', frame = 'stone', iron = 'metalBlack', bar = 0.03, depth = 0.022, rise = w * 0.6, n = 3 } = {}) {
  m.group({ at: [x, 0, z] }, () => {
    const W = w + 2 * bar, H = h + bar, R = (rise * W) / w;
    const outer = archOutline(W, H - R, R, n).map(([px, pz]) => [px, pz - 0.001]);
    const inner = archOutline(w, h - rise, rise, n);
    surround(m, outer, inner, depth, { c: frame });
    m.poly(inner.map(([px, pz]) => [px, -0.005, pz]), { c });
    m.panel(0.007, h - 0.004, { c: iron, at: [0, -0.008, 0], g: 0.6 });
    for (const s of [-1, 1]) {
      for (const hz of [0.2, 0.62]) m.panel(w * 0.34, 0.014, { c: iron, at: [s * w * 0.3, -0.008, (h - rise) * hz + 0.02] });
      m.box(0.014, 0.012, 0.014, { c: 'brass', at: [s * 0.022, -0.011, (h - rise) * 0.45], bevel: 0.004 });
    }
  });
}

/** A stepped buttress against the wall, its foot on z. */
export function buttress(m, x, z, { w = 0.07, out = 0.08, h = 0.5, c = 'stone', cap = null } = {}) {
  const s = [[-0.012, 0], [out, 0], [out, h * 0.46], [out * 0.6, h * 0.58], [out * 0.6, h * 0.86], [-0.012, h]];
  m.sweep(s, w, { c, at: [x, 0, z], rz: -90 });
  if (cap) m.sweep([[out * 0.6, h * 0.86], [-0.012, h], [-0.012, h + 0.012], [out * 0.6 + 0.008, h * 0.86 + 0.012]], w + 0.012, { c: cap, at: [x, 0, z], rz: -90 });
}

/** A tiled spire (or a cone roof) in stepped courses, standing on z = 0 of the frame. */
export function spire(m, { r, h, rows = 6, c, sides = 8, lip = 0.012, at = [0, 0, 0], phase = undefined }) {
  m.group({ at }, () => {
    for (let k = 0; k < rows; k++) {
      const t0 = k / rows, t1 = (k + 1) / rows;
      m.lathe([[r * (1 - t0) + lip, t0 * h], [r * (1 - t1), t1 * h]], { c, sides, phase, smooth: false, g: [1, 0.4], capTop: false, capBottom: false });
    }
  });
}

/** A swept section standing on the ground, run along a polyline of [x, y] points (straight segments, butt joints). */
export function wallRun(m, pts, w, h, o) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) + w;
    m.box(len, w, h, { ...o, at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, o.z || 0], rz: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI });
  }
}
