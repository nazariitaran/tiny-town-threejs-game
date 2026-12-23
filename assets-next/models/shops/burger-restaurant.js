import { Mesh } from 'kit/mesh.js';
import { wall, win, door, downpipe, text } from 'kit/real.js';
import { leafMass } from 'kit/flora.js';
import { glazing, glassDoor, parapetRoof, canvasAwning, wheelieBin, condenser, roofVent, bistroTable, chair, parasol, planter, wallBox, roundWalls, roundCap, GLASS, GLASS_SHOP, GALV } from 'models/shops/_lib.js';

const TAU = Math.PI * 2;
const CREAM = { c: 'metal', tint: '#eee3c6' };
const FLUTED = { c: 'seam', tint: '#c3c9ce', uv: { scale: 0.4 } };
const RED = { c: 'shopEnamelRed' };
const CHROME = { c: 'chrome' };
const CONC = { c: 'concrete', tint: '#b9b4a8' };
const RENDER = { c: 'plaster', tint: '#e6dcc4' };

// The landmark: a glossy fibreglass burger, 0.31 across, standing on z = 0.
function burger(m, { at }) {
  m.group({ at }, () => {
    const turn = (profile, c, o = {}) => m.lathe(profile, { c, sides: 14, smooth: 'all', capTop: false, capBottom: false, ...o });
    turn([[0, 0], [0.1, 0], [0.138, 0.01], [0.149, 0.028], [0.142, 0.048], [0.11, 0.052]], 'shopGlossDough', { g: [0.2, 1] });
    // A frill of lettuce: a wavy ring that dips between its ruffles. One skin, like the cheese's corners: a second
    // one a hair below would flicker.
    const n = 20, leaf = { c: 'shopGlossLettuce', g: 1 };
    const P = (i, r, z) => [r * Math.cos((i / n) * TAU), r * Math.sin((i / n) * TAU), z];
    for (let i = 0; i < n; i++) {
      const z0 = i % 2 ? 0.036 : 0.056, z1 = i % 2 ? 0.056 : 0.036, r0 = i % 2 ? 0.168 : 0.158, r1 = i % 2 ? 0.158 : 0.168;
      m.quad(P(i, 0.12, 0.054), P(i, r0, z0), P(i + 1, r1, z1), P(i + 1, 0.12, 0.054), leaf);
    }
    turn([[0.12, 0.054], [0.149, 0.058], [0.155, 0.072], [0.149, 0.086], [0.12, 0.09]], 'shopGlossPatty');
    // A slice of cheese, its corners melting over the patty.
    const a = 0.19, t = 0.07, oct = [];
    for (let k = 0; k < 4; k++) {
      const c = [a * Math.cos(k * TAU / 4), a * Math.sin(k * TAU / 4)], l = [a * Math.cos((k - 1) * TAU / 4), a * Math.sin((k - 1) * TAU / 4)], r = [a * Math.cos((k + 1) * TAU / 4), a * Math.sin((k + 1) * TAU / 4)];
      const p1 = [c[0] + (l[0] - c[0]) * (t / a), c[1] + (l[1] - c[1]) * (t / a)], p2 = [c[0] + (r[0] - c[0]) * (t / a), c[1] + (r[1] - c[1]) * (t / a)];
      oct.push(p1, p2);
      const tip = [c[0] * 0.84, c[1] * 0.84, 0.056];
      m.tri([...p1, 0.095], tip, [...p2, 0.095], { c: 'shopGlossCheese', g: [0.4, 1] });
    }
    m.extrude(oct, 0.006, { c: 'shopGlossCheese', at: [0, 0, 0.089] });
    turn([[0.12, 0.095], [0.146, 0.097], [0.148, 0.103], [0.146, 0.109], [0.12, 0.111]], 'shopGlossTomato');
    turn([[0.12, 0.109], [0.15, 0.116], [0.157, 0.134], [0.149, 0.16], [0.118, 0.19], [0.06, 0.206], [0, 0.21]], 'shopGlossDough', { g: [0.3, 1] });
    for (let i = 0; i < 14; i++) {
      const rr = 0.025 + 0.092 * Math.sqrt((i + 0.5) / 14), an = i * 2.39996 + 0.5;
      const z = 0.127 + 0.083 * Math.sqrt(1 - (rr / 0.157) ** 2);
      m.sphere(0.007, { c: 'sesame', seg: 4, rings: 2, at: [rr * Math.cos(an), rr * Math.sin(an), z + 0.001], rz: i * 47, s: [1, 0.55, 0.4] });
    }
  });
}

