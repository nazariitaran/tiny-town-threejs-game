import { Mesh } from 'kit/mesh.js';
import { win, door, pixelText } from 'kit/arch.js';

const VIOLET = 'wallViolet', CREAM = 'trimCream', LILAC = 'wallLilac', DARK = 'wallCharcoal';

// Poster slots: 0.48 × 0.64, their bottom edge at PZ, each in its own swatch that nothing else on the model uses.
const PW = 0.48, PH = 0.64, PZ = 0.81, RECESS = 0.02;
const POSTER_SWATCHES = ['awnOrange', 'wallTeal', 'awnPink', 'awnNavy'];
const POSTER_X = [-1.04, -0.46, 0.46, 1.04];
const T = 0.03;

/**
 * One bay of the facade in a wall frame (y = 0 is the wall face): a skin with a recess for each poster,
 * a plinth, a band course and a cornice. posters: [{ x, c }].
 */
function facadeBay(m, x0, x1, top, posters) {
  const GZ = [0.1, top];
  const strip = (a, b, z0, z1) => m.box(b - a, T, z1 - z0, { c: VIOLET, at: [(a + b) / 2, T / 2, z0], gz: GZ, g: [0.1, 1] });
  m.box(x1 - x0 + 0.02, T + 0.012, 0.1, { c: DARK, at: [(x0 + x1) / 2, T / 2 - 0.006, 0], open: 'b' });
  strip(x0, x1, 0.1, PZ);
  let x = x0;
  for (const p of posters) {
    strip(x, p.x - PW / 2, PZ, PZ + PH);
    x = p.x + PW / 2;
    m.panel(PW, PH, { c: p.c, at: [p.x, RECESS, PZ], g: 0.55 });
    m.frame(PW + 0.05, PH + 0.05, 0.025, 0.014, { c: CREAM, at: [p.x, 0, PZ - 0.025] });
    // Picture light over the poster.
    m.box(0.26, 0.03, 0.012, { c: 'brass', at: [p.x, -0.029, PZ + PH + 0.036] });
    m.box(0.22, 0.014, 0.01, { c: 'lampGlass', at: [p.x, -0.03, PZ + PH + 0.027] });
  }
  strip(x, x1, PZ, PZ + PH);
  m.box(x1 - x0, 0.08, top - 0.055 - PZ - PH, { c: VIOLET, at: [(x0 + x1) / 2, 0.04, PZ + PH], gz: GZ, g: [0.1, 1] });
  m.box(x1 - x0 + 0.03, 0.11, 0.055, { c: CREAM, at: [(x0 + x1) / 2, 0.04, top - 0.055] });
  m.box(x1 - x0 + 0.004, 0.012, 0.022, { c: CREAM, at: [(x0 + x1) / 2, -0.006, top - 0.1] });
}

function glassDoors(m) {
  const n = 4, lw = 0.19, lh = 0.4, z0 = 0.034;
  m.box(n * lw + 0.07, 0.02, lh + 0.13, { c: 'brass', at: [0, -0.008, z0 - 0.004] });
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * lw;
    m.panel(lw - 0.03, lh - 0.04, { c: 'glassShop', at: [x, -0.0215, z0 + 0.02] });
    m.panel(lw - 0.03, 0.05, { c: 'brass', at: [x, -0.024, z0 + 0.02], g: [0, 0.5] });
    const s = i % 2 ? -1 : 1;
    m.bar([x + s * 0.02, -0.03, z0 + 0.16], [x + s * 0.02, -0.03, z0 + 0.28], 0.012, { c: 'gold' });
  }
  // A sunburst transom over the doors.
  m.panel(n * lw - 0.02, 0.07, { c: 'glassShop', at: [0, -0.0215, z0 + lh + 0.02] });
  for (let i = -3; i <= 3; i++) m.bar([i * 0.035, -0.024, z0 + lh + 0.022], [i * 0.11, -0.024, z0 + lh + 0.09], 0.008, { c: 'brass', d: 0.003 });
}

