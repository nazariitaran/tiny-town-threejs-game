import { Mesh } from 'kit/mesh.js';
import { text } from 'kit/real.js';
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
  const TIMBER = { c: 'planks', tint: '#8f7a62', uv: { rot: 90, scale: 0.35 } };
  // A 4 × 4 timber post with a chamfered top, an arm under the box and a brace.
  const PY = 0.0143, Z = 0.112;
  m.box(0.0135, 0.0135, 0.128, { ...TIMBER, at: [0, PY, 0], bevel: 0.002, open: 'b' });
  m.box(0.012, 0.07, 0.009, { c: 'planks', tint: '#8f7a62', uv: { scale: 0.35 }, at: [0, -0.012, Z - 0.009] });
  m.bar([0, PY - 0.004, 0.062], [0, -0.034, Z - 0.008], 0.009, { ...TIMBER });

  // The box: a painted steel tunnel with its door on −y, a latch and a raised flag.
  const HW = 0.0125, LEN = 0.062, Y = -0.014;
  m.sweep(tunnel(HW, 0.015, 0.0125, 6), LEN, { c: 'garageGrey', at: [0, Y, Z], smooth: true, g: [0.4, 1] });
  // The door is 0.0045 thick, so its back, which shows round the rim, cannot flicker through its front.
  m.sweep(tunnel(HW + 0.0012, 0.0155, 0.0135, 6), 0.0045, { c: 'garageGrey', at: [0, Y - LEN / 2 - 0.00125, Z - 0.0006], g: [0, 0.6] });
  m.box(0.004, 0.006, 0.005, { c: 'metalDark', at: [0, Y - LEN / 2 - 0.0045, Z + 0.0215] });
  const FX = HW + 0.0045;
  m.rod([HW - 0.002, Y - 0.012, Z + 0.011], [FX + 0.001, Y - 0.012, Z + 0.011], 0.0016, { c: 'metalDark', sides: 4 });
  m.box(0.0015, 0.004, 0.03, { c: 'metalRed', at: [FX, Y - 0.012, Z + 0.008] });
  m.box(0.0015, 0.014, 0.01, { c: 'metalRed', at: [FX, Y - 0.007, Z + 0.03] });
  // House number on the other side.
  m.group({ at: [-HW, Y, Z + 0.005], rz: -90 }, () => text(m, '12', { h: 0.0085, c: 'black' }));

  // Long grass round the foot of the post.
  tuft(m, { at: [0.008, 0.008, 0.018], n: 5, h: 0.03, r: 0.007, seed: 2 });
  tuft(m, { at: [-0.009, 0.022, 0.018], n: 4, h: 0.024, r: 0.005, seed: 5, c: 'grassDry' });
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
    notes: 'An American kerbside mailbox at true size (1.3 m to the flag): a grey steel tunnel box with its door and latch on −y on a braced 4 × 4 timber post, a raised red flag, the house number 12 on its side, long grass round the foot.',
    build: mailbox,
  },
];
