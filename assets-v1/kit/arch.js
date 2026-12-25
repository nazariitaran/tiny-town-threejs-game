// Architectural parts built on kit/mesh.js. Everything is optional: use them, copy them or write your own.
// Wall-mounted parts (win, door, sign text) are drawn in a wall frame: x along the wall, z up, −y out of
// the wall, so call them inside m.side(...) or a group that puts y = 0 on the wall surface.

/**
 * A tiled gable roof with its ridge along y, drawn from the wall top (z = 0): w × d are the walls' size,
 * rise the ridge height. Courses of tiles step down the slope (rows, lip); over / overEnd are the eave
 * and gable overhangs. cWall fills the gable triangles; cBarge adds bargeboards; cRidge a ridge cap; cFascia
 * colours the eave edge.
 */
export function gableRoof(m, { w, d, rise, c, over = 0.07, overEnd = 0.05, th = 0.035, rows = 5, lip = 0.012, cWall = null, cBarge = null, cRidge = null, cFascia = null, at = [0, 0, 0], rz = 0, gzWall = undefined }) {
  const a = w / 2;
  const len = Math.hypot(a, rise);
  const n = [rise / len, a / len];
  const E = [a + over, (-over * rise) / a];
  const P = (u) => [E[0] * u, rise + (E[1] - rise) * u];
  const L = d / 2 + overEnd;
  const right = [];
  m.group({ at, rz }, () => {
    for (let j = 0; j < rows; j++) {
      const lo0 = P(1 - j / rows), hi = P(1 - (j + 1) / rows);
      const lo = [lo0[0] + n[0] * lip, lo0[1] + n[1] * lip];
      right.push(lo, hi);
      for (const s of [1, -1]) {
        const q = (pt, y) => [s * pt[0], y, pt[1]];
        // Each course runs from a light lower lip to a darker top edge, where the next course overlaps it.
        m.quad(q(lo, -s * L), q(lo, s * L), q(hi, s * L), q(hi, -s * L), { c, g: [1, 0.42] });
        m.quad(q(lo0, -s * L), q(lo0, s * L), q(lo, s * L), q(lo, -s * L), { c: j === 0 && cFascia ? cFascia : c, g: j === 0 ? 0.55 : 0.05 });
      }
    }
    const top = [...right, ...right.slice(0, -1).reverse().map(([x, z]) => [-x, z])];
    const section = [[E[0], E[1] - th], ...top, [-E[0], E[1] - th], [0, rise - th]];
    m.sweep(section, 2 * L, { c, walls: false, g: [0.2, 0.7] });
    for (const s of [1, -1]) {
      m.quad([s * E[0], s * L, E[1] - th], [s * E[0], -s * L, E[1] - th], [0, -s * L, rise - th], [0, s * L, rise - th], { c, g: 0.1 });
      m.quad([s * E[0], -s * L, E[1] - th], [s * E[0], s * L, E[1] - th], [s * E[0], s * L, E[1]], [s * E[0], -s * L, E[1]], { c: cFascia || c, g: 0.55 });
    }
    if (cWall) m.sweep([[-a, 0], [a, 0], [0, rise]], d, { c: cWall, gz: gzWall });
    if (cRidge) m.box(0.045, 2 * L + 0.012, 0.026, { c: cRidge, at: [0, 0, rise + lip - 0.012], bevel: 0.006 });
    if (cBarge) {
      const bw = 0.032;
      const strip = [[E[0], E[1] - th + 0.004], [0, rise - th + 0.004], [-E[0], E[1] - th + 0.004], [-E[0], E[1] - th - bw], [0, rise - th - bw], [E[0], E[1] - th - bw]];
      for (const y of [-1, 1]) m.sweep(strip, 0.014, { c: cBarge, at: [0, y * (L - 0.004), 0] });
    }
  });
}