function ticketWindow(m, x) {
  m.group({ at: [x, 0, 0] }, () => {
    win(m, 0, 0.22, 0.2, 0.24, { frame: 'brass', glass: 'glassShop', mull: [0, 1], sill: null, bar: 0.018 });
    m.box(0.26, 0.05, 0.02, { c: 'brass', at: [0, -0.025, 0.2], bevel: 0.006 });
    m.box(0.2, 0.012, 0.045, { c: 'signRed', at: [0, -0.006, 0.49] });
    m.panel(0.13, 0.012, { c: 'chalk', at: [0, -0.0135, 0.506] });
    m.cyl(0.018, 0.004, { c: 'trimDark', sides: 8, at: [0, -0.007, 0.3], rx: 90 });
  });
}

function canopy(m, z) {
  const hw = 0.79, out = 0.33, ch = 0.06, h = 0.13;
  const outline = (g) => [[-hw - g, 0.02], [hw + g, 0.02], [hw + g, -out + ch - g * 0.4], [hw - ch + g * 0.4, -out - g], [-hw + ch - g * 0.4, -out - g], [-hw - g, -out + ch - g * 0.4]];
  m.extrude(outline(0), h, { c: CREAM, at: [0, 0, z] });
  m.extrude(outline(0.012), 0.03, { c: VIOLET, at: [0, 0, z + h - 0.012] });
  m.extrude(outline(0.006), 0.012, { c: 'neonPink', at: [0, 0, z + h - 0.03] });
  // Letter board and a row of lamps along the front edge.
  m.panel(1.2, 0.076, { c: 'chalk', at: [0, -out - 0.003, z + 0.04] });
  pixelText(m, 'NOW SHOWING', { px: 0.0095, c: 'trimDark', at: [0, -out - 0.003, z + 0.045] });
  m.extrude(outline(0.004), 0.034, { c: VIOLET, at: [0, 0, z - 0.002], g: [0, 0.5] });
  for (let i = 0; i < 11; i++) m.box(0.028, 0.028, 0.026, { c: 'lampGlass', at: [(i - 5) * 0.128, -out - 0.01, z + 0.002], rz: 45 });
  for (const s of [-1, 1]) {
    for (const y of [-0.07, -0.2]) m.box(0.024, 0.024, 0.024, { c: 'lampGlass', at: [s * (hw + 0.008), y, z + 0.003], rz: 45 });
    m.rod([s * 0.755, -out + 0.07, z + h], [s * 0.755, 0, z + h + 0.2], 0.008, { c: 'metalDark', sides: 5 });
  }
}

function pylon(m, z0) {
  const w = 0.3, d = 0.11, top = 2.03;
  m.box(0.92, 0.07, 0.09, { c: VIOLET, at: [0, 0.045, 1.735] });
  m.box(0.96, 0.09, 0.022, { c: CREAM, at: [0, 0.045, 1.825] });
  m.box(0.58, 0.07, 0.09, { c: VIOLET, at: [0, 0.045, 1.84] });
  m.box(0.62, 0.09, 0.022, { c: CREAM, at: [0, 0.045, 1.93] });
  m.box(w, d, top - z0, { c: CREAM, at: [0, -d / 2 + 0.01, z0] });
  m.box(0.21, 0.09, 0.07, { c: CREAM, at: [0, -d / 2 + 0.01, top] });
  m.box(0.12, 0.07, 0.06, { c: VIOLET, at: [0, -d / 2 + 0.01, top + 0.07] });
  // Speed lines round the head.
  for (let k = 0; k < 3; k++) m.box(w + 0.012, d + 0.012, 0.016, { c: VIOLET, at: [0, -d / 2 + 0.01, top - 0.04 - k * 0.036] });
  const f = -d + 0.01;
  m.box(0.2, 0.006, 1.11, { c: 'trimDark', at: [0, f - 0.003, z0 + 0.05] });
  const px = 0.022;
  [...'CINEMA'].forEach((ch, i) => pixelText(m, ch, { px, depth: 0.014, c: 'neonYellow', at: [0, f - 0.006, z0 + 0.08 + (5 - i) * px * 8.1] }));
  for (const s of [-1, 1]) m.box(0.012, 0.012, 1.13, { c: 'neonPink', at: [s * 0.126, f - 0.006, z0 + 0.04] });
}

