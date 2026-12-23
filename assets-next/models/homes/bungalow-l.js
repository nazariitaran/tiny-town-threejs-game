import { Mesh } from 'kit/mesh.js';
import { chimney, downpipe } from 'kit/real.js';
import { leafMass, limb } from 'kit/flora.js';
import { face, gable, gableRoof, crossGable, lowWall, pier, shrub, pot, smallTree, bench, lantern, cypress, fountain, pergola, bin } from 'models/homes/_a.js';

const SAND = '#dcc8a0';
const CLAY = '#a25c44';
const SHUTTER = { c: 'wallBlue', tint: '#d2cccc' };

function bungalowL() {
  const m = new Mesh();
  const P = 0.04, H = 0.34, K = 0.7;
  const LW = 1.72, LD = 0.72, LY = 0.5, R1 = (K * LD) / 2;
  const SW = 0.62, SL = 0.7, SX = 0.49, SY = LY - LD / 2 - SL / 2, R2 = (K * SW) / 2;
  const walls = { c: 'plaster', tint: SAND, gz: [0, P + H + R1] };
  const tiles = { c: 'rooftile', tint: CLAY };
  const base = { c: 'stone', tint: '#d9d0c0' };
  const vent = (z) => m.panel(0.04, 0.035, { c: 'trimBrown', at: [0, -0.005, z] });

  // Long wing across the back of the lot.
  m.group({ at: [0, LY, 0] }, () => {
    m.box(LW + 0.016, LD + 0.016, P, { ...base, open: 'b' });
    m.group({ at: [0, 0, P] }, () => {
      m.side('s', LW, LD, () => {
        face(m, LW, H, [
          { x: -0.03, z: 0, w: 0.115, h: 0.265, door: true, c: 'doorNavy', light: 0 },
          { x: -0.37, z: 0, w: 0.2, h: 0.265, cell: 3, bars: [1, 2], sill: null },
          { x: -0.69, z: 0.1, w: 0.14, h: 0.17, cell: 2, shutters: SHUTTER },
        ], walls);
        lantern(m, -0.135, 0.19);
      });
      m.side('n', LW, LD, () => {
        face(m, LW, H, [
          { x: 0.62, z: 0.1, w: 0.14, h: 0.17, cell: 0 },
          { x: 0.28, z: 0.1, w: 0.14, h: 0.17, cell: 1 },
          { x: -0.08, z: 0.13, w: 0.13, h: 0.13, cell: 2, bars: [1, 0] },
          { x: -0.42, z: 0, w: 0.105, h: 0.255, door: true, c: 'doorWood', light: null },
          { x: -0.68, z: 0.18, w: 0.09, h: 0.09, cell: 1, bars: [0, 0] },
        ], walls);
        for (const x of [-LW / 2 + 0.04, LW / 2 - 0.04]) downpipe(m, x, -P + 0.02, H - 0.04, { out: 0.057 });
      });
      for (const side of ['w', 'e']) {
        m.side(side, LW, LD, () => {
          face(m, LD, H, [{ x: 0, z: 0.1, w: 0.14, h: 0.17, cell: side === 'w' ? 3 : 0, shutters: side === 'w' ? SHUTTER : null }], walls);
          m.group({ at: [0, 0, H] }, () => {
            gable(m, LD, R1, walls);
            vent(0.11);
          });
        });
      }
      gableRoof(m, { w: LD, d: LW, rise: R1, ...tiles, at: [0, 0, H], rz: 90, over: 0.05, overEnd: 0.04 });
      chimney(m, { w: 0.08, d: 0.1, h: R1 + 0.1, c: 'plaster', tint: SAND, at: [-0.5, 0.02, H], pots: 1 });
    });
  });

  // Short wing running forward to the street, its gable on the front; its roof dies into the long one.
  m.group({ at: [SX, SY, 0] }, () => {
    m.box(SW + 0.016, SL + 0.016, P, { ...base, open: 'b' });
    m.group({ at: [0, 0, P] }, () => {
      m.side('s', SW, SL, () => {
        face(m, SW, H, [{ x: 0, z: 0.09, w: 0.18, h: 0.18, cell: 0, bars: [2, 1], shutters: SHUTTER }], walls);
        m.group({ at: [0, 0, H] }, () => {
          gable(m, SW, R2, walls);
          vent(0.09);
        });
      });
      m.side('w', SW, SL, () => face(m, SL, H, [{ x: 0.08, z: 0.1, w: 0.14, h: 0.17, cell: 1 }], walls));
      m.side('e', SW, SL, () => {
        face(m, SL, H, [{ x: -0.16, z: 0.1, w: 0.14, h: 0.17, cell: 3 }, { x: 0.18, z: 0.13, w: 0.11, h: 0.13, cell: 2, bars: [1, 0] }], walls);
      });
    });
  });
  m.group({ at: [SX, LY - LD / 2, P + H] }, () => crossGable(m, { w: SW, rise: R2, front: SL, kMain: K, over: 0.05, overEnd: 0.04, ...tiles }));

  // Courtyard in the angle behind a low rendered wall: warm flags, a vine-covered pergola with a bench,
  // a small fountain, a lemon tree in a pot.
  // The west wall runs into the front of the long wing, just inside its corner.
  const WY = -0.6, WX = -0.83, CW = SX - SW / 2 - WX;
  m.box(CW, LY - LD / 2 - WY, 0.012, { c: 'paving', tint: '#dccbab', at: [WX + CW / 2, (LY - LD / 2 + WY) / 2, 0.018] });
  const low = { c: 'plaster', tint: SAND, h: 0.1, th: 0.04, cap: { c: 'rooftile', tint: CLAY, uv: { scale: 0.6 } } };
  lowWall(m, [WX, WY], [-0.13, WY], low);
  lowWall(m, [WX, WY], [WX, LY - LD / 2 + 0.004], low);
  for (const [x, y] of [[WX, WY], [-0.13, WY]]) pier(m, [x, y], { c: 'plaster', tint: SAND, w: 0.06, h: 0.13, cap: low.cap });
  pergola(m, { x0: -0.82, x1: -0.3, y0: -0.2, y1: LY - LD / 2, rafters: 6 });
  limb(m, [[-0.78, -0.18, 0.02], [-0.79, -0.19, 0.16], [-0.76, -0.17, 0.32]], 0.007, 0.004, { sides: 4 });
  leafMass(m, { at: [-0.58, -0.04, 0.34], r: [0.26, 0.19, 0.03], cards: 18, cell: 0, size: 0.11, seed: 8, inner: false, light: '#eef3d2', dark: '#86a070' });
  bench(m, { at: [-0.56, LY - LD / 2 - 0.067, 0.03] });
  fountain(m, [-0.5, -0.4, 0.03]);
  pot(m, [0.1, -0.42, 0.03], { r: 0.032, h: 0.046, plant: 0.05, cell: 0, tall: 1.3, seed: 12 });
  bin(m, { at: [0.924, 0.24, 0.02], rz: 90, c: 'carBlack', tint: '#9a9da3' });

  // Street side: flags to the courtyard gate, a gravel garden with lavender, an olive tree and cypresses.
  m.box(0.14, 1 + WY, 0.012, { c: 'paving', tint: '#dccbab', at: [-0.03, (-1 + WY) / 2, 0.016] });
  m.box(0.735, 0.32, 0.012, { c: 'gravel', tint: '#d6cbb4', at: [-0.4875, -0.78, 0.014] });
  const lavender = { cell: 3, light: '#ddd0f2', dark: '#9ea6b4', cards: 6 };
  for (const [x, y, r, seed] of [[-0.28, -0.68, 0.045, 1], [-0.44, -0.69, 0.05, 2], [-0.3, -0.88, 0.045, 3]]) shrub(m, x, y, r, { ...lavender, seed });
  smallTree(m, [-0.7, -0.8], { h: 0.4, r: 0.13, seed: 9, cell: 1, light: '#e6ead6', dark: '#8a9a84' });
  for (const [x, seed] of [[0.33, 4], [0.5, 5], [0.67, 6]]) shrub(m, x, SY - SL / 2 - 0.07, 0.045, { ...lavender, seed });
  cypress(m, 0.12, -0.72, { seed: 2 });
  cypress(m, 0.88, -0.72, { h: 0.4, seed: 5 });
  return m;
}

export const models = [
  {
    id: 'bungalow-l',
    title: 'Bungalow (L-plan)',
    category: 'homes',
    replaces: ['bungalow-l'],
    footprint: [4, 4],
    order: 31,
    notes: 'An L-shaped single storey in warm sand render under clay tiles, blue shutters and door: the angle holds a flagged courtyard behind a low wall, with a vine-covered pergola, a bench, a stone fountain and a potted lemon tree; a gravel garden with lavender, an olive tree and two cypresses on the street side.',
    build: bungalowL,
  },
];
