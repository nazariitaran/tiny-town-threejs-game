// A tracked robot that jumps on a sprung piston, built from a four-view reference sheet. Drawn in the sheet's pixels
// (see _rig.js) and scaled at the end; every face is tagged with the joint that carries it.
import { Mesh, V } from 'kit/mesh.js';
import { text } from 'kit/real.js';
import { Shell, bolt, capsule, coil, disc, mirror, plate, plateFront, rounded, spot, stud } from 'models/robots/_lib.js';
import * as R from 'models/robots/_rig.js';

const { S, F } = R;
/** Pixels → the kit's working size, where its shading bake is tuned (the robot is about a house wide there). */
const WORK = 1 / 560;
/** Finished width over the tracks, in game units: as wide as a car, so it fits a lane; 1.8 m tall. */
const WIDTH = 0.23;

const paint = (tint) => ({ c: 'paint', tint });
const WHITE = paint('#d3d0c7'), YELLOW = paint('#df9c2e'), GREY = paint('#7d8188'), ARM = paint('#b4b4b0'), DARK = paint('#4b4e55'), DEEP = paint('#2f3238');
const STEEL = { c: 'metalLight' }, MID = { c: 'metalMid' }, IRON = { c: 'metalDark' }, HOLE = { c: 'black' };
const RUBBER = { c: 'greyMid', tint: '#8e8b82' };

// ---- body ----------------------------------------------------------------------------------

// sx, then half-width and side-view height of: top edge, shoulder, flank, bottom edge.
const SHELL = new Shell([
  [68, [82, 596], [103, 640], [106, 800], [84, 900]],
  [165, [86, 530], [113, 602], [119, 800], [98, 952]],
  [270, [89, 478], [119, 575], [126, 800], [105, 946]],
  [325, [90, 452], [121, 562], [128, 790], [113, 858]],
  [430, [90, 413], [122, 542], [128, 770], [116, 856]],
  [700, [90, 368], [121, 520], [128, 750], [116, 856]],
  [850, [86, 384], [115, 530], [123, 740], [110, 852]],
  [985, [77, 484], [100, 585], [106, 740], [92, 822]],
  [1068, [66, 560], [78, 610], [78, 765], [66, 815]],
].map(([sx, ...ring]) => {
  const pts = ring.map(([x, sy]) => [x, S(0, sy)[1]]);
  return { y: S(sx, 0)[0], ring: [[0, pts[0][1]], ...pts, [0, pts[3][1]]] };
}));
const onSide = (list) => list.map(([sx, sy]) => SHELL.side(S(sx, sy)));
const onTop = (list) => list.map(([sx, x]) => SHELL.top([S(sx, 0)[0], x]));

function shellHalf(m) {
  SHELL.skin(m, YELLOW);
  const patch = (poly, o) => SHELL.patch(m, poly, o);
  // White bonnet: over the shoulder and in to the yellow centre strip.
  patch([...onTop([[196, 52], [560, 52], [560, 200]]), ...onSide([[576, 498], [468, 530], [388, 686], [300, 742], [222, 772], [210, 702], [228, 688], [226, 604], [196, 545]])], { ...WHITE, lift: 5 });
  // Grey brow, wrapped back from the face.
  patch([...onTop([[70, 0], [180, 0], [180, 200]]), ...onSide([[186, 536], [217, 604], [218, 684], [200, 700], [212, 772], [132, 790], [72, 660]])], { ...GREY, lift: 8, bevel: 4 });
  // White cheek under it.
  patch(onSide([[72, 852], [134, 796], [212, 780], [186, 882], [168, 950], [76, 898]]), { ...WHITE, lift: 5 });
  // Lower yellow panel and the raised band that arches over the hip.
  patch(onSide([[218, 778], [298, 750], [318, 850], [272, 940], [176, 950], [194, 884]]), { ...YELLOW, lift: 4 });
  patch(onSide([[304, 746], [394, 690], [474, 536], [706, 484], [764, 498], [858, 640], [850, 846], [808, 850], [796, 700], [728, 556], [540, 566], [462, 690], [432, 800], [322, 850]]), { ...YELLOW, lift: 9, bevel: 4 });
  // Rear quarter: a panel and its louvres.
  patch(onSide([[872, 560], [985, 600], [985, 812], [866, 840]]), { ...YELLOW, lift: 4 });
  for (let i = 0; i < 5; i++) patch(onSide([[918, 672 + i * 19], [968, 672 + i * 19], [968, 680 + i * 19], [918, 680 + i * 19]]), { ...DEEP, lift: 5.4, bevel: 0.6 });
  // Shoulder intake: a dark well with standing slats.
  patch(onSide([[566, 412], [676, 400], [686, 454], [582, 470]]), { ...DEEP, lift: 1.5, bevel: 1 });
  for (let i = 0; i < 6; i++) patch(onSide([[572 + i * 18, 412 - i * 2], [582 + i * 18, 411 - i * 2], [592 + i * 18, 466 - i * 2.6], [582 + i * 18, 467 - i * 2.6]]), { ...GREY, lift: 6, bevel: 1.5 });
  // Three slits in the bonnet.
  for (let i = 0; i < 3; i++) patch(onSide([[250 + i * 25, 575 - i * 7], [257 + i * 25, 573 - i * 7], [268 + i * 25, 612 - i * 7], [261 + i * 25, 614 - i * 7]]), { ...DEEP, lift: 6.2, bevel: 0.6 });
  // Fasteners.
  for (const [sx, sy, r, lift] of [[243, 726, 6, 5], [432, 520, 3, 5], [200, 660, 3, 8], [190, 758, 3, 8], [150, 820, 3, 5], [265, 908, 3.4, 4], [332, 790, 5, 9], [392, 606, 3, 5]]) {
    const q = SHELL.side(S(sx, sy)), a = SHELL.lift(q, lift - 0.5), b = SHELL.lift(q, lift + 2);
    m.rod(a, b, r, { ...MID, r2: r * 0.7, sides: 6, g: 0.9, capBottom: false });
  }
  // The white tail panel wraps the last corner and runs up the slope over the grille.
  patch([...onTop([[1000, 0], [1066, 0], [1066, 200]]), ...onSide([[1066, 604], [1000, 584]]), ...onTop([[1000, 60], [1016, 48], [1016, 0]]).slice(0, 1)], { ...WHITE, lift: 5 });
  patch(onSide([[1000, 592], [1066, 612], [1066, 800], [1012, 818], [998, 800]]), { ...WHITE, lift: 5 });
}

