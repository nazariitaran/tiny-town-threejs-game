import { Mesh } from 'kit/mesh.js';
import { wall } from 'kit/real.js';
import { block, keepWhole, fill, slab, wedge, dpipe, pad, shrub, hedge, conifer, bin, GROUND } from 'models/homes/_b.js';

const GREY = '#dedcd5', CEDAR = '#b48a5e', ZINC = '#6a737d', P = 0.03;
const DARK = { frame: 'trimDark', bars: [0, 0], sill: { c: 'metalDark' } };

function suburbanB() {
  const m = new Mesh();
  const render = { c: 'plaster', tint: GREY };
  const timber = { c: 'planks', tint: CEDAR, uv: { rot: 90, scale: 0.6 } };
  const W = 0.92, D = 0.84, H1 = 0.37, MX = 0.38, MY = 0.12, JUT = 0.07, LOW = 0.31, HIGH = 0.5;
  const D2 = D + JUT, Y2 = MY - JUT / 2, Z2 = P + H1;

  // Ground floor: light grey render, a timber-clad entrance bay and a glazed corner.
  m.box(W - 0.01, D - 0.01, P, { c: 'concrete', tint: '#8f8d88', at: [MX, MY, 0], open: 'b' });
  block(m, {
    w: W, d: D, h: H1, at: [MX, MY, P], mat: render, skip: 's',
    sides: {
      e: [
        { t: 'ribbon', x: -0.282, z: 0.015, w: 0.224, h: 0.29, n: 2, cells: [0, 3], ...DARK, sill: null },
        { x: 0.2, z: 0.11, w: 0.12, h: 0.17, cell: 2, ...DARK },
        { fn: () => dpipe(m, 0.4, 0, H1 + LOW - 0.012, 0.066, 'metalDark') },
      ],
      n: [
        { t: 'ribbon', x: -0.2, z: 0.015, w: 0.32, h: 0.277, n: 2, cells: [3, 0], ...DARK, sill: null },
        { t: 'ribbon', x: 0.22, z: 0.16, w: 0.24, h: 0.1, n: 2, cells: [2, 1], ...DARK },
      ],
      w: [],
    },
  });
  m.group({ at: [MX, MY, P] }, () => {
    m.side('s', W, D, () => {
      const glass = { x: 0.128, z: 0.015, w: 0.276, h: 0.29 }, dr = { x: 0.03, z: 0, w: 0.12, h: 0.27 };
      m.group({ at: [0.19, 0, 0] }, () => {
        wall(m, 0.54, H1, [glass], render);
        fill(m, { t: 'ribbon', ...glass, n: 2, cells: [3, 0], ...DARK, sill: null });
      });
      m.group({ at: [-0.27, 0, 0] }, () => {
        wall(m, 0.38, H1, [dr], { c: 'planks', tint: CEDAR, uv: { scale: 0.5 } });
        fill(m, { t: 'door', ...dr, c: 'doorOrange', frame: 'trimDark', light: null, panels: [1, 1], handle: 'chrome' });
        m.panel(0.03, 0.2, { c: 'glassDark', at: [0.115, -0.004, 0.035] });
        m.box(0.012, 0.01, 0.05, { c: 'lampGlass', at: [-0.07, -0.005, 0.19] });
        m.box(0.045, 0.012, 0.03, { c: 'metalDark', at: [-0.13, -0.006, 0.13] });
      });
      m.box(0.34, 0.12, 0.026, { c: 'concrete', tint: '#c9c6bf', at: [-0.26, -0.06, -P], open: 'b' });
    });
  });

  // Upper floor: a cedar-clad box that juts over the entrance, under a mono-pitch zinc roof falling east.
  block(m, {
    w: W, d: D2, h: LOW, at: [MX, Y2, Z2], mat: timber,
    sides: {
      s: [
        { t: 'ribbon', x: 0.13, z: 0.1, w: 0.45, h: 0.15, n: 3, cells: [0, 1, 3], ...DARK },
        { x: -0.32, z: 0.06, w: 0.08, h: 0.21, cell: 3, ...DARK },
        { fn: () => wedge(m, W, LOW, HIGH - LOW, 0, timber) },
      ],
      e: [{ x: -0.22, z: 0.1, w: 0.12, h: 0.15, cell: 1, ...DARK }, { x: 0.2, z: 0.1, w: 0.12, h: 0.15, cell: 0, ...DARK }],
      n: [
        { x: 0.26, z: 0.1, w: 0.14, h: 0.15, cell: 3, ...DARK },
        { x: -0.16, z: 0.14, w: 0.1, h: 0.11, cell: 1, ...DARK },
        { fn: () => wedge(m, W, LOW, 0, HIGH - LOW, timber) },
      ],
      w: [{ fn: () => { wedge(m, D2, LOW, HIGH - LOW, HIGH - LOW, timber); fillStrip(m); } }],
    },
  });
  function fillStrip(mm) {
    for (const x of [-0.2, 0.0, 0.2]) mm.panel(0.17, 0.07, { c: 'window', uv: { fit: 1 }, at: [x, -0.004, 0.34] });
    mm.frame(0.6, 0.086, 0.008, 0.008, { c: 'trimDark', at: [0, 0, 0.332] });
  }
  m.box(W + 0.008, D2 + 0.008, 0.02, { c: 'metalDark', at: [MX, Y2, Z2 - 0.01] });
  const pitch = Math.atan2(HIGH - LOW, W), over = 0.06;
  m.group({ at: [MX, Y2, Z2 + (LOW + HIGH) / 2 + 0.019], ry: (pitch * 180) / Math.PI }, () => {
    const A = (W / 2 + over) / Math.cos(pitch), B = D2 / 2 + over;
    slab(m, [[-A, -B, 0], [A, -B, 0], [A, B, 0], [-A, B, 0]], { c: 'seam', tint: ZINC, uv: { rot: 90, scale: 0.6 }, th: 0.022, edge: 'metalDark', under: 'trimDark' });
    m.rod([A + 0.008, -B, -0.016], [A + 0.008, B, -0.016], 0.009, { c: 'metalDark', sides: 5 });
    // Solar array, a roof window and a flue.
    m.box(0.4, 0.44, 0.012, { c: 'metalMid', at: [-0.2, -0.16, 0] });
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) m.decal(0.122, 0.208, { c: 'glassDark', at: [-0.2 + (i - 1) * 0.13, -0.16 + (j - 0.5) * 0.216, 0.016], g: 0.2 });
    m.box(0.1, 0.14, 0.012, { c: 'metalDark', at: [0.2, 0.22, 0] });
    m.decal(0.08, 0.12, { c: 'glassDark', at: [0.2, 0.22, 0.016] });
    m.cyl(0.013, 0.09, { c: 'metalLight', sides: 8, at: [-0.34, 0.3, 0] });
    m.cyl(0.02, 0.008, { c: 'metalLight', sides: 8, at: [-0.34, 0.3, 0.09] });
  });

  // Flat-roofed garage: slatted cedar door, a planted roof inside a parapet, a roof light.
  const GW = 0.5, GD = 0.7, GH = 0.345, GX = -0.33, GY = 0.11;
  block(m, {
    w: GW, d: GD, h: GH, at: [GX, GY, 0], mat: render, skip: 'e',
    sides: {
      s: [{ t: 'garage', x: 0, z: GROUND, w: 0.32, h: 0.27, c: 'planks', tint: '#a47a50', uv: { scale: 0.35 }, sections: 7, frame: 'trimDark', handle: null }, { fn: () => { m.box(0.03, 0.012, 0.045, { c: 'metalWhite', at: [0.205, -0.006, 0.13] }); m.pipe([[0.205, -0.008, 0.13], [0.2, -0.014, 0.07], [0.215, -0.014, 0.09], [0.218, -0.01, 0.125]], 0.003, { c: 'metalBlack', sides: 3 }); } }],
      n: [{ x: -0.05, z: 0.15, w: 0.14, h: 0.1, cell: 1, ...DARK }],
      w: [{ t: 'door', x: 0.12, z: GROUND + 0.006, w: 0.105, h: 0.255, c: 'doorBlack', frame: 'trimDark', light: null, panels: [1, 1] }],
    },
  });
  m.box(GW - 0.016, GD - 0.04, 0.02, { c: 'gravel', tint: '#8f9a66', at: [GX + 0.012, GY, GH - 0.035], uv: { scale: 0.7 } });
  const ix = GX - GW / 2 + 0.03, ex = GX + GW / 2, iy = GD / 2 - 0.03, rz0 = GH - 0.015, rz1 = GH - 0.004;
  m.quad([ex, GY - iy, rz0], [ix, GY - iy, rz0], [ix, GY - iy, rz1], [ex, GY - iy, rz1], { ...render, g: 0.6 });
  m.quad([ix, GY + iy, rz0], [ex, GY + iy, rz0], [ex, GY + iy, rz1], [ix, GY + iy, rz1], { ...render, g: 0.6 });
  m.quad([ix, GY - iy, rz0], [ix, GY + iy, rz0], [ix, GY + iy, rz1], [ix, GY - iy, rz1], { ...render, g: 0.6 });
  for (const [x, y, w, d] of [[0, -GD / 2 + 0.014, GW + 0.012, 0.04], [0, GD / 2 - 0.014, GW + 0.012, 0.04], [-GW / 2 + 0.014, 0, 0.04, GD - 0.056]]) {
    m.box(w, d, 0.012, { c: 'metalDark', at: [GX + x, GY + y, GH - 0.004] });
  }
  for (const [x, y, s] of [[-0.12, -0.2, 1], [0.1, -0.05, 2], [-0.08, 0.2, 3], [0.12, 0.24, 4], [0.02, -0.25, 5]]) shrub(m, GX + x, GY + y, 0.03, { cell: s % 2 ? 1 : 3, seed: s, cards: 4, z: GH - 0.03, tall: 0.5, dark: '#8a9a68' });
  m.box(0.12, 0.16, 0.03, { c: 'metalLight', at: [GX - 0.02, GY + 0.06, GH - 0.02] });
  m.decal(0.1, 0.14, { c: 'glassDark', at: [GX - 0.02, GY + 0.06, GH + 0.014] });

  // Front: a paved drive and path, a gravel bed with clipped balls and slim firs, a bike by the door.
  pad(m, GX - 0.19, -1, GX + 0.19, GY - GD / 2 + 0.01, { c: 'paving', tint: '#b7b5ae', uv: { scale: 1.2 } });
  pad(m, 0.04, -1, 0.2, -0.4, { c: 'paving', tint: '#cfccc3', uv: { scale: 1.6 } }, 0.002);
  pad(m, 0.24, -0.62, 0.86, -0.32, { c: 'gravel', tint: '#c9c2b4' }, -0.004);
  for (const [x, y, r, s] of [[0.36, -0.5, 0.055, 1], [0.52, -0.42, 0.045, 2], [0.66, -0.52, 0.06, 3]]) shrub(m, x, y, r, { cell: 1, seed: s, cards: 8, dark: '#7f9a6c', light: '#e2edc0' });
  conifer(m, 0.8, -0.4, 0.3, { seed: 2, r: 0.045 });
  m.box(0.5, 0.09, 0.07, { c: 'metal', tint: '#8f5f3f', at: [0.6, -0.9, 0], open: 'b' });
  m.decal(0.48, 0.07, { c: 'soil', tint: '#7a5f4a', at: [0.6, -0.9, 0.074] });
  for (const [x, s] of [[0.42, 4], [0.54, 5], [0.66, 6], [0.78, 7]]) shrub(m, x, -0.9, 0.04, { cell: s % 2 ? 0 : 3, seed: s, cards: 5, z: 0.07 });
  bike(m, 0.3, -0.36, 8);

  // Back: a cedar deck with loungers, raised vegetable boxes, a heat pump and bins.
  m.box(0.62, 0.35, 0.045, { c: 'planks', tint: '#a9855f', at: [0.36, MY + D / 2 + 0.175, 0], open: 'b', uv: { scale: 0.5 } });
  for (const x of [0.2, 0.36]) {
    m.box(0.07, 0.2, 0.012, { c: 'woodLight', at: [x, 0.74, 0.075] });
    m.box(0.07, 0.075, 0.012, { c: 'woodLight', at: [x, 0.845, 0.085], rx: 35 });
    m.box(0.05, 0.16, 0.03, { c: 'metalDark', at: [x, 0.74, 0.045], g: 0.4 });
  }
  for (const y of [0.62, 0.82]) {
    m.box(0.3, 0.13, 0.055, { c: 'planks', tint: '#9a7b5a', at: [-0.42, y, 0], open: 'b', uv: { scale: 0.4 } });
    m.decal(0.28, 0.11, { c: 'soil', tint: '#6f5645', at: [-0.42, y, 0.059] });
    for (let i = 0; i < 4; i++) shrub(m, -0.52 + i * 0.068, y, 0.026, { cell: y > 0.7 ? 0 : 1, seed: i + y * 10, cards: 3, z: 0.055, light: '#dff0b8' });
  }
  m.group({ at: [MX + W / 2 + 0.03, MY + 0.3, 0] }, () => {
    m.box(0.05, 0.12, GROUND + 0.1, { c: 'metalWhite', open: 'b' });
    m.cyl(0.036, 0.004, { c: 'metalDark', sides: 10, at: [0.025, 0, GROUND + 0.05], ry: 90 });
  });
  bin(m, -0.68, 0.3, 'metalDark', 90);
  bin(m, -0.68, 0.41, 'metalBlue', 90);
  hedge(m, [-0.9, 0.5], [-0.9, 0.94], { h: 0.16, w: 0.06 });
  return keepWhole(m);
}

