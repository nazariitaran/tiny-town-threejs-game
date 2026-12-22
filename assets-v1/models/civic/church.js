import { Mesh } from 'kit/mesh.js';
import { gableRoof, win, door, shrub } from 'kit/arch.js';
import { archOutline, lancet, archDoor, buttress, spire, wallRun } from 'models/civic/_lib.js';

const WALL = 'wallWhite', STONE = 'stone', TILE = 'roofRed';

function clock(m, z, r) {
  m.cyl(r + 0.018, 0.014, { c: STONE, sides: 12, at: [0, 0, z], rx: 90 });
  m.cyl(r, 0.019, { c: 'trimWhite', sides: 12, at: [0, 0, z], rx: 90, g: [0.5, 1] });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    m.box(0.012, 0.004, 0.012, { c: 'trimDark', at: [Math.sin(a) * r * 0.78, -0.021, z + Math.cos(a) * r * 0.78 - 0.006] });
  }
  m.bar([0, -0.0225, z], [r * 0.5, -0.0225, z + r * 0.32], 0.012, { c: 'trimDark', d: 0.004 });
  m.bar([0, -0.0225, z], [-r * 0.2, -0.0225, z + r * 0.78], 0.009, { c: 'trimDark', d: 0.004 });
  m.cyl(0.01, 0.026, { c: 'brass', sides: 6, at: [0, 0, z], rx: 90 });
}

function gravestone(m, kind, at, rz = 0) {
  m.group({ at, rz }, () => {
    if (kind === 'round') {
      m.extrude(archOutline(0.1, 0.1, 0.05, 3), 0.03, { c: 'stone', rx: 90, at: [0, 0.015, 0] });
      m.panel(0.05, 0.008, { c: 'stoneDark', at: [0, -0.0185, 0.085], g: 0.3 });
      m.panel(0.036, 0.008, { c: 'stoneDark', at: [0, -0.0185, 0.068], g: 0.3 });
    } else if (kind === 'cross') {
      m.box(0.1, 0.06, 0.04, { c: 'stoneDark', bevel: 0.008, open: 'b' });
      m.box(0.032, 0.028, 0.17, { c: 'rockLight', at: [0, 0, 0.03] });
      m.box(0.1, 0.028, 0.032, { c: 'rockLight', at: [0, 0, 0.125] });
    } else {
      m.box(0.09, 0.03, 0.12, { c: 'rockWarm', bevel: 0.01, open: 'b', rx: -7 });
      m.panel(0.045, 0.008, { c: 'stoneDark', at: [0, -0.012, 0.085], g: 0.3, rx: -7 });
    }
  });
}

