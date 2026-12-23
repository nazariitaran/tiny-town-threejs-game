import { Mesh } from 'kit/mesh.js';
import { roof, chimney } from 'kit/real.js';
import { block, keepWhole, gable, lantern, dpipe, pad, shrub, tree, post, GROUND } from 'models/homes/_b.js';

const SLATE = '#77857a', GREEN = '#7a9c82', P = 0.045;
const HEAD = { c: 'brickBuff', uv: { rot: 90 }, tint: '#e3d2b4' };

function suburbanC() {
  const m = new Mesh();
  const brick = { c: 'brickBuff' };
  const W = 1.2, D = 0.7, H = 0.72, RISE = 0.3, MX = 0.02, MY = 0.25, UP = 0.47;
  const w1 = { z: 0.11, w: 0.14, h: 0.17, head: HEAD }, w2 = { z: UP, w: 0.14, h: 0.17, head: HEAD };

  // Main block, ridge along the street.
  m.box(W + 0.02, D + 0.02, P, { c: 'brickDark', tint: '#c9b9a6', at: [MX, MY, 0], open: 'b' });
  block(m, {
    w: W, d: D, h: H, at: [MX, MY, P], mat: brick,
    sides: {
      s: [
        { t: 'door', x: -0.1, z: 0, w: 0.115, h: 0.265, c: 'doorRed', light: 0 },
        { x: -0.4, z: 0.1, w: 0.22, h: 0.18, bars: [2, 1], cell: 3, head: HEAD },
        { ...w2, x: -0.42, cell: 0 }, { ...w2, x: -0.12, cell: 1 },
        { fn: () => { lantern(m, -0.19, 0.19); dpipe(m, -0.57, 0, H - 0.047); } },
      ],
      e: [
        { ...w1, x: 0.08, cell: 2 }, { ...w2, x: 0.08, cell: 3 },
        { fn: () => m.group({ at: [0, 0, H] }, () => gable(m, D, RISE, brick, { z: 0.06, w: 0.09, h: 0.11, cell: 1, head: HEAD })) },
      ],
      n: [
        { t: 'french', x: -0.3, z: 0, w: 0.2, h: 0.265, cell: 3 },
        { t: 'door', x: 0.08, z: 0, w: 0.105, h: 0.255, c: 'doorWhite', light: 1 },
        { x: 0.34, z: 0.14, w: 0.16, h: 0.14, cell: 2, bars: [1, 0], head: HEAD },
        { ...w2, x: -0.3, cell: 1 }, { ...w2, x: 0.3, cell: 3 },
        { fn: () => dpipe(m, -0.57, 0, H - 0.047) },
      ],
      w: [
        { ...w1, x: 0.16, cell: 0 }, { ...w2, x: 0.16, cell: 1 },
        { fn: () => m.group({ at: [0, 0, H] }, () => gable(m, D, RISE, brick)) },
      ],
    },
  });
  roof(m, { type: 'gable', w: D, d: W, rise: RISE, c: 'slate', tint: SLATE, at: [MX, MY, P + H], rz: 90, over: 0.05, overEnd: 0.04 });
  chimney(m, { w: 0.09, d: 0.075, h: P + H + RISE + 0.07, c: 'brickBuff', at: [MX - W / 2 + 0.1, MY, 0], pots: 2 });

  // Gabled bay with the bedroom over the garage, and the garage itself with the balcony on its roof.
  const BW = 0.46, BX = 0.38, BD = 0.3, BY = -0.03, BR = 0.23;
  block(m, {
    w: BW, d: BD, h: P + H, at: [BX, BY, 0], mat: brick, skip: 'n',
    sides: {
      s: [
        { t: 'french', x: 0, z: P + 0.362, w: 0.2, h: 0.265, cell: 0, head: HEAD },
        { fn: () => m.group({ at: [0, 0, P + H] }, () => gable(m, BW, BR, brick)) },
      ],
    },
  });
  m.group({ at: [BX, BY - BD / 2, P + H] }, () => {
    m.box(0.05, 0.004, 0.07, { c: 'trimWhite', at: [0, -0.002, 0.07] });
    for (let i = 0; i < 4; i++) m.panel(0.04, 0.008, { c: 'trimDark', at: [0, -0.008, 0.078 + i * 0.015], g: 0.4 });
  });
  roof(m, { type: 'gable', w: BW, d: 0.42, rise: BR, c: 'slate', tint: SLATE, at: [BX, BY - BD / 2 + 0.21, P + H], over: 0.045, overEnd: 0.04, gutter: null });

  const GD = 0.3, GY = BY - BD / 2 - GD / 2, GH = 0.405, DECK = 0.395;
  block(m, {
    w: BW, d: GD, h: GROUND + GH, at: [BX, GY, 0], mat: brick, skip: 'n',
    sides: {
      s: [
        { t: 'garage', x: 0, z: GROUND - 0.006, w: 0.3, h: 0.276, c: 'planks', tint: GREEN, uv: { rot: 90, scale: 0.4 }, sections: 1, lights: 4, handle: null, head: HEAD },
        {
          fn: () => m.group({ at: [0, 0, GROUND] }, () => {
            // The leaf is at 0.02 and its lights at 0.016: the meeting strip clears the leaf, the straps clear the lights.
            m.panel(0.005, 0.255, { c: 'trimDark', at: [0, 0.016, 0], g: 0.2 });
            for (const s of [-1, 1]) {
              for (const z of [0.05, 0.16]) m.panel(0.07, 0.008, { c: 'metalBlack', at: [s * 0.1, 0.012, z] });
            }
            m.box(0.016, 0.006, 0.022, { c: 'metalBlack', at: [0, 0.015, 0.11] });
            lantern(m, -0.195, 0.2);
          }),
        },
      ],
      e: [{ x: 0, z: GROUND + 0.14, w: 0.12, h: 0.12, cell: 1, bars: [1, 0], head: HEAD }],
    },
  });
  m.group({ at: [BX, GY, 0] }, () => {
    m.box(BW - 0.04, GD - 0.02, 0.01, { c: 'paving', tint: '#bdb8ac', at: [0, 0.01, DECK - 0.01], uv: { scale: 0.4 } });
    const cope = { c: 'concrete', tint: '#d6d0c2' }, top = GROUND + GH;
    // The parapet's inner faces, at the edge of the paving.
    const xi = BW / 2 - 0.02, yi = -GD / 2 + 0.02, yb = GD / 2, inner = { ...brick, g: 0.7 };
    m.quad([-xi, yi, DECK], [-xi, yb, DECK], [-xi, yb, top], [-xi, yi, top], inner);
    m.quad([xi, yb, DECK], [xi, yi, DECK], [xi, yi, top], [xi, yb, top], inner);
    m.quad([xi, yi, DECK], [-xi, yi, DECK], [-xi, yi, top], [xi, yi, top], inner);
    m.box(BW + 0.02, 0.05, 0.012, { ...cope, at: [0, -GD / 2 + 0.02, top] });
    for (const s of [-1, 1]) m.box(0.05, GD - 0.03, 0.012, { ...cope, at: [s * (BW / 2 - 0.02), 0.025, top] });
    // Iron railing on the parapet, and two planted boxes hung on it.
    const rail = top + 0.012, xr = BW / 2 - 0.02, yf = -GD / 2 + 0.02;
    for (const [x, y] of [[-xr, yf], [xr, yf], [0, yf], [-xr, GD / 2 - 0.01], [xr, GD / 2 - 0.01]]) post(m, x, y, rail, rail + 0.085, { c: 'metalBlack', w: 0.007 });
    for (const z of [0.045, 0.085]) {
      m.bar([-xr, yf, rail + z], [xr, yf, rail + z], 0.006, { c: 'metalBlack' });
      for (const s of [-1, 1]) m.bar([s * xr, yf, rail + z], [s * xr, GD / 2 - 0.01, rail + z], 0.006, { c: 'metalBlack' });
    }
    for (const x of [-0.11, 0.11]) {
      m.box(0.14, 0.03, 0.028, { c: 'terracottaPot', at: [x, yf - 0.02, rail + 0.02] });
      for (const dx of [-0.04, 0.04]) shrub(m, x + dx, yf - 0.02, 0.028, { cell: 3, seed: x * 50 + dx * 90 + 9, cards: 4, z: rail + 0.04, tall: 0.7 });
    }
  });

  // Gabled hood over the front door on two brackets.
  const DX = MX - 0.1, FY = MY - D / 2;
  roof(m, { type: 'gable', w: 0.2, d: 0.13, rise: 0.065, c: 'slate', tint: SLATE, at: [DX, FY - 0.065, P + 0.305], over: 0.012, overEnd: 0, gutter: null, ridge: null, th: 0.008 });
  for (const s of [-1, 1]) m.bar([DX + s * 0.09, FY + 0.006, P + 0.202], [DX + s * 0.09, FY - 0.115, P + 0.3], 0.01, { c: 'trimWhite' });
  m.box(0.22, 0.1, 0.03, { c: 'concrete', tint: '#cfc9bc', at: [DX, FY - 0.05, 0], open: 'b' });

  // Front: brick path, a gravel drive with two paved wheel strips, a picket fence and a planted bed.
  pad(m, DX - 0.06, -1, DX + 0.06, FY - 0.1, { c: 'brick', tint: '#d9c4b0', uv: { rot: 90, scale: 0.7 } }, -0.004);
  pad(m, BX - 0.19, -1, BX + 0.19, GY - GD / 2 + 0.03, { c: 'gravel', tint: '#cbbf9f' }, -0.002);
  for (const s of [-1, 1]) pad(m, BX + s * 0.085 - 0.04, -1, BX + s * 0.085 + 0.04, GY - GD / 2 + 0.03, { c: 'paving', tint: '#d2cab8', uv: { scale: 0.45 } }, 0.002);
  picket(m, -0.95, DX - 0.09, -0.955);
  picket(m, DX + 0.09, BX - 0.21, -0.955);
  picket(m, BX + 0.21, 0.95, -0.955);
  pad(m, -0.55, -0.22, -0.2, -0.115, { c: 'soil', tint: '#8a6a50' }, -0.004);
  for (const [x, r, cell, seed] of [[-0.5, 0.05, 3, 1], [-0.38, 0.055, 0, 2], [-0.26, 0.048, 3, 3]]) shrub(m, x, -0.165, r, { cell, seed });
  shrub(m, -0.7, -0.7, 0.085, { cell: 3, seed: 6, cards: 12, dark: '#7a9a68' });
  tree(m, -0.72, -0.24, 0.46, { seed: 5, cell: 0, r: 0.11 });

  // Back: a swing, a sandpit and a kennel.
  m.group({ at: [-0.6, 0.8, 0] }, () => {
    for (const x of [-0.14, 0.14]) for (const y of [-0.07, 0.07]) m.rod([x, y, 0], [x * 0.93, 0, 0.26], 0.006, { c: 'metalGreen', sides: 4 });
    m.rod([-0.14, 0, 0.26], [0.14, 0, 0.26], 0.006, { c: 'metalGreen', sides: 4 });
    for (const [x, sway] of [[-0.05, 0.02], [0.06, -0.015]]) {
      for (const dx of [-0.022, 0.022]) m.rod([x + dx, sway, 0.07], [x + dx, 0, 0.26], 0.0016, { c: 'metalLight', sides: 3 });
      m.box(0.05, 0.02, 0.005, { c: 'playRed', at: [x, sway, 0.068] });
    }
  });
  m.group({ at: [0.02, 0.8, 0] }, () => {
    m.box(0.26, 0.22, 0.05, { c: 'planks', tint: '#b79872', uv: { scale: 0.4 }, open: 'b' });
    m.decal(0.23, 0.19, { c: 'sand', tint: '#e6d6a8', at: [0, 0, 0.054], uv: { scale: 0.4 } });
    m.box(0.022, 0.022, 0.024, { c: 'playBlue', at: [0.05, 0.03, 0.05], rz: 20 });
    m.box(0.04, 0.008, 0.004, { c: 'playYellow', at: [-0.04, -0.03, 0.056], rz: 40 });
  });
  m.group({ at: [0.72, 0.78, GROUND - 0.01], rz: -90 }, () => {
    m.box(0.12, 0.15, 0.085, { c: 'planks', tint: '#a5805a', uv: { scale: 0.35 }, open: 'b' });
    m.panel(0.045, 0.06, { c: 'trimDark', at: [0, -0.079, 0.006], g: 0.15 });
    roof(m, { type: 'gable', w: 0.12, d: 0.15, rise: 0.045, c: 'shingle', tint: '#6b6259', at: [0, 0, 0.085], over: 0.015, overEnd: 0.015, gutter: null, ridge: null, th: 0.006, trim: 'woodDark' });
    m.tri([-0.06, -0.075, 0.085], [0.06, -0.075, 0.085], [0, -0.075, 0.13], { c: 'planks', tint: '#a5805a', uv: { scale: 0.35 } });
    m.tri([0.06, 0.075, 0.085], [-0.06, 0.075, 0.085], [0, 0.075, 0.13], { c: 'planks', tint: '#a5805a', uv: { scale: 0.35 } });
  });
  return keepWhole(m);
}

