// Parts shared by the shop models, at true scale (1 unit = 8 m). Wall-mounted parts are drawn in a wall
// frame (x along the wall, z up, −y out of the wall, +y into it); props stand on z = 0 of the current frame.
import { text, wall } from 'kit/real.js';
import { leafMass } from 'kit/flora.js';

const TAU = Math.PI * 2;

/** The town's ground level: what stands in front of a shop stands on whatever the player laid there. */
export const GROUND = 0.02;

export const GLASS = { c: 'glassDark' };
export const GLASS_SHOP = { c: 'glassShop', tint: '#93a7b4' };
export const GALV = { c: 'metal', tint: '#b9c0c6' };

/**
 * A wall panel as kit wall(), built in horizontal bands of different materials: layers = [{ h, c, tint, uv }]
 * from the ground up. Openings may cross the bands. H: the height the wall's shading runs over.
 */
export function layeredWall(m, w, layers, openings, o = {}) {
  const total = layers.reduce((a, l) => a + l.h, 0);
  let z = 0;
  for (const { h, ...mat } of layers) {
    const z0 = z, z1 = z + h;
    const ops = openings.filter((p) => p.z < z1 - 1e-6 && p.z + p.h > z0 + 1e-6).map((p) => {
      const a = Math.max(p.z, z0), b = Math.min(p.z + p.h, z1);
      return { x: p.x, w: p.w, z: a - z0, h: b - a };
    });
    m.group({ at: [0, 0, z0] }, () => wall(m, w, h, ops, { gz: [0, total], ...o, ...mat }));
    z = z1;
  }
}

/**
 * Shop glazing set in an opening cut by wall(): one sheet of glass behind a frame, divided into `panes`
 * by mullions, with an optional transom bar `transom` below the head. frame / glass: { c, tint }.
 */
export function glazing(m, x, z, w, h, { depth = 0.024, panes = 1, transom = 0, frame = { c: 'trimWhite' }, glass = GLASS, fw = 0.009, bw = 0.006, sill = null } = {}) {
  m.group({ at: [x, 0, z] }, () => {
    const gy = depth - 0.005;
    m.panel(w - fw, h - fw, { ...glass, at: [0, gy, fw / 2] });
    m.frame(w, h, fw, 0.008, { ...frame, at: [0, gy, 0] });
    const iw = w - 2 * fw, ih = h - 2 * fw;
    for (let i = 1; i < panes; i++) m.box(bw, 0.007, ih, { ...frame, at: [-iw / 2 + (iw * i) / panes, gy - 0.0035, fw] });
    if (transom) m.box(iw, 0.006, bw, { ...frame, at: [0, gy - 0.003, h - fw - transom] });
    if (sill) m.box(w + 0.016, depth + 0.01, 0.008, { ...sill, at: [0, depth / 2 - 0.005, -0.008] });
  });
}

/** A glazed door leaf set in an opening: a stile-and-rail frame round one pane, a kick plate and a pull handle. */
export function glassDoor(m, x, z, w, h, { depth = 0.024, c = { c: 'trimWhite' }, glass = GLASS, handle = 'chrome', kick = 0.035, bar = 0.011, side = 1, mid = false } = {}) {
  m.group({ at: [x, 0, z] }, () => {
    const gy = depth - 0.005;
    m.panel(w - bar, h - bar, { ...glass, at: [0, gy, bar / 2] });
    m.frame(w, h, bar, 0.007, { ...c, at: [0, gy, 0] });
    if (kick) m.box(w - 2 * bar, 0.006, kick, { ...c, at: [0, gy - 0.003, bar] });
    if (mid) m.box(w - 2 * bar, 0.006, bar, { ...c, at: [0, gy - 0.003, h * 0.42] });
    if (handle) m.box(0.005, 0.006, h * 0.3, { c: handle, at: [side * (w / 2 - bar - 0.008), gy - 0.011, h * 0.3] });
  });
}

/**
 * A flat roof behind a parapet, drawn from the roof deck (z = 0) on a w × d block whose walls rise `h`
 * above it: the deck, the parapet's inner faces and a coping that oversails the wall.
 */
