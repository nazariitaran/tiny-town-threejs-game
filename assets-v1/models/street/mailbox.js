import { Mesh } from 'kit/mesh.js';
import { pixelText } from 'kit/arch.js';
import { tuft } from 'models/street/_lib.js';

function tunnel(hw, wall, rise, segs) {
  const pts = [[-hw, 0], [hw, 0]];
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI;
    pts.push([Math.cos(a) * hw, wall + Math.sin(a) * rise]);
  }
  return pts;
}

function mailbox() {
  const m = new Mesh();
  // Post with an arm and a brace under the box.
  m.box(0.034, 0.034, 0.158, { c: 'woodMid', at: [0, 0.018, 0], bevel: 0.005, open: 'b' });
  m.box(0.03, 0.15, 0.016, { c: 'woodMid', at: [0, -0.012, 0.142], g: [0.2, 0.8] });
  m.bar([0, 0.006, 0.075], [0, -0.062, 0.14], 0.02, { c: 'woodDark' });

  // The box: a tunnel with its door on −y.
  const HW = 0.04, LEN = 0.14, Z = 0.158, Y = -0.012;
  m.sweep(tunnel(HW, 0.034, 0.04, 6), LEN, { c: 'metalLight', at: [0, Y, Z], smooth: true });
  m.sweep(tunnel(HW + 0.004, 0.036, 0.042, 6), 0.008, { c: 'metalWhite', at: [0, Y - LEN / 2 - 0.002, Z - 0.002] });
  m.box(0.012, 0.008, 0.012, { c: 'metalRed', at: [0, Y - LEN / 2 - 0.009, Z + 0.052] });
  // Flag, raised.
  m.box(0.005, 0.01, 0.07, { c: 'metalRed', at: [HW + 0.004, Y - 0.03, Z + 0.022] });
  m.box(0.005, 0.036, 0.024, { c: 'metalRed', at: [HW + 0.004, Y - 0.017, Z + 0.07] });
  m.lathe([[0.007, 0], [0, 0.005]], { c: 'brass', sides: 6, at: [HW + 0.005, Y - 0.03, Z + 0.028], ry: 90 });
  // House number on the other side.
  m.group({ at: [-HW, Y, Z + 0.007], rz: -90 }, () => {
    pixelText(m, '12', { px: 0.0042, c: 'trimDark', at: [0, 0, 0] });
  });

  // Newspaper tube under the arm.
  m.group({ at: [0, -0.03, 0.112], rx: 90 }, () => {
    m.lathe([[0.02, -0.05], [0.02, 0.05]], { c: 'signYellow', sides: 8, capTop: false });
    m.lathe([[0.012, 0.03], [0.012, 0.062]], { c: 'chalk', sides: 6 });
    m.lathe([[0.0195, 0.049], [0.012, 0.0495]], { c: 'trimDark', sides: 8, capTop: false, capBottom: false });
  });

  // Grass and a daisy at the foot.
  tuft(m, { at: [0.012, 0.004, 0.015], n: 5, h: 0.05, r: 0.024, seed: 2 });
  tuft(m, { at: [-0.03, 0.036, 0.015], n: 4, h: 0.036, r: 0.012, seed: 5, c: 'leafLight' });
  m.rod([0.04, -0.022, 0.015], [0.046, -0.03, 0.062], 0.003, { c: 'stem', sides: 3 });
  m.lathe([[0, 0], [0.014, 0.004], [0, 0.007]], { c: 'flowerWhite', sides: 6, at: [0.046, -0.03, 0.06], rx: 35 });
  m.sphere(0.0055, { c: 'flowerCentre', seg: 5, rings: 3, at: [0.046, -0.034, 0.067] });
  return m;
}

export const models = [
  {
    id: 'mailbox',
    title: 'Mailbox',
    category: 'street',
    replaces: ['mailbox'],
    footprint: [1, 1],
    order: 50,
    notes: 'An American kerbside mailbox: a galvanised tunnel box with its door on −y on a braced wooden post, a raised red flag, the house number on its side, a yellow newspaper tube under it, and grass with a daisy at the foot.',
    build: mailbox,
  },
];
