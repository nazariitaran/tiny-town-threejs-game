import { Mesh } from 'kit/mesh.js';
import { tuft } from 'models/street/_lib.js';

function postbox() {
  const m = new Mesh();
  const N = 12, R = 0.05;
  // A 12-sided pillar with a flat face on the front (−y).
  const FACE = R * Math.cos(Math.PI / N);
  m.lathe([[0.061, 0], [0.061, 0.034], [0.054, 0.044]], { c: 'postBlack', sides: N, capTop: false });
  m.lathe([[R, 0.042], [R, 0.186]], { c: 'postRed', sides: N, capTop: false, capBottom: false });
  m.lathe([[R + 0.0045, 0.042], [R + 0.0045, 0.058], [R, 0.064]], { c: 'postRed', sides: N, capTop: false, capBottom: false, g: [0, 0.6] });
  // Cap: a rim, then a shallow dome.
  m.lathe([[R, 0.184], [0.059, 0.19], [0.059, 0.2], [0.053, 0.206]], { c: 'postRed', sides: N, capTop: false, capBottom: false });
  m.lathe([[0.053, 0.206], [0.044, 0.222], [0.026, 0.234], [0, 0.24]], { c: 'postRed', sides: N, smooth: 'all' });

  // Front: the posting slot under a hood, and the collection plate.
  m.group({ at: [0, -FACE, 0] }, () => {
    m.box(0.05, 0.012, 0.007, { c: 'postRed', at: [0, -0.003, 0.176], g: [0.6, 1] });
    m.panel(0.04, 0.009, { c: 'postBlack', at: [0, -0.004, 0.165], g: 0.1 });
    m.box(0.03, 0.005, 0.022, { c: 'plate', at: [0, -0.0025, 0.134] });
    m.panel(0.022, 0.003, { c: 'postBlack', at: [0, -0.009, 0.148] });
    m.panel(0.022, 0.003, { c: 'postBlack', at: [0, -0.009, 0.141] });
  });

  // A dandelion growing against the base at the back.
  tuft(m, { at: [0.03, 0.062, 0.015], n: 4, h: 0.04, r: 0.008, seed: 3, c: 'leafLight' });
  m.rod([0.03, 0.064, 0.015], [0.036, 0.074, 0.058], 0.003, { c: 'stem', sides: 3 });
  m.sphere(0.0095, { c: 'flowerYellow', seg: 6, rings: 3, at: [0.0365, 0.075, 0.06], s: [1, 1, 0.7] });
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
    notes: 'A British pillar box: a round red pillar on a black base, a rimmed domed cap, a hooded posting slot and a pale collection plate on the front. A dandelion grows at the back of the base. The front is plain between z 0.07 and 0.13: the seven royal cypher reliefs are re-attached there at integration.',
    build: postbox,
  },
];
