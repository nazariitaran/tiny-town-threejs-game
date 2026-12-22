import { Mesh } from 'kit/mesh.js';
import { hipRoof, gableRoof, win, shrub } from 'kit/arch.js';
import { boards, stoop, balustrade, bed, bench, lantern, flags, stack, entry, leanRoof, pot, washing, fence, mailbox, basket, roundel, bird } from 'models/homes/_a.js';

function bungalow() {
  const m = new Mesh();
  const W = 1.56, D = 0.84, Y0 = 0.2;
  const PZ = 0.1, WT = 0.56, RISE = 0.4;
  const A = W / 2, B = D / 2;
  const VD = 0.27, POST = -B - 0.235, EAVE = 0.08;
  const SHUT = 'doorTeal';

  m.group({ at: [0, Y0, 0] }, () => {
    m.box(W + 0.04, D + 0.04, PZ, { c: 'stone', bevel: 0.012, open: 'b' });
    boards(m, W, D, WT - PZ, { c: 'wallWhite', n: 7, at: [0, 0, PZ] });
    hipRoof(m, { w: W, d: D, rise: RISE, c: 'roofTeal', over: EAVE, rows: 5, at: [0, 0, WT], cFascia: 'trimWhite' });
    m.box(W - D + 0.05, 0.045, 0.026, { c: 'roofTeal', at: [0, 0, WT + RISE - 0.008], bevel: 0.006, g: [0, 0.35] });
    stack(m, { w: 0.13, d: 0.13, h: 0.25, pots: 1, at: [0.36, 0.14, WT + RISE - 0.2] });
    bird(m, { at: [-0.22, 0, WT + RISE + 0.018], rz: 200 });

    // Veranda along the whole front: a deck, six posts, a shallow roof and a gablet over the steps.
    m.box(W + 0.1, VD + 0.02, PZ - 0.012, { c: 'woodLight', at: [0, -B - VD / 2 + 0.01, 0], open: 'b', g: [0.3, 1] });
    m.side('s', W, D, () => {
      m.group({ at: [0, -EAVE, 0] }, () => leanRoof(m, 0, WT - 0.004, W + 2 * EAVE, { out: 0.225, drop: 0.06, c: 'roofTeal', rows: 2, th: 0.024, cFascia: 'trimWhite' }));
      const BEAM = WT - 0.125;
      m.box(W + 0.1, 0.04, 0.036, { c: 'trimWhite', at: [0, POST + B, BEAM] });
      const posts = [-0.78, -0.49, -0.2, 0.2, 0.49, 0.78];
      for (const x of posts) m.box(0.038, 0.038, BEAM - PZ + 0.012, { c: 'trimWhite', at: [x, POST + B, PZ - 0.012], open: 'b' });
      for (const [x0, x1] of [[-0.78, -0.49], [-0.49, -0.2], [0.2, 0.49], [0.49, 0.78]]) {
        balustrade(m, [x0, POST + B, PZ - 0.012], [x1, POST + B, PZ - 0.012], { h: 0.115, n: 2 });
      }
      for (const s of [-1, 1]) balustrade(m, [s * 0.78, POST + B, PZ - 0.012], [s * 0.78, 0, PZ - 0.012], { h: 0.115, n: 1 });
      gableRoof(m, { w: 0.44, d: 0.36, rise: 0.15, c: 'roofTeal', cWall: 'wallWhite', cBarge: 'trimWhite', at: [0, -0.13, WT - 0.07], rows: 3, over: 0.04, overEnd: 0.0, th: 0.024, lip: 0.008 });
      m.group({ at: [0, -0.31, 0] }, () => roundel(m, 0, WT - 0.012, 0.036, { sides: 8 }));
      m.group({ at: [0, -VD, 0] }, () => stoop(m, 0, { w: 0.34, top: PZ - 0.017, n: 2, run: 0.075, land: 0.02, c: 'woodMid' }));

      entry(m, 0, PZ, 0.18, 0.31, { c: 'doorOrange' });
      lantern(m, 0.15, PZ + 0.2);
      for (const x of [-0.46, 0.46]) win(m, x, PZ + 0.13, 0.3, 0.2, { mull: [2, 1], shutters: null });
      m.group({ at: [0, POST + B, 0] }, () => {
        basket(m, -0.345, 0, BEAM, { c: 'flowerPink', seed: 3 });
        basket(m, 0.345, 0, BEAM, { c: 'flowerRed', seed: 5 });
      });
    });
    bench(m, { at: [-0.5, -B - 0.07, PZ - 0.012], w: 0.22, c: 'woodDark', leg: 'woodDark' });
    pot(m, { at: [0.3, -B - 0.07, PZ - 0.012], plant: 'leafLime', seed: 4, r: 0.03, h: 0.04, pr: 0.036 });

    m.side('e', W, D, () => {
      win(m, -0.16, PZ + 0.13, 0.19, 0.2, { shutters: SHUT, box: { c: 'woodDark', plants: ['flowerRed', 'leaf', 'flowerYellow'] } });
      win(m, 0.2, PZ + 0.16, 0.14, 0.17, { mull: [0, 1] });
    });
    m.side('w', W, D, () => {
      win(m, -0.17, PZ + 0.13, 0.17, 0.2, { shutters: SHUT });
      win(m, 0.19, PZ + 0.13, 0.17, 0.2, { shutters: SHUT });
    });
    m.side('n', W, D, () => {
      entry(m, -0.4, PZ, 0.17, 0.3, { c: 'doorTeal', light: 'glassHome', step: 'stone' });
      win(m, 0, PZ + 0.13, 0.19, 0.2, { shutters: SHUT });
      win(m, 0.45, PZ + 0.13, 0.19, 0.2, { shutters: SHUT });
      // rain barrel under a downpipe
      m.cyl(0.05, 0.13, { c: 'metalBlue', sides: 8, at: [-0.7, -0.06, 0], bevel: 0.008 });
      m.rod([-0.7, -0.02, 0.13], [-0.7, -0.02, WT - 0.03], 0.01, { c: 'trimWhite', sides: 4 });
    });
  });

  // Back yard: washing on the line.
  washing(m, { at: [-0.2, 0.84, 0], len: 0.72, h: 0.28, items: ['awnWhite', 'awnRed', 'awnWhite', 'awnBlue', 'awnYellow'] });

  // Front yard: a white fence, a path to the steps, beds under the veranda rail.
  const FY = -0.945;
  fence(m, [-0.95, FY], [-0.16, FY]);
  fence(m, [0.16, FY], [0.95, FY]);
  mailbox(m, { at: [0.24, FY - 0.0, 0], rz: 90 });
  flags(m, 0, -0.985, -0.6, { w: 0.2, n: 3 });
  bed(m, { w: 0.5, d: 0.09, at: [-0.52, -0.56, 0], plants: ['flowerRed', 'leaf', 'flowerYellow', 'flowerPink', 'leaf', 'flowerRed'], n: 6, seed: 2 });
  bed(m, { w: 0.5, d: 0.09, at: [0.52, -0.56, 0], plants: ['flowerYellow', 'leaf', 'flowerPink', 'flowerRed', 'leaf', 'flowerWhite'], n: 6, seed: 7 });
  shrub(m, { r: 0.09, c: 'hedge', n: 2, seed: 4, at: [-0.82, -0.72, 0.015] });
  shrub(m, { r: 0.075, c: 'leafDark', n: 1, seed: 9, at: [0.8, -0.66, 0.015] });
  return m;
}

export const models = [
  {
    id: 'bungalow',
    title: 'Bungalow',
    category: 'homes',
    replaces: ['bungalow'],
    footprint: [4, 4],
    order: 30,
    notes: 'Low white weatherboard bungalow under a teal hip roof: a full-width veranda on six posts with a balustrade, hanging baskets, a bench and a gablet over the steps; teal shutters, a post-and-rail fence and letterbox in front, washing on the line behind.',
    build: bungalow,
  },
];
