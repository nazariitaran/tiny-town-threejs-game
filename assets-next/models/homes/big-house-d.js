import { Mesh } from 'kit/mesh.js';
import { roof, chimney } from 'kit/real.js';
import { leafMass } from 'kit/flora.js';
import { block, keepWhole, gable, oculus, dpipe, pad, shrub, hedge, conifer, post, parasolSet, GROUND } from 'models/homes/_b.js';

const WHITE = '#ebe8df', TILE = '#aa5840', P = 0.06, SHUT = { c: 'doorNavy', tint: '#9aa0b0' };
const STONE = { c: 'concrete', tint: '#d9d3c4' };

function villa() {
  const m = new Mesh();
  const walls = { c: 'plaster', tint: WHITE };
  const W = 1.7, D = 0.78, H = 0.78, RISE = 0.3, MY = 0.25, F2 = 0.39, FY = MY - D / 2;
  const g = { z: 0.1, w: 0.13, h: 0.2, bars: [1, 2], lite: true }, u = { z: F2 + 0.1, w: 0.13, h: 0.19, bars: [1, 2], lite: true };

  // Main block: white render on a stone base, a band at the first floor and a cornice under the eaves.
  m.box(W + 0.03, D + 0.03, P, { ...STONE, at: [0, MY, 0], open: 'b' });
  m.box(W + 0.012, D + 0.012, 0.016, { c: 'trimWhite', at: [0, MY, P + F2 - 0.02] });
  m.box(W + 0.02, D + 0.02, 0.024, { c: 'trimWhite', at: [0, MY, P + H - 0.024] });
  const front = [];
  for (const [i, x] of [-0.71, -0.42, 0.42, 0.71].entries()) front.push({ ...g, x, cell: [0, 3, 0, 3][i], shut: SHUT }, { ...u, x, cell: [3, 1, 0, 3][i], shut: SHUT });
  const side = (flip) => [
    { ...g, x: -0.19, cell: flip ? 2 : 0, shut: SHUT }, { ...g, x: 0.19, cell: 3, shut: SHUT },
    { ...u, x: -0.19, cell: 1, shut: SHUT }, { ...u, x: 0.19, cell: flip ? 3 : 0, shut: SHUT },
  ];
  block(m, {
    w: W, d: D, h: H, at: [0, MY, P], mat: walls,
    sides: {
      s: [
        ...front,
        { t: 'door', x: 0, z: 0, w: 0.15, h: 0.29, c: 'doorNavy', light: 3, panels: [2, 3], frame: 'trimWhite' },
        { t: 'french', x: 0, z: F2 + 0.006, w: 0.14, h: 0.27, cell: 0, lite: true },
      ],
      e: side(false),
      w: side(true),
      n: [
        { t: 'french', x: 0, z: 0, w: 0.24, h: 0.29, cell: 3, bars: [3, 2] },
        { ...g, x: -0.55, cell: 2, shut: SHUT }, { ...g, x: 0.55, cell: 0, shut: SHUT },
        { ...u, x: -0.55, cell: 1, shut: SHUT }, { ...u, x: 0, cell: 3, shut: SHUT }, { ...u, x: 0.55, cell: 0, shut: SHUT },
        { fn: () => { dpipe(m, -0.83, 0, H - 0.05, 0.066); dpipe(m, 0.83, 0, H - 0.05, 0.066); leafMass(m, { at: [0.28, -0.012, 0.2], r: [0.1, 0.008, 0.2], cards: 12, cell: 3, size: 0.075, seed: 6, inner: false, dark: '#6f8f62' }); } },
      ],
    },
  });
  roof(m, { type: 'hip', w: W, d: D, rise: RISE, c: 'rooftile', tint: TILE, at: [0, MY, P + H], over: 0.06 });
  for (const s of [-1, 1]) chimney(m, { w: 0.09, d: 0.12, h: P + H + RISE + 0.09, c: 'plaster', tint: WHITE, at: [s * 0.48, MY, 0], pots: 1 });

  // Portico: four columns on a stepped base carry an entablature and a pediment with an oculus.
  const PW = 0.58, PD = 0.28, PY = FY - PD, COL = P + H - 0.07;
  m.box(PW + 0.06, PD + 0.007, P, { ...STONE, at: [0, FY - PD / 2 - 0.0165, 0], open: 'b' });
  for (let i = 1; i <= 2; i++) m.box(PW + 0.06 + i * 0.05, 0.06, P - i * 0.013, { ...STONE, at: [0, PY - 0.015 - i * 0.025, 0], open: 'b' });
  for (const x of [-0.255, -0.09, 0.09, 0.255]) {
    m.group({ at: [x, PY + 0.035, P] }, () => {
      m.box(0.058, 0.058, 0.014, { c: 'trimWhite' });
      m.cyl(0.024, COL - P - 0.028, { c: 'trimWhite', sides: 10, r2: 0.02, at: [0, 0, 0.014], capTop: false, capBottom: false });
      m.box(0.054, 0.054, 0.014, { c: 'trimWhite', at: [0, 0, COL - P - 0.014] });
    });
  }
  m.box(PW, PD, 0.07, { c: 'plaster', tint: WHITE, at: [0, FY - PD / 2, COL] });
  m.box(PW + 0.016, PD + 0.008, 0.014, { c: 'trimWhite', at: [0, FY - PD / 2 - 0.004, COL + 0.056] });
  m.group({ at: [0, PY - 0.001, P + H] }, () => {
    gable(m, PW, 0.15, walls);
    oculus(m, 0, 0.058, 0.026);
  });
  roof(m, { type: 'gable', w: PW, d: 0.52, rise: 0.15, c: 'rooftile', tint: TILE, at: [0, PY + 0.25, P + H], over: 0.03, overEnd: 0.02, gutter: null });
  // Balcony over the door with an iron rail, a lantern hung under the portico.
  m.box(0.3, 0.09, 0.014, { ...STONE, at: [0, FY - 0.045, P + F2 - 0.012] });
  const rail = P + F2 + 0.002;
  for (const x of [-0.143, -0.072, 0, 0.072, 0.143]) post(m, x, FY - 0.083, rail, rail + 0.1, { c: 'metalBlack', w: 0.005 });
  m.bar([-0.146, FY - 0.083, rail + 0.1], [0.146, FY - 0.083, rail + 0.1], 0.006, { c: 'metalBlack' });
  for (const s of [-1, 1]) m.bar([s * 0.143, FY - 0.083, rail + 0.1], [s * 0.143, FY, rail + 0.1], 0.006, { c: 'metalBlack' });
  m.box(0.02, 0.02, 0.032, { c: 'lampGlass', at: [0, FY - 0.17, COL - 0.07] });
  m.rod([0, FY - 0.17, COL - 0.04], [0, FY - 0.17, COL], 0.002, { c: 'metalBlack', sides: 3 });

  // Forecourt: a gravel walk between lamp piers, clipped hedges, two rose beds and potted cones by the steps.
  pad(m, -0.11, -1, 0.11, PY - 0.06, { c: 'gravel', tint: '#d6cbb0' }, -0.002);
  for (const s of [-1, 1]) {
    hedge(m, [s * 0.2, -0.93], [s * 1.18, -0.93], { h: 0.12, seed: 3 + s });
    m.box(0.05, 0.05, 0.15, { ...STONE, at: [s * 0.15, -0.93, 0], open: 'b' });
    m.box(0.022, 0.022, 0.03, { c: 'lampGlass', at: [s * 0.15, -0.93, 0.15] });
    m.box(0.032, 0.032, 0.006, { c: 'metalBlack', at: [s * 0.15, -0.93, 0.18] });
    m.cyl(0.03, 0.045, { c: 'terracottaPot', sides: 6, r2: 0.036, at: [s * 0.4, PY - 0.07, GROUND - 0.005] });
    conifer(m, s * 0.4, PY - 0.07, 0.2, { seed: 5 + s, r: 0.04 });
    m.cyl(0.14, GROUND - 0.004, { c: 'soil', tint: '#7d5f48', sides: 10, at: [s * 0.62, -0.62, 0], capBottom: false });
    m.rod([s * 0.62, -0.62, 0.02], [s * 0.62, -0.62, 0.15], 0.006, { c: 'bark', sides: 4 });
    shrub(m, s * 0.62, -0.62, 0.07, { cell: 3, seed: 7 + s, cards: 10, z: 0.13, dark: '#6f8f62' });
    for (const [dx, dy, k] of [[0.08, 0.03, 1], [-0.07, -0.05, 2]]) shrub(m, s * 0.62 + dx, -0.62 + dy, 0.034, { cell: k % 2 ? 3 : 1, seed: k + s + 4, cards: 5 });
    pad(m, s * 0.36, FY - 0.1, s * 0.84, FY - 0.011, { c: 'soil', tint: '#7d5f48' }, -0.004);
    for (const [x, r, cell, k] of [[0.44, 0.04, 1, 1], [0.6, 0.05, 3, 2], [0.76, 0.04, 1, 3]]) shrub(m, s * x, FY - 0.06, r, { cell, seed: k * 3 + s, cards: 6 });
  }

  // Garden terrace behind: paving, a parasol set, a clipped ball in a pot.
  pad(m, -0.6, MY + D / 2, 0.6, 0.95, { c: 'paving', tint: '#d2cab8' }, 0.001);
  parasolSet(m, -0.34, 0.8, { canopy: '#e3dcc8', chairs: 2, seat: 'woodWhite' });
  m.cyl(0.032, 0.05, { c: 'terracottaPot', sides: 6, r2: 0.038, at: [0.5, 0.86, GROUND] });
  shrub(m, 0.5, 0.86, 0.045, { cell: 1, seed: 8, cards: 7, z: GROUND + 0.05, dark: '#7a9a68', light: '#e2edc0' });
  return keepWhole(m);
}

export const models = [
  {
    id: 'big-house-d',
    title: 'Big house',
    category: 'homes',
    replaces: ['big-house-d'],
    footprint: [5, 4],
    order: 60,
    notes: 'The grandest home in town: a wide symmetrical two-storey villa in white render on a stone base, under a hipped clay-tile roof with two rendered stacks. A four-column portico with a pediment and an oculus shelters a navy double-height entrance with an iron balcony; tall navy-shuttered windows. Gravel walk between lamp piers, clipped hedges, standard roses and potted cones in the forecourt; a paved terrace with a parasol and a climbing rose behind.',
    build: villa,
  },
];
