import { Mesh } from 'kit/mesh.js';
import { roof, chimney, door, win, wall, text } from 'kit/real.js';
import { leafMass } from 'kit/flora.js';
import { ASHLAR, wallA, lancet, louvre, archDoor, buttress, gableCoping, outlineOf } from 'models/civic/_lib.js';

const STONE = { c: 'stone', tint: '#dedad0', uv: { scale: 0.5 } };
const SLATE = '#6a7484', LEAD = '#8b9299', OAK = '#8a6a4a';
const RUBY = { c: 'glassTint', tint: '#d98a8a' }, AZURE = { c: 'glassTint', tint: '#8f9fe6' }, AMBER = { c: 'glassTint', tint: '#e6cf8a' };

// The church: tower at the front (−y) over the door, nave, then a lower chancel at the back.
const X = -0.12, P = 0.04;
const NW = 0.64, ND = 0.88, NY = 0.12, NH = 0.46, RISE = 0.38;
const CW = 0.46, CD = 0.3, CH = 0.36, CRISE = 0.27;
const TW = 0.4, TY = NY - ND / 2 - TW / 2, TH = 1.2;

function clock(m, z, r) {
  m.cyl(r + 0.012, 0.008, { ...ASHLAR, sides: 16, at: [0, 0, z], rx: 90 });
  m.cyl(r, 0.012, { c: 'trimDark', sides: 16, at: [0, 0, z], rx: 90, g: [0.4, 1] });
  m.lathe([[r - 0.001, 0.016], [r - 0.009, 0.016]], { c: 'gold', sides: 16, at: [0, 0, z], rx: 90, capTop: false, capBottom: false });
  for (let i = 0; i < 12; i++) {
    m.group({ at: [0, -0.016, z], ry: i * 30 }, () => m.panel(i % 3 ? 0.003 : 0.005, i % 3 ? 0.007 : 0.011, { c: 'gold', at: [0, 0, r * 0.62] }));
  }
  m.group({ at: [0, -0.02, z], ry: 55 }, () => m.panel(0.007, r * 0.5, { c: 'gold', at: [0, 0, -0.004] }));
  m.group({ at: [0, -0.024, z], ry: -60 }, () => m.panel(0.005, r * 0.74, { c: 'gold', at: [0, 0, -0.006] }));
}

function gravestone(m, kind, at, rz = 0, lean = 0, tint = '#b9b5a8') {
  const st = { c: 'concrete', tint };
  m.group({ at, rz, rx: lean }, () => {
    if (kind === 'round') {
      m.extrude(outlineOf({ x: 0, z: 0, w: 0.058, h: 0.1, rise: 0.029 }, 3), 0.012, { ...st, rx: 90, at: [0, 0.006, 0] });
    } else if (kind === 'point') {
      m.extrude(outlineOf({ x: 0, z: 0, w: 0.05, h: 0.105, rise: 0.036 }, 2), 0.012, { ...st, rx: 90, at: [0, 0.006, 0] });
    } else if (kind === 'cross') {
      m.box(0.07, 0.05, 0.026, { ...st, open: 'b' });
      m.box(0.05, 0.034, 0.016, { ...st, at: [0, 0, 0.026] });
      m.box(0.016, 0.014, 0.12, { ...st, at: [0, 0, 0.04] });
      m.box(0.062, 0.014, 0.016, { ...st, at: [0, 0, 0.112] });
    } else if (kind === 'chest') {
      m.box(0.085, 0.2, 0.062, { ...st, open: 'b' });
      m.box(0.1, 0.215, 0.012, { ...st, at: [0, 0, 0.062], bevel: 0.003 });
    } else {
      m.box(0.062, 0.013, 0.085, { ...st, open: 'b' });
    }
  });
}

