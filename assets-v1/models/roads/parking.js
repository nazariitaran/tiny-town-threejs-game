// Car parks of 2 × 1, 2 × 2 and 2 × 3 road blocks, entrance on −y. Stalls are 0.35 × 0.6, laid out as the
// game parks cars (life/parkingLayout.ts): kerbs 0.1 wide, a 0.5 apron, a 0.6 aisle, 0.3 planter islands.
import { Mesh } from 'kit/mesh.js';
import { Surface, HI, STONE, arc, steps } from 'models/roads/_lib.js';

const KERB = 0.1, STALL_W = 0.35, STALL_D = 0.6, APRON = 0.5, ISLAND = 0.3;
const LINE_W = 0.024;

/** The corners the two road tiles in front have along the lot's front edge (kerb, gutter and centre lines), so the edges match. */
function frontPins(S, y) {
  for (const centre of [-0.5, 0.5]) for (const d of [-0.5, -0.4, -0.3, -0.015, 0.015, 0.3, 0.4, 0.5]) S.pin(centre + d, y);
}

/** A run of kerbstones filling a rectangle, cut every `len` along its long side. */
function kerbRun(S, x0, y0, x1, y1, len = 0.25, first = 0) {
  const alongY = y1 - y0 > x1 - x0;
  const n = Math.max(1, Math.round((alongY ? y1 - y0 : x1 - x0) / len));
  for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1) / n;
    const o = { ...HI, g: STONE[(i + first) % 2] };
    if (alongY) S.paintRect(x0, y0 + (y1 - y0) * a, x1, y0 + (y1 - y0) * b, 'kerb', o);
    else S.paintRect(x0 + (x1 - x0) * a, y0, x0 + (x1 - x0) * b, y1, 'kerb', o);
  }
}

/** The blue P on a pole, 0.37 to its top, readable from the street and from the lot. */
function pSign(m, x, y) {
  m.cyl(0.011, 0.24, { c: 'metalMid', sides: 5, at: [x, y, 0.015], capTop: false });
  m.box(0.125, 0.016, 0.125, { c: 'signBlue', at: [x, y, 0.245] });
  const u = 0.013;
  for (const rz of [0, 180]) {
    m.group({ at: [x, y, 0.262], rz }, () => {
      const stroke = (x0, z0, w, h) => m.panel(w, h, { c: 'trimWhite', at: [x0 + w / 2, -0.011, z0] });
      stroke(-2.5 * u, 0, u, 7 * u);
      stroke(-1.5 * u, 6 * u, 3 * u, u);
      stroke(-1.5 * u, 3 * u, 3 * u, u);
      stroke(1.5 * u, 4 * u, u, 2 * u);
    });
  }
}

/** A pay station: blue cabinet on a concrete foot, a dark screen, a yellow band and a small solar panel on a stalk. */
function payStation(m, x, y, rz = 0) {
  m.group({ at: [x, y, 0.015], rz }, () => {
    m.box(0.085, 0.065, 0.02, { c: 'concrete', open: 'b' });
    m.box(0.07, 0.05, 0.15, { c: 'metalBlue', at: [0, 0, 0.02], bevel: 0.006, open: 'b' });
    m.box(0.074, 0.054, 0.022, { c: 'signYellow', at: [0, 0, 0.17] });
    m.panel(0.044, 0.034, { c: 'glassDark', at: [0, -0.0285, 0.115] });
    m.panel(0.044, 0.014, { c: 'metalLight', at: [0, -0.0285, 0.085] });
    m.cyl(0.005, 0.05, { c: 'metalDark', sides: 4, at: [0, 0.012, 0.19] });
    m.box(0.075, 0.05, 0.006, { c: 'glassDark', at: [0, 0.008, 0.238], rx: 25 });
  });
}

function wheelStop(m, x, y, rz = 0) {
  m.box(0.15, 0.028, 0.017, { c: 'concrete', at: [x, y, 0.008], rz, open: 'b' });
}

/** A clipped hedge with a rounded top, standing on a kerb, from (x0, y0) to (x1, y1) on its long axis. */
function hedge(m, x0, y0, x1, y1, h = 0.085) {
  const alongY = Math.abs(y1 - y0) > Math.abs(x1 - x0);
  const w = (alongY ? x1 - x0 : y1 - y0) / 2, len = alongY ? y1 - y0 : x1 - x0;
  const section = [[-w, 0], [w, 0], [w, h * 0.62], [w * 0.5, h], [-w * 0.5, h], [-w, h * 0.62]];
  m.sweep(section, len, { c: 'hedge', at: [(x0 + x1) / 2, (y0 + y1) / 2, 0.015], rz: alongY ? 0 : 90, smooth: true });
}

function ball(m, x, y, r, c = 'hedgeDark', seed = 1, z = 0.02) {
  m.blob(r, { c, seed, at: [x, y, z + r * 0.62], s: [1, 1, 0.82] });
}