function acUnit(m, at, rz = 0) {
  m.group({ at, rz }, () => {
    for (const x of [-0.11, 0.11]) m.box(0.03, 0.2, 0.02, { c: 'metalDark', at: [x, 0, 0] });
    m.box(0.3, 0.22, 0.13, { c: 'metalLight', at: [0, 0, 0.02], bevel: 0.01 });
    m.cyl(0.075, 0.008, { c: 'trimDark', sides: 10, at: [0, 0, 0.15] });
    m.cyl(0.022, 0.014, { c: 'metalMid', sides: 6, at: [0, 0, 0.15] });
    m.panel(0.2, 0.06, { c: 'metalDark', at: [0, -0.113, 0.055], g: [0, 0.5] });
  });
}

function fireStair(m) {
  // In the back wall's frame: a landing by the balcony door, one flight down to the yard.
  const X0 = -0.54, N = 10, run = 0.09, Z = 0.86, rise = (Z - 0.03) / N, y0 = -0.045, wd = 0.16;
  const sec = [[X0, Z]];
  for (let i = 0; i < N; i++) sec.push([X0 + i * run, Z - (i + 1) * rise], [X0 + (i + 1) * run, Z - (i + 1) * rise]);
  sec.push([X0 + N * run, 0], [X0 + (N - 1) * run, 0], [X0, Z - rise - 0.07]);
  m.sweep(sec, wd, { c: 'metalMid', at: [0, y0 - wd / 2, 0], g: [0.2, 1] });
  m.box(0.34, wd + 0.02, 0.03, { c: 'metalMid', at: [X0 - 0.16, y0 - wd / 2 - 0.01, Z - 0.03] });
  const yo = y0 - wd, xe = X0 + N * run, xl = X0 - 0.33;
  m.pipe([[xe - 0.03, yo, 0.19], [X0, yo, Z + 0.15], [xl, yo, Z + 0.15], [xl, y0 + 0.03, Z + 0.15]], 0.011, { c: 'metalDark', sides: 5 });
  for (const [x, z] of [[xe - 0.03, 0.03], [X0 + 5 * run, Z - 5 * rise], [X0, Z], [xl, Z]]) m.box(0.018, 0.018, z < 0.1 ? 0.16 : 0.15, { c: 'metalDark', at: [x, yo, z] });
  for (const x of [X0 - 0.02, xl + 0.02]) m.box(0.022, 0.022, Z - 0.03, { c: 'metalDark', at: [x, yo + 0.012, 0] });
  m.bar([xl + 0.02, yo + 0.012, 0.45], [xl + 0.02, -0.01, Z - 0.05], 0.016, { c: 'metalDark' });
  door(m, X0 - 0.16, Z, 0.15, 0.29, { c: 'doorRed', frame: 'metalLight', light: null, step: null, knob: 'metalLight', panels: 1 });
  m.box(0.1, 0.014, 0.036, { c: 'signGreen', at: [X0 - 0.16, -0.007, Z + 0.34] });
}

