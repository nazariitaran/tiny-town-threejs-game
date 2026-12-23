import { Mesh } from 'kit/mesh.js';
import { tuft } from 'models/street/_lib.js';

function postbox() {
  const m = new Mesh();
  // A 16-sided pillar with a flat on the front (−y), 1.6 m tall and 0.46 m across.
  const N = 16, R = 0.029, FACE = R * Math.cos(Math.PI / N);
  const red = { c: 'postRed', sides: N };
  m.lathe([[0.032, 0], [0.032, 0.046], [0.0295, 0.05]], { c: 'postBlack', sides: N, capBottom: false, capTop: false });
  m.lathe([[R, 0.05], [R, 0.163]], { ...red, capBottom: false, capTop: false });
  // Cap: a moulded rim, then a shallow dome with a small boss.
  m.lathe([[R, 0.163], [0.0335, 0.167], [0.0335, 0.175], [0.031, 0.178]], { ...red, capBottom: false, capTop: false });
  m.lathe([[0.031, 0.178], [0.025, 0.19], [0.013, 0.1975], [0, 0.2]], { ...red, smooth: 'all', capBottom: false });

  // Front: a hooded posting slot and the white collection plate. Plain below, for the royal cypher.
  m.group({ at: [0, -FACE, 0] }, () => {
    m.box(0.03, 0.007, 0.004, { c: 'postRed', at: [0, -0.002, 0.1565], g: [0.6, 1] });
    m.panel(0.024, 0.006, { c: 'black', at: [0, -0.004, 0.15] });
    m.box(0.02, 0.0045, 0.021, { c: 'plate', at: [0, -0.00225, 0.119] });
    for (const z of [0.1335, 0.129, 0.1245]) m.panel(0.014, 0.0016, { c: 'postBlack', at: [0, -0.0085, z] });
  });

  // Grass growing against the base at the back.
  tuft(m, { at: [0.012, 0.035, 0.018], n: 4, h: 0.026, r: 0.004, seed: 3 });
  tuft(m, { at: [-0.014, 0.032, 0.018], n: 3, h: 0.02, r: 0.003, seed: 7, c: 'grassDry' });
  return m;
}

export const models = [
  {
    id: 'postbox',
    title: 'Postbox',
    category: 'street',
    replaces: ['postbox', 'postbox-vr', 'postbox-evii', 'postbox-gr', 'postbox-eviii', 'postbox-gvir', 'postbox-ciiir'],
    footprint: [1, 1],
    order: 40,
    notes: 'A British pillar box at true size (1.6 m tall, 0.46 m across): a red 16-sided pillar on a black base, a moulded cap with a shallow dome, a hooded posting slot and a white collection plate on the front (−y). The front flat is plain between z 0.06 and 0.11: the royal cypher relief goes there at integration (flat at y = −0.0284, 0.0113 wide).',
    build: postbox,
  },
];