/** A white picket fence along y from x0 to x1: two rails, posts and pales. */
function picket(m, x0, x1, y) {
  const len = x1 - x0, n = Math.max(2, Math.round(len / 0.04));
  for (const z of [0.05, 0.1]) m.box(len, 0.005, 0.01, { c: 'trimWhite', at: [(x0 + x1) / 2, y + 0.005, z] });
  for (const x of [x0, x1]) m.box(0.016, 0.016, 0.14, { c: 'trimWhite', at: [x, y + 0.006, 0], open: 'b' });
  // A pale is a flat three-sided prism: two cards back to back would show each other's backs past their edges.
  for (let i = 1; i < n; i++) {
    const x = x0 + (i / n) * len;
    m.extrude([[-0.0085, 0], [0.0085, 0], [0, 0.004]], 0.105, { c: 'trimWhite', at: [x, y, 0.02], capBottom: false });
  }
}

export const models = [
  {
    id: 'garage-house-s',
    title: 'Suburban C',
    category: 'homes',
    replaces: ['garage-house-s'],
    footprint: [4, 4],
    order: 52,
    notes: 'A buff-brick house under a green-grey slate roof: a gabled bay carries a bedroom whose French door opens onto a railed balcony over the garage, with green boarded garage doors below and planted boxes on the rail; a red front door under a gabled hood, soldier-course lintels. Brick path, gravel drive with paved wheel strips and a white picket fence in front; a swing, a sandpit and a kennel behind.',
    build: suburbanC,
  },
];
