// Shared construction and garden parts for the townhouses, the bungalows and the family home, at true
// scale (1 unit = 8 m). Wall parts are drawn in a wall frame (m.side): x along the wall, z up, −y out of it.
import { wall, win, door, roof } from 'kit/real.js';
import { leafMass, limb } from 'kit/flora.js';

export const STONE = { c: 'concrete', tint: '#d9d0c0' };
export const IRON = 'metalBlack';
const DEG = 180 / Math.PI;

/** Run fn(len) in a frame whose x axis runs from a to b on the ground plane. */
export function along(m, a, b, fn) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  m.group({ at: [a[0], a[1], a[2] || 0], rz: Math.atan2(b[1] - a[1], b[0] - a[0]) * DEG }, () => fn(len));
}

/** A thin slab standing on z = 0 across y = 0, seen from every side (cloth on a line). */
export function sheet(m, w, h, o) {
  m.box(w, 0.004, h, o);
}

// ---- walls and roofs -------------------------------------------------------

/** Louvred shutters either side of a window opening, in a swatch that can take a tint: o = { c, tint }. */
export function shutters(m, x, z, w, h, o) {
  const sw = w / 2;
  for (const s of [-1, 1]) {
    const cx = x + s * (w / 2 + sw / 2 + 0.003);
    m.box(sw, 0.006, h, { ...o, at: [cx, -0.003, z] });
    for (let k = 0; k < 4; k++) m.panel(sw * 0.74, h * 0.15, { ...o, at: [cx, -0.0105, z + h * (0.07 + k * 0.225)], g: [0, 0.4] });
  }
}

/**
 * A wall panel with what sits in it: items = [{ x, z, w, h, door: true, blank: true, lintel: a flush stone
 * head, shutters: a swatch or { c, tint }, ...win / door options }].
 */
export function face(m, w, h, items, o) {
  wall(m, w, h, items, o);
  for (const { x, z, w: iw, h: ih, door: isDoor, blank, lintel, ...rest } of items) {
    if (lintel) m.panel(iw + 0.034, 0.024, { ...lintel, at: [x, -0.005, z + ih + 0.001] });
    if (rest.shutters && typeof rest.shutters === 'object') {
      shutters(m, x, z, iw, ih, rest.shutters);
      rest.shutters = null;
    }
    if (blank) continue;
    if (isDoor) door(m, x, z, iw, ih, rest);
    else win(m, x, z, iw, ih, rest);
  }
}

/** The wall under a gable on z = 0 of a wall frame, with an optional attic window { z, w, h, ...win options }. */
export function gable(m, w, rise, o, attic = null) {
  const a = w / 2, half = (z) => a * (1 - z / rise);
  if (!attic) {
    m.tri([-a, 0, 0], [a, 0, 0], [0, 0, rise], o);
    return;
  }
  const { z, w: ww, h, ...rest } = attic, b = ww / 2, t = z + h;
  m.quad([-a, 0, 0], [a, 0, 0], [half(z), 0, z], [-half(z), 0, z], o);
  for (const s of [-1, 1]) {
    const pts = [[s * b, 0, z], [s * half(z), 0, z], [s * half(t), 0, t], [s * b, 0, t]];
    m.poly(s > 0 ? pts : pts.reverse(), o);
  }
  m.tri([-half(t), 0, t], [half(t), 0, t], [0, 0, rise], o);
  m.group({ at: [0, 0, z] }, () => {
    wall(m, ww, h, [{ x: 0, z: 0, w: ww, h }], o);
    // wall() leaves an opening that starts at z = 0 without a floor.
    m.quad([-b, 0.024, 0], [-b, 0, 0], [b, 0, 0], [b, 0.024, 0], { ...o, g: 0.35, gz: undefined });
    win(m, 0, 0, ww, h, rest);
  });
}

/** How far ridge tiles run past a bargeboard: their end caps lie over its face. */
const RIDGE_END = 0.005;

/** kit roof() of type 'gable' with its ridge tiles drawn here: the kit's end 0.002 proud of the bargeboards. */
export function gableRoof(m, o) {
  roof(m, { ...o, type: 'gable', ridge: null });
  const { d, rise, c = 'rooftile', tint, uv, overEnd = 0.03, th = 0.012, at = [0, 0, 0], rz = 0 } = o;
  const L = d / 2 + overEnd + RIDGE_END;
  m.group({ at, rz }, () => m.rod([0, -L, rise + th], [0, L, rise + th], 0.011, { c, tint, uv, g: 0.45, sides: 6 }));
}

/**
 * A gable roof running out of a bigger slope: ridge along y, gable end at y = −front. Drawn where the main
 * slope passes through z = 0 at y = 0 and climbs kMain per unit of y; h lifts its eaves above that line
 * (a dormer). The covering ends in the valleys against the main slope.
 */