export function parapetRoof(m, { w, d, h = 0.06, t = 0.03, deck = { c: 'asphalt', tint: '#85888c' }, inner = { c: 'concrete', tint: '#b9b4a8' }, coping = { c: 'concrete', tint: '#d9d4c8' }, lip = 0.006, ch = 0.009, at = [0, 0, 0] }) {
  m.group({ at }, () => {
    const a = w / 2 - t, b = d / 2 - t;
    m.decal(2 * a, 2 * b, { ...deck, at: [0, 0, 0.004], g: 1 });
    const face = { ...inner, g: [0.55, 1] };
    m.quad([a, -b, 0], [-a, -b, 0], [-a, -b, h], [a, -b, h], face);
    m.quad([-a, b, 0], [a, b, 0], [a, b, h], [-a, b, h], face);
    m.quad([-a, -b, 0], [-a, b, 0], [-a, b, h], [-a, -b, h], face);
    m.quad([a, b, 0], [a, -b, 0], [a, -b, h], [a, b, h], face);
    for (const s of [-1, 1]) {
      m.box(w + 2 * lip, t + 2 * lip, ch, { ...coping, at: [0, s * (d / 2 - t / 2), h] });
      m.box(t + 2 * lip, d - 2 * t - 2 * lip + 0.004, ch, { ...coping, at: [s * (w / 2 - t / 2), 0, h] });
    }
  });
}

/**
 * A canvas awning on a wall frame, its top edge at z: striped cloth falling `drop` over `out`, a valance,
 * a front bar, two folding arms and a cassette on the wall. tints: the stripe colours of the `fabric`.
 * The cloth is one skin, seen from both sides: a second skin a hair below it would flicker.
 */
export function canvasAwning(m, x, z, w, { out = 0.16, drop = 0.07, stripes = 9, tints = ['#3f6b55', '#efe6d2'], valance = 0.022, arms = true, metal = 'metalWhite' } = {}) {
  m.group({ at: [x, 0, z] }, () => {
    const sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      const x0 = -w / 2 + i * sw, x1 = x0 + sw, tint = tints[i % tints.length];
      m.quad([x0, -out, -drop], [x1, -out, -drop], [x1, -0.01, 0], [x0, -0.01, 0], { c: 'fabric', tint, g: [0.75, 1] });
      m.quad([x0, -out, -drop - valance], [x1, -out, -drop - valance], [x1, -out, -drop], [x0, -out, -drop], { c: 'fabric', tint, g: [0.6, 0.9] });
    }
    m.box(w + 0.012, 0.016, 0.016, { c: metal, at: [0, -0.008, -0.006] });
    m.rod([-w / 2, -out, -drop], [w / 2, -out, -drop], 0.004, { c: metal, sides: 5 });
    if (arms) for (const s of [-1, 1]) {
      const ax = s * (w / 2 - 0.012);
      m.bar([ax, -0.006, -drop - 0.03], [ax, -out + 0.006, -drop - 0.005], 0.005, { c: metal });
    }
  });
}

/** A wheelie bin (240 l) standing on the ground, its hinge and wheels to +y. */
export function wheelieBin(m, { at = [0, 0, 0], rz = 0, c = 'metalGreen', lid = null, tint = undefined }) {
  m.group({ at, rz }, () => {
    m.cyl(0.048, 0.112, { c, tint, r2: 0.058, sides: 4, smooth: false, at: [0, 0, 0.01], s: [1, 1.15, 1] });
    m.box(0.09, 0.1, 0.012, { c: lid || c, tint: lid ? undefined : tint, at: [0, -0.002, 0.122], g: [0.6, 1] });
    m.rod([-0.03, 0.05, 0.12], [0.03, 0.05, 0.12], 0.004, { c: 'black', sides: 4 });
    for (const sx of [-1, 1]) m.cyl(0.013, 0.012, { c: 'tyre', sides: 7, at: [sx * 0.034 - 0.006, 0.04, 0.013], ry: 90 });
  });
}

/** A four-wheeled trade bin (1100 l) with a curved lid. */
export function tradeBin(m, { at = [0, 0, 0], rz = 0, c = 'metalBlue', lid = 'black', tint = undefined }) {
  m.group({ at, rz }, () => {
    m.sweep([[-0.075, 0.03], [0.075, 0.03], [0.085, 0.14], [-0.085, 0.14]], 0.125, { c, tint });
    m.sweep([[-0.089, 0.14], [0.089, 0.14], [0.089, 0.148], [0.05, 0.166], [-0.05, 0.166], [-0.089, 0.148]], 0.133, { c: lid, g: [0.5, 1] });
    for (const sx of [-1, 1]) {
      m.box(0.012, 0.012, 0.03, { c, tint, at: [sx * 0.089, 0, 0.11] });
      for (const sy of [-1, 1]) m.cyl(0.012, 0.008, { c: 'tyre', sides: 6, at: [sx * 0.062 - 0.004, sy * 0.045, 0.012], ry: 90 });
    }
  });
}