function nave(m) {
  const WH = NH - P;
  const bay = ND / 3;
  m.box(NW + 0.024, ND + 0.024, P, { ...ASHLAR, tint: '#c9c0ab', open: 'b', bevel: 0.006 });
  m.group({ at: [0, 0, P] }, () => {
    const lights = (xs) => xs.map((x) => ({ x, z: 0.11, w: 0.12, h: 0.25, rise: 0.1 }));
    const walls = { ...STONE, reveal: ASHLAR };
    const quarries = [[RUBY, AZURE], [AZURE, AMBER], [AMBER, RUBY]];
    m.side('e', NW, ND, () => {
      const ops = lights([-bay, 0, bay]);
      wallA(m, ND, WH, ops, walls);
      ops.forEach((p, i) => lancet(m, p, { quarry: quarries[i] }));
      for (const x of [-1.5, -0.5, 0.5, 1.5]) buttress(m, x * bay * 0.955, -P, { stone: STONE, h: 0.37 });
    });
    m.side('w', NW, ND, () => {
      const ops = lights([0, bay]);
      wallA(m, ND, WH, ops, walls);
      ops.forEach((p, i) => lancet(m, p, { quarry: quarries[i + 1] }));
      for (const x of [-0.5, 0.5, 1.5]) buttress(m, x * bay * 0.955, -P, { stone: STONE, h: 0.37 });
    });
    for (const s of ['s', 'n']) m.side(s, NW, ND, () => wallA(m, NW, WH, [], { ...STONE, gable: RISE }));
    roof(m, { type: 'gable', w: NW, d: ND, rise: RISE, c: 'slate', tint: SLATE, at: [0, 0, WH], over: 0.028, overEnd: -0.02, trim: 'stoneDark', gutter: 'metalBlack' });
    for (const s of [-1, 1]) gableCoping(m, NW, RISE, { at: [0, s * (ND / 2 - 0.018), WH + 0.012] });
    // A stone cross on the east gable.
    m.group({ at: [0, ND / 2 - 0.018, WH + RISE + 0.04] }, () => {
      m.box(0.014, 0.014, 0.085, { ...ASHLAR });
      m.box(0.05, 0.014, 0.014, { ...ASHLAR, at: [0, 0, 0.048] });
    });
  });
}

function chancel(m) {
  const WH = CH - P;
  m.box(CW + 0.024, CD + 0.024, P, { ...ASHLAR, tint: '#c9c0ab', open: 'b', bevel: 0.006 });
  m.group({ at: [0, 0, P] }, () => {
    const walls = { ...STONE, reveal: ASHLAR };
    for (const s of ['e', 'w']) {
      m.side(s, CW, CD, () => {
        const p = { x: 0.01, z: 0.1, w: 0.06, h: 0.17, rise: 0.052 };
        wallA(m, CD, WH, [p], walls);
        lancet(m, p, { lights: 1, quarry: [s === 'e' ? AMBER : AZURE] });
      });
    }
    m.side('n', CW, CD, () => {
      const p = { x: 0, z: 0.09, w: 0.19, h: 0.33, rise: 0.16 };
      wallA(m, CW, WH, [p], { ...walls, gable: CRISE });
      lancet(m, p, { lights: 3, eye: { c: 'glassTint', tint: '#9fb0e6' }, quarry: [RUBY, AMBER, AZURE] });
      for (const s of [-1, 1]) m.group({ at: [s * CW / 2, 0, 0], rz: s * 45 }, () => buttress(m, 0, -P, { stone: STONE, h: 0.3, out: 0.06 }));
    });
    // The roof stops under the coping at the east end and runs into the nave's gable wall at the other.
    roof(m, { type: 'gable', w: CW, d: CD + 0.024, rise: CRISE, c: 'slate', tint: SLATE, at: [0, -0.012, WH], over: 0.026, overEnd: -0.02, trim: 'stoneDark', gutter: 'metalBlack' });
    gableCoping(m, CW, CRISE, { at: [0, CD / 2 - 0.018, WH + 0.012] });
  });
}

