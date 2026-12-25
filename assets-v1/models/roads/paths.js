// The pavement tile (one 0.5 cell) and the garden-path pieces.
import { Mesh } from 'kit/mesh.js';
import { Surface, HI, Z_KERB } from 'models/roads/_lib.js';

// Two courses of 0.25 slabs in running bond: the upper course is shifted half a slab, and both the pattern
// and the corners on the edges carry on into the next tile in either direction.
function pavementTile() {
  const S = new Surface();
  const A = 'pavement', B = 'pavementAlt';
  S.rect(-0.25, -0.25, 0, 0, A, HI);
  S.rect(0, -0.25, 0.25, 0, B, HI);
  S.rect(-0.25, 0, -0.125, 0.25, B, HI);
  S.rect(-0.125, 0, 0.125, 0.25, A, HI);
  S.rect(0.125, 0, 0.25, 0.25, B, HI);
  S.pin(-0.125, -0.25).pin(0.125, -0.25).pin(0, 0.25);
  return S.toMesh();
}

const PATH_BASE = Z_KERB;
const PATH_TOP = 0.032;
const GRAVEL = { z: 0.029 };
const EDGE = 0.027;

/** A gravel run with a stone edging down both long sides; a few darker patches of gravel. */
function walkwayArm() {
  const S = new Surface();
  S.rect(-0.125 + EDGE, -0.25, 0.125 - EDGE, 0.25, 'walkway', GRAVEL);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const y = -0.25 + i * 0.125;
      S.rect(side * 0.125, y, side * (0.125 - EDGE), y + 0.125, 'walkwayStone', { z: PATH_TOP, g: (i + (side > 0 ? 1 : 0)) % 2 ? 1 : 0.5 });
    }
  }
  S.paint([[-0.06, -0.17], [-0.015, -0.185], [0.0, -0.14], [-0.045, -0.125]], 'walkway', { ...GRAVEL, g: 0.35 });
  S.paint([[0.02, 0.03], [0.07, 0.045], [0.06, 0.09], [0.015, 0.08]], 'walkway', { ...GRAVEL, g: 0.2 });
  S.paint([[-0.05, 0.16], [-0.01, 0.15], [0.0, 0.19], [-0.04, 0.2]], 'walkway', { ...GRAVEL, g: 0.4 });
  return S.toMesh({ base: PATH_BASE });
}

/** The stone threshold where runs meet: four slabs laid as a pinwheel round a small middle stone. */
function walkwayHub() {
  const S = new Surface();
  const a = 0.125, k = 0.03;
  const stone = (x0, y0, x1, y1, g) => S.rect(x0, y0, x1, y1, 'walkwayStone', { z: PATH_TOP, g });
  stone(-a, -a, k, -k, 1);
  stone(k, -a, a, k, 0.5);
  stone(-k, k, a, a, 1);
  stone(-a, -k, -k, a, 0.5);
  S.rect(-k, -k, k, k, 'walkway', GRAVEL);
  return S.toMesh({ base: PATH_BASE });
}

function steppingStone(m, x, y, r, rz, squash, g) {
  m.cyl(r, PATH_TOP - PATH_BASE, { c: 'walkwayStone', sides: 7, at: [x, y, PATH_BASE], rz, s: [1, squash, 1], g, r2: r * 0.9 });
}

function stonesArm() {
  const m = new Mesh();
  steppingStone(m, -0.012, -0.185, 0.058, 12, 0.82, [0.5, 1]);
  steppingStone(m, 0.02, -0.06, 0.05, 70, 0.9, [0.3, 0.85]);
  steppingStone(m, -0.018, 0.062, 0.056, -20, 0.8, [0.5, 1]);
  steppingStone(m, 0.014, 0.188, 0.052, 40, 0.88, [0.35, 0.9]);
  return m;
}

function stonesHub() {
  const m = new Mesh();
  steppingStone(m, 0, 0, 0.085, 8, 0.92, [0.5, 1]);
  steppingStone(m, 0.088, 0.082, 0.026, 30, 0.9, [0.3, 0.85]);
  steppingStone(m, -0.09, -0.076, 0.03, -15, 0.85, [0.35, 0.9]);
  return m;
}

const piece = (id, order, title, notes, build, extra = {}) => ({ id, title, category: 'roads', replaces: [id], footprint: null, order, notes, ground: false, ao: false, build, ...extra });

export const models = [
  piece('pavement-tile', 30, 'Pavement tile', 'One 0.5 cell of pavement: 0.25 slabs in two tones laid in running bond, which carries on from tile to tile in both directions.', pavementTile),
  piece('walkway-hub', 90, 'Garden path: hub', 'Where path runs meet: a stone threshold of four slabs laid as a pinwheel round a pocket of gravel. 0.25 square, 0.012 thick.', walkwayHub, { ground: true }),
  piece('walkway-arm', 91, 'Garden path: run', 'A run of gravel path, 0.25 wide and 0.5 long, with a raised stone edging down both sides.', walkwayArm, { ground: true }),
  piece('walkway-stones-hub', 92, 'Stepping stones: hub', 'One large stepping stone with two small ones beside it, for where stone paths meet.', stonesHub, { ground: true }),
  piece('walkway-stones-arm', 93, 'Stepping stones: run', 'Four irregular stepping stones along a 0.5 run.', stonesArm, { ground: true }),
];
