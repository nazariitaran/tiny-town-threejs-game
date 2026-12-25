// Shared parts for the suburban houses and the two big houses: wall blocks with their openings filled,
// gables, dormers, slab roofs, garage doors, shutters, lighter windows and the garden kit. Scale: 1 unit = 8 m.
import { V } from 'kit/mesh.js';
import { MATERIALS } from 'kit/materials.gen.js';
import { wall, win, door } from 'kit/real.js';
import { leafMass, limb } from 'kit/flora.js';
import { keepWithin } from 'models/homes/_a.js';

export const GROUND = 0.03;

/**
 * Keeps long flat-painted parts whole. The finishing pass cuts any three- or four-cornered face longer than
 * 0.2 into up to sixteen to shade it, which multiplies gutters, columns, fascias and rails for nothing; a
 * fifth corner in the middle of a face's shortest edge exempts it. Call last in a build. test: which faces
 * (default: every palette-swatch face; textured walls, roofs and ground keep their shading detail).
 */
export function keepWhole(m, test = (f) => !MATERIALS[f.sw]) {
  for (const f of m.polys) {
    if (f.p.length !== 4 || !test(f)) continue;
    const len = (j) => V.len(V.sub(f.p[(j + 1) % 4], f.p[j]));
    let k = 0;
    for (let j = 1; j < 4; j++) if (len(j) < len(k)) k = j;
    if (Math.max(len(0), len(1), len(2), len(3)) <= 0.2) continue;
    const b = (k + 1) % 4, at = k + 1;
    f.p.splice(at, 0, V.lerp(f.p[k], f.p[b], 0.5));
    f.t.splice(at, 0, (f.t[k] + f.t[b]) / 2);
    if (f.n) f.n.splice(at, 0, V.norm(V.add(f.n[k], f.n[b])));
    if (f.uv) f.uv.splice(at, 0, [(f.uv[k][0] + f.uv[b][0]) / 2, (f.uv[k][1] + f.uv[b][1]) / 2]);
  }
  return m;
}

/**
 * Fill one opening cut by wall(). t: 'win' (lite: true for winLite) | 'ribbon' (n panes side by side) |
 * 'door' | 'french' | 'garage'. Any opening may carry shut (a shutter swatch or { c, tint }) or head ({ c, tint } of a flat lintel laid on the wall).
 */
export function fill(m, o) {
  const { t = 'win', x, z, w, h, shut, head, lite, ...rest } = o;
  if (t === 'win') (lite ? winLite : win)(m, x, z, w, h, rest);
  else if (t === 'door') door(m, x, z, w, h, rest);
  else if (t === 'ribbon') {
    const n = rest.n || 2, pw = w / n, cells = rest.cells || [0, 3, 1, 2];
    for (let i = 0; i < n; i++) win(m, x - w / 2 + (i + 0.5) * pw, z, pw, h, { bars: [0, 0], ...rest, cell: cells[i % cells.length], sill: null });
    if (rest.sill !== null) m.box(w + 0.02, 0.036, 0.008, { ...(rest.sill || { c: 'concrete', tint: '#d9d4c8' }), at: [x, 0.006, z - 0.008] });
  } else if (t === 'french') {
    win(m, x, z, w, h, { bars: [1, 2], sill: null, ...rest });
    m.box(w + 0.03, 0.04, 0.01, { c: 'concrete', tint: '#cfc9bc', at: [x, -0.014, z - 0.01] });
  } else if (t === 'garage') garageDoor(m, x, z, w, h, rest);
  if (shut) shutters(m, x, z, w, h, shut);
  if (head) m.panel(w + 0.036, head.h || 0.024, { c: head.c, tint: head.tint, uv: head.uv, at: [x, -0.004, z + h], g: 1 });
}

/**
 * Four walls of a w × d × h block standing at `at`. sides: { s, e, n, w } → a list of openings
 * ({ t, x, z, w, h, ... }, see fill) and of { fn } extras drawn in that wall's frame. skip: sides left out.
 */
export function block(m, { w, d, h, at = [0, 0, 0], mat, sides = {}, skip = '' }) {
  m.group({ at }, () => {
    for (const k of ['s', 'e', 'n', 'w']) {
      if (skip.includes(k)) continue;
      const list = sides[k] || [];
      const ops = list.filter((o) => !o.fn);
      m.side(k, w, d, () => {
        wall(m, k === 's' || k === 'n' ? w : d, h, ops, { gz: [0, 0.5], ...mat });
        for (const o of ops) fill(m, o);
        for (const o of list) if (o.fn) o.fn(m);
      });
    }
  });
}