export function crossGable(m, { w, rise, front = 0, kMain, h = 0, over = 0.045, overEnd = 0.03, c, tint, uv, th = 0.012, fb = 0.016, trim = 'trimWhite', gutter = 'metalWhite', ridge = 0.011 }) {
  const a = w / 2, k = rise / a, E = a + over, ze = h - over * k, top = h + rise, yf = -front - overEnd;
  const ye = ze / kMain, yr = top / kMain;
  const cover = { c, tint, uv, g: [0.55, 1] };
  for (const s of [1, -1]) {
    const f = (pts) => (s > 0 ? pts : pts.slice().reverse());
    m.poly(f([[s * E, yf, ze + th], [s * E, ye, ze + th], [0, yr, top + th], [0, yf, top + th]]), cover);
    m.poly(f([[s * E, yf, ze - fb], [s * E, ye, ze - fb], [s * E, ye, ze + th], [s * E, yf, ze + th]]), { c: trim });
    m.poly(f([[s * E, ye, ze - fb], [s * E, yf, ze - fb], [0, yf, top - fb], [0, yr, top - fb]]), { c: trim, g: 0.3 });
    m.poly(f([[s * E, yf, ze + th], [0, yf, top + th], [0, yf, top - fb], [s * E, yf, ze - fb]]), { c: trim });
    if (gutter) m.rod([s * (E + 0.007), yf, ze - 0.004], [s * (E + 0.007), ye, ze - 0.004], 0.008, { c: gutter, sides: 6, phase: 0 });
  }
  if (ridge) m.rod([0, yf - RIDGE_END, top + th], [0, yr, top + th], ridge, { c, tint, uv, g: 0.45, sides: 6 });
}

/**
 * A dormer standing on a roof slope that climbs kMain per unit of y: front wall w × h at y = 0 with a
 * window, boarded cheeks and a small gable roof. Place it with a group at the foot of its front wall, on the
 * surface of the covering: it is built `th` lower, so that its walls run into the slope and its valleys land on it.
 */
export function dormer(m, { w = 0.17, h = 0.13, rise = 0.055, kMain, c, tint, wallC = { c: 'trimWhite' }, cheek = { c: 'metalMid' }, glazing = {}, th = 0.008 }) {
  const a = w / 2;
  m.group({ at: [0, 0, -th] }, () => {
    face(m, w, h, [{ x: 0, z: 0.014, w: w - 0.04, h: h - 0.022, sill: null, ...glazing }], wallC);
    m.group({ at: [0, 0, h] }, () => gable(m, w, rise, wallC));
    for (const s of [1, -1]) {
      const pts = [[s * a, 0, 0], [s * a, h / kMain, h], [s * a, 0, h]];
      m.poly(s > 0 ? pts : pts.reverse(), cheek);
    }
    crossGable(m, { w, rise, kMain, h, over: 0.014, overEnd: 0.016, c, tint, th, fb: 0.009, gutter: null, ridge: 0.007 });
  });
}

/**
 * A lean-to roof on a wall frame: w wide centred on x, its top edge on the wall at height z, falling
 * `drop` over `out`. Covering, fascia, verges, soffit, a gutter and lead flashing against the wall.
 * flashX: [x0, x1] where the flashing runs, when the roof is wider than the wall behind it.
 */
export function leanTo(m, x, z, w, { out = 0.2, drop = 0.07, c, tint, uv, over = 0.025, th = 0.012, fb = 0.014, trim = 'trimWhite', gutter = 'metalWhite', flash = 'metalMid', flashX = null }) {
  const x0 = x - w / 2 - over, x1 = x + w / 2 + over, zb = z - drop;
  m.quad([x0, -out, zb + th], [x1, -out, zb + th], [x1, 0, z + th], [x0, 0, z + th], { c, tint, uv, g: [0.55, 1] });
  m.quad([x0, -out, zb - fb], [x1, -out, zb - fb], [x1, -out, zb + th], [x0, -out, zb + th], { c: trim });
  m.quad([x1, -out, zb - fb], [x1, 0, z - fb], [x1, 0, z + th], [x1, -out, zb + th], { c: trim });
  m.quad([x0, 0, z - fb], [x0, -out, zb - fb], [x0, -out, zb + th], [x0, 0, z + th], { c: trim });
  m.quad([x0, 0, z - fb], [x1, 0, z - fb], [x1, -out, zb - fb], [x0, -out, zb - fb], { c: trim, g: 0.3 });
  // The back, seen where the roof runs past the end of its wall.
  m.quad([x1, 0, z - fb], [x0, 0, z - fb], [x0, 0, z + th], [x1, 0, z + th], { c: trim });
  if (gutter) m.rod([x0, -out - 0.007, zb - 0.004], [x1, -out - 0.007, zb - 0.004], 0.008, { c: gutter, sides: 6, phase: 0 });
  const [f0, f1] = flashX || [x0, x1];
  if (flash) m.box(f1 - f0, 0.006, 0.016, { c: flash, at: [(f0 + f1) / 2, -0.003, z + th - 0.004] });
}

