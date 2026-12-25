// The roundabout (3 × 3 tiles, arms at the middle of each side) and the pieces that fill what it leaves open:
// the island's planting and the corner blocks' wedges.
import { rng } from 'kit/mesh.js';
import { leafMass, limb } from 'kit/flora.js';
import { Surface, HI, KERB_IN as K, KERB_W, LINE as L, arc, steps, ngon, finish } from 'models/roads/_lib.js';

// Radii the game drives on: cars circle at 0.93, between the lane marking and the gutter.
const ISLAND_IN = 0.25, ISLAND_KERB = 0.33, ISLAND_OUT = 0.45;
const MARK = [0.745, 0.765];
// The ring's kerb line; its gutter starts 0.1 inside it and the kerbstone's back is at r 1.25.
const RING_KERB = 1.25 - KERB_W;
const HALF = 1.5;

// An arm's kerb turns into the ring's on a fillet about F, of radius 0.05 at the kerbstone's back; the kerb and
// gutter lines run parallel to it.
const FILLET = 0.05 + KERB_W;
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
 * side. d = −0.1 the gutter line, 0 the kerb line, KERB_W the kerbstone's back.
 * 15 points, numbered alike on every line.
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
  const line = (d, k) => kerbLine(d).map((p) => turn(p, k));
  const lines = [0, 1, 2, 3].map((k) => ({ gut: line(-0.1, k), kin: line(0, k), back: line(KERB_W, k) }));
  lines.forEach(({ gut, kin, back }) => {
    S.band(gut, kin, 'gutter');
    S.band(kin, back, 'kerb', HI);
  });
  // Each arm's asphalt, from the ring's edge (a chord across the mouth) out to the tile edge.
  for (let k = 0; k < 4; k++) {
    const north = lines[k].gut.slice(RING_TO), south = lines[(k + 3) % 4].gut.slice(0, RING_FROM + 1);
    S.poly([...north, ...south], 'asphalt');
  }
  // The carriageway ring, the over-run apron in setts and the island's kerb.
  const round = steps(90 - F_ANGLE, 450 - F_ANGLE, 24);
  const rim = [];
  lines.forEach(({ gut }, k) => {
    for (let i = RING_TO; i >= RING_FROM; i--) rim.push([gut[i][0], gut[i][1], k * 90 + 90 - F_ANGLE + ((RING_TO - i) * (2 * F_ANGLE - 90)) / 4]);
  });
  rim.push([rim[0][0], rim[0][1], 450 - F_ANGLE]);
  const apronOut = arc([0, 0], ISLAND_OUT, round), kerbOut = arc([0, 0], ISLAND_KERB, round), kerbIn = arc([0, 0], ISLAND_IN, round);
  S.band(apronOut, rim, 'asphalt');
  S.band(kerbOut, apronOut, 'setts');
  S.band(kerbIn, kerbOut, 'kerb', HI);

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
  // Arrows on the driving lane, clockwise (traffic keeps left), and a manhole on the inner lane.
  for (let k = 0; k < 4; k++) {
    S.frame({ turn: k }, () => {
      const c = [0.9 * Math.SQRT1_2, 0.9 * Math.SQRT1_2], t = [Math.SQRT1_2, -Math.SQRT1_2], n = [Math.SQRT1_2, Math.SQRT1_2];
      const at = (u, v) => [c[0] + t[0] * u + n[0] * v, c[1] + t[1] * u + n[1] * v];
      S.paint([at(0.02, -0.05), at(0.1, 0), at(0.02, 0.05)], 'paintWhite');
      S.paint([at(-0.1, -0.016), at(0.02, -0.016), at(0.02, 0.016), at(-0.1, 0.016)], 'paintWhite');
    });
  }
  S.paint(ngon(-0.42, 0.43, 0.044, 8, 22.5), 'manhole', { g: 0.45 });
  // A strip of the inner lane relaid in fresh asphalt.
  S.paint([...arc([0, 0], 0.5, [196, 222]), ...arc([0, 0], 0.68, [222, 196])], 'patch');
  return S.toMesh({ open: (x, y) => Math.max(Math.abs(x), Math.abs(y)) > HALF - 1e-5 });
}

/** The corner block's wedge in the roundabout's frame, north-east quarter: the kerbstone's back and the block corner. */
const wedgeOutline = () => [...kerbLine(KERB_W).map(([x, y]) => [x, y]), [HALF, HALF]];
// The north-west block, about its own centre.
const toBlock = ([x, y]) => [-y + 1, x - 1];

function cornerWedge(sw) {
  const S = new Surface();
  S.poly(wedgeOutline().map(toBlock), sw, { ...HI, wall: sw });
  // The corners the pavement cells beside the block have on its two outer edges.
  S.pin(0, 0.5).pin(-0.5, 0);
  return S;
}