function face(m) {
  const y = (sx) => S(sx, 0)[0];
  const f = (list) => list.map(([fx, fy]) => F(fx, fy));
  // Dark backing behind the visor.
  plateFront(m, mirror([[0, 452], [82, 452], [102, 432], [105, 340], [84, 312], [0, 312]]), y(110), y(84), { ...DEEP, bevel: 0 });
  // Brow: an arch over the visor with a dropped middle.
  const brow = [...f([[711, 487], [530, 487], [458, 536], [447, 590], [447, 708], [474, 714], [488, 690], [488, 622], [526, 572], [608, 572], [630, 586], [711, 586]])].map(([x, z]) => [Math.abs(x), z]);
  plateFront(m, mirror(brow), y(140), y(50), { ...GREY, bevel: 5 });
  // Chin guard.
  const chin = [...f([[711, 766], [632, 766], [606, 784], [530, 782], [500, 752], [486, 718], [456, 716], [464, 800], [496, 858], [560, 872], [711, 872]])].map(([x, z]) => [Math.abs(x), z]);
  plateFront(m, mirror(chin), y(150), y(60), { ...WHITE, bevel: 5 });
  // Visor: a pillow of dark glass.
  const rim = rounded(mirror([[0, 432], [40, 432], [86, 437], [101, 414], [101, 368], [84, 342], [0, 342]]), 14, 3);
  const mid = [0, 388], rings = [[1, y(84)], [0.94, y(68)], [0.8, y(60)]];
  const at = (p, [k, yy]) => [mid[0] + (p[0] - mid[0]) * k, yy, mid[1] + (p[1] - mid[1]) * k];
  const glass = { c: 'carGlass', tint: '#30292b', g: 0.7 };
  const cc = rim.reduce((a, p, i) => a + p[0] * rim[(i + 1) % rim.length][1] - rim[(i + 1) % rim.length][0] * p[1], 0) > 0 ? rim : rim.slice().reverse();
  const nrm = (p, k) => V.norm([(p[0] / 100) * k, -1, ((p[1] - mid[1]) / 45) * k]);
  cc.forEach((p, i) => {
    const q = cc[(i + 1) % cc.length];
    for (let r = 0; r < 2; r++) {
      const [k0, k1] = [[0.7, 0.35], [0.35, 0.12]][r];
      m.quad(at(p, rings[r]), at(q, rings[r]), at(q, rings[r + 1]), at(p, rings[r + 1]), { ...glass, n: [nrm(p, k0), nrm(q, k0), nrm(q, k1), nrm(p, k1)] });
    }
    m.tri(at(p, rings[2]), at(q, rings[2]), [0, y(59), mid[1]], { ...glass, n: [nrm(p, 0.12), nrm(q, 0.12), [0, -1, 0]] });
  });
  // Lower chin block with two bolts.
  plateFront(m, mirror(f([[711, 826], [625, 826], [592, 936], [711, 936]]).map(([x, z]) => [Math.abs(x), z])), y(200), y(46), { ...DARK, bevel: 4 });
  for (const x of [-31, 31]) m.group({ at: [x, 0, 311], rz: -90 }, () => bolt(m, [0, 0], -y(46), 4, 2.5, MID));
  // Two studs on the brow.
  for (const x of [-71, 71]) m.cyl(6, 9, { ...GREY, r2: 4.5, sides: 8, at: [x, y(160), S(0, 528)[1] + 4] });
}

