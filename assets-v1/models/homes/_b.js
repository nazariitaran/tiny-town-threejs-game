// Shared parts for the suburban homes and the two big houses.
import { door } from 'kit/arch.js';
// Wall-mounted parts are drawn in a wall frame (x along the wall, z up, −y out of the wall).

/**
 * A wall block centred on the origin: a base course poking out of the ground and the walls on top of it.
 * notch: { x, w } leaves the base open on the front for a garage door that reaches the ground.
 */
export function body(m, { w, d, h, c, P = 0.06, base = 'stone', grow = 0.025, notch = null, gz = undefined, bevel = 0.01 }) {
  const a = w / 2 + grow, b = d / 2 + grow;
  if (base && notch) {
    const x0 = notch.x - notch.w / 2, x1 = notch.x + notch.w / 2, y = -b + grow + 0.03;
    m.extrude([[-a, -b], [x0, -b], [x0, y], [x1, y], [x1, -b], [a, -b], [a, b], [-a, b]], P + 0.02, { c: base, capBottom: false });
    m.box(notch.w, 0.05, P, { c, at: [notch.x, -d / 2 + 0.03, 0.02], open: 'bt' });
  } else if (base) {
    m.box(2 * a, 2 * b, P + 0.02, { c: base, bevel: 0.012, open: 'b' });
  }
  m.box(w, d, h, { c, at: [0, 0, P], bevel, open: 'bt', gz });
}

/** A sectional or slatted garage door on a wall frame, centred on x, bottom edge at z. */
export function garageDoor(m, x, z, w, h, { c = 'garageWhite', frame = 'trimWhite', rows = 4, lights = 0, glass = 'glassHome', slats = 0, back = 'trimDark', bar = 0.024, depth = 0.02, handle = 'metalDark' } = {}) {
  m.group({ at: [x, 0, z] }, () => {
    m.frame(w + 2 * bar, h + 2 * bar, bar, depth, { c: frame, at: [0, 0, -bar] });
    if (slats) {
      m.panel(w, h, { c: back, at: [0, -0.004, 0], g: 0.3 });
      const sh = h / slats;
      for (let i = 0; i < slats; i++) m.box(w, 0.008, sh * 0.72, { c, at: [0, -0.008, i * sh + sh * 0.14], g: [0.25, 1] });
    } else {
      const rh = h / rows;
      for (let i = 0; i < rows; i++) m.panel(w, rh, { c, at: [0, -0.006, i * rh], g: [0.15, 1] });
      for (let i = 0; i < lights; i++) {
        const lw = (w - 0.04) / lights;
        m.panel(lw - 0.022, rh * 0.5, { c: glass, at: [-w / 2 + 0.02 + lw * (i + 0.5), -0.009, h - rh * 0.76] });
      }
    }
    if (handle) m.box(0.05, 0.01, 0.012, { c: handle, at: [0, -0.011, h * 0.2] });
  });
}

/** A wall lantern on a wall frame: its bracket's bottom at z. */
export function lantern(m, x, z, { c = 'metalBlack', s = 1 } = {}) {
  m.group({ at: [x, 0, z], s }, () => {
    m.box(0.03, 0.03, 0.05, { c: 'lampGlass', at: [0, -0.02, 0], open: 'bt' });
    m.cone(0.032, 0.024, { c, sides: 4, at: [0, -0.02, 0.05] });
    m.box(0.038, 0.04, 0.008, { c, at: [0, -0.02, -0.008] });
  });
}

/** A row of paving slabs running along y from y0 to y1, centred on x. */
export function slabs(m, x, y0, y1, w, { c = 'concrete', n = 3, gap = 0.012, h = 0.032, cols = 1, bevel = 0 } = {}) {
  const L = (y1 - y0 - gap * (n - 1)) / n, cw = (w - gap * (cols - 1)) / cols;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < cols; j++) {
      m.box(cw, L, h, { c, at: [x - w / 2 + cw / 2 + j * (cw + gap), y0 + L / 2 + i * (L + gap), 0], bevel, open: 'b', g: [0.45, 1] });
    }
  }
}

