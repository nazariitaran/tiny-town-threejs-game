// Parts shared by the shop models. Wall-mounted parts are drawn in a wall frame (x along the wall, z up,
// −y out of the wall), like kit/arch.js; free-standing props stand on z = 0 of the current frame.
import { Mesh } from 'kit/mesh.js';
import { pixelText } from 'kit/arch.js';

const TAU = Math.PI * 2;

/**
 * A ring doughnut about z, centred on the origin: R ring radius, r tube radius. t0..t1 (degrees) is the part
 * of the tube's section that is built, 0 = the outer equator, 90 = the top; edge0 / edge1 (i → degrees) make
 * that boundary wavy (icing drips). One primitive, so the gradient runs over the whole ring.
 */
export function torus(m, R, r, { seg = 20, tube = 8, t0 = 0, t1 = 360, edge0 = null, edge1 = null, squash = 1, sink = 0, ...o }) {
  const closed = !edge0 && !edge1 && Math.abs(t1 - t0 - 360) < 1e-6;
  return m._prim(o, (emit) => {
    const P = (i, k) => {
      const a = t0 + (edge0 ? edge0(i % seg) : 0), b = t1 + (edge1 ? edge1(i % seg) : 0);
      const ph = (i / seg) * TAU, t = ((a + (b - a) * ((closed ? k % tube : k) / tube)) * Math.PI) / 180;
      // sink pulls the two open edges of a partial tube into the body it lies on (icing on dough).
      const rr = !closed && (k === 0 || k === tube) ? r - sink : r;
      const q = R + rr * Math.cos(t);
      return [[q * Math.cos(ph), q * Math.sin(ph), rr * Math.sin(t) * squash], [Math.cos(t) * Math.cos(ph), Math.cos(t) * Math.sin(ph), Math.sin(t)]];
    };
    for (let i = 0; i < seg; i++) {
      for (let k = 0; k < tube; k++) {
        const c = [P(i, k), P(i + 1, k), P(i + 1, k + 1), P(i, k + 1)];
        emit(c.map((q) => q[0]), c.map((q) => q[1]));
      }
    }
  });
}

/** A point on that doughnut and its frame: [position, normal, along the ring, along the tube] at ring angle ph and tube angle t (degrees). */
export function torusPoint(R, r, ph, t) {
  const a = (ph * Math.PI) / 180, b = (t * Math.PI) / 180;
  const q = R + r * Math.cos(b);
  return [
    [q * Math.cos(a), q * Math.sin(a), r * Math.sin(b)],
    [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)],
    [-Math.sin(a), Math.cos(a), 0],
    [-Math.sin(b) * Math.cos(a), -Math.sin(b) * Math.sin(a), Math.cos(b)],
  ];
}

/**
 * An icing band with drips on a wall frame: a slab w wide between z0 and z1 whose lower edge runs down in
 * rounded drips ([[x, length], ...]), `out` proud of the wall.
 */
export function dripBand(m, w, z0, z1, drips, { c = 'icingPink', out = 0.012, r = 0.024 } = {}) {
  const pts = [[-w / 2, z1], [-w / 2, z0]];
  for (const [x, len] of drips) {
    const zc = z0 - len + r;
    pts.push([x - r, z0], [x - r, zc]);
    for (const a of [225, 270, 315]) pts.push([x + r * Math.cos((a * Math.PI) / 180) * 1.0, zc + r * Math.sin((a * Math.PI) / 180)]);
    pts.push([x + r, zc], [x + r, z0]);
  }
  pts.push([w / 2, z0], [w / 2, z1]);
  m.sweep(pts, out + 0.02, { c, at: [0, 0.01 - out / 2, 0], gz: [z0 - 0.08, z1] });
}

/**
 * Raised pixel lettering on a wall frame, as kit pixelText with depth, but with each letter's pixel runs
 * joined into the fewest upright blocks (about half the triangles). Returns the width.
 */