/** Eyes made of scan lines; they carry their own light. */
function eyes(m) {
  const y = S(56, 0)[0], z0 = F(0, 675)[1], rx = 18, rz = 24, n = 11;
  for (const x of [-51, 51]) {
    for (let i = 0; i < n; i++) {
      const a = -1 + (2 * i) / n, b = -1 + (2 * (i + 1)) / n;
      const w = (t) => rx * Math.sqrt(Math.max(0, 1 - t * t)) + 1.5;
      m.quad([x - w(a), y, z0 + a * rz], [x + w(a), y, z0 + a * rz], [x + w(b), y, z0 + b * rz], [x - w(b), y, z0 + b * rz], { c: 'white', tint: i % 2 ? '#6fd9e6' : '#b9fbff', g: 1 });
    }
  }
}

function bodyParts(m) {
  const y = (sx) => S(sx, 0)[0], z = (sy) => S(0, sy)[1];
  for (const k of [1, -1]) m.group({ s: [k, 1, 1] }, () => shellHalf(m));
  face(m);

  // Tail: white frame round a grille, sockets and hoses below.
  const tail = (poly, y0, y1, o) => m.group({ rz: 180 }, () => plateFront(m, poly, -y0, -y1, o));
  const back = (fx, fy) => [Math.abs(fx - 711) / 2.3, (1570 - fy) / 2.3];
  const grille = rounded(mirror([[0, back(0, 516)[1]], [56, back(0, 516)[1]], [56, back(0, 670)[1]], [0, back(0, 670)[1]]]), 8, 2);
  tail(mirror([[0, z(552)], [68, z(552)], [82, z(602)], [82, z(770)], [70, z(822)], [0, z(822)]]), y(1050), y(1082), { ...WHITE, bevel: 9, pockets: [{ poly: grille, depth: 9, ...DARK, slope: 5 }] });
  for (let i = 0; i < 5; i++) m.box(92, 5, 7, { ...GREY, bevel: 1.5, at: [0, y(1075), back(0, 652)[1] + i * 11.4], rx: -24 });
  for (const x of [-64, 64]) for (const h of [back(0, 512)[1], back(0, 676)[1]]) m.group({ at: [x, 0, h], rz: 90 }, () => stud(m, [0, 0], y(1082), 4.4, 2.5, MID));
  for (const x of [-52, 52]) m.group({ at: [x, 0, 492], rz: 90 }, () => disc(m, [0, 0], [[13, y(985)], [13, y(1044)], [10, y(1051)], [6, y(1051)], [5, y(1045)]], { ...DARK, sides: 12 }));

  // Undertray: a dark hull with side vents, and the wells the hips turn in.
  const tray = [[84, 860], [166, 1032], [340, 1036], [560, 1004], [880, 950], [945, 884], [992, 812], [560, 800], [200, 820]].map(([a, b]) => S(a, b));
  for (const k of [1, -1]) {
    m.group({ s: [k, 1, 1] }, () => {
      plate(m, tray, 0, 98, { ...DARK, bevel: 12 });
      const slot = (sx) => ({ poly: [[sx + 14, 908], [sx + 30, 908], [sx + 16, 978], [sx, 978]].map(([a, b]) => S(a, b)), depth: 4, ...DEEP, slope: 1 });
      plate(m, [[338, 870], [470, 866], [545, 952], [520, 1010], [318, 996], [306, 960]].map(([a, b]) => S(a, b)), 90, 108, { ...DARK, bevel: 3.5, pockets: [slot(345), slot(385), slot(425)] });
      disc(m, R.HIP, [[78, 90], [77, 129], [66, 131], [62, 125], [56, 132], [44, 130], [42, 124]], { ...DEEP, sides: 18, capTop: false });
    });
  }
  // Hoses at the back.
  for (const x of [-38, 38]) {
    m.box(30, 26, 34, { ...DARK, bevel: 4, at: [x, y(975), z(890)] });
    m.group({ at: [x, 0, z(850)], rz: 90 }, () => disc(m, [0, 0], [[10, y(1000)], [10, y(1012)], [7, y(1016)], [0, y(1016)]], { ...MID, sides: 10 }));
    m.pipe([[x, y(1008), z(850)], [x, y(1030), z(858)], [x, y(1036), z(895)], [x, y(1020), z(945)], [x, y(980), z(985)], [x, y(930), z(1000)], [x, y(890), z(985)]], 4.6, { c: 'metalRed', tint: '#c9989a', sides: 7, g: 0.8 });
  }

  // Dorsal hatch with a scoop at the front.
  const ridge = [[264, 480, 41, 6], [286, 432, 40, 24], [430, 384, 40, 24], [690, 344, 40, 20], [790, 352, 38, 18], [850, 392, 34, 4]];
  const ring = ([sx, sy, w]) => [[-w, z(sy + 46)], [-w, z(sy + 16)], [-w + 9, z(sy)], [w - 9, z(sy)], [w, z(sy + 16)], [w, z(sy + 46)]].map(([x, h]) => [x, y(sx), h]);
  for (let i = 0; i < ridge.length - 1; i++) {
    const a = ring(ridge[i]), b = ring(ridge[i + 1]);
    for (let j = 0; j < 5; j++) m.quad(a[j], a[j + 1], b[j + 1], b[j], { ...GREY, g: 0.85 });
  }
  const mouth = ring(ridge[0]);
  m.poly(mouth.slice().reverse(), { ...GREY, g: 0.7 });
  m.group({ at: [0, y(273), z(470)], rx: -14 }, () => m.box(52, 14, 9, { ...DEEP, bevel: 1.5 }));

  // Roll handle: two hoops and a crossbar.
  const hoop = [[466, 412], [484, 368], [520, 312], [548, 300], [680, 276], [776, 270], [806, 284], [848, 344], [868, 396]];
  for (const x of [-70, 70]) {
    m.pipe(hoop.map(([a, b]) => [x * (a < 500 || a > 840 ? 1.04 : 1), y(a), z(b)]), 7.5, { ...GREY, sides: 8, g: 0.85 });
    m.cyl(12, 9, { ...GREY, r2: 10, sides: 10, at: [x * 1.04, y(466), z(414) - 3] });
    m.cyl(12, 9, { ...GREY, r2: 10, sides: 10, at: [x * 1.04, y(866), z(398) - 5] });
  }
  m.rod([-70, y(600), z(291)], [70, y(600), z(291)], 7, { ...GREY, sides: 8, g: 0.85 });

  // Hip fenders.
  const arch = [[422, 772], [452, 690], [508, 598], [590, 562], [742, 550], [778, 570], [852, 714], [830, 730], [790, 716], [728, 612], [600, 612], [546, 632], [492, 716], [456, 776]].map(([a, b]) => S(a, b));
  for (const k of [1, -1]) {
    m.group({ s: [k, 1, 1] }, () => {
      plate(m, arch, 118, 194, { ...WHITE, bevel: 7 });
      for (const [a, b] of [[474, 700], [634, 588], [806, 690]]) stud(m, S(a, b), 194, 3.6, 2, MID);
    });
  }

  podMounts(m);

  // Piston mount: a yoke under the hull.
  m.box(150, 46, 26, { ...DARK, bevel: 5, at: [0, R.PISTON[0], R.PISTON[1] - 10] });
  m.box(88, 70, 34, { ...DARK, bevel: 6, at: [0, R.PISTON[0] + 4, R.PISTON[1] + 8] });
  for (const k of [1, -1]) {
    m.group({ s: [k, 1, 1] }, () => {
      for (const dy of [-1, 1]) m.group({ at: [63, R.PISTON[0] + dy * 23, R.PISTON[1] - 2], rz: 90 * dy }, () => disc(m, [0, 0], [[18, -2], [18, 5], [15, 8], [9, 8], [8, 6], [0, 6]], { ...DARK, sides: 14 }));
    });
  }

  // Antenna socket.
  const [ax, ay, az] = R.ANTENNA;
  m.cyl(6.5, 56, { ...DARK, sides: 8, at: [ax, ay, az - 62], capBottom: false });
  m.cyl(9.5, 20, { ...DARK, r2: 4.5, sides: 8, at: [ax, ay, az - 14] });
}

