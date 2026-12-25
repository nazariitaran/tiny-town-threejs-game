// The candidates for the plot's bare ground: names, colours and how each one's textures are painted. Pure data, seeded,
// no three.js. A broad texture (16 m across) is what the build camera sees; a fine one (`span` metres) keeps it sharp from the
// robot's height. Both hold height, brightness and a blend between the option's two tints.

const N = 512;

// ---- noise, as in kit/textures.mjs -----------------------------------------------------------
const h32 = (x, y, s) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const mod = (a, n) => ((a % n) + n) % n;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);

function perlin(x, y, p, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const g = (ix, iy, dx, dy) => {
    const a = h32(mod(ix, p), mod(iy, p), seed) * Math.PI * 2;
    return Math.cos(a) * dx + Math.sin(a) * dy;
  };
  const u = fade(fx), v = fade(fy);
  return lerp(lerp(g(x0, y0, fx, fy), g(x0 + 1, y0, fx - 1, fy), u), lerp(g(x0, y0 + 1, fx, fy - 1), g(x0 + 1, y0 + 1, fx - 1, fy - 1), u), v) * 1.41;
}
/** Seamless fractal noise, about −1..1; `f` = cells across the tile at the first octave. */
function fbm(u, v, f, octaves, seed) {
  let sum = 0, a = 1, norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += a * perlin(u * f * 2 ** o, v * f * 2 ** o, f * 2 ** o, seed + o * 17);
    norm += a;
    a *= 0.5;
  }
  return sum / norm;
}

export function randomFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- a texture being painted; everything wraps round its edges -------------------------------
class Sheet {
  constructor(seed) {
    this.h = new Float32Array(N * N);
    this.l = new Float32Array(N * N);
    this.t = new Float32Array(N * N);
    this.random = randomFrom(seed);
  }
  /** fn(u, v) → [height, brightness, blend] */
  fill(fn) {
    for (let j = 0, k = 0; j < N; j++) {
      for (let i = 0; i < N; i++, k++) [this.h[k], this.l[k], this.t[k]] = fn((i + 0.5) / N, (j + 0.5) / N);
    }
  }
  at(x, y) {
    return (Math.floor(y) & (N - 1)) * N + (Math.floor(x) & (N - 1));
  }
  /** A stone of radius r pixels: it shows where it is the highest thing. `angular` 0 is a pebble, 1 a chip. */
  stone(x, y, { r, long = 1.3, base, high, l, t, angular = 0.2 }) {
    const { random } = this, turn = random() * Math.PI, c = Math.cos(turn), s = Math.sin(turn), p1 = random() * 6.3, p2 = random() * 6.3;
    const a = r * Math.sqrt(long), b = r / Math.sqrt(long), reach = Math.ceil(a * 1.3) + 1, tilt = (random() - 0.5) * angular, seed = Math.floor(random() * 1e6);
    for (let j = Math.floor(y) - reach; j <= y + reach; j++) {
      for (let i = Math.floor(x) - reach; i <= x + reach; i++) {
        const dx = i + 0.5 - x, dy = j + 0.5 - y, px = (dx * c + dy * s) / a, py = (dy * c - dx * s) / b;
        const angle = Math.atan2(py, px), out = Math.hypot(px, py) / (1 + angular * (0.2 * Math.cos(3 * angle + p1) + 0.13 * Math.cos(5 * angle + p2)));
        if (out >= 1) continue;
        const dome = Math.sqrt(1 - out ** (2.2 + 2.5 * angular)) + tilt * px, z = base + high * dome, k = this.at(i, j);
        if (z <= this.h[k]) continue;
        this.h[k] = z;
        this.l[k] = l * (0.97 + 0.06 * h32(i, j, seed)) * (0.82 + 0.18 * smooth(0, 0.6, dome));
        this.t[k] = t;
      }
    }
  }
  /** A blade or stalk lying on the ground, `long` pixels, tapering to its tip. */
  stalk(x, y, { long, wide, base, high, l, t, turn = this.random() * 2 * Math.PI }) {
    const bend = (this.random() - 0.5) * 1.1, steps = Math.ceil(long * 1.6);
    let angle = turn;
    for (let n = 0; n <= steps; n++) {
      const along = n / steps, w = Math.max(0.55, wide * (1 - along * 0.75)), z = base + high * Math.sin(Math.PI * (0.15 + 0.75 * along));
      for (let q = -Math.ceil(w); q <= Math.ceil(w); q++) {
        const over = Math.abs(q) / (w + 0.45);
        if (over >= 1) continue;
        const k = this.at(x - Math.sin(angle) * q, y + Math.cos(angle) * q), top = z + 0.05 * (1 - over * over);
        if (top <= this.h[k]) continue;
        this.h[k] = top;
        this.l[k] = l * (0.72 + 0.4 * along) * (1 - 0.22 * over);
        this.t[k] = t;
      }
      x += (Math.cos(angle) * long) / steps;
      y += (Math.sin(angle) * long) / steps;
      angle += bend / steps;
    }
  }
  /** Darkens what lies lower than its surroundings within `r` pixels. */
  shade(r, strength) {
    const blur = (from, step, line) => {
      const to = new Float32Array(N * N);
      for (let a = 0; a < N; a++) {
        let sum = 0;
        for (let b = -r; b <= r; b++) sum += from[a * line + (b & (N - 1)) * step];
        for (let b = 0; b < N; b++) {
          to[a * line + b * step] = sum / (2 * r + 1);
          sum += from[a * line + ((b + r + 1) & (N - 1)) * step] - from[a * line + ((b - r) & (N - 1)) * step];
        }
      }
      return to;
    };
    const around = blur(blur(this.h, 1, N), N, 1);
    for (let k = 0; k < N * N; k++) this.l[k] *= 1 - clamp((around[k] - this.h[k]) * strength, 0, 0.62);
  }
}

