import { Mesh } from 'kit/mesh.js';

function lamppost() {
  const m = new Mesh();
  const IRON = 'metalBlack';
  // Cast base, a brass collar and a tapered pole.
  m.lathe([[0.052, 0], [0.052, 0.036], [0.036, 0.05], [0.027, 0.066], [0.025, 0.125]], { c: IRON, sides: 8, capTop: false });
  m.lathe([[0.034, 0.124], [0.034, 0.14], [0.018, 0.154]], { c: 'brass', sides: 8, capTop: false, capBottom: false });
  m.cyl(0.018, 0.41, { c: IRON, r2: 0.011, sides: 6, at: [0, 0, 0.15], capTop: false, capBottom: false });
  m.lathe([[0.019, 0.55], [0.019, 0.564], [0.009, 0.576]], { c: 'brass', sides: 6, capTop: false, capBottom: false });
  // Ladder rest.
  m.rod([-0.05, 0, 0.455], [0.05, 0, 0.455], 0.0055, { c: IRON, sides: 4 });

  // Swan-neck arm toward the road, with a scroll under it.
  const LY = -0.15;
  m.pipe([[0, 0, 0.56], [0, 0, 0.612], [0, -0.022, 0.65], [0, -0.062, 0.664], [0, -0.108, 0.656], [0, -0.14, 0.636], [0, LY, 0.606]], 0.0105, { c: IRON, sides: 5 });
  m.pipe([[0, 0, 0.585], [0, -0.03, 0.592], [0, -0.052, 0.616], [0, -0.046, 0.642]], 0.005, { c: IRON, sides: 4 });

  // Hexagonal lantern.
  m.group({ at: [0, LY, 0] }, () => {
    m.lathe([[0.05, 0.582], [0.03, 0.602], [0.007, 0.624]], { c: IRON, sides: 6, capTop: false });
    m.lathe([[0.021, 0.524], [0.038, 0.586]], { c: 'lampGlass', sides: 6, capTop: false, smooth: false });
    m.lathe([[0, 0.506], [0.024, 0.527]], { c: IRON, sides: 6, capTop: false });
  });

  // Hanging flower basket on the pavement side.
  const BY = 0.092;
  m.rod([0, 0, 0.49], [0, BY + 0.012, 0.49], 0.005, { c: IRON, sides: 4 });
  m.rod([0, 0.006, 0.44], [0, 0.06, 0.486], 0.004, { c: IRON, sides: 3 });
  m.rod([0, BY, 0.49], [0, BY, 0.435], 0.003, { c: IRON, sides: 3 });
  m.group({ at: [0, BY, 0] }, () => {
    m.lathe([[0.012, 0.366], [0.034, 0.384], [0.042, 0.414]], { c: 'woodDark', sides: 7, capTop: false });
    m.blob(0.04, { c: 'leaf', detail: 0, seed: 4, jitter: 0.08, at: [0, 0, 0.418], s: [1, 1, 0.6] });
    m.blob(0.018, { c: 'flowerPink', detail: 0, seed: 2, at: [0.022, -0.018, 0.436] });
    m.blob(0.017, { c: 'flowerRed', detail: 0, seed: 3, at: [-0.025, -0.006, 0.434] });
    m.blob(0.016, { c: 'flowerYellow', detail: 0, seed: 5, at: [0.004, 0.027, 0.436] });
  });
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
    notes: 'A cast-iron street lamp: a tapered pole on a turned base with brass collars, a swan-neck arm with a scroll curving toward −y, a hanging lantern (lampGlass) and a flower basket on a bracket behind.',
    build: lamppost,
  },
];