function podMounts(m) {
  for (const k of [1, -1]) {
    m.group({ s: [k, 1, 1] }, () => {
      m.rod([92, ...S(890, 480)], [120, ...S(905, 455)], 13, { ...DARK, sides: 10 });
      m.rod([92, ...S(955, 575)], [128, ...S(975, 565)], 11, { ...DARK, sides: 10 });
      m.rod([140, ...S(930, 500)], [138, ...S(965, 560)], 9, { ...DARK, sides: 8 });
    });
  }
}

/** Four pods on the rear shoulders: intake at the front, nozzle at the back. */
function boosters(m, part) {
  for (const { name, nozzle, x, from: a, to: b, size: k, length: L, axis: d } of R.PODS) {
    const from = [x, ...a], to = [x, ...b], big = k === 1, sides = big ? 16 : 12;
    const seg = (c, list) => m.lathe(list.map(([r, t]) => [r * k, t * L]), { ...c, sides, capTop: false, capBottom: false, g: 0.9 });
    part(name, () => {
      m._along(from, to, () => {
        m.lathe([[24 * k, 0.09 * L], [23.9 * k, 0.1 * L]], { ...DEEP, sides, capTop: false, g: 0.4 });
        seg(DEEP, [[24, 0.1], [25, 0]]);
        seg(GREY, [[25, 0], [31, 0], [36, 0.12]]);
        seg(WHITE, [[36, 0.12], [40, 0.15], [40, 0.61]]);
        seg(YELLOW, [[40, 0.61], [41.5, 0.62], [41.5, 0.7], [36, 0.745], [26, 0.745]]);
        // The sleeve the nozzle slides out on.
        seg(STEEL, [[26, 0.745], [26, 0.84]]);
        if (big) for (let i = -2; i <= 2; i++) m.box(2 * Math.sqrt(24 * 24 - (i * 8.4) ** 2) * k, 4, 5, { ...GREY, at: [0, i * 8.4 * k, L * 0.05] });
      });
      if (!big) return;
      // Lettering on the outer flank, along the pod.
      const p = V.add(from, V.mul(d, L * 0.37)), tilt = (Math.atan2(d[2], d[1]) * 180) / Math.PI;
      const out = Math.sign(x);
      m.group({ at: [p[0] + out * (41.2 * k), p[1], p[2] - 5], rz: out > 0 ? 90 : -90 }, () => m.group({ ry: out > 0 ? -tilt : tilt }, () => text(m, 'TINY-01', { h: 11, c: 'carTrim', at: [0, 0, 0] })));
    });
    part(nozzle, () => {
      m._along(from, to, () => {
        seg(GREY, [[26.6, 0.745], [28, 0.745], [33, 0.97], [31, 1], [25, 1]]);
        m.lathe([[17 * k, 0.85 * L], [25 * k, L]].reverse(), { ...DEEP, sides, capTop: true, capBottom: false, g: 0.5 });
        for (let i = 0; i < 7; i++) {
          const c = Math.cos((i * 2 * Math.PI) / 7), n = Math.sin((i * 2 * Math.PI) / 7);
          const P = (r, w, t) => [(r * c - w * n) * k, (r * n + w * c) * k, L * t];
          m.quad(P(30.6, -1.8, 0.81), P(30.6, 1.8, 0.81), P(33.4, 1.8, 0.94), P(33.4, -1.8, 0.94), DEEP);
        }
      });
    });
  }
}