export function blockText(m, text, { px = 0.02, depth = 0.012, c = 'trimWhite', at = [0, 0, 0], g = 0.9 } = {}) {
  const flat = new Mesh();
  const width = pixelText(flat, text, { px, c });
  const runs = flat.polys.map((f) => {
    const xs = f.p.map((q) => q[0]), zs = f.p.map((q) => q[2]);
    return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
  });
  runs.sort((a, b) => a.x0 - b.x0 || a.x1 - b.x1 || a.z0 - b.z0);
  const blocks = [];
  for (const r of runs) {
    const last = blocks[blocks.length - 1];
    if (last && Math.abs(last.x0 - r.x0) < 1e-6 && Math.abs(last.x1 - r.x1) < 1e-6 && Math.abs(last.z1 - r.z0) < 1e-6) last.z1 = r.z1;
    else blocks.push({ ...r });
  }
  m.group({ at }, () => {
    for (const r of blocks) m.box(r.x1 - r.x0, depth, r.z1 - r.z0, { c, at: [(r.x0 + r.x1) / 2, -depth / 2, r.z0], g });
  });
  return width;
}

/** A rectangle outline w × d centred on the origin with rounded corners; r: one radius or [sw, se, ne, nw]. */
export function roundRect(w, d, r, n = 5) {
  const rr = typeof r === 'number' ? [r, r, r, r] : r;
  const cs = [[-1, -1, 180], [1, -1, 270], [1, 1, 0], [-1, 1, 90]];
  const pts = [];
  cs.forEach(([sx, sy, a0], i) => {
    const q = rr[i];
    if (q < 1e-6) {
      pts.push([(sx * w) / 2, (sy * d) / 2]);
      return;
    }
    const cx = sx * (w / 2 - q), cy = sy * (d / 2 - q);
    for (let k = 0; k <= n; k++) {
      const a = ((a0 + (90 * k) / n) * Math.PI) / 180;
      pts.push([cx + q * Math.cos(a), cy + q * Math.sin(a)]);
    }
  });
  return pts;
}

function roundCorners(w, d, r, n) {
  const rr = typeof r === 'number' ? [r, r, r, r] : r;
  return [[-1, -1, 180], [1, -1, 270], [1, 1, 0], [-1, 1, 90]].map(([sx, sy, a0], i) => {
    const q = rr[i];
    if (q < 1e-6) return [{ p: [(sx * w) / 2, (sy * d) / 2], nrm: null }];
    const cx = sx * (w / 2 - q), cy = sy * (d / 2 - q), out = [];
    for (let k = 0; k <= n; k++) {
      const a = ((a0 + (90 * k) / n) * Math.PI) / 180;
      out.push({ p: [cx + q * Math.cos(a), cy + q * Math.sin(a)], nrm: [Math.cos(a), Math.sin(a)] });
    }
    return out;
  });
}

/**
 * The walls of a rounded rectangle (see roundRect) between z0 and z1: flat sides stay crisp, the corner arcs
 * are shaded round. inward: seen from inside (a parapet's inner face). arcs: [corner, ...] builds only those
 * corner arcs (0 = sw, 1 = se, 2 = ne, 3 = nw), for glazing that wraps a corner.
 */
export function roundWalls(m, w, d, r, z0, z1, { n = 5, inward = false, arcs = null, ...o }) {
  const corners = roundCorners(w, d, r, n);
  return m._prim(o, (emit) => {
    const quad = (a, b, na, nb) => {
      const s = inward ? -1 : 1;
      const pts = [[a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]];
      const nr = [na, nb, nb, na].map((q) => [s * q[0], s * q[1], 0]);
      if (inward) {
        pts.reverse();
        nr.reverse();
      }
      emit(pts, nr);
    };
    corners.forEach((c, i) => {
      if (!arcs || arcs.includes(i)) for (let k = 0; k < c.length - 1; k++) quad(c[k].p, c[k + 1].p, c[k].nrm, c[k + 1].nrm);
      if (arcs) return;
      const a = c[c.length - 1].p, b = corners[(i + 1) % 4][0].p;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nf = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
      quad(a, b, nf, nf);
    });
  });
}