/**
 * A string course, band or corner-board ring round a w × d block: a box that shows only its rim.
 * gaps: { w: [[x0, x1]] } stops it either side of an opening that crosses it, in that side's wall frame;
 * the ring is then four strips let 0.004 into the walls.
 */
export function band(m, w, d, z, h, o, out = 0.006, gaps = null) {
  if (!gaps) {
    m.box(w + 2 * out, d + 2 * out, h, { ...o, at: [0, 0, z] });
    return;
  }
  const into = 0.004;
  for (const side of ['s', 'e', 'n', 'w']) {
    const half = side === 's' || side === 'n' ? w / 2 + out : d / 2 - into;
    m.side(side, w, d, () => {
      let x = -half;
      for (const [a, b] of [...(gaps[side] || []), [half, half]]) {
        if (a - x > 1e-6) m.box(a - x, out + into, h, { ...o, at: [(a + x) / 2, (into - out) / 2, z] });
        x = b;
      }
    });
  }
}

/** Painted corner boards on the four corners of a w × d block, from z0 to z1. */
export function cornerBoards(m, w, d, z0, z1, { c = 'trimWhite', bw = 0.022 } = {}) {
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) m.box(bw, bw, z1 - z0, { c, at: [sx * (w / 2 - bw / 2 + 0.005), sy * (d / 2 - bw / 2 + 0.005), z0] });
}

/**
 * Steps on a wall frame up to `top` at the wall: n risers, treads `run` deep, a landing `land` deep at the top.
 * The lowest tread is at `foot` or higher: the ground lies at 0.02.
 */
export function steps(m, x, { w = 0.2, top = 0.07, n = 3, run = 0.035, land = 0.06, foot = 0.025, c = 'concrete', tint = '#cfc9bc' } = {}) {
  for (let i = 0; i < n; i++) {
    const depth = land + run * (n - 1 - i), z = (top * i) / n;
    m.box(w, depth, Math.max((top * (i + 1)) / n, foot) - z, { c, tint, at: [x, -depth / 2, z], open: i ? 'b' : '' });
  }
}

/** An iron handrail on slender posts through 3D points; each post drops to the given foot height. */
export function handrail(m, pts, feet, { c = IRON, r = 0.004 } = {}) {
  m.pipe(pts, r, { c, sides: 3 });
  pts.forEach((p, i) => {
    if (feet[i] !== null && feet[i] !== undefined) m.rod([p[0], p[1], feet[i]], p, r * 0.8, { c, sides: 3, capTop: false, capBottom: false });
  });
}

/** An iron railing from a to b ([x, y, z] of its foot): top and bottom rails and slender balusters. */
export function railing(m, a, b, { h = 0.125, c = IRON, gap = 0.028, r = 0.003, low = 0.014 } = {}) {
  const z = a[2] || 0;
  along(m, [a[0], a[1], z], b, (len) => {
    m.rod([0, 0, h], [len, 0, h], r * 1.5, { c, sides: 4 });
    m.rod([0, 0, low], [len, 0, low], r, { c, sides: 3 });
    const n = Math.max(1, Math.round(len / gap));
    for (let i = 0; i <= n; i++) m.rod([(len * i) / n, 0, i % n ? low : 0], [(len * i) / n, 0, h], i % n ? r * 0.8 : r * 1.4, { c, sides: 3, capTop: false, capBottom: false });
  });
}

/**
 * A painted timber balustrade from a to b between posts built elsewhere: two rails and three-sided balusters
 * with a flat face to the right-hand side of a → b (the outside of a veranda).
 */
export function balustrade(m, a, b, { h = 0.115, c = 'trimWhite', gap = 0.034, low = 0.016 } = {}) {
  along(m, a, b, (len) => {
    m.box(len, 0.014, 0.01, { c, at: [len / 2, 0, h - 0.01] });
    m.box(len, 0.01, 0.008, { c, at: [len / 2, 0, low] });
    const n = Math.max(2, Math.round(len / gap));
    for (let i = 1; i < n; i++) {
      m.rod([(len * i) / n, 0, low + 0.006], [(len * i) / n, 0, h - 0.008], 0.0046, { c, g: 0.85, sides: 3, phase: 90, smooth: false, capTop: false, capBottom: false });
    }
  });
}

// ---- boundaries --------------------------------------------------------------