// Walled all round: its curved side meets the roundabout's kerb on corners that are not round numbers.
const cornerPavement = () => cornerWedge('footway').toMesh();
const cornerSlabs = () => cornerWedge('paving').toMesh();
const cornerGrass = () => cornerWedge('grassField').toMesh({ walls: false });

/**
 * The end of an arm no road joins, in the north arm block's frame: a kerb from side to side with rounded inner
 * corners. Its gutter lies between the asphalt and the kerbs' top, over the arm's markings.
 */
function armEnd() {
  const S = new Surface();
  const r = 0.16, end = 0.5 - KERB_W;
  const inner = (d) => [...arc([K - r, end - r], r - d, steps(0, 90, 3)), ...arc([r - K, end - r], r - d, steps(90, 180, 3))];
  S.band(inner(0.1), inner(0), 'gutter', { z: 0.014 });
  S.poly([...inner(0).reverse(), [K, 0.5], [-K, 0.5]].reverse(), 'kerb', HI);
  return S.toMesh({ open: (x) => Math.abs(x) > K - 1e-5 });
}

function islandGrass() {
  const S = new Surface();
  S.fan([0, 0], arc([0, 0], ISLAND_IN, steps(90 - F_ANGLE, 450 - F_ANGLE, 24)), 'grassField', HI);
  const m = S.toMesh({ walls: false });
  // A round bed of dug soil with a small flowering tree and a ring of low shrubs, some in flower.
  m.lathe([[0.185, 0], [0.172, 0.008], [0, 0.008]], { ...finish('bed'), sides: 14, at: [0, 0, 0.02], capBottom: false, smooth: false });
  m.lathe([[0.017, 0], [0.012, 0.03], [0.01, 0.12], [0.008, 0.2]], { c: 'bark', sides: 6, at: [0, 0, 0.026], smooth: 'all', capTop: false, capBottom: false });
  limb(m, [[0, 0, 0.14], [0.05, 0.02, 0.23]], 0.007, 0.004, { sides: 4 });
  limb(m, [[0, 0, 0.16], [-0.045, -0.03, 0.24]], 0.007, 0.004, { sides: 4 });
  const light = '#f2f6d6', dark = '#7f9a6c';
  leafMass(m, { at: [0.035, 0.015, 0.27], r: [0.085, 0.08, 0.065], cards: 10, cell: 3, size: 0.1, light, dark, seed: 31, detail: 0 });
  leafMass(m, { at: [-0.04, -0.025, 0.285], r: [0.08, 0.085, 0.065], cards: 10, cell: 3, size: 0.1, light, dark, seed: 32, detail: 0 });
  leafMass(m, { at: [0, 0.01, 0.33], r: [0.07, 0.07, 0.05], cards: 8, cell: 0, size: 0.09, light, dark: '#8aa574', seed: 33, detail: 0 });
  const rand = rng(7);
  for (let i = 0; i < 6; i++) {
    const a = (i * 60 + 12) * (Math.PI / 180), r = 0.125 + 0.012 * (rand() - 0.5), size = 0.036 + 0.008 * rand();
    leafMass(m, { at: [r * Math.cos(a), r * Math.sin(a), 0.03 + size * 0.7], r: [size * 1.15, size * 1.15, size * 0.85], cards: 5, cell: i % 2 ? 3 : 0, size: 0.06, light, dark: '#7d9a66', seed: 40 + i, detail: 0 });
  }
  return m;
}

const piece = (id, order, title, notes, build) => ({ id, title, category: 'roads', replaces: [id], footprint: null, order, notes, ground: false, ao: false, build });

export const builders = { roundabout, armEnd, cornerPavement, cornerGrass, islandGrass };

export const models = [
  piece('roundabout', 40, 'Roundabout', 'Three by three tiles: a two-lane asphalt ring with a dashed lane marking and clockwise arrows, an over-run apron of red setts round the island kerb, concrete kerbs, kerbed splitters and give-way lines on the four arms, a manhole and a relaid strip.', roundabout),
  { ...piece('roundabout-arm-end', 40.5, 'Roundabout: arm end', 'Kerb and gutter across the end of an arm no road joins, with rounded inner corners.', armEnd), replaces: [] },
  piece('roundabout-island-grass', 41, 'Roundabout: island planting', 'The disc that fills the island: grass at ground level, a round bed of soil with a small flowering tree and a ring of low shrubs.', islandGrass),
  piece('roundabout-corner', 42, 'Roundabout: corner pavement', 'The pavement wedge of the north-west corner block in footway tarmac, cut to the roundabout\'s kerb.', cornerPavement),
  piece('roundabout-corner-slabs', 42.5, 'Roundabout: corner pavement, slabs', 'The same wedge in stone slabs.', cornerSlabs),
  piece('roundabout-corner-grass', 43, 'Roundabout: corner grass', 'The same wedge as flat grass at ground level, no walls.', cornerGrass),
];