/** A produce crate: a shallow wooden tray filled with n = [across, deep] pieces in the `fruit` swatches. */
export function produceCrate(m, { at = [0, 0, 0], rz = 0, rx = 0, w = 0.076, d = 0.052, h = 0.024, tint = '#c7a678', fruit = ['flowerOrange'], n = [4, 2], seed = 1 }) {
  const t = 0.004;
  m.group({ at, rz, rx }, () => {
    m.box(w, d, h, { c: 'planks', tint, uv: { scale: 0.25 } });
    const iw = w - 2 * t, id = d - 2 * t, r = Math.min(iw / n[0], id / n[1]) * 0.5;
    m.decal(iw, id, { c: 'soilDark', at: [0, 0, h], g: 0.3 });
    for (let i = 0; i < n[0]; i++) {
      for (let j = 0; j < n[1]; j++) {
        const k = (i * 3 + j * 5 + seed) % fruit.length;
        m.sphere(r, { c: fruit[k], seg: 5, rings: 2, phase: (i * 37 + j * 61) % 72, at: [-iw / 2 + (iw * (i + 0.5)) / n[0], -id / 2 + (id * (j + 0.5)) / n[1], h + r * 0.45], s: [1, 1, 0.85] });
      }
    }
  });
}

/** A cardboard carton with a strip of tape. */
export function carton(m, { at = [0, 0, 0], rz = 0, w = 0.06, d = 0.045, h = 0.04, c = 'woodLight', tint = '#e2c9a4' }) {
  m.group({ at, rz }, () => {
    m.box(w, d, h, { c, tint, open: 'b' });
    m.decal(w * 0.16, d, { c: 'woodMid', at: [0, 0, h], g: 0.9 });
  });
}

/** A timber pallet (1.2 × 1 m). */
export function pallet(m, { at = [0, 0, 0], rz = 0, tint = '#c9ab7e' }) {
  m.group({ at, rz }, () => {
    for (const x of [-0.064, 0, 0.064]) m.box(0.012, 0.125, 0.012, { c: 'woodMid', at: [x, 0, 0] });
    m.box(0.15, 0.125, 0.005, { c: 'planks', tint, at: [0, 0, 0.012], uv: { scale: 0.18, rot: 90 } });
  });
}

/** A split-system condenser: a cabinet on two feet with a fan grille on its front (−y). */
export function condenser(m, { at = [0, 0, 0], rz = 0, w = 0.11, d = 0.042, h = 0.078, c = 'metalWhite' }) {
  m.group({ at, rz }, () => {
    for (const sx of [-1, 1]) m.box(0.01, d * 0.8, 0.012, { c: 'metalDark', at: [sx * (w / 2 - 0.016), 0, 0] });
    m.box(w, d, h, { c, at: [0, 0, 0.012] });
    m.cyl(h * 0.36, 0.004, { c: 'metalDark', sides: 10, at: [-w * 0.14, -d / 2, 0.012 + h / 2], rx: 90, capBottom: false });
    m.cyl(h * 0.1, 0.004, { c: 'metalMid', sides: 6, at: [-w * 0.14, -d / 2 - 0.004, 0.012 + h / 2], rx: 90, capBottom: false });
  });
}

/** A packaged roof-top air unit on a kerb: a galvanised cabinet with louvred sides and `fans` on top. */
export function roofUnit(m, { at = [0, 0, 0], rz = 0, w = 0.26, d = 0.15, h = 0.1, fans = 2, tint = '#c5cbd0' }) {
  m.group({ at, rz }, () => {
    m.box(w - 0.02, d - 0.02, 0.016, { c: 'metalDark', open: 'bt' });
    m.box(w, d, h, { c: 'metal', tint, at: [0, 0, 0.016] });
    for (const sy of [-1, 1]) m.quad([-sy * w * 0.42, sy * (d / 2 + 0.004), 0.03], [sy * w * 0.42, sy * (d / 2 + 0.004), 0.03], [sy * w * 0.42, sy * (d / 2 + 0.004), 0.016 + h - 0.016], [-sy * w * 0.42, sy * (d / 2 + 0.004), 0.016 + h - 0.016], { c: 'seam', tint: '#7f868d', uv: { rot: 90, scale: 0.3 } });
    for (let i = 0; i < fans; i++) {
      const x = (i - (fans - 1) / 2) * (w / fans), r = Math.min(d, w / fans) * 0.36;
      m.cyl(r, 0.006, { c: 'metalDark', sides: 12, at: [x, 0, 0.016 + h - 0.001] });
      m.cyl(r * 0.28, 0.004, { c: 'metalMid', sides: 6, at: [x, 0, 0.016 + h + 0.005], capBottom: false });
    }
  });
}