/** A low wall from a to b with a coping. End it on piers: two walls must not overlap at a corner. */
export function lowWall(m, a, b, { h = 0.1, th = 0.035, c = 'brick', tint, uv, cap = STONE, capH = 0.011 } = {}) {
  along(m, a, b, (len) => {
    m.box(len, th, h, { c, tint, uv, at: [len / 2, 0, 0], open: 'b' });
    if (cap) m.box(len, th + 0.01, capH, { ...cap, at: [len / 2, 0, h] });
  });
}

/** A stone course a wall stands on, over the rectangle x0, y0, x1, y1: it closes the gap between the wall and the tile's edge. */
export function footing(m, x0, y0, x1, y1) {
  m.box(x1 - x0, y1 - y0, 0.034, { ...STONE, at: [(x0 + x1) / 2, (y0 + y1) / 2, 0], open: 'b' });
}

/** A square pier with a cap stone, wide enough to stand 0.004 proud of the coping of a wall that ends in it. */
export function pier(m, at, { w = 0.054, h = 0.14, c = 'brick', tint, uv, cap = STONE } = {}) {
  m.box(w, w, h, { c, tint, uv, at: [at[0], at[1], 0], open: 'b' });
  if (cap) m.box(w + 0.014, w + 0.014, 0.012, { ...cap, at: [at[0], at[1], h] });
}

/** A close-boarded timber fence from a to b with posts; ends: which end posts to build ('ab', 'a', 'b', ''). */
export function boardFence(m, a, b, { h = 0.2, tint = '#9a7c5a', every = 0.45, ends = 'ab' } = {}) {
  const o = { c: 'planks', tint, uv: { rot: 90, scale: 0.4 } };
  along(m, a, b, (len) => {
    m.box(len, 0.008, h, { ...o, at: [len / 2, 0, 0], open: 'b' });
    const n = Math.max(1, Math.round(len / every));
    for (let i = 0; i <= n; i++) {
      if ((i === 0 && !ends.includes('a')) || (i === n && !ends.includes('b'))) continue;
      m.box(0.018, 0.018, h + 0.016, { ...o, at: [(len * i) / n, 0, 0], open: 'b' });
    }
  });
}

/** A painted post-and-rail fence from a to b. */
export function railFence(m, a, b, { h = 0.125, c = 'trimWhite', every = 0.24, ends = 'ab' } = {}) {
  along(m, a, b, (len) => {
    const n = Math.max(1, Math.round(len / every));
    for (let i = 0; i <= n; i++) {
      if ((i === 0 && !ends.includes('a')) || (i === n && !ends.includes('b'))) continue;
      m.box(0.016, 0.016, h, { c, at: [(len * i) / n, 0, 0], open: 'b' });
    }
    for (const z of [h * 0.42, h * 0.8]) m.box(len, 0.007, 0.016, { c, at: [len / 2, 0, z], g: 0.9 });
  });
}

/** A clipped hedge from a to b: a box of foliage with sprays breaking its top edges. */
export function hedge(m, a, b, { h = 0.14, w = 0.085, tint = '#7f9a6c', seed = 1, sprays = 4, within = null } = {}) {
  const from = m.polys.length;
  along(m, a, b, (len) => {
    m.box(len, w, h, { c: 'leaves', tint, at: [len / 2, 0, 0], open: 'b', uv: { scale: 0.5 } });
    const n = Math.max(1, Math.round(len / 0.16));
    for (let i = 0; i < n; i++) {
      leafMass(m, { at: [(len * (i + 0.5)) / n, 0, h * 0.62], r: [len / n / 2, w * 0.56, h * 0.42], cards: sprays, cell: 1, size: 0.075, seed: seed + i * 3, inner: false, light: '#dfe9bf', dark: '#86a070' });
    }
  });
  if (within) keepWithin(m, from, within);
}

/** Pushes the faces added since `from` back inside the tile (half its width and depth), whole. */
export function keepWithin(m, from, half) {
  for (const f of m.polys.slice(from)) {
    for (const k of [0, 1]) {
      const at = f.p.map((p) => p[k]);
      const shift = Math.max(0, -half[k] - Math.min(...at)) - Math.max(0, Math.max(...at) - half[k]);
      if (shift) f.p = f.p.map((p) => p.map((v, i) => (i === k ? v + shift : v)));
    }
  }
}

// ---- planting ------------------------------------------------------------------

/** A shrub standing on the ground at [x, y]: r its radius, cell 0 broad leaves, 1 small leaves, 3 in flower. */
export function shrub(m, x, y, r, { cell = 0, seed = 1, cards = 8, dark = '#7d9a66', light = '#ffffff', tall = 0.9, z = 0.02, detail = 0 } = {}) {
  leafMass(m, { at: [x, y, z + r * tall * 0.8], r: [r * 1.08, r, r * tall], cards, cell, size: Math.max(0.06, r * 1.25), seed, dark, light, detail });
}

