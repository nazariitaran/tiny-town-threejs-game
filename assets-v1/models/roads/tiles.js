// The 1 × 1 road pieces and their car-park joints, in the game's canonical frame (north = +y):
// straight N + S, corner E + S, tee E + S + W, cross all four, end S, single none.
import { Surface, HI, KERB_IN as K, GUTTER_IN as G, LINE as L, STONE, DASH, arc, steps, openSides, ngon, patch } from 'models/roads/_lib.js';

// Frame turn k puts the frame's east on side SIDES[k].
const SIDES = 'enws';
const turnOf = (side) => SIDES.indexOf(side);

// Bars across the carriageway: four on a straight, three chunkier ones on a junction's short arms.
const ZEBRA_4 = [[-0.3, -0.21], [-0.13, -0.04], [0.04, 0.13], [0.21, 0.3]];
const ZEBRA_3 = [[-0.27, -0.165], [-0.0525, 0.0525], [0.165, 0.27]];
// A stop or give-way line ends this far short of the road's middle.
const STOP_GAP = 0.045;

function stone(S, x0, y0, x1, y1, tone) {
  S.rect(x0, y0, x1, y1, 'kerb', { ...HI, g: STONE[tone] });
}

/** A junction's rounded kerb corner, in the frame's north-east: kerb to r 0.1, gutter to r 0.2 about the tile corner. */
function roundCorner(S) {
  const c = [0.5, 0.5];
  const inner = arc(c, 0.5 - K, steps(180, 270, 3)), outer = arc(c, 0.5 - G, steps(180, 270, 3));
  S.fan(c, inner, 'kerb', HI);
  S.band(inner, outer, 'asphaltDark');
  S.fan([G, G], outer, 'asphalt');
}

/** Kerbs, gutters and asphalt of a tile whose `open` sides ('nesw' letters) carry road; `through` = the axis ('ns' / 'ew') laid as one strip. */
function roadBase(S, open, through = null) {
  const isOpen = (k) => open.includes(SIDES[k % 4]);
  for (let k = 0; k < 4; k++) {
    S.frame({ turn: k }, () => {
      const a = isOpen(k), b = isOpen(k + 1);
      if (a && b) roundCorner(S);
      else if (!a && b) {
        S.rect(G, G, K, 0.5, 'asphaltDark');
        stone(S, K, G, 0.5, 0.5, 1);
      } else if (a && !b) {
        S.rect(G, G, 0.5, K, 'asphaltDark');
        stone(S, G, K, 0.5, 0.5, 0);
      } else throw new Error('roadBase: a corner between two closed sides');
      if (!a) {
        S.rect(G, -G, K, G, 'asphaltDark');
        stone(S, K, -G, 0.5, 0, 1);
        stone(S, K, 0, 0.5, G, 0);
      } else {
        if (!through || !through.includes(SIDES[k])) S.rect(G, -G, 0.5, G, 'asphalt');
        S.pin(0.5, -L).pin(0.5, L);
      }
    });
  }
  if (through === 'ns') S.rect(-G, -0.5, G, 0.5, 'asphalt');
  else if (through === 'ew') S.rect(-0.5, -G, 0.5, G, 'asphalt');
  else S.rect(-G, -G, G, G, 'asphalt');
}

const white = (S, x0, y0, x1, y1) => S.paintRect(x0, y0, x1, y1, 'paintWhite');
/** In an arm's frame (the arm on the east): one dash of the centre line in that half of the tile. */
const dash = (S) => white(S, DASH[0], -L, DASH[1], L);
/** In an arm's frame: the zebra's bars across the arm, from x0 to x1 along it. */
function zebra(S, x0, x1, bars = ZEBRA_3) {
  for (const [y0, y1] of bars) white(S, x0, y0, x1, y1);
}
/** A drain grate set in the gutter against the kerb of the frame's east side, centred on y. */
function grate(S, y) {
  S.paintRect(K - 0.062, y - 0.05, K, y + 0.05, 'metalDark', { g: 0.2 });
  S.paintRect(K - 0.05, y - 0.038, K - 0.012, y + 0.038, 'manhole', { g: 0 });
}
function manhole(S, x, y, r = 0.05) {
  S.paint(ngon(x, y, r, 8, 22.5), 'manhole', { g: 0.4 });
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
    // Tactile paving where the crossing meets each kerb.
    for (const x of [-0.5, K]) S.paintRect(x, -0.12, x + 0.5 - K, 0.12, 'paintYellow', HI);
  } else grate(S, 0.15);
  return S.toMesh({ open: openSides('ns') });
}