/**
 * A tiled hip roof drawn from the wall top (z = 0) over w × d walls: four slopes in stepped courses that
 * close on a ridge along the longer side. A pyramid when w = d.
 */
export function hipRoof(m, { w, d, rise, c, over = 0.07, th = 0.03, rows = 4, lip = 0.012, at = [0, 0, 0], rz = 0, cFascia = null }) {
  const A = w / 2 + over, B = d / 2 + over, M = Math.min(A, B);
  m.group({ at, rz }, () => {
    m.box(2 * A, 2 * B, th, { c: cFascia || c, at: [0, 0, -th] });
    for (let k = 0; k < rows; k++) {
      const t0 = k / rows, t1 = (k + 1) / rows;
      const a0 = A - t0 * M, b0 = B - t0 * M, z0 = t0 * rise + lip;
      const a1 = A - t1 * M, b1 = B - t1 * M, z1 = t1 * rise;
      const zr = t0 * rise;
      const lo = [[-a0, -b0], [a0, -b0], [a0, b0], [-a0, b0]], hi = [[-a1, -b1], [a1, -b1], [a1, b1], [-a1, b1]];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        m.quad([...lo[i], z0], [...lo[j], z0], [...hi[j], z1], [...hi[i], z1], { c, g: [1, 0.42] });
        m.quad([...lo[i], zr], [...lo[j], zr], [...lo[j], z0], [...lo[i], z0], { c, g: 0.05 });
      }
    }
  });
}

/**
 * A window on a wall frame, centred on x with its bottom edge at z.
 * frame / glass swatches; mull: [vertical bars, horizontal bars]; sill, lintel, shutters: swatch or null;
 * box: { c, plants: [swatches] } a flower box under it.
 */
export function win(m, x, z, w, h, { frame = 'trimWhite', glass = 'glassHome', mull = [1, 1], sill = 'trimWhite', lintel = null, shutters = null, box = null, bar = 0.02, depth = 0.016 } = {}) {
  m.group({ at: [x, 0, z] }, () => {
    m.panel(w - 2 * bar + 0.004, h - 2 * bar + 0.004, { c: glass, at: [0, -0.005, bar - 0.002] });
    m.frame(w, h, bar, depth, { c: frame });
    const iw = w - 2 * bar, ih = h - 2 * bar, mb = 0.011;
    for (let i = 1; i <= mull[0]; i++) m.panel(mb, ih, { c: frame, at: [-iw / 2 + (iw * i) / (mull[0] + 1), -0.009, bar], g: 0.8 });
    for (let i = 1; i <= mull[1]; i++) m.panel(iw, mb, { c: frame, at: [0, -0.009, bar + (ih * i) / (mull[1] + 1) - mb / 2], g: 0.8 });
    if (sill) m.box(w + 0.03, depth + 0.014, 0.016, { c: sill, at: [0, -(depth + 0.014) / 2, -0.016] });
    if (lintel) m.box(w + 0.03, depth + 0.004, 0.022, { c: lintel, at: [0, -(depth + 0.004) / 2, h] });
    if (shutters) {
      const sw = w * 0.42;
      for (const s of [-1, 1]) {
        m.box(sw, 0.012, h, { c: shutters, at: [s * (w / 2 + sw / 2 + 0.004), -0.006, 0] });
        m.panel(sw * 0.62, h * 0.36, { c: shutters, at: [s * (w / 2 + sw / 2 + 0.004), -0.0135, h * 0.1], g: [0, 0.25] });
        m.panel(sw * 0.62, h * 0.36, { c: shutters, at: [s * (w / 2 + sw / 2 + 0.004), -0.0135, h * 0.54], g: [0, 0.25] });
      }
    }
    if (box) {
      m.box(w + 0.02, 0.045, 0.04, { c: box.c || 'woodDark', at: [0, -0.03, -0.056], open: 't' });
      const plants = box.plants || ['leaf', 'flowerRed', 'leaf'];
      const k = plants.length;
      plants.forEach((p, i) => m.blob(0.026, { c: p, detail: 0, jitter: 0.15, seed: i + 3, at: [(-w / 2 + (w * (i + 0.5)) / k) * 0.92, -0.03, -0.012], s: [1.15, 1, 0.8] }));
    }
  });
}