// ---- the options -----------------------------------------------------------------------------
/** `count` things over the sheet: draw(x, y, random). */
const strew = (sheet, count, draw) => {
  for (let i = 0; i < count; i++) draw(sheet.random() * N, sheet.random() * N, sheet.random, i / count);
};

const gravel = {
  broad(s) {
    s.fill((u, v) => [0, 0.86 + 0.09 * fbm(u, v, 9, 3, 11), clamp(0.5 + 0.5 * fbm(u, v, 7, 3, 12))]);
    const mottle = s.l.slice(), hue = s.t.slice();
    strew(s, 52000, (x, y, r) => s.stone(x, y, { r: 0.8 + 0.9 * r() ** 3, base: r() * 0.5, high: 0.4, l: mottle[s.at(x, y)] * (0.72 + 0.62 * r()), t: clamp(hue[s.at(x, y)] + (r() - 0.5) * 0.9) }));
  },
  fine(s) {
    s.fill((u, v) => [0, 0.5 + 0.1 * fbm(u, v, 60, 2, 21), 0.4]);
    strew(s, 9000, (x, y, r) => s.stone(x, y, { r: 1.4 + 1.6 * r(), base: 0.1 * r(), high: 0.12, l: 0.62 + 0.4 * r(), t: r() }));
    strew(s, 5200, (x, y, r) => {
      const size = 3 + 5.5 * r() ** 2.4, kind = r();
      s.stone(x, y, { r: size, long: 1 + 0.7 * r(), base: 0.12 + 0.22 * r(), high: 0.05 + size * 0.045, l: kind > 0.95 ? 1.42 : kind < 0.08 ? 0.62 : 0.8 + 0.38 * r(), t: r() < 0.5 ? 0.25 * r() : 0.6 + 0.4 * r(), angular: 0.15 + 0.3 * r() });
    });
    s.shade(5, 1.9);
  },
};