/** A solid rounded-rectangle block standing on z = 0 of the current frame: roundWalls and a flat top. */
export function roundBox(m, w, d, r, h, { n = 5, top = true, at = [0, 0, 0], ...o }) {
  m.group({ at }, () => {
    roundWalls(m, w, d, r, 0, h, { n, ...o });
    if (top) m.extrude(roundRect(w, d, r, n), 0.002, { ...o, g: o.g === undefined ? 1 : o.g, gz: undefined, at: [0, 0, h - 0.002], walls: false, capBottom: false });
  });
}

/** A flat ring at height z between a rounded rectangle and the same outline t further in (a coping, a kerb top). */
export function roundCoping(m, w, d, r, t, z, { n = 5, ...o }) {
  const rr = typeof r === 'number' ? [r, r, r, r] : r;
  const A = roundRect(w, d, rr, n), B = roundRect(w - 2 * t, d - 2 * t, rr.map((q) => (q > t ? q - t : 0)), n);
  return m._prim(o, (emit) => {
    for (let i = 0; i < A.length; i++) {
      const j = (i + 1) % A.length;
      emit([[...A[i], z], [...A[j], z], [...B[j], z], [...B[i], z]]);
    }
  });
}

/** A glazed shop front: one pane behind a frame with `bays` mullions, an optional transom bar and a glint per bay. */
export function glazing(m, x, z, w, h, { bays = 2, bar = 0.022, depth = 0.02, frame = 'trimWhite', glass = 'glassShop', transom = 0, glint = true } = {}) {
  m.group({ at: [x, 0, z] }, () => {
    m.panel(w - bar, h - bar, { c: glass, at: [0, -0.005, bar / 2] });
    m.frame(w, h, bar, depth, { c: frame });
    const iw = w - 2 * bar, ih = h - 2 * bar, bw = iw / bays;
    for (let i = 1; i < bays; i++) m.box(bar * 0.8, depth * 0.8, ih, { c: frame, at: [-iw / 2 + bw * i, -depth * 0.4, bar] });
    if (transom) m.box(iw, depth * 0.8, bar * 0.8, { c: frame, at: [0, -depth * 0.4, h - bar - transom] });
    const gh = ih - (transom ? transom + bar * 0.8 : 0);
    if (glint) {
      for (let i = 0; i < bays; i++) {
        const x0 = -iw / 2 + bw * i, z0 = bar;
        const Q = (u, v) => [x0 + bw * u, -0.008, z0 + gh * v];
        m.quad(Q(0.16, 0.12), Q(0.36, 0.12), Q(0.74, 0.86), Q(0.54, 0.86), { c: 'ice', g: [0.3, 1] });
      }
    }
  });
}

/** A glazed door leaf on a wall frame: a painted frame round one pane, a kick panel and a pull handle. */
export function glassDoor(m, x, z, w, h, { c = 'doorGreen', glass = 'glassShop', handle = 'brass', bar = 0.022, depth = 0.016, kick = 0.06, side = 1 } = {}) {
  m.group({ at: [x, 0, z] }, () => {
    m.panel(w - bar, h - bar, { c: glass, at: [0, -0.004, bar / 2] });
    m.frame(w, h, bar, depth, { c });
    if (kick) m.box(w - 2 * bar, depth * 0.7, kick, { c, at: [0, -depth * 0.35, bar], g: [0, 0.6] });
    m.box(0.012, 0.012, h * 0.24, { c: handle, at: [side * (w / 2 - bar - 0.014), -depth - 0.006, h * 0.36], bevel: 0.004 });
  });
}

/** A wheelie bin standing on the ground, its lid hinge to +y. */
export function wheelieBin(m, { c = 'metalGreen', lid = null, at = [0, 0, 0], rz = 0, s = 1 }) {
  m.group({ at, rz, s }, () => {
    m.cyl(0.064, 0.15, { c, r2: 0.08, sides: 4, smooth: false, at: [0, 0, 0.012] });
    m.box(0.124, 0.128, 0.022, { c: lid || c, at: [0, -0.004, 0.158], bevel: 0.006, g: [0.5, 1] });
    m.box(0.09, 0.014, 0.012, { c: 'black', at: [0, 0.064, 0.152] });
    for (const sx of [-1, 1]) m.cyl(0.02, 0.014, { c: 'tyre', sides: 8, at: [sx * 0.052 - 0.007, 0.046, 0.02], ry: 90 });
  });
}

