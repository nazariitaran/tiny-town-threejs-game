import { Mesh } from 'kit/mesh.js';
import { chimney, downpipe } from 'kit/real.js';
import { face, gable, gableRoof, crossGable, leanTo, cornerBoards, steps, balustrade, hedge, bed, shrub, smallTree, bin, bench, lantern, heatPump, letterbox, swing, sandpit } from 'models/homes/_a.js';

const BLUE = '#a3b8c8';
const SLATE = '#5f6672';
const NAVY = { c: 'doorNavy' };

function familyHome() {
  const m = new Mesh();
  const W = 1.06, D = 0.78, P = 0.06, H = 0.72, K = 0.78, RISE = (K * D) / 2, CX = 0.2, CY = -0.03;
  const BW = 0.46, BP = 0.14, BX = 0.26, BR = (K * BW) / 2;
  const walls = { c: 'siding', tint: BLUE, uv: { scale: 0.75 }, gz: [0, P + H + RISE] };
  const slate = { c: 'slate', tint: SLATE };
  const base = { c: 'concrete', tint: '#bdb7aa' };
  const PX0 = -W / 2, PX1 = BX - BW / 2, PD = 0.2, PCX = (PX0 + PX1) / 2;

  m.group({ at: [CX, CY, 0] }, () => {
    m.box(W + 0.012, D + 0.012, P, { ...base, open: 'b' });
    m.side('s', W, D, () => {
      m.box(BW + 0.012, BP + 0.012, P, { ...base, at: [BX, -BP / 2, 0], open: 'b' });
      // Porch floor and steps.
      m.box(PX1 - PX0, PD, P, { c: 'planks', tint: '#a9a195', uv: { scale: 0.4 }, at: [PCX, -PD / 2, 0], open: 'b' });
      m.group({ at: [0, -PD, 0] }, () => steps(m, -0.14, { w: 0.2, top: (P * 2) / 3, n: 2, run: 0.035, land: 0.035 }));
    });
    m.side('n', W, D, () => steps(m, -0.2, { w: 0.2, top: P, n: 3, land: 0.05 }));

    m.group({ at: [0, 0, P] }, () => {
      m.side('s', W, D, () => {
        // The front left of the bay, under the porch below.
        face(m, W, H, [
          { x: -0.14, z: 0, w: 0.115, h: 0.265, door: true, c: 'doorRed', light: 3, step: null },
          { x: -0.38, z: 0.1, w: 0.14, h: 0.18, cell: 0 },
          { x: -0.38, z: 0.46, w: 0.13, h: 0.17, cell: 1 },
          { x: -0.12, z: 0.46, w: 0.13, h: 0.17, cell: 3 },
        ], walls);
        lantern(m, -0.04, 0.2);

        // Two-storey gabled bay with the attic window in its peak.
        m.group({ at: [BX, -BP, 0] }, () => {
          face(m, BW, H, [
            { x: 0, z: 0.1, w: 0.22, h: 0.19, cell: 3, bars: [2, 1] },
            { x: 0, z: 0.46, w: 0.15, h: 0.17, cell: 0, shutters: NAVY },
          ], walls);
          m.group({ at: [0, 0, H] }, () => gable(m, BW, BR, { c: 'siding', tint: '#e9e7e0', uv: { scale: 0.75 } }, { z: 0.035, w: 0.085, h: 0.09, cell: 1, sill: null }));
          for (const s of [-1, 1]) {
            const pts = [[s * BW / 2, 0, 0], [s * BW / 2, BP, 0], [s * BW / 2, BP, H], [s * BW / 2, 0, H]];
            m.poly(s > 0 ? pts : pts.reverse(), walls);
            m.box(0.022, 0.022, H, { c: 'trimWhite', at: [s * (BW / 2 - 0.006), 0.006, 0] });
          }
        });
        m.group({ at: [BX, 0, H] }, () => crossGable(m, { w: BW, rise: BR, front: BP, kMain: K, over: 0.045, overEnd: 0.035, ...slate }));

        // White porch across the rest of the front: a slated lean-to on posts, a balustrade, a bench.
        leanTo(m, PCX - 0.012, 0.35, PX1 - PX0 + 0.024, { out: PD + 0.03, drop: 0.07, ...slate, flashX: [PX0 + 0.017, PX1] });
        for (const x of [PX0 + 0.012, -0.27, -0.01]) m.box(0.022, 0.022, 0.25, { c: 'trimWhite', at: [x, -PD + 0.012, 0] });
        m.box(PX1 - PX0, 0.03, 0.03, { c: 'trimWhite', at: [PCX, -PD + 0.012, 0.25] });
        balustrade(m, [PX0 + 0.023, -PD + 0.012, 0], [-0.281, -PD + 0.012, 0]);
        balustrade(m, [PX0 + 0.012, 0.002, 0], [PX0 + 0.012, -PD + 0.023, 0]);
        bench(m, { at: [-0.4, -0.066, 0], w: 0.15 });
      });

      m.side('n', W, D, () => {
        face(m, W, H, [
          { x: -0.2, z: 0, w: 0.105, h: 0.255, door: true, c: 'doorWhite', light: 1, step: null },
          { x: 0.18, z: 0.1, w: 0.2, h: 0.18, cell: 2, bars: [2, 1] },
          { x: -0.26, z: 0.46, w: 0.13, h: 0.17, cell: 0 },
          { x: 0.22, z: 0.46, w: 0.13, h: 0.17, cell: 3 },
        ], walls);
        for (const x of [-W / 2 + 0.035, W / 2 - 0.035]) downpipe(m, x, -P + 0.02, H - 0.04, { out: 0.052 });
        heatPump(m, 0.4, -P + 0.02);
      });

      m.side('w', W, D, () => {
        face(m, D, H, [{ x: 0.12, z: 0.1, w: 0.13, h: 0.18, cell: 1 }, { x: -0.14, z: 0.46, w: 0.13, h: 0.17, cell: 2 }], walls);
        m.group({ at: [0, 0, H] }, () => gable(m, D, RISE, walls, { z: 0.06, w: 0.1, h: 0.12, cell: 3 }));
      });
      m.side('e', W, D, () => {
        face(m, D, H, [{ x: 0.22, z: 0.1, w: 0.13, h: 0.18, cell: 2 }, { x: -0.22, z: 0.46, w: 0.13, h: 0.17, cell: 1 }, { x: 0.22, z: 0.46, w: 0.13, h: 0.17, cell: 0 }], walls);
        m.group({ at: [0, 0, H] }, () => gable(m, D, RISE, walls));
        // Brick chimney breast with shoulders, its stack rising past the ridge.
        m.box(0.17, 0.05, P + 0.5, { c: 'brick', at: [0, -0.025, -P], open: 'b' });
        m.sweep([[-0.085, 0.5], [0.085, 0.5], [0.048, 0.58], [-0.048, 0.58]], 0.05, { c: 'brick', at: [0, -0.025, 0] });
        chimney(m, { w: 0.096, d: 0.07, h: H + RISE + 0.09 - 0.58, at: [0, -0.015, 0.58], pots: 1 });
      });
      gableRoof(m, { w: D, d: W, rise: RISE, ...slate, at: [0, 0, H], rz: 90, over: 0.045, overEnd: 0.035 });
      cornerBoards(m, W, D, 0, H);
    });
  });

  // Back garden behind a hedge: a small patio, a swing and a sandpit.
  m.box(0.5, 0.2, 0.012, { c: 'paving', tint: '#d0c9bb', at: [CX + 0.2, 0.48, 0.018] });
  hedge(m, [-0.9, 0.88], [0.9, 0.88], { h: 0.15, seed: 4, sprays: 3 });
  swing(m, { at: [-0.25, 0.68, 0.02], rz: 10 });
  sandpit(m, [0.7, 0.68, 0.02]);
  m.sphere(0.012, { c: 'playRed', seg: 6, rings: 3, at: [0.52, 0.6, 0.032] });

  // The drive along the west side, bins beside it.
  m.box(0.34, 1.3, 0.012, { c: 'asphalt', tint: '#7c7f86', at: [-0.66, -0.35, 0.016] });
  m.box(0.016, 1.3, 0.016, { c: 'concrete', tint: '#d9d4c8', at: [-0.482, -0.35, 0.016] });
  bin(m, { at: [-0.42, 0.22, 0.02], rz: -90 });
  bin(m, { at: [-0.42, 0.11, 0.02], rz: -90, c: 'carBlack', tint: '#9a9da3' });

  // Front garden: flags to the porch steps, hydrangeas under the bay, a letterbox, a young tree.
  const px = CX - 0.14, fy = CY - D / 2;
  m.box(0.14, 1 + fy - PD - 0.07, 0.012, { c: 'paving', tint: '#d0c9bb', at: [px, (-1 + fy - PD - 0.07) / 2, 0.018] });
  bed(m, 0.5, 0.1, [CX + BX, fy - BP - 0.08], [[-0.16, 0, 0.055, 3], [0, 0, 0.06, 3], [0.17, 0, 0.05, 3]], { seed: 23, cards: 7, light: '#e6e2f6', dark: '#7d9a80' });
  shrub(m, CX - 0.42, fy - PD - 0.07, 0.055, { cell: 0, seed: 5, cards: 6 });
  letterbox(m, [px + 0.12, -0.93, 0]);
  smallTree(m, [0.78, -0.8], { h: 0.46, r: 0.14, seed: 2 });
  return m;
}

export const models = [
  {
    id: 'family-home',
    title: 'Family home',
    category: 'homes',
    replaces: ['family-home'],
    footprint: [4, 4],
    order: 40,
    notes: 'A two-storey family house in blue-grey weatherboard with white corner boards under dark slate: a gabled two-storey bay with the attic window in its peak, a white porch with a bench and a red door, a shouldered brick chimney; an asphalt drive with the bins, hydrangeas and a young tree in front, a swing, a sandpit and a patio behind a hedge.',
    build: familyHome,
  },
];
