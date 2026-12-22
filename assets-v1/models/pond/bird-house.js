import { Mesh } from 'kit/mesh.js';
import { face } from 'models/pond/_lib.js';

const DECK = 0.024; // deck top
const HALF = 0.19; // the raft's half size, logs included

// Courses of slate on a gable roof with its ridge along y, drawn from the wall top (z = 0).
function slateRoof(m, { w, d, rise, over, overEnd, th, lip, rows }) {
  const a = w / 2;
  const len = Math.hypot(a, rise);
  const n = [rise / len, a / len];
  const E = [a + over, (-over * rise) / a];
  const P = (u) => [E[0] * u, rise + (E[1] - rise) * u];
  const L = d / 2 + overEnd;
  const right = [];
  for (let j = 0; j < rows; j++) {
    const lo0 = P(1 - j / rows), hi = P(1 - (j + 1) / rows);
    const lo = [lo0[0] + n[0] * lip, lo0[1] + n[1] * lip];
    right.push(lo, hi);
    for (const s of [1, -1]) {
      const q = (pt, y) => [s * pt[0], y, pt[1]];
      m.quad(q(lo, -s * L), q(lo, s * L), q(hi, s * L), q(hi, -s * L), { c: 'roofSlate', g: [1, 0.35] });
      const foot = j === 0 ? [lo0[0], lo0[1] - th] : lo0;
      m.quad(q(foot, -s * L), q(foot, s * L), q(lo, s * L), q(lo, -s * L), { c: 'roofSlate', g: j === 0 ? 0.3 : 0 });
    }
  }
  const top = [...right, ...right.slice(0, -1).reverse().map(([x, z]) => [-x, z])];
  m.sweep([[E[0], E[1] - th], ...top, [-E[0], E[1] - th], [0, rise - th]], 2 * L, { c: 'trimWhite', walls: false, g: [0.3, 1] });
  for (const s of [1, -1]) {
    m.quad([s * E[0], s * L, E[1] - th], [s * E[0], -s * L, E[1] - th], [0, -s * L, rise - th], [0, s * L, rise - th], { c: 'roofSlate', g: 0 });
  }
  m.box(0.02, 2 * L + 0.008, 0.011, { c: 'roofCharcoal', at: [0, 0, rise + lip - 0.005] });
}