/** A mushroom roof vent: a stub and a domed cowl. */
export function roofVent(m, { at = [0, 0, 0], r = 0.022, h = 0.045, c = 'metalLight' }) {
  m.group({ at }, () => {
    m.cyl(r * 0.6, h, { c: 'metalMid', sides: 8, capTop: false });
    m.lathe([[r, h - 0.004], [r, h + 0.002], [r * 0.6, h + r * 0.45], [0, h + r * 0.55]], { c, sides: 10, smooth: 'all' });
  });
}

/** A rooflight: a low glazed pyramid on an upstand kerb. */
export function rooflight(m, { at = [0, 0, 0], w = 0.14, d = 0.14, h = 0.035, glass = GLASS_SHOP, frame = 'metalWhite' }) {
  m.group({ at }, () => {
    m.box(w, d, 0.018, { c: frame, open: 'b' });
    const a = w / 2 - 0.008, b = d / 2 - 0.008, r = Math.max(0, (w - d) / 2), top = 0.018 + h;
    const P = [[-a, -b, 0.016], [a, -b, 0.016], [a, b, 0.016], [-a, b, 0.016]], A = [-r, 0, top], B = [r, 0, top];
    const o = { ...glass, g: [0.4, 1] };
    m.poly([P[0], P[1], B, A], o);
    m.poly([P[1], P[2], B], o);
    m.poly([P[2], P[3], A, B], o);
    m.poly([P[3], P[0], A], o);
  });
}

/** A bistro table: a round top on a pedestal with a spreading foot. */
export function bistroTable(m, { at = [0, 0, 0], r = 0.042, h = 0.092, top = 'metalLight', leg = 'metalDark' }) {
  m.group({ at }, () => {
    m.lathe([[r * 0.55, 0], [r * 0.5, 0.005], [0.006, 0.012], [0.006, h - 0.008]], { c: leg, sides: 8, capTop: false });
    m.cyl(r, 0.006, { c: top, sides: 14, at: [0, 0, h - 0.006] });
  });
}

/** A café chair facing −y: a seat, a back on two posts and four slim legs. */
export function chair(m, { at = [0, 0, 0], rz = 0, c = 'metalRed', leg = 'metalLight', tint = undefined }) {
  m.group({ at, rz }, () => {
    // The legs stand well inside the seat's edges, and the back posts stop in the foot of the backrest.
    const s = 0.022, lx = 0.019, zs = 0.055;
    for (const sx of [-1, 1]) m.rod([sx * lx, -lx, 0], [sx * lx * 0.9, -lx * 0.9, zs], 0.0028, { c: leg, sides: 3 });
    for (const sx of [-1, 1]) m.rod([sx * lx, s, 0], [sx * lx * 0.9, s * 1.05, 0.083], 0.0028, { c: leg, sides: 3 });
    m.box(0.05, 0.056, 0.006, { c, tint, at: [0, 0.003, zs] });
    m.box(0.05, 0.005, 0.03, { c, tint, at: [0, s * 1.08, 0.08] });
  });
}

/**
 * A parasol: a pole in a weighted base and an eight-panel canvas canopy with a valance. tints: one or two cloth
 * colours. from: the height its pole starts at, with no base, when it stands in the middle of a table.
 * The canopy is one skin of cloth, seen from both sides.
 */
export function parasol(m, { at = [0, 0, 0], r = 0.16, h = 0.3, drop = 0.045, tints = ['#b9433a', '#efe6d2'], n = 8, pole = 'woodLight', phase = 0, from = 0 }) {
  m.group({ at }, () => {
    m.cyl(0.004, h + 0.008 - from, { c: pole, sides: 5, at: [0, 0, from] });
    if (!from) m.cyl(0.028, 0.012, { c: 'concreteDark', sides: 8 });
    const zr = h - drop, val = 0.014;
    const R = (i) => {
      const a = ((i + phase) / n) * TAU;
      return [r * Math.cos(a), r * Math.sin(a)];
    };
    for (let i = 0; i < n; i++) {
      const [x0, y0] = R(i), [x1, y1] = R(i + 1), tint = tints[i % tints.length];
      m.tri([x0, y0, zr], [x1, y1, zr], [0, 0, h], { c: 'fabric', tint, g: [0.7, 1] });
      m.quad([x0, y0, zr - val], [x1, y1, zr - val], [x1, y1, zr], [x0, y0, zr], { c: 'fabric', tint, g: [0.6, 0.9] });
    }
    m.cyl(0.006, 0.01, { c: pole, sides: 5, at: [0, 0, h] });
  });
}