function antenna(m, part) {
  const [ax, ay, az] = R.ANTENNA, [bx, by, bz] = R.ANTENNA_MID;
  const tip = [76, ...S(1052, 62)];
  part('antenna', () => {
    m.pipe([[ax, ay, az], [ax + 1, ay + 3, az + 24], [bx, by, bz]], 2.6, { ...IRON, sides: 6 });
  });
  part('antenna_tip', () => {
    m.pipe([[bx, by, bz], [bx + 2, by + 11, bz + 26], tip], 2.1, { ...IRON, sides: 6 });
    m.rod(tip, V.add(tip, V.mul(V.norm(V.sub(tip, [bx, by, bz])), 17)), 4.4, { ...GREY, sides: 8, r2: 3.6 });
  });
}

// ---- jumper --------------------------------------------------------------------------------

function jumper(m, part) {
  const down = (d) => R.pistonPoint(0, d);
  const along = (a, b, fn) => m._along(down(a), down(b), fn);
  part('piston', () => {
    along(14, 112, () => {
      m.lathe([[34, 0], [37, 4], [37, 74]], { ...GREY, sides: 20, capTop: false });
      m.lathe([[37, 74], [39, 75], [39, 92], [36, 96], [26.5, 98]], { ...YELLOW, sides: 20, capTop: false, capBottom: false });
    });
    for (const x of [-17, 17]) m._along(R.pistonPoint(x, -8), R.pistonPoint(x, 34), () => m.box(9, 84, 42, { ...DARK, bevel: 3 }));
    for (const x of [-63, 63]) {
      m._along(R.pistonPoint(x, -6), R.pistonPoint(x, 38), () => {
        m.cyl(8, 34, { ...DARK, sides: 10 });
        m.lathe([[21, 32], [21, 41], [18, 44]], { ...GREY, sides: 14, capBottom: true });
      });
    }
  });
  part('piston_mid', () => along(26, 126, () => m.lathe([[25, 0], [25, 97], [22, 100]], { ...STEEL, sides: 18, capBottom: false })));
  part('springs', () => {
    for (const x of [-63, 63]) {
      m._along(R.pistonPoint(x, R.SPRING_TOP), R.pistonPoint(x, R.SPRING_TOP + R.SPRING_LEN), () => {
        m.cyl(6, R.SPRING_LEN, { ...DARK, sides: 7, capTop: false, capBottom: false });
        coil(m, 14.5, 4.4, R.SPRING_LEN, 7, { c: 'playOrange', tint: '#f2d2c0', sides: 4 });
      });
    }
  });
  part('foot', () => {
    // The inner rod rides with the foot; at rest most of it is up inside the tube.
    along(40, R.FOOT_LEN, () => m.cyl(19, R.FOOT_LEN - 40, { ...STEEL, sides: 16, capTop: false }));
    const [, fy, fz] = R.pistonPoint(0, R.FOOT_LEN), sole = fz - R.FOOT_H;
    m.lathe([[40, sole + 30], [40, sole + 38], [31, sole + 62], [22, sole + 64]], { ...DARK, sides: 18, at: [0, fy, 0], capTop: true });
    // Ribbed sole plate with chamfered ends.
    const deck = mirror([[0, sole + 36], [72, sole + 36], [80, sole + 28], [80, sole + 12], [66, sole + 5], [0, sole + 5]]);
    m.group({ at: [0, fy, 0] }, () => {
      for (const flip of [0, 180]) m.group({ rz: flip }, () => plateFront(m, deck, 0, -39, { ...DARK, bevel: 6 }));
      for (let i = -3; i <= 3; i++) m.box(13, 66, 6, { ...DEEP, at: [i * 19, 0, sole] });
      for (const x of [-63, 63]) {
        for (const flip of [1, -1]) {
          m.group({ at: [x, 0, 0], s: [1, flip, 1] }, () => {
            plateFront(m, [[-17, sole + 34], [17, sole + 34], [15, sole + 52], [6, sole + 58], [-6, sole + 58], [-15, sole + 52]], 0, -13, { ...DARK, bevel: 3 });
            m.group({ rz: -90 }, () => bolt(m, [0, sole + 46], 13, 6, 3, MID));
          });
        }
      }
    });
  });
}