/**
 * A soil bed with a row of shrubs: plants = [[x, y, r, cell]] relative to the bed's centre. Its top is at
 * 0.028, or 0.012 above at[2] when the bed lies on paving.
 */
export function bed(m, w, d, at, plants = [], { tint = '#8a6a50', seed = 1, ...o } = {}) {
  const z = at[2] === undefined ? 0.016 : at[2];
  m.box(w, d, 0.012, { c: 'soil', tint, at: [at[0], at[1], z] });
  plants.forEach(([x, y, r, cell], i) => shrub(m, at[0] + x, at[1] + y, r, { cell, seed: seed + i * 7, z: z + 0.004, ...o }));
}

/** A terracotta pot with a plant in it. */
export function pot(m, at, { r = 0.022, h = 0.035, c = 'terracottaPot', plant = 0.03, cell = 0, seed = 1, tall = 1, dark = '#7d9a66' } = {}) {
  m.cyl(r * 0.72, h, { c, r2: r, sides: 8, at });
  if (plant) leafMass(m, { at: [at[0], at[1], at[2] + h + plant * tall * 0.6], r: [plant, plant, plant * tall], cards: 6, cell, size: Math.max(0.05, plant * 1.5), seed, dark, detail: 0 });
}

/** A small garden tree about `h` tall: a slender bark stem and a few leafy masses. */
export function smallTree(m, at, { h = 0.42, r = 0.13, seed = 1, cell = 0, light = '#f4f7d8', dark = '#7f9a6c', cards = 11 } = {}) {
  const [x, y] = at, z = at[2] === undefined ? 0.02 : at[2];
  limb(m, [[x, y, z - 0.02], [x + 0.008, y - 0.004, z + h * 0.34], [x - 0.004, y + 0.006, z + h * 0.62]], 0.014, 0.008, { sides: 5 });
  limb(m, [[x + 0.004, y, z + h * 0.42], [x + r * 0.5, y + r * 0.2, z + h * 0.68]], 0.007, 0.004, { sides: 4 });
  limb(m, [[x, y, z + h * 0.46], [x - r * 0.5, y - r * 0.15, z + h * 0.7]], 0.007, 0.004, { sides: 4 });
  leafMass(m, { at: [x + r * 0.42, y + r * 0.2, z + h * 0.74], r: [r * 0.74, r * 0.72, r * 0.64], cards, cell, size: r * 1.05, light, dark, seed, detail: 0 });
  leafMass(m, { at: [x - r * 0.45, y - r * 0.15, z + h * 0.76], r: [r * 0.72, r * 0.74, r * 0.62], cards, cell, size: r * 1.05, light, dark, seed: seed + 3, detail: 0 });
  leafMass(m, { at: [x, y + r * 0.05, z + h * 0.92], r: [r * 0.7, r * 0.7, r * 0.56], cards, cell, size: r * 1.05, light, dark, seed: seed + 5, detail: 0 });
}

// ---- things round a house ---------------------------------------------------------

/** A wheelie bin (0.58 × 0.74 × 1.07 m), its handle and wheels on +y. */
export function bin(m, { at, rz = 0, c = 'metalGreen', tint = '#8f9a92', lid = null }) {
  m.group({ at, rz }, () => {
    m.lathe([[0.046, 0.01], [0.054, 0.116]], { c, tint, sides: 4, smooth: false, s: [1, 1.22, 1] });
    m.box(0.08, 0.098, 0.01, { c: lid || c, tint: lid ? undefined : tint, at: [0, -0.002, 0.116] });
    m.cyl(0.012, 0.076, { c: 'tyre', sides: 6, ry: 90, at: [-0.038, 0.042, 0.012] });
  });
}

/** A bicycle about 1.7 m long standing along x, leaning `lean` degrees. */
export function bike(m, { at, rz = 0, lean = 0, c = 'metalBlue' }) {
  m.group({ at, rz }, () => {
    m.group({ rx: lean }, () => {
      const R = 0.041, rear = [-0.064, 0, R], front = [0.066, 0, R], bb = [-0.012, 0, R + 0.004], seat = [-0.03, 0, 0.098], head = [0.046, 0, 0.1];
      // A tyre is a closed ring, thin at the rim and 0.005 across the tread.
      for (const hub of [rear, front]) m.lathe([[R - 0.006, 0], [R, -0.0025], [R, 0.0025], [R - 0.006, 0]], { c: 'tyre', sides: 8, smooth: false, capTop: false, capBottom: false, at: hub, rx: 90 });
      const tube = (a, b, r = 0.003) => m.rod(a, b, r, { c, sides: 3, capTop: false, capBottom: false });
      tube(bb, seat);
      tube(bb, head);
      tube(seat, head);
      tube(rear, bb, 0.0024);
      tube(rear, seat, 0.0024);
      tube(front, [0.044, 0, 0.112], 0.0026);
      m.rod([0.044, -0.03, 0.114], [0.044, 0.03, 0.114], 0.0026, { c: 'metalBlack', sides: 3 });
      m.box(0.03, 0.014, 0.006, { c: 'tyre', at: [-0.034, 0, 0.106] });
    });
  });
}

