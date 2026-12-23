import { Mesh } from 'kit/mesh.js';
import { roof, chimney } from 'kit/real.js';
import { block, keepWhole, gable, slab, lantern, dpipe, post, pad, shrub, hedge, tree, bin, parasolSet, oculus, GROUND } from 'models/homes/_b.js';

const PEACH = '#dbb699', TILE = '#9a6248', P = 0.045;

function suburbanA() {
  const m = new Mesh();
  const walls = { c: 'plaster', tint: PEACH };
  const W = 0.9, D = 0.84, H = 0.72, RISE = 0.36, MX = 0.4, MY = 0.14, UP = 0.47;
  const w1 = { z: 0.11, w: 0.14, h: 0.17 }, w2 = { z: UP, w: 0.14, h: 0.17 };

  // Main block: two storeys under a front-facing gable.
  m.box(W + 0.02, D + 0.02, P, { c: 'concrete', tint: '#b3ab9c', at: [MX, MY, 0], open: 'b' });
  m.box(W + 0.01, D + 0.01, 0.014, { c: 'plaster', tint: '#ece3d2', at: [MX, MY, P + 0.35], g: 1 });
  block(m, {
    w: W, d: D, h: H, at: [MX, MY, P], mat: walls,
    sides: {
      s: [
        { t: 'door', x: -0.3, z: 0, w: 0.115, h: 0.265, c: 'doorNavy', light: 3 },
        { x: 0.14, z: 0.1, w: 0.3, h: 0.19, bars: [2, 1], cell: 0 },
        { ...w2, x: -0.2, cell: 3, shut: 'shutterWood' },
        { ...w2, x: 0.2, cell: 1, shut: 'shutterWood' },
        {
          fn: () => {
            m.group({ at: [0, 0, H] }, () => gable(m, W, RISE, walls));
            oculus(m, 0, H + 0.13, 0.03);
            // Tiled porch on two posts, with a lantern by the door.
            slab(m, [[-0.44, -0.17, 0.285], [-0.16, -0.17, 0.285], [-0.16, 0, 0.345], [-0.44, 0, 0.345]], { c: 'rooftile', tint: TILE });
            for (const x of [-0.425, -0.175]) post(m, x, -0.155, -0.013, 0.28);
            m.box(0.3, 0.19, 0.036, { c: 'concrete', tint: '#cfc9bc', at: [-0.3, -0.095, -P], open: 'b' });
            lantern(m, -0.2, 0.19);
          },
        },
      ],
      e: [
        { ...w1, x: -0.2, cell: 2 }, { ...w1, x: 0.2, cell: 0 }, { ...w2, x: -0.2, cell: 1 }, { ...w2, x: 0.2, cell: 3 },
        { fn: () => { dpipe(m, 0.39, 0, 0.676); m.box(0.05, 0.02, 0.06, { c: 'trimWhite', at: [0.33, -0.01, 0.04] }); } },
      ],
      n: [
        { t: 'french', x: -0.16, z: 0, w: 0.2, h: 0.265, cell: 3, bars: [1, 2] },
        { x: 0.24, z: 0.14, w: 0.14, h: 0.14, cell: 2 },
        { ...w2, x: -0.2, cell: 0 }, { ...w2, x: 0.2, cell: 1 },
        { fn: () => m.group({ at: [0, 0, H] }, () => gable(m, W, RISE, walls, { z: 0.08, w: 0.1, h: 0.12, cell: 1 })) },
      ],
      w: [{ x: -0.27, z: UP + 0.02, w: 0.1, h: 0.14, cell: 1, bars: [1, 1] }, { fn: () => dpipe(m, -0.39, 0, 0.676) }],
    },
  });
  roof(m, { type: 'gable', w: W, d: D, rise: RISE, c: 'rooftile', tint: TILE, at: [MX, MY, P + H], over: 0.05, overEnd: 0.04 });
  chimney(m, { w: 0.075, d: 0.095, h: P + H + RISE + 0.05, at: [MX + 0.24, MY + 0.16, 0], pots: 1 });

  // Garage wing, set back, under its own low gable.
  const GW = 0.46, GD = 0.66, GH = 0.325, GX = -0.28, GY = 0.17, GR = 0.2;
  m.box(GW, GD - 0.02, P, { c: 'concrete', tint: '#b3ab9c', at: [GX - 0.01, GY + 0.02, 0], open: 'b' });
  const G0 = GROUND;
  block(m, {
    w: GW, d: GD, h: G0 + GH, at: [GX, GY, 0], mat: walls, skip: 'e',
    sides: {
      s: [{ t: 'garage', x: 0, z: G0, w: 0.3, h: 0.27, lights: 4 }, { fn: () => lantern(m, 0.19, G0 + 0.2) }],
      n: [{ t: 'door', x: 0.08, z: P, w: 0.105, h: 0.255, c: 'doorWhite', light: null }, { fn: () => dpipe(m, -0.2, 0, G0 + GH - 0.036) }],
      w: [{ x: 0.05, z: G0 + 0.13, w: 0.14, h: 0.12, cell: 1, bars: [1, 0] }, { fn: () => m.group({ at: [0, 0, G0 + GH] }, () => gable(m, GD, GR, walls)) }],
    },
  });
  roof(m, { type: 'gable', w: GD, d: GW, rise: GR, c: 'rooftile', tint: TILE, at: [GX, GY, GROUND + GH], rz: 90, over: 0.05, overEnd: 0.04 });

  // Front: concrete drive with a hoop, a paved path, a planted bed, a clipped hedge and a young tree.
  pad(m, GX - 0.18, -1, GX + 0.18, GY - GD / 2 + 0.03, { c: 'concrete', tint: '#c9c3b6', uv: { scale: 0.6 } });
  pad(m, 0.04, -1, 0.16, -0.46, { c: 'paving', tint: '#d6ccba', uv: { scale: 0.5 } }, 0.002);
  pad(m, 0.3, -0.41, 0.84, -0.3, { c: 'soil', tint: '#8a6a50' }, -0.004);
  for (const [x, r, cell, seed] of [[0.37, 0.05, 3, 1], [0.5, 0.058, 0, 2], [0.63, 0.05, 3, 5], [0.76, 0.055, 1, 4]]) shrub(m, x, -0.355, r, { cell, seed });
  hedge(m, [0.24, -0.93], [0.95, -0.93], { h: 0.1 });
  tree(m, 0.7, -0.66, 0.46, { seed: 3, cell: 1, light: '#eef5cf', dark: '#86a070' });
  // Mailbox on a post by the path.
  post(m, 0.2, -0.95, 0, 0.12, { c: 'woodMid', w: 0.012 });
  m.box(0.026, 0.05, 0.03, { c: 'metalRed', at: [0.2, -0.95, 0.12] });
  // Basketball hoop beside the drive.
  m.group({ at: [GX - 0.24, -0.56, 0] }, () => {
    m.cyl(0.007, 0.36, { c: 'metalDark', sides: 6 });
    m.box(0.05, 0.05, 0.025, { c: 'metalBlack', open: 'b' });
    m.bar([0, 0, 0.35], [0.05, 0, 0.36], 0.008, { c: 'metalDark' });
    m.box(0.006, 0.15, 0.1, { c: 'trimWhite', at: [0.052, 0, 0.33] });
    m.box(0.004, 0.05, 0.036, { c: 'metalRed', at: [0.057, 0, 0.345] });
    const ring = [];
    for (let i = 0; i <= 7; i++) ring.push([0.085 + Math.cos((i / 7) * Math.PI * 2 + Math.PI) * 0.027, Math.sin((i / 7) * Math.PI * 2 + Math.PI) * 0.027, 0.35]);
    m.pipe(ring, 0.003, { c: 'playOrange', sides: 3 });
  });

  // Back: a paved patio with a parasol and a barbecue, a washing line, bins beside the garage.
  pad(m, -0.02, 0.58, 0.84, 0.95, { c: 'paving', tint: '#cfc6b4' }, 0.001);
  parasolSet(m, 0.5, 0.78, { canopy: '#c96f4a', chairs: 3 });
  m.group({ at: [0.1, 0.84, GROUND] }, () => {
    m.sphere(0.03, { c: 'charcoalGrill', at: [0, 0, 0.085], s: [1, 1, 0.75], seg: 8, rings: 4 });
    for (const a of [90, 210, 330]) m.rod([0, 0, 0.07], [Math.cos((a * Math.PI) / 180) * 0.03, Math.sin((a * Math.PI) / 180) * 0.03, 0], 0.003, { c: 'metalDark', sides: 4 });
    m.box(0.012, 0.004, 0.006, { c: 'woodDark', at: [0, 0, 0.107] });
  });
  for (const x of [-0.88, -0.2]) {
    post(m, x, 0.76, 0, 0.21, { c: 'metalLight', w: 0.01 });
    m.box(0.08, 0.008, 0.008, { c: 'metalLight', at: [x, 0.76, 0.2] });
  }
  for (const dy of [-0.03, 0.03]) m.rod([-0.88, 0.76 + dy, 0.204], [-0.2, 0.76 + dy, 0.204], 0.002, { c: 'greyLight', sides: 3 });
  const wash = [[-0.74, 0.09, 0.09, '#e9e6dd', -1], [-0.6, 0.07, 0.1, '#7d9cc0', -1], [-0.48, 0.1, 0.07, '#c96f6f', 1], [-0.33, 0.08, 0.11, '#e3d9b0', 1]];
  for (const [x, w, h, tint, s] of wash) {
    for (const f of [0, 180]) m.panel(w, h, { c: 'fabric', tint, at: [x, 0.76 + s * 0.03, 0.2 - h], rz: f, g: 1 });
  }
  bin(m, GX - GW / 2 - 0.075, 0.08, 'metalGreen', 90);
  bin(m, GX - GW / 2 - 0.075, 0.19, 'metalDark', 90);
  return keepWhole(m);
}

export const models = [
  {
    id: 'garage-house-c',
    title: 'Suburban A',
    category: 'homes',
    replaces: ['garage-house-c'],
    footprint: [4, 4],
    order: 50,
    notes: 'A two-storey rendered house in a warm terracotta wash under brown clay tiles: a front gable with an oculus, shuttered bedroom windows, a tiled porch, and a set-back single garage with its own low gable. Concrete drive with a hoop, paved path, planted bed, hedge and a young tree in front; a patio with a parasol and a barbecue, a washing line and bins behind.',
    build: suburbanA,
  },
];