function cinema() {
  const m = new Mesh();
  const FW = -0.5, FC = -0.53, BAY = 0.75, HW = 1.4;
  const WING = 1.58, CENTRE = 1.74, LB = -0.06;
  const AX = 1.24, AY0 = -0.1, AY1 = 0.74, AH = 1.9;

  // Lobby: two wings and a taller centre bay that steps forward.
  const body = (x0, x1, f, top) => {
    m.box(x1 - x0, LB - f - 0.024, top - 0.07, { c: VIOLET, at: [(x0 + x1) / 2, (f + 0.024 + LB) / 2, 0], open: 'b', g: [0.1, 1] });
    m.box(x1 - x0 - 0.02, LB - f - 0.06, 0.012, { c: 'roofFlat', at: [(x0 + x1) / 2, (f + 0.06 + LB) / 2, top - 0.074] });
  };
  body(-HW, -BAY, FW, WING);
  body(BAY, HW, FW, WING);
  body(-BAY, BAY, FC, CENTRE);
  for (const s of [-1, 1]) {
    m.group({ at: [0, FW, 0], s: [s, 1, 1] }, () => {
      facadeBay(m, BAY, HW, WING, [{ x: 1.04, c: POSTER_SWATCHES[s < 0 ? 0 : 3] }]);
      // Corner pier with a stepped cap.
      m.box(0.1, 0.07, WING + 0.03 - 0.1, { c: CREAM, at: [HW - 0.04, 0.005, 0.1] });
      m.box(0.07, 0.05, 0.04, { c: CREAM, at: [HW - 0.04, 0.005, WING + 0.03] });
      m.box(HW - BAY, 0.016, 0.06, { c: CREAM, at: [(BAY + HW) / 2, -0.008, 0.68] });
      win(m, 1.06, 0.18, 0.3, 0.4, { frame: CREAM, glass: 'glassShop', mull: [2, 3], sill: CREAM, lintel: CREAM });
      // Side parapet and the lobby's side wall.
      m.box(0.06, LB - FW, 0.075, { c: CREAM, at: [HW - 0.03, (LB - FW) / 2, WING - 0.075] });
      m.box(0.016, LB - FW - 0.06, 0.1, { c: DARK, at: [HW + 0.002, (LB - FW) / 2 + 0.03, 0], open: 'b' });
      m.box(0.014, LB - FW - 0.06, 0.06, { c: CREAM, at: [HW + 0.002, (LB - FW) / 2 + 0.03, 0.68] });
      m.cyl(0.11, 0.016, { c: CREAM, sides: 12, at: [HW, (LB - FW) / 2, 1.1], ry: 90 });
      m.cyl(0.08, 0.02, { c: 'glassShop', sides: 12, at: [HW, (LB - FW) / 2, 1.1], ry: 90, g: [0.2, 1] });
      m.box(0.008, 0.014, 0.17, { c: CREAM, at: [HW + 0.02, (LB - FW) / 2, 1.015] });
      m.box(0.008, 0.17, 0.014, { c: CREAM, at: [HW + 0.02, (LB - FW) / 2, 1.093] });
      m.box(0.06, LB - FC, 0.075, { c: CREAM, at: [BAY - 0.03, (LB - FC) / 2 - 0.03, CENTRE - 0.075] });
      // Planter.
      m.box(0.34, 0.13, 0.11, { c: CREAM, at: [1.06, -0.11, 0], bevel: 0.012, open: 'b' });
      m.box(0.3, 0.09, 0.01, { c: 'soil', at: [1.06, -0.11, 0.1] });
      for (let i = 0; i < 3; i++) m.sphere(0.056, { c: i === 1 ? 'leafDark' : 'hedge', seg: 7, rings: 4, at: [0.96 + i * 0.1, -0.11, 0.145] });
    });
  }
  m.group({ at: [0, FC, 0] }, () => {
    facadeBay(m, -BAY, BAY, CENTRE, [{ x: POSTER_X[1], c: POSTER_SWATCHES[1] }, { x: POSTER_X[2], c: POSTER_SWATCHES[2] }]);
    glassDoors(m);
    ticketWindow(m, -0.6);
    ticketWindow(m, 0.6);
    canopy(m, 0.6);
    pylon(m, 0.73);
  });
  // Lobby roof: two mushroom vents and a roof light.
  for (const x of [-1.05, 1.1]) {
    m.cyl(0.03, 0.07, { c: 'metalMid', sides: 6, at: [x, -0.25, WING - 0.07] });
    m.cyl(0.05, 0.025, { c: 'metalLight', r2: 0.02, sides: 8, at: [x, -0.25, WING] });
  }

  // Auditorium.
  const AW = 2 * AX, AD = AY1 - AY0;
  m.group({ at: [0, (AY0 + AY1) / 2, 0] }, () => {
    m.box(AW + 0.03, AD + 0.03, 0.1, { c: DARK, open: 'b' });
    m.box(AW, AD, AH - 0.34, { c: LILAC, at: [0, 0, 0.1], open: 'bt' });
    m.box(AW + 0.012, AD + 0.012, 0.11, { c: VIOLET, at: [0, 0, AH - 0.24], open: 'bt' });
    m.box(AW + 0.016, AD + 0.016, 0.028, { c: CREAM, at: [0, 0, 0.74], open: 'bt' });
    m.box(AW, AD, 0.13, { c: LILAC, at: [0, 0, AH - 0.13], open: 'b' });
    m.box(AW - 0.1, AD - 0.1, 0.012, { c: 'roofFlat', at: [0, 0, AH - 0.006] });
    for (const s of [-1, 1]) {
      m.box(AW + 0.03, 0.075, 0.065, { c: CREAM, at: [0, s * (AD / 2 - 0.024), AH - 0.004] });
      m.box(0.075, AD - 0.1, 0.065, { c: CREAM, at: [s * (AW / 2 - 0.024), 0, AH - 0.004] });
    }
    const fin = (x) => m.box(0.08, 0.04, AH - 0.1, { c: CREAM, at: [x, -0.014, 0.1], open: 'b' });
    m.side('e', AW, AD, () => {
      for (const x of [-0.3, 0, 0.3]) fin(x);
      door(m, 0.15, 0.03, 0.15, 0.3, { c: 'doorRed', frame: 'metalLight', light: null, knob: 'metalLight', panels: 1, step: 'concrete' });
      m.box(0.1, 0.014, 0.036, { c: 'signGreen', at: [0.15, -0.007, 0.39] });
      m.box(0.03, 0.03, 0.04, { c: 'lampGlass', at: [0.15, -0.02, 0.45] });
      m.box(0.045, 0.04, 0.012, { c: 'metalBlack', at: [0.15, -0.02, 0.49] });
    });
    m.side('w', AW, AD, () => {
      for (const x of [-0.3, 0, 0.3]) fin(x);
      m.rod([0.16, -0.022, 0.02], [0.16, -0.022, AH], 0.014, { c: 'metalDark', sides: 5 });
      m.box(0.13, 0.05, 0.17, { c: 'metalLight', at: [-0.15, -0.025, 0.22], bevel: 0.008 });
      m.panel(0.09, 0.1, { c: 'metalDark', at: [-0.15, -0.0515, 0.25], g: [0, 0.5] });
    });
    m.side('n', AW, AD, () => {
      for (const x of [-1.05, -0.2, 0.52, 1.05]) fin(x);
      fireStair(m);
      // Stage door and yard: double fire doors, a skip, film crates.
      for (const s of [-1, 1]) door(m, 0.81 + s * 0.085, 0.03, 0.16, 0.32, { c: 'garageGrey', frame: 'metalDark', light: null, knob: 'metalDark', panels: 2, step: null });
      m.box(0.42, 0.09, 0.034, { c: 'concrete', at: [0.81, -0.045, 0], bevel: 0.006, open: 'b' });
      m.box(0.12, 0.014, 0.04, { c: 'signGreen', at: [0.81, -0.007, 0.42] });
      m.box(0.03, 0.03, 0.04, { c: 'lampGlass', at: [0.81, -0.02, 0.5] });
      m.box(0.045, 0.04, 0.012, { c: 'metalBlack', at: [0.81, -0.02, 0.54] });
      for (const x of [-0.6, 0.16, 0.8]) m.box(0.16, 0.012, 0.07, { c: 'metalMid', at: [x, -0.006, AH - 0.5], g: [0, 0.6] });
      m.group({ at: [-0.98, -0.12, 0] }, () => {
        m.box(0.3, 0.17, 0.15, { c: 'metalGreen', at: [0, 0, 0.02], bevel: 0.01 });
        m.box(0.31, 0.18, 0.02, { c: 'trimDark', at: [0, 0, 0.165], rx: 4 });
        for (const x of [-0.11, 0.11]) m.cyl(0.018, 0.02, { c: 'rubber', sides: 6, at: [x, -0.06, 0.02], ry: 90 });
      });
      m.box(0.11, 0.1, 0.09, { c: 'woodLight', at: [0.36, -0.08, 0], bevel: 0.006, open: 'b' });
      m.box(0.09, 0.09, 0.08, { c: 'woodMid', at: [0.37, -0.08, 0.09], rz: 12 });
      m.cyl(0.04, 0.018, { c: 'metalLight', sides: 8, at: [0.24, -0.07, 0.02] });
      m.cyl(0.04, 0.018, { c: 'metalMid', sides: 8, at: [0.245, -0.075, 0.04] });
    });
    // Roof plant: two air handlers, a duct, a roof hatch and an aerial.
    acUnit(m, [0.72, 0.16, AH + 0.006]);
    acUnit(m, [0.25, 0.16, AH + 0.006]);
    m.box(0.09, 0.4, 0.08, { c: 'metalMid', at: [0.72, -0.13, AH + 0.02] });
    m.box(0.6, 0.09, 0.08, { c: 'metalMid', at: [0.46, -0.3, AH + 0.02] });
    m.box(0.13, 0.13, 0.13, { c: 'metalLight', at: [0.14, -0.3, AH + 0.006], bevel: 0.01 });
    m.group({ at: [-0.85, 0.12, AH + 0.006] }, () => {
      m.box(0.3, 0.26, 0.17, { c: LILAC });
      m.box(0.34, 0.3, 0.025, { c: 'roofFlat', at: [0, 0, 0.17] });
      m.side('s', 0.3, 0.26, () => door(m, 0, 0.01, 0.11, 0.13, { c: 'garageGrey', frame: 'metalDark', light: null, panels: 1, step: null, knob: 'metalDark', bar: 0.012 }));
    });
    m.cyl(0.07, 0.05, { c: 'metalLight', sides: 8, at: [-0.3, -0.1, AH + 0.006] });
    m.cyl(0.085, 0.03, { c: 'metalMid', r2: 0.03, sides: 8, at: [-0.3, -0.1, AH + 0.056] });
    m.rod([-1.05, -0.25, AH], [-1.05, -0.25, AH + 0.24], 0.008, { c: 'metalDark', sides: 5 });
    for (const z of [0.15, 0.21]) m.bar([-1.11, -0.25, AH + z], [-0.99, -0.25, AH + z], 0.008, { c: 'metalDark' });
  });

  // Forecourt: paving under the canopy, the carpet from the lot's front edge to the doors, rope barriers.
  m.box(1.66, 0.37, 0.026, { c: 'pavementAlt', at: [0, FC - 0.185, 0], open: 'b' });
  const cl = FC + 0.985;
  m.box(0.56, cl, 0.03, { c: 'gold', at: [0, FC - cl / 2, 0], open: 'b' });
  m.box(0.48, cl + 0.002, 0.034, { c: 'carpetRed', at: [0, FC - cl / 2, 0], open: 'b' });
  for (const s of [-1, 1]) {
    const ys = [-0.94, -0.74];
    for (const y of ys) m.lathe([[0.03, 0.02], [0.03, 0.032], [0.011, 0.04], [0.011, 0.152], [0.021, 0.166], [0, 0.186]], { c: 'brass', sides: 5, at: [s * 0.33, y, 0] });
    for (let i = 0; i < 1; i++) m.pipe([[s * 0.33, ys[i], 0.15], [s * 0.33, ys[i] * 0.7 + ys[i + 1] * 0.3, 0.122], [s * 0.33, ys[i] * 0.3 + ys[i + 1] * 0.7, 0.122], [s * 0.33, ys[i + 1], 0.15]], 0.009, { c: 'carpetRed', sides: 4 });
  }
  return m;
}

export const models = [
  {
    id: 'cinema',
    title: 'Cinema',
    category: 'civic',
    replaces: ['cinema'],
    footprint: [6, 4],
    order: 20,
    notes:
      'Art-deco picture house: a stepped violet and cream facade, a central pylon with CINEMA in raised neon letters, a cream canopy with a NOW SHOWING board and a lamp row over brass glass doors, two ticket windows, a red carpet with rope barriers from the lot edge, a lilac auditorium with cream fins, a steel fire stair, stage doors and a skip at the back, air handlers and a hatch on the roof. ' +
      'Poster slots (flat, 0.48 wide x 0.64 tall, 0.02 back in a recess, facing -y), centres (x, z) left to right: (-1.04, 1.13) at y -0.48 in awnOrange, (-0.46, 1.13) at y -0.51 in wallTeal, (0.46, 1.13) at y -0.51 in awnPink, (1.04, 1.13) at y -0.48 in awnNavy; each swatch is used nowhere else on the model.',
    ground: true,
    peekViews: [['hero', 38, 30], ['low', -32, 14], ['back', 180, 20], ['right', 90, 12]],
    build: cinema,
  },
];
