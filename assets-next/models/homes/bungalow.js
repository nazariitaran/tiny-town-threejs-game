import { Mesh } from 'kit/mesh.js';
import { roof, chimney, downpipe } from 'kit/real.js';
import { leafMass } from 'kit/flora.js';
import { face, crossGable, cornerBoards, steps, balustrade, railFence, bed, smallTree, bench, washing, lantern, waterButt, letterbox } from 'models/homes/_a.js';

const WHITE = '#f2f0ea';
const ROOF = '#6d8a80';

function bungalow() {
  const m = new Mesh();
  const W = 1.44, D = 0.8, V = 0.2, P = 0.06, H = 0.33, RISE = 0.29;
  const RD = D + V, RY = -0.02, HY = RY + V / 2, K = RISE / (RD / 2), FY = RY - RD / 2;
  const walls = { c: 'siding', tint: WHITE, uv: { scale: 0.75 }, gz: [0, P + H] };
  const cover = { c: 'seam', tint: ROOF };
  const deck = { c: 'planks', tint: '#b3a48c', uv: { scale: 0.4 } };
  const CEIL = P + H - 0.045;

  // The house: weatherboards on a concrete base, corner boards, a brick stack through the hip roof.
  m.group({ at: [0, HY, 0] }, () => {
    m.box(W + 0.012, D + 0.012, P, { c: 'concrete', tint: '#bdb7aa', open: 'b' });
    m.side('n', W, D, () => steps(m, 0.45, { w: 0.17, top: P, n: 3, land: 0.05 }));
    m.group({ at: [0, 0, P] }, () => {
      m.side('s', W, D, () => {
        face(m, W, H, [
          { x: 0, z: 0, w: 0.115, h: 0.265, door: true, c: 'doorGreen', light: 0, step: null },
          { x: -0.56, z: 0.09, w: 0.13, h: 0.18, cell: 0 },
          { x: -0.3, z: 0.09, w: 0.13, h: 0.18, cell: 3 },
          { x: 0.3, z: 0.09, w: 0.13, h: 0.18, cell: 2 },
          { x: 0.56, z: 0.09, w: 0.13, h: 0.18, cell: 1 },
        ], walls);
        lantern(m, 0.11, 0.19);
      });
      m.side('n', W, D, () => {
        face(m, W, H, [
          { x: 0.45, z: 0, w: 0.105, h: 0.255, door: true, c: 'doorGreen', light: 1, step: null },
          { x: 0.2, z: 0.13, w: 0.13, h: 0.13, cell: 2, bars: [1, 0] },
          { x: -0.2, z: 0.09, w: 0.13, h: 0.18, cell: 1 },
          { x: -0.5, z: 0.09, w: 0.13, h: 0.18, cell: 0 },
        ], walls);
        for (const x of [-W / 2 + 0.04, W / 2 - 0.04]) downpipe(m, x, -P + 0.02, H - 0.033, { out: 0.057 });
      });
      for (const side of ['w', 'e']) {
        m.side(side, W, D, () => {
          face(m, D, H, [
            { x: -0.2, z: 0.09, w: 0.13, h: 0.18, cell: side === 'w' ? 3 : 0, shutters: 'metalGreen' },
            { x: 0.2, z: 0.09, w: 0.13, h: 0.18, cell: side === 'w' ? 1 : 2, shutters: 'metalGreen' },
          ], walls);
        });
      }
      cornerBoards(m, W, D, 0, H);
    });
  });
  roof(m, { type: 'hip', w: W, d: RD, rise: RISE, ...cover, at: [0, RY, P + H], over: 0.05 });
  chimney(m, { w: 0.075, d: 0.095, h: 0.37, at: [0.42, RY + 0.14, P + H], pots: 1 });

  // A gablet over the veranda steps.
  m.group({ at: [0, FY, P + H] }, () => {
    crossGable(m, { w: 0.36, rise: 0.105, front: 0.06, kMain: K, over: 0.02, overEnd: 0.012, ...cover, gutter: null, ridge: 0.008 });
    m.tri([-0.2, -0.066, -0.028], [0.2, -0.066, -0.028], [0, -0.066, 0.089], { c: 'siding', tint: WHITE, uv: { scale: 0.75 } });
    m.panel(0.045, 0.03, { c: 'greyMid', at: [0, -0.071, 0.0] });
  });

  // The veranda across the whole front: a boarded deck, six posts under a beam, a balustrade, steps.
  m.group({ at: [0, FY, 0] }, () => {
    m.box(W + 0.012, V + 0.01, P, { ...deck, at: [0, V / 2 - 0.01, 0], open: 'b' });
    m.group({ at: [0, -0.015, 0] }, () => steps(m, 0, { w: 0.27, top: (P * 2) / 3, n: 2, run: 0.035, land: 0.035, ...deck }));
    const xs = [-0.7, -0.42, -0.15, 0.15, 0.42, 0.7], py = 0.012;
    for (const x of xs) m.box(0.022, 0.022, CEIL - 0.035 - P, { c: 'trimWhite', at: [x, py, P] });
    m.box(W - 0.02, 0.028, 0.035, { c: 'trimWhite', at: [0, py, CEIL - 0.035] });
    for (const s of [-1, 1]) m.box(0.028, V - 0.025, 0.035, { c: 'trimWhite', at: [s * 0.7, py + V / 2 + 0.0025, CEIL - 0.035] });
    for (const i of [0, 1, 3, 4]) balustrade(m, [xs[i] + 0.011, py, P], [xs[i + 1] - 0.011, py, P]);
    balustrade(m, [0.696, py + 0.011, P], [0.696, V + 0.002, P]);
    balustrade(m, [-0.696, V + 0.002, P], [-0.696, py + 0.011, P]);
    for (const [x, seed] of [[-0.285, 2], [0.285, 5]]) {
      m.rod([x, py, CEIL - 0.035], [x, py, CEIL - 0.075], 0.0015, { c: 'metalBlack', sides: 3 });
      leafMass(m, { at: [x, py, CEIL - 0.095], r: [0.028, 0.028, 0.024], cards: 6, cell: 3, size: 0.055, seed, detail: 0, droop: 0.5 });
    }
    bench(m, { at: [-0.43, V - 0.066, P] });
  });

  // Back yard: the washing line, a water butt under the downpipe, a vegetable patch.
  washing(m, [-0.7, 0.8], [0.05, 0.8]);
  waterButt(m, [0.75, HY + D / 2 + 0.05, 0.02]);
  m.box(0.52, 0.28, 0.012, { c: 'soil', tint: '#8a6a50', at: [0.56, 0.8, 0.016] });
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) leafMass(m, { at: [0.4 + j * 0.16, 0.71 + i * 0.09, 0.04], r: [0.03, 0.022, 0.018], cards: 3, cell: i === 1 ? 1 : 0, size: 0.05, seed: i * 5 + j, inner: false, dark: '#7d9a66' });
  }

  // Front garden: a flagged path through a white post-and-rail fence, beds under the veranda, a young tree.
  m.box(0.14, 0.4, 0.012, { c: 'paving', tint: '#d6cdbb', at: [0, -0.8, 0.018] });
  railFence(m, [-0.94, -0.93], [-0.13, -0.93]);
  railFence(m, [0.13, -0.93], [0.94, -0.93]);
  letterbox(m, [0.2, -0.9, 0]);
  bed(m, 0.5, 0.09, [-0.44, FY - 0.08], [[-0.17, 0, 0.05, 3], [0, 0, 0.055, 0], [0.17, 0, 0.05, 3]], { seed: 13, cards: 6 });
  bed(m, 0.5, 0.09, [0.44, FY - 0.08], [[-0.17, 0, 0.05, 0], [0, 0, 0.055, 3], [0.17, 0, 0.05, 1]], { seed: 17, cards: 6 });
  smallTree(m, [-0.74, -0.72], { h: 0.46, r: 0.14, seed: 4 });
  return m;
}

export const models = [
  {
    id: 'bungalow',
    title: 'Bungalow',
    category: 'homes',
    replaces: ['bungalow'],
    footprint: [4, 4],
    order: 30,
    notes: 'A low, wide weatherboard bungalow under one hipped standing-seam roof that runs out over a veranda: six posts, a balustrade, a gablet over the steps, a bench and hanging baskets; green door and shutters, a brick stack; a white rail fence and planted beds in front, the washing line, a water butt and a vegetable patch behind.',
    build: bungalow,
  },
];