/** A wooden crate of fruit: n = [across, deep] pieces of `fruit` (a swatch or a list). Tilt it with rx. */
export function crate(m, { at = [0, 0, 0], rz = 0, rx = 0, w = 0.15, d = 0.11, h = 0.05, c = 'woodLight', fruit = 'flowerOrange', n = [3, 2], seed = 1 }) {
  const t = 0.009;
  m.group({ at, rz, rx }, () => {
    m.box(w, d, h * 0.45, { c, g: [0, 0.5] });
    for (const sy of [-1, 1]) m.box(w, t, h, { c, at: [0, sy * (d / 2 - t / 2), 0] });
    for (const sx of [-1, 1]) m.box(t, d - 2 * t, h, { c, at: [sx * (w / 2 - t / 2), 0, 0], g: [0.2, 0.9] });
    const iw = w - 2 * t, id = d - 2 * t, r = Math.min(iw / n[0], id / n[1]) * 0.56;
    const list = Array.isArray(fruit) ? fruit : [fruit];
    for (let i = 0; i < n[0]; i++) {
      for (let j = 0; j < n[1]; j++) {
        m.blob(r, { c: list[(i + j * 2 + seed) % list.length], detail: 0, jitter: 0.05, seed: seed + i * 3 + j * 7, at: [-iw / 2 + (iw * (i + 0.5)) / n[0], -id / 2 + (id * (j + 0.5)) / n[1], h - r * 0.25] });
      }
    }
  });
}

/** A cardboard box with a tape strip. */
export function carton(m, { at = [0, 0, 0], rz = 0, w = 0.1, d = 0.08, h = 0.07, c = 'woodLight' }) {
  m.group({ at, rz }, () => {
    m.box(w, d, h, { c, bevel: 0.004, open: 'b' });
    m.decal(w * 0.22, d + 0.002, { c: 'trimCream', at: [0, 0, h + 0.003] });
  });
}

/** A roof-top air unit: a cabinet on feet with a fan on top and a grille on its front. */
export function acUnit(m, { at = [0, 0, 0], rz = 0, w = 0.22, d = 0.16, h = 0.12, c = 'metalWhite', fans = 1 }) {
  m.group({ at, rz }, () => {
    for (const sx of [-1, 1]) m.box(0.03, d * 0.9, 0.02, { c: 'metalDark', at: [sx * (w / 2 - 0.03), 0, 0], open: 'bt' });
    m.box(w, d, h, { c, at: [0, 0, 0.018], bevel: 0.01 });
    for (let i = 0; i < fans; i++) {
      const x = fans === 1 ? 0 : (i - (fans - 1) / 2) * (w / fans);
      const r = Math.min(d, w / fans) * 0.36;
      m.cyl(r, 0.007, { c: 'metalBlack', sides: 8, at: [x, 0, 0.018 + h - 0.001] });
      m.cyl(r * 0.3, 0.007, { c: 'metalMid', sides: 5, at: [x, 0, 0.018 + h + 0.003] });
    }
    for (let k = 0; k < 3; k++) m.panel(w * 0.78, h * 0.14, { c: 'metalDark', at: [0, -d / 2 - 0.003, 0.018 + h * (0.2 + k * 0.24)], g: [1, 0.2] });
  });
}

/** A mushroom roof vent: a stub and a cap. */
export function roofVent(m, { at = [0, 0, 0], r = 0.035, h = 0.07, c = 'metalLight' }) {
  m.group({ at }, () => {
    m.cyl(r * 0.62, h, { c: 'metalMid', sides: 6, capTop: false });
    m.lathe([[r, h - 0.006], [r, h + 0.004], [r * 0.45, h + r * 0.55], [0, h + r * 0.62]], { c, sides: 8 });
  });
}