function church() {
  const m = new Mesh();
  const P = 0.07;
  const NX = -0.08, NY = 0.17, NW = 0.74, ND = 1.04, NH = 0.6, RISE = 0.5;
  const TW = 0.44, TY = NY - ND / 2 - 0.17, BELL0 = 1.0, BELL1 = 1.27, TOP = 1.37;

  // Nave.
  m.group({ at: [NX, NY, 0] }, () => {
    m.box(NW + 0.06, ND + 0.06, P + 0.02, { c: STONE, bevel: 0.014, open: 'b' });
    m.box(NW, ND, NH, { c: WALL, at: [0, 0, P], open: 'bt' });
    m.box(NW + 0.014, ND + 0.014, 0.03, { c: STONE, at: [0, 0, P + NH - 0.03], open: 'bt' });
    gableRoof(m, { w: NW, d: ND, rise: RISE, c: TILE, cWall: WALL, cBarge: STONE, cRidge: 'wallBrickDark', cFascia: 'trimCream', at: [0, 0, P + NH], rows: 7, over: 0.06, overEnd: 0.05 });
    // A stone cross on the east gable (the back of the lot).
    m.group({ at: [0, ND / 2 + 0.03, P + NH + RISE + 0.012] }, () => {
      m.box(0.05, 0.04, 0.03, { c: STONE });
      m.box(0.022, 0.022, 0.13, { c: STONE, at: [0, 0, 0.02] });
      m.box(0.08, 0.022, 0.022, { c: STONE, at: [0, 0, 0.095] });
    });
    m.side('e', NW, ND, () => {
      for (const x of [-0.31, 0, 0.31]) lancet(m, x, P + 0.15, 0.15, 0.37);
      for (const x of [-0.465, -0.155, 0.155, 0.465]) buttress(m, x, 0, { h: P + NH - 0.06, out: 0.085, cap: 'stoneDark' });
    });
    m.side('w', NW, ND, () => {
      for (const x of [0, 0.31]) lancet(m, x, P + 0.15, 0.15, 0.37);
      for (const x of [-0.155, 0.155, 0.465]) buttress(m, x, 0, { h: P + NH - 0.06, out: 0.085, cap: 'stoneDark' });
    });
    m.side('n', NW, ND, () => {
      // The gable above the apse roof: a round window.
      m.cyl(0.075, 0.016, { c: STONE, sides: 10, at: [0, 0, P + NH + 0.2], rx: 90 });
      m.cyl(0.055, 0.02, { c: 'glassTint', sides: 10, at: [0, 0, P + NH + 0.2], rx: 90, g: [0.2, 1] });
      m.panel(0.11, 0.01, { c: STONE, at: [0, -0.022, P + NH + 0.195] });
      m.panel(0.01, 0.11, { c: STONE, at: [0, -0.022, P + NH + 0.145] });
    });

    // Apse: a half-octagon chancel under a tiled half-cone.
    const AR = 0.27, AH = 0.47;
    m.group({ at: [0, ND / 2 - 0.02, 0] }, () => {
      m.cyl(AR + 0.03, P + 0.02, { c: STONE, sides: 8, bevel: 0.012 });
      m.cyl(AR, AH, { c: WALL, sides: 8, at: [0, 0, P], capTop: false });
      m.cyl(AR + 0.012, 0.03, { c: STONE, sides: 8, at: [0, 0, P + AH - 0.03], capTop: false });
      m.cyl(AR + 0.05, 0.022, { c: 'trimCream', sides: 8, at: [0, 0, P + AH - 0.004] });
      spire(m, { r: AR + 0.045, h: 0.3, rows: 4, c: TILE, at: [0, 0, P + AH + 0.016] });
      for (const a of [45, 90, 135]) {
        const ap = AR * Math.cos(Math.PI / 8), r = (a * Math.PI) / 180;
        m.group({ at: [Math.cos(r) * ap, Math.sin(r) * ap, 0], rz: a + 90 }, () => lancet(m, 0, P + 0.13, 0.1, 0.26, { bar: 0.018, mull: false }));
      }
    });

    // Vestry: a lean-to on the west side with the back door.
    const VW = 0.2, VD = 0.34, VH = 0.34;
    m.group({ at: [-NW / 2 - VW / 2 + 0.01, 0.31, 0] }, () => {
      m.box(VW + 0.04, VD + 0.04, P + 0.02, { c: STONE, bevel: 0.012, open: 'b' });
      m.sweep([[-VW / 2, 0], [VW / 2, 0], [VW / 2, VH + 0.17], [-VW / 2, VH + 0.02]], VD, { c: WALL, at: [0, 0, P] });
      const z = P + VH, x0 = -VW / 2 - 0.045, x1 = VW / 2, L = VD + 0.07;
      m.sweep([[x0, z - 0.02], [x1, z + 0.17], [x1, z + 0.2], [x0, z + 0.012]], L, { c: TILE, g: [0.2, 0.7] });
      for (let k = 0; k < 3; k++) {
        const a = k / 3, b = (k + 1) / 3, X = (t) => x0 + (x1 - x0) * t, Z = (t) => z + 0.012 + 0.188 * t;
        m.quad([X(a), L / 2, Z(a) + 0.012], [X(a), -L / 2, Z(a) + 0.012], [X(b), -L / 2, Z(b)], [X(b), L / 2, Z(b)], { c: TILE, g: [1, 0.42] });
        m.quad([X(a), L / 2, Z(a)], [X(a), -L / 2, Z(a)], [X(a), -L / 2, Z(a) + 0.012], [X(a), L / 2, Z(a) + 0.012], { c: TILE, g: 0.05 });
      }
      m.side('w', VW, VD, () => door(m, 0, P, 0.14, 0.24, { c: 'doorWood', frame: STONE, light: null, knob: 'metalBlack' }));
      m.side('s', VW, VD, () => win(m, 0, P + 0.12, 0.1, 0.13, { frame: STONE, glass: 'glassDark', mull: [1, 0], sill: STONE }));
      // Flue for the vestry stove.
      m.cyl(0.018, 0.2, { c: 'metalDark', sides: 6, at: [0.02, 0.1, z + 0.08] });
      m.cone(0.032, 0.03, { c: 'metalDark', sides: 6, at: [0.02, 0.1, z + 0.29] });
    });
  });

  // Tower over the west door (the front of the lot), with an open belfry and a spire.
  m.group({ at: [NX, TY, 0] }, () => {
    m.box(TW + 0.07, TW + 0.07, P + 0.03, { c: STONE, bevel: 0.014, open: 'b' });
    m.box(TW, TW, BELL0 - P, { c: WALL, at: [0, 0, P], open: 'b' });
    for (const z of [0.68, BELL0 - 0.03]) m.box(TW + 0.03, TW + 0.03, 0.03, { c: STONE, at: [0, 0, z], open: 'bt' });
    // Belfry: four piers, louvres low in each opening, the bell in the middle.
    const pier = 0.11, o = TW / 2 - pier / 2;
    m.box(TW - 0.02, TW - 0.02, 0.006, { c: 'trimDark', at: [0, 0, BELL0 - 0.004] });
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) m.box(pier, pier, BELL1 - BELL0 + 0.02, { c: WALL, at: [sx * o, sy * o, BELL0 - 0.01], open: 'bt' });
    for (const s of ['s', 'e', 'n', 'w']) {
      m.side(s, TW, TW, () => {
        for (let k = 0; k < 2; k++) m.box(TW - 2 * pier + 0.01, 0.045, 0.012, { c: 'woodDark', at: [0, 0.03, BELL0 + 0.02 + k * 0.042], rx: -32 });
      });
    }
    m.box(TW, TW, TOP - BELL1, { c: WALL, at: [0, 0, BELL1], open: 't' });
    m.box(0.03, TW - 0.06, 0.03, { c: 'woodDark', at: [0, 0, BELL1 - 0.03] });
    m.lathe([[0.104, 0], [0.088, 0.022], [0.066, 0.07], [0.054, 0.125], [0.03, 0.155], [0, 0.16]], { c: 'brass', sides: 10, at: [0, 0, BELL0 + 0.025], smooth: 'all' });
    m.sphere(0.022, { c: 'metalDark', seg: 6, rings: 4, at: [0, 0, BELL0 + 0.022] });
    m.box(0.02, 0.02, 0.07, { c: 'metalDark', at: [0, 0, BELL0 + 0.18] });
    m.box(TW + 0.07, TW + 0.07, 0.035, { c: STONE, at: [0, 0, TOP - 0.004], bevel: 0.01 });
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        m.box(0.07, 0.07, 0.07, { c: STONE, at: [sx * (TW / 2 - 0.01), sy * (TW / 2 - 0.01), TOP + 0.03] });
        m.cone(0.05, 0.13, { c: STONE, sides: 4, at: [sx * (TW / 2 - 0.01), sy * (TW / 2 - 0.01), TOP + 0.1] });
      }
    }
    spire(m, { r: 0.24, h: 0.8, rows: 8, c: TILE, at: [0, 0, TOP + 0.03] });
    m.sphere(0.028, { c: 'gold', seg: 8, rings: 5, at: [0, 0, TOP + 0.835] });
    m.box(0.016, 0.016, 0.1, { c: 'gold', at: [0, 0, TOP + 0.85] });
    m.box(0.064, 0.016, 0.016, { c: 'gold', at: [0, 0, TOP + 0.905] });

    m.side('s', TW, TW, () => {
      archDoor(m, 0, P, 0.2, 0.36, { c: 'doorRed' });
      m.box(0.34, 0.1, 0.04, { c: STONE, at: [0, -0.05, P - 0.02], bevel: 0.008, open: 'b' });
      clock(m, 0.84, 0.085);
      for (const x of [-1, 1]) buttress(m, x * (TW / 2 - 0.03), 0, { w: 0.075, h: 0.62, out: 0.075, cap: 'stoneDark' });
      // Porch: a tiled gable on timber posts, with a lantern.
      m.group({ at: [0, -0.075, 0] }, () => {
        for (const x of [-0.15, 0.15]) {
          m.box(0.03, 0.03, 0.4, { c: 'woodDark', at: [x, -0.055, P] });
          m.bar([x, -0.055, P + 0.32], [x * 0.55, -0.055, P + 0.4], 0.02, { c: 'woodDark' });
        }
        m.box(0.33, 0.026, 0.026, { c: 'woodDark', at: [0, -0.055, P + 0.39] });
        gableRoof(m, { w: 0.31, d: 0.16, rise: 0.15, c: TILE, cBarge: 'woodDark', cRidge: 'wallBrickDark', at: [0, 0, P + 0.41], rows: 3, over: 0.05, overEnd: 0.012, th: 0.025 });
        m.box(0.028, 0.028, 0.04, { c: 'lampGlass', at: [0, -0.03, P + 0.36] });
        m.box(0.036, 0.036, 0.01, { c: 'metalBlack', at: [0, -0.03, P + 0.4] });
      });
    });
    m.side('e', TW, TW, () => {
      lancet(m, -0.05, P + 0.2, 0.11, 0.3, { mull: false });
      clock(m, 0.84, 0.085);
    });
    m.side('w', TW, TW, () => lancet(m, 0.05, P + 0.2, 0.11, 0.3, { mull: false }));
  });

  // Churchyard: a flagged path, a noticeboard, a low wall, graves and a yew.
  const flags = [[-0.08, -0.93, 0.25, 0.085], [-0.06, -0.84, 0.21, 0.08]];
  for (const [x, y, w, d] of flags) m.box(w, d, 0.031, { c: 'walkwayStone', at: [x, y, 0], bevel: 0.006, open: 'b' });
  m.group({ at: [0.3, -0.87, 0] }, () => {
    for (const x of [-0.095, 0.095]) m.box(0.022, 0.022, 0.27, { c: 'woodDark', at: [x, 0, 0] });
    m.box(0.2, 0.026, 0.15, { c: 'woodDark', at: [0, 0, 0.1] });
    m.panel(0.16, 0.11, { c: 'chalk', at: [0, -0.0165, 0.12] });
    m.panel(0.06, 0.04, { c: 'signBlue', at: [-0.04, -0.0195, 0.18] });
    m.panel(0.05, 0.05, { c: 'flowerYellow', at: [0.04, -0.0195, 0.13] });
    m.sweep([[-0.125, 0.25], [0, 0.295], [0.125, 0.25], [0.125, 0.265], [0, 0.31], [-0.125, 0.265]], 0.06, { c: 'woodRed' });
  });
  wallRun(m, [[0.5, -0.94], [0.69, -0.94], [0.69, -0.36]], 0.055, 0.115, { c: 'rockWarm', bevel: 0.01, open: 'b' });
  m.box(0.075, 0.075, 0.15, { c: 'stone', at: [0.5, -0.94, 0], bevel: 0.012, open: 'b' });
  m.box(0.075, 0.075, 0.15, { c: 'stone', at: [0.69, -0.36, 0], bevel: 0.012, open: 'b' });
  gravestone(m, 'round', [0.47, -0.62, 0], 8);
  gravestone(m, 'cross', [0.56, -0.28, 0], -6);
  gravestone(m, 'slab', [0.44, 0.02, 0], 4);
  gravestone(m, 'round', [0.62, 0.14, 0], -10);
  m.blob(0.028, { c: 'flowerYellow', detail: 0, seed: 3, at: [0.5, -0.67, 0.035], s: [1.2, 1, 0.7] });
  m.blob(0.026, { c: 'flowerWhite', detail: 0, seed: 5, at: [0.6, -0.35, 0.035], s: [1.2, 1, 0.7] });
  m.blob(0.026, { c: 'flowerPink', detail: 0, seed: 7, at: [0.47, -0.04, 0.035], s: [1.2, 1, 0.7] });
  // The yew.
  m.group({ at: [0.53, 0.6, 0] }, () => {
    m.cyl(0.04, 0.16, { c: 'trunkDark', r2: 0.03, sides: 7 });
    const C = [0, 0, 0.2];
    m.blob(0.17, { c: 'pineDark', seed: 4, at: [0, 0, 0.24], s: [1, 1, 0.78], centre: C });
    m.blob(0.14, { c: 'pineDark', seed: 9, at: [0.01, -0.01, 0.4], s: [1, 1, 0.85], centre: C });
    m.blob(0.095, { c: 'pine', seed: 13, at: [-0.01, 0.01, 0.54], s: [1, 1, 1.05], centre: C });
  });
  // A dove on the nave ridge.
  m.group({ at: [NX, 0.34, P + NH + RISE + 0.034], rz: 25 }, () => {
    m.blob(0.026, { c: 'flowerWhite', detail: 0, jitter: 0.05, at: [0, 0, 0.02], s: [0.8, 1.5, 0.85] });
    m.sphere(0.014, { c: 'flowerWhite', seg: 6, rings: 4, at: [0, -0.03, 0.04] });
    m.cone(0.006, 0.014, { c: 'duckBill', sides: 4, at: [0, -0.042, 0.04], rx: 90 });
    m.tri([-0.012, 0.03, 0.022], [0.012, 0.03, 0.022], [0, 0.065, 0.014], { c: 'greyLight' });
  });
  shrub(m, { r: 0.07, c: 'hedgeDark', n: 2, seed: 6, at: [-0.5, -0.5, 0.015] });
  shrub(m, { r: 0.06, c: 'leafBlossom', n: 2, seed: 3, at: [-0.44, -0.66, 0.015] });
  return m;
}

export const models = [
  {
    id: 'church',
    title: 'Church',
    category: 'civic',
    replaces: ['church'],
    footprint: [3, 4],
    order: 10,
    notes: 'Parish church: a white nave on a stone plinth under a steep red-tiled roof, stone buttresses between lancet windows (dark glass, so it stays dark at night), a tower over the front door with a clock, an open belfry with a brass bell and louvres, corner pinnacles and a tiled spire with a gold cross, a timber porch with a lantern, an apse and a vestry with a stove flue at the back, a noticeboard, a low churchyard wall, four gravestones and a yew.',
    ground: true,
    peekViews: [['hero', 38, 30], ['low', -32, 14], ['right', 90, 12], ['back', 180, 20]],
    build: church,
  },
];
