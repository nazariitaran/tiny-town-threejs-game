// The roundabout (3 × 3 tiles, arms at the middle of each side) and the pieces that fill what it leaves open:
// the island's planting and the corner blocks' wedges.
import { Mesh, hash } from 'kit/mesh.js';
import { Surface, HI, KERB_IN as K, LINE as L, STONE, arc, steps, ngon, patch } from 'models/roads/_lib.js';

// Radii the game drives on: cars circle at 0.93, between the lane marking and the gutter.
const ISLAND_IN = 0.25, ISLAND_KERB = 0.33, ISLAND_OUT = 0.45;
const MARK = [0.745, 0.765];
const RING_GUTTER = 1.05, RING_KERB = 1.15, RING_EDGE = 1.25;
const HALF = 1.5;

// An arm's kerb turns into the ring's on a fillet of radius 0.15 (kerb line) about F; the gutter line and the
// kerb's outer line run parallel to it, 0.1 inside and outside.
const FILLET = 0.15;
const FX = K + FILLET;
const FY = Math.sqrt((RING_KERB + FILLET) ** 2 - FX ** 2);
const F_ANGLE = (Math.atan2(FY, FX) * 180) / Math.PI;

const turn = (p, k) => {
  let [x, y] = p;
  for (let i = 0; i < ((k % 4) + 4) % 4; i++) [x, y] = [-y, x];
  return [x, y, p[2]];
};

/**
 * One line of the kerb between two arms, for the north-east quarter: from the north arm's east side at the
 * tile edge, round the fillet, along the ring, round the second fillet and out along the east arm's north
 * side. d = −0.1 the gutter line, 0 the kerb line, 0.1 the kerb's outer line. 15 points, numbered alike on every line.
 */
function kerbLine(d) {
  const r = FILLET - d;
  const pts = [[K + d, HALF], [K + d, (HALF + FY) / 2]];
  pts.push(...arc([FX, FY], r, steps(180, 180 + F_ANGLE, 3)));
  pts.push(...arc([0, 0], RING_KERB + d, steps(F_ANGLE, 90 - F_ANGLE, 4)).slice(1, -1));
  pts.push(...arc([FY, FX], r, steps(270 - F_ANGLE, 270, 3)));
  pts.push([(HALF + FY) / 2, K + d], [HALF, K + d]);
  return pts.map((p, i) => [p[0], p[1], i]);
}
const RING_FROM = 5, RING_TO = 9;

function roundabout() {
  const S = new Surface();
  const lines = [0, 1, 2, 3].map((k) => ({ gut: kerbLine(-0.1).map((p) => turn(p, k)), kin: kerbLine(0).map((p) => turn(p, k)), out: kerbLine(0.1).map((p) => turn(p, k)) }));
  for (const { gut, kin, out } of lines) {
    S.band(gut, kin, 'asphaltDark');
    S.band(kin, out, 'kerb', (i) => ({ ...HI, g: STONE[i % 2] }));
  }
  // Each arm's asphalt, from the ring's edge (a chord across the mouth) out to the tile edge.
  for (let k = 0; k < 4; k++) {
    const north = lines[k].gut.slice(RING_TO), south = lines[(k + 3) % 4].gut.slice(0, RING_FROM + 1);
    S.poly([...north, ...south], 'asphalt');
  }
  // The carriageway ring, the over-run apron and the island's kerb.
  const round = steps(90 - F_ANGLE, 450 - F_ANGLE, 24);
  const rim = [];
  lines.forEach(({ gut }, k) => {
    for (let i = RING_TO; i >= RING_FROM; i--) rim.push([gut[i][0], gut[i][1], k * 90 + 90 - F_ANGLE + ((RING_TO - i) * (2 * F_ANGLE - 90)) / 4]);
  });
  rim.push([rim[0][0], rim[0][1], 450 - F_ANGLE]);
  const apronOut = arc([0, 0], ISLAND_OUT, round), kerbOut = arc([0, 0], ISLAND_KERB, round), kerbIn = arc([0, 0], ISLAND_IN, round);
  S.band(apronOut, rim, 'asphalt');
  S.band(kerbOut, apronOut, 'brickPath', (i) => ({ g: i % 2 ? 1 : 0.55 }));
  S.band(kerbIn, kerbOut, 'kerb', (i) => ({ ...HI, g: STONE[i % 2] }));

  // Lane marking: sixteen dashes, with a gap on each arm's axis.
  for (let i = 0; i < 16; i++) {
    const a = 5.625 + i * 22.5;
    S.paint([...arc([0, 0], MARK[0], [a, a + 11.25]), ...arc([0, 0], MARK[1], [a + 11.25, a])], 'paintWhite');
  }
  for (let k = 0; k < 4; k++) {
    S.frame({ turn: k }, () => {
      // A kerbed splitter between the arm's two lanes, the centre line beyond it, and a broken give-way
      // line across the entry lane (on the left of a car driving in).
      S.paint([[1.14, 0], [1.175, -0.035], [1.4, -L], [1.4, L], [1.175, 0.035]], 'kerb', HI);
      S.paintRect(1.4, -L, HALF, L, 'paintWhite');
      for (const [a0, a1] of [[-2.6, -6.4], [-8.2, -12], [-13.8, -17.4]]) {
        S.paint([...arc([0, 0], 1.055, [a0, a1]), ...arc([0, 0], 1.09, [a1, a0])], 'paintWhite');
      }
    });
  }
  // Arrows on the driving lane, clockwise (traffic keeps left), a manhole on the inner lane and two drain grates.
  for (let k = 0; k < 4; k++) {
    S.frame({ turn: k }, () => {
      const c = [0.9 * Math.SQRT1_2, 0.9 * Math.SQRT1_2], t = [Math.SQRT1_2, -Math.SQRT1_2], n = [Math.SQRT1_2, Math.SQRT1_2];
      const at = (u, v) => [c[0] + t[0] * u + n[0] * v, c[1] + t[1] * u + n[1] * v];
      S.paint([at(0.02, -0.05), at(0.1, 0), at(0.02, 0.05)], 'paintWhite');
      S.paint([at(-0.1, -0.016), at(0.02, -0.016), at(0.02, 0.016), at(-0.1, 0.016)], 'paintWhite');
    });
  }
  S.paint(ngon(-0.42, 0.43, 0.05, 8, 22.5), 'manhole', { g: 0.4 });
  for (const { gut, kin } of [lines[0], lines[2]]) {
    S.paint(patch(gut[6], gut[7], kin[6], kin[7], 0.3, 0.7, 0.36, 1), 'metalDark', { g: 0.2 });
    S.paint(patch(gut[6], gut[7], kin[6], kin[7], 0.37, 0.63, 0.48, 0.88), 'manhole', { g: 0 });
  }
  return S.toMesh({ open: (x, y) => Math.max(Math.abs(x), Math.abs(y)) > HALF - 1e-5 });
}