function vestry(m) {
  // A lean-to against the north-west bay of the nave, with the back door and a stove chimney.
  const VW = 0.2, VD = 0.27, VH = 0.27, UP = 0.13;
  m.group({ at: [-NW / 2 - VW / 2, 0.29, 0] }, () => {
    m.box(VW + 0.02, VD + 0.02, P, { ...ASHLAR, tint: '#c9c0ab', open: 'b', bevel: 0.006 });
    m.group({ at: [0, 0, P] }, () => {
      const WH = VH - P;
      m.side('w', VW, VD, () => {
        const ops = [{ x: -0.06, z: 0, w: 0.085, h: 0.2 }, { x: 0.07, z: 0.08, w: 0.06, h: 0.09 }];
        wall(m, VD, WH, ops, { ...STONE, reveal: ASHLAR });
        door(m, -0.06, 0, 0.085, 0.2, { c: 'doorWood', frame: 'trimDark', light: null, handle: 'metalBlack', step: ASHLAR, panels: [1, 1] });
        win(m, 0.07, 0.08, 0.06, 0.09, { glass: 'glassDark', frame: 'trimDark', bars: [1, 1], sill: ASHLAR });
      });
      for (const s of ['s', 'n']) {
        m.side(s, VW, VD, () => {
          // The end walls follow the lean-to: low at the outside, high against the nave.
          const hi = s === 's' ? VW / 2 : -VW / 2, lo = -hi;
          m.poly(s === 's' ? [[-VW / 2, 0, 0], [VW / 2, 0, 0], [hi, 0, WH + UP], [lo, 0, WH]] : [[-VW / 2, 0, 0], [VW / 2, 0, 0], [lo, 0, WH], [hi, 0, WH + UP]], STONE);
        });
      }
      const x0 = -VW / 2 - 0.028, x1 = VW / 2, L = VD / 2 + 0.02, k = UP / VW, z0 = WH - 0.028 * k;
      m.quad([x0, -L, z0 + 0.012], [x1, -L, WH + UP + 0.012], [x1, L, WH + UP + 0.012], [x0, L, z0 + 0.012], { c: 'slate', tint: SLATE });
      m.quad([x0, L, z0 - 0.01], [x0, -L, z0 - 0.01], [x0, -L, z0 + 0.012], [x0, L, z0 + 0.012], { c: 'stoneDark' });
      for (const s of [-1, 1]) m.poly(s > 0 ? [[x0, L, z0 - 0.01], [x0, L, z0 + 0.012], [x1, L, WH + UP + 0.012], [x1, L, WH + UP - 0.01]] : [[x0, -L, z0 - 0.01], [x1, -L, WH + UP - 0.01], [x1, -L, WH + UP + 0.012], [x0, -L, z0 + 0.012]], { c: 'stoneDark' });
      m.rod([x0 - 0.007, -L, z0 - 0.002], [x0 - 0.007, L, z0 - 0.002], 0.007, { c: 'metalBlack', sides: 6 });
      m.box(VW, 0.012, 0.008, { c: 'metalMid', tint: '#9aa0a6', at: [0.002, 0, WH + UP + 0.012], rz: 90 });
    });
    chimney(m, { w: 0.05, d: 0.06, h: 0.58, c: 'stone', tint: STONE.tint, pots: 1, at: [0.06, VD / 2 - 0.035, 0] });
  });
}