/** A garden bench 1.4 m long, facing −y. */
export function bench(m, { at, rz = 0, w = 0.175, tint = '#8a6244' }) {
  const o = { c: 'planks', tint, uv: { scale: 0.3 } };
  m.group({ at, rz }, () => {
    m.box(w, 0.05, 0.007, { ...o, at: [0, 0, 0.05] });
    m.box(w, 0.007, 0.061, { ...o, at: [0, 0.026, 0.055], rx: -8 });
    for (const s of [-1, 1]) {
      m.box(0.008, 0.05, 0.05, { ...o, at: [s * (w / 2 - 0.014), 0, 0] });
      m.box(0.008, 0.008, 0.07, { ...o, at: [s * (w / 2 - 0.014), 0.027, 0.05] });
    }
  });
}

/** A round garden table under a parasol with two chairs. */
export function parasolSet(m, { at, rz = 0, canopy = '#d9c9a0', tint = '#8a6244' }) {
  const wood = { c: 'planks', tint, uv: { scale: 0.3 } };
  m.group({ at, rz }, () => {
    m.cyl(0.058, 0.007, { c: 'planks', tint, uv: { scale: 0.3 }, sides: 10, at: [0, 0, 0.086] });
    m.cyl(0.006, 0.086, { c: 'metalDark', sides: 5 });
    m.cyl(0.03, 0.008, { c: 'metalDark', sides: 8 });
    m.cyl(0.0035, 0.2, { c: 'woodLight', sides: 5, at: [0, 0, 0.09] });
    m.lathe([[0.165, 0], [0.012, 0.042], [0, 0.052]], { c: 'fabric', tint: canopy, sides: 8, smooth: false, at: [0, 0, 0.245] });
    m.lathe([[0.165, -0.012], [0.165, 0]], { c: 'fabric', tint: canopy, sides: 8, smooth: false, capTop: false, capBottom: false, at: [0, 0, 0.245] });
    for (const [x, y, a] of [[-0.1, -0.02, 80], [0.085, 0.06, -55]]) {
      m.group({ at: [x, y, 0], rz: a }, () => {
        m.box(0.05, 0.05, 0.006, { ...wood, at: [0, 0, 0.052] });
        m.box(0.05, 0.006, 0.052, { ...wood, at: [0, 0.024, 0.058] });
        for (const sx of [-1, 1]) m.box(0.006, 0.046, 0.052, { ...wood, at: [sx * 0.021, 0, 0], open: 'b' });
      });
    }
  });
}

/** A washing line between two posts from a to b with things drying on it: items = [[swatch, width, drop]]. */
export function washing(m, a, b, { h = 0.215, post = 'metalLight', items = [['seatWhite', 0.07, 0.1], ['wallSky', 0.045, 0.06], ['fabricCream', 0.09, 0.11], ['wallRose', 0.04, 0.055], ['seatWhite', 0.05, 0.07]] } = {}) {
  along(m, a, b, (len) => {
    for (const x of [0, len]) {
      m.cyl(0.005, h + 0.01, { c: post, sides: 5, at: [x, 0, 0] });
      m.rod([x, -0.04, h], [x, 0.04, h], 0.004, { c: post, sides: 4 });
    }
    // The lines are turned so that no side of them is parallel to the cloth folded over them.
    for (const y of [-0.035, 0.035]) m.rod([0, y, h + 0.002], [len, y, h + 0.002], 0.0012, { c: 'greyLight', sides: 3, phase: 75, capTop: false, capBottom: false });
    let x = len * 0.12;
    items.forEach(([c, w, drop], i) => {
      const y = i % 2 ? 0.035 : -0.035;
      m.group({ at: [x + w / 2, y, h + 0.002 - drop] }, () => sheet(m, w, drop + 0.002, { c, g: [0.75, 1] }));
      x += w + len * 0.05;
    });
  });
}