/** A pavement A-board, one face to −y: a framed panel with a word and chalk lines. */
export function aBoard(m, { at = [0, 0, 0], rz = 0, w = 0.07, h = 0.115, c = 'woodDark', face = 'trimDark', word = null, ink = 'chalk', th = 0.016, lines = 3, head = null }) {
  m.group({ at, rz }, () => {
    for (const s of [1, -1]) {
      m.group({ at: [0, -s * 0.024, 0], rx: -12, rz: s === 1 ? 0 : 180 }, () => {
        m.box(w, 0.006, h, { c, at: [0, 0.003, 0], open: 'b' });
        // The face lies in the plane of the board, which finish cuts out under it; the writing stands 0.004 off it.
        m.panel(w - 0.012, h - 0.022, { c: face, at: [0, 0, 0.014] });
        if (head) m.panel(w - 0.012, 0.018, { c: head, at: [0, -0.004, h - 0.026] });
        if (word && s === 1) text(m, word, { h: th, c: ink, at: [0, 0, h - (head ? 0.05 : 0.036)] });
        const z0 = 0.024;
        for (let i = 0; i < lines; i++) m.panel((w - 0.026) * (i % 2 ? 0.7 : 1), 0.004, { c: ink, at: [i % 2 ? -(w - 0.026) * 0.15 : 0, -0.004, z0 + i * 0.013], g: 0.6 });
      });
    }
  });
}

/** A bollard. */
export function bollard(m, { at = [0, 0, 0], h = 0.115, r = 0.0085, c = 'metalLight', band = 'paintYellow' }) {
  m.group({ at }, () => {
    m.cyl(r, h, { c, sides: 8, bevel: 0.003 });
    if (band) m.cyl(r + 0.0045, 0.012, { c: band, sides: 8, at: [0, 0, h * 0.72], capTop: false, capBottom: false });
  });
}

/** A planter trough with shrubs: body { c, tint }, plants = [{ cell, r, light, dark }]. */
export function planter(m, { at = [0, 0, 0], rz = 0, w = 0.16, d = 0.055, h = 0.05, body = { c: 'concrete', tint: '#bdb7aa' }, plants = [{}, {}], seed = 1 }) {
  m.group({ at, rz }, () => {
    m.box(w, d, h, { ...body, open: 'b' });
    m.decal(w - 0.014, d - 0.014, { c: 'soil', tint: '#7a5f4a', at: [0, 0, h] });
    plants.forEach((p, i) => {
      const r = p.r || d * 0.62;
      leafMass(m, { at: [-w / 2 + (w * (i + 0.5)) / plants.length, 0, h + r * 0.7], r: [r * 1.15, r, r * 0.9], cards: p.cards || 7, cell: p.cell === undefined ? 0 : p.cell, size: r * 1.5, seed: seed + i * 3, detail: 0, light: p.light || '#eef3cf', dark: p.dark || '#7d9a66' });
    });
  });
}

/** A wall-mounted meter cabinet or vent grille on a wall frame. */
export function wallBox(m, x, z, w, h, { c = 'metalWhite', out = 0.008, louvres = 0 } = {}) {
  m.box(w, out, h, { c, at: [x, -out / 2, z] });
  for (let i = 0; i < louvres; i++) m.panel(w * 0.76, (h * 0.5) / louvres, { c: 'metalDark', at: [x, -out - 0.004, z + h * (0.12 + (0.8 * i) / louvres)], g: [0.9, 0.3] });
}

/**
 * A ring doughnut about z, centred on the origin: R ring radius, r tube radius. t0..t1 (degrees) is the part
 * of the tube's section that is built, 0 = the outer equator, 90 = the top; edge0 / edge1 (i → degrees) make
 * that boundary wavy (icing running down). sink pulls an open edge into the body it lies on.
 */
