import { Mesh } from 'kit/mesh.js';
import { roof, chimney, downpipe } from 'kit/real.js';
import { STONE, face, dormer, leanTo, band, steps, handrail, railing, lowWall, footing, pier, bed, bin, bike, shed, washing, lantern, rooflight, onSlope } from 'models/homes/_a.js';

const SLATE = '#6f7a8c';

function townhouse() {
  const m = new Mesh();
  const W = 0.88, D = 0.84, P = 0.07, H = 0.72, RISE = 0.36, CX = -0.04, CY = -0.14;
  const K = RISE / (D / 2), PITCH = (Math.atan(K) * 180) / Math.PI;
  const TW = 0.055, UP = 0.045;
  const brick = { c: 'brick', uv: { scale: 0.75 } };
  const walls = { ...brick, gz: [0, P + H + RISE] };
  const sash = { bars: [0, 1], lintel: STONE };
  const slate = { c: 'slate', tint: SLATE };

  m.group({ at: [CX, CY, 0] }, () => {
    m.box(W + 0.024, D + 0.024, P - 0.012, { ...STONE, open: 'b' });
    m.box(W + 0.036, D + 0.036, 0.012, { ...STONE, at: [0, 0, P - 0.012] });

    // Front steps with iron handrails, and the back steps.
    m.side('s', W, D, () => {
      steps(m, -0.28, { w: 0.2, top: P, n: 3 });
      for (const s of [-1, 1]) {
        const x = -0.28 + s * 0.092;
        handrail(m, [[x, -0.01, P + 0.105], [x, -0.056, P + 0.105], [x, -0.124, P / 3 + 0.105]], [null, P, P / 3]);
      }
    });
    m.side('n', W, D, () => steps(m, 0.3, { w: 0.17, top: P, n: 3, land: 0.05 }));

    m.group({ at: [0, 0, P] }, () => {
      m.side('s', W, D, () => {
        face(m, W, H, [
          { x: -0.28, z: 0, w: 0.115, h: 0.265, door: true, c: 'doorBlack', light: 3, step: null },
          { x: 0, z: 0.1, w: 0.13, h: 0.19, cell: 0, ...sash },
          { x: 0.28, z: 0.1, w: 0.13, h: 0.19, cell: 2, ...sash },
          { x: -0.28, z: 0.46, w: 0.13, h: 0.185, cell: 1, ...sash },
          { x: 0, z: 0.46, w: 0.13, h: 0.185, cell: 3, ...sash },
          { x: 0.28, z: 0.46, w: 0.13, h: 0.185, cell: 0, ...sash },
        ], walls);
        // Stone door hood on two consoles, a lantern beside the door.
        m.box(0.2, 0.06, 0.014, { ...STONE, at: [-0.28, -0.03, 0.29] });
        for (const s of [-1, 1]) m.box(0.014, 0.04, 0.03, { ...STONE, at: [-0.28 + s * 0.082, -0.02, 0.26] });
        lantern(m, -0.17, 0.19);
        downpipe(m, 0.385, -P + 0.02, H - 0.03, { c: 'metalBlack', out: 0.037 });
      });

      m.side('n', W, D, () => {
        face(m, W, H, [
          { x: 0.3, z: 0, w: 0.105, h: 0.255, door: true, c: 'doorGreen', light: 1, step: null },
          { x: 0.1, z: 0.12, w: 0.13, h: 0.16, cell: 2, bars: [1, 1], lintel: STONE },
          { x: 0.22, z: 0.46, w: 0.13, h: 0.185, cell: 3, ...sash },
          { x: -0.2, z: 0.46, w: 0.13, h: 0.185, cell: 1, ...sash },
        ], walls);
        downpipe(m, 0.385, -P + 0.02, H - 0.03, { c: 'metalBlack', out: 0.037 });
      });

      // Gable walls rise past the slates as parapets with stone copings, corbelled shoulders and ridge stacks.
      for (const side of ['w', 'e']) {
        m.side(side, W, D, () => {
          const items = side === 'w'
            ? [{ x: 0.22, z: 0.1, w: 0.13, h: 0.19, cell: 3, ...sash }, { x: -0.2, z: 0.3, w: 0.1, h: 0.2, cell: 1, ...sash }]
            : [{ x: -0.22, z: 0.1, w: 0.13, h: 0.19, cell: 1, ...sash }, { x: -0.22, z: 0.46, w: 0.13, h: 0.185, cell: 0, ...sash }, { x: 0.22, z: 0.46, w: 0.13, h: 0.185, cell: 2, ...sash }];
          face(m, D, H, items, walls);
          m.group({ at: [0, 0, H] }, () => {
            const a = D / 2;
            m.poly([[-a, 0, 0], [a, 0, 0], [a, 0, UP], [0, 0, RISE + UP], [-a, 0, UP]], walls);
            for (const s of [1, -1]) {
              const pts = [[s * a, TW, 0], [0, TW, RISE], [0, TW, RISE + UP], [s * a, TW, UP]];
              m.poly(s > 0 ? pts : pts.reverse(), { ...walls, g: 0.6 });
              m.box(0.065, TW + 0.008, 0.085, { ...brick, at: [s * (a + 0.0175), TW / 2, UP - 0.085] });
              m.box(0.073, TW + 0.02, 0.014, { ...STONE, at: [s * (a + 0.0175), TW / 2, UP] });
            }
            m.sweep([[-a, UP], [0, RISE + UP], [a, UP], [a, UP + 0.014], [0, RISE + UP + 0.014], [-a, UP + 0.014]], TW + 0.02, { ...STONE, at: [0, TW / 2, 0] });
            m.group({ at: [0, TW / 2 + 0.002, RISE - 0.04], rz: 90 }, () => chimney(m, { w: TW + 0.016, d: 0.15, h: 0.17, c: 'brick', pots: 2 }));
          });
        });
      }
      roof(m, { type: 'gable', w: D, d: W, rise: RISE, ...slate, at: [0, 0, H], rz: 90, over: 0.03, overEnd: -TW + 0.012, gutter: 'metalBlack' });
      // The string course stops at the stair window, which crosses it.
      band(m, W, D, 0.34, 0.014, STONE, 0.006, { w: [[-0.25, -0.15]] });

      // A white dormer on the front slope, a rooflight on the back one.
      m.side('s', W, D, () => m.group({ at: [0, 0.1, H + K * 0.1 + 0.012] }, () => dormer(m, { kMain: K, ...slate, glazing: { cell: 0, bars: [1, 1] } })));
      onSlope(m, [-0.18, 0.2, H + K * (D / 2 - 0.2) + 0.012], 'n', PITCH, () => rooflight(m));
    });

    // Scullery lean-to on the back wall: brick, a slate roof, a window to the yard.
    m.side('n', W, D, () => {
      const xc = -0.21, w = 0.38, out = 0.26, zw = 0.34, k = 0.3, zl = zw - k * out;
      m.group({ at: [xc, -out, 0] }, () => face(m, w, zl, [{ x: 0.02, z: 0.13, w: 0.13, h: 0.11, cell: 2, bars: [1, 0], lintel: STONE }], walls));
      m.quad([xc + w / 2, -out, 0], [xc + w / 2, 0, 0], [xc + w / 2, 0, zw], [xc + w / 2, -out, zl], walls);
      m.quad([xc - w / 2, 0, 0], [xc - w / 2, -out, 0], [xc - w / 2, -out, zl], [xc - w / 2, 0, zw], walls);
      leanTo(m, xc, zw, w, { out: out + 0.03, drop: k * (out + 0.03), ...slate, gutter: 'metalBlack' });
    });
  });

  // Back yard behind brick walls: flags, a shed, the washing line, a bed; bins in the side passage.
  const yard = { ...brick, h: 0.17 }, EX = 0.714, BY = 0.964, flags = { c: 'paving', tint: '#cbc4b6' };
  m.box(2 * EX - 0.04, BY - 0.28 - 0.02, 0.012, { ...flags, at: [0, (BY + 0.28 - 0.02) / 2, 0.018] });
  m.box(EX - 0.02 - (CX + W / 2), D, 0.012, { ...flags, at: [(EX - 0.02 + CX + W / 2) / 2, CY, 0.018] });
  lowWall(m, [-EX, BY], [EX, BY], yard);
  lowWall(m, [-EX, -0.56], [-EX, BY], yard);
  lowWall(m, [EX, -0.56], [EX, BY], yard);
  for (const x of [-EX, EX]) pier(m, [x, BY], { ...brick, h: 0.2 });
  shed(m, { at: [-0.5225, 0.74, 0.01], rz: 90 });
  washing(m, [-0.3, 0.78], [0.5, 0.78]);
  bin(m, { at: [0.59, 0.1, 0.03], rz: -90 });
  bin(m, { at: [0.59, 0.0, 0.03], rz: -90, c: 'metalBlue', tint: '#7f8894' });
  bed(m, 0.5, 0.09, [0.38, 0.865, 0.022], [[-0.12, 0, 0.055, 0], [0.12, 0, 0.06, 3]], { seed: 21, cards: 6 });

  // Front yard behind a dwarf wall: a gate, gravel, a planted bed, a bike.
  const dwarf = { ...brick, h: 0.1 }, FY = -0.964;
  const gx = CX - 0.28;
  lowWall(m, [-EX, FY], [gx - 0.1, FY], dwarf);
  lowWall(m, [gx + 0.1, FY], [EX, FY], dwarf);
  lowWall(m, [-EX, FY], [-EX, -0.56], dwarf);
  lowWall(m, [EX, FY], [EX, -0.56], dwarf);
  // The walls stand on a stone course that runs out to the edge of the tile, open at the gate.
  const IN = 0.032, X = 0.749, Y = 0.999;
  for (const s of [-1, 1]) footing(m, s > 0 ? EX - IN : -X, -Y, s > 0 ? X : IN - EX, Y);
  footing(m, IN - EX, BY - IN, EX - IN, Y);
  footing(m, IN - EX, -Y, gx - 0.1 + IN, FY + IN);
  footing(m, gx + 0.1 - IN, -Y, EX - IN, FY + IN);
  for (const [x, y] of [[-EX, FY], [EX, FY], [gx - 0.1, FY], [gx + 0.1, FY]]) pier(m, [x, y], brick);
  railing(m, [gx + 0.1, FY + 0.031, 0.02], [gx + 0.1, FY + 0.2, 0.02], { h: 0.105 });
  m.box(0.82, 0.2, 0.012, { c: 'gravel', tint: '#cfc6b4', at: [0.23, -0.69, 0.016] });
  bed(m, 0.82, 0.1, [0.23, -0.85], [[-0.3, 0, 0.05, 0], [-0.08, 0, 0.058, 3], [0.14, 0, 0.05, 1], [0.33, 0, 0.056, 3]], { seed: 3, cards: 6 });
  bed(m, 0.2, 0.3, [-0.54, -0.74], [[0, 0.02, 0.075, 1]], { seed: 9 });
  bike(m, { at: [0.2, -0.61, 0.028], lean: -9 });
  return m;
}

export const models = [
  {
    id: 'townhouse',
    title: 'Townhouse',
    category: 'homes',
    replaces: ['townhouse'],
    footprint: [3, 4],
    order: 20,
    notes: 'A tall red-brick town house on a stone base: two storeys of sash windows under stone lintels, a slate roof between parapet gables with ridge stacks, a white dormer, steps with iron handrails up to a black door under a stone hood; a walled front yard with a gate, a bed and a bike, a scullery, a shed and the washing line in the brick-walled yard behind.',
    build: townhouse,
  },
];