/** A wheelie bin; its lid opens towards −y. */
export function bin(m, { at, rz = 0, c = 'metalGreen', lid = null }) {
  m.group({ at, rz }, () => {
    m.lathe([[0.044, 0.014], [0.054, 0.125]], { c, sides: 4, smooth: false, s: [1, 1.08, 1] });
    m.box(0.086, 0.092, 0.016, { c: lid || c, at: [0, -0.002, 0.123], bevel: 0.005, g: [0.6, 1] });
    for (const s of [-1, 1]) m.cyl(0.017, 0.012, { c: 'tyre', sides: 6, at: [s * 0.034 - 0.006, 0.036, 0.018], ry: 90 });
  });
}

/** A basketball hoop on a pole; the board faces −y. */
export function hoop(m, { at, rz = 0, h = 0.46 }) {
  m.group({ at, rz }, () => {
    m.box(0.09, 0.08, 0.026, { c: 'metalBlack', open: 'b' });
    m.cyl(0.011, h, { c: 'metalDark', sides: 5 });
    m.bar([0, 0, h - 0.03], [0, -0.05, h - 0.01], 0.014, { c: 'metalDark' });
    m.box(0.17, 0.012, 0.115, { c: 'trimWhite', at: [0, -0.056, h - 0.06] });
    m.panel(0.07, 0.054, { c: 'paintRed', at: [0, -0.065, h - 0.047] });
    m.panel(0.05, 0.036, { c: 'trimWhite', at: [0, -0.068, h - 0.038], g: 0.8 });
    m.lathe([[0.02, -0.045], [0.031, 0]], { c: 'white', sides: 6, at: [0, -0.1, h - 0.045], capTop: false, capBottom: false });
    m.lathe([[0.037, 0], [0.037, 0.007], [0.027, 0.007]], { c: 'playOrange', sides: 6, at: [0, -0.1, h - 0.045], capTop: false, capBottom: false });
  });
}

/** A kerbside mailbox; its door faces −y. */
export function mailbox(m, { at, rz = 0, c = 'postRed', post = 'woodWhite' }) {
  m.group({ at, rz }, () => {
    m.box(0.018, 0.018, 0.13, { c: post, open: 'b' });
    m.sweep([[-0.026, 0], [0.026, 0], [0.026, 0.026], [0.014, 0.042], [-0.014, 0.042], [-0.026, 0.026]], 0.075, { c, at: [0, 0, 0.128] });
    m.box(0.006, 0.03, 0.018, { c: 'signYellow', at: [0.03, -0.012, 0.15] });
  });
}

/** A garden table with stools under a two-tone parasol. */
export function parasol(m, { at, c = 'awnRed', c2 = 'awnWhite', r = 0.15, stools = 3 }) {
  m.group({ at }, () => {
    m.cyl(0.07, 0.014, { c: 'woodLight', sides: 7, at: [0, 0, 0.082], capBottom: false });
    m.cyl(0.012, 0.085, { c: 'woodDark', sides: 5 });
    m.cyl(0.006, 0.2, { c: 'metalLight', sides: 4, at: [0, 0, 0.09] });
    const z0 = 0.25, top = z0 + r * 0.42;
    for (let i = 0; i < 8; i++) {
      const a0 = (i * Math.PI) / 4, a1 = ((i + 1) * Math.PI) / 4;
      const p0 = [r * Math.cos(a0), r * Math.sin(a0), z0], p1 = [r * Math.cos(a1), r * Math.sin(a1), z0];
      m.tri(p0, p1, [0, 0, top], { c: i % 2 ? c2 : c, g: [0.35, 1] });
      m.tri(p1, p0, [0, 0, top - 0.012], { c: i % 2 ? c2 : c, g: 0.1 });
    }
    for (let i = 0; i < stools; i++) {
      const a = 0.6 + (i * 2 * Math.PI) / stools;
      m.cyl(0.024, 0.05, { c: 'woodMid', sides: 5, at: [0.115 * Math.cos(a), 0.115 * Math.sin(a), 0], capBottom: false });
    }
  });
}

/** A kettle barbecue on three legs. */
export function bbq(m, { at, c = 'metalRed' }) {
  m.group({ at }, () => {
    for (let i = 0; i < 3; i++) {
      const a = 0.5 + (i * 2 * Math.PI) / 3;
      m.rod([0.04 * Math.cos(a), 0.04 * Math.sin(a), 0], [0.02 * Math.cos(a), 0.02 * Math.sin(a), 0.085], 0.005, { c: 'metalDark', sides: 3 });
    }
    m.lathe([[0.014, 0.07], [0.046, 0.104]], { c: 'charcoalGrill', sides: 6, capTop: false, capBottom: false });
    m.lathe([[0.048, 0.104], [0.04, 0.132], [0.014, 0.146]], { c, sides: 6, capBottom: false });
    m.box(0.02, 0.008, 0.01, { c: 'black', at: [0, 0, 0.146] });
  });
}