/** A timber garden shed with a felt apex roof, its door on −y. */
export function shed(m, { at, rz = 0, w = 0.23, d = 0.29, h = 0.215, rise = 0.05, tint = '#a48460', felt = '#5b5d5f', door: doorTint = '#7d6248' }) {
  const o = { c: 'planks', tint, uv: { rot: 90, scale: 0.4 } }, a = w / 2;
  m.group({ at, rz }, () => {
    m.box(w, d, h, { ...o, open: 'bt' });
    for (const s of [-1, 1]) {
      const pts = [[-a, s * d / 2, h], [a, s * d / 2, h], [0, s * d / 2, h + rise]];
      m.poly(s < 0 ? pts : pts.reverse(), o);
    }
    const k = rise / a, E = a + 0.016, L = d / 2 + 0.02, ze = h - 0.016 * k;
    for (const s of [1, -1]) {
      const q = (x, y, z) => [s * x, s * y, z];
      m.quad(q(E, -L, ze + 0.006), q(E, L, ze + 0.006), q(0, L, h + rise + 0.006), q(0, -L, h + rise + 0.006), { c: 'shingle', tint: felt, uv: { scale: 0.6 } });
      m.quad(q(E, L, ze - 0.004), q(E, -L, ze - 0.004), q(0, -L, h + rise - 0.004), q(0, L, h + rise - 0.004), { c: 'trimBrown', g: 0.3 });
      m.quad(q(E, -L, ze - 0.004), q(E, L, ze - 0.004), q(E, L, ze + 0.006), q(E, -L, ze + 0.006), { c: 'trimBrown' });
      for (const e of [1, -1]) {
        const pts = [[s * E, e * L, ze - 0.004], [0, e * L, h + rise - 0.004], [0, e * L, h + rise + 0.006], [s * E, e * L, ze + 0.006]];
        m.poly(s * e > 0 ? pts : pts.slice().reverse(), { c: 'trimBrown' });
      }
    }
    m.box(0.09, 0.006, 0.195, { c: 'planks', tint: doorTint, uv: { rot: 90, scale: 0.4 }, at: [-0.03, -d / 2 - 0.003, 0.008] });
    m.box(0.007, 0.006, 0.012, { c: 'metalBlack', at: [0.004, -d / 2 - 0.008, 0.1] });
    m.box(0.06, 0.004, 0.06, { c: 'planks', tint: doorTint, at: [0.068, -d / 2 - 0.002, 0.105] });
    m.panel(0.046, 0.046, { c: 'glassDark', at: [0.068, -d / 2 - 0.009, 0.112] });
  });
}

/** A wall lantern on a wall frame at x, z. */
export function lantern(m, x, z) {
  m.box(0.024, 0.032, 0.006, { c: IRON, at: [x, -0.016, z + 0.027] });
  m.box(0.014, 0.014, 0.027, { c: 'lampGlass', at: [x, -0.02, z] });
}

/** Small things fixed to a wall frame: a meter box, a garden tap. */
export function meterBox(m, x, z) {
  m.box(0.05, 0.014, 0.065, { c: 'greyLight', at: [x, -0.007, z] });
  m.panel(0.038, 0.05, { c: 'trimWhite', at: [x, -0.019, z + 0.008] });
}
export function tap(m, x, z) {
  m.pipe([[x, -0.004, z - 0.06], [x, -0.004, z], [x, -0.016, z], [x, -0.016, z - 0.008]], 0.003, { c: 'brass', sides: 4 });
}

/** An air-source heat pump on a wall frame, standing on the ground against the wall. */
export function heatPump(m, x, z = 0.02) {
  m.box(0.115, 0.045, 0.09, { c: 'metalWhite', at: [x, -0.036, z + 0.01], bevel: 0.004 });
  m.cyl(0.032, 0.007, { c: 'metalDark', sides: 10, rx: 90, at: [x - 0.018, -0.0565, z + 0.055] });
  for (const s of [-1, 1]) m.box(0.012, 0.045, 0.012, { c: 'greyDark', at: [x + s * 0.04, -0.036, z - 0.002] });
}

/** A water butt under a downpipe. */
export function waterButt(m, at, { c = 'metalGreen', tint = '#7f8f86' } = {}) {
  m.lathe([[0.034, 0], [0.04, 0.03], [0.04, 0.09], [0.036, 0.108]], { c, tint, sides: 8, at });
  m.cyl(0.037, 0.006, { c, tint: '#6f7f76', sides: 8, at: [at[0], at[1], at[2] + 0.108] });
}

/** A rooflight lying on a slope: place it in a group turned to the slope (local y up the slope). */
export function rooflight(m, w = 0.09, l = 0.12) {
  m.box(w, l, 0.012, { c: 'trimDark' });
  m.decal(w - 0.016, l - 0.016, { c: 'glassDark', at: [0, 0, 0.017] });
}

/** A group lying on a roof slope that faces `facing` ('s' | 'n' | 'e' | 'w') at `pitch` degrees: local y runs up the slope. */
export function onSlope(m, at, facing, pitch, fn) {
  m.group({ at, rz: { s: 0, e: 90, n: 180, w: -90 }[facing], rx: pitch }, fn);
}