const earth = {
  broad(s) {
    s.fill((u, v) => {
      const soft = fbm(u, v, 8, 4, 31), crumb = fbm(u, v, 90, 3, 32), damp = smooth(0.05, 0.55, fbm(u, v, 11, 3, 33));
      return [0.3 + 0.1 * crumb + 0.1 * soft, 0.98 + 0.07 * soft + 0.14 * crumb - 0.05 * damp, clamp(0.45 + 0.45 * soft + 0.25 * crumb - 0.12 * damp)];
    });
    strew(s, 2600, (x, y, r) => s.stone(x, y, { r: 0.7 + 1.1 * r() ** 3, base: 0.3, high: 0.35, l: 0.95 + 0.4 * r(), t: 0.6 + 0.4 * r() }));
  },
  fine(s) {
    s.fill((u, v) => {
      const lump = fbm(u, v, 9, 4, 41), grit = fbm(u, v, 110, 2, 42), crack = Math.abs(fbm(u, v, 7, 4, 43)), split = (1 - smooth(0.004, 0.02, crack)) * smooth(0.05, 0.3, fbm(u, v, 5, 2, 44));
      return [0.4 + 0.16 * lump + 0.06 * grit - 0.12 * split, (0.96 + 0.13 * lump + 0.12 * grit) * (1 - 0.3 * split), clamp(0.42 + 0.5 * lump + 0.2 * grit)];
    });
    const ground = s.h.slice();
    strew(s, 9000, (x, y, r) => s.stone(x, y, { r: 0.8 + 1.7 * r() ** 2, base: ground[s.at(x, y)] - 0.02, high: 0.07, l: 0.82 + 0.38 * r(), t: 0.2 + 0.5 * r(), angular: 0.6 }));
    strew(s, 330, (x, y, r) => {
      const size = 2.4 + 6 * r() ** 2.5;
      s.stone(x, y, { r: size, base: ground[s.at(x, y)] - 0.03, high: 0.08 + size * 0.02, l: 0.95 + 0.35 * r(), t: 0.7 + 0.3 * r(), angular: 0.5 });
    });
    s.shade(4, 2.4);
  },
};

/** Where the dry grass of the rough ground stands, 0..1. */
const tufts = (u, v, f, seed, soft = 0) => smooth(-0.14 - soft, 0.3 + soft, fbm(u, v, f, 4, seed));
const rough = {
  broad(s) {
    s.fill((u, v) => {
      const soft = fbm(u, v, 9, 3, 51), crumb = fbm(u, v, 90, 3, 52);
      return [0.2 + 0.08 * crumb, 0.86 + 0.08 * soft + 0.13 * crumb, 0.12 + 0.1 * soft];
    });
    strew(s, 26000, (x, y, r) => {
      const grown = tufts(x / N, y / N, 12, 53, 0.4);
      if (r() > 0.06 + 0.94 * grown) return;
      s.stalk(x, y, { long: 3 + 6 * r(), wide: 0.5, base: 0.3 + 0.3 * r(), high: 0.3, l: 0.92 + 0.42 * r(), t: 0.6 + 0.4 * r() });
    });
  },
  fine(s) {
    s.fill((u, v) => {
      const lump = fbm(u, v, 8, 4, 61), grit = fbm(u, v, 110, 2, 62);
      return [0.3 + 0.14 * lump + 0.06 * grit, 0.74 + 0.1 * lump + 0.12 * grit, 0.08 + 0.1 * lump];
    });
    const ground = s.h.slice();
    strew(s, 5000, (x, y, r) => s.stone(x, y, { r: 0.8 + 2.4 * r() ** 3, base: ground[s.at(x, y)] - 0.02, high: 0.07, l: 0.72 + 0.35 * r(), t: 0.3 * r(), angular: 0.6 }));
    strew(s, 5200, (x, y, r, order) => {
      if (r() > 0.1 + 0.9 * tufts(x / N, y / N, 5, 63)) return;
      s.stalk(x, y, { long: 14 + 26 * r(), wide: 0.8 + 0.7 * r(), base: 0.42 + 0.4 * order, high: 0.12, l: 0.74 + 0.6 * r(), t: 0.55 + 0.45 * r() });
    });
    s.shade(5, 1.5);
  },
};

