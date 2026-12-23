// Car parks of 2 × 1, 2 × 2 and 2 × 3 road blocks, entrance on −y. Stalls are 0.35 × 0.6, laid out as the
// game parks cars (life/parkingLayout.ts): kerbs 0.1 wide, a 0.5 apron, a 0.6 aisle, 0.3 planter islands.
import { Surface, HI, KERB_IN, KERB_W, GUTTER_IN, arc, steps } from 'models/roads/_lib.js';
import { pSign, payStation, wheelStop, hedge, shrub, planter, bin, trolleyBay } from 'models/roads/_furniture.js';

const KERB = 0.1, STALL_W = 0.35, STALL_D = 0.6, APRON = 0.5, ISLAND = 0.3;
const LINE_W = 0.018;
/** The width of the kerbstones round the bays; those at the gates are the street's (KERB_W). */
const STONE = 0.0375;
/** How far the nub between the two gates runs in before it rounds off. */
const NUB = 0.0375;
/** The flush course of setts between the driving surface and the bays. */
const SETTS = 0.035;

/** The corners the two road tiles in front have along the lot's front edge (centre line, bay, gutter and kerb lines), so the edges match. */
function frontPins(S, y) {
  for (const centre of [-0.5, 0.5]) for (const d of [0.015, 0.2, GUTTER_IN, KERB_IN, 0.5]) S.pin(centre - d, y).pin(centre + d, y);
}

/** A painted arrow pointing along +y, its tip at (x, y). */
function arrow(S, x, y, flip = false) {
  S.frame({ at: [x, y], turn: flip ? 2 : 0 }, () => {
    S.paint([[-0.045, -0.085], [0.045, -0.085], [0, 0]], 'paintWhite');
    S.paintRect(-0.013, -0.2, 0.013, -0.085, 'paintWhite');
  });
}

// One row of four nose-in bays that open straight onto the street, a planted pavement behind and at the ends.
function parkingSmall() {
  const S = new Surface();
  const half = (4 * STALL_W) / 2, back = -0.5 + STALL_D;
  S.rect(-1, -0.5, 1, 0.5, 'paving', HI);
  S.paintRect(-half, -0.5, half, back, 'bay', { z: 0.01 });
  S.paintRect(-half, -0.5, half, -0.5 + SETTS, 'settsGrey', { z: 0.01 });
  for (let i = 0; i <= 4; i++) {
    const x = -half + i * STALL_W;
    const x0 = i === 0 ? x : i === 4 ? x - LINE_W : x - LINE_W / 2;
    S.paintRect(x0, -0.5 + SETTS + 0.012, x0 + LINE_W, back - 0.02, 'paintWhite', { z: 0.01 });
  }
  // A kerbstone round the bays, and two beds cut into the paving at the ends.
  S.paintRect(-half - STONE, back, half + STONE, back + STONE, 'kerb', HI);
  for (const s of [-1, 1]) S.paintRect(s > 0 ? half : -half - STONE, -0.5, s > 0 ? half + STONE : -half, back, 'kerb', HI);
  S.paintRect(-0.955, -0.14, -0.79, 0.4, 'bed', HI);
  S.paintRect(0.8, 0.0, 0.955, 0.4, 'bed', HI);
  frontPins(S, -0.5);
  const m = S.toMesh({ open: (x, y) => y < -0.5 + 1e-5 && Math.abs(x) < half });
  for (let i = 0; i < 4; i++) wheelStop(m, -half + (i + 0.5) * STALL_W, back - 0.055);

  // Behind the bays: a raised planter with a hedge and flowering shrubs in front of it.
  const top = planter(m, -0.62, 0.25, 0.62, 0.43);
  hedge(m, -0.59, 0.335, 0.59, 0.405, { z: top, h: 0.09, seed: 2 });
  [-0.5, -0.3, -0.1, 0.1, 0.3, 0.5].forEach((x, i) => shrub(m, x, 0.292, 0.03, { z: top, cell: 3, seed: 11 + i, cards: 5 }));
  pSign(m, -0.87, -0.38);
  shrub(m, -0.872, -0.04, 0.06, { seed: 3, cards: 8 });
  shrub(m, -0.868, 0.13, 0.05, { cell: 3, seed: 4 });
  shrub(m, -0.874, 0.3, 0.068, { seed: 5, cards: 8 });
  payStation(m, 0.87, -0.3);
  bin(m, 0.87, -0.13);
  shrub(m, 0.878, 0.1, 0.055, { cell: 3, seed: 6 });
  shrub(m, 0.876, 0.28, 0.07, { seed: 7, cards: 8 });
  return m;
}