function flowers(m, spots, z) {
  const colours = ['flowerRed', 'flowerYellow', 'flowerWhite', 'flowerPink'];
  spots.forEach(([x, y], i) => m.blob(0.022, { c: colours[i % 4], detail: 0, seed: i + 3, at: [x, y, z + 0.012], s: [1.2, 1.2, 0.7] }));
}

/** A raised stone planter with a bed of bark. */
function planterBox(m, x0, y0, x1, y1, h = 0.06) {
  m.box(x1 - x0, y1 - y0, h, { c: 'stone', at: [(x0 + x1) / 2, (y0 + y1) / 2, 0.015], bevel: 0.01, open: 'b' });
  m.decal(x1 - x0 - 0.045, y1 - y0 - 0.045, { c: 'mulch', at: [(x0 + x1) / 2, (y0 + y1) / 2, 0.015 + h + 0.003], g: 0.7 });
  return 0.015 + h + 0.003;
}

/** A painted arrow pointing along +y, its tip at (x, y). */
function arrow(S, x, y, flip = false) {
  S.frame({ at: [x, y], turn: flip ? 2 : 0 }, () => {
    S.paint([[-0.05, -0.08], [0.05, -0.08], [0, 0]], 'paintWhite');
    S.paintRect(-0.016, -0.2, 0.016, -0.08, 'paintWhite');
  });
}

// One row of four nose-in bays that open straight onto the street, a planted pavement behind and at the ends.
function parkingSmall() {
  const S = new Surface();
  const half = (4 * STALL_W) / 2, back = -0.5 + STALL_D;
  S.rect(-1, -0.5, 1, 0.5, 'pavement', HI);
  S.paintRect(-half, -0.5, half, back, 'asphaltDark', { z: 0.01 });
  for (let i = 0; i <= 4; i++) {
    const x = -half + i * STALL_W;
    const x0 = i === 0 ? x : i === 4 ? x - LINE_W : x - LINE_W / 2;
    S.paintRect(x0, -0.47, x0 + LINE_W, back - 0.02, 'paintWhite', { z: 0.01 });
  }
  // Kerbstones along the bays, one a stall at the back.
  kerbRun(S, -half - 0.045, back, half + 0.045, back + 0.045, STALL_W + 0.0225);
  for (const s of [-1, 1]) kerbRun(S, s > 0 ? half : -half - 0.045, -0.5, s > 0 ? half + 0.045 : -half, back, 0.3, 1);
  frontPins(S, -0.5);
  const m = S.toMesh({ open: (x, y) => y < -0.5 + 1e-5 && Math.abs(x) < half });
  for (let i = 0; i < 4; i++) wheelStop(m, -half + (i + 0.5) * STALL_W, back - 0.05);

  const top = planterBox(m, -0.6, 0.23, 0.6, 0.44);
  hedge(m, -0.55, 0.31, 0.55, 0.4, top - 0.015 + 0.075);
  flowers(m, [[-0.44, 0.27], [-0.22, 0.275], [0, 0.27], [0.22, 0.275], [0.44, 0.27]], top);
  pSign(m, -0.86, -0.38);
  ball(m, -0.86, 0.02, 0.085, 'hedgeDark', 3);
  ball(m, -0.84, 0.3, 0.07, 'leafBlossom', 5);
  payStation(m, 0.84, -0.2);
  ball(m, 0.86, 0.2, 0.09, 'hedgeDark', 7);
  return m;
}

/** Medium and large: an apron across the front, an aisle down the middle, a column of stalls each side in groups parted by islands. */
function aisleLot(depth, groups) {
  const S = new Surface();
  const y0 = -depth / 2, y1 = depth / 2;
  const inner = 1 - KERB, aisle = inner - STALL_D;
  S.rect(-1, y0, 1, y1, 'asphalt');
  // The street's gutters run on along the kerbs and round the nub between the two gates.
  S.paint([[0, y0], ...arc([0, y0], 0.2, steps(0, 180, 5))], 'asphaltDark');
  S.paint([[0, y0], ...arc([0, y0], KERB, steps(0, 180, 5))], 'kerb', HI);
  const islands = [];
  for (const s of [-1, 1]) {
    S.frame({ mirror: s < 0 }, () => {
      S.paintRect(inner - 0.1, y0, inner, y0 + APRON, 'asphaltDark');
      let y = y0 + APRON;
      groups.forEach((n, gi) => {
        S.paintRect(aisle, y, inner, y + n * STALL_W, 'asphaltDark');
        // The island or the back kerb marks a group's far side, so only the lines between stalls and the first one are painted.
        for (let i = gi === 0 ? 0 : 1; i < n; i++) {
          const ly = y + i * STALL_W - (i === 0 ? 0 : LINE_W / 2);
          S.paintRect(aisle + 0.03, ly, inner - 0.02, ly + LINE_W, 'paintWhite');
        }
        y += n * STALL_W;
        if (gi < groups.length - 1) {
          // A kerbed island, rounded towards the aisle.
          const r = ISLAND / 2;
          S.paint([[inner, y], [aisle + r, y], ...arc([aisle + r, y + r], r, steps(270, 90, 5)).slice(1, -1), [aisle + r, y + ISLAND], [inner, y + ISLAND]], 'kerb', HI);
          if (s > 0) islands.push(y);
          y += ISLAND;
        }
      });
    });
    S.paintRect(s > 0 ? inner : -1, y0, s > 0 ? 1 : -inner, y1 - KERB, 'kerb', HI);
  }
  S.paintRect(-1, y1 - KERB, 1, y1, 'kerb', HI);
  // Keep left: in on the west side of the aisle, out on the east.
  arrow(S, -0.14, y0 + APRON + 0.45);
  arrow(S, 0.14, y0 + APRON + 0.35, true);
  frontPins(S, y0);
  const m = S.toMesh({ open: (x, y) => y < y0 + 1e-5 && Math.abs(x) > KERB && Math.abs(x) < inner });
  return { m, y0, y1, inner, aisle, islands };
}

