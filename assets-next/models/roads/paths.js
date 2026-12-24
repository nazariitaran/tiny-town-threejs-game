// The pavement tile (one 0.5 cell) and the garden-path pieces.
import { Mesh, hash } from 'kit/mesh.js';
import { Surface, HI, Z_KERB, finish } from 'models/roads/_lib.js';

// One repeat of its texture: the grain, or the slabs' bond, carries on from tile to tile in both directions.
// Its sides take the same material, so the tile is one draw.
const pavementTile = (surface) => () => {
  const S = new Surface();
  S.rect(-0.25, -0.25, 0.25, 0.25, surface, { ...HI, wall: surface });
  return S.toMesh();
};

const PATH_BASE = Z_KERB;
const PATH_TOP = 0.032;
const GRAVEL = { z: 0.028 };
const STONES = ['slab', 'slabB'];
const EDGE = 0.027;

/** A run of raked gravel between two raised concrete edgings. */
function walkwayArm() {
  const S = new Surface();
  S.rect(-0.125 + EDGE, -0.25, 0.125 - EDGE, 0.25, 'gravel', GRAVEL);
  for (const side of [-1, 1]) S.rect(side * 0.125, -0.25, side * (0.125 - EDGE), 0.25, 'edging', { z: PATH_TOP });
  return S.toMesh({ base: PATH_BASE });
}

/** The threshold where runs meet: a square of crazy paving in stone, level with the edgings. */
function walkwayHub() {
  const S = new Surface();
  S.rect(-0.125, -0.125, 0.125, 0.125, 'flag', { z: PATH_TOP });
  return S.toMesh({ base: PATH_BASE });
}

/** A riven stone set in the lawn: one uneven seven-sided slab with a worn, sloping edge. */
function steppingStone(m, x, y, r, rz, squash, sw) {
  const n = 7, h = PATH_TOP - PATH_BASE;
  const ring = (k, z) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 2 * Math.PI, rr = r * k * (0.86 + 0.28 * hash(i, Math.round(r * 1000), 5));
    return [rr * Math.cos(a), rr * squash * Math.sin(a), z];
  });
  const foot = ring(1, 0), top = ring(0.84, h), o = finish(sw);
  m.group({ at: [x, y, PATH_BASE], rz }, () => {
    for (let i = 1; i < n - 1; i++) m.tri(top[0], top[i], top[i + 1], o);
    for (let i = 0; i < n; i++) m.quad(foot[i], foot[(i + 1) % n], top[(i + 1) % n], top[i], { ...o, g: [0.2, 0.9] });
  });
}

function stonesArm() {
  const m = new Mesh();
  steppingStone(m, -0.012, -0.185, 0.058, 12, 0.82, STONES[0]);
  steppingStone(m, 0.02, -0.06, 0.05, 70, 0.9, STONES[1]);
  steppingStone(m, -0.018, 0.062, 0.056, -20, 0.8, STONES[0]);
  steppingStone(m, 0.014, 0.188, 0.052, 40, 0.88, STONES[1]);
  return m;
}

function stonesHub() {
  const m = new Mesh();
  steppingStone(m, 0, 0, 0.085, 8, 0.92, STONES[0]);
  steppingStone(m, 0.088, 0.082, 0.026, 30, 0.9, STONES[1]);
  steppingStone(m, -0.09, -0.076, 0.03, -15, 0.85, STONES[1]);
  return m;
}

const piece = (id, order, title, notes, build, extra = {}) => ({ id, title, category: 'roads', replaces: [id], footprint: null, order, notes, ground: false, ao: false, build, ...extra });

export const models = [
  piece('pavement-tile', 30, 'Pavement tile', 'One 0.5 cell of pavement in fine rolled tarmac, one repeat of the texture, so the surface carries on from tile to tile without a joint.', pavementTile('footway')),
  piece('pavement-slabs-tile', 31, 'Pavement tile: slabs', 'One 0.5 cell of pavement in stone slabs, one repeat of their bond, at the same level as the tarmac: the joints are in the texture alone.', pavementTile('paving')),
  piece('walkway-hub', 90, 'Garden path: hub', 'Where path runs meet: a threshold of crazy paving in stone, 0.25 square and 0.012 thick, level with the runs\' edgings.', walkwayHub, { ground: true }),
  piece('walkway-arm', 91, 'Garden path: run', 'A run of gravel path, 0.25 wide and 0.5 long, between two raised concrete edgings.', walkwayArm, { ground: true }),
  piece('walkway-stones-hub', 92, 'Stepping stones: hub', 'One large riven stepping stone with two small ones beside it, for where stone paths meet.', stonesHub, { ground: true }),
  piece('walkway-stones-arm', 93, 'Stepping stones: run', 'Four irregular riven stepping stones along a 0.5 run.', stonesArm, { ground: true }),
];
