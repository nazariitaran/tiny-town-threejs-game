import { Mesh } from 'kit/mesh.js';
import { gableRoof } from 'kit/arch.js';
import { body, lantern, slabs, bed, bush, downpipe, winLite as win, roundWin, doorB, ridge, railing, gable, bloom, stack } from 'models/homes/_b.js';

// Two-leaf carriage doors for the garage, on a wall frame.
function carriageDoor(m, x, z, w, h, { c = 'shutterGreen', frame = 'trimWhite' } = {}) {
  const bar = 0.024, n = 8, pw = w / n, ph = h * 0.66;
  m.group({ at: [x, 0, z] }, () => {
    m.frame(w + 2 * bar, h + 2 * bar, bar, 0.02, { c: frame, at: [0, 0, -bar] });
    for (let i = 0; i < n; i++) m.panel(pw, ph, { c, at: [-w / 2 + pw * (i + 0.5), -0.006, 0], g: i % 2 ? [0.1, 0.7] : [0.3, 0.95] });
    m.panel(w, h - ph, { c, at: [0, -0.006, ph], g: [0.6, 1] });
    for (const s of [-1, 1]) {
      m.panel(w / 2 - 0.05, (h - ph) * 0.6, { c: 'glassHome', at: [s * w * 0.25, -0.009, ph + (h - ph) * 0.2] });
      for (const zz of [0.16, 0.56]) m.panel(0.06, 0.014, { c: 'black', at: [s * (w / 2 - 0.03), -0.009, h * zz] });
      m.box(0.012, 0.01, 0.04, { c: 'brass', at: [s * 0.022, -0.011, h * 0.34], open: 'b' });
    }
    m.panel(0.008, h, { c: 'trimDark', at: [0, -0.008, 0], g: 0.3 });
  });
}

function picketFence(m, x0, x1, y, { c = 'woodWhite', step = 0.075, h = 0.115 } = {}) {
  const n = Math.max(2, Math.round((x1 - x0) / step));
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n, end = i === 0 || i === n;
    m.box(end ? 0.03 : 0.026, end ? 0.03 : 0.012, end ? h + 0.02 : h, { c, at: [x, y, 0], open: 'b' });
  }
  m.box(x1 - x0, 0.01, 0.018, { c, at: [(x0 + x1) / 2, y + 0.011, h * 0.58], open: 'b', g: [0.2, 0.8] });
}