/** Medium and large: an apron across the front, an aisle down the middle, a column of stalls each side in groups parted by islands. */
function aisleLot(depth, groups) {
  const S = new Surface();
  const y0 = -depth / 2, y1 = depth / 2;
  const inner = 1 - KERB, aisle = inner - STALL_D;
  S.rect(-1, y0, 1, y1, 'asphalt');
  // The street's gutters run on along the kerbs and round the nub between the two gates.
  const gutter = 0.5 - GUTTER_IN, nub = y0 + NUB;
  S.paint([[-gutter, y0], [gutter, y0], ...arc([0, nub], gutter, steps(0, 180, 4))], 'gutter');
  S.paint([[-KERB_W, y0], [KERB_W, y0], ...arc([0, nub], KERB_W, steps(0, 180, 4))], 'kerb', HI);
  const islands = [];
  for (const s of [-1, 1]) {
    S.frame({ mirror: s < 0 }, () => {
      S.paintRect(1 - gutter, y0, 1 - KERB_W, y0 + APRON, 'gutter');
      let y = y0 + APRON;
      groups.forEach((n, gi) => {
        S.paintRect(aisle + SETTS, y, inner, y + n * STALL_W, 'bay');
        S.paintRect(aisle, y, aisle + SETTS, y + n * STALL_W, 'settsGrey');
        // The island or the back kerb marks a group's far side, so only the lines between stalls and the first one are painted.
        for (let i = gi === 0 ? 0 : 1; i < n; i++) {
          const ly = y + i * STALL_W - (i === 0 ? 0 : LINE_W / 2);
          S.paintRect(aisle + SETTS + 0.012, ly, inner - 0.02, ly + LINE_W, 'paintWhite');
        }
        y += n * STALL_W;
        if (gi < groups.length - 1) {
          // A kerbed island, rounded towards the aisle.
          const r = ISLAND / 2;
          S.paint([[inner, y], [aisle + r, y], ...arc([aisle + r, y + r], r, steps(270, 90, 4)).slice(1, -1), [aisle + r, y + ISLAND], [inner, y + ISLAND]], 'kerb', HI);
          if (s > 0) islands.push(y);
          y += ISLAND;
        }
      });
      // The rim: the street's kerb beside the gate, returning to a kerbstone along the bays with a planting strip behind.
      S.paintRect(1 - KERB_W, y0, 1, y0 + APRON, 'kerb', HI);
      S.paintRect(inner, y0 + APRON, 1, y0 + APRON + STONE, 'kerb', HI);
      S.paintRect(inner, y0 + APRON + STONE, inner + STONE, y1 - KERB + STONE, 'kerb', HI);
      S.paintRect(inner + STONE, y0 + APRON + STONE, 1, y1, 'bed', HI);
      S.paintRect(0, y1 - KERB, inner, y1 - KERB + STONE, 'kerb', HI);
      S.paintRect(0, y1 - KERB + STONE, inner + STONE, y1, 'bed', HI);
    });
  }
  // Keep left: in on the west side of the aisle, out on the east.
  arrow(S, -0.14, y0 + APRON + 0.45);
  arrow(S, 0.14, y0 + APRON + 0.35, true);
  frontPins(S, y0);
  return { S, y0, y1, inner, aisle, islands };
}

const lotMesh = (S, y0, inner) => S.toMesh({ open: (x, y) => y < y0 + 1e-5 && Math.abs(x) > KERB_W && Math.abs(x) < 1 - KERB_W });

/**
 * How far from the middle the back strip stays flat: a car backing out of a last stall swings its tail over the
 * kerb there, to 0.04 from the lot's edge. Beyond it tails stop 0.09 short.
 */
const TAIL_SWING = 0.3;