/** A letterbox on a post by the path. */
export function letterbox(m, at, { rz = 0, c = 'metalDark', post = 'woodGrey' } = {}) {
  m.group({ at, rz }, () => {
    m.box(0.012, 0.012, 0.13, { c: post, open: 'b' });
    m.box(0.036, 0.06, 0.03, { c, at: [0, 0, 0.13] });
    m.panel(0.022, 0.004, { c: 'chrome', at: [0, -0.035, 0.145] });
  });
}

/** A tall narrow cypress standing on the ground: a dark spindle of foliage with sprays breaking its outline. */
export function cypress(m, x, y, { h = 0.44, r = 0.045, seed = 1 } = {}) {
  m.cyl(0.007, 0.05, { c: 'bark', sides: 4, at: [x, y, 0] });
  m.lathe([[r * 0.5, 0.035], [r, h * 0.25], [r * 0.85, h * 0.6], [r * 0.4, h * 0.9], [0, h]], { c: 'leaves', tint: '#5d7a58', sides: 7, smooth: 'all', uv: { scale: 0.45 }, at: [x, y, 0], capBottom: false });
  leafMass(m, { at: [x, y, h * 0.5], r: [r * 0.85, r * 0.85, h * 0.42], cards: 12, cell: 1, size: r * 1.3, seed, inner: false, light: '#8fa67c', dark: '#4f6a4c' });
}

/** A small stone bowl fountain. */
export function fountain(m, at, { r = 0.055 } = {}) {
  // The rim has an inner wall that goes down below the water.
  m.lathe([[r * 0.6, 0], [r * 0.18, 0.018], [r * 0.16, 0.05], [r, 0.066], [r, 0.074], [r * 0.86, 0.074], [r * 0.86, 0.064]], { ...STONE, sides: 8, at, capTop: false });
  m.cyl(r * 0.9, 0.002, { c: 'water', tint: '#7fc4e6', sides: 8, at: [at[0], at[1], at[2] + 0.068], capBottom: false });
  m.cyl(r * 0.12, 0.022, { ...STONE, sides: 6, at: [at[0], at[1], at[2] + 0.066] });
}

/** A timber pergola: posts along the front, a beam on them and one against the wall behind (at y1), rafters across. */
export function pergola(m, { x0, x1, y0, y1, h = 0.29, posts = 2, rafters = 7, tint = '#7a5a40' }) {
  const o = { c: 'planks', tint, uv: { scale: 0.3 } };
  for (let i = 0; i < posts; i++) m.box(0.02, 0.02, h, { ...o, uv: { scale: 0.3, rot: 90 }, at: [x0 + 0.02 + ((x1 - x0 - 0.04) * i) / (posts - 1), y0, 0], open: 'b' });
  for (const y of [y0, y1 - 0.006]) m.bar([x0 - 0.03, y, h + 0.013], [x1 + 0.03, y, h + 0.013], 0.016, { ...o, d: 0.026 });
  for (let i = 0; i < rafters; i++) {
    const x = x0 + ((x1 - x0) * i) / (rafters - 1);
    m.bar([x, y0 - 0.05, h + 0.037], [x, y1 + 0.002, h + 0.037], 0.012, { ...o, d: 0.022 });
  }
}

/** A garden swing: two A-frames, a top bar and a seat on chains, standing along x. */
export function swing(m, { at, rz = 0, w = 0.3, h = 0.26, c = 'metalBlue', tint = '#aab4c2' }) {
  const o = { c, tint, sides: 3, capTop: false, capBottom: false };
  m.group({ at, rz }, () => {
    for (const s of [-1, 1]) for (const e of [-1, 1]) m.rod([s * (w / 2 + 0.02), e * 0.085, 0], [s * w / 2, 0, h], 0.005, o);
    m.rod([-w / 2 - 0.004, 0, h], [w / 2 + 0.004, 0, h], 0.005, { c, tint, sides: 4 });
    for (const x of [-0.07, 0.07]) {
      for (const s of [-1, 1]) m.rod([x + s * 0.028, 0.012, 0.075], [x + s * 0.028, 0, h], 0.0015, { c: 'metalDark', sides: 3, capTop: false, capBottom: false });
      m.box(0.066, 0.024, 0.005, { c: 'rubber', at: [x, 0.012, 0.07] });
    }
  });
}

/** A square timber sandpit lying on the ground. */
export function sandpit(m, at, { w = 0.22, tint = '#b08a5e' } = {}) {
  m.group({ at }, () => {
    m.frame(w, w, 0.014, 0.022, { c: 'planks', tint, uv: { scale: 0.3 }, at: [0, -w / 2, 0], rx: -90 });
    m.decal(w - 0.02, w - 0.02, { c: 'sand', at: [0, 0, 0.012] });
  });
}