function tee({ joint = '', zebraOn = false } = {}) {
  const S = new Surface();
  roadBase(S, 'esw', 'ew');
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
  return S.toMesh({ open: openSides('esw') });
}

function crossRoads({ joint = '', zebraOn = false } = {}) {
  const S = new Surface();
  roadBase(S, 'nesw');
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
  return S.toMesh({ open: openSides('nesw') });
}

// Angles about the bend's centre, the tile's south-east corner: 90° meets the east edge, 180° the south edge.
function corner({ joint = '' } = {}) {
  const S = new Surface();
  const c = [0.5, -0.5];
  const fine = steps(90, 180, 8);
  const kerbIn = arc(c, 0.5 - K, steps(90, 180, 3)), gutIn = arc(c, 0.5 - G, steps(90, 180, 4));
  const lineIn = arc(c, 0.5 - L, fine), lineOut = arc(c, 0.5 + L, fine);
  const gutOut = arc(c, 0.5 + G, fine), kerbOut = arc(c, 0.5 + K, fine), edge = arc(c, 1, fine);
  S.fan(c, kerbIn, 'kerb', HI);
  S.band(kerbIn, gutIn, 'asphaltDark');
  S.band(gutIn, lineIn, 'asphalt');
  // Two dashes, as on a straight: steps 1-2 lie in the east half, 5-6 in the south half.
  S.band(lineIn, lineOut, 'asphalt', (k) => ({ sw: ((k === 1 || k === 2) && !joint.includes('e')) || ((k === 5 || k === 6) && !joint.includes('s')) ? 'paintWhite' : 'asphalt' }));
  S.band(lineOut, gutOut, 'asphalt');
  S.band(gutOut, kerbOut, 'asphaltDark');
  S.band(kerbOut, edge, 'kerb', (k) => ({ ...HI, g: STONE[k % 2] }));
  S.fan([-0.5, 0.5], edge, 'pavement', HI);
  // A drain grate in the outer gutter, against the kerb.
  S.paint(patch(gutOut[3], gutOut[4], kerbOut[3], kerbOut[4], 0.2, 0.8, 0.36, 1), 'metalDark', { g: 0.2 });
  S.paint(patch(gutOut[3], gutOut[4], kerbOut[3], kerbOut[4], 0.3, 0.7, 0.48, 0.88), 'manhole', { g: 0 });
  for (const p of [lineIn[0], lineOut[0], lineIn[8], lineOut[8]]) S.pin(p[0], p[1]);
  return S.toMesh({ open: openSides('es') });
}

const END_ARC = steps(0, 180, 10);

