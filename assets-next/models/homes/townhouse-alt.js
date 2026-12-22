import { Mesh } from 'kit/mesh.js';
import { roof, chimney, downpipe } from 'kit/real.js';
import { STONE, face, gable, leanTo, steps, railing, boardFence, hedge, bed, pot, smallTree, bin, parasolSet, lantern, meterBox, tap, rooflight, onSlope } from 'models/homes/_a.js';

const SAGE = '#c3d0b6';
const DEG = 180 / Math.PI;

function townhouseAlt() {
  const m = new Mesh();
  const W = 0.8, D = 0.94, P = 0.05, H = 0.72, RISE = 0.36, CX = 0.03, CY = -0.05;
  const K = RISE / (W / 2), PITCH = Math.atan(K) * DEG;
  const walls = { c: 'plaster', tint: SAGE, gz: [0, P + H + RISE] };
  const slate = { c: 'slate', tint: '#5a5f68' };
  const base = { c: 'concrete', tint: '#b9b4a8' };
  const BX = 0.15, BW = 0.34, FW = 0.2, BD = 0.085, HB = 0.3;

  m.group({ at: [CX, CY, 0] }, () => {
    m.box(W + 0.02, D + 0.02, P, { ...base, open: 'b' });
    m.side('s', W, D, () => {
      steps(m, -0.22, { w: 0.19, top: P, n: 2, run: 0.04, land: 0.07 });
      m.extrude([[BX - BW / 2 - 0.01, 0], [BX - FW / 2 - 0.006, -BD - 0.01], [BX + FW / 2 + 0.006, -BD - 0.01], [BX + BW / 2 + 0.01, 0]], P, { ...base, capBottom: false });
    });
    m.side('n', W, D, () => steps(m, 0.12, { w: 0.34, top: P, n: 2, run: 0.04, land: 0.05 }));

    m.group({ at: [0, 0, P] }, () => {
      m.side('s', W, D, () => {
        face(m, W, H, [
          { x: -0.22, z: 0, w: 0.115, h: 0.265, door: true, c: 'doorYellow', light: 0, step: null },
          { x: -0.22, z: 0.46, w: 0.12, h: 0.17, cell: 1, shutters: 'metalGreen' },
          { x: BX, z: 0.36, w: 0.17, h: 0.25, cell: 3, bars: [1, 2], sill: null },
        ], walls);
        m.group({ at: [0, 0, H] }, () => gable(m, W, RISE, walls, { z: 0.07, w: 0.1, h: 0.13, cell: 2 }));

        // Slated canopy on two brackets over the door, a lantern beside it.
        leanTo(m, -0.22, 0.335, 0.19, { out: 0.1, drop: 0.04, ...slate, gutter: null, over: 0.012, th: 0.008, fb: 0.01 });
        for (const s of [-1, 1]) m.bar([-0.22 + s * 0.09, -0.004, 0.25], [-0.22 + s * 0.09, -0.088, 0.288], 0.008, { c: 'trimWhite' });
        lantern(m, -0.115, 0.19);

        // Canted bay: three glazed facets; its flat roof is the balcony of the room above.
        const corners = [[BX - BW / 2, 0], [BX - FW / 2, -BD], [BX + FW / 2, -BD], [BX + BW / 2, 0]];
        const glazing = [{ w: 0.062, bars: [0, 1], cell: 3 }, { w: 0.14, bars: [1, 1], cell: 0 }, { w: 0.062, bars: [0, 1], cell: 2 }];
        for (let i = 0; i < 3; i++) {
          const a = corners[i], b = corners[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
          m.group({ at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0], rz: Math.atan2(b[1] - a[1], b[0] - a[0]) * DEG }, () => {
            face(m, len, HB, [{ x: 0, z: 0.1, h: 0.17, ...glazing[i] }], walls);
          });
        }
        m.extrude([[BX - BW / 2 - 0.016, 0], [BX - FW / 2 - 0.008, -BD - 0.016], [BX + FW / 2 + 0.008, -BD - 0.016], [BX + BW / 2 + 0.016, 0]], 0.04, { c: 'trimWhite', at: [0, 0, HB], capBottom: false });
        const rail = [[BX - BW / 2 - 0.006, -0.004], [BX - FW / 2 - 0.003, -BD - 0.007], [BX + FW / 2 + 0.003, -BD - 0.007], [BX + BW / 2 + 0.006, -0.004]];
        for (let i = 0; i < 3; i++) railing(m, [...rail[i], HB + 0.04], rail[i + 1], { h: 0.12, gap: 0.042 });
      });

      m.side('n', W, D, () => {
        face(m, W, H, [
          { x: 0.12, z: 0, w: 0.26, h: 0.265, cell: 0, bars: [1, 0], sill: null },
          { x: -0.2, z: 0.1, w: 0.14, h: 0.17, cell: 2 },
          { x: 0.18, z: 0.46, w: 0.14, h: 0.17, cell: 0 },
          { x: -0.2, z: 0.46, w: 0.14, h: 0.17, cell: 1 },
        ], walls);
        m.group({ at: [0, 0, H] }, () => gable(m, W, RISE, walls, { z: 0.07, w: 0.1, h: 0.13, cell: 1 }));
        m.box(0.3, 0.04, 0.012, { ...STONE, at: [0.12, -0.012, -0.012] });
      });

      m.side('e', D, W, () => {
        face(m, D, H, [
          { x: -0.24, z: 0.1, w: 0.14, h: 0.17, cell: 1 },
          { x: 0.2, z: 0.1, w: 0.14, h: 0.17, cell: 0 },
          { x: -0.24, z: 0.46, w: 0.14, h: 0.17, cell: 3 },
          { x: 0.2, z: 0.46, w: 0.14, h: 0.17, cell: 2 },
        ], walls);
        downpipe(m, D / 2 - 0.035, -P + 0.02, H - 0.05, { out: 0.057 });
      });
      m.side('w', D, W, () => {
        face(m, D, H, [
          { x: -0.2, z: 0.1, w: 0.14, h: 0.17, cell: 3 },
          { x: 0.25, z: 0.46, w: 0.14, h: 0.17, cell: 0 },
          { x: -0.2, z: 0.46, w: 0.11, h: 0.13, cell: 1, bars: [1, 0] },
        ], walls);
        meterBox(m, 0.3, 0.06);
        tap(m, 0.05, 0.08);
        downpipe(m, -D / 2 + 0.035, -P + 0.02, H - 0.05, { out: 0.057 });
      });

      roof(m, { type: 'gable', w: W, d: D, rise: RISE, ...slate, at: [0, 0, H], over: 0.05, overEnd: 0.045 });
      chimney(m, { w: 0.075, d: 0.095, h: RISE + 0.07, c: 'brick', at: [-0.13, 0.22, H], pots: 1 });

      // Solar panels on the east slope, a rooflight on the west one.
      onSlope(m, [0.2, -0.04, H + K * 0.2 + 0.012], 'e', PITCH, () => {
        m.box(0.4, 0.42, 0.012, { c: 'metalMid' });
        for (let i = -1; i <= 1; i++) for (const j of [-0.5, 0.5]) m.decal(0.124, 0.2, { c: 'glassDark', tint: '#56648a', at: [i * 0.131, j * 0.207, 0.015] });
      });
      onSlope(m, [-0.2, -0.18, H + K * 0.2 + 0.012], 'w', PITCH, () => rooflight(m));
    });
  });

  // Patio behind: flags, a parasol table, a board fence round the back garden, bins in the side passage.
  m.box(0.74, 0.38, 0.012, { c: 'paving', tint: '#d6cdbb', at: [CX - 0.03, 0.65, 0.018] });
  parasolSet(m, { at: [0.2, 0.7, 0.03], rz: 20, canopy: '#d8c592' });
  boardFence(m, [-0.7, 0.95], [0.7, 0.95]);
  boardFence(m, [-0.7, 0.42], [-0.7, 0.95], { ends: 'a' });
  boardFence(m, [0.7, 0.42], [0.7, 0.95], { ends: 'a' });
  bin(m, { at: [-0.55, 0.3, 0.02], rz: 90 });
  bin(m, { at: [-0.55, 0.19, 0.02], rz: 90, c: 'carBlack', tint: '#9a9da3' });
  bed(m, 0.4, 0.09, [-0.44, 0.88], [[-0.1, 0, 0.055, 0], [0.1, 0, 0.06, 3]], { seed: 31, cards: 6 });

  // Front garden: clipped hedges either side of the flagged path, a bay tree by the steps, a small tree.
  const px = CX - 0.22;
  m.box(0.13, 0.38, 0.012, { c: 'paving', tint: '#d6cdbb', at: [px, -0.81, 0.018] });
  hedge(m, [-0.67, -0.9], [px - 0.11, -0.9], { seed: 2 });
  hedge(m, [px + 0.11, -0.9], [0.67, -0.9], { seed: 7 });
  pot(m, [px + 0.12, -0.6, 0.02], { r: 0.026, h: 0.04, plant: 0.042, cell: 1, tall: 1.25, seed: 5 });
  bed(m, 0.42, 0.09, [CX + BX, -0.69], [[-0.1, 0, 0.05, 3], [0.09, 0, 0.055, 3]], { seed: 11, cards: 6 });
  smallTree(m, [-0.52, -0.66], { h: 0.44, r: 0.13, seed: 6 });
  return m;
}

export const models = [
  {
    id: 'townhouse-alt',
    title: 'Townhouse (rendered)',
    category: 'homes',
    replaces: ['townhouse-alt'],
    footprint: [3, 4],
    order: 21,
    notes: 'A gable-fronted town house in sage render under dark slate: a canted bay whose flat roof is an iron-railed balcony, a yellow door under a slated canopy, solar panels and a rooflight, a brick stack; clipped hedges, a bay tree and a small tree in front, a flagged patio with a parasol table inside a board fence behind.',
    build: townhouseAlt,
  },
];