/** A washing line along x between two posts, with a few things drying on it. */
export function washing(m, { x0, x1, y, h = 0.27, items = ['flowerWhite', 'playBlue', 'flowerPink', 'flowerWhite'], post = 'woodWhite' }) {
  for (const x of [x0, x1]) {
    m.box(0.02, 0.02, h, { c: post, at: [x, y, 0], open: 'b' });
    m.box(0.02, 0.12, 0.018, { c: post, at: [x, y, h - 0.004], open: 'b' });
  }
  for (const s of [-1, 1]) m.box(x1 - x0, 0.007, 0.007, { c: 'greyLight', at: [(x0 + x1) / 2, y + s * 0.04, h + 0.002], open: 'b' });
  const span = x1 - x0 - 0.12;
  items.forEach((c, i) => {
    const hh = 0.075 + 0.045 * ((i * 7) % 3) / 2, ww = 0.065 + 0.02 * (i % 2);
    m.box(ww, 0.006, hh, { c, at: [x0 + 0.06 + (span * (i + 0.5)) / items.length, y + (i % 2 ? 0.04 : -0.04), h - hh + 0.004], g: [0.3, 1] });
  });
}

/** A planted bed: a low soil box with leafy mounds and flowers. */
export function bed(m, { at, w, d, n = 4, flowers = ['flowerRed', 'flowerYellow'], leaf = 'leaf', seed = 1, soil = 'soil' }) {
  m.group({ at }, () => {
    m.box(w, d, 0.04, { c: soil, open: 'b', g: [0.4, 1] });
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (w * (i + 0.5)) / n, y = (((i * 5 + seed) % 3) - 1) * d * 0.12;
      m.blob(0.036, { c: leaf, detail: 0, jitter: 0.12, seed: seed + i, at: [x, y, 0.05], s: [1.2, 1.1, 0.75] });
      bloom(m, [x + 0.008, y - 0.006, 0.086], 0.02, flowers[i % flowers.length]);
    }
  });
}

/** A clipped hedge: a soft-edged box of leaves standing on the ground. */
export function hedge(m, { at, w, d = 0.1, h = 0.12, c = 'hedge', rz = 0 }) {
  m.box(w, d, h, { c, at, rz, bevel: 0.022, open: 'b' });
}

/** A downpipe on a wall frame: from the eave at z1 down to the ground. */
export function downpipe(m, x, z1, { c = 'trimWhite', z0 = 0.02 } = {}) {
  m.box(0.02, 0.02, z1 - z0, { c, at: [x, -0.012, z0], open: 'b' });
  m.box(0.03, 0.026, 0.02, { c, at: [x, -0.014, z1 - 0.012] });
}

/** A gabled dormer: at = the foot of its front face (which looks down −y before rz); it runs back `depth` into the roof. */
export function dormer(m, { w = 0.24, h = 0.2, depth = 0.3, rise = 0.12, c, roof, at, rz = 0, trim = 'trimWhite', ridge = null, mull = [1, 1], winOpts = {} }) {
  m.group({ at, rz }, () => {
    m.box(w, depth, h, { c, at: [0, depth / 2, 0], open: 'bt' });
    gable(m, { w, d: depth, rise, c: roof, cWall: c, cBarge: trim, cRidge: ridge, at: [0, depth / 2, h], rows: 2, over: 0.04, overEnd: 0.035, th: 0.024 });
    winLite(m, 0, 0.03, w - 0.07, h - 0.045, { mull, ...winOpts });
  });
}

/**
 * A lighter window than the kit's for upper floors and backs: frame, glass, one mullion cross drawn as
 * two strips, and a sill.
 */