// ---- legs ----------------------------------------------------------------------------------

function leg(m, part, side) {
  const X0 = 122, X1 = 180;
  part(`thigh_${side}`, () => {
    // Two cheeks with a slot between them for the shock.
    const outline = capsule(R.HIP, 41, R.KNEE, 31, 8);
    const window = rounded([[664, 884], [742, 838], [796, 924], [722, 972]].map(([a, b]) => S(a, b)), 7, 2);
    plate(m, outline, 160, X1, { ...ARM, bevel: 3.5, back: true, pockets: [{ poly: window, depth: 7, ...GREY, slope: 3 }] });
    m.group({ at: [X0 + 20, 0, 0], s: [-1, 1, 1] }, () => plate(m, outline, 0, 20, { ...ARM, bevel: 3, back: true }));
    disc(m, R.HIP, [[34, 140], [34, 162]], { ...DARK, sides: 16, capTop: false });
    disc(m, R.HIP, [[34, X1 - 1], [34, X1 + 6], [31, X1 + 9], [20, X1 + 9]], { ...YELLOW, sides: 18, capTop: false });
    disc(m, R.HIP, [[20.5, X1 + 8], [18, X1 + 14]], { ...STEEL, sides: 14 });
    for (let i = 0; i < 4; i++) stud(m, V.add([...R.HIP, 0], [27 * Math.cos(0.8 + i * 1.5708), 27 * Math.sin(0.8 + i * 1.5708), 0]).slice(0, 2), X1 + 9, 3.2, 2, STEEL);
    m.group({ at: [X1 + 14.2, ...R.HIP], rx: 40 }, () => m.box(1.6, 30, 3.6, { ...DEEP, at: [0, 0, -1.8] }));
    disc(m, R.KNEE, [[27, X1 - 1], [27, X1 + 5], [24, X1 + 8], [17, X1 + 8], [15, X1 + 5], [11, X1 + 5], [10, X1 + 9]], { ...GREY, sides: 14 });
    disc(m, R.KNEE, [[21, 140], [21, 162]], { ...DARK, sides: 14, capTop: false });
    m.group({ s: [-1, 1, 1] }, () => disc(m, R.KNEE, [[24, -X0 - 1], [24, -X0 + 5], [20, -X0 + 8]], { ...GREY, sides: 16 }));
    // The shock's upper pin.
    disc(m, R.SHOCK, [[9, 140], [9, 162]], { ...STEEL, sides: 10, capTop: false });
  });
  part(`shin_${side}`, () => {
    const outline = capsule(R.KNEE, 24, R.ANKLE, 20, 7);
    const at = (t, w) => {
      const d = V.norm([R.ANKLE[0] - R.KNEE[0], R.ANKLE[1] - R.KNEE[1], 0]);
      return [R.KNEE[0] + (R.ANKLE[0] - R.KNEE[0]) * t - d[1] * w, R.KNEE[1] + (R.ANKLE[1] - R.KNEE[1]) * t + d[0] * w];
    };
    const window = rounded([at(0.24, 11), at(0.6, 9), at(0.6, -9), at(0.24, -11)], 6, 2);
    // It runs in the slot's outer half; the shock keeps the inner half.
    plate(m, outline, 163, 176, { ...ARM, bevel: 2.5, pockets: [{ poly: window, depth: 5, ...GREY, slope: 2 }] });
    m.group({ at: [163, 0, 0], s: [-1, 1, 1] }, () => plate(m, outline, 0, 4, { ...ARM, bevel: 1.5 }));
  });
  const run = R.SHOCK_LEN;
  const toward = (from, to, d) => {
    const k = d / run;
    return [R.LEG_X, from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k];
  };
  part(`shock_${side}`, () => {
    m._along(toward(R.SHOCK, R.ANKLE, 0), toward(R.SHOCK, R.ANKLE, run), () => {
      m.cyl(8, R.COIL_TOP, { ...MID, sides: 10, at: [0, 0, -4] });
      m.lathe([[12, 20], [18, 22], [18, 28]], { ...DARK, sides: 14, capTop: false });
      m.lathe([[18, 26], [19.5, 27], [19.5, 32], [17, 33]], { ...YELLOW, sides: 14 });
      m.cyl(9, 78, { ...DARK, sides: 10, at: [0, 0, 28] });
    });
  });
  part(`coil_${side}`, () => {
    const l = run - R.COIL_TOP - R.COIL_TAIL, n = 7, profile = [];
    for (let i = 0; i < n; i++) profile.push([12, (l * i) / n], [18, (l * (i + 0.5)) / n]);
    profile.push([12, l]);
    m._along(toward(R.SHOCK, R.ANKLE, R.COIL_TOP), toward(R.SHOCK, R.ANKLE, R.COIL_TOP + l), () => m.lathe(profile, { ...IRON, sides: 10, smooth: 'all', capTop: false, capBottom: false }));
  });
  part(`shock_rod_${side}`, () => {
    m._along(toward(R.ANKLE, R.SHOCK, 0), toward(R.ANKLE, R.SHOCK, run), () => {
      m.cyl(7.5, R.COIL_TAIL - 14, { ...STEEL, sides: 10, at: [0, 0, 8] });
      m.lathe([[10, R.COIL_TAIL - 16], [18, R.COIL_TAIL - 10], [18, R.COIL_TAIL - 4]], { ...GREY, sides: 14, capTop: false });
      m.lathe([[18, R.COIL_TAIL - 5], [19.5, R.COIL_TAIL - 4], [19.5, R.COIL_TAIL], [17, R.COIL_TAIL + 1]], { ...YELLOW, sides: 14 });
    });
  });
}

