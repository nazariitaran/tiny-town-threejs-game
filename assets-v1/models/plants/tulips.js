import { Mesh } from 'kit/mesh.js';
import { limb, blade, cup } from 'models/plants/_lib.js';

const rad = (d) => (d * Math.PI) / 180;

// The three flower shapes: a classic egg-shaped cup, a lily-flowered star and a full double bloom.
const SHAPES = {
  cup: (m, at, c, lean, rz) => cup(m, [[0, 0], [0.027, 0.02], [0.021, 0.046]], { c, at, lean, rz, tip: [0.001, 0.012] }),
  lily: (m, at, c, lean, rz) => cup(m, [[0, 0], [0.019, 0.022], [0.018, 0.042]], { c, at, lean, rz, tip: [0.017, 0.02] }),
  full: (m, at, c, lean, rz) => {
    cup(m, [[0, 0], [0.031, 0.016], [0.035, 0.036]], { c, at, lean, rz, sides: 5, g: [0, 0.75] });
    cup(m, [[0, 0.008], [0.022, 0.03], [0.012, 0.054]], { c, at, lean, rz: rz + 36, sides: 5, g: [0.55, 1] });
  },
};

/** One tulip: [x, y, height, lean bearing in degrees, flower swatch]. */
function tulip(m, shape, [x, y, h, dir, c], i) {
  const d = [Math.cos(rad(dir)), Math.sin(rad(dir))];
  const head = 0.055;
  const top = [x + d[0] * h * 0.1, y + d[1] * h * 0.1, h - head];
  limb(m, [[x, y, 0], top], [0.0075, 0.006], { c: 'stem', sides: 3, phase: i * 0.3 });
  SHAPES[shape](m, [top[0], top[1], top[2] - 0.004], c, [d[0] * 0.006, d[1] * 0.006], i * 40);
  // Two strap leaves from the foot, either side of the stem.
  [dir + 70 + i * 25, dir - 95 + i * 25].forEach((a, k) => {
    const e = [Math.cos(rad(a)), Math.sin(rad(a))];
    const reach = h * (k ? 0.34 : 0.28), rise = h * (k ? 0.5 : 0.62);
    blade(m, [[x, y, 0], [x + e[0] * reach * 0.4, y + e[1] * reach * 0.4, rise * 0.62], [x + e[0] * reach, y + e[1] * reach, rise]], [0.011, 0.017, 0], { c: 'stem', g: [0.2, 1], fold: 0.5 });
  });
}

function tulips(shape, list) {
  return () => {
    const m = new Mesh();
    list.forEach((t, i) => tulip(m, shape, t, i));
    return m;
  };
}

export const models = [
  {
    id: 'tulips-a',
    title: 'Tulips: red and yellow',
    category: 'plants',
    replaces: ['tulips-a'],
    footprint: [1, 1],
    order: 20,
    notes: 'Three classic cup tulips, two red and one yellow, each on a stem with two folded strap leaves.',
    build: tulips('cup', [[-0.07, -0.03, 0.2, 200, 'flowerRed'], [0.07, -0.05, 0.175, -20, 'flowerYellow'], [0.01, 0.08, 0.19, 80, 'flowerRed']]),
  },
  {
    id: 'tulips-b',
    title: 'Tulips: pink and white',
    category: 'plants',
    replaces: ['tulips-b'],
    footprint: [1, 1],
    order: 21,
    notes: 'Three lily-flowered tulips with pointed, flared petals, two pink and one white.',
    build: tulips('lily', [[-0.06, 0.05, 0.195, 140, 'flowerPink'], [0.075, 0.03, 0.18, 30, 'flowerWhite'], [-0.005, -0.08, 0.2, 260, 'flowerPink']]),
  },
  {
    id: 'tulips-c',
    title: 'Tulips: purple and orange',
    category: 'plants',
    replaces: ['tulips-c'],
    footprint: [1, 1],
    order: 22,
    notes: 'Three double tulips, an open bowl of petals around a closed heart, two purple and one orange.',
    build: tulips('full', [[0.065, 0.045, 0.19, 40, 'flowerPurple'], [-0.075, 0.015, 0.2, 170, 'flowerOrange'], [0.0, -0.08, 0.175, 280, 'flowerPurple']]),
  },
];
