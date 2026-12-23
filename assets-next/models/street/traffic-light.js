import { Mesh } from 'kit/mesh.js';
import { text } from 'kit/real.js';
import { signalHead, pushButton } from 'models/street/_lib.js';

const GALV = { c: 'metal', tint: '#b4bac2' };

function trafficLight() {
  const m = new Mesh();
  // Galvanised pole with a wider root section and a flange at the ground.
  const R = 0.0085;
  m.lathe([[0.022, 0], [0.0125, 0.03], [0.0125, 0.092], [R, 0.1], [R, 0.448]], { ...GALV, sides: 8, capBottom: false, capTop: false });
  m.lathe([[R + 0.0015, 0.448], [R + 0.0015, 0.452], [0, 0.456]], { c: 'metalBlack', sides: 8 });
  // The head is clamped in front of the pole, facing the road.
  const HY = -R - 0.007, HZ = 0.296;
  m.group({ at: [0, HY, HZ] }, () => signalHead(m));
  // The clamps end inside the pole: their sides never lie under its side facets.
  for (const z of [HZ + 0.012, HZ + 0.118]) m.box(0.014, 0.013, 0.008, { c: 'metalBlack', at: [0, -0.0105, z] });
  pushButton(m, R, 0.132);
  return m;
}

function trafficLightHanging() {
  const m = new Mesh();
  // Tapered steel mast on a square transformer base.
  m.box(0.042, 0.042, 0.058, { ...GALV, open: 'b' });
  m.lathe([[0.021, 0.058], [0.015, 0.066]], { ...GALV, sides: 8, capBottom: false, capTop: false });
  m.lathe([[0.015, 0.066], [0.0095, 0.572]], { ...GALV, sides: 8, capBottom: false, capTop: false });
  m.lathe([[0.011, 0.572], [0.011, 0.576], [0, 0.582]], { ...GALV, sides: 8 });

  // The arm sweeps up and out over the road from a clamped flange, with a gusset under it.
  const AX = -0.198, AZ = 0.55;
  m.lathe([[0.0125, 0], [0.0125, 0.02]], { ...GALV, sides: 8, at: [0, 0, 0.5] });
  m.pipe([[0, 0, 0.51], [-0.03, 0, 0.526], [-0.075, 0, 0.541], [-0.135, 0, 0.549], [-0.236, 0, AZ]], 0.0065, { ...GALV, sides: 5 });
  m.rod([-0.004, 0, 0.47], [-0.062, 0, 0.534], 0.0035, { ...GALV, sides: 4 });

  // The head hangs from the end of the arm on a drop bracket.
  const H = 0.138;
  m.box(0.01, 0.012, 0.022, { c: 'metalBlack', at: [AX, -0.006, AZ - 0.022] });
  // The backplate's back keeps 0.004 behind the arm's rear facet, which crosses its top edge.
  m.group({ at: [AX, 0.007, AZ - 0.016 - H] }, () => signalHead(m, { board: 'signYellow' }));

  // Street-name blade on the mast, lettered on both faces.
  m.box(0.12, 0.004, 0.03, { c: 'signGreen', at: [0.074, 0, 0.43] });
  // The blade's bracket: from inside the mast, clear of its front and back facets, into the end of the blade.
  m.box(0.011, 0.014, 0.012, { c: 'metalBlack', at: [0.0105, 0, 0.439] });
  for (const rz of [0, 180]) {
    m.group({ at: [0.076, 0, 0.4385], rz }, () => {
      m.group({ at: [0, -0.002, 0] }, () => text(m, 'MILL LN', { h: 0.0125, c: 'paintWhite' }));
    });
  }
  pushButton(m, 0.0135, 0.132);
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
    notes: 'A pole-mounted signal at true size (3.6 m): a slim galvanised pole with a root section, a black three-aspect head with cowl visors on a white-bordered backing board facing −y, and a yellow pedestrian push-button unit.',
    build: trafficLight,
  },
  {
    id: 'traffic-light-hanging',
    title: 'Traffic light (mast arm)',
    category: 'street',
    replaces: ['traffic-light-hanging'],
    footprint: [1, 1],
    order: 11,
    notes: 'A mast-arm signal: a tapered galvanised mast on a square base, an arm sweeping out toward −x with a gusset, the three-aspect head with a yellow-bordered backplate hung from its end facing −y, a green street-name blade (MILL LN) and a push-button unit.',
    build: trafficLightHanging,
  },
];