/** The triangle of wall under a gable (w wide, `rise` tall) in a wall frame, with an optional attic opening. */
export function gable(m, w, rise, mat, op = null) {
  const o = { g: 1, ...mat };
  if (!op) return m.tri([-w / 2, 0, 0], [w / 2, 0, 0], [0, 0, rise], o);
  const xa = op.x === undefined ? op.w / 2 + 0.04 : Math.abs(op.x) + op.w / 2 + 0.04, ph = op.z + op.h + 0.03;
  const xb = (w / 2) * (1 - ph / rise);
  if (xb < xa) throw new Error('gable opening does not fit under the slope');
  wall(m, 2 * xa, ph, [{ x: 0, ...op }], { ...o, gz: [-1, 0] });
  m.poly([[-w / 2, 0, 0], [-xa, 0, 0], [-xa, 0, ph], [-xb, 0, ph]], o);
  m.poly([[xa, 0, 0], [w / 2, 0, 0], [xb, 0, ph], [xa, 0, ph]], o);
  m.tri([-xb, 0, ph], [xb, 0, ph], [0, 0, rise], o);
  fill(m, { x: 0, ...op });
}

/** A wall piece in a wall frame from z up to z + hL at its left end and z + hR at its right (the wedge under a mono-pitch). */
export function wedge(m, w, z, hL, hR, mat) {
  m.poly([[-w / 2, 0, z], [w / 2, 0, z], [w / 2, 0, z + hR], [-w / 2, 0, z + hL]], { g: 1, ...mat });
}

/**
 * A gabled dormer: `at` is the foot of its front wall (front on −y), w × h the wall, d how far it runs back
 * into the roof. mat: the front wall; cover / tint: its roof; cheek: { c, tint } of its sides.
 */
export function dormer(m, { at, w = 0.13, h = 0.11, d = 0.2, rise = 0.05, mat, cover = 'slate', tint, cheek = { c: 'metalDark' }, cell = 1, trim = 'trimWhite', frame = 'trimWhite' }) {
  m.group({ at }, () => {
    const op = { x: 0, z: 0.012, w: w - 0.04, h: h - 0.024, cell, bars: [1, 1], sill: null, frame };
    wall(m, w, h, [op], { g: 1, ...mat });
    fill(m, op);
    m.tri([-w / 2, 0, h], [w / 2, 0, h], [0, 0, h + rise], { g: 1, ...mat });
    m.quad([-w / 2, d, 0], [-w / 2, 0, 0], [-w / 2, 0, h], [-w / 2, d, h], { g: 0.8, ...cheek });
    m.quad([w / 2, 0, 0], [w / 2, d, 0], [w / 2, d, h], [w / 2, 0, h], { g: 0.8, ...cheek });
    const k = rise / (w / 2), ov = 0.016, L = d + 0.02, th = 0.008;
    for (const s of [-1, 1]) {
      const e = [s * (w / 2 + ov), -0.02, h - ov * k + th], r0 = [0, -0.02, h + rise + th];
      const pts = [e, [e[0], L, e[2]], [0, L, r0[2]], r0];
      m.poly(s > 0 ? pts : pts.slice().reverse(), { c: cover, tint, g: [0.55, 1] });
      const lo = (p) => [p[0], p[1], p[2] - th - 0.008];
      const face = [lo(e), lo(r0), r0, e];
      m.poly(s > 0 ? face.slice().reverse() : face, { c: trim });
      const edge = [lo(e), e, [e[0], L, e[2]], lo([e[0], L, e[2]])];
      m.poly(s > 0 ? edge.slice().reverse() : edge, { c: trim });
      // A soffit: without it the camera looks up under the overhang at the back of the fascia.
      const under = pts.map(lo);
      m.poly(s > 0 ? under.slice().reverse() : under, { c: trim, g: 0.3 });
    }
  });
}

/** A roof slab: `pts` are the corners of its top face, counter-clockwise from above; th thick. */
export function slab(m, pts, { c, tint, uv, th = 0.014, edge = 'trimWhite', under = edge, g = [0.55, 1] }) {
  const lo = pts.map((p) => [p[0], p[1], p[2] - th]);
  m.poly(pts, { c, tint, uv, g });
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    m.quad(lo[i], lo[j], pts[j], pts[i], { c: edge });
  }
  m.poly(lo.slice().reverse(), { c: under, g: 0.3 });
}

