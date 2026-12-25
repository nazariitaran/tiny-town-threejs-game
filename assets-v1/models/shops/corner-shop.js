import { Mesh } from 'kit/mesh.js';
import { hipRoof, gableRoof, win, door, chimney, awning, pixelText } from 'kit/arch.js';
import { glazing, glassDoor, wheelieBin, crate, carton, downpipe, aBoard } from 'models/shops/_lib.js';

const GREEN = 'doorGreen', BRICK = 'wallBrick';

// A painted timber shop front on a wall frame: pilasters, a panelled stall riser and the glazing above it.
function shopFront(m, x, w, z0, z1, bays) {
  const pil = 0.06, riser = 0.11;
  m.group({ at: [x, 0, 0] }, () => {
    for (const s of [-1, 1]) {
      m.box(pil, 0.03, z1 - z0, { c: GREEN, at: [s * (w / 2 - pil / 2), -0.006, z0] });
      m.box(pil + 0.014, 0.04, 0.03, { c: GREEN, at: [s * (w / 2 - pil / 2), -0.008, z0], g: [0, 0.5] });
    }
    const iw = w - 2 * pil;
    m.box(iw, 0.022, riser, { c: GREEN, at: [0, -0.004, z0] });
    for (let i = 0; i < bays; i++) m.panel((iw / bays) * 0.76, riser * 0.56, { c: GREEN, at: [-iw / 2 + (iw * (i + 0.5)) / bays, -0.0185, z0 + riser * 0.22], g: [0, 0.3] });
    m.box(iw, 0.022, 0.04, { c: GREEN, at: [0, -0.004, z1 - 0.04] });
    glazing(m, 0, z0 + riser, iw, z1 - z0 - riser - 0.04, { bays, frame: 'trimCream', transom: 0.055, bar: 0.02 });
  });
}

function newsRack(m, { at, rz }) {
  m.group({ at, rz }, () => {
    for (const s of [-1, 1]) m.bar([s * 0.085, 0.0, 0], [s * 0.085, 0.07, 0.25], 0.012, { c: 'metalDark' });
    const heads = ['signRed', 'trimDark', 'signBlue'];
    for (let k = 0; k < 3; k++) {
      m.group({ at: [0, 0.012 + k * 0.022, 0.03 + k * 0.074], rx: -16 }, () => {
        m.box(0.18, 0.03, 0.012, { c: 'metalDark', at: [0, -0.012, -0.006] });
        for (const s of [-1, 1]) {
          m.box(0.075, 0.014, 0.066, { c: 'chalk', at: [s * 0.043, -0.008, 0.006] });
          m.panel(0.065, 0.014, { c: heads[(k + (s > 0 ? 1 : 0)) % 3], at: [s * 0.043, -0.0185, 0.05] });
          m.panel(0.055, 0.006, { c: 'greyMid', at: [s * 0.043, -0.0185, 0.034] });
          m.panel(0.04, 0.006, { c: 'greyMid', at: [s * 0.043 - 0.007, -0.0185, 0.022] });
        }
      });
    }
  });
}

function bucket(m, at, flowers, seed) {
  m.group({ at }, () => {
    m.cyl(0.026, 0.06, { c: 'metalLight', r2: 0.034, sides: 8 });
    flowers.forEach((c, i) => m.blob(0.024, { c, detail: 0, jitter: 0.12, seed: seed + i, at: [Math.cos(i * 2.1 + seed) * 0.016, Math.sin(i * 2.1 + seed) * 0.016, 0.075 + (i % 2) * 0.012] }));
    m.blob(0.03, { c: 'leaf', detail: 0, jitter: 0.1, seed, at: [0, 0, 0.058], s: [1, 1, 0.5] });
  });
}