/** The corner block's wedge in the roundabout's frame, north-east quarter: the kerb's outer line and the block corner. */
const wedgeOutline = () => [...kerbLine(0.1).map(([x, y]) => [x, y]), [HALF, HALF]];
// The north-west block, about its own centre.
const toBlock = ([x, y]) => [-y + 1, x - 1];

function cornerPavement() {
  const S = new Surface();
  // The pavement tile's running bond over the whole block, then everything the roundabout covers is cut away.
  for (let row = 0; row < 4; row++) {
    const y = -0.5 + row * 0.25;
    const cuts = row % 2 ? [-0.5, -0.375, -0.125, 0.125, 0.375, 0.5] : [-0.5, -0.25, 0, 0.25, 0.5];
    for (let i = 0; i < cuts.length - 1; i++) S.rect(cuts[i], y, cuts[i + 1], y + 0.25, (i + (row % 2 ? 1 : 0)) % 2 ? 'pavementAlt' : 'pavement', HI);
  }
  const line = kerbLine(0.1).map(toBlock);
  const hub = toBlock([0.5, 0.5]);
  for (let i = 0; i < line.length - 1; i++) S.paint([hub, line[i], line[i + 1]], null);
  return S.toMesh({ open: (x, y) => !(x < -0.5 + 1e-5 || y > 0.5 - 1e-5) });
}

function cornerGrass() {
  const S = new Surface();
  S.poly(wedgeOutline().map(toBlock), 'grassField', HI);
  return S.toMesh({ walls: false });
}

function islandGrass() {
  const S = new Surface();
  S.fan([0, 0], arc([0, 0], ISLAND_IN, steps(90 - F_ANGLE, 450 - F_ANGLE, 24)), 'grassField', HI);
  const m = S.toMesh({ walls: false });
  // A round bed of bark with a clipped shrub in the middle and a ring of low flowers.
  m.cyl(0.19, 0.008, { c: 'mulch', sides: 14, at: [0, 0, 0.02], g: [0.3, 0.9] });
  m.lathe([[0.07, 0], [0.094, 0.045], [0.088, 0.1], [0.05, 0.16], [0, 0.19]], { c: 'hedge', sides: 8, at: [0, 0, 0.026], smooth: 'all' });
  m.sphere(0.027, { c: 'hedgeDark', at: [0, 0, 0.222], seg: 6, rings: 4 });
  const colours = ['flowerRed', 'flowerYellow', 'flowerWhite', 'flowerPink', 'flowerPurple'];
  for (let i = 0; i < 10; i++) {
    const a = ((i * 36 + 8) * Math.PI) / 180, r = 0.148 + 0.012 * (hash(i, 3) - 0.5);
    const x = r * Math.cos(a), y = r * Math.sin(a);
    m.cone(0.03, 0.026, { c: 'leafDark', sides: 5, at: [x, y, 0.027], rz: i * 31 });
    m.blob(0.018, { c: colours[i % 5], detail: 0, seed: i + 20, at: [x, y, 0.054], s: [1.2, 1.2, 0.75] });
  }
  return m;
}

const piece = (id, order, title, notes, build) => ({ id, title, category: 'roads', replaces: [id], footprint: null, order, notes, ground: false, ao: false, build });

export const builders = { roundabout, cornerPavement, cornerGrass, islandGrass };

export const models = [
  piece('roundabout', 40, 'Roundabout', 'Three by three tiles: a two-lane ring with a dashed lane marking and clockwise arrows, a brick over-run apron round the island kerb, kerbed splitters and give-way lines on the four arms, kerbstones in two tones, drain grates and a manhole.', roundabout),
  piece('roundabout-island-grass', 41, 'Roundabout: island planting', 'The disc that fills the island: grass at ground level, a bark bed with a clipped shrub and a ring of low flowers.', islandGrass),
  piece('roundabout-corner', 42, 'Roundabout: corner pavement', 'The pavement wedge of the north-west corner block, in the pavement tile\'s running bond, cut to the roundabout\'s kerb.', cornerPavement),
  piece('roundabout-corner-grass', 43, 'Roundabout: corner grass', 'The same wedge as flat grass at ground level, no walls.', cornerGrass),
];