function suburbanC() {
  const m = new Mesh();
  const P = 0.06, S = 0.46, WALL = 'wallYellow', ROOF = 'roofGreen', RIDGE = 'doorGreen';
  const W = 1.7, D = 0.8, BY = 0.2, H = 2 * S, RISE = 0.44;
  const WX = 0.36, WW = 0.72, GP = 0.2;

  m.group({ at: [0, BY, 0] }, () => {
    body(m, { w: W, d: D, h: H, c: WALL, P });
    m.box(W + 0.024, D + 0.024, 0.026, { c: 'trimWhite', at: [0, 0, P + S - 0.013] });
    gableRoof(m, { w: D, d: W, rise: RISE, c: ROOF, cWall: WALL, cBarge: 'trimWhite', at: [0, 0, P + H], rz: 90, rows: 6, over: 0.08, overEnd: 0.06 });
    ridge(m, W + 0.132, P + H + RISE, { c: RIDGE, rz: 90 });
    // Cross gable over the bedroom and its balcony.
    gableRoof(m, { w: WW, d: 0.3, rise: 0.4, c: ROOF, cWall: WALL, cBarge: 'trimWhite', at: [WX, -D / 2 + 0.15, P + H], rows: 5, over: 0.07, overEnd: 0.075 });
    ridge(m, 0.45, P + H + 0.4, { c: RIDGE, at: [WX, -D / 2 + 0.15, 0] });
    stack(m, { w: 0.13, d: 0.13, h: 0.26, at: [-0.52, 0, P + H + 0.3], pots: 2 });

    // The garage pokes forward under the balcony.
    m.group({ at: [WX, -D / 2 - GP / 2, 0] }, () => {
      body(m, { w: WW, d: GP + 0.04, h: S, c: WALL, P, notch: { x: 0, w: 0.5 } });
      m.box(WW + 0.05, GP + 0.07, 0.036, { c: 'trimWhite', at: [0, 0, P + S - 0.006] });
      m.side('s', WW, GP + 0.04, () => {
        carriageDoor(m, 0, 0.028, 0.45, 0.31);
        lantern(m, -0.29, P + 0.24);
        lantern(m, 0.29, P + 0.24);
      });
      const zb = P + S + 0.03, a = WW / 2 - 0.004, f = -GP / 2 - 0.02 + 0.004, b = GP / 2;
      railing(m, [-a, f, zb], [a, f, zb], { n: 5, h: 0.13 });
      railing(m, [-a, f, zb], [-a, b, zb], { n: 1, h: 0.13, ends: '', low: false });
      railing(m, [a, f, zb], [a, b, zb], { n: 1, h: 0.13, ends: '', low: false });
      for (const x of [-0.18, 0.18]) {
        m.box(0.2, 0.04, 0.04, { c: 'woodRed', at: [x, f - 0.03, zb + 0.07], open: 't' });
        ['flowerRed', 'leaf', 'flowerWhite', 'flowerRed'].forEach((c, i) => bloom(m, [x - 0.07 + i * 0.047, f - 0.03, zb + 0.118], 0.026, c, 5));
      }
    });

    m.side('s', W, D, () => {
      // balcony doors and the gable light above them
      win(m, WX, P + S + 0.03, 0.28, 0.34, { mull: [1, 2], sill: null });
      roundWin(m, WX, P + H + 0.16, 0.05);
      // front door under a little gabled hood
      const DX = -0.2;
      doorB(m, DX, P + 0.012, 0.17, 0.31, { c: 'doorRed' });
      m.box(0.34, 0.16, P + 0.014, { c: 'stone', at: [DX, -0.08, 0], open: 'b' });
      m.box(0.26, 0.07, 0.04, { c: 'stone', at: [DX, -0.19, 0], open: 'b' });
      gable(m, { w: 0.3, d: 0.15, rise: 0.1, c: ROOF, cWall: 'trimWhite', cBarge: 'trimWhite', at: [DX, -0.075, P + 0.38], rows: 2, over: 0.03, overEnd: 0.012 });
      for (const s of [-1, 1]) m.bar([DX + s * 0.13, -0.01, P + 0.3], [DX + s * 0.13, -0.13, P + 0.385], 0.02, { c: 'trimWhite' });
      m.box(0.11, 0.06, 0.006, { c: 'awnGreen', at: [DX, -0.06, P + 0.014] });
      win(m, -0.58, P + 0.13, 0.32, 0.25, { mull: [2, 1], box: { c: 'woodRed', plants: ['flowerRed', 'leaf', 'flowerYellow', 'leaf', 'flowerRed'] } });
      for (const x of [-0.64, -0.22]) win(m, x, P + S + 0.13, 0.18, 0.24, { shutters: 'shutterGreen', flat: true });
    });
    m.side('e', W, D, () => {
      win(m, 0.05, P + 0.14, 0.2, 0.23, { flat: true });
      win(m, 0.05, P + S + 0.13, 0.2, 0.24, { shutters: 'shutterGreen', flat: true });
      roundWin(m, 0, P + H + 0.2, 0.05);
      downpipe(m, -D / 2 + 0.04, P + H - 0.06);
    });
    m.side('w', W, D, () => {
      win(m, 0, P + 0.14, 0.26, 0.23, { mull: [2, 1], flat: true });
      win(m, 0, P + S + 0.13, 0.2, 0.24, { shutters: 'shutterGreen', flat: true });
    });
    m.side('n', W, D, () => {
      doorB(m, -0.1, P + 0.012, 0.16, 0.3, { c: 'doorWhite', step: 'stone', stepH: 0.05 });
      lantern(m, 0.06, P + 0.25);
      win(m, -0.52, P + 0.14, 0.28, 0.23, { mull: [2, 1], flat: true });
      win(m, 0.48, P + 0.2, 0.18, 0.17, { mull: [1, 0], flat: true });
      for (const x of [-0.5, 0.1, 0.56]) win(m, x, P + S + 0.13, 0.18, 0.23, { flat: true });
    });
  });

  // Front yard: two-track driveway, a brick path through the picket fence, flowers.
  const yg = BY - D / 2 - GP - 0.02 - 0.012;
  for (const s of [-1, 1]) slabs(m, WX + s * 0.11, -0.96, yg, 0.11, { n: 1, c: 'walkway' });
  slabs(m, -0.2, -0.96, BY - D / 2 - 0.23, 0.16, { n: 5, c: 'brickPath', gap: 0.008 });
  picketFence(m, -0.91, -0.33, -0.925);
  picketFence(m, -0.07, 0.14, -0.925);
  picketFence(m, 0.62, 0.91, -0.925);
  bed(m, { at: [-0.6, -0.27, 0], w: 0.36, d: 0.1, n: 3, flowers: ['flowerOrange', 'flowerPink', 'flowerYellow'], seed: 2 });
  bush(m, { at: [-0.72, -0.66, 0.01], r: 0.1, c: 'leaf', flower: 'flowerWhite', seed: 2, n: 4 });
  bush(m, { at: [0.82, -0.62, 0.01], r: 0.085, c: 'leafDark', flower: 'flowerRed', seed: 6, n: 4 });

  // Back yard: a swing, a kennel and a sandpit.
  m.group({ at: [0.42, 0.79, 0] }, () => {
    const hw = 0.2, top = 0.3;
    for (const s of [-1, 1]) for (const t of [-1, 1]) m.rod([s * (hw + 0.03), t * 0.1, 0], [s * hw, 0, top], 0.012, { c: 'playRed', sides: 3 });
    m.rod([-hw - 0.01, 0, top], [hw + 0.01, 0, top], 0.012, { c: 'playRed', sides: 4 });
    for (const [x, c] of [[-0.09, 'playYellow'], [0.09, 'playBlue']]) {
      m.box(0.085, 0.036, 0.012, { c, at: [x, 0, 0.085] });
      for (const s of [-1, 1]) m.box(0.006, 0.006, top - 0.09, { c: 'greyLight', at: [x + s * 0.036, 0, 0.09], open: 'bt' });
    }
  });
  m.group({ at: [-0.6, 0.79, 0] }, () => {
    m.box(0.3, 0.24, 0.045, { c: 'woodLight', open: 'b' });
    m.box(0.25, 0.19, 0.01, { c: 'sand', at: [0, 0, 0.04], open: 'b' });
    m.cyl(0.024, 0.04, { c: 'playRed', sides: 6, r2: 0.03, at: [0.06, 0.03, 0.045] });
    m.sphere(0.035, { c: 'playBlue', seg: 6, rings: 3, at: [-0.05, -0.03, 0.08] });
  });
  m.group({ at: [-0.18, 0.84, 0], rz: 180 }, () => {
    m.box(0.15, 0.17, 0.12, { c: 'woodWhite', open: 'bt' });
    gable(m, { w: 0.15, d: 0.17, rise: 0.07, c: 'roofRed', cWall: 'woodWhite', at: [0, 0, 0.12], rows: 1, over: 0.03, overEnd: 0.025, th: 0.02 });
    m.panel(0.07, 0.085, { c: 'black', at: [0, -0.089, 0.02], g: 0.3 });
  });
  return m;
}

export const models = [
  {
    id: 'garage-house-s',
    title: 'Suburban C',
    category: 'homes',
    replaces: ['garage-house-s'],
    footprint: [4, 4],
    order: 52,
    notes: 'Sunny yellow house under a green tiled roof: green carriage doors on a garage that carries the bedroom balcony, flower boxes on the railing, a red front door under a gabled hood, a picket fence and two-track driveway in front, and a swing, a sandpit and a kennel at the back.',
    build: suburbanC,
  },
];