/** A flue: a metal stack with a collar and a conical rain cap. */
export function flue(m, { at = [0, 0, 0], r = 0.03, h = 0.26, c = 'metalLight', cap = 'metalMid' }) {
  m.group({ at }, () => {
    m.cyl(r * 1.5, 0.02, { c: cap, sides: 10 });
    m.cyl(r, h, { c, sides: 10 });
    m.cyl(r * 1.12, 0.014, { c: cap, sides: 10, at: [0, 0, h * 0.62] });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.4;
      m.box(0.006, 0.006, 0.03, { c: cap, at: [Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, h - 0.004] });
    }
    m.cone(r * 1.7, r * 0.9, { c: cap, sides: 10, at: [0, 0, h + 0.022] });
  });
}

/** A flat roof inside a parapet on a w × d block, drawn from the wall top (z = 0): a deck, four parapet walls and a coping. */
export function flatRoof(m, { w, d, h = 0.06, t = 0.035, c = 'wallCream', cap = 'trimWhite', deck = 'roofFlat', at = [0, 0, 0], gz = undefined }) {
  m.group({ at }, () => {
    m.decal(w - t, d - t, { c: deck, at: [0, 0, 0.012] });
    for (const sy of [-1, 1]) m.box(w, t, h, { c, at: [0, sy * (d / 2 - t / 2), 0], gz, open: 'b' });
    for (const sx of [-1, 1]) m.box(t, d - 2 * t, h, { c, at: [sx * (w / 2 - t / 2), 0, 0], gz, open: 'b' });
    if (cap) {
      const o = 0.012, ct = t + 2 * o;
      for (const sy of [-1, 1]) m.box(w + 2 * o, ct, 0.016, { c: cap, at: [0, sy * (d / 2 - t / 2), h] });
      for (const sx of [-1, 1]) m.box(ct, d - 2 * t - 2 * o, 0.016, { c: cap, at: [sx * (w / 2 - t / 2), 0, h] });
    }
  });
}

/** A downpipe on a wall frame: from a hopper at z1 down to the ground. */
export function downpipe(m, x, z0, z1, { c = 'metalDark', r = 0.011 } = {}) {
  m.rod([x, -r - 0.004, z0], [x, -r - 0.004, z1], r, { c, sides: 6 });
  m.box(0.042, 0.03, 0.03, { c, at: [x, -0.017, z1 - 0.004] });
  m.box(0.034, 0.012, 0.01, { c, at: [x, -0.008, z0 + (z1 - z0) * 0.45] });
}

/** A round pedestal table with a rim. */
export function table(m, { at = [0, 0, 0], r = 0.085, h = 0.135, top = 'white', rim = 'chrome', leg = 'chrome' }) {
  m.group({ at }, () => {
    m.cyl(r * 0.5, 0.012, { c: leg, sides: 8 });
    m.cyl(0.011, h, { c: leg, sides: 5, capTop: false, capBottom: false });
    m.cyl(r, 0.014, { c: rim, sides: 12, at: [0, 0, h - 0.014] });
    m.cyl(r - 0.008, 0.005, { c: top, sides: 12, at: [0, 0, h - 0.002] });
  });
}

/** A round stool: a padded seat on a post. */
export function stool(m, { at = [0, 0, 0], r = 0.034, h = 0.085, seat = 'seatRed', leg = 'chrome' }) {
  m.group({ at }, () => {
    m.cyl(r * 0.7, 0.008, { c: leg, sides: 5 });
    m.cyl(0.008, h - 0.02, { c: leg, sides: 3, capTop: false, capBottom: false });
    m.cyl(r, 0.022, { c: seat, sides: 8, at: [0, 0, h - 0.022], bevel: 0.007, capBottom: false });
  });
}