export function winLite(m, x, z, w, h, { frame = 'trimWhite', glass = 'glassHome', mull = [1, 1], sill = 'trimWhite', lintel = null, shutters = null, box = null, bar = 0.02, depth = 0.016, flat = false } = {}) {
  m.group({ at: [x, 0, z] }, () => {
    if (box) {
      m.box(w + 0.02, 0.045, 0.04, { c: box.c || 'woodDark', at: [0, -0.03, -0.056], open: 't' });
      const plants = box.plants || ['leaf', 'flowerRed', 'leaf'];
      plants.forEach((p, i) => bloom(m, [(-w / 2 + (w * (i + 0.5)) / plants.length) * 0.92, -0.03, -0.008], 0.027, p, 6));
    }
    const iw = w - 2 * bar, ih = h - 2 * bar, mb = 0.011;
    // flat: the frame is one slab with the glass laid on it (far fewer faces; for backs and upper floors).
    const yg = flat ? -depth - 0.003 : -0.005, ym = yg - 0.004;
    if (flat) m.box(w, depth, h, { c: frame, at: [0, -depth / 2, 0] });
    else m.frame(w, h, bar, depth, { c: frame });
    m.panel(iw + (flat ? 0 : 0.004), ih + (flat ? 0 : 0.004), { c: glass, at: [0, yg, bar - (flat ? 0 : 0.002)] });
    for (let i = 1; i <= mull[0]; i++) m.panel(mb, ih, { c: frame, at: [-iw / 2 + (iw * i) / (mull[0] + 1), ym, bar], g: 0.8 });
    for (let i = 1; i <= mull[1]; i++) m.panel(iw, mb, { c: frame, at: [0, ym, bar + (ih * i) / (mull[1] + 1) - mb / 2], g: 0.8 });
    if (sill) m.box(w + 0.03, depth + 0.014, 0.016, { c: sill, at: [0, -(depth + 0.014) / 2, -0.016] });
    if (lintel) m.box(w + 0.03, depth + 0.004, 0.022, { c: lintel, at: [0, -(depth + 0.004) / 2, h] });
    if (shutters) {
      const sw = w * 0.4;
      for (const s of [-1, 1]) {
        m.box(sw, 0.012, h, { c: shutters, at: [s * (w / 2 + sw / 2 + 0.004), -0.006, 0] });
        m.panel(sw * 0.62, h * 0.8, { c: shutters, at: [s * (w / 2 + sw / 2 + 0.004), -0.016, h * 0.1], g: [0, 0.3] });
      }
    }
  });
}

/** A round window or vent on a wall frame, centred at (x, z). */
export function roundWin(m, x, z, r, { frame = 'trimWhite', glass = 'glassHome', sides = 8 } = {}) {
  m.cyl(r, 0.012, { c: frame, sides, at: [x, 0, z], rx: 90, capBottom: false });
  const k = r * 0.7;
  m.poly(Array.from({ length: sides }, (_, i) => [x + k * Math.cos(((i + 0.5) * 2 * Math.PI) / sides), -0.015, z + k * Math.sin(((i + 0.5) * 2 * Math.PI) / sides)]), { c: glass });
}

/** A porch post or column standing on z = 0 of the current frame. */
export function post(m, x, y, z0, z1, { c = 'trimWhite', w = 0.03, cap = true } = {}) {
  m.box(w, w, z1 - z0, { c, at: [x, y, z0], open: 'b' });
  if (cap) m.box(w + 0.016, w + 0.016, 0.016, { c, at: [x, y, z1 - 0.016], open: 't' });
}

/** A railing between two base points: a top rail, a bottom rail and n balusters. */
export function railing(m, a, b, { h = 0.12, c = 'trimWhite', n = 4, rail = 0.02, bal = 0.012, ends = 'ab', low = true } = {}) {
  const up = (p, z) => [p[0], p[1], p[2] + z];
  m.bar(up(a, h - rail * 0.35), up(b, h - rail * 0.35), rail + 0.008, { c, d: rail * 0.7 });
  if (low) m.bar(up(a, 0.022), up(b, 0.022), bal, { c });
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 1), p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    m.box(bal, bal, h - rail, { c, at: p, open: 'bt' });
  }
  if (ends.includes('a')) m.box(rail + 0.008, rail + 0.008, h + 0.012, { c, at: a, open: 'b' });
  if (ends.includes('b')) m.box(rail + 0.008, rail + 0.008, h + 0.012, { c, at: b, open: 'b' });
}

