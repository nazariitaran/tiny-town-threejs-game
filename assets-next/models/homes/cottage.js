import { Mesh } from 'kit/mesh.js';
import { wall, win, door, roof, chimney, downpipe } from 'kit/real.js';
import { leafMass } from 'kit/flora.js';

const CREAM = '#efe3c8';
const TILE = '#c2603f';

function cottage() {
  const m = new Mesh();
  const W = 1.2, D = 0.78, H = 0.37, P = 0.045, Y = 0.12, RISE = 0.34;
  m.group({ at: [0, Y, 0] }, () => {
    // Stone plinth, rendered walls with cut openings.
    m.box(W + 0.02, D + 0.02, P, { c: 'stone', open: 'b' });
    const walls = { c: 'plaster', tint: CREAM };
    m.group({ at: [0, 0, P] }, () => {
      m.side('s', W, D, () => {
        const ops = [{ x: -0.3, z: 0, w: 0.115, h: 0.265 }, { x: 0.12, z: 0.1, w: 0.15, h: 0.17 }, { x: 0.4, z: 0.1, w: 0.15, h: 0.17 }, { x: -0.5, z: 0.12, w: 0.1, h: 0.14 }];
        wall(m, W, H, ops, walls);
        door(m, -0.3, 0, 0.115, 0.265, { c: 'doorTeal' });
        win(m, 0.12, 0.1, 0.15, 0.17, { cell: 0, bars: [1, 2], shutters: 'shutterGreen' });
        win(m, 0.4, 0.1, 0.15, 0.17, { cell: 3, bars: [1, 2], shutters: 'shutterGreen' });
        win(m, -0.5, 0.12, 0.1, 0.14, { cell: 2, bars: [0, 1] });
        // Tiled porch canopy on two brackets.
        m.quad([-0.4, -0.1, 0.275], [-0.2, -0.1, 0.275], [-0.2, 0, 0.325], [-0.4, 0, 0.325], { c: 'rooftile', tint: TILE });
        m.box(0.2, 0.1, 0.008, { c: 'trimWhite', at: [-0.3, -0.05, 0.267] });
        for (const x of [-0.39, -0.21]) m.bar([x, -0.003, 0.2], [x, -0.085, 0.265], 0.01, { c: 'trimWhite' });
        m.box(0.018, 0.014, 0.03, { c: 'lampGlass', at: [-0.2, -0.012, 0.2] });
        downpipe(m, 0.57, 0, H - 0.01, {});
      });
      m.side('n', W, D, () => {
        const ops = [{ x: -0.35, z: 0.1, w: 0.15, h: 0.17 }, { x: 0.02, z: 0.12, w: 0.11, h: 0.13 }, { x: 0.38, z: 0, w: 0.105, h: 0.255 }];
        wall(m, W, H, ops, walls);
        win(m, -0.35, 0.1, 0.15, 0.17, { cell: 1, bars: [1, 2] });
        win(m, 0.02, 0.12, 0.11, 0.13, { cell: 2, bars: [1, 0] });
        door(m, 0.38, 0, 0.105, 0.255, { c: 'doorWood', light: null });
        downpipe(m, -0.57, 0, H - 0.01, {});
      });
      for (const side of ['w', 'e']) {
        m.side(side, W, D, () => {
          const ops = side === 'w' ? [{ x: 0, z: 0.1, w: 0.15, h: 0.17 }] : [{ x: -0.2, z: 0.1, w: 0.12, h: 0.17 }];
          wall(m, D, H, ops, walls);
          win(m, ops[0].x, 0.1, ops[0].w, 0.17, { cell: side === 'w' ? 3 : 1, bars: [1, 2] });
          m.group({ at: [0, 0, H] }, () => {
            const attic = [{ x: 0, z: 0.08, w: 0.1, h: 0.12 }];
            // The gable: a triangle of wall with an attic window set in a small rectangular panel.
            wall(m, 0.3, 0.2, attic, { ...walls, gz: [0, RISE] });
            m.poly([[-D / 2, 0, 0], [-0.15, 0, 0], [-0.15, 0, 0.2], [-D / 2 + (0.2 / RISE) * (D / 2), 0, 0.2]], walls);
            m.poly([[0.15, 0, 0], [D / 2, 0, 0], [D / 2 - (0.2 / RISE) * (D / 2), 0, 0.2], [0.15, 0, 0.2]], walls);
            m.tri([-D / 2 + (0.2 / RISE) * (D / 2), 0, 0.2], [D / 2 - (0.2 / RISE) * (D / 2), 0, 0.2], [0, 0, RISE], walls);
            win(m, 0, 0.08, 0.1, 0.12, { cell: 1, bars: [1, 1] });
          });
        });
      }
      roof(m, { type: 'gable', w: D, d: W, rise: RISE, c: 'rooftile', tint: TILE, at: [0, 0, H], rz: 90, over: 0.05, overEnd: 0.04 });
      chimney(m, { w: 0.08, d: 0.1, h: H + RISE + 0.07, at: [0.36, 0.14, 0], pots: 2 });
    });
  });

  // Front garden: a paved path to the lot edge, a soil bed with shrubs, a clipped box ball by the door.
  m.box(0.13, 0.62, 0.012, { c: 'paving', tint: '#d9d0bf', at: [-0.3, -0.66, 0.018], uv: { scale: 0.5 } });
  m.box(0.62, 0.11, 0.012, { c: 'soil', tint: '#8a6a50', at: [0.27, -0.34, 0.016] });
  for (const [x, r, cell, seed] of [[0.05, 0.05, 3, 1], [0.2, 0.062, 0, 2], [0.36, 0.05, 3, 3], [0.5, 0.058, 0, 4]]) {
    leafMass(m, { at: [x, -0.34, 0.02 + r * 0.8], r: [r * 1.1, r, r * 0.9], cards: 9, cell, size: 0.075, seed, dark: '#7d9a66' });
  }
  leafMass(m, { at: [-0.47, -0.36, 0.08], r: 0.07, cards: 10, cell: 1, size: 0.07, seed: 9, dark: '#86a070', light: '#e6efc4' });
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
    notes: 'A rendered one-and-a-half-storey cottage at true scale (1 unit = 8 m): cream plaster on a stone plinth, clay tiles, windows and doors set into the wall, a tiled porch canopy, a brick stack, gutters and downpipes, a paved path and a planted bed.',
    build: cottage,
  },
];
