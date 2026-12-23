// Building parts for the realistic pass: true-to-scale walls with cut openings, recessed windows and doors,
// roofs that leave the detail to their texture, and lettering set in a real typeface.
// Scale: 1 unit = 8 m. A storey is about 0.36, a door 0.26 × 0.115, a window about 0.14 × 0.17.
// Wall parts are drawn in a wall frame (m.side): x along the wall, z up, −y out of the wall, +y into it.
import { V } from './mesh.js';

/**
 * A wall panel w × h (x from −w/2 to w/2, z from 0 to h) with rectangular openings cut through it:
 * openings = [{ x (centre), z (bottom), w, h }]. Each opening gets reveals `depth` deep going into the wall,
 * in the wall's own material unless o.reveal names another ({ c, tint }). o: { c, tint, uv, depth, g, gz }.
 */
export function wall(m, w, h, openings, o) {
  const depth = o.depth === undefined ? 0.024 : o.depth;
  const xs = [...new Set([-w / 2, w / 2, ...openings.flatMap((p) => [p.x - p.w / 2, p.x + p.w / 2])])].sort((a, b) => a - b);
  const zs = [...new Set([0, h, ...openings.flatMap((p) => [p.z, p.z + p.h])])].sort((a, b) => a - b);
  const hole = (x, z) => openings.some((p) => x > p.x - p.w / 2 && x < p.x + p.w / 2 && z > p.z && z < p.z + p.h);
  const face = { c: o.c, tint: o.tint, uv: o.uv, g: o.g, gz: o.gz || [0, h] };
  for (let j = 0; j < zs.length - 1; j++) {
    let start = null;
    for (let i = 0; i <= xs.length - 1; i++) {
      const open = i === xs.length - 1 || hole((xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2);
      if (!open && start === null) start = xs[i];
      if (open && start !== null) {
        m.quad([start, 0, zs[j]], [xs[i], 0, zs[j]], [xs[i], 0, zs[j + 1]], [start, 0, zs[j + 1]], face);
        start = null;
      }
    }
  }
  const rv = { ...face, ...(o.reveal || {}), g: 0.35, gz: undefined };
  for (const p of openings) {
    const x0 = p.x - p.w / 2, x1 = p.x + p.w / 2, z0 = p.z, z1 = p.z + p.h;
    m.quad([x0, 0, z0], [x0, depth, z0], [x0, depth, z1], [x0, 0, z1], rv);
    m.quad([x1, depth, z0], [x1, 0, z0], [x1, 0, z1], [x1, depth, z1], rv);
    m.quad([x0, 0, z1], [x0, depth, z1], [x1, depth, z1], [x1, 0, z1], rv);
    if (z0 > 0.001) m.quad([x0, depth, z0], [x0, 0, z0], [x1, 0, z0], [x1, depth, z0], rv);
  }
}

/** The triangle of wall under a gable: w wide at the base, `rise` tall, drawn on z = 0 of the wall frame. */
export function gableWall(m, w, rise, o) {
  m.tri([-w / 2, 0, 0], [w / 2, 0, 0], [0, 0, rise], o);
}

/**
 * A window set into an opening cut by wall(): the same x, z, w, h as the opening.
 * frame: swatch of the joinery; bars: [vertical, horizontal] glazing bars; cell: 0-3 which room shows behind
 * the glass (curtains, a blind, a plant, sheers) and glows at night, or glass: a palette swatch such as
 * 'glassShop' for windows that stay dark; sill / lintel: { c, tint } or null; shutters: swatch or null.
 */
export function win(m, x, z, w, h, { depth = 0.024, frame = 'trimWhite', bars = [1, 1], cell = 0, glass = null, sill = { c: 'concrete', tint: '#d9d4c8' }, lintel = null, shutters = null, fw = 0.011 } = {}) {
  m.group({ at: [x, 0, z] }, () => {
    const gy = depth - 0.005;
    if (glass) m.panel(w - fw, h - fw, { c: glass, at: [0, gy, fw / 2] });
    else m.panel(w - fw, h - fw, { c: 'window', uv: { fit: cell }, at: [0, gy, fw / 2] });
    m.frame(w, h, fw, 0.007, { c: frame, at: [0, gy, 0], outer: false });
    const iw = w - 2 * fw, ih = h - 2 * fw, bw = 0.006;
    for (let i = 1; i <= bars[0]; i++) m.panel(bw, ih, { c: frame, at: [-iw / 2 + (iw * i) / (bars[0] + 1), gy - 0.004, fw], g: 0.9 });
    for (let i = 1; i <= bars[1]; i++) m.panel(iw, bw, { c: frame, at: [0, gy - 0.004, fw + (ih * i) / (bars[1] + 1) - bw / 2], g: 0.9 });
    // The sill's top lies in the plane of the opening's floor: built after the wall, it replaces that floor.
    if (sill) m.box(w + 0.02, depth + 0.012, 0.009, { ...sill, at: [0, depth / 2 - 0.006, -0.009] });
    if (lintel) m.box(w + 0.03, 0.006, 0.022, { ...lintel, at: [0, -0.003, h] });
    if (shutters) {
      const sw = w / 2;
      for (const s of [-1, 1]) {
        m.box(sw, 0.006, h, { c: shutters, at: [s * (w / 2 + sw / 2 + 0.002), -0.003, 0] });
        for (let k = 0; k < 5; k++) m.panel(sw * 0.76, h * 0.11, { c: shutters, at: [s * (w / 2 + sw / 2 + 0.002), -0.01, h * (0.08 + k * 0.18)], g: [0, 0.35] });
      }
    }
  });
}

/**
 * A door set into an opening cut by wall() (same x, z, w, h): a panelled leaf in swatch c, a frame,
 * a glazed top light (light: 0-3 window cell, a palette glass swatch, or null), a handle and a step.
 */
export function door(m, x, z, w, h, { depth = 0.024, c = 'doorNavy', frame = 'trimWhite', light = 0, handle = 'brass', step = { c: 'concrete', tint: '#cfc9bc' }, panels = [2, 2], fw = 0.012 } = {}) {
  m.group({ at: [x, 0, z] }, () => {
    const gy = depth - 0.005, lh = light === null ? 0 : h * 0.18;
    // The frame and the leaf start below the floor the door stands on, so that the frame's bottom bar is
    // not a strip lying in the floor's plane.
    const sunk = 0.004, bar = light === null ? 0 : fw * 0.6;
    m.frame(w, h + fw + sunk, fw, 0.008, { c: frame, at: [0, gy, -fw - sunk], outer: false });
    const dw = w - 2 * fw, dh = h - fw - lh;
    m.panel(dw, dh + bar + sunk, { c, at: [0, gy, -sunk] });
    if (light !== null) {
      if (typeof light === 'number') m.panel(dw, lh - bar, { c: 'window', uv: { fit: light }, at: [0, gy, dh + bar] });
      else m.panel(dw, lh - bar, { c: light, at: [0, gy, dh + bar] });
      m.panel(dw, bar, { c: frame, at: [0, gy - 0.004, dh] });
    }
    const pw = (dw - 0.02 * (panels[0] + 1)) / panels[0], ph = (dh - 0.02 * (panels[1] + 1) - 0.01) / panels[1];
    for (let i = 0; i < panels[0]; i++) {
      for (let j = 0; j < panels[1]; j++) {
        m.panel(pw, ph, { c, at: [-dw / 2 + 0.02 + pw / 2 + i * (pw + 0.02), gy - 0.004, 0.025 + j * (ph + 0.02)], g: [0, 0.4] });
      }
    }
    if (handle) m.box(0.008, 0.006, 0.02, { c: handle, at: [dw * 0.36, gy - 0.007, dh * 0.45] });
    if (step) m.box(w + 0.05, 0.05, 0.012, { ...step, at: [0, -0.025, -0.012] });
  });
}

const roofFace = (o) => ({ c: o.c, tint: o.tint, uv: o.uv, g: [0.55, 1] });

/**
 * A pitched roof drawn from the wall top (z = 0) over w × d walls, ridge along y (rz: 90 turns it).
 * type 'gable' or 'hip'. The covering (c: 'rooftile' | 'slate' | 'shingle' | 'seam', tint) supplies the
 * tile detail through its texture; this adds what a real roof has round its edges: fascia and soffit
 * (trim swatch), a ridge (and hips) of half-round tiles, and gutters (gutter swatch or null).
 */
export function roof(m, { type = 'gable', w, d, rise, c = 'rooftile', tint, uv, over = 0.045, overEnd = 0.03, th = 0.012, trim = 'trimWhite', gutter = 'metalWhite', ridge = undefined, at = [0, 0, 0], rz = 0 }) {
  const cover = roofFace({ c, tint, uv });
  const cap = ridge === null ? null : { c, tint, uv, g: 0.45, ...(ridge || {}) };
  const fb = 0.016;
  // Gutters are six-sided with a flat top (phase 0): turned a point up, a side lies almost in the plane of a
  // 30° roof just above it.
  m.group({ at, rz }, () => {
    if (type === 'gable') {
      const a = w / 2, k = rise / a, Ex = a + over, Ez = -over * k, L = d / 2 + overEnd;
      for (const s of [1, -1]) {
        const q = (x, y, z) => [s * x, s * y, z];
        m.quad(q(Ex, -L, Ez + th), q(Ex, L, Ez + th), q(0, L, rise + th), q(0, -L, rise + th), cover);
        m.quad(q(Ex, -L, Ez - fb), q(Ex, L, Ez - fb), q(Ex, L, Ez + th), q(Ex, -L, Ez + th), { c: trim });
        m.quad(q(Ex, L, Ez - fb), q(Ex, -L, Ez - fb), q(0, -L, rise - fb), q(0, L, rise - fb), { c: trim, g: 0.3 });
        for (const e of [1, -1]) {
          const y = e * L;
          const pts = [[s * Ex, y, Ez - fb], [0, y, rise - fb], [0, y, rise + th], [s * Ex, y, Ez + th]];
          m.poly(s * e > 0 ? pts : pts.slice().reverse(), { c: trim });
        }
        if (gutter) m.rod([s * (Ex + 0.007), -L, Ez - 0.004], [s * (Ex + 0.007), L, Ez - 0.004], 0.008, { c: gutter, sides: 6, phase: 0 });
      }
      if (cap) m.rod([0, -L - 0.002, rise + th], [0, L + 0.002, rise + th], 0.011, { ...cap, sides: 6 });
    } else {
      const m0 = Math.min(w, d) / 2, k = rise / m0, A = w / 2 + over, B = d / 2 + over, ze = -over * k;
      const R = m0 + over, top = R * k + ze;
      const along = A >= B;
      const r = Math.abs(A - B);
      const P = { sw: [-A, -B, ze], se: [A, -B, ze], ne: [A, B, ze], nw: [-A, B, ze] };
      const a0 = along ? [-r, 0, top] : [0, -r, top], a1 = along ? [r, 0, top] : [0, r, top];
      const up = (p) => [p[0], p[1], p[2] + th];
      const faces = along
        ? [[P.sw, P.se, a1, a0], [P.se, P.ne, a1], [P.ne, P.nw, a0, a1], [P.nw, P.sw, a0]]
        : [[P.sw, P.se, a0], [P.se, P.ne, a1, a0], [P.ne, P.nw, a1], [P.nw, P.sw, a0, a1]];
      for (const f of faces) m.poly(f.map(up), cover);
      const ring = [P.sw, P.se, P.ne, P.nw];
      for (let i = 0; i < 4; i++) {
        const p = ring[i], q = ring[(i + 1) % 4];
        m.quad([p[0], p[1], ze - fb], [q[0], q[1], ze - fb], [q[0], q[1], ze + th], [p[0], p[1], ze + th], { c: trim });
        if (gutter) {
          const n = V.norm([q[1] - p[1], -(q[0] - p[0]), 0]);
          m.rod([p[0] + n[0] * 0.007, p[1] + n[1] * 0.007, ze - 0.004], [q[0] + n[0] * 0.007, q[1] + n[1] * 0.007, ze - 0.004], 0.008, { c: gutter, sides: 6, phase: 0 });
        }
      }
      m.quad([-A, B, ze - fb], [A, B, ze - fb], [A, -B, ze - fb], [-A, -B, ze - fb], { c: trim, g: 0.3 });
      if (cap) {
        if (r > 1e-6) m.rod(up(a0), up(a1), 0.011, { ...cap, sides: 6 });
        for (const [corner, apex] of [[P.sw, a0], [P.se, along ? a1 : a0], [P.ne, a1], [P.nw, along ? a0 : a1]]) m.rod(up(corner), up(apex), 0.009, { ...cap, sides: 5 });
      }
    }
  });
}

/** A brick chimney stack on z = 0 of the current frame: shaft, oversailing courses, a flaunching and pots. */
export function chimney(m, { w = 0.07, d = 0.09, h = 0.3, c = 'brick', tint, pots = 1, potC = 'terracottaPot', cap = { c: 'concrete', tint: '#bdb7aa' }, at = [0, 0, 0] }) {
  m.group({ at }, () => {
    m.box(w, d, h, { c, tint, open: 'b' });
    m.box(w + 0.014, d + 0.014, 0.014, { c, tint, at: [0, 0, h - 0.03], uv: { off: [0.13, 0.4] } });
    m.box(w + 0.008, d + 0.008, 0.008, { ...cap, at: [0, 0, h] });
    for (let i = 0; i < pots; i++) {
      const y = pots === 1 ? 0 : (i - (pots - 1) / 2) * (d * 0.48);
      m.cyl(0.014, 0.035, { c: potC, r2: 0.011, sides: 8, at: [0, y, h + 0.008] });
    }
  });
}

/**
 * Lettering in a real typeface on a wall frame: centred on x = 0 (align: 'LEFT' | 'RIGHT' to change),
 * baseline on z = 0, capital height `h`. depth > 0 makes solid letters standing `depth` out of the wall
 * (their backs 0.002 inside it); 0 lays them flat 0.004 off it. Returns the text's width.
 */
export function text(m, string, { h = 0.05, depth = 0, c = 'trimWhite', at = [0, 0, 0], align = 'CENTER', tint = undefined, spacing = 1 } = {}) {
  const cu = D.curves.new('tt-text', 'FONT');
  cu.body = string;
  cu.align_x = align;
  cu.size = h / 0.69;
  cu.space_character = spacing;
  cu.resolution_u = 2;
  const back = 0.002;
  cu.extrude = depth > 0 ? (depth + back) / 2 : 0;
  const ob = D.objects.new('tt-text', cu);
  C.scene.collection.objects.link(ob);
  C.view_layer.update();
  const ev = ob.evaluated_get(C.evaluated_depsgraph_get());
  const me = ev.to_mesh();
  const pts = [...me.vertices].map((vert) => [vert.co[0], vert.co[1], vert.co[2]]);
  const faces = [...me.polygons].map((p) => [...p.vertices]);
  ev.to_mesh_clear();
  D.objects.remove(ob, { do_unlink: true });
  D.curves.remove(cu);
  let x0 = Infinity, x1 = -Infinity;
  for (const p of pts) {
    x0 = Math.min(x0, p[0]);
    x1 = Math.max(x1, p[0]);
  }
  const y0 = depth > 0 ? (back - depth) / 2 : -0.004;
  m.group({ at }, () => {
    for (const f of faces) m.poly(f.map((i) => [pts[i][0], y0 - pts[i][2], pts[i][1]]), { c, tint, g: 0.85 });
  });
  return x1 - x0;
}

/** A rainwater downpipe on a wall frame at x, from z0 up to z1, with a swan-neck to the gutter at the top. */
export function downpipe(m, x, z0, z1, { c = 'metalWhite', r = 0.006, out = 0.045 } = {}) {
  m.pipe([[x, -0.009, z0], [x, -0.009, z1 - 0.03], [x, -out * 0.55, z1 - 0.012], [x, -out, z1]], r, { c, sides: 5 });
}