function end({ joint = '' } = {}) {
  const S = new Surface();
  const c = [0, 0];
  for (const mirror of [false, true]) {
    S.frame({ mirror }, () => {
      S.rect(G, -0.5, K, 0, 'asphaltDark');
      stone(S, K, -0.5, 0.5, -0.25, mirror ? 1 : 0);
      stone(S, K, -0.25, 0.5, 0, mirror ? 0 : 1);
    });
  }
  S.rect(-G, -0.5, G, 0, 'asphalt');
  const road = arc(c, G, END_ARC), kerbIn = arc(c, K, END_ARC), edge = arc(c, 0.5, END_ARC);
  S.fan(c, road, 'asphalt');
  S.band(road, kerbIn, 'asphaltDark');
  S.band(kerbIn, edge, 'kerb', (k) => ({ ...HI, g: STONE[k % 2] }));
  if (!joint.includes('s')) S.frame({ turn: 3 }, () => dash(S));
  S.paintRect(0.05, -0.2, 0.25, -0.03, 'asphaltPatch');
  S.frame({ mirror: true }, () => grate(S, -0.3));
  S.pin(-L, -0.5).pin(L, -0.5);
  return S.toMesh({ open: openSides('s') });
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
      const c = [0.5 - R - (0.5 - K), 0.5 - R - (0.5 - K)];
      const road = arc(c, R - (K - G), steps(0, 90, 3)), kerbIn = arc(c, R, steps(0, 90, 4));
      S.fan(c, road, 'asphalt');
      S.band(road, kerbIn, 'asphaltDark');
      S.fan([0.5, 0.5], kerbIn, 'kerb', HI);
      S.add([[0.5, c[1]], [0.5, 0.5], kerbIn[0]], 'kerb', HI);
      S.add([[0.5, 0.5], [c[0], 0.5], kerbIn[4]], 'kerb', HI);
      S.rect(G, -c[1], K, c[1], 'asphaltDark');
      stone(S, K, -c[1], 0.5, c[1], 1);
      S.rect(c[0], -c[1], G, c[1], 'asphalt');
    });
  }
  S.rect(-0.2, -0.2, 0.2, 0.2, 'asphalt');
  manhole(S, 0, 0, 0.055);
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

export const builders = { straight, corner, tee, crossRoads, end, endVerge, single };

export const models = [
  road('road-straight', 10, 'Road: straight', 'North-south road: kerbstones in two tones, dark gutters, a dashed centre line (two dashes a tile, half a gap at each edge) and a drain grate in the east gutter.', () => straight()),
  road('road-corner', 11, 'Road: corner', 'East-south bend on a true quarter circle about the inside corner: curved kerbs, gutters and centre line, a drain grate, and a paved apron in the outside corner.', () => corner()),
  road('road-tee', 12, 'Road: tee', 'East-south-west junction: the through road keeps its centre line, the side road gives way (broken line and triangle), rounded kerb corners, a manhole cover.', () => tee()),
  road('road-cross', 13, 'Road: crossroads', 'Four-way junction: a stop line on the approach lane of every arm, rounded kerb corners, a manhole cover in the middle.', () => crossRoads()),
  road('road-end', 14, 'Road: dead end', 'Cul-de-sac open to the south with a round end to turn in, a repair patch and a drain grate.', () => end()),
  road('road-end-verge', 15, 'Road: dead-end verge', 'The grass that fills the two corners the round end leaves open: one flat top at ground level, no walls.', endVerge),
  road('road-single', 16, 'Road: lone block', 'A lone road block closed on all sides: a rounded square of asphalt inside a kerb, with a manhole cover.', single),
  road('road-crossing', 20, 'Zebra crossing: straight', 'The straight with a zebra crossing: four bars, a stop line on each approach lane, a solid centre line up to it and yellow tactile paving on both kerbs.', () => straight({ zebraOn: true })),
  road('road-tee-zebra', 21, 'Zebra crossing: tee', 'The tee with a zebra crossing on each of its three arms.', () => tee({ zebraOn: true })),
  road('road-cross-zebra', 22, 'Zebra crossing: crossroads', 'The crossroads with a zebra crossing on each of its four arms.', () => crossRoads({ zebraOn: true })),
  ...JOINTS.flatMap(([piece, build, sets]) =>
    sets.map((joint) => road(`road-joint-${piece}-${joint}`, jointOrder++, `Car-park joint: ${piece} ${joint.toUpperCase()}`, `The ${piece} without its centre line on the side${joint.length > 1 ? 's' : ''} ${joint.toUpperCase().split('').join(', ')}, where it joins a car park.`, () => build({ joint })))),
];