/** A bicycle standing along x. */
export function bike(m, { at, rz = 0, c = 'metalRed' }) {
  m.group({ at, rz }, () => {
    const R = 0.044, A = [-0.07, 0, R], B = [0.07, 0, R];
    for (const p of [A, B]) {
      m.lathe([[R - 0.013, -0.004], [R, -0.004], [R, 0.004], [R - 0.013, 0.004]], { c: 'tyre', sides: 7, at: p, rx: 90, capTop: false, capBottom: false });
    }
    const crank = [-0.012, 0, R - 0.004], seat = [-0.03, 0, R + 0.06], head = [0.045, 0, R + 0.066];
    const tube = (p, q, r = 0.005) => m.rod(p, q, r, { c, sides: 3 });
    tube(A, crank);
    tube(crank, seat);
    tube(seat, head);
    tube(crank, head);
    tube(A, seat, 0.004);
    tube(B, [0.04, 0, R + 0.085]);
    m.box(0.012, 0.07, 0.01, { c: 'black', at: [0.04, 0, R + 0.083] });
    m.box(0.04, 0.02, 0.01, { c: 'black', at: [-0.034, 0, R + 0.064] });
  });
}

// A plain gable roof (ridge along y, drawn from the wall top) in fewer faces than the kit's, for small roofs.
function gable(m, { w, d, rise, c, over = 0.05, overEnd = 0.04, th = 0.03, rows = 2, lip = 0.01, cWall = null, cBarge = null, cRidge = null, at = [0, 0, 0], rz = 0 }) {
  const a = w / 2, E = [a + over, (-over * rise) / a], L = d / 2 + overEnd;
  const P = (u) => [E[0] * u, rise + (E[1] - rise) * u];
  const len = Math.hypot(a, rise), n = [rise / len, a / len];
  m.group({ at, rz }, () => {
    const right = [];
    for (let j = 0; j < rows; j++) {
      const lo0 = P(1 - j / rows), hi = P(1 - (j + 1) / rows);
      const lo = [lo0[0] + n[0] * lip, lo0[1] + n[1] * lip];
      right.push(lo, hi);
      for (const s of [1, -1]) {
        const q = (pt, y) => [s * pt[0], y, pt[1]];
        m.quad(q(lo, -s * L), q(lo, s * L), q(hi, s * L), q(hi, -s * L), { c, g: [1, 0.42] });
        m.quad(q(lo0, -s * L), q(lo0, s * L), q(lo, s * L), q(lo, -s * L), { c, g: j === 0 ? 0.55 : 0.05 });
      }
    }
    const top = [...right, ...right.slice(0, -1).reverse().map(([x, z]) => [-x, z])];
    m.sweep([[E[0], E[1] - th], ...top, [-E[0], E[1] - th], [0, rise - th]], 2 * L, { c: cBarge || c, walls: false, g: [0.3, 0.8] });
    for (const s of [1, -1]) m.quad([s * E[0], s * L, E[1] - th], [s * E[0], -s * L, E[1] - th], [0, -s * L, rise - th], [0, s * L, rise - th], { c, g: 0.1 });
    if (cWall) m.sweep([[-a, 0], [a, 0], [0, rise]], d, { c: cWall });
    if (cRidge) m.box(0.036, 2 * L + 0.01, 0.02, { c: cRidge, at: [0, 0, rise + lip - 0.01] });
  });
}
export { gable };

/** A small faceted bloom or leaf tuft centred on p. */
export function bloom(m, p, r, c, sides = 4) {
  m.lathe([[0, -r * 0.75], [r, 0], [0, r * 0.75]], { c, sides, smooth: 'all', at: p, phase: (p[0] * 977) % 60 });
}

/** The kit door with a plain knob and a plain doorstep (the kit's bevelled ones cost more than they show). */
export function doorB(m, x, z, w, h, { knob = 'brass', step = null, stepH = 0.034, ...o } = {}) {
  door(m, x, z, w, h, { ...o, knob: null, step: null });
  if (knob) m.box(0.016, 0.012, 0.016, { c: knob, at: [x + w * 0.33, -0.012, z + h * 0.45], open: 'b' });
  if (step) m.box(w + 0.09, 0.08, stepH, { c: step, at: [x, -0.04, z - stepH + 0.004], open: 'b' });
}

/** A ridge cap along y for a roof whose ridge is at height z. */
export function ridge(m, len, z, { c, at = [0, 0, 0], rz = 0 }) {
  m.group({ at, rz }, () => m.box(0.046, len, 0.026, { c, at: [0, 0, z], open: 'b' }));
}

