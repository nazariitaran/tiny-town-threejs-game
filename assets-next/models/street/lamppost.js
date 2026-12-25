import { Mesh } from 'kit/mesh.js';
import { leafMass } from 'kit/flora.js';

const IRON = 'metalBlack';

function lamppost() {
  const m = new Mesh();
  // Cast-iron column: a moulded base, a slender tapered shaft with a collar, a ladder bar.
  m.lathe([[0.024, 0], [0.018, 0.09], [0.021, 0.099], [0.011, 0.116]], { c: IRON, sides: 8, capBottom: false, capTop: false });
  m.lathe([[0.011, 0.116], [0.0066, 0.56]], { c: IRON, sides: 8, capBottom: false, capTop: false, smooth: 'all' });
  m.lathe([[0.008, 0.499], [0.0108, 0.506], [0.0075, 0.515]], { c: IRON, sides: 6, capBottom: false, capTop: false });
  m.rod([-0.032, 0, 0.482], [0.032, 0, 0.482], 0.003, { c: IRON, sides: 4 });

  // Swan neck toward the road, with a scroll in its crook.
  const LY = -0.13, LZ = 0.606, CY = -0.065, CZ = 0.607, CR = 0.065;
  const neck = [[0, 0, 0.552]];
  for (let i = 0; i <= 9; i++) {
    const a = (i / 9) * Math.PI;
    neck.push([0, CY + Math.cos(a) * CR, CZ + Math.sin(a) * CR]);
  }
  m.pipe(neck, 0.005, { c: IRON, sides: 4 });
  const scroll = [];
  for (let i = 0; i <= 8; i++) {
    const a = ((-25 + (i / 8) * 320) * Math.PI) / 180, r = 0.033 - i * 0.0026;
    scroll.push([0, -0.036 + Math.cos(a) * r, 0.612 + Math.sin(a) * r]);
  }
  m.pipe(scroll, 0.0024, { c: IRON, sides: 3 });

  // Pendant lantern: a spun canopy over an opal glass bowl.
  m.group({ at: [0, LY, 0] }, () => {
    m.lathe([[0.031, 0.567], [0.03, 0.574], [0.011, 0.593], [0.007, 0.61]], { c: IRON, sides: 10, capBottom: false });
    m.lathe([[0, 0.532], [0.016, 0.538], [0.0255, 0.5675]], { c: 'lampGlass', sides: 10, smooth: 'all', capTop: false });
  });

  // A hanging basket on a bracket on the pavement side.
  const BY = 0.07, BZ = 0.372;
  m.pipe([[0, 0.006, 0.434], [0, 0.045, 0.44], [0, BY, 0.432]], 0.0026, { c: IRON, sides: 4 });
  for (const [dx, dy] of [[0.021, 0], [-0.0105, 0.018], [-0.0105, -0.018]]) m.rod([dx, BY + dy, BZ + 0.006], [0, BY, 0.431], 0.0011, { c: IRON, sides: 3, capTop: false, capBottom: false });
  m.lathe([[0.007, BZ - 0.016], [0.02, BZ - 0.006], [0.024, BZ + 0.008]], { c: 'planks', tint: '#7a5a40', sides: 6, capTop: false, at: [0, BY, 0] });
  leafMass(m, { at: [0, BY, BZ + 0.012], r: [0.027, 0.027, 0.018], cards: 9, cell: 3, size: 0.042, seed: 6, detail: 0, dark: '#7d9a66', droop: 0.3 });
  return m;
}

export const models = [
  {
    id: 'lamppost',
    title: 'Lamppost',
    category: 'street',
    replaces: ['lamppost'],
    footprint: [1, 1],
    order: 20,
    notes: 'A heritage street lamp, 5.4 m tall: a slender black cast-iron column on a moulded base, a swan-neck bracket with a scroll curving toward −y and a pendant lantern with an opal bowl (lampGlass). A ladder bar and a hanging flower basket on the pavement side.',
    build: lamppost,
  },
];