function birdHouse() {
  const m = new Mesh();

  // Raft: six planks across two logs that ride half out of the water.
  const LOG = 0.014, PLANKS = 6, EDGE = HALF - LOG;
  const step = (2 * HALF) / PLANKS;
  for (let k = 0; k < PLANKS; k++) {
    const y0 = -HALF + k * step, y1 = y0 + step;
    m.quad([-EDGE, y0, DECK], [EDGE, y0, DECK], [EDGE, y1, DECK], [-EDGE, y1, DECK], { c: k % 2 ? 'woodLight' : 'woodMid', g: k % 3 === 0 ? 0.7 : 1 });
  }
  for (const s of [-1, 1]) {
    face(m, [[-EDGE, s * HALF, 0.005], [EDGE, s * HALF, 0.005], [EDGE, s * HALF, DECK], [-EDGE, s * HALF, DECK]], { c: 'woodMid', g: [0, 0.5] }, null, [0, s, 0]);
    m.rod([s * EDGE, -HALF, LOG], [s * EDGE, HALF, LOG], LOG, { c: 'trunk', sides: 5, g: [0.25, 1] });
  }
  // House at the back left, gable and doorway to the front.
  const W = 0.16, D = 0.15, WALL = 0.092, RISE = 0.06, SKIRT = 0.013;
  const CX = -0.048, CY = 0.078;
  m.group({ at: [CX, CY, DECK] }, () => {
    m.box(W + 0.014, D + 0.014, SKIRT, { c: 'woodDark' });
    const x0 = -W / 2, x1 = W / 2, front = -D / 2;
    const dw = 0.03, shoulder = 0.052, crown = 0.073;
    const arch = [[dw, shoulder], [dw * 0.62, crown - 0.004], [0, crown + 0.002], [-dw * 0.62, crown - 0.004], [-dw, shoulder]];
    const wall = [[x0, 0], [-dw, 0], ...arch.slice().reverse(), [dw, 0], [x1, 0], [x1, WALL], [0, WALL + RISE], [x0, WALL]];
    m.extrude(wall, 0.01, { c: 'woodWhite', at: [0, front + 0.01, 0], rx: 90, walls: false, capBottom: false, gz: [DECK, DECK + WALL + RISE] });
    face(m, [[-dw - 0.008, front + 0.004, SKIRT], [dw + 0.008, front + 0.004, SKIRT], [dw + 0.008, front + 0.004, crown + 0.006], [-dw - 0.008, front + 0.004, crown + 0.006]], { c: 'black', g: [0, 0.5] }, null, [0, -1, 0]);
    for (const s of [-1, 1]) {
      face(m, [[s * x1, front, 0], [s * x1, -front, 0], [s * x1, -front, WALL], [s * x1, front, WALL]], { c: 'woodWhite', gz: [DECK, DECK + WALL + RISE] }, null, [s, 0, 0]);
    }
    face(m, [[x0, -front, 0], [x1, -front, 0], [x1, -front, WALL], [0, -front, WALL + RISE], [x0, -front, WALL]], { c: 'woodWhite', gz: [DECK, DECK + WALL + RISE] }, null, [0, 1, 0]);

    // vent hole and perch in the gable, a shuttered window to the right, a nest hatch at the back
    const vent = Array.from({ length: 6 }, (_, k) => [Math.cos((k * Math.PI) / 3) * 0.011, front - 0.003, WALL + 0.022 + Math.sin((k * Math.PI) / 3) * 0.011]);
    face(m, vent, { c: 'black', g: [0, 0.5] }, null, [0, -1, 0]);
    m.rod([0, front + 0.004, WALL - 0.004], [0, front - 0.034, WALL - 0.002], 0.0048, { c: 'woodMid', sides: 3, capBottom: false });
    m.side('e', W, D, () => {
      m.panel(0.054, 0.05, { c: 'woodDark', at: [0, -0.003, SKIRT + 0.02] });
      m.panel(0.038, 0.034, { c: 'glassDark', at: [0, -0.006, SKIRT + 0.028] });
    });
    m.side('n', W, D, () => {
      m.panel(0.066, 0.046, { c: 'woodMid', at: [0, -0.003, SKIRT + 0.012], g: [0.3, 1] });
      m.panel(0.012, 0.008, { c: 'brass', at: [0.02, -0.006, SKIRT + 0.031] });
    });

    m.group({ at: [0, 0, WALL] }, () => slateRoof(m, { w: W, d: D, rise: RISE, over: 0.024, overEnd: 0.022, th: 0.011, lip: 0.006, rows: 2 }));
    // a pennant on the ridge
    const mast = [0, front + 0.012, WALL + RISE];
    m.rod(mast, [mast[0], mast[1], mast[2] + 0.062], 0.0028, { c: 'woodDark', sides: 3 });
    face(m, [[0, mast[1], mast[2] + 0.06], [0, mast[1], mast[2] + 0.036], [0.04, mast[1] + 0.004, mast[2] + 0.047]], { c: 'awnRed', g: [0.3, 1] }, null, [0, -1, 0]);
  });

  // Ramp from the deck's front edge into the water, with cleats for webbed feet.
  const top = [CX, -HALF + 0.022, DECK + 0.003], drop = 0.02, run = 0.074;
  const length = Math.hypot(run, drop);
  m.group({ at: top, rx: (Math.atan2(drop, run) * 180) / Math.PI }, () => {
    m.box(0.072, length, 0.007, { c: 'woodLight', at: [0, -length / 2, -0.007], g: [0.2, 0.9] });
    for (const t of [0.2, 0.48, 0.76]) m.sweep([[-0.0055, 0], [0.0055, 0], [0, 0.006]], 0.072, { c: 'woodDark', at: [0, -length * t, 0], rz: 90 });
  });
  return m;
}

export const models = [
  {
    id: 'bird-house',
    title: 'Duck house',
    category: 'pond',
    replaces: ['bird-house'],
    footprint: [1, 1],
    order: 90,
    notes: 'A floating duck house: six planks lashed across two logs, a white boarded house at the back left with slate courses, an arched doorway, a vent and perch in the gable, a side window, a nest hatch at the back and a red pennant; a cleated ramp runs from the deck into the water. Drawn at 0.85 in the game.',
    ground: false,
    build: birdHouse,
  },
];