/** A sectional garage door in an opening: c / tint / uv of the leaf, `sections` horizontal panels, lights: glazed top row. */
export function garageDoor(m, x, z, w, h, { c = 'garageWhite', tint, uv, frame = 'trimWhite', sections = 4, lights = 0, depth = 0.024, handle = 'metalDark' } = {}) {
  m.group({ at: [x, 0, z] }, () => {
    const gy = depth - 0.004, fw = 0.012, sh = (h - fw) / sections;
    for (const s of [-1, 1]) m.box(fw, 0.008, h, { c: frame, at: [s * (w / 2 - fw / 2), gy - 0.004, 0] });
    m.box(w, 0.008, fw, { c: frame, at: [0, gy - 0.004, h - fw] });
    for (let i = 0; i < sections; i++) m.panel(w - 2 * fw, sh - 0.004, { c, tint, uv, at: [0, gy, i * sh + 0.002], g: [0.45, 1] });
    // The dark backing closes the opening at the back of its reveals, so no slit between sections shows the inside.
    m.panel(w, h, { c: 'trimDark', at: [0, gy + 0.004, 0], g: 0.3 });
    if (lights) {
      const lw = (w - 2 * fw - 0.03) / lights - 0.012;
      for (let i = 0; i < lights; i++) m.panel(lw, sh * 0.5, { c: 'glassDark', at: [-(w - 2 * fw - 0.03) / 2 + (i + 0.5) * (lw + 0.012), gy - 0.004, (sections - 1) * sh + sh * 0.25] });
    }
    if (handle) m.box(0.03, 0.005, 0.006, { c: handle, at: [0, gy - 0.004, sh * 1.45] });
  });
}

/** A pair of shutters folded back beside an opening x, z, w, h; c: a swatch or { c, tint }. */
export function shutters(m, x, z, w, h, c) {
  const sw = w / 2, o = typeof c === 'string' ? { c } : c;
  for (const s of [-1, 1]) {
    const cx = x + s * (w / 2 + sw / 2 + 0.003);
    m.panel(sw, h, { ...o, at: [cx, -0.005, z] });
    m.panel(sw * 0.66, h * 0.86, { ...o, at: [cx, -0.009, z + h * 0.07], g: [0.05, 0.5] });
  }
}

/** kit win() with a flat frame and a two-faced sill: for houses with many windows. Same arguments. */
export function winLite(m, x, z, w, h, { depth = 0.024, frame = 'trimWhite', bars = [1, 1], cell = 0, glass = null, sill = { c: 'concrete', tint: '#d9d4c8' }, fw = 0.011 } = {}) {
  m.group({ at: [x, 0, z] }, () => {
    const gy = depth - 0.005, fy = gy - 0.005, iw = w - 2 * fw, ih = h - 2 * fw, bw = 0.006;
    m.panel(w, h, glass ? { c: glass, at: [0, gy, 0] } : { c: 'window', uv: { fit: cell }, at: [0, gy, 0] });
    m.panel(w, fw, { c: frame, at: [0, fy, 0] });
    m.panel(w, fw, { c: frame, at: [0, fy, h - fw] });
    for (const s of [-1, 1]) m.panel(fw, ih, { c: frame, at: [s * (w / 2 - fw / 2), fy, fw] });
    for (let i = 1; i <= bars[0]; i++) m.panel(bw, ih, { c: frame, at: [-iw / 2 + (iw * i) / (bars[0] + 1), fy, fw], g: 0.9 });
    for (let i = 1; i <= bars[1]; i++) m.panel(iw, bw, { c: frame, at: [0, fy, fw + (ih * i) / (bars[1] + 1) - bw / 2], g: 0.9 });
    if (sill) {
      const a = w / 2 + 0.01;
      m.quad([-a, -0.012, 0], [a, -0.012, 0], [a, depth, 0.003], [-a, depth, 0.003], { ...sill, g: 1 });
      m.quad([-a, -0.012, -0.009], [a, -0.012, -0.009], [a, -0.012, 0], [-a, -0.012, 0], { ...sill, g: 0.7 });
    }
  });
}

/** A wall lantern in a wall frame. */
export function lantern(m, x, z, c = 'metalBlack') {
  m.box(0.016, 0.014, 0.026, { c: 'lampGlass', at: [x, -0.014, z] });
  m.box(0.024, 0.025, 0.006, { c, at: [x, -0.0125, z + 0.026] });
}