export function torus(m, R, r, { seg = 24, tube = 10, t0 = 0, t1 = 360, edge0 = null, edge1 = null, squash = 1, sink = 0, ...o }) {
  const closed = !edge0 && !edge1 && Math.abs(t1 - t0 - 360) < 1e-6;
  return m._prim(o, (emit) => {
    const P = (i, k) => {
      const a = t0 + (edge0 ? edge0(i % seg) : 0), b = t1 + (edge1 ? edge1(i % seg) : 0);
      const ph = (i / seg) * TAU, t = ((a + (b - a) * ((closed ? k % tube : k) / tube)) * Math.PI) / 180;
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
export function torusPoint(R, r, ph, t, squash = 1) {
  const a = (ph * Math.PI) / 180, b = (t * Math.PI) / 180;
  const q = R + r * Math.cos(b);
  return [
    [q * Math.cos(a), q * Math.sin(a), r * Math.sin(b) * squash],
    [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)],
    [-Math.sin(a), Math.cos(a), 0],
    [-Math.sin(b) * Math.cos(a), -Math.sin(b) * Math.sin(a), Math.cos(b)],
  ];
}

/** A rectangle outline w × d centred on the origin with rounded corners; r: one radius or [sw, se, ne, nw]. */
export function roundRect(w, d, r, n = 6) {
  const rr = typeof r === 'number' ? [r, r, r, r] : r;
  const pts = [];
  [[-1, -1, 180], [1, -1, 270], [1, 1, 0], [-1, 1, 90]].forEach(([sx, sy, a0], i) => {
    const q = rr[i];
    if (q < 1e-6) {
      pts.push({ p: [(sx * w) / 2, (sy * d) / 2], nrm: null, corner: i });
      return;
    }
    const cx = sx * (w / 2 - q), cy = sy * (d / 2 - q);
    for (let k = 0; k <= n; k++) {
      const a = ((a0 + (90 * k) / n) * Math.PI) / 180;
      pts.push({ p: [cx + q * Math.cos(a), cy + q * Math.sin(a)], nrm: [Math.cos(a), Math.sin(a)], corner: i });
    }
  });
  return pts;
}

/**
 * The walls of a rounded rectangle (see roundRect) between z0 and z1, textured round the girth: the flat
 * sides stay crisp and the corner arcs are shaded round. arcs: build only these corners (0 = sw, 1 = se,
 * 2 = ne, 3 = nw); flats: false leaves the straight runs out; inward: seen from inside.
 */
export function roundWalls(m, w, d, r, z0, z1, { n = 6, inward = false, arcs = null, flats = true, ...o }) {
  const ring = roundRect(w, d, r, n);
  return m._prim(o, (emit) => {
    let run = 0;
    for (let i = 0; i < ring.length; i++) {
      const A = ring[i], B = ring[(i + 1) % ring.length];
      const len = Math.hypot(B.p[0] - A.p[0], B.p[1] - A.p[1]);
      const onArc = A.corner === B.corner && A.nrm;
      const nf = [(B.p[1] - A.p[1]) / (len || 1), -(B.p[0] - A.p[0]) / (len || 1)];
      const na = onArc ? A.nrm : nf, nb = onArc ? B.nrm : nf;
      if (len > 1e-7 && (onArc ? !arcs || arcs.includes(A.corner) : flats)) {
        const s = inward ? -1 : 1;
        const pts = [[A.p[0], A.p[1], z0], [B.p[0], B.p[1], z0], [B.p[0], B.p[1], z1], [A.p[0], A.p[1], z1]];
        const nr = [na, nb, nb, na].map((q) => [s * q[0], s * q[1], 0]);
        const uv = [[run, z0], [run + len, z0], [run + len, z1], [run, z1]];
        if (inward) {
          pts.reverse();
          nr.reverse();
          uv.reverse();
        }
        emit(pts, nr, uv);
      }
      run += len;
    }
  });
}

/** A flat cap or ring at height z over a rounded rectangle; inset > 0 makes it a ring that wide (a coping). */
export function roundCap(m, w, d, r, z, { n = 6, inset = 0, ...o }) {
  const rr = typeof r === 'number' ? [r, r, r, r] : r;
  const A = roundRect(w, d, rr, n).map((q) => q.p);
  if (!inset) return m.extrude(A, 0.001, { ...o, at: [0, 0, z - 0.001], walls: false, capBottom: false });
  const B = roundRect(w - 2 * inset, d - 2 * inset, rr.map((q) => (q > inset ? q - inset : 0)), n).map((q) => q.p);
  return m._prim(o, (emit) => {
    for (let i = 0; i < A.length; i++) {
      const j = (i + 1) % A.length;
      emit([[...A[i], z], [...A[j], z], [...B[j], z], [...B[i], z]]);
    }
  });
}
