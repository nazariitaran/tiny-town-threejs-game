// The 1 × 1 road pieces and their car-park joints, in the game's canonical frame (north = +y):
// straight N + S, corner E + S, tee E + S + W, cross all four, end S, single none.
import { Surface, HI, KERB_IN as K, KERB_W, GUTTER_IN as G, LINE as L, DASH, arc, steps, openSides, ngon, dropKerb } from 'models/roads/_lib.js';

// Frame turn k puts the frame's east on side SIDES[k].
const SIDES = 'enws';
const turnOf = (side) => SIDES.indexOf(side);

// Bars across the carriageway: four on a straight, three chunkier ones on a junction's short arms.
const ZEBRA_4 = [[-0.3, -0.21], [-0.13, -0.04], [0.04, 0.13], [0.21, 0.3]];
const ZEBRA_3 = [[-0.27, -0.165], [-0.0525, 0.0525], [0.165, 0.27]];
// A stop or give-way line ends this far short of the road's middle.
const STOP_GAP = 0.045;
// The small car park's outer bay line, from the middle of the road tile in front of it.
const BAY_EDGE = 0.2;

/** The edge strip along the frame's east side from y0 to y1: gutter and kerbstone. */
function edgeStrip(S, y0, y1) {
  S.rect(G, y0, K, y1, 'gutter');
  S.rect(K, y0, 0.5, y1, 'kerb', HI);
}

/**
 * A junction's kerb corner, in the frame's north-east: a concrete quadrant and the gutter round it,
 * about the tile corner. `dropped` makes it a crossing's corner in blister paving; its arc is lowered afterwards.
 */
function roundCorner(S, dropped) {
  const c = [0.5, 0.5];
  // The gutter's edge is a soft change of tone and turns on one corner; the kerb is the line that shows.
  const inner = arc(c, 0.5 - K, steps(180, 270, dropped ? 2 : 3)), outer = arc(c, 0.5 - G, steps(180, 270, 2));
  S.fan(c, inner, dropped ? 'tactile' : 'kerb', HI);
  S.band(inner, outer, 'gutter');
  S.fan([G, G], outer, 'asphalt');
  return dropped ? inner.slice(1, -1) : [];
}

/**
 * Kerbs, gutters and asphalt of a tile whose `open` sides ('nesw' letters) carry road; `through` = the axis
 * ('ns' / 'ew') laid as one strip. Returns the corners of its dropped kerbs.
 */
function roadBase(S, open, through = null, dropped = false) {
  const isOpen = (k) => open.includes(SIDES[k % 4]);
  const drops = [];
  for (let k = 0; k < 4; k++) {
    S.frame({ turn: k }, () => {
      const a = isOpen(k), b = isOpen(k + 1);
      if (a && b) drops.push(...roundCorner(S, dropped).map((p) => S._pt(p)));
      else if (!a && b) edgeStrip(S, G, 0.5);
      else if (a && !b) S.frame({ turn: 3, mirror: true }, () => edgeStrip(S, G, 0.5));
      else throw new Error('roadBase: a corner between two closed sides');
      if (!a) edgeStrip(S, -G, G);
      else {
        if (!through || !through.includes(SIDES[k])) S.rect(G, -G, 0.5, G, 'asphalt');
        S.pin(0.5, -L).pin(0.5, L);
      }
    });
  }
  if (through === 'ns') S.rect(-G, -0.5, G, 0.5, 'asphalt');
  else if (through === 'ew') S.rect(-0.5, -G, 0.5, G, 'asphalt');
  else S.rect(-G, -G, G, G, 'asphalt');
  return drops;
}

const white = (S, x0, y0, x1, y1) => S.paintRect(x0, y0, x1, y1, 'paintWhite');
/** In an arm's frame (the arm on the east): one dash of the centre line in that half of the tile. */
const dash = (S) => white(S, DASH[0], -L, DASH[1], L);
/** In an arm's frame: the zebra's bars across the arm, from x0 to x1 along it. */
function zebra(S, x0, x1, bars = ZEBRA_3) {
  for (const [y0, y1] of bars) white(S, x0, y0, x1, y1);
}
/** A cast-iron cover, 0.7 m across. */
function manhole(S, x, y, r = 0.044) {
  S.paint(ngon(x, y, r, 8, 22.5), 'manhole', { g: 0.45 });
}

/**
 * A tile's mesh. On the sides that join a car park it has the corners the bays have on the shared edge, and the
 * kerb corners that touch such a side are closed on both their edges: the bays lie at road level.
 */
function tileMesh(S, open, joint) {
  for (const side of joint) S.frame({ turn: turnOf(side) }, () => S.pin(0.5, -BAY_EDGE).pin(0.5, BAY_EDGE));
  return S.toMesh({ open: openSides(open), ends: openSides(joint, K) });
}