/** A slim rainwater downpipe in a wall frame at x from z0 to z1, swan-necked `out` to the gutter. */
export function dpipe(m, x, z0, z1, out = 0.056, c = 'metalWhite') {
  m.pipe([[x, -0.009, z0], [x, -0.009, z1 - 0.03], [x, -out, z1]], 0.006, { c, sides: 4 });
}

/** A square post at x, y from z0 up to z1 (white joinery by default). */
export function post(m, x, y, z0, z1, { c = 'trimWhite', w = 0.014, tint } = {}) {
  m.box(w, w, z1 - z0, { c, tint, at: [x, y, z0], open: 'b' });
}

// ---- garden ----------------------------------------------------------------

/** A ground surface (path, drive, patio, bed) from x0, y0 to x1, y1, its top at GROUND + lift. */
export function pad(m, x0, y0, x1, y1, o, lift = 0) {
  m.box(Math.abs(x1 - x0), Math.abs(y1 - y0), GROUND + lift, { open: 'b', g: 1, ...o, at: [(x0 + x1) / 2, (y0 + y1) / 2, 0] });
}

/** A small shrub: cell 0 broad leaves, 1 small leaves, 2 conifer, 3 flowering. */
export function shrub(m, x, y, r, { cell = 0, seed = 1, dark = '#7d9a66', light = '#ffffff', cards = 7, tall = 1, z = GROUND, inner = r >= 0.045 } = {}) {
  leafMass(m, { at: [x, y, z + r * 0.75 * tall], r: [r, r, r * 0.9 * tall], cards, cell, size: Math.min(0.09, r * 1.45), seed, dark, light, detail: 0, inner });
}

/** A clipped hedge from a to b ([x, y]), w thick and h tall, with a few sprays breaking its outline. */
export function hedge(m, a, b, { w = 0.07, h = 0.12, seed = 1, tint = '#a9c492', cards = 0.07, within = null } = {}) {
  const from = m.polys.length;
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), rz = (Math.atan2(dy, dx) * 180) / Math.PI;
  m.group({ at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0], rz }, () => {
    m.box(len, w, h, { c: 'leaves', tint, uv: { scale: 0.45 }, open: 'b', g: [0.55, 1] });
    const n = Math.round(len / cards / 2);
    for (let i = 0; i < n; i++) {
      const x = -len / 2 + ((i + 0.5) / n) * len;
      leafMass(m, { at: [x, 0, h - 0.012], r: [len / n / 2, w * 0.5, 0.02], cards: 3, cell: 1, size: 0.06, seed: seed * 13 + i, dark: '#8aa874', light: '#e6efc4', inner: false });
    }
  });
  if (within) keepWithin(m, from, within);
}

/** A small garden tree `h` tall: a slim bark stem and two or three light crowns. */
export function tree(m, x, y, h, { seed = 1, cell = 0, r = 0.14, light = '#f4f7d8', dark = '#7f9a6c', cards = 9 } = {}) {
  m.group({ at: [x, y, 0] }, () => {
    limb(m, [[0, 0, 0], [0.008, 0.004, h * 0.4], [-0.004, 0.01, h * 0.66]], 0.02, 0.013, { sides: 6 });
    limb(m, [[0.004, 0.006, h * 0.42], [0.07, -0.03, h * 0.66]], 0.011, 0.006, { sides: 4 });
    limb(m, [[0, 0.008, h * 0.5], [-0.07, 0.04, h * 0.7]], 0.011, 0.006, { sides: 4 });
    leafMass(m, { at: [0.07, -0.03, h * 0.72], r: [r * 0.8, r * 0.8, r * 0.62], cards, cell, size: r * 1.05, seed, light, dark, detail: 0 });
    leafMass(m, { at: [-0.07, 0.045, h * 0.76], r: [r * 0.8, r * 0.8, r * 0.62], cards, cell, size: r * 1.05, seed: seed + 3, light, dark, detail: 0 });
    leafMass(m, { at: [0, 0.01, h * 0.9], r: [r * 0.85, r * 0.85, r * 0.6], cards, cell, size: r * 1.05, seed: seed + 7, light, dark, detail: 0 });
  });
}

