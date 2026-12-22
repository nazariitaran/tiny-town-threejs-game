import { Mesh } from 'kit/mesh.js';
import { pixelText } from 'kit/arch.js';
import { body, garageDoor, slabs, bin, bike, winLite as win, doorB, bloom } from 'models/homes/_b.js';

function suburbanB() {
  const m = new Mesh();
  const P = 0.045, S = 0.47, WALL = 'wallGrey', DARK = 'trimDark';
  const AW = 0.9, AD = 0.92, AX = 0.36, AY = 0.2, JUT = 0.1, RISE = 0.4;
  const GW = 0.8, GD = 0.78, GX = AX - AW / 2 - GW / 2 + 0.02, GY = 0.01, GH = 0.45;
  const UD = AD + JUT, UY = -JUT / 2, ZT = P + 2 * S;

  // Two-storey block: the upper floor juts out over the entrance under a mono-pitch roof.
  m.group({ at: [AX, AY, 0] }, () => {
    body(m, { w: AW, d: AD, h: S, c: WALL, P, base: 'concreteDark' });
    m.box(AW + 0.024, UD + 0.012, S, { c: WALL, at: [0, UY, P + S], open: 'b', gz: [P + S, ZT + RISE] });
    m.box(AW + 0.03, UD + 0.018, 0.022, { c: 'trimWhite', at: [0, UY, P + S - 0.004], open: 'b' });
    m.sweep([[-AW / 2 - 0.012, 0], [AW / 2 + 0.012, 0], [AW / 2 + 0.012, RISE]], UD + 0.012, { c: WALL, at: [0, UY, ZT], gz: [P + S, ZT + RISE] });

    // Roof: a white slab, navy standing-seam sheet, two solar panels and a flue.
    const over = 0.08, run = AW + 0.024 + 2 * over, ang = Math.atan(RISE / (AW + 0.024)), len = run / Math.cos(ang);
    m.group({ at: [0, UY, ZT + RISE / 2 + 0.036], ry: (-ang * 180) / Math.PI }, () => {
      const RD = UD + 0.15;
      m.box(len, RD, 0.045, { c: 'trimWhite', at: [0, 0, -0.045] });
      m.box(len - 0.04, RD - 0.04, 0.014, { c: 'roofNavy', g: [0.5, 1] });
      for (let i = 0; i < 6; i++) m.box(len - 0.04, 0.014, 0.012, { c: 'roofNavy', at: [0, -RD / 2 + 0.03 + (i * (RD - 0.06)) / 5, 0.014], open: 'b', g: [0.2, 0.7] });
      for (const y of [-0.27, 0.06]) {
        m.box(0.36, 0.3, 0.012, { c: 'metalLight', at: [0.2, y, 0.022], open: 'b' });
        m.box(0.33, 0.27, 0.006, { c: 'glassDark', at: [0.2, y, 0.034], open: 'b', g: [0.3, 1] });
      }
      m.cyl(0.026, 0.11, { c: 'metalMid', sides: 7, at: [-0.26, 0.36, 0.014], ry: (ang * 180) / Math.PI });
    });

    m.side('s', AW, AD, () => {
      // Timber-clad entrance under the overhang.
      const planks = 7, pw = 0.5 / planks;
      for (let i = 0; i < planks; i++) m.panel(pw, S - 0.01, { c: 'wallTimber', at: [-0.45 + pw * (i + 0.5), -0.006, P], g: i % 2 ? [0.05, 0.75] : [0.3, 1] });
      m.group({ at: [0, -0.008, 0] }, () => {
        doorB(m, -0.24, P + 0.012, 0.17, 0.32, { c: 'doorOrange', frame: DARK, knob: 'chrome', panels: 1 });
      });
      m.box(0.5, 0.2, P + 0.014, { c: 'concrete', at: [-0.2, -0.1, 0], open: 'b' });
      m.box(0.028, 0.028, P + S - 0.02, { c: 'metalDark', at: [-0.42, -JUT + 0.02, 0.02], open: 'b' });
      m.box(0.03, 0.012, 0.07, { c: 'lampGlass', at: [-0.08, -0.012, P + 0.24] });
    });

    // The big corner window, glass meeting glass at the corner.
    const CW = 0.42, z0 = P + 0.05, CH = 0.34;
    m.box(CW, CW, CH, { c: 'glassHome', at: [AW / 2 - CW / 2 + 0.006, -AD / 2 + CW / 2 - 0.006, z0], open: 'bt' });
    for (const z of [z0 - 0.022, z0 + CH - 0.004]) m.box(CW + 0.03, CW + 0.03, 0.026, { c: DARK, at: [AW / 2 - CW / 2, -AD / 2 + CW / 2, z] });
    m.box(0.024, 0.03, CH, { c: DARK, at: [AW / 2 - CW + 0.012, -AD / 2, z0], open: 'bt' });
    m.box(0.016, 0.02, CH, { c: DARK, at: [AW / 2 - CW / 2, -AD / 2 - 0.004, z0], open: 'bt' });
    m.box(0.03, 0.024, CH, { c: DARK, at: [AW / 2, -AD / 2 + CW - 0.012, z0], open: 'bt' });
    m.box(0.02, 0.016, CH, { c: DARK, at: [AW / 2 + 0.004, -AD / 2 + CW / 2, z0], open: 'bt' });

    // Upper floor: a ribbon window to the street and a clerestory under the roof slope, front and back.
    const H = (x) => (RISE * (x + AW / 2 + 0.012)) / (AW + 0.024);
    const clerestory = (x0, x1, top) => {
      const zb = ZT + 0.035, y = -0.004;
      const a = [x0, y, zb], b = [x1, y, zb], c = [x1, y, ZT + top(x1) - 0.055], d = [x0, y, ZT + top(x0) - 0.055];
      m.quad(a, b, c, d, { c: 'glassHome' });
      for (const [p, q] of [[a, b], [b, c], [d, c], [a, d]]) m.bar([p[0], -0.008, p[2]], [q[0], -0.008, q[2]], 0.016, { c: DARK });
    };
    m.side('s', AW + 0.024, UD + 0.012 - 2 * UY, () => {
      win(m, 0.06, P + S + 0.15, 0.62, 0.2, { frame: DARK, mull: [3, 0], sill: null });
      clerestory(-0.02, 0.39, H);
    });
    m.side('e', AW + 0.024, AD, () => {
      for (const x of [-0.2, 0.02]) win(m, x, P + S + 0.09, 0.12, 0.3, { frame: DARK, mull: [0, 1], sill: null });
      win(m, 0.28, P + 0.2, 0.2, 0.17, { frame: DARK, mull: [1, 0], sill: null });
      win(m, 0.3, P + S + 0.19, 0.2, 0.17, { frame: DARK, mull: [1, 0], sill: null });
    });
    m.side('n', AW, AD, () => {
      // sliding doors to the deck
      win(m, -0.12, P + 0.012, 0.46, 0.34, { frame: DARK, mull: [1, 0], sill: null });
      win(m, 0.3, P + 0.2, 0.16, 0.16, { frame: DARK, mull: [0, 0], sill: null });
    });
    m.side('n', AW + 0.024, AD + 0.012, () => {
      for (const x of [-0.2, 0.2]) win(m, x, P + S + 0.14, 0.2, 0.22, { frame: DARK, mull: [1, 0], sill: null });
      clerestory(-0.39, 0.02, (x) => H(-x));
    });
    m.side('w', AW + 0.024, AD, () => {
      win(m, -0.25, P + S + 0.2, 0.26, 0.16, { frame: DARK, mull: [1, 0], sill: null });
    });
  });

  // Garage: a flat box with a slatted door and a planted roof inside a white coping.
  m.group({ at: [GX, GY, 0] }, () => {
    body(m, { w: GW, d: GD, h: GH, c: WALL, P, base: 'concreteDark', notch: { x: -0.06, w: 0.5 } });
    m.box(GW + 0.03, GD + 0.03, 0.04, { c: 'trimWhite', at: [0, 0, P + GH - 0.012] });
    m.box(GW - 0.06, GD - 0.06, 0.012, { c: 'moss', at: [0, 0, P + GH + 0.022], open: 'b', g: [0.5, 1] });
    const tufts = [[-0.25, -0.2, 'leafOlive'], [0.1, -0.24, 'leafLime'], [-0.05, 0.22, 'leafOlive'], [-0.28, 0.12, 'flowerYellow'], [0.24, 0.02, 'leafLime'], [0.2, 0.26, 'flowerPurple']];
    for (const [x, y, c] of tufts) bloom(m, [x, y, P + GH + 0.04], 0.035, c, 5);
    m.box(0.2, 0.2, 0.03, { c: 'trimWhite', at: [-0.04, -0.02, P + GH + 0.03], open: 'b' });
    m.box(0.16, 0.16, 0.016, { c: 'glassHome', at: [-0.04, -0.02, P + GH + 0.055], open: 'b' });
    m.side('s', GW, GD, () => {
      garageDoor(m, -0.06, 0.028, 0.45, 0.3, { c: 'woodLight', frame: DARK, slats: 7, handle: null });
      m.box(0.03, 0.012, 0.07, { c: 'lampGlass', at: [0.29, -0.012, P + 0.16] });
      pixelText(m, '24', { px: 0.013, c: DARK, at: [0.29, 0, P + 0.29] });
    });
    m.side('w', GW, GD, () => {
      win(m, 0, P + 0.24, 0.36, 0.11, { frame: DARK, mull: [2, 0], sill: null });
    });
    m.side('n', GW, GD, () => {
      doorB(m, 0, P + 0.012, 0.15, 0.3, { c: 'doorBlack', frame: DARK, knob: 'chrome', light: null, panels: 1, step: 'concrete', stepH: 0.05 });
      // heat pump
      m.box(0.2, 0.09, 0.15, { c: 'metalWhite', at: [0.26, -0.05, 0.02], open: 'b' });
      m.cyl(0.05, 0.006, { c: 'metalDark', sides: 8, at: [0.26, -0.095, 0.1], rx: 90, capBottom: false });
    });
  });

  // Front yard: big pavers, a stepping path, a gravel bed with clipped balls, a low wall with grasses, a bike.
  slabs(m, GX - 0.06, -0.96, GY - GD / 2 - 0.012, 0.5, { n: 3, cols: 2, gap: 0.016 });
  [[0.12, -0.9, 0.2], [0.16, -0.775, 0.22], [0.12, -0.65, 0.2], [0.15, -0.525, 0.22]].forEach(([x, y, w]) => m.box(w, 0.1, 0.03, { c: 'concrete', at: [x, y, 0], open: 'b', g: [0.5, 1] }));
  m.box(0.5, 0.17, 0.03, { c: 'gravel', at: [0.62, -0.36, 0], open: 'b', g: [0.5, 1] });
  for (const [x, r] of [[0.5, 0.062], [0.72, 0.075]]) m.sphere(r, { c: 'hedge', seg: 8, rings: 5, at: [x, -0.36, r * 0.86], s: [1, 1, 0.92] });
  m.blob(0.03, { c: 'rockLight', detail: 0, flat: true, seed: 3, at: [0.61, -0.4, 0.035], s: [1.2, 1, 0.7] });
  m.box(0.62, 0.055, 0.1, { c: 'plaster', at: [0.6, -0.92, 0], open: 'b' });
  m.box(0.64, 0.07, 0.014, { c: 'concreteDark', at: [0.6, -0.92, 0.1] });
  [0.36, 0.5, 0.66, 0.82].forEach((x, i) => m.cone(0.05, 0.17 + 0.03 * (i % 2), { c: i % 2 ? 'grassDry' : 'leafLime', sides: 5, at: [x, -0.845, 0.01] }));
  bike(m, { at: [0.52, -0.68, 0.004], rz: 12, c: 'metalRed' });

  // Back: a plank deck with a lounger and a pot, vegetable boxes and the bins behind the garage.
  for (let i = 0; i < 4; i++) m.box(0.84, 0.062, 0.045, { c: 'woodMid', at: [AX, AY + AD / 2 + 0.045 + i * 0.066, 0], open: 'b', g: i % 2 ? [0.3, 0.9] : [0.5, 1] });
  m.group({ at: [AX + 0.2, AY + AD / 2 + 0.15, 0.045] }, () => {
    m.box(0.2, 0.09, 0.03, { c: 'woodWhite', at: [0, 0, 0.012] });
    m.box(0.09, 0.09, 0.022, { c: 'fabricCream', at: [0.09, 0, 0.05], ry: -38 });
    m.box(0.14, 0.085, 0.012, { c: 'awnNavy', at: [-0.025, 0, 0.042], open: 'b' });
  });
  m.cyl(0.04, 0.06, { c: 'concreteDark', sides: 7, r2: 0.05, at: [AX - 0.3, AY + AD / 2 + 0.16, 0.045] });
  m.blob(0.055, { c: 'leafTeal', detail: 0, seed: 5, jitter: 0.2, at: [AX - 0.3, AY + AD / 2 + 0.16, 0.15] });
  for (const [y, c, f] of [[0.68, 'leaf', 'tomato'], [0.87, 'leafLight', 'flowerOrange']]) {
    m.box(0.44, 0.15, 0.06, { c: 'woodLight', at: [GX - 0.1, y, 0], open: 'b' });
    m.box(0.4, 0.11, 0.012, { c: 'soilDark', at: [GX - 0.1, y, 0.052], open: 'b' });
    for (let i = 0; i < 4; i++) bloom(m, [GX - 0.25 + i * 0.1, y, 0.085], 0.034, i === 2 ? f : c, 5);
  }
  bin(m, { at: [GX + 0.28, 0.52, 0], rz: 180, c: 'metalDark', lid: 'metalGreen' });
  bin(m, { at: [GX + 0.28, 0.64, 0], rz: 180, c: 'metalDark', lid: 'metalBlue' });
  return m;
}

export const models = [
  {
    id: 'garage-house-o',
    title: 'Suburban B',
    category: 'homes',
    replaces: ['garage-house-o'],
    footprint: [4, 4],
    order: 51,
    notes: 'Modern house in light grey render: a jutting upper floor under a navy mono-pitch roof with solar panels, a frameless corner window, a timber-clad entrance, and a flat garage with a slatted door and a planted roof. Pavers, clipped balls and a bike in front; a plank deck, vegetable boxes and bins behind.',
    build: suburbanB,
  },
];