// ---- tracks --------------------------------------------------------------------------------

function bogie(m, part, side) {
  const [XI, XO] = R.TRACK_X, MIDX = (XI + XO) / 2;
  const { idlerF, idlerR, sprocket } = R.WHEELS;
  part(`bogie_${side}`, () => {
    // Ankle hub, reaching in from the track to the leg.
    disc(m, R.ANKLE, [[14, 124], [21, 126], [21, 138], [17, 140], [17, 161]], { ...GREY, sides: 16, capBottom: true, capTop: false });
    disc(m, R.ANKLE, [[17, 178], [23, 180], [23, 214]], { ...GREY, sides: 16, capBottom: true });
    // Frame: dark web, lighter beam with two gussets.
    plate(m, [[350, 1360], [470, 1330], [640, 1398], [1010, 1402], [1080, 1500], [1100, 1600], [1040, 1632], [360, 1632], [330, 1560]].map(([a, b]) => S(a, b)), 214, 240, { ...DEEP, bevel: 4, back: true });
    plate(m, [[560, 1500], [1000, 1500], [1040, 1590], [900, 1604], [860, 1566], [690, 1566], [650, 1604], [540, 1590]].map(([a, b]) => S(a, b)), 236, 262, { ...GREY, bevel: 4 });
    for (const [flip, cx] of [[1, 630], [-1, 880]]) {
      plate(m, [[-10, 1494], [66, 1494], [72, 1530], [40, 1600], [-66, 1596]].map(([a, b]) => S(cx + flip * a, b)), 258, 270, { ...ARM, bevel: 3 });
      for (const [a, b] of [[14, 1520], [-36, 1580], [20, 1578]]) stud(m, S(cx + flip * a, b), 270, 3.4, 2, MID);
    }
    // Swing arms on both faces.
    for (const [a, b] of [[idlerF, S(515, 1455)], [idlerR, S(995, 1445)]]) {
      const outline = capsule(a, 24, b, 24, 7);
      const d = V.norm([b[0] - a[0], b[1] - a[1], 0]), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const q = (t, w) => [a[0] + d[0] * L * t - d[1] * w, a[1] + d[1] * L * t + d[0] * w];
      const pocket = rounded([q(0.44, 9), q(0.74, 9), q(0.74, -9), q(0.44, -9)], 4, 2);
      plate(m, outline, 272, 285, { ...YELLOW, bevel: 4, back: true, pockets: [{ poly: pocket, depth: 4, slope: 2 }] });
      m.group({ at: [190, 0, 0], s: [-1, 1, 1] }, () => plate(m, outline, 0, 11, { ...YELLOW, bevel: 3.5, back: true }));
      for (const p of [a, b]) {
        bolt(m, p, 285, 15, 7, STEEL);
        m.group({ s: [-1, 1, 1] }, () => bolt(m, p, -179, 13, 5, STEEL));
      }
      for (const w of [7, -9]) stud(m, q(0.24, w), 285, 3.2, 2, MID);
      disc(m, b, [[13, 189], [13, 274]], { ...IRON, sides: 10, capTop: false });
      disc(m, a, [[11, 189], [11, 274]], { ...IRON, sides: 10, capTop: false });
    }
    disc(m, sprocket, [[16, 212], [16, 250]], { ...IRON, sides: 10, capTop: false });
    for (const p of R.ROLLERS) disc(m, p, [[8, 210], [8, 262]], { ...IRON, sides: 8, capTop: false });
  });

  const LUG = 10;
  for (const [name, p] of [['idlerF', idlerF], ['idlerR', idlerR]]) {
    part(`${name}_${side}`, () => {
      // Twin rims with a groove for the belt's guide lugs.
      disc(m, p, [[54, 208], [54, MIDX - LUG], [44, MIDX - LUG], [44, MIDX + LUG], [54, MIDX + LUG], [54, 263], [51, 266], [42, 266], [40, 260], [0, 260]], { ...GREY, sides: 18 });
      m.group({ s: [-1, 1, 1] }, () => disc(m, p, [[54, -208], [48, -205]], { ...GREY, sides: 18 }));
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        spot(m, [p[0] + 30 * Math.cos(a), p[1] + 30 * Math.sin(a)], 261, 5.6, HOLE, 7);
      }
    });
  }
  part(`sprocket_${side}`, () => {
    const teeth = [];
    for (let i = 0; i < R.TEETH; i++) {
      for (const [da, r] of [[-0.155, 49], [-0.085, 60], [0.085, 60], [0.155, 49]]) {
        const a = R.TOOTH_PHASE + (i * 2 * Math.PI) / R.TEETH + da;
        teeth.push([sprocket[0] + r * Math.cos(a), sprocket[1] + r * Math.sin(a)]);
      }
    }
    plate(m, teeth, 226, 251, { ...GREY, bevel: 0, back: true });
    disc(m, sprocket, [[42, 250], [40, 256], [28, 256]], { ...DARK, sides: 16, capTop: false });
    disc(m, sprocket, [[29, 255], [28, 263], [18, 263], [17, 268]], { ...MID, sides: 14 });
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      spot(m, [sprocket[0] + 22.5 * Math.cos(a), sprocket[1] + 22.5 * Math.sin(a)], 263.8, 2.4, HOLE, 5);
    }
  });
  R.ROLLERS.forEach((p, i) => {
    part(`roller${i + 1}_${side}`, () => {
      const r = R.ROLLER_R;
      disc(m, p, [[r, 210], [r, MIDX - LUG], [12, MIDX - LUG], [12, MIDX + LUG], [r, MIDX + LUG], [r, 264], [r - 7, 266], [r - 8, 262], [9, 262], [7, 269]], { ...paint('#6a6d74'), sides: 12, capBottom: true });
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        spot(m, [p[0] + 13.5 * Math.cos(a), p[1] + 13.5 * Math.sin(a)], 263, 2.4, MID, 5);
      }
    });
  });

  // The belt: one pad per link with a raised chevron outside and a guide lug inside.
  const zig = [[-51, -7], [-29, -7], [-15, 6], [15, 6], [29, -7], [51, -7]];
  for (let i = 0; i < R.LINKS; i++) {
    part(`track_${side}`, () => {
      const { p, a } = R.beltAt(i * R.PITCH);
      // x across, y along the belt, z towards the inside of the loop.
      m.group({ at: [MIDX, ...p], rx: (a * 180) / Math.PI }, () => {
        const half = R.PITCH / 2 - 1.1;
        m.box(103, half * 2, 7, { ...RUBBER, at: [0, 0, -4], g: 0.6 });
        for (const h of [-3, 2]) m.poly([[-50, half - 2, h], [50, half - 2, h], [50, half + 4.2, h], [-50, half + 4.2, h]][h < 0 ? 'reverse' : 'slice'](), { ...RUBBER, tint: '#6d6b64', g: 0.4 });
        m.box(12, 13, 13, { ...RUBBER, at: [0, 0, 2], g: 0.6, open: 'b' });
        for (let k = 0; k < zig.length - 1; k++) {
          const [xa, ya] = zig[k], [xb, yb] = zig[k + 1], w = 6, t = 4, lo = -4, hi = -10.5;
          const A = (o, h) => [xa, ya + o, h], B = (o, h) => [xb, yb + o, h];
          m.quad(A(t, hi), B(t, hi), B(-t, hi), A(-t, hi), { ...RUBBER, g: 1 });
          m.quad(A(-w, lo), A(-t, hi), B(-t, hi), B(-w, lo), { ...RUBBER, g: 0.7 });
          m.quad(B(w, lo), B(t, hi), A(t, hi), A(w, lo), { ...RUBBER, g: 0.7 });
          if (k === 0) m.quad(A(-w, lo), A(w, lo), A(t, hi), A(-t, hi), { ...RUBBER, g: 0.7 });
          if (k === zig.length - 2) m.quad(B(w, lo), B(-w, lo), B(-t, hi), B(t, hi), { ...RUBBER, g: 0.7 });
        }
      });
    }, { link: i });
  }
}