/** A conifer `h` tall (a garden fir or a clipped cone): a dark core cone and `tiers` whorls of needle sprays. */
export function conifer(m, x, y, h, { seed = 1, r = 0.07, dark = '#6f8f78', light = '#dfead0', tiers = 3, cards = 6 } = {}) {
  m.group({ at: [x, y, 0] }, () => {
    limb(m, [[0, 0, 0], [0, 0, h * 0.5]], Math.max(0.012, r * 0.14), 0.006, { sides: 5 });
    m.cone(r * 0.72, h * 0.86, { c: 'leaves', tint: '#7d9a80', sides: 7, at: [0, 0, h * 0.12], uv: { scale: 0.4 }, smooth: 'all' });
    for (let i = 0; i < tiers; i++) {
      const t = i / tiers, z = h * (0.3 + t * 0.56), rr = r * (1 - t * 0.7);
      leafMass(m, { at: [0, 0, z], r: [rr, rr, h * 0.3 / tiers], cards: Math.max(3, cards - i), cell: 2, size: Math.max(0.05, rr * 1.3), seed: seed * 5 + i, dark, light, inner: false, droop: 0.6 });
    }
  });
}

/** A wheelie bin, 0.07 × 0.09 × 0.13, lid hinge to +y. */
export function bin(m, x, y, c = 'metalGreen', rz = 0) {
  m.group({ at: [x, y, 0.02], rz }, () => {
    m.sweep([[-0.03, 0], [0.03, 0], [0.036, 0.115], [-0.036, 0.115]], 0.08, { c, g: [0.5, 1] });
    m.box(0.078, 0.092, 0.012, { c, at: [0, -0.002, 0.115], g: [0.75, 1] });
  });
}

/** A close-boarded timber fence from a to b ([x, y]), h tall, with posts. */
export function fence(m, a, b, { h = 0.2, tint = '#9a7b5a', posts = 0.3 } = {}) {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), rz = (Math.atan2(dy, dx) * 180) / Math.PI;
  m.group({ at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0], rz }, () => {
    m.box(len, 0.008, h, { c: 'planks', tint, uv: { rot: 90, scale: 0.5 }, open: 'b', g: [0.6, 1] });
    const n = Math.max(1, Math.round(len / posts));
    for (let i = 0; i <= n; i++) m.box(0.016, 0.016, h + 0.012, { c: 'planks', tint, uv: { rot: 90, scale: 0.5 }, at: [-len / 2 + (i / n) * len, 0.008, 0], open: 'b', g: [0.5, 0.9] });
  });
}

/** A round patio table with a parasol and `chairs` seats round it. */
export function parasolSet(m, x, y, { canopy = '#d9d2c0', chairs = 3, open = true, seat = 'woodMid' } = {}) {
  m.group({ at: [x, y, GROUND] }, () => {
    m.cyl(0.055, 0.006, { c: 'woodLight', sides: 10, at: [0, 0, 0.088] });
    m.cyl(0.006, 0.09, { c: 'metalDark', sides: 5 });
    m.cyl(0.004, 0.21, { c: 'metalLight', sides: 5, at: [0, 0, 0.09] });
    if (open) m.cone(0.15, 0.045, { c: 'fabric', tint: canopy, sides: 8, at: [0, 0, 0.26], capBottom: true });
    else m.cone(0.016, 0.14, { c: 'fabric', tint: canopy, sides: 6, at: [0, 0, 0.16] });
    for (let i = 0; i < chairs; i++) {
      const a = (i / chairs) * 360 + 30;
      m.group({ rz: a }, () => {
        m.box(0.05, 0.05, 0.007, { c: seat, at: [0, -0.1, 0.05] });
        m.box(0.05, 0.007, 0.06, { c: seat, at: [0, -0.125, 0.05] });
        m.cyl(0.006, 0.05, { c: 'metalDark', sides: 4, at: [0, -0.1, 0], r2: 0.02, capTop: false, capBottom: false });
      });
    }
  });
}

/** A round window in a wall frame: a moulded ring of radius r round a glazed pane (no opening is cut). */
export function oculus(m, x, z, r, { frame = 'trimWhite', cell = 1, glass = null } = {}) {
  const R = r * 1.42 + 0.002;
  m.group({ at: [x, 0, z], rx: 90 }, () => {
    m.lathe([[R, 0], [R, 0.01], [r, 0.01], [r, 0]], { c: frame, sides: 10, capTop: false, capBottom: false });
  });
  m.quad([x - r, -0.004, z - r], [x + r, -0.004, z - r], [x + r, -0.004, z + r], [x - r, -0.004, z + r], glass ? { c: glass } : { c: 'window', uv: { fit: cell } });
  m.panel(2 * r, 0.005, { c: frame, at: [x, -0.008, z - 0.0025] });
  m.panel(0.005, 2 * r, { c: frame, at: [x, -0.008, z - r] });
}
