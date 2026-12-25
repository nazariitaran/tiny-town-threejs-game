import { Mesh } from 'kit/mesh.js';
import { tube } from 'models/trees/_lib.js';
import { blade, cup, rad } from 'models/plants/_lib.js';

const GROUND = 0.02;
const LEAF = '#b4d0b0';

// The three flower forms: a classic egg-shaped cup, a lily-flowered star and a full double bloom.
const FORMS = {
  cup: (m, at, c, tint, lean, rz) => {
    cup(m, [[0.0014, 0], [0.004, 0.0042], [0.0027, 0.0096]], { c, tint, at, lean, rz, tip: [0.0003, 0.0012], g: [0.25, 1] });
  },
  lily: (m, at, c, tint, lean, rz) => {
    cup(m, [[0.0013, 0], [0.0031, 0.004], [0.0028, 0.0084]], { c, tint, at, lean, rz, tip: [0.0026, 0.003], g: [0.25, 1] });
  },
  full: (m, at, c, tint, lean, rz) => {
    cup(m, [[0.0015, 0], [0.0046, 0.0032], [0.005, 0.0072]], { c, tint, at, lean, rz, sides: 5, tip: [0.0006, 0.0008], g: [0.1, 0.8] });
    cup(m, [[0.0036, 0.0048], [0.0018, 0.0098]], { c, tint, at, lean, rz: rz + 36, sides: 5, g: [0.5, 1] });
  },
};

/** One tulip: [x, y, height above the ground, lean bearing in degrees, flower swatch, tint]. */
function tulip(m, form, [x, y, h, dir, c, tint], i) {
  const d = [Math.cos(rad(dir)), Math.sin(rad(dir))];
  const head = 0.0095, top = GROUND + h - head;
  const neck = [x + d[0] * h * 0.1, y + d[1] * h * 0.1, top];
  tube(m, [[x, y, 0.01], neck], [0.0013, 0.0011], { sides: 3, c: 'stem', cap: false });
  FORMS[form](m, [neck[0], neck[1], neck[2] - 0.0006], c, tint, [d[0] * 0.0012, d[1] * 0.0012], i * 40);
  // Two broad folded leaves from the foot, either side of the stem.
  [dir + 75 + i * 25, dir - 100 + i * 25].forEach((a, k) => {
    const e = [Math.cos(rad(a)), Math.sin(rad(a))];
    const reach = h * (k ? 0.3 : 0.22), rise = GROUND + h * (k ? 0.52 : 0.66);
    blade(m, [[x, y, 0.012], [x + e[0] * reach * 0.35, y + e[1] * reach * 0.35, rise * 0.62], [x + e[0] * reach, y + e[1] * reach, rise]], [0.0024, 0.0038, 0], { c: 'wallSage', tint: LEAF, g: [0.1, 1], fold: 0.5 });
  });
}

const tulips = (form, list) => () => {
  const m = new Mesh();
  list.forEach((t, i) => tulip(m, form, t, i));
  return m;
};

const NOTE = 'at true size (about 45 cm tall), each on a slender stem with two folded grey-green leaves.';

export const models = [
  {
    id: 'tulips-a',
    title: 'Tulips: red and yellow',
    category: 'plants',
    replaces: ['tulips-a'],
    footprint: [1, 1],
    order: 20,
    notes: `Three classic cup tulips, two red and one yellow, ${NOTE}`,
    build: tulips('cup', [[-0.02, -0.008, 0.057, 200, 'flowerRed', '#f0d8d4'], [0.021, -0.014, 0.05, -20, 'flowerYellow', '#fff4d8'], [0.002, 0.022, 0.054, 80, 'flowerRed', '#e8c8c4']]),
  },
  {
    id: 'tulips-b',
    title: 'Tulips: pink and white',
    category: 'plants',
    replaces: ['tulips-b'],
    footprint: [1, 1],
    order: 21,
    notes: `Three lily-flowered tulips with pointed, flared petals, two pink and one white, ${NOTE}`,
    build: tulips('lily', [[-0.018, 0.014, 0.056, 140, 'flowerPink', '#fbe6ea'], [0.022, 0.008, 0.051, 30, 'flowerWhite', '#fbf6ea'], [-0.002, -0.023, 0.058, 260, 'flowerPink', '#f2d2da']]),
  },
  {
    id: 'tulips-c',
    title: 'Tulips: purple and orange',
    category: 'plants',
    replaces: ['tulips-c'],
    footprint: [1, 1],
    order: 22,
    notes: `Three double tulips, an open bowl of petals around a closed heart, two purple and one orange, ${NOTE}`,
    build: tulips('full', [[0.019, 0.013, 0.054, 40, 'flowerPurple', '#e6d8ee'], [-0.022, 0.004, 0.057, 170, 'flowerOrange', '#fbe4cc'], [0.0, -0.023, 0.05, 280, 'flowerPurple', '#d8c6e6']]),
  },
];