/** A hedge down each side strip and across the back one, into the corners, open from -TAIL_SWING to `openTo`. */
function hedges(m, y0, y1, inner, openTo, every) {
  const x = inner + STONE + (KERB - STONE) / 2, w = 0.026;
  const yb = y1 - (KERB - STONE) / 2;
  const within = [-0.996, y0, 0.996, y1 - 0.004], behind = [-0.996, y1 - 0.078, 0.996, y1 - 0.004];
  [-1, 1].forEach((s, i) => hedge(m, s * x - w, y0 + APRON + 0.05, s * x + w, yb + w, { seed: 3 + i, every, within }));
  hedge(m, -x + w, yb - w, -TAIL_SWING, yb + w, { seed: 5, every, within: behind });
  hedge(m, openTo, yb - w, x - w, yb + w, { seed: 6, every, within: behind });
}

function parkingMedium() {
  const { S, y0, y1, inner } = aisleLot(2, [4]);
  // A paved opening in the back strip; the pay station stands at its end, clear of the cars.
  S.paintRect(-TAIL_SWING, y1 - KERB + STONE, TAIL_SWING + 0.1, y1, 'footway', HI);
  const m = lotMesh(S, y0, inner);
  pSign(m, 0, y0 + 0.045);
  hedges(m, y0, y1, inner, TAIL_SWING + 0.1, 0.1);
  payStation(m, TAIL_SWING + 0.05, y1 - 0.034);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) wheelStop(m, s * (inner - 0.06), y0 + APRON + (i + 0.5) * STALL_W, true);
  return m;
}

function parkingLarge() {
  const { S, y0, y1, inner, aisle, islands } = aisleLot(3, [3, 3]);
  const iy = islands[0];
  // West island: a bed inside its kerb, joined to the side strip's.
  S.paint([[-inner - STONE, iy + STONE], [-aisle - 0.15, iy + STONE], ...arc([-aisle - 0.15, iy + ISLAND / 2], ISLAND / 2 - STONE, steps(270, 90, 3)).slice(1, -1).map(([x, y]) => [-2 * aisle - 0.3 - x, y]), [-aisle - 0.15, iy + ISLAND - STONE], [-inner - STONE, iy + ISLAND - STONE]], 'bed', HI);
  S.paintRect(-TAIL_SWING, y1 - KERB + STONE, TAIL_SWING, y1, 'footway', HI);
  const m = lotMesh(S, y0, inner);
  pSign(m, 0, y0 + 0.045);
  hedges(m, y0, y1, inner, TAIL_SWING, 0.15);
  shrub(m, -0.75, iy + 0.15, 0.065, { seed: 21 });
  shrub(m, -0.6, iy + 0.145, 0.048, { cell: 3, seed: 22, cards: 6 });
  payStation(m, -aisle - 0.06, iy + ISLAND / 2, 90);
  // East island: a trolley bay on the concrete.
  trolleyBay(m, aisle + 0.14, iy + ISLAND / 2, 0.34, 3);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) wheelStop(m, s * (inner - 0.06), y0 + APRON + (i + 0.5) * STALL_W + (i > 2 ? ISLAND : 0), true);
  return m;
}

const lot = (id, order, title, cells, notes, build) => ({ id, title, category: 'roads', replaces: [id], footprint: cells, order, notes, ground: false, ao: false, build });

export const builders = { parkingSmall, parkingMedium, parkingLarge };

export const models = [
  lot('parking-small', 50, 'Car park: small', [4, 2], 'Four nose-in asphalt bays open to the street across a course of setts, with wheel stops inside a concrete kerb; slab paving behind with a raised planter (hedge and flowering shrubs), beds of shrubs at both ends, the blue P sign, a pay station and a litter bin.', parkingSmall),
  lot('parking-medium', 51, 'Car park: medium', [4, 4], 'Eight stalls either side of an asphalt aisle, set off by a flush course of setts: painted keep-left arrows, wheel stops, hedges in planting strips behind the kerbs, a pay station beside an opening at the back and the P sign on a rounded nub between the two gates.', parkingMedium),
  lot('parking-large', 52, 'Car park: large', [4, 6], 'Twelve stalls in two groups a side, parted by kerbed islands: shrubs and the pay station on one, a trolley bay with nested trolleys on the other; setts along the aisle, keep-left arrows, wheel stops, hedges in planting strips and the P sign between the gates.', parkingLarge),
];