/** A parked bicycle about 0.21 long, standing along x. */
function bike(m, x, y, rz) {
  m.group({ at: [x, y, GROUND], rz }, () => {
    for (const wx of [-0.065, 0.065]) {
      const ring = [];
      for (let i = 0; i <= 7; i++) ring.push([wx + Math.cos((i / 7) * Math.PI * 2) * 0.04, 0, 0.042 + Math.sin((i / 7) * Math.PI * 2) * 0.04]);
      m.pipe(ring, 0.004, { c: 'tyre', sides: 3 });
    }
    const f = { c: 'metalRed', sides: 3 };
    m.rod([-0.065, 0, 0.042], [-0.02, 0, 0.1], 0.0035, f);
    m.rod([-0.02, 0, 0.1], [0.045, 0, 0.105], 0.0035, f);
    m.rod([-0.02, 0, 0.1], [0.005, 0, 0.045], 0.0035, f);
    m.rod([0.005, 0, 0.045], [0.045, 0, 0.105], 0.0035, f);
    m.rod([-0.065, 0, 0.042], [0.005, 0, 0.045], 0.003, f);
    m.rod([0.065, 0, 0.042], [0.042, 0, 0.125], 0.0035, f);
    m.box(0.012, 0.05, 0.006, { c: 'metalBlack', at: [0.042, 0, 0.125] });
    m.box(0.03, 0.014, 0.007, { c: 'metalBlack', at: [-0.024, 0, 0.108] });
  });
}

export const models = [
  {
    id: 'garage-house-o',
    title: 'Suburban B',
    category: 'homes',
    replaces: ['garage-house-o'],
    footprint: [4, 4],
    order: 51,
    notes: 'A contemporary house: light grey render below, a cedar-clad upper floor that juts over a timber entrance bay, a glazed corner, and a mono-pitch zinc roof with a solar array and a roof window. Flat-roofed garage with a slatted cedar door and a planted roof and a car charger. Paved drive and path, gravel bed with clipped balls, a corten planter and a bike in front; a cedar deck with loungers, raised vegetable boxes, a heat pump and bins behind.',
    build: suburbanB,
  },
];