function cornerShop() {
  const m = new Mesh();
  const W = 1.16, D = 0.9, CX = -0.065, CY = 0.11;
  const P = 0.05, Z1 = 0.5, FASCIA = 0.12, Z2 = 1.02, CH = 0.26;
  const hw = W / 2, hd = D / 2;
  const gz = [0, Z2];

  // Paving along the shop front and the side street, and a pad for the bins.
  m.extrude([[-0.69, -0.72], [0.72, -0.72], [0.72, 0.6], [0.46, 0.6], [0.46, -0.3], [-0.69, -0.3]], 0.032, { c: 'pavement', g: [0.2, 1] });
  for (const x of [-0.36, 0.0, 0.36]) m.decal(0.008, 0.4, { c: 'pavementJoint', at: [x, -0.52, 0.0355] });
  for (const y of [-0.3, 0.02, 0.32]) m.decal(0.24, 0.008, { c: 'pavementJoint', at: [0.6, y, 0.0355] });
  m.box(0.62, 0.17, 0.03, { c: 'concrete', at: [0.1, 0.635, 0], bevel: 0.006, open: 'b' });

  m.group({ at: [CX, CY, 0] }, () => {
    m.box(W + 0.04, D + 0.04, P + 0.015, { c: 'stone', bevel: 0.012, open: 'b' });
    // Ground floor with the corner cut away for the shop door; the flat above keeps its square corner.
    m.extrude([[-hw, -hd], [hw - CH, -hd], [hw, -hd + CH], [hw, hd], [-hw, hd]], Z1 - P, { c: BRICK, at: [0, 0, P], gz, capBottom: false });
    m.box(W, D, Z2 - Z1, { c: BRICK, at: [0, 0, Z1], gz, open: 't' });
    // Shop fascia on the two street sides, a string course all round and a cornice under the eaves.
    const e = 0.018, t = 0.05;
    m.extrude([[-hw - e, -hd - e], [hw + e, -hd - e], [hw + e, hd - 0.2], [hw - t, hd - 0.2], [hw - t, -hd + t], [-hw - e, -hd + t]], FASCIA, { c: GREEN, at: [0, 0, Z1] });
    m.box(W + 0.07, D + 0.07, 0.026, { c: 'trimCream', at: [0, 0, Z1 + FASCIA], bevel: 0.008 });
    m.box(W + 0.05, D + 0.05, 0.03, { c: 'trimCream', at: [0, 0, Z2 - 0.03] });
    hipRoof(m, { w: W, d: D, rise: 0.27, c: 'roofSlate', over: 0.075, rows: 5, at: [0, 0, Z2 + 0.03], cFascia: 'trimWhite' });
    m.box(W - D + 0.1, 0.045, 0.03, { c: 'roofCharcoal', at: [0, 0, Z2 + 0.03 + 0.258], bevel: 0.008 });
    chimney(m, { w: 0.14, d: 0.19, h: 1.37, at: [-0.33, 0.1, 0], pots: 2 });

    // Dormer on the street slope.
    m.group({ at: [0, -0.25, Z2 + 0.06] }, () => {
      m.box(0.2, 0.24, 0.15, { c: 'trimCream', open: 'b' });
      gableRoof(m, { w: 0.2, d: 0.3, rise: 0.075, c: 'roofSlate', cWall: 'trimCream', cBarge: 'trimWhite', at: [0, 0.03, 0.15], rows: 2, over: 0.035, overEnd: 0.03, th: 0.02 });
      m.side('s', 0.2, 0.24, () => win(m, 0, 0.05, 0.13, 0.095, { glass: 'glassShop', mull: [1, 0], sill: null, bar: 0.016 }));
    });
    // A few odd bricks, so the plain walls are not one flat colour.
    const bricks = [['s', 0.02, 0.9], ['s', -0.5, 0.78], ['s', 0.5, 0.93], ['e', 0, 0.82], ['e', 0.4, 0.9], ['e', -0.4, 0.94], ['n', 0.02, 0.86], ['n', -0.42, 0.7], ['n', 0.5, 0.45], ['n', 0.06, 0.16], ['n', -0.45, 0.3], ['n', 0.5, 0.93], ['w', -0.3, 0.5], ['w', 0.2, 0.2], ['w', 0.3, 0.38], ['w', -0.36, 0.14], ['w', 0.05, 0.44], ['w', -0.05, 0.93]];
    bricks.forEach(([sd, x, z], i) => m.side(sd, W, D, () => {
      m.panel(0.07, 0.022, { c: i % 3 ? 'wallBrickDark' : 'wallPeach', at: [x, -0.003, z], g: i % 3 ? 0.9 : 0.2 });
      m.panel(0.07, 0.022, { c: i % 3 ? 'wallBrickDark' : 'wallPeach', at: [x + 0.04, -0.003, z + 0.03], g: i % 3 ? 0.9 : 0.2 });
    }));

    // Cast-iron post under the corner.
    m.group({ at: [hw - 0.04, -hd + 0.04, P] }, () => {
      m.cyl(0.03, 0.04, { c: GREEN, sides: 8, bevel: 0.006 });
      m.cyl(0.017, Z1 - P, { c: GREEN, sides: 8 });
      m.cyl(0.017, 0.035, { c: GREEN, sides: 8, r2: 0.034, at: [0, 0, Z1 - P - 0.035] });
    });

    // Shop door on the cut corner.
    m.group({ at: [hw - CH / 2, -hd + CH / 2, 0], rz: 45 }, () => {
      const cw = CH * Math.SQRT2, z0 = P + 0.015;
      m.box(cw - 0.012, 0.024, Z1 - P, { c: GREEN, at: [0, 0, P] });
      m.group({ at: [0, -0.012, 0] }, () => {
        m.frame(0.25, 0.375, 0.022, 0.014, { c: 'trimCream', at: [0, 0, z0 - 0.02] });
        glassDoor(m, 0, z0, 0.205, 0.33, { c: GREEN, kick: 0.07 });
        m.panel(0.09, 0.04, { c: 'trimWhite', at: [0, -0.007, z0 + 0.2] });
        m.panel(0.09, 0.012, { c: 'signRed', at: [0, -0.0105, z0 + 0.214] });
        m.panel(0.2, 0.05, { c: 'glassDark', at: [0, -0.003, z0 + 0.362] });
      });
      m.decal(0.19, 0.09, { c: 'carpetRed', at: [0, -0.075, z0 + 0.004] });
    });

    m.side('s', W, D, () => {
      shopFront(m, -CH / 2, W - CH, P, Z1, 3);
      awning(m, -CH / 2, Z1 + 0.005, W - CH - 0.04, { out: 0.2, drop: 0.1, stripes: 8, c: ['awnGreen', 'awnWhite'], valance: 0.035 });
      pixelText(m, 'CORNER SHOP', { px: 0.013, c: 'postGold', g: 0.85, at: [0, -e, Z1 + 0.016] });
      win(m, -0.32, 0.71, 0.2, 0.25, { glass: 'glassShop', lintel: 'stone', sill: 'stone', box: { c: 'woodDark', plants: ['flowerRed', 'leaf', 'flowerYellow', 'leaf'] } });
      win(m, 0.32, 0.71, 0.2, 0.25, { glass: 'glassShop', lintel: 'stone', sill: 'stone' });
      // Hanging sign on a bracket between the windows.
      m.rod([0, 0, 0.95], [0, -0.21, 0.95], 0.009, { c: 'metalBlack' });
      m.rod([0, 0, 0.84], [0, -0.13, 0.945], 0.007, { c: 'metalBlack' });
      for (const y of [-0.09, -0.17]) m.rod([0, y, 0.95], [0, y, 0.905], 0.004, { c: 'metalBlack', sides: 4 });
      m.cyl(0.082, 0.014, { c: GREEN, sides: 14, at: [-0.007, -0.13, 0.83], ry: 90 });
      m.cyl(0.07, 0.024, { c: 'trimCream', sides: 14, at: [-0.012, -0.13, 0.83], ry: 90 });
      for (const s of [-1, 1]) {
        m.sphere(0.034, { c: 'tomato', seg: 8, rings: 5, at: [s * 0.012, -0.13, 0.824], s: [0.3, 1, 0.95] });
        m.blob(0.014, { c: 'leaf', detail: 0, seed: 3, at: [s * 0.014, -0.118, 0.862], s: [0.4, 1.3, 0.7] });
      }
    });

    m.side('e', W, D, () => {
      shopFront(m, -0.01, 0.36, P, Z1, 1);
      pixelText(m, 'GROCER', { px: 0.013, c: 'postGold', g: 0.85, at: [-0.1, -e, Z1 + 0.016] });
      door(m, 0.32, P, 0.16, 0.3, { c: 'doorRed', light: 'glassShop' });
      m.box(0.24, 0.07, 0.016, { c: 'trimCream', at: [0.32, -0.035, P + 0.36] });
      m.box(0.05, 0.026, 0.066, { c: 'postRed', at: [0.2, -0.013, P + 0.17], bevel: 0.005 });
      win(m, -0.22, 0.71, 0.19, 0.25, { glass: 'glassShop', lintel: 'stone', sill: 'stone' });
      win(m, 0.22, 0.71, 0.19, 0.25, { glass: 'glassShop', lintel: 'stone', sill: 'stone' });
      downpipe(m, 0.42, P, Z2 - 0.03);
    });

    m.side('w', W, D, () => {
      // Painted wall sign on the blind gable.
      m.panel(0.72, 0.25, { c: GREEN, at: [0, -0.003, 0.67] });
      m.panel(0.68, 0.21, { c: 'trimCream', at: [0, -0.006, 0.69] });
      pixelText(m, 'FRESH', { px: 0.02, c: GREEN, g: 0.6, at: [0, -0.005, 0.725] });
      win(m, -0.2, 0.3, 0.16, 0.13, { glass: 'glassDark', mull: [1, 0], sill: 'stone' });
      downpipe(m, 0.4, P, Z2 - 0.03);
    });

    m.side('n', W, D, () => {
      door(m, 0.28, P, 0.16, 0.3, { c: 'doorWood', light: null });
      win(m, -0.2, 0.24, 0.2, 0.17, { glass: 'glassShop', sill: 'stone', lintel: 'stone' });
      win(m, 0.28, 0.71, 0.18, 0.24, { glass: 'glassShop', lintel: 'stone', sill: 'stone' });
      win(m, -0.24, 0.76, 0.13, 0.15, { glass: 'glassShop', mull: [1, 0], sill: 'stone' });
      // Extract fan and a dish.
      m.box(0.11, 0.03, 0.11, { c: 'metalLight', at: [0.02, -0.015, 0.33], bevel: 0.006 });
      m.cyl(0.04, 0.008, { c: 'metalBlack', sides: 10, at: [0.02, -0.03, 0.385], rx: 90 });
      m.rod([-0.47, 0, 0.9], [-0.47, -0.05, 0.92], 0.006, { c: 'metalMid' });
      m.lathe([[0, 0], [0.04, 0.012], [0.055, 0.03]], { c: 'metalWhite', sides: 10, at: [-0.47, -0.05, 0.92], rx: 60, capTop: false, smooth: 'all' });
    });

    // Bins and boxes by the back door.
    wheelieBin(m, { c: 'metalGreen', at: [0.04, hd + 0.085, 0.03], rz: 180 });
    wheelieBin(m, { c: 'metalDark', lid: 'metalBlue', at: [0.19, hd + 0.085, 0.03], rz: 172 });
    carton(m, { at: [0.38, hd + 0.07, 0.03], rz: 12 });
    carton(m, { at: [0.385, hd + 0.07, 0.1], rz: -8, w: 0.08, d: 0.07, h: 0.05 });
  });

  // Out front: fruit on a stepped stand, flower buckets, a news rack and a headline board on the side street.
  const FY = CY - hd;
  m.box(0.56, 0.12, 0.1, { c: 'woodDark', at: [-0.2, FY - 0.09, 0.03], open: 'b' });
  m.box(0.4, 0.12, 0.04, { c: 'woodDark', at: [-0.2, FY - 0.21, 0.03], open: 'b' });
  const back = [['flowerOrange'], ['tomato', 'lettuce', 'tomato'], ['flowerYellow']];
  back.forEach((fruit, i) => crate(m, { at: [-0.38 + i * 0.18, FY - 0.09, 0.145], rx: 16, w: 0.16, fruit, seed: i + 1 }));
  crate(m, { at: [-0.29, FY - 0.215, 0.085], rx: 16, w: 0.16, fruit: 'lettuce', n: [2, 2], seed: 5 });
  crate(m, { at: [-0.11, FY - 0.215, 0.085], rx: 16, w: 0.16, fruit: ['flowerPurple', 'flowerRed'], seed: 7 });
  bucket(m, [-0.6, FY - 0.08, 0.03], ['flowerRed', 'flowerYellow', 'flowerPink'], 1);
  bucket(m, [-0.57, FY - 0.17, 0.03], ['flowerWhite', 'flowerPurple', 'flowerPink'], 4);
  newsRack(m, { at: [CX + hw + 0.085, CY - 0.01, 0.03], rz: 90 });
  aBoard(m, { at: [0.62, -0.5, 0.03], rz: 50, text: 'NEWS', px: 0.0055, face: 'chalk', ink: 'trimDark', head: 'signRed', lines: 2, c: 'metalDark' });
  return m;
}

export const models = [
  {
    id: 'corner-shop',
    title: 'Corner shop',
    category: 'shops',
    replaces: ['corner-shop'],
    footprint: [3, 3],
    order: 10,
    notes: 'Brick corner shop with a flat above under a slate hip roof: a green timber shop front on two sides, the door on the cut corner under a cast-iron post, a striped awning, a hanging apple sign, fruit crates, flower buckets and a news rack outside, the flat\'s red door on the side street, bins by the back door and a painted wall sign on the gable.',
    build: cornerShop,
  },
];
