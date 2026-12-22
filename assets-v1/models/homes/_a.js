// Parts shared by the townhouses, bungalows and the family home.
import { V, rng } from 'kit/mesh.js';
import { gableRoof, win, door } from 'kit/arch.js';

// A flat n-gon in the x-z plane at depth y, facing −y (front) or +y.
function disc(x, y, z, r, n, front = true) {
  const pts = Array.from({ length: n }, (_, i) => {
    const a = ((i + 0.5) / n) * 2 * Math.PI;
    return [x + r * Math.cos(a), y, z + r * Math.sin(a)];
  });
  return front ? pts : pts.reverse();
}

/** Weatherboard walls: n courses round a w × d block, each shaded light at its lower lip. */
export function boards(m, w, d, h, { c, n = 7, at = [0, 0, 0], g = [1, 0.38] }) {
  const bh = h / n;
  for (let i = 0; i < n; i++) m.box(w, d, bh, { c, at: [at[0], at[1], at[2] + i * bh], open: 'bt', g });
}

/** Steps on a wall frame: a landing `top` high against the wall, then n − 1 treads going down and out. */
export function stoop(m, x, { w = 0.3, top = 0.14, n = 3, run = 0.07, land = 0.14, c = 'stone' } = {}) {
  const rise = top / n;
  for (let i = 0; i < n; i++) {
    const dep = i === 0 ? land : run;
    const y0 = i === 0 ? 0 : land + (i - 1) * run;
    m.box(w, dep + 0.02, top - i * rise, { c, at: [x, -(y0 + dep / 2) + 0.01, 0], open: 'b', g: [0.35, 1] });
  }
  return land + (n - 1) * run;
}

/** A thin railing between two points: a top rail `h` above them, end posts and n balusters between. */
export function rail(m, a, b, { h = 0.12, c = 'metalBlack', n = 2, r = 0.007, low = 0 } = {}) {
  const up = (p, dz) => [p[0], p[1], p[2] + dz];
  m.rod(up(a, h), up(b, h), r, { c, sides: 4 });
  if (low) m.rod(up(a, low), up(b, low), r * 0.8, { c, sides: 4 });
  for (let i = 0; i <= n + 1; i++) {
    const p = V.lerp(a, b, i / (n + 1));
    const end = i === 0 || i === n + 1;
    m.rod(p, up(p, h + (end ? 0.012 : 0)), end ? r * 1.25 : r * 0.8, { c, sides: end ? 4 : 3 });
  }
}

/** A timber balustrade between two points: square top and bottom rails with n balusters. */
export function balustrade(m, a, b, { h = 0.12, c = 'trimWhite', n = 4, low = 0.025 } = {}) {
  const up = (p, dz) => [p[0], p[1], p[2] + dz];
  m.bar(up(a, h), up(b, h), 0.022, { c, d: 0.016 });
  m.bar(up(a, low), up(b, low), 0.014, { c, d: 0.012 });
  for (let i = 1; i <= n; i++) {
    const p = V.lerp(a, b, i / (n + 1));
    m.bar(up(p, low), up(p, h), 0.011, { c });
  }
}

/** A gabled dormer facing −y: `at` is the foot of its front wall on the roof slope; it runs `depth` back into the roof. */
export function dormer(m, { w = 0.26, h = 0.2, rise = 0.11, depth = 0.34, at, rz = 0, cWall = 'trimWhite', cRoof = 'roofSlate', cBarge = 'trimWhite', cRidge = null, drop = 0.1, glazing = {} }) {
  m.group({ at, rz }, () => {
    m.box(w, depth, h + drop, { c: cWall, at: [0, depth / 2, -drop], open: 'b' });
    gableRoof(m, { w, d: depth, rise, c: cRoof, cWall, cBarge, cRidge, at: [0, depth / 2, h], rows: 3, over: 0.035, overEnd: 0.03, th: 0.024, lip: 0.008 });
    win(m, 0, 0.03, w - 0.06, h - 0.045, { sill: 'trimWhite', ...glazing });
  });
}

/**
 * A tiled lean-to roof on a wall frame: w wide, its top edge on the wall at height z, reaching `out` and
 * falling `drop`. Courses step down the slope like the kit roofs.
 */