function straight({ joint = '', zebraOn = false } = {}) {
  const S = new Surface();
  roadBase(S, 'ns', 'ns');
  for (const side of 'ns') {
    S.frame({ turn: turnOf(side) }, () => {
      if (zebraOn) {
        // The approach lane (on the left of a car driving in) stops short of the crossing.
        white(S, 0.18, -G, 0.215, -STOP_GAP);
        if (!joint.includes(side)) white(S, 0.215, -L, 0.5, L);
      } else if (!joint.includes(side)) dash(S);
    });
  }
  if (zebraOn) {
    S.frame({ turn: 1 }, () => zebra(S, -0.12, 0.12, ZEBRA_4));
    // Blister paving where the crossing meets each footway.
    for (const x of [-0.5, K]) S.paintRect(x, -0.125, x + KERB_W, 0.125, 'tactile', HI);
  }
  return tileMesh(S, 'ns', joint);
}

function tee({ joint = '', zebraOn = false } = {}) {
  const S = new Surface();
  const drops = roadBase(S, 'esw', 'ew', zebraOn);
  for (const side of 'esw') {
    S.frame({ turn: turnOf(side) }, () => {
      if (zebraOn) zebra(S, 0.315, 0.47);
      else if (side !== 's') {
        if (!joint.includes(side)) dash(S);
      } else {
        // The side road gives way: a broken line across its approach lane and a triangle before it.
        if (!joint.includes(side)) white(S, 0.385, -L, 0.5, L);
        for (const y0 of [-0.3, -0.205, -0.11]) white(S, 0.305, y0, 0.35, y0 + 0.065);
        S.paint([[0.385, -0.215], [0.385, -0.13], [0.47, -0.1725]], 'paintWhite');
      }
    });
  }
  if (!zebraOn) manhole(S, -0.21, 0.16);
  return dropKerb(tileMesh(S, 'esw', joint), drops);
}

function crossRoads({ joint = '', zebraOn = false } = {}) {
  const S = new Surface();
  const drops = roadBase(S, 'nesw', null, zebraOn);
  for (const side of 'nesw') {
    S.frame({ turn: turnOf(side) }, () => {
      if (zebraOn) zebra(S, 0.315, 0.47);
      else {
        if (!joint.includes(side)) white(S, 0.385, -L, 0.5, L);
        white(S, 0.31, -G, 0.35, -STOP_GAP);
      }
    });
  }
  if (!zebraOn) manhole(S, 0, 0);
  return dropKerb(tileMesh(S, 'nesw', joint), drops);
}

// Angles about the bend's centre, the tile's south-east corner: 90° meets the east edge, 180° the south edge.
function corner({ joint = '' } = {}) {
  const S = new Surface();
  const c = [0.5, -0.5];
  const fine = steps(90, 180, 8);
  const kerbIn = arc(c, 0.5 - K, steps(90, 180, 3)), gutIn = arc(c, 0.5 - G, steps(90, 180, 4));
  const lineIn = arc(c, 0.5 - L, fine), lineOut = arc(c, 0.5 + L, fine);
  const gutOut = arc(c, 0.5 + G, fine), kerbOut = arc(c, 0.5 + K, fine), kerbBack = arc(c, 1, fine);
  S.fan(c, kerbIn, 'kerb', HI);
  S.band(kerbIn, gutIn, 'gutter');
  S.band(gutIn, lineIn, 'asphalt');
  // Two dashes, as on a straight: steps 1-2 lie in the east half, 5-6 in the south half.
  S.band(lineIn, lineOut, 'asphalt', (k) => ({ sw: ((k === 1 || k === 2) && !joint.includes('e')) || ((k === 5 || k === 6) && !joint.includes('s')) ? 'paintWhite' : 'asphalt' }));
  S.band(lineOut, gutOut, 'asphalt');
  S.band(gutOut, kerbOut, 'gutter');
  S.band(kerbOut, kerbBack, 'kerb', HI);
  for (const p of [lineIn[0], lineOut[0], lineIn[8], lineOut[8]]) S.pin(p[0], p[1]);
  return tileMesh(S, 'es', joint);
}

/** What the bend leaves open outside its kerb: its block's north-west corner, as grass or footway. */
function cornerFill(sw) {
  const S = new Surface();
  S.fan([-0.5, 0.5], arc([0.5, -0.5], 1, steps(90, 180, 8)), sw, HI);
  // The corners the pavement cells beside the block have on its two outer edges.
  S.pin(0, 0.5).pin(-0.5, 0);
  return S.toMesh({ walls: false });
}

const END_ARC = steps(0, 180, 10);

function end({ joint = '' } = {}) {
  const S = new Surface();
  const c = [0, 0];
  for (const mirror of [false, true]) S.frame({ mirror }, () => edgeStrip(S, -0.5, 0));
  S.rect(-G, -0.5, G, 0, 'asphalt');
  // The gutter's inner line is a soft change of tone, so it turns on half as many corners as the kerb.
  const road = arc(c, G, steps(0, 180, 5)), kerbIn = arc(c, K, END_ARC), edge = arc(c, 0.5, END_ARC);
  S.fan(c, road, 'asphalt');
  S.band(road, kerbIn, 'gutter');
  S.band(kerbIn, edge, 'kerb', HI);
  if (!joint.includes('s')) S.frame({ turn: 3 }, () => dash(S));
  // A trench reinstated in fresh asphalt.
  S.paintRect(0.05, -0.2, 0.25, -0.03, 'patch');
  S.pin(-L, -0.5).pin(L, -0.5);
  return tileMesh(S, 's', joint);
}