function robot() {
  const m = new Mesh();
  const part = (bone, fn, extra) => {
    const from = m.polys.length;
    m.group({ s: WORK }, fn);
    for (let i = from; i < m.polys.length; i++) Object.assign(m.polys[i], { bone }, extra);
  };
  part('body', () => bodyParts(m));
  part('eyes', () => eyes(m), { material: 'robot-eyes' });
  boosters(m, part);
  antenna(m, part);
  jumper(m, part);
  for (const [side, k] of [['L', 1], ['R', -1]]) {
    const sided = (bone, fn, extra) => part(bone, () => m.group({ s: [k, 1, 1] }, fn), extra);
    leg(m, sided, side);
    bogie(m, sided, side);
  }
  return m;
}

export const models = [
  {
    id: 'robot',
    title: 'Jumping robot',
    category: 'robots',
    replaces: [],
    footprint: null,
    order: 10,
    notes: 'A tracked robot from a four-view reference sheet, person-tall and as wide as a car. Every link of its tracks runs, the wheels, legs and shocks are real linkages, and a sprung two-stage piston under the body throws it into the air. Two clips, ride (a loop) and jump, and a live controller that drives, turns, brakes, jumps and fires its four boosters on the move.',
    ground: false,
    cull: 'parts',
    scale: WIDTH / ((R.TRACK_X[1]) * 2 * WORK),
    drive: 'models/robots/_drive.js',
    rig: { bones: R.BONES, clips: R.CLIPS, unit: WORK, pitch: R.PITCH, linkShift: R.linkShift },
    peekViews: [['hero', 38, 22], ['front', 0, 4], ['side', 90, 4], ['rear', 200, 18]],
    build: robot,
  },
];