function parkingMedium() {
  const { m, y0, y1, inner } = aisleLot(2, [4]);
  pSign(m, 0, y0 + 0.04);
  for (const s of [-1, 1]) hedge(m, s * (inner + 0.015), y0 + APRON + 0.02, s * (inner + 0.085), y1 - 0.13);
  hedge(m, -0.82, y1 - 0.085, -0.1, y1 - 0.015);
  hedge(m, 0.1, y1 - 0.085, 0.82, y1 - 0.015);
  payStation(m, 0, y1 - 0.05);
  ball(m, -0.915, y1 - 0.085, 0.068, 'hedgeDark', 2);
  ball(m, 0.915, y1 - 0.085, 0.068, 'hedgeDark', 4);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) wheelStop(m, s * (inner - 0.055), y0 + APRON + (i + 0.5) * STALL_W, 90);
  return m;
}

function trolley(m) {
  m.box(0.07, 0.1, 0.05, { c: 'metalLight', at: [0, 0, 0.045], open: 'b' });
  m.box(0.045, 0.08, 0.012, { c: 'metalMid', at: [0, 0.004, 0.02], open: 'b' });
  m.bar([-0.035, -0.062, 0.105], [0.035, -0.062, 0.105], 0.013, { c: 'signRed' });
}

function parkingLarge() {
  const { m, y0, y1, inner, aisle, islands } = aisleLot(3, [3, 3]);
  pSign(m, 0, y0 + 0.04);
  const iy = islands[0];
  // The back hedge stands a little taller and runs into the side ones, so the corners close.
  for (const s of [-1, 1]) hedge(m, s * (inner + 0.015), y0 + APRON + 0.02, s * (inner + 0.085), y1 - 0.02);
  hedge(m, -0.98, y1 - 0.085, 0.98, y1 - 0.015, 0.093);
  // West island: a planter with a shrub and flowers, and the pay station at its aisle end.
  const top = planterBox(m, -inner + 0.03, iy + 0.05, -aisle - 0.18, iy + ISLAND - 0.05);
  ball(m, -0.74, iy + 0.15, 0.078, 'hedgeDark', 6, top - 0.012);
  flowers(m, [[-0.6, iy + 0.12], [-0.55, iy + 0.19]], top);
  payStation(m, -aisle - 0.085, iy + ISLAND / 2, 90);
  // East island: a trolley bay, two rails with a row of nested trolleys.
  for (const dy of [0.07, ISLAND - 0.07]) {
    m.pipe([[aisle + 0.14, iy + dy, 0.02], [aisle + 0.14, iy + dy, 0.105], [inner - 0.05, iy + dy, 0.105], [inner - 0.05, iy + dy, 0.02]], 0.007, { c: 'metalBlue', sides: 4 });
  }
  for (let i = 0; i < 3; i++) m.group({ at: [aisle + 0.26 + i * 0.06, iy + ISLAND / 2, 0], rz: -90 }, () => trolley(m));
  return m;
}

const lot = (id, order, title, cells, notes, build) => ({ id, title, category: 'roads', replaces: [id], footprint: cells, order, notes, ground: false, ao: false, build });

export const builders = { parkingSmall, parkingMedium, parkingLarge };

export const models = [
  lot('parking-small', 50, 'Car park: small', [4, 2], 'Four nose-in bays open to the street with wheel stops, a kerbed pavement behind with a hedge planter and flowers, the blue P sign at one end and a pay station at the other.', parkingSmall),
  lot('parking-medium', 51, 'Car park: medium', [4, 4], 'Eight stalls either side of a middle aisle: painted keep-left arrows, wheel stops, clipped hedges on the kerbs, a pay station at the back and the P sign on a rounded nub between the two gates.', parkingMedium),
  lot('parking-large', 52, 'Car park: large', [4, 6], 'Twelve stalls in two groups a side, parted by kerbed islands: a planter and the pay station on one, a trolley bay with nested trolleys on the other; painted keep-left arrows, hedges on the kerbs and the P sign between the gates.', parkingLarge),
];