export function leanRoof(m, x, z, w, { out = 0.26, drop = 0.08, c, rows = 3, lip = 0.01, th = 0.028, cFascia = null, cEnd = null } = {}) {
  const len = Math.hypot(out, drop);
  const n = [-drop / len, out / len];
  const P = (u) => [-out * u, -drop * u];
  const top = [];
  m.group({ at: [x, 0, z] }, () => {
    for (let j = 0; j < rows; j++) {
      const lo0 = P(1 - j / rows), hi = P(1 - (j + 1) / rows);
      const lo = [lo0[0] + n[0] * lip, lo0[1] + n[1] * lip];
      top.push(lo, hi);
      const q = (px, pt) => [px, pt[0], pt[1]];
      m.quad(q(-w / 2, lo), q(w / 2, lo), q(w / 2, hi), q(-w / 2, hi), { c, g: [1, 0.42] });
      m.quad(q(-w / 2, lo0), q(w / 2, lo0), q(w / 2, lo), q(-w / 2, lo), { c: j === 0 && cFascia ? cFascia : c, g: j === 0 ? 0.6 : 0.05 });
    }
    const section = [[-out, -drop - th], ...top, [0, -th]];
    m.sweep(section, w, { c: cEnd || c, rz: 90, walls: false, g: [0.25, 0.8] });
    m.quad([-w / 2, -out, -drop - th], [w / 2, -out, -drop - th], [w / 2, -out, -drop], [-w / 2, -out, -drop], { c: cFascia || c, g: 0.6 });
  });
}

/** A wheelie bin facing −y. */
export function bin(m, { at, rz = 0, c = 'metalGreen', lid = null }) {
  m.group({ at, rz }, () => {
    m.box(0.072, 0.08, 0.1, { c, at: [0, 0, 0.012], open: 'b', g: [0.15, 0.85] });
    m.box(0.084, 0.094, 0.016, { c: lid || c, at: [0, -0.004, 0.11], g: [0.6, 1] });
    m.box(0.1, 0.02, 0.03, { c: 'rubber', at: [0, 0.034, 0] });
  });
}

/** A bicycle standing along x; lean tips it sideways (degrees) to rest against something. */
export function bike(m, { at, rz = 0, lean = 0, c = 'metalRed' }) {
  const R = 0.05;
  m.group({ at, rz }, () =>
    m.group({ rx: lean }, () => {
      for (const x of [-0.074, 0.074]) {
        m.cyl(R, 0.01, { c: 'tyre', sides: 8, at: [x, 0.005, R], rx: 90 });
        for (const s of [-1, 1]) m.poly(disc(x, s * 0.008, R, R - 0.013, 8, s < 0), { c: 'metalLight' });
      }
      const bb = [0, 0, R], seat = [-0.024, 0, 0.108], head = [0.052, 0, 0.104];
      const o = { c, sides: 3 };
      m.rod(bb, seat, 0.0055, o);
      m.rod(bb, head, 0.0055, o);
      m.rod([-0.02, 0, 0.098], head, 0.0055, o);
      m.rod([-0.074, 0, R], [-0.02, 0, 0.098], 0.0045, o);
      m.rod([-0.074, 0, R], bb, 0.0045, o);
      m.rod([0.074, 0, R], [0.048, 0, 0.122], 0.005, o);
      m.box(0.012, 0.07, 0.01, { c: 'black', at: [0.048, 0, 0.12] });
      m.box(0.04, 0.02, 0.012, { c: 'black', at: [-0.028, 0, 0.108] });
    }),
  );
}

/** A planted bed: a soil mound (with an optional edging swatch) and n small plants in a row. */
export function bed(m, { w, d, at, rz = 0, plants = ['leaf', 'flowerRed'], n = 5, seed = 1, r = 0.032, edge = null }) {
  m.group({ at, rz }, () => {
    if (edge) m.box(w + 0.03, d + 0.03, 0.04, { c: edge, open: 'b' });
    const top = edge ? 0.046 : 0.036;
    m.box(w, d, top, { c: 'soil', open: 'b', g: [0.4, 1] });
    const R = rng(seed);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (w * (i + 0.5)) / n + R.range(-0.008, 0.008);
      const y = d > r * 2.4 ? R.range(-d / 2 + r * 1.1, d / 2 - r * 1.1) : 0;
      m.blob(r * R.range(0.85, 1.15), { c: plants[i % plants.length], detail: 0, jitter: 0.15, seed: seed * 3 + i, at: [x, y, top + r * 0.5], s: [1.1, 1.1, 0.85] });
    }
  });
}

/** A terracotta pot with a plant in it. */
export function pot(m, { at, r = 0.036, h = 0.05, c = 'terracottaPot', plant = 'leaf', pr = 0.042, seed = 1, tall = 0.9, detail = 1 }) {
  m.group({ at }, () => {
    m.cyl(r * 0.72, h, { c, r2: r, sides: 7, capBottom: false });
    if (plant) m.blob(pr, { c: plant, detail, seed, jitter: 0.14, at: [0, 0, h + pr * 0.62 * tall], s: [1, 1, tall] });
  });
}