/** The grass in the two corners the round end leaves open. */
function endVerge() {
  const S = new Surface();
  const edge = arc([0, 0], 0.5, END_ARC);
  S.fan([0.5, 0.5], edge.slice(0, 6), 'grassField', HI);
  S.fan([-0.5, 0.5], edge.slice(5), 'grassField', HI);
  return S.toMesh({ walls: false });
}

function single() {
  const S = new Surface();
  const R = 0.2;
  for (let k = 0; k < 4; k++) {
    S.frame({ turn: k }, () => {
      const c = [K - R, K - R];
      const quarter = steps(0, 90, 3);
      const road = arc(c, R - (K - G), steps(0, 90, 2)), kerbIn = arc(c, R, quarter), kerbBack = arc(c, R + KERB_W, quarter);
      S.fan(c, road, 'asphalt');
      S.band(road, kerbIn, 'gutter');
      S.band(kerbIn, kerbBack, 'kerb', HI);
      S.fan([0.5, 0.5], kerbBack, 'grassField', HI);
      edgeStrip(S, -c[1], c[1]);
      S.rect(c[0], -c[1], G, c[1], 'asphalt');
    });
  }
  S.rect(-0.2, -0.2, 0.2, 0.2, 'asphalt');
  manhole(S, 0, 0);
  return S.toMesh();
}

const road = (id, order, title, notes, build) => ({ id, title, category: 'roads', replaces: [id], footprint: null, order, notes, ground: false, ao: false, build });

const JOINTS = [
  ['straight', straight, ['n', 'ns']],
  ['corner', corner, ['e', 's', 'es']],
  ['tee', tee, ['e', 's', 'es', 'w', 'ew', 'sw', 'esw']],
  ['cross', crossRoads, ['n', 'ne', 'ns', 'nes', 'nesw']],
  ['end', end, ['s']],
  ['zebra-straight', (o) => straight({ ...o, zebraOn: true }), ['n', 'ns']],
];
let jointOrder = 60;

export const builders = { straight, corner, cornerFill, tee, crossRoads, end, endVerge, single };

export const models = [
  road('road-straight', 10, 'Road: straight', 'North-south road in asphalt: a darker strip along each concrete kerbstone and a dashed centre line (two dashes a tile, half a gap at each edge). The kerb ends at the tile\'s edge.', () => straight()),
  road('road-corner', 11, 'Road: corner', 'East-south bend on a true quarter circle about the inside corner: curved kerbs, gutters and centre line. The outside corner is left open for one of the two fills.', () => corner()),
  { ...road('road-corner-grass', 11.1, 'Road: corner fill, grass', 'The outside corner a bend leaves open, as flat grass at ground level, no walls.', () => cornerFill('grassField')), replaces: [] },
  { ...road('road-corner-footway', 11.2, 'Road: corner fill, pavement', 'The same corner in footway tarmac, for a bend with pavement along its outside.', () => cornerFill('footway')), replaces: [] },
  road('road-tee', 12, 'Road: tee', 'East-south-west junction: the through road keeps its centre line, the side road gives way (broken line and triangle), concrete quadrants at the kerb corners, a manhole cover.', () => tee()),
  road('road-cross', 13, 'Road: crossroads', 'Four-way junction: a stop line on the approach lane of every arm, concrete quadrants at the kerb corners, a manhole cover in the middle.', () => crossRoads()),
  road('road-end', 14, 'Road: dead end', 'Cul-de-sac open to the south with a round end to turn in and a trench reinstated in fresh asphalt.', () => end()),
  road('road-end-verge', 15, 'Road: dead-end verge', 'The grass that fills the two corners the round end leaves open: one flat top at ground level, no walls.', endVerge),
  road('road-single', 16, 'Road: lone block', 'A lone road block closed on all sides: a rounded square of asphalt inside a kerb, with a manhole cover and grass in the four corners.', single),
  road('road-crossing', 20, 'Zebra crossing: straight', 'The straight with a zebra crossing: four bars, a stop line on each approach lane, a solid centre line up to it and buff blister paving across both footways.', () => straight({ zebraOn: true })),
  road('road-tee-zebra', 21, 'Zebra crossing: tee', 'The tee with a zebra crossing on each of its three arms; the two kerb corners are dropped to the road and laid in blister paving.', () => tee({ zebraOn: true })),
  road('road-cross-zebra', 22, 'Zebra crossing: crossroads', 'The crossroads with a zebra crossing on each of its four arms; the four kerb corners are dropped to the road and laid in blister paving.', () => crossRoads({ zebraOn: true })),
  ...JOINTS.flatMap(([piece, build, sets]) =>
    sets.map((joint) => road(`road-joint-${piece}-${joint}`, jointOrder++, `Car-park joint: ${piece} ${joint.toUpperCase()}`, `The ${piece} without its centre line on the side${joint.length > 1 ? 's' : ''} ${joint.toUpperCase().split('').join(', ')}, where it joins a car park.`, () => build({ joint })))),
];
