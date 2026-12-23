import { Mesh } from 'kit/mesh.js';
import { roof, chimney } from 'kit/real.js';
import { leafMass } from 'kit/flora.js';
import { block, keepWhole, dormer, lantern, dpipe, pad, shrub, hedge, conifer, bin, post, GROUND } from 'models/homes/_b.js';

const SLATE = '#5d626c', STONE = { c: 'concrete', tint: '#d8cfba' }, P = 0.045;
const HEAD = { ...STONE, h: 0.026 };

function suburbanD() {
  const m = new Mesh();
  const brick = { c: 'brickDark' };
  const W = 0.82, D = 0.8, H = 0.72, RISE = 0.3, MX = -0.47, MY = 0.2, UP = 0.47;
  const w1 = { z: 0.11, w: 0.14, h: 0.17, head: HEAD, sill: STONE }, w2 = { z: UP, w: 0.14, h: 0.17, head: HEAD, sill: STONE };
  const FY = MY - D / 2;

  // Main block: dark brick on a stone plinth, a stone band at the first floor, a hipped slate roof.
  m.box(W + 0.024, D + 0.024, P, { c: 'stone', at: [MX, MY, 0], open: 'b' });
  m.box(W + 0.012, D + 0.012, 0.018, { ...STONE, at: [MX, MY, P + 0.345], g: 1 });
  block(m, {
    w: W, d: D, h: H, at: [MX, MY, P], mat: brick,
    sides: {
      s: [
        { t: 'door', x: 0.17, z: 0, w: 0.115, h: 0.265, c: 'doorYellow', light: 0, head: HEAD },
        { x: -0.2, z: 0.1, w: 0.22, h: 0.18, bars: [2, 1], cell: 0, head: HEAD, sill: STONE },
        { ...w2, x: -0.2, cell: 3 }, { ...w2, x: 0.17, cell: 1 },
      ],
      w: [
        { ...w1, x: -0.2, cell: 2 }, { ...w2, x: -0.2, cell: 0 }, { ...w2, x: 0.2, cell: 3 },
        { fn: () => { dpipe(m, 0.38, 0, H - 0.042, 0.056, 'metalBlack'); leafMass(m, { at: [0.2, -0.012, 0.19], r: [0.14, 0.008, 0.2], cards: 15, cell: 0, size: 0.07, seed: 4, inner: false, dark: '#5f7d58', light: '#cfe0b0' }); } },
      ],
      n: [
        { t: 'french', x: 0.14, z: 0, w: 0.2, h: 0.265, cell: 3, head: HEAD },
        { x: -0.2, z: 0.14, w: 0.16, h: 0.14, cell: 2, bars: [1, 0], head: HEAD, sill: STONE },
        { ...w2, x: -0.2, cell: 1 }, { ...w2, x: 0.17, cell: 0 },
        { fn: () => dpipe(m, -0.38, 0, H - 0.042, 0.056, 'metalBlack') },
      ],
      e: [{ ...w2, x: 0.2, cell: 1 }],
    },
  });
  roof(m, { type: 'hip', w: W, d: D, rise: RISE, c: 'slate', tint: SLATE, at: [MX, MY, P + H], over: 0.05, trim: 'trimCream', gutter: 'metalBlack' });
  dormer(m, { at: [MX - 0.02, FY + 0.13, P + H + 0.075], w: 0.14, h: 0.105, d: 0.2, rise: 0.05, mat: { c: 'siding', tint: '#e6dcc4' }, tint: SLATE, cheek: { c: 'slate', tint: SLATE }, trim: 'trimCream', frame: 'trimCream' });
  chimney(m, { w: 0.08, d: 0.1, h: P + H + RISE + 0.1, c: 'brickDark', at: [MX - 0.2, MY + 0.1, 0], pots: 2 });
  // Weathervane on the ridge.
  m.rod([MX, MY, P + H + RISE], [MX, MY, P + H + RISE + 0.1], 0.003, { c: 'metalBlack', sides: 4 });
  m.box(0.05, 0.003, 0.003, { c: 'metalBlack', at: [MX, MY, P + H + RISE + 0.07] });
  m.tri([MX - 0.03, MY, P + H + RISE + 0.085], [MX + 0.03, MY, P + H + RISE + 0.085], [MX + 0.015, MY, P + H + RISE + 0.105], { c: 'metalBlack' });
  m.tri([MX + 0.03, MY, P + H + RISE + 0.085], [MX - 0.03, MY, P + H + RISE + 0.085], [MX + 0.015, MY, P + H + RISE + 0.105], { c: 'metalBlack' });

  // Gabled porch on brick piers with stone caps, a lantern hung under its ridge.
  const PX = MX + 0.17, PD = 0.18;
  m.box(0.32, PD + 0.02, 0.036, { c: 'concrete', tint: '#c9c2b2', at: [PX, FY - PD / 2 - 0.01, 0], open: 'b' });
  for (const s of [-1, 1]) {
    m.box(0.05, 0.05, 0.125, { c: 'brickDark', at: [PX + s * 0.125, FY - PD + 0.025, 0.03], open: 'b' });
    m.box(0.062, 0.062, 0.012, { ...STONE, at: [PX + s * 0.125, FY - PD + 0.025, 0.155] });
    post(m, PX + s * 0.125, FY - PD + 0.025, 0.167, P + 0.29, { c: 'trimCream', w: 0.02 });
  }
  m.box(0.29, 0.016, 0.02, { c: 'trimCream', at: [PX, FY - PD + 0.025, P + 0.29] });
  roof(m, { type: 'gable', w: 0.28, d: PD, rise: 0.095, c: 'slate', tint: SLATE, at: [PX, FY - PD / 2, P + 0.31], over: 0.025, overEnd: 0.02, trim: 'trimCream', gutter: null });
  m.tri([PX - 0.14, FY - PD + 0.004, P + 0.31], [PX + 0.14, FY - PD + 0.004, P + 0.31], [PX, FY - PD + 0.004, P + 0.405], { c: 'siding', tint: '#e6dcc4' });
  m.box(0.014, 0.014, 0.022, { c: 'lampGlass', at: [PX, FY - PD + 0.06, P + 0.265] });
  m.rod([PX, FY - PD + 0.06, P + 0.287], [PX, FY - PD + 0.06, P + 0.33], 0.002, { c: 'metalBlack', sides: 3 });

  // Double garage, set back, its hipped roof running into the house wall.
  const GW = 0.74, GD = 0.66, GH = 0.335, GX = MX + W / 2 + GW / 2, GY = FY + 0.06 + GD / 2;
  m.box(GW, GD - 0.02, P, { c: 'stone', at: [GX + 0.012, GY + 0.022, 0], open: 'b' });
  const G0 = GROUND;
  block(m, {
    w: GW, d: GD, h: G0 + GH, at: [GX, GY, 0], mat: brick, skip: 'w',
    sides: {
      s: [
        { t: 'garage', x: 0, z: G0, w: 0.58, h: 0.27, tint: '#f1e8d6', frame: 'trimCream', lights: 6, head: HEAD },
        { fn: () => { lantern(m, -0.33, G0 + 0.2); lantern(m, 0.33, G0 + 0.2); } },
      ],
      e: [{ x: -0.08, z: G0 + 0.13, w: 0.14, h: 0.13, cell: 1, bars: [1, 1], head: HEAD, sill: STONE }, { fn: () => dpipe(m, 0.3, 0, G0 + GH - 0.034, 0.052, 'metalBlack') }],
      n: [{ t: 'door', x: -0.2, z: P, w: 0.105, h: 0.255, c: 'doorBlack', light: null, head: HEAD }],
    },
  });
  roof(m, { type: 'hip', w: GW + 0.7, d: GD, rise: 0.2, c: 'slate', tint: SLATE, at: [GX - 0.35, GY, GROUND + GH], over: 0.045, trim: 'trimCream', gutter: 'metalBlack' });

  // Front: an asphalt drive edged in setts, a paved path, clipped hedges and two cones in pots.
  const DY = GY - GD / 2;
  pad(m, GX - 0.31, -1, GX + 0.31, DY + 0.03, { c: 'asphalt', tint: '#5d6068' });
  pad(m, GX - 0.35, -1, GX - 0.31, DY - 0.02, { c: 'cobble', tint: '#bdb6a8', uv: { scale: 0.5 } }, 0.004);
  pad(m, PX - 0.07, -1, PX + 0.07, FY - PD - 0.01, { c: 'paving', tint: '#cfc6b3', uv: { scale: 0.5 } }, 0.002);
  hedge(m, [-0.9, -0.92], [PX - 0.12, -0.92], { h: 0.11, seed: 2 });
  for (const s of [-1, 1]) {
    m.cyl(0.03, 0.045, { c: 'terracottaPot', sides: 6, r2: 0.036, at: [PX + s * 0.13, FY - PD - 0.07, GROUND - 0.005] });
    conifer(m, PX + s * 0.13, FY - PD - 0.07, 0.2, { seed: 3 + s, r: 0.04 });
  }
  pad(m, MX - W / 2 + 0.02, FY - 0.13, MX - 0.08, FY - 0.02, { c: 'soil', tint: '#7d5f48' }, -0.004);
  for (const [x, r, cell, seed] of [[-0.82, 0.05, 0, 1], [-0.7, 0.056, 3, 2], [-0.58, 0.048, 1, 3]]) shrub(m, x, FY - 0.075, r, { cell, seed, dark: '#6f8f62' });
  bin(m, GX + GW / 2 + 0.07, GY - 0.05, 'metalDark', -90);
  bin(m, GX + GW / 2 + 0.07, GY + 0.06, 'metalGreen', -90);

  // Back: a greenhouse on a brick base, a log store against the garage, a bench on a small terrace.
  greenhouse(m, 0.42, 0.76);
  m.group({ at: [GX - 0.23, GY + GD / 2 + 0.045, GROUND - 0.005] }, () => {
    m.box(0.2, 0.07, 0.11, { c: 'bark', tint: '#c9b79d', uv: { scale: 0.3 }, open: 'b' });
    m.quad([-0.11, -0.045, 0.125], [0.11, -0.045, 0.125], [0.11, 0.045, 0.14], [-0.11, 0.045, 0.14], { c: 'shingle', tint: '#5a5550' });
    for (const s of [-1, 1]) post(m, s * 0.098, 0.036, 0, 0.133, { c: 'woodDark', w: 0.012 });
  });
  pad(m, MX - 0.3, MY + D / 2, MX + 0.36, 0.93, { c: 'paving', tint: '#c4bcab' }, 0.001);
  m.group({ at: [MX - 0.12, 0.86, GROUND] }, () => {
    m.box(0.17, 0.045, 0.008, { c: 'woodMid', at: [0, 0, 0.048] });
    m.box(0.17, 0.008, 0.05, { c: 'woodMid', at: [0, 0.022, 0.06] });
    for (const s of [-1, 1]) m.box(0.01, 0.045, 0.048, { c: 'metalBlack', at: [s * 0.075, 0, 0], open: 'b' });
  });
  shrub(m, -0.86, 0.84, 0.08, { cell: 3, seed: 8, cards: 11, dark: '#6f8f62' });
  return keepWhole(m);
}