const straw = {
  broad(s) {
    s.fill((u, v) => {
      const soft = fbm(u, v, 10, 3, 71), blade = fbm(u, v, 150, 2, 72);
      return [0.2, 0.8 + 0.07 * soft + 0.1 * blade, clamp(0.4 + 0.7 * soft)];
    });
    const mottle = s.l.slice(), hue = s.t.slice();
    strew(s, 30000, (x, y, r) => s.stalk(x, y, { long: 3 + 6 * r(), wide: 0.5, base: 0.2 + 0.4 * r(), high: 0.3, l: mottle[s.at(x, y)] * (0.86 + 0.6 * r()), t: clamp(hue[s.at(x, y)] + (r() - 0.5) * 0.6) }));
  },
  fine(s) {
    s.fill((u, v) => [0, 0.4 + 0.06 * fbm(u, v, 40, 2, 81), 0.3]);
    strew(s, 10000, (x, y, r, order) => s.stalk(x, y, { long: 14 + 28 * r(), wide: 0.8 + 0.8 * r(), base: 0.08 + 0.75 * order, high: 0.1, l: (0.62 + 0.5 * order) * (0.8 + 0.42 * r()), t: r() < 0.16 ? 0.15 * r() : 0.4 + 0.6 * r() }));
    s.shade(5, 1.3);
  },
};

const limestone = {
  broad(s) {
    s.fill((u, v) => {
      const soft = fbm(u, v, 9, 3, 91), grain = fbm(u, v, 128, 2, 92);
      return [0.3 + 0.12 * grain, 0.97 + 0.055 * soft + 0.07 * grain, clamp(0.5 + 0.6 * soft)];
    });
    strew(s, 15000, (x, y, r) => s.stone(x, y, { r: 0.7 + 0.8 * r() ** 3, base: 0.25, high: 0.3, l: 0.82 + 0.33 * r(), t: r() }));
  },
  fine(s) {
    s.fill((u, v) => {
      const lump = fbm(u, v, 8, 4, 101), grit = fbm(u, v, 128, 2, 102);
      return [0.35 + 0.07 * lump + 0.05 * grit, 0.95 + 0.06 * lump + 0.09 * grit, clamp(0.5 + 0.5 * lump)];
    });
    const ground = s.h.slice();
    strew(s, 12000, (x, y, r) => s.stone(x, y, { r: 0.8 + 1.5 * r(), base: ground[s.at(x, y)] - 0.05, high: 0.09, l: 0.84 + 0.3 * r(), t: r(), angular: 0.9 }));
    strew(s, 2100, (x, y, r) => {
      const size = 2.2 + 5 * r() ** 2.2;
      s.stone(x, y, { r: size, base: ground[s.at(x, y)] - 0.05, high: 0.08 + size * 0.014, l: 0.86 + 0.3 * r(), t: r(), angular: 1 });
    });
    s.shade(4, 2);
  },
};

/**
 * `colour`: the average, sRGB; `tints`: what brightness is multiplied by at blend 0 and 1, linear; `patch`: how strong the large
 * patches are; `relief`: of the broad and the fine texture; `span`: metres one repeat of the fine one covers; `blades`: grass the robot meets on it, its colour and how thick it grows.
 */