function tower(m) {
  const WH = TH - P;
  m.box(TW + 0.03, TW + 0.03, P + 0.01, { ...ASHLAR, tint: '#c9c0ab', open: 'b', bevel: 0.008 });
  m.group({ at: [0, 0, P] }, () => {
    const walls = { ...STONE, reveal: ASHLAR };
    const belfry = { x: 0, z: 0.9, w: 0.105, h: 0.2, rise: 0.085 };
    const slit = { x: 0, z: 0.16, w: 0.045, h: 0.13, rise: 0.04 };
    m.side('s', TW, TW, () => {
      const dr = { x: 0, z: 0, w: 0.15, h: 0.29, rise: 0.1 }, ww = { x: 0, z: 0.43, w: 0.1, h: 0.21, rise: 0.085 };
      wallA(m, TW, WH, [dr, ww, belfry], walls);
      archDoor(m, dr);
      lancet(m, ww, { quarry: [AZURE, RUBY] });
      louvre(m, belfry);
      clock(m, 0.77, 0.052);
      for (const s of [-1, 1]) m.group({ at: [s * TW / 2, 0, 0], rz: s * 45 }, () => buttress(m, 0, -P, { stone: STONE, h: 0.62, out: 0.065, w: 0.055 }));
    });
    for (const s of ['e', 'w']) {
      m.side(s, TW, TW, () => {
        wallA(m, TW, WH, [slit, belfry], walls);
        lancet(m, slit, { lights: 1 });
        louvre(m, belfry);
        if (s === 'e') clock(m, 0.77, 0.052);
      });
    }
    m.side('n', TW, TW, () => {
      wallA(m, TW, WH, [belfry], walls);
      louvre(m, belfry);
    });
    for (const z of [0.4, 0.86]) m.box(TW + 0.014, TW + 0.014, 0.012, { ...ASHLAR, at: [0, 0, z] });
    // Corbel table, embattled parapet, a lead roof and a short lead spike.
    m.box(TW + 0.024, TW + 0.024, 0.016, { ...ASHLAR, at: [0, 0, WH - 0.012] });
    const PT = 0.024, pz = WH + 0.004, po = TW / 2 + 0.006;
    for (const [w, d, x, y] of [[TW + 0.012, PT, 0, -po + PT / 2], [TW + 0.012, PT, 0, po - PT / 2], [PT, TW - 0.02, -po + PT / 2, 0], [PT, TW - 0.02, po - PT / 2, 0]]) {
      m.box(w, d, 0.04, { ...STONE, at: [x, y, pz] });
    }
    const L = [[0, 0], [0.075, 0], [0.075, PT], [PT, PT], [PT, 0.075], [0, 0.075]];
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) m.extrude(L.map(([x, y]) => [sx * (po - x), sy * (po - y)]), 0.036, { ...STONE, at: [0, 0, pz + 0.04] });
      for (const t of [-0.062, 0.062]) {
        m.box(0.066, PT, 0.036, { ...STONE, at: [t, sx * (po - PT / 2), pz + 0.04] });
        m.box(PT, 0.066, 0.036, { ...STONE, at: [sx * (po - PT / 2), t, pz + 0.04] });
      }
    }
    m.box(TW - 0.02, TW - 0.02, 0.006, { c: 'seam', tint: LEAD, at: [0, 0, WH + 0.006], uv: { scale: 0.4 } });
    m.lathe([[0.125, 0], [0.1, 0.03], [0, 0.56]], { c: 'seam', tint: LEAD, sides: 8, at: [0, 0, WH + 0.012], smooth: false, uv: { scale: 0.3 }, phase: 22.5 });
    m.group({ at: [0, 0, WH + 0.56] }, () => {
      m.sphere(0.013, { c: 'gold', seg: 8, rings: 5, at: [0, 0, 0.012] });
      m.box(0.007, 0.007, 0.075, { c: 'gold', at: [0, 0, 0.02] });
      m.box(0.04, 0.007, 0.007, { c: 'gold', at: [0, 0, 0.066] });
    });
  });
}

function porch(m) {
  // An open timber porch on dwarf stone walls, in the tower's front wall frame.
  const W = 0.25, D = 0.14, EH = 0.25, R = 0.1, oak = { c: 'planks', tint: OAK };
  m.group({ at: [0, -D / 2, 0] }, () => {
    for (const s of [-1, 1]) {
      m.box(0.026, D, 0.1, { ...STONE, at: [s * (W / 2 - 0.013), 0, 0], open: 'b' });
      m.box(0.034, D + 0.008, 0.008, { ...ASHLAR, at: [s * (W / 2 - 0.013), 0, 0.1] });
      for (const y of [-D / 2 + 0.012, D / 2 - 0.012]) m.box(0.014, 0.014, EH - 0.108, { ...oak, at: [s * (W / 2 - 0.013), y, 0.108], uv: { rot: 90 } });
      m.box(0.016, D, 0.014, { ...oak, at: [s * (W / 2 - 0.013), 0, EH - 0.014] });
      // Open side lights: three slender balusters.
      for (const y of [-0.03, 0, 0.03]) m.box(0.006, 0.006, EH - 0.122, { ...oak, at: [s * (W / 2 - 0.013), y, 0.108] });
      m.bar([s * (W / 2 - 0.02), -D / 2 + 0.012, EH - 0.07], [s * 0.045, -D / 2 + 0.012, EH + R * 0.52], 0.012, { ...oak, d: 0.01 });
    }
    m.box(W, 0.012, 0.014, { ...oak, at: [0, -D / 2 + 0.012, EH - 0.014] });
    m.box(0.012, 0.012, R * 0.8, { ...oak, at: [0, -D / 2 + 0.012, EH] });
    roof(m, { type: 'gable', w: W, d: D, rise: R, c: 'slate', tint: SLATE, at: [0, 0, EH], over: 0.022, overEnd: 0.014, th: 0.01, trim: 'woodDark', gutter: null, ridge: null });
    // The ridge ends 0.006 proud of the bargeboards: the kit's own stops 0.002 off them.
    m.rod([0, -D / 2 - 0.02, EH + R + 0.01], [0, D / 2 + 0.016, EH + R + 0.01], 0.011, { c: 'slate', tint: SLATE, g: 0.45, sides: 6 });
    m.box(0.02, 0.02, 0.03, { c: 'lampGlass', at: [0, -0.03, EH - 0.048] });
    m.box(0.026, 0.026, 0.005, { c: 'metalBlack', at: [0, -0.03, EH - 0.018] });
    m.box(W - 0.04, D + 0.03, 0.012, { c: 'paving', tint: '#c9c0ad', at: [0, -0.012, 0.018], uv: { scale: 0.5 } });
  });
}