/** A garden bench facing −y. */
export function bench(m, { at, rz = 0, w = 0.24, c = 'woodMid', leg = 'metalBlack' }) {
  m.group({ at, rz }, () => {
    m.box(w, 0.075, 0.014, { c, at: [0, 0, 0.055] });
    m.box(w, 0.014, 0.06, { c, at: [0, 0.036, 0.078], rx: -10 });
    for (const x of [-w / 2 + 0.025, w / 2 - 0.025]) {
      m.box(0.014, 0.07, 0.056, { c: leg, at: [x, 0, 0] });
      m.box(0.014, 0.014, 0.075, { c: leg, at: [x, 0.036, 0.055], rx: -10 });
    }
  });
}

/** A wall lantern on a wall frame. */
export function lantern(m, x, z) {
  m.box(0.03, 0.03, 0.05, { c: 'lampGlass', at: [x, -0.02, z] });
  m.box(0.042, 0.042, 0.012, { c: 'metalBlack', at: [x, -0.02, z + 0.05] });
  m.box(0.02, 0.02, 0.008, { c: 'metalBlack', at: [x, -0.02, z - 0.008] });
}

/** A path of n rectangular flags from y0 to y1 along x. */
export function flags(m, x, y0, y1, { w = 0.17, n = 3, c = 'walkwayStone', gap = 0.022, h = 0.031, wobble = 0.006 } = {}) {
  const len = (y1 - y0 - gap * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    m.box(w, len, h, { c, at: [x + (i % 2 ? wobble : -wobble), y0 + len / 2 + i * (len + gap), 0], open: 'b', g: [0.5, 1] });
  }
}

/** A low wall from a to b (ground points) with a coping. */
export function lowWall(m, a, b, { h = 0.11, th = 0.05, c = 'wallBrick', cap = 'stone' } = {}) {
  m.bar([a[0], a[1], h / 2], [b[0], b[1], h / 2], th, { c, d: h });
  if (cap) m.bar([a[0], a[1], h + 0.008], [b[0], b[1], h + 0.008], th + 0.022, { c: cap, d: 0.018 });
}

/** A square pier with a cap; point: a pyramid on top. */
export function pier(m, at, { w = 0.075, h = 0.17, c = 'wallBrick', cap = 'stone', point = false } = {}) {
  m.group({ at }, () => {
    m.box(w, w, h, { c, open: 'bt' });
    m.box(w + 0.024, w + 0.024, 0.02, { c: cap, at: [0, 0, h - 0.002] });
    if (point) m.cone((w + 0.004) * 0.7, 0.035, { c: cap, sides: 4, smooth: false, at: [0, 0, h + 0.018] });
  });
}

/** A plain chimney stack standing on z = 0 of the current frame: shaft, cap and pots along y. */
export function stack(m, { w = 0.1, d = 0.2, h = 0.3, c = 'wallBrick', cap = 'stone', pots = 2, potC = 'terracottaPot', at = [0, 0, 0] }) {
  m.group({ at }, () => {
    m.box(w, d, h, { c, open: 'bt' });
    m.box(w + 0.034, d + 0.034, 0.028, { c: cap, at: [0, 0, h - 0.004] });
    for (let i = 0; i < pots; i++) {
      const y = pots === 1 ? 0 : (i - (pots - 1) / 2) * ((d * 0.62) / (pots - 1));
      m.cyl(0.024, 0.055, { c: potC, r2: 0.019, sides: 6, at: [0, y, h + 0.022], capBottom: false });
    }
  });
}

/** The kit door with a plain knob and an optional plain doorstep (both far cheaper than the bevelled ones). */
export function entry(m, x, z, w, h, { step = null, knob = 'brass', ...o } = {}) {
  door(m, x, z, w, h, { ...o, knob: null, step: null });
  if (knob) m.box(0.014, 0.012, 0.014, { c: knob, at: [x + w * 0.33, -0.012, z + h * 0.45] });
  if (step) m.box(w + 0.08, 0.07, z > 0.034 ? z : 0.034, { c: step, at: [x, -0.035, z > 0.034 ? 0 : z], open: 'b', g: [0.4, 1] });
}

/** A round window on a wall frame, centred on (x, z). */
export function roundel(m, x, z, r, { frame = 'trimWhite', glass = 'glassHome', sides = 8 } = {}) {
  m.cyl(r, 0.014, { c: frame, sides, at: [x, 0, z], rx: 90, capBottom: false });
  m.poly(disc(x, -0.017, z, r * 0.7, sides), { c: glass });
}