/** A glazed greenhouse 0.44 × 0.3 on a dark-brick dwarf wall, ridge along x, door on the west end. */
function greenhouse(m, x, y) {
  const w = 0.44, d = 0.3, base = 0.06, eave = 0.2, ridge = 0.295, glass = { c: 'glassShop', tint: '#c3d0d2', g: [0, 0.6] }, bar = 'trimWhite';
  m.group({ at: [x, y, 0] }, () => {
    m.box(w, d, base, { c: 'brickDark', open: 'b' });
    m.box(w - 0.012, d - 0.012, eave - base, { ...glass, at: [0, 0, base], open: 'b' });
    for (const s of [-1, 1]) {
      const q = (px, py, pz) => [px, s * py, pz];
      const slope = [q(-w / 2 + 0.006, -d / 2 + 0.006, eave), q(w / 2 - 0.006, -d / 2 + 0.006, eave), q(w / 2 - 0.006, 0, ridge), q(-w / 2 + 0.006, 0, ridge)];
      m.poly(s > 0 ? slope : slope.slice().reverse(), { ...glass, g: [0.3, 0.8] });
      const end = [[s * (w / 2 - 0.006), -d / 2 + 0.006, eave], [s * (w / 2 - 0.006), d / 2 - 0.006, eave], [s * (w / 2 - 0.006), 0, ridge]];
      m.poly(s > 0 ? end : end.slice().reverse(), glass);
      m.bar([-w / 2, s * d / 2, eave], [w / 2, s * d / 2, eave], 0.012, { c: bar });
      // Glazing bars straddle the glass, 0.004 proud on either side of it.
      for (let i = 0; i <= 4; i++) {
        const px = -w / 2 + 0.006 + (i / 4) * (w - 0.012);
        m.bar([px, s * (d / 2 - 0.006), base], [px, s * (d / 2 - 0.006), eave], 0.008, { c: bar });
        m.bar([px, s * (d / 2 - 0.006), eave], [px, 0, ridge], 0.008, { c: bar });
      }
    }
    m.bar([-w / 2, 0, ridge + 0.003], [w / 2, 0, ridge + 0.003], 0.012, { c: bar });
    m.frame(0.085, 0.19, 0.008, 0.005, { c: bar, at: [-w / 2 + 0.001, 0, 0.012], rz: -90 });
  });
}

export const models = [
  {
    id: 'garage-house-u',
    title: 'Suburban D',
    category: 'homes',
    replaces: ['garage-house-u'],
    footprint: [4, 4],
    order: 53,
    notes: 'A dark-brick house with a stone plinth, band and lintels under hipped slate roofs: a gabled porch on brick piers with a hanging lantern, a dormer, a tall stack and a weathervane, ivy on the side wall, and a set-back double garage. Asphalt drive edged in setts, paved path, clipped hedges and potted cones in front; a greenhouse, a log store and a bench on a terrace behind.',
    build: suburbanD,
  },
];