function churchyard(m) {
  const PAVE = { c: 'paving', tint: '#c9c0ad', uv: { scale: 0.5 } };
  const front = TY - TW / 2;
  m.box(0.13, front + 0.97 - 0.14, 0.012, { ...PAVE, at: [X, (front - 0.14 - 0.97) / 2, 0.018] });
  // A low rubble wall with a dressed coping along the front and the east side, gate piers at the path.
  const run = (x0, y0, x1, y1) => {
    const len = Math.hypot(x1 - x0, y1 - y0), rz = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
    m.box(len, 0.034, 0.085, { ...STONE, at: [(x0 + x1) / 2, (y0 + y1) / 2, 0], rz, open: 'b' });
    m.box(len + 0.01, 0.044, 0.01, { ...ASHLAR, at: [(x0 + x1) / 2, (y0 + y1) / 2, 0.085], rz });
  };
  const WY = -0.945, EX = 0.69;
  run(-0.69, WY, X - 0.1, WY);
  // The two runs lap over each other at the corner.
  run(X + 0.1, WY, EX + 0.017, WY);
  run(EX, WY - 0.017, EX, -0.1);
  for (const x of [X - 0.1, X + 0.1]) {
    m.box(0.046, 0.046, 0.125, { ...ASHLAR, at: [x, WY, 0], open: 'b' });
    // A lantern on each pier: the only light the build camera sees, as the porch roof hides its lamp.
    m.box(0.032, 0.032, 0.006, { c: 'metalBlack', at: [x, WY, 0.125] });
    m.box(0.024, 0.024, 0.032, { c: 'lampGlass', at: [x, WY, 0.131] });
    m.cone(0.024, 0.014, { c: 'metalBlack', sides: 4, at: [x, WY, 0.163], phase: 45 });
  }
  // Noticeboard beside the gate.
  m.group({ at: [0.2, -0.86, 0], rz: -8 }, () => {
    const oak = { c: 'planks', tint: OAK, uv: { rot: 90 } };
    for (const x of [-0.06, 0.06]) m.box(0.011, 0.011, 0.2, { ...oak, at: [x, 0, 0] });
    // The board ends on the posts' inner faces.
    m.box(0.109, 0.012, 0.095, { c: 'doorNavy', at: [0, 0, 0.09] });
    m.sweep([[-0.078, 0.188], [0, 0.208], [0.078, 0.188], [0.078, 0.196], [0, 0.217], [-0.078, 0.196]], 0.03, { c: 'woodDark' });
    text(m, "ST MARY'S", { h: 0.011, c: 'gold', at: [0, -0.006, 0.166] });
    // Notices: thin slabs, so that nothing shows of their backs from the side.
    m.box(0.045, 0.005, 0.058, { c: 'chalk', at: [-0.03, -0.0085, 0.098] });
    m.box(0.04, 0.005, 0.03, { c: 'chalk', at: [0.03, -0.0085, 0.126] });
    m.box(0.04, 0.005, 0.022, { c: 'flowerYellow', tint: '#e6d9a0', at: [0.03, -0.0085, 0.098] });
  });
  // Graves in the east churchyard, a chest tomb and a yew.
  gravestone(m, 'round', [0.38, -0.7, 0], 6, 4);
  gravestone(m, 'cross', [0.56, -0.66, 0], -4);
  gravestone(m, 'point', [0.33, -0.44, 0], 10, -5, '#aeb0a2');
  gravestone(m, 'slab', [0.5, -0.42, 0], -8, 7, '#c2bba8');
  gravestone(m, 'round', [0.62, -0.3, 0], 3, -3, '#a9a79b');
  gravestone(m, 'chest', [0.42, -0.12, 0], 8);
  gravestone(m, 'point', [0.6, 0.02, 0], -6, 5);
  gravestone(m, 'round', [0.36, 0.2, 0], 12, 3, '#b3b3a6');
  gravestone(m, 'slab', [-0.6, -0.5, 0], 5, -6, '#b3b3a6');
  gravestone(m, 'cross', [-0.55, -0.22, 0], -7);
  leafMass(m, { at: [-0.6, -0.8, 0.07], r: [0.07, 0.06, 0.06], cards: 9, cell: 3, size: 0.075, seed: 21, dark: '#7d9a66' });
  leafMass(m, { at: [0.385, -0.745, 0.035], r: 0.02, cards: 3, cell: 3, size: 0.04, seed: 4, inner: false });
  leafMass(m, { at: [0.6, 0.065, 0.035], r: 0.02, cards: 3, cell: 3, size: 0.04, seed: 8, inner: false });
  m.group({ at: [0.5, 0.62, 0] }, () => {
    m.lathe([[0.05, 0], [0.034, 0.04], [0.028, 0.2], [0.024, 0.27]], { c: 'bark', tint: '#a08a78', sides: 8, smooth: 'all' });
    const light = '#5f7a58', dark = '#2c4636';
    leafMass(m, { at: [0, 0, 0.36], r: [0.2, 0.2, 0.2], cards: 34, cell: 1, size: 0.13, light, dark, seed: 11 });
    leafMass(m, { at: [0.02, -0.01, 0.6], r: [0.14, 0.14, 0.16], cards: 22, cell: 1, size: 0.12, light, dark, seed: 12, detail: 0 });
  });
  // A bench facing the path.
  m.group({ at: [X + 0.2, -0.6, 0], rz: 90 }, () => {
    for (const x of [-0.07, 0.07]) m.box(0.008, 0.05, 0.05, { c: 'metalBlack', at: [x, 0, 0] });
    m.box(0.17, 0.05, 0.008, { c: 'planks', tint: OAK, at: [0, 0, 0.05] });
    m.box(0.17, 0.008, 0.052, { c: 'planks', tint: OAK, at: [0, 0.026, 0.055], rx: -10 });
  });
}