/** A parasol: a pole on a foot, a panelled canopy in alternating swatches with a valance, seen from above and below. */
export function parasol(m, { at = [0, 0, 0], r = 0.24, h = 0.5, drop = 0.08, c = ['tomato', 'awnWhite'], n = 8, pole = 'woodLight', foot = true, phase = 0 }) {
  m.group({ at }, () => {
    m.cyl(0.008, h + 0.01, { c: pole, sides: 5 });
    if (foot) m.cyl(0.04, 0.022, { c: 'concreteDark', sides: 8, bevel: 0.006 });
    const zr = h - drop, val = 0.028;
    const R = (i) => {
      const a = ((i + phase) / n) * TAU;
      return [r * Math.cos(a), r * Math.sin(a)];
    };
    for (let i = 0; i < n; i++) {
      const [x0, y0] = R(i), [x1, y1] = R(i + 1), col = c[i % c.length];
      m.tri([x0, y0, zr], [x1, y1, zr], [0, 0, h], { c: col, g: [0.25, 1] });
      m.tri([x1, y1, zr], [x0, y0, zr], [0, 0, h - 0.014], { c: col, g: 0.12 });
      m.quad([x0, y0, zr - val], [x1, y1, zr - val], [x1, y1, zr], [x0, y0, zr], { c: col, g: [0, 0.5] });
      m.quad([x1, y1, zr - val], [x0, y0, zr - val], [x0, y0, zr], [x1, y1, zr], { c: col, g: 0.1 });
    }
    m.sphere(0.013, { c: pole, seg: 6, rings: 4, at: [0, 0, h + 0.012] });
  });
}

/** A planter box with a row of soft plants; details: blob detail per plant (default 1). */
export function planter(m, { at = [0, 0, 0], rz = 0, w = 0.24, d = 0.09, h = 0.07, c = 'woodDark', plants = ['leaf', 'flowerRed', 'leaf'], details = [], r = null, seed = 1 }) {
  m.group({ at, rz }, () => {
    m.box(w, d, h, { c, bevel: 0.008, open: 'b' });
    m.decal(w - 0.022, d - 0.022, { c: 'soilDark', at: [0, 0, h + 0.003] });
    const k = plants.length, pr = r || Math.min(d * 0.52, (w / k) * 0.6);
    plants.forEach((p, i) => m.blob(pr, { c: p, detail: details[i] === undefined ? 1 : details[i], jitter: 0.16, seed: seed + i * 3, at: [-w / 2 + (w * (i + 0.5)) / k, 0, h + pr * 0.55], s: [1.1, 1, 0.85] }));
  });
}

/** An A-frame pavement board, its face to −y: a framed panel with chalk lines or pixel text. */
export function aBoard(m, { at = [0, 0, 0], rz = 0, w = 0.13, h = 0.2, c = 'woodMid', face = 'trimDark', text = null, ink = 'chalk', px = 0.008, lines = 3, head = null }) {
  const lean = 14, th = 0.012;
  m.group({ at, rz }, () => {
    for (const s of [1, -1]) {
      m.group({ at: [0, -s * 0.045, 0], rx: -lean, rz: s === 1 ? 0 : 180 }, () => {
        m.box(w, th, h, { c, at: [0, th / 2, 0], open: 'b' });
        m.panel(w - 0.024, h - 0.05, { c: face, at: [0, -0.003, 0.034] });
        if (head) m.panel(w - 0.024, 0.026, { c: head, at: [0, -0.005, h - 0.042] });
        if (text) pixelText(m, text, { px, c: ink, at: [0, -0.002, h * 0.52] });
        const n = text ? Math.max(0, lines - 1) : lines;
        for (let i = 0; i < n; i++) m.panel((w - 0.05) * (i % 2 ? 0.7 : 1), 0.008, { c: ink, at: [i % 2 ? -(w - 0.05) * 0.15 : 0, -0.006, 0.05 + i * 0.024], g: 0.7 });
      });
    }
  });
}

/** A bollard. */
export function bollard(m, { at = [0, 0, 0], h = 0.12, r = 0.018, c = 'metalLight', band = 'paintYellow' }) {
  m.group({ at }, () => {
    m.cyl(r, h, { c, sides: 6, bevel: 0.006 });
    m.cyl(r + 0.003, 0.016, { c: band, sides: 6, at: [0, 0, h * 0.62], capTop: false, capBottom: false });
  });
}
