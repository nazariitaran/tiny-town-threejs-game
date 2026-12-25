import { Mesh } from 'kit/mesh.js';
import { gableRoof, win, door, chimney, shrub } from 'kit/arch.js';

function cottage() {
  const m = new Mesh();
  const W = 1.26, D = 0.86, H = 0.5, P = 0.06, Y = 0.16;
  const RISE = 0.5;
  m.group({ at: [0, Y, 0] }, () => {
    m.box(W + 0.05, D + 0.05, P + 0.02, { c: 'stone', bevel: 0.012, open: 'b' });
    m.box(W, D, H, { c: 'wallCream', at: [0, 0, P], bevel: 0.01, open: 'bt' });
    gableRoof(m, { w: D, d: W, rise: RISE, c: 'roofTerracotta', cWall: 'wallCream', cBarge: 'trimWhite', cRidge: 'roofRed', at: [0, 0, P + H], rz: 90, rows: 6, over: 0.09, overEnd: 0.07 });

    // Entrance bay with its own gable, left of centre.
    const BX = -0.3, BW = 0.46, BD = 0.2;
    m.group({ at: [BX, -D / 2 - BD / 2 + 0.02, 0] }, () => {
      m.box(BW + 0.04, BD + 0.04, P + 0.02, { c: 'stone', bevel: 0.012, open: 'b' });
      m.box(BW, BD, H, { c: 'wallCream', at: [0, 0, P], bevel: 0.01, open: 'bt' });
      gableRoof(m, { w: BW, d: BD + 0.5, rise: 0.3, c: 'roofTerracotta', cWall: 'wallCream', cBarge: 'trimWhite', cRidge: 'roofRed', at: [0, 0.25, P + H], rows: 4, over: 0.07, overEnd: 0.06 });
      m.side('s', BW, BD, () => {
        door(m, 0, P, 0.17, 0.31, { c: 'doorTeal' });
        m.cyl(0.034, 0.012, { c: 'trimWhite', sides: 10, at: [0, 0, P + H + 0.1], rx: 90 });
        m.cyl(0.024, 0.004, { c: 'glassHome', sides: 10, at: [0, -0.012, P + H + 0.1], rx: 90 });
        // lantern beside the door
        m.box(0.03, 0.03, 0.05, { c: 'lampGlass', at: [0.15, -0.02, P + 0.27] });
        m.box(0.04, 0.04, 0.012, { c: 'metalBlack', at: [0.15, -0.02, P + 0.32] });
      });
    });

    m.side('s', W, D, () => {
      win(m, 0.14, P + 0.16, 0.19, 0.23, { shutters: 'shutterGreen', box: { c: 'woodDark', plants: ['leaf', 'flowerRed', 'flowerYellow', 'leaf'] } });
      win(m, 0.44, P + 0.16, 0.19, 0.23, { shutters: 'shutterGreen', box: { c: 'woodDark', plants: ['flowerPink', 'leaf', 'flowerRed', 'leaf'] } });
    });
    m.side('w', W, D, () => {
      win(m, 0, P + 0.16, 0.2, 0.23, { shutters: 'shutterGreen' });
      win(m, 0, P + H + 0.12, 0.13, 0.15, { mull: [1, 0], sill: 'trimWhite' });
    });
    m.side('e', W, D, () => {
      win(m, -0.24, P + 0.16, 0.17, 0.23, { shutters: 'shutterGreen' });
    });
    m.side('n', W, D, () => {
      win(m, -0.36, P + 0.16, 0.19, 0.23, {});
      win(m, 0.05, P + 0.2, 0.15, 0.19, {});
      door(m, 0.4, P, 0.16, 0.3, { c: 'doorWood', light: null });
    });
    // Brick stack on the right gable end.
    chimney(m, { w: 0.12, d: 0.17, h: P + H + RISE + 0.02, at: [W / 2 + 0.03, 0.1, 0], pots: 2 });
    m.box(0.16, 0.23, 0.24, { c: 'wallBrick', at: [W / 2 + 0.03, 0.1, 0], bevel: 0.012, open: 'b' });
  });

  // Yard: a stepping-stone path from the lot's front edge to the door, shrubs and a flower bed.
  const stones = [[-0.3, -0.54, 12], [-0.27, -0.66, -8], [-0.31, -0.78, 20], [-0.28, -0.9, 0]];
  for (const [x, y, rz] of stones) m.cyl(0.062, 0.03, { c: 'walkwayStone', sides: 7, at: [x, y, 0], rz, s: [1.25, 0.85, 1], bevel: 0.008 });
  shrub(m, { r: 0.085, c: 'hedge', n: 3, seed: 2, at: [-0.62, -0.38, 0.015] });
  shrub(m, { r: 0.07, c: 'leafDark', n: 2, seed: 5, at: [0.02, -0.42, 0.015] });
  shrub(m, { r: 0.1, c: 'hedge', n: 3, seed: 8, at: [0.72, -0.2, 0.015] });
  shrub(m, { r: 0.06, c: 'leafBlossom', n: 2, seed: 11, at: [0.56, -0.34, 0.015] });
  return m;
}

export const models = [
  {
    id: 'cottage',
    title: 'Cottage',
    category: 'homes',
    replaces: ['cottage'],
    footprint: [4, 4],
    order: 10,
    notes: 'Storybook cottage: cream render on a stone plinth, terracotta tile courses, a gabled entrance bay, shuttered windows with flower boxes, a brick stack with two pots, stepping stones and shrubs in the front yard.',
    build: cottage,
  },
];