function church() {
  const m = new Mesh();
  m.group({ at: [X, NY, 0] }, () => nave(m));
  m.group({ at: [X, NY + ND / 2 + CD / 2, 0] }, () => chancel(m));
  m.group({ at: [X, NY, 0] }, () => vestry(m));
  m.group({ at: [X, TY, 0] }, () => {
    tower(m);
    m.side('s', TW, TW, () => porch(m));
  });
  churchyard(m);
  // A dove on the nave ridge.
  m.group({ at: [X, 0.3, NH + RISE + 0.024], rz: 25 }, () => {
    m.blob(0.012, { c: 'flowerWhite', detail: 0, jitter: 0.05, at: [0, 0, 0.012], s: [0.8, 1.6, 0.85] });
    m.sphere(0.007, { c: 'flowerWhite', seg: 5, rings: 3, at: [0, -0.016, 0.022] });
  });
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
    notes: 'A small parish church at true scale (the tower is 10 m to the parapet, 15 m to the cross): rubble walls with dressed-stone plinths, strings, reveals and gable copings under steep slate roofs; a west tower over the boarded door with diagonal buttresses, a clock on two faces, louvred belfry openings, battlements and a short lead spike; a nave with buttresses between two-light traceried windows cut into the wall (dark glass with coloured panels, so it stays dark at night), a lower chancel with a three-light east window, a lean-to vestry with a stove chimney, an open timber porch with a lantern. In the churchyard: a flagged path between gate piers, a low wall, a noticeboard, a bench, gravestones, a chest tomb and a yew.',
    ground: true,
    peekViews: [['hero', 38, 30], ['low', -32, 14], ['back-left', 215, 26], ['top', 0, 89]],
    build: church,
  },
];
