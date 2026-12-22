import { Mesh } from 'kit/mesh.js';
import { signalHead, poleBase } from 'models/street/_lib.js';

function trafficLight() {
  const m = new Mesh();
  const POLE = 'metalDark';
  const top = poleBase(m, { c: POLE, r: 0.015 });
  m.cyl(0.015, 0.455 - top, { c: POLE, sides: 8, at: [0, 0, top], capBottom: false, bevel: 0.006 });
  // The head hangs in front of the pole on two brackets.
  const HY = -0.052;
  m.group({ at: [0, HY, 0.3] }, () => signalHead(m));
  for (const z of [0.325, 0.42]) m.box(0.034, 0.05, 0.016, { c: 'metalBlack', at: [0, -0.008, z] });
  m.box(0.052, 0.036, 0.012, { c: 'metalBlack', at: [0, HY, 0.496], bevel: 0.005 });
  m.lathe([[0.007, 0], [0.007, 0.012]], { c: 'chrome', sides: 6, at: [0, HY, 0.506] });

  // Pedestrian push-button box on the road side of the pole.
  m.box(0.036, 0.022, 0.056, { c: 'signYellow', at: [0, -0.022, 0.15], bevel: 0.004 });
  m.panel(0.022, 0.016, { c: 'trimDark', at: [0, -0.0365, 0.182] });
  m.lathe([[0.008, 0], [0, 0.006]], { c: 'chrome', sides: 6, smooth: 'all', at: [0, -0.033, 0.166], rx: 90 });
  return m;
}

function trafficLightHanging() {
  const m = new Mesh();
  const POLE = 'metalDark';
  const top = poleBase(m, { c: POLE, r: 0.017, h: 0.11 });
  m.cyl(0.017, 0.485 - top, { c: POLE, sides: 8, r2: 0.013, at: [0, 0, top], capBottom: false });
  m.lathe([[0.013, 0.48], [0.018, 0.487], [0.012, 0.5], [0, 0.51]], { c: POLE, sides: 8 });

  // Mast arm out over the road, with a brace under it.
  const AX = -0.168;
  m.pipe([[0, 0, 0.405], [-0.016, 0, 0.445], [-0.05, 0, 0.466], [-0.11, 0, 0.472], [AX - 0.034, 0, 0.472]], 0.0095, { c: POLE, sides: 6 });
  m.rod([0, 0, 0.345], [-0.085, 0, 0.462], 0.005, { c: POLE, sides: 4 });
  m.box(0.016, 0.016, 0.02, { c: 'metalBlack', at: [AX, 0, 0.452] });
  m.group({ at: [AX, 0, 0.255] }, () => signalHead(m, { board: false }));

  // Street-name blade on the mast.
  m.box(0.13, 0.008, 0.034, { c: 'signGreen', at: [0.082, 0, 0.385] });
  for (const s of [-1, 1]) m.panel(0.1, 0.009, { c: 'paintWhite', at: [0.086, s * 0.0072, 0.397], rz: s < 0 ? 0 : 180 });
  m.box(0.022, 0.022, 0.044, { c: 'metalBlack', at: [0, 0, 0.38] });
  return m;
}

export const models = [
  {
    id: 'traffic-light',
    title: 'Traffic light',
    category: 'street',
    replaces: ['traffic-light'],
    footprint: [1, 1],
    order: 10,
    notes: 'A pole signal: a dark three-lens head under round visors on a white-edged backboard, a cast base with a plate, and a yellow pedestrian push-button box on the road side.',
    build: trafficLight,
  },
  {
    id: 'traffic-light-hanging',
    title: 'Traffic light (mast arm)',
    category: 'street',
    replaces: ['traffic-light-hanging'],
    footprint: [1, 1],
    order: 11,
    notes: 'The mast-arm signal: a tapered pole with a braced arm reaching toward −x, the three-lens head hung from its end facing −y, and a green street-name blade on the mast.',
    build: trafficLightHanging,
  },
];