/** A washing line along x: two posts, a line and a few things drying on it. */
export function washing(m, { at, rz = 0, len = 0.5, h = 0.27, post = 'woodWhite', items = ['awnWhite', 'awnRed', 'awnBlue', 'awnYellow'] }) {
  m.group({ at, rz }, () => {
    for (const s of [-1, 1]) {
      m.box(0.02, 0.02, h, { c: post, at: [(s * len) / 2, 0, 0], open: 'b' });
      m.box(0.016, 0.1, 0.014, { c: post, at: [(s * len) / 2, 0, h - 0.02] });
    }
    m.rod([-len / 2, 0, h - 0.012], [len / 2, 0, h - 0.012], 0.003, { c: 'greyLight', sides: 3 });
    const span = len - 0.1, n = items.length;
    items.forEach((c, i) => {
      const w = span / n - 0.025, x = -span / 2 + (span * (i + 0.5)) / n;
      const drop = 0.07 + 0.045 * ((i * 7 + 3) % 3);
      const z0 = h - 0.012 - drop;
      m.quad([x - w / 2, -0.002, z0], [x + w / 2, -0.002, z0], [x + w / 2, -0.002, h - 0.01], [x - w / 2, -0.002, h - 0.01], { c, g: [0.2, 1] });
      m.quad([x + w / 2, 0.002, z0], [x - w / 2, 0.002, z0], [x - w / 2, 0.002, h - 0.01], [x + w / 2, 0.002, h - 0.01], { c, g: [0.2, 1] });
    });
  });
}

/** A climber on a wall frame: flat leafy clumps scattered over a w × h patch from the ground up. */
export function climber(m, x, w, h, { c = ['leafDark', 'hedge'], n = 6, seed = 1, r = 0.07, z0 = 0.04 } = {}) {
  const R = rng(seed);
  m.bar([x, -0.006, z0], [x + w * 0.1, -0.006, z0 + h * 0.8], 0.012, { c: 'trunkDark' });
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const px = x + (R() - 0.5) * w * (0.35 + 0.65 * t), pz = z0 + 0.04 + t * (h - 0.06) + R.range(-0.02, 0.02);
    m.blob(r * R.range(0.75, 1.15), { c: c[i % c.length], detail: 0, jitter: 0.2, seed: seed * 11 + i, at: [px, -0.012, pz], s: [1, 0.3, 0.9] });
  }
}

/** A post-and-rail fence from a to b (ground points): posts every `gap` or so and two rails. */
export function fence(m, a, b, { h = 0.12, c = 'woodWhite', gap = 0.26, post = 0.026 } = {}) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.round(len / gap));
  for (let i = 0; i <= n; i++) {
    const p = V.lerp([a[0], a[1], 0], [b[0], b[1], 0], i / n);
    m.box(post, post, h + 0.012, { c, at: p, open: 'b' });
  }
  for (const z of [h * 0.42, h * 0.85]) m.bar([a[0], a[1], z], [b[0], b[1], z], 0.012, { c, d: 0.02 });
}

/** A letterbox on a post, facing −y. */
export function mailbox(m, { at, rz = 0, c = 'postRed', post = 'woodWhite' }) {
  m.group({ at, rz }, () => {
    m.box(0.02, 0.02, 0.13, { c: post, open: 'b' });
    m.box(0.05, 0.085, 0.045, { c, at: [0, 0, 0.125] });
    m.box(0.008, 0.03, 0.03, { c: 'brass', at: [0.03, 0.02, 0.135] });
  });
}

/** A hanging basket on a wall frame: hung at (x, z), y out from the frame. */
export function basket(m, x, y, z, { c = 'flowerPink', seed = 1 } = {}) {
  m.rod([x, y, z - 0.05], [x, y, z], 0.003, { c: 'metalBlack', sides: 3 });
  m.cone(0.03, 0.035, { c: 'woodDark', sides: 6, at: [x, y, z - 0.05], rx: 180 });
  m.blob(0.036, { c, detail: 0, jitter: 0.18, seed, at: [x, y, z - 0.04], s: [1.15, 1.15, 0.8] });
}

/** A small bird perched on z = 0 of the current frame, looking along +x. */
export function bird(m, { at, rz = 0, c = 'greyLight' }) {
  m.group({ at, rz }, () => {
    m.blob(0.022, { c, detail: 0, jitter: 0.05, seed: 2, at: [0, 0, 0.02], s: [1.5, 1, 1] });
    m.blob(0.013, { c, detail: 0, jitter: 0.05, seed: 3, at: [0.026, 0, 0.04] });
    m.cone(0.005, 0.013, { c: 'duckBill', sides: 3, at: [0.036, 0, 0.04], ry: 90 });
  });
}