/** A round bush with a few blooms on it. */
export function bush(m, { at, r = 0.085, c = 'leafDark', flower = 'flowerPink', n = 5, seed = 1, squash = 0.85 }) {
  m.group({ at }, () => {
    m.blob(r, { c, detail: 1, jitter: 0.12, seed, at: [0, 0, r * squash * 0.8], s: [1, 1, squash] });
    for (let i = 0; i < n; i++) {
      const a = seed + i * 2.4, e = 0.35 + 0.5 * ((i * 3) % n) / n;
      bloom(m, [r * 0.95 * Math.cos(a) * Math.cos(e), r * 0.95 * Math.sin(a) * Math.cos(e), r * squash * (0.8 + 0.95 * Math.sin(e))], r * 0.25, flower);
    }
  });
}

/** A plain chimney stack standing on z = 0 of the current frame: shaft, cap and pots. */
export function stack(m, { w = 0.12, d = 0.12, h = 0.4, c = 'wallBrick', cap = 'stone', pots = 1, potC = 'terracottaPot', at = [0, 0, 0] }) {
  m.group({ at }, () => {
    m.box(w, d, h, { c, open: 'bt' });
    m.box(w + 0.036, d + 0.036, 0.03, { c: cap, at: [0, 0, h - 0.004] });
    for (let i = 0; i < pots; i++) m.cyl(0.024, 0.055, { c: potC, r2: 0.019, sides: 5, at: [pots === 1 ? 0 : (i - (pots - 1) / 2) * (w * 0.5), 0, h + 0.024], capBottom: false });
  });
}

/**
 * A tiled roof drawn from the wall top (z = 0) with its ridge along x: a plain end at x0 (to bury in a
 * taller wall) and a hipped end whose eave is at x1. d = the walls' depth, over = the eave overhang.
 */
export function hipEnd(m, { x0, x1, d, rise, c, over = 0.06, th = 0.03, rows = 4, lip = 0.012, cFascia = null, at = [0, 0, 0] }) {
  const B = d / 2 + over;
  m.group({ at }, () => {
    m.box(x1 - x0, 2 * B, th, { c: cFascia || c, at: [(x0 + x1) / 2, 0, -th] });
    for (let k = 0; k < rows; k++) {
      const t0 = k / rows, t1 = (k + 1) / rows;
      const b0 = B * (1 - t0), b1 = B * (1 - t1), e0 = x1 - t0 * B, e1 = x1 - t1 * B;
      const zr = t0 * rise, z0 = zr + lip, z1 = t1 * rise;
      const lo = [[x0, -b0], [e0, -b0], [e0, b0], [x0, b0]], hi = [[x0, -b1], [e1, -b1], [e1, b1], [x0, b1]];
      for (let i = 0; i < 3; i++) {
        const j = i + 1;
        m.quad([...lo[i], z0], [...lo[j], z0], [...hi[j], z1], [...hi[i], z1], { c, g: [1, 0.42] });
        m.quad([...lo[i], zr], [...lo[j], zr], [...lo[j], z0], [...lo[i], z0], { c, g: 0.05 });
      }
    }
  });
}

/** A few lighter bricks scattered on a wall frame w wide between z0 and z1 (a hint of brickwork). */
export function flecks(m, w, z0, z1, { c = 'wallBrick', n = 6, seed = 1, bw = 0.055, bh = 0.022 } = {}) {
  for (let i = 0; i < n; i++) {
    const u = ((seed * 0.37 + i * 0.618) % 1), v = ((seed * 0.71 + i * 0.381) % 1);
    m.panel(bw, bh, { c, at: [(u - 0.5) * (w - bw - 0.06), -0.003, z0 + Math.round((v * (z1 - z0 - bh)) / 0.03) * 0.03], g: [0.3, 0.9] });
  }
}

/** Ivy on a wall frame: flat leafy clumps climbing from (x, z0) to z1. */
export function ivy(m, x, z0, z1, { c = 'leafDark', n = 4, spread = 0.07, seed = 1 } = {}) {
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1 || 1), dx = (((seed + i * 7) % 5) / 4 - 0.5) * spread * 2;
    m.blob(0.06 - 0.012 * t, { c: i % 2 ? 'hedge' : c, detail: 0, jitter: 0.25, seed: seed + i, at: [x + dx, -0.012, z0 + (z1 - z0) * t], s: [1.25, 0.3, 1.1] });
  }
}