// The roadside sign: the burger on a steel pole over an arrow board.
function poleSign(m, { at }) {
  m.group({ at }, () => {
    m.cyl(0.03, 0.03, { c: 'concrete', tint: '#b9b4a8', sides: 10 });
    m.cyl(0.013, 0.62, { c: 'metalLight', sides: 10 });
    m.lathe([[0.013, 0.56], [0.03, 0.6], [0.09, 0.622]], { c: 'chrome', sides: 14, smooth: 'all' });
    burger(m, { at: [0, 0, 0.618] });
    m.group({ at: [0, 0, 0.42], rz: 0 }, () => {
      m.group({ at: [0, 0.017, 0], rx: 90 }, () => m.extrude([[0.14, -0.034], [-0.06, -0.034], [-0.06, -0.06], [-0.15, 0], [-0.06, 0.06], [-0.06, 0.034], [0.14, 0.034]], 0.034, { ...RED }));
      for (const s of [-1, 1]) m.group({ rz: s > 0 ? 0 : 180 }, () => text(m, 'DINER', { h: 0.036, c: 'cream', at: [s * 0.036, -0.017, -0.018] }));
    });
  });
}

function burgerBar() {
  const m = new Mesh();
  const W = 1.3, D = 0.5, R = 0.16, CX = -0.1, CY = 0.2, hw = W / 2, hd = D / 2;
  const SILL = 0.118, HEAD = 0.275, TOP = 0.4, YARD = 0.026;
  const hole = (x, z, w, h) => ({ x, z, w, h });

  // The patio and the path to the door, the drive-through lane and the kitchen yard.
  m.box(1.33, 0.95, 0.03, { c: 'paving', tint: '#d3ccbd', at: [-0.305, -0.495, 0], open: 'b' });
  // The yard, the planted bed and the lane run 0.004 into the kerb; two strips of concrete, level with the car's
  // and the kitchen's bases, close the slit between those and the kerb.
  m.box(0.374, 1.94, 0.027, { c: 'asphalt', tint: '#6a6e78', at: [0.783, 0, 0], open: 'b' });
  m.box(1.314, 0.52, YARD, { ...CONC, at: [-0.093, 0.69, 0], open: 'b' });
  m.box(0.04, 1.94, 0.04, { c: 'concrete', tint: '#cfc9bc', at: [0.58, 0, 0], open: 'b' });
  m.box(0.014, 0.32, 0.03, { ...CONC, at: [0.557, 0.27, 0], open: 'b' });
  m.box(0.014, 0.33, 0.035, { ...CONC, at: [0.557, 0.59, 0], open: 'b' });
  // Markings lie in the asphalt's plane: finish cuts the asphalt out under them.
  m.decal(0.012, 1.86, { c: 'paintWhite', at: [0.94, 0, 0.027] });
  m.tri([0.785, -0.52, 0.027], [0.735, -0.62, 0.027], [0.835, -0.62, 0.027], { c: 'paintWhite' });
  m.decal(0.03, 0.16, { c: 'paintWhite', at: [0.785, -0.7, 0.027] });

  // The dining car: fluted steel below the windows, glass wrapping the rounded street corners, cream enamel above.
  m.group({ at: [CX, CY, 0] }, () => {
    const rr = (g) => [R + g, R + g, 0, 0];
    const band = (g, z0, z1, o) => roundWalls(m, W + 2 * g, D + 2 * g, rr(g), z0, z1, o);
    // A band standing proud of the wall, closed on top.
    const trim = (g, z0, z1, o, lap = 0.003) => {
      band(g, z0, z1, o);
      roundCap(m, W + 2 * g, D + 2 * g, rr(g), z1, { inset: g + lap, ...o });
    };
    trim(0.006, 0, 0.03, CONC);
    band(0, 0.02, SILL, { ...FLUTED, gz: [0, TOP] });
    trim(0.007, SILL - 0.006, SILL + 0.004, CHROME, 0.005);
    band(-0.004, SILL, HEAD, { ...GLASS_SHOP, g: [0.2, 1] });
    trim(0.005, HEAD, HEAD + 0.008, CHROME);
    band(0, HEAD + 0.008, TOP, { ...CREAM, gz: [0, TOP] });
    for (const z of [0.302, 0.326]) trim(0.004, z, z + 0.012, RED);
    // The back of the car is solid where the kitchen and the yard meet it: a panel in the wall's plane, 0.004 proud of the glass.
    m.box(W, 0.01, HEAD - SILL, { ...CREAM, at: [0, hd - 0.005, SILL] });
    band(0.012, TOP, TOP + 0.022, { ...CHROME });
    roundCap(m, W + 0.024, D + 0.024, rr(0.012), TOP + 0.022, { inset: 0.03, c: 'metal', tint: '#d9dcdc' });
    roundWalls(m, W - 0.036, D - 0.036, [R - 0.018, R - 0.018, 0, 0], TOP + 0.004, TOP + 0.022, { inward: true, c: 'metal', tint: '#c9cccc' });
    roundCap(m, W - 0.034, D - 0.034, [R - 0.017, R - 0.017, 0, 0], TOP + 0.005, { c: 'asphalt', tint: '#85888c', g: 1 });

    // Chrome mullions: along the front and the ends, and round the corners.
    const mh = HEAD - SILL - 0.004;
    for (let i = -3; i <= 3; i++) if (Math.abs(i) > 0) m.box(0.007, 0.007, mh, { ...CHROME, at: [i * 0.14, -hd + 0.001, SILL + 0.004] });
    // Booth backs showing along the bottom of the front windows.
    for (const x of [-0.35, -0.21, 0.21, 0.35]) m.panel(0.11, 0.034, { c: 'seatRed', at: [x, -hd, SILL + 0.004], g: [0.2, 0.8] });
    for (const s of [-1, 1]) {
      for (const y of [-hd + R, 0.04]) m.box(0.007, 0.007, mh, { ...CHROME, at: [s * (hw - 0.001), y, SILL + 0.004] });
      for (const a of [30, 60]) {
        const an = ((s > 0 ? 270 + a : 270 - a) * Math.PI) / 180;
        m.box(0.007, 0.007, mh, { ...CHROME, at: [s * (hw - R) + (R - 0.001) * Math.cos(an), -hd + R + (R - 0.001) * Math.sin(an), SILL + 0.004], rz: s * a });
      }
    }

    // The entrance: a small glazed vestibule under a chrome-edged canopy, one step up.
    m.group({ at: [0, -hd - 0.012, 0] }, () => {
      const VW = 0.23, VD = 0.1, VH = 0.296;
      m.box(VW + 0.06, 0.07, 0.036, { ...CONC, at: [0, -0.08, 0], open: 'b' });
      m.side('s', VW, VD, () => {
        wall(m, VW, VH, [hole(0, 0.036, 0.13, 0.25)], CREAM);
        glassDoor(m, 0, 0.036, 0.13, 0.25, { c: RED, glass: GLASS_SHOP, handle: 'chrome', kick: 0.03, mid: true });
      });
      // The side lights keep to the part of the vestibule that stands clear of the car's front and its trims.
      for (const sd of ['e', 'w']) m.side(sd, VW, VD, () => {
        const wx = sd === 'e' ? -0.022 : 0.022;
        wall(m, VD, VH, [hole(wx, SILL, 0.036, HEAD - SILL)], CREAM);
        glazing(m, wx, SILL, 0.036, HEAD - SILL, { frame: CHROME, glass: GLASS_SHOP, fw: 0.006 });
      });
      m.box(VW + 0.05, VD + 0.08, 0.012, { ...CHROME, at: [0, -0.03, VH] });
      m.box(VW + 0.03, VD + 0.06, 0.006, { ...RED, at: [0, -0.03, VH + 0.012] });
      m.decal(0.15, 0.05, { c: 'rubber', at: [0, -0.08, 0.04] });
    });

    // BURGERS in red channel letters on a rail along the roof edge.
    m.group({ at: [0, -hd + 0.07, TOP + 0.022] }, () => {
      text(m, 'BURGERS', { h: 0.105, depth: 0.018, c: 'shopEnamelRed', at: [0, 0, 0.03] });
      // The rails' front faces lie against the backs of the letters (0.002 behind the lettering's origin).
      const RY = 0.0048;
      for (const z of [0.046, 0.116]) m.rod([-0.3, RY, z], [0.3, RY, z], 0.004, { c: 'metalMid', sides: 4 });
      for (const x of [-0.27, -0.09, 0.09, 0.27]) {
        m.rod([x, RY, -0.01], [x, RY, 0.116], 0.004, { c: 'metalMid', sides: 4 });
        m.rod([x, RY, 0.1], [x, 0.1, -0.01], 0.003, { c: 'metalMid', sides: 3 });
      }
    });
    roofVent(m, { at: [0.42, 0.1, TOP + 0.005] });
  });

  // The kitchen block behind: rendered walls, a flat roof with plant, the take-away hatch on the lane.
  const KW = 0.9, KD = 0.32, KX = 0.1, KY = 0.59, KH = 0.36, KP = 0.048;
  m.group({ at: [KX, KY, 0] }, () => {
    m.box(KW + 0.01, KD + 0.01, 0.035, { ...CONC, open: 'b' });
    parapetRoof(m, { w: KW, d: KD, h: KP, t: 0.026, at: [0, 0, KH], coping: { c: 'metalWhite' }, inner: RENDER, deck: { c: 'asphalt', tint: '#85888c' } });
    m.side('e', KW, KD, () => {
      wall(m, KD, KH + KP, [hole(-0.02, SILL, 0.17, 0.13)], RENDER);
      glazing(m, -0.02, SILL, 0.17, 0.13, { panes: 2, frame: { c: 'metalLight' }, glass: GLASS, fw: 0.007 });
      m.box(0.2, 0.05, 0.008, { c: 'metalLight', at: [-0.02, -0.02, SILL - 0.008] });
      for (const x of [-0.1, 0.06]) m.bar([x, -0.002, SILL - 0.045], [x, -0.036, SILL - 0.01], 0.005, { c: 'metalMid' });
      canvasAwning(m, -0.02, 0.3, 0.22, { out: 0.1, drop: 0.04, stripes: 5, tints: ['#b8433a', '#efe6d2'], arms: false });
      m.box(0.05, 0.006, 0.09, { c: 'trimDark', at: [0.115, -0.003, 0.14] });
      for (let i = 0; i < 5; i++) m.panel(i % 2 ? 0.024 : 0.034, 0.004, { c: 'chalk', at: [0.115 - (i % 2 ? 0.005 : 0), -0.01, 0.152 + i * 0.013] });
      m.panel(0.036, 0.01, { ...RED, at: [0.115, -0.01, 0.215] });
    });
    m.side('w', KW, KD, () => {
      wall(m, KD, KH + KP, [hole(0.02, 0.04, 0.105, 0.255)], RENDER);
      door(m, 0.02, 0.04, 0.105, 0.255, { c: 'garageGrey', frame: 'metalMid', light: 'glassDark', panels: [1, 1], handle: 'metalDark', step: null });
      m.box(0.155, 0.05, 0.016, { c: 'concrete', tint: '#cfc9bc', at: [0.02, -0.025, 0.024] });
      m.box(0.014, 0.014, 0.02, { c: 'metalWhite', at: [0.02, -0.007, 0.315] });
    });
    m.side('n', KW, KD, () => {
      wall(m, KW, KH + KP, [hole(0.22, 0.17, 0.14, 0.11)], RENDER);
      win(m, 0.22, 0.17, 0.14, 0.11, { glass: 'glassDark', bars: [1, 0], sill: CONC, frame: 'metalWhite' });
      // The kitchen extract: a canopy hood through the wall, a galvanised riser and a jet cowl above the roof.
      m.box(0.1, 0.05, 0.05, { ...GALV, at: [-0.15, -0.025, 0.24] });
      m.box(0.05, 0.04, KH + KP + 0.1 - 0.29, { ...GALV, at: [-0.15, -0.03, 0.29] });
      for (const z of [0.36, 0.46]) m.box(0.058, 0.048, 0.006, { c: 'metalMid', at: [-0.15, -0.03, z] });
      m.lathe([[0.022, 0], [0.034, 0.012], [0.034, 0.03], [0.026, 0.04]], { c: 'metalLight', sides: 10, at: [-0.15, -0.03, KH + KP + 0.1], capBottom: false });
      wallBox(m, -0.36, 0.08, 0.05, 0.07, { c: 'trimWhite' });
      downpipe(m, 0.42, 0.03, KH, { c: 'metalWhite' });
      // Gas for the grill, in a rack.
      for (const x of [-0.3, -0.255]) {
        m.cyl(0.018, 0.075, { c: 'metalRed', sides: 8, at: [x, -0.024, YARD] });
        m.cyl(0.007, 0.012, { c: 'metalDark', sides: 6, at: [x, -0.024, YARD + 0.074] });
      }
      m.box(0.1, 0.006, 0.006, { c: 'metalDark', at: [-0.277, -0.045, 0.08] });
    });
    condenser(m, { at: [0.2, 0.02, KH + 0.004], rz: 180 });
    condenser(m, { at: [0.33, 0.02, KH + 0.004], rz: 180 });
    roofVent(m, { at: [-0.3, 0.03, KH + 0.004] });
  });

  // In the yard: bins, a drum of fryer oil and bottle crates by the kitchen door.
  wheelieBin(m, { at: [-0.53, 0.52, YARD], rz: 180, c: 'metalGreen' });
  wheelieBin(m, { at: [-0.63, 0.522, YARD], rz: 184, c: 'charcoalGrill', lid: 'metalRed' });
  // The drum's band is a ring of its own wall, not a sleeve over it.
  m.cyl(0.03, 0.072, { c: 'metalBlue', sides: 12, at: [-0.7, 0.66, YARD], capTop: false });
  m.cyl(0.03, 0.006, { c: 'metalMid', sides: 12, at: [-0.7, 0.66, YARD + 0.072], capTop: false, capBottom: false });
  m.cyl(0.03, 0.022, { c: 'metalBlue', sides: 12, at: [-0.7, 0.66, YARD + 0.078], capBottom: false });
  for (let k = 0; k < 3; k++) m.box(0.055, 0.04, 0.03, { c: k === 1 ? 'playYellow' : 'playRed', at: [-0.6, 0.74, YARD + k * 0.032], rz: k * 5 - 4 });

  // The patio: three tables, two under parasols, planters along its edge and a litter bin.
  const sets = [[-0.7, -0.4, 3, 20, true], [-0.52, -0.78, 3, 80, true], [0.13, -0.56, 2, 0, false]];
  sets.forEach(([x, y, n, a0, shade], k) => {
    bistroTable(m, { at: [x, y, 0.03], top: 'metalWhite', leg: 'chrome', r: 0.046 });
    for (let i = 0; i < n; i++) {
      const a = ((a0 + (i * 360) / n) * Math.PI) / 180;
      chair(m, { at: [x + 0.085 * Math.cos(a), y + 0.085 * Math.sin(a), 0.03], rz: a0 + (i * 360) / n - 90, c: 'shopEnamelRed', leg: 'chrome' });
    }
    if (shade) parasol(m, { at: [x, y, 0.03], r: 0.17, h: 0.3, tints: ['#b8433a', '#efe6d2'], pole: 'metalLight', phase: k * 0.3, from: 0.088 });
    m.cyl(0.006, 0.014, { c: 'shopEnamelRed', sides: 6, at: [x + 0.014, y - 0.01, 0.122] });
  });
  const tub = { c: 'metal', tint: '#eee3c6' };
  planter(m, { at: [-0.9, -0.3, 0.03], rz: 90, w: 0.22, d: 0.06, body: tub, plants: [{ cell: 0, r: 0.042 }, { cell: 3, r: 0.04 }], seed: 2 });
  planter(m, { at: [-0.9, -0.7, 0.03], rz: 90, w: 0.22, d: 0.06, body: tub, plants: [{ cell: 3, r: 0.04 }, { cell: 0, r: 0.042 }], seed: 5 });
  planter(m, { at: [-0.37, -0.9, 0.03], w: 0.22, d: 0.06, body: tub, plants: [{ cell: 0, r: 0.042 }, { cell: 3, r: 0.04 }], seed: 8 });
  planter(m, { at: [0.17, -0.9, 0.03], w: 0.22, d: 0.06, body: tub, plants: [{ cell: 3, r: 0.04 }, { cell: 0, r: 0.042 }], seed: 11 });
  m.cyl(0.024, 0.085, { c: 'metalDark', sides: 10, at: [0.16, -0.12, 0.03] });
  m.cyl(0.029, 0.008, { c: 'chrome', sides: 10, at: [0.16, -0.12, 0.115] });

  // The sign in a planted bed between the patio and the lane.
  m.box(0.208, 0.5, 0.034, { c: 'soil', tint: '#7a5f4a', at: [0.46, -0.7, 0], open: 'b' });
  poleSign(m, { at: [0.465, -0.72, 0.02] });
  for (const [y, r, cell, seed] of [[-0.88, 0.05, 0, 3], [-0.56, 0.045, 3, 7], [-0.49, 0.04, 0, 9]]) leafMass(m, { at: [0.465, y, 0.03 + r * 0.8], r: [r, r, r * 0.85], cards: 8, cell, size: 0.075, seed, detail: 0, dark: '#7d9a66' });
  return m;
}

export const models = [
  {
    id: 'burger-restaurant',
    title: 'Burger bar',
    category: 'shops',
    replaces: ['burger-restaurant'],
    footprint: [4, 4],
    order: 40,
    notes: 'A 1950s roadside diner: a dining car with rounded glazed street corners, a band of windows between chrome trims over fluted steel, cream enamel with red speed stripes above and BURGERS in red channel letters on the roof; a glazed vestibule, a patio with tables under parasols, and a glossy fibreglass burger on a pole over an arrow board as its landmark. A rendered kitchen block behind with a take-away hatch on the drive-through lane, an extract riser, gas cylinders, bins and crates in the yard.',
    build: burgerBar,
  },
];