/**
 * A door on a wall frame, centred on x, standing on z. light: a glazed top panel; panels: recessed-look
 * panels; step: a doorstep swatch; knob swatch. The frame's sill goes into the ground.
 */
export function door(m, x, z, w, h, { c = 'doorRed', frame = 'trimWhite', knob = 'brass', light = 'glassHome', panels = 2, step = 'stone', bar = 0.022, depth = 0.018 } = {}) {
  m.group({ at: [x, 0, z] }, () => {
    m.panel(w, h, { c, at: [0, -0.006, 0] });
    m.frame(w + 2 * bar, h + 2 * bar, bar, depth, { c: frame, at: [0, 0, -bar] });
    const lightH = light ? h * 0.2 : 0;
    if (light) m.panel(w * 0.66, lightH, { c: light, at: [0, -0.008, h - lightH - 0.028] });
    const bodyH = h - lightH - (light ? 0.06 : 0.04) - 0.03;
    for (let i = 0; i < panels; i++) {
      const ph = (bodyH - 0.02 * (panels - 1)) / panels;
      m.panel(w * 0.66, ph, { c, at: [0, -0.008, 0.035 + i * (ph + 0.02)], g: [0, 0.3] });
    }
    if (knob) m.box(0.014, 0.014, 0.014, { c: knob, at: [w * 0.33, -0.012, h * 0.45], bevel: 0.004 });
    if (step) m.box(w + 0.08, 0.075, 0.034, { c: step, at: [0, -0.0375, 0], bevel: 0.006, open: 'b' });
  });
}

/** A chimney standing on z = 0 of the current frame: a shaft, a corbelled cap and pots. */
export function chimney(m, { w = 0.12, d = 0.12, h = 0.4, c = 'wallBrick', cap = 'stone', pots = 1, potC = 'terracottaPot', at = [0, 0, 0] }) {
  m.group({ at }, () => {
    m.box(w, d, h, { c, bevel: 0.008, open: 'b' });
    m.box(w + 0.035, d + 0.035, 0.03, { c: cap, at: [0, 0, h - 0.004], bevel: 0.008 });
    for (let i = 0; i < pots; i++) {
      const x = pots === 1 ? 0 : (i - (pots - 1) / 2) * (w * 0.5);
      m.cyl(0.024, 0.055, { c: potC, r2: 0.019, sides: 7, at: [x, 0, h + 0.024] });
    }
  });
}

/** A rounded shrub: n soft blobs clumped on the ground of the current frame. */
export function shrub(m, { r = 0.09, c = 'hedge', n = 3, seed = 1, at = [0, 0, 0], detail = 1, squash = 0.82 }) {
  m.group({ at }, () => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + seed, k = n === 1 ? 0 : 0.55;
      const rr = r * (0.82 + 0.3 * (((seed * 7 + i * 13) % 10) / 10));
      m.blob(rr, { c, detail, seed: seed * 5 + i, jitter: 0.14, at: [Math.cos(a) * r * k, Math.sin(a) * r * k, rr * squash * 0.8], s: [1, 1, squash], centre: [0, 0, r * 0.2] });
    }
  });
}