export const OPTIONS = [
  {
    id: 'now', name: 'Old field', line: 'What the plot was before: mown grass a shade lighter than the painted lawn and the meadow outside.',
    colour: '#84a95c', blades: { colour: '#84a95c', density: 1 },
  },
  {
    id: 'gravel', name: 'Fine gravel', line: 'Small rounded pebbles in mixed warm and cool greys, loose underfoot.',
    colour: '#aa9f84', tints: [[1.06, 0.98, 0.84], [0.97, 1.0, 1.04]], patch: 0.7, relief: [0.5, 1.5], span: 1.35, paint: gravel, seed: 1001,
  },
  {
    id: 'earth', name: 'Packed earth', line: 'The one in the game: dry bare soil, trodden firm, with a few stones in it.',
    colour: '#a38f6f', tints: [[0.98, 0.95, 0.9], [1.02, 1.04, 1.08]], patch: 1.3, relief: [0.5, 1.3], span: 2, paint: earth, seed: 1002,
  },
  {
    id: 'rough', name: 'Rough ground', line: 'Bare earth with thin dry grass growing back over it in patches.',
    colour: '#a89a72', tints: [[1.0, 0.86, 0.72], [1.06, 1.0, 0.76]], patch: 1.2, relief: [0.5, 1.2], span: 2, paint: rough, seed: 1003,
    blades: { colour: '#b3a472', density: 0.3 },
  },
  {
    id: 'straw', name: 'Dry meadow', line: 'Sun-bleached grass at the end of summer, straw with a trace of olive.',
    colour: '#b3a673', tints: [[0.92, 1.01, 0.84], [1.05, 1.0, 0.94]], patch: 0.9, relief: [0.5, 1.0], span: 2, paint: straw, seed: 1004,
    blades: { colour: '#b9aa72', density: 1 },
  },
  {
    id: 'limestone', name: 'Crushed limestone', line: 'Pale stone chips rolled into their own dust, like a park path.',
    colour: '#c3bda6', tints: [[1.03, 0.99, 0.9], [0.98, 1.0, 1.04]], patch: 1, relief: [0.4, 1.0], span: 1.7, paint: limestone, seed: 1005,
  },
];

// ---- to pixels -------------------------------------------------------------------------------
const toSrgb = (x) => (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055);
const byte = (x) => Math.round(clamp(x) * 255);

function slopes(sheet, strength) {
  const out = new Float32Array(N * N * 3), { h } = sheet;
  for (let j = 0, k = 0; j < N; j++) {
    for (let i = 0; i < N; i++, k++) {
      const x = -(h[sheet.at(i + 1, j)] - h[sheet.at(i - 1, j)]) * strength, y = -(h[sheet.at(i, j + 1)] - h[sheet.at(i, j - 1)]) * strength, l = Math.hypot(x, y, 1);
      out.set([x / l, y / l, 1 / l], k * 3);
    }
  }
  return out;
}

/** An option's texture data: the broad colour (sRGB) and normals, and the fine sheet with normal x, y, brightness and blend in its four channels. */
export function paintOption({ paint, tints, seed }) {
  const tinted = (sheet, k, c) => sheet.l[k] * lerp(tints[0][c], tints[1][c], sheet.t[k]);
  const average = (sheet) => [0, 1, 2].map((c) => {
    let sum = 0;
    for (let k = 0; k < N * N; k++) sum += tinted(sheet, k, c);
    return sum / (N * N);
  });
  const broad = new Sheet(seed), fine = new Sheet(seed + 500);
  paint.broad(broad);
  paint.fine(fine);
  const colour = new Uint8Array(N * N * 4), normal = new Uint8Array(N * N * 4), close = new Uint8Array(N * N * 4);
  const mean = average(broad), fineMean = average(fine), across = slopes(broad, 2.2), near = slopes(fine, 6);
  for (let k = 0; k < N * N; k++) {
    // Around half grey, so that twice the average still fits.
    colour.set([0, 1, 2].map((c) => byte(toSrgb((0.45 * tinted(broad, k, c)) / mean[c]))), k * 4);
    colour[k * 4 + 3] = 255;
    normal.set([0, 1, 2].map((c) => byte(across[k * 3 + c] * 0.5 + 0.5)), k * 4);
    normal[k * 4 + 3] = 255;
    close.set([byte(near[k * 3] * 0.5 + 0.5), byte(near[k * 3 + 1] * 0.5 + 0.5), byte(fine.l[k] / 2), byte(fine.t[k])], k * 4);
  }
  let bright = 0;
  for (let k = 0; k < N * N; k++) bright += fine.l[k] / (N * N);
  // `close` holds half the brightness; this is its average before that.
  return { size: N, colour, normal, close, closeMean: fineMean, closeBrightness: bright };
}