const FONT = {
  A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110', C: '01111 10000 10000 10000 10000 10000 01111',
  D: '11110 10001 10001 10001 10001 10001 11110', E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01111 10000 10000 10011 10001 10001 01111', H: '10001 10001 10001 11111 10001 10001 10001', I: '111 010 010 010 010 010 111',
  J: '00111 00010 00010 00010 00010 10010 01100', K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 11001 10101 10011 10001 10001 10001', O: '01110 10001 10001 10001 10001 10001 01110',
  P: '11110 10001 10001 11110 10000 10000 10000', Q: '01110 10001 10001 10001 10101 10010 01101', R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100', U: '10001 10001 10001 10001 10001 10001 01110',
  V: '10001 10001 10001 10001 10001 01010 00100', W: '10001 10001 10001 10101 10101 11011 10001', X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100', Z: '11111 00001 00010 00100 01000 10000 11111',
  0: '01110 10001 10011 10101 11001 10001 01110', 1: '010 110 010 010 010 010 111', 2: '01110 10001 00001 00110 01000 10000 11111',
  3: '11110 00001 00001 01110 00001 00001 11110', 4: '10010 10010 10010 11111 00010 00010 00010', 5: '11111 10000 11110 00001 00001 10001 01110',
  6: '01110 10000 11110 10001 10001 10001 01110', 7: '11111 00001 00010 00100 01000 01000 01000', 8: '01110 10001 10001 01110 10001 10001 01110',
  9: '01110 10001 10001 01111 00001 00001 01110', ' ': '000 000 000 000 000 000 000', '-': '000 000 000 111 000 000 000', '!': '1 1 1 1 1 0 1',
  '&': '01100 10010 10100 01000 10101 10010 01101', "'": '1 1 0 0 0 0 0', '.': '0 0 0 0 0 0 1',
};

/**
 * Pixel lettering on a wall frame (A-Z, 0-9, space, - ! & ' .), centred on x = 0 with its baseline on z = 0.
 * px = one pixel's size (a letter is 5 × 7 pixels); depth > 0 raises the letters as blocks. Returns the width.
 */
export function pixelText(m, text, { px = 0.02, depth = 0, c = 'trimWhite', at = [0, 0, 0], g = undefined } = {}) {
  const glyphs = [...text.toUpperCase()].map((ch) => (FONT[ch] || FONT[' ']).split(' '));
  const width = glyphs.reduce((a, gl) => a + gl[0].length + 1, -1) * px;
  m.group({ at }, () => {
    let x = -width / 2;
    for (const gl of glyphs) {
      gl.forEach((row, r) => {
        let i = 0;
        while (i < row.length) {
          if (row[i] !== '1') {
            i++;
            continue;
          }
          let j = i;
          while (j < row.length && row[j] === '1') j++;
          const rw = (j - i) * px, cx = x + i * px + rw / 2, z = (6 - r) * px;
          if (depth > 0) m.box(rw, depth, px, { c, at: [cx, -depth / 2, z], g });
          else m.panel(rw, px, { c, at: [cx, -0.004, z], g });
          i = j;
        }
      });
      x += (gl[0].length + 1) * px;
    }
  });
  return width;
}

/** A striped awning on a wall frame: w wide, reaching `out` from the wall and dropping `drop`, top edge at z. */
export function awning(m, x, z, w, { out = 0.12, drop = 0.06, stripes = 6, c = ['awnRed', 'awnWhite'], valance = 0.03 } = {}) {
  m.group({ at: [x, 0, z] }, () => {
    const sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      const x0 = -w / 2 + i * sw, x1 = x0 + sw, col = c[i % c.length];
      m.quad([x0, -out, -drop], [x1, -out, -drop], [x1, 0, 0], [x0, 0, 0], { c: col, g: [0.3, 1] });
      m.quad([x0, -out, -drop - valance], [x1, -out, -drop - valance], [x1, -out, -drop], [x0, -out, -drop], { c: col, g: [0, 0.5] });
    }
    m.tri([-w / 2, -out, -drop], [-w / 2, 0, 0], [-w / 2, 0, -drop], { c: c[0], g: 0.3 });
    m.tri([w / 2, 0, 0], [w / 2, -out, -drop], [w / 2, 0, -drop], { c: c[(stripes - 1) % c.length], g: 0.3 });
  });
}
