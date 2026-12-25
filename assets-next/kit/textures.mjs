// Procedural PBR material library: every surface texture of the rebuilt town, generated from code
// (no photographs, no downloads), seamless in both directions.
//   out/tex/<name>_albedo.png   base colour (sRGB). Most are near-neutral "detail" maps: a model's tint colours them.
//   out/tex/<name>_normal.png   tangent-space normals (+Y up, OpenGL / glTF)
//   out/tex/<name>_orm.png      only where roughness varies (glTF ORM: G = roughness, B = metalness)
//   out/tex/<name>_emissive.png only for what glows at night
//   out/tex/<name>_close.png    only for bare ground, seen from the robot's height: normal x and y, and brightness (half is the average)
//   + .webp copies for the GLBs when cwebp is installed; kit/materials.gen.js: the table the kit reads.
// Run: node kit/textures.mjs [name ...]
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { OPTIONS, paintOption } from '../sheet/js/ground-options.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(here, '../out/tex');
const N = 512;

// ---- noise -------------------------------------------------------------------------------
const h32 = (x, y, s) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const mod = (a, n) => ((a % n) + n) % n;
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

/** Periodic gradient noise, −1..1. x, y in lattice cells; px, py = the period in cells. */
function perlin(x, y, px, py, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const g = (ix, iy, dx, dy) => {
    const a = h32(mod(ix, px), mod(iy, py), seed) * Math.PI * 2;
    return Math.cos(a) * dx + Math.sin(a) * dy;
  };
  const u = fade(fx), v = fade(fy);
  return lerp(lerp(g(x0, y0, fx, fy), g(x0 + 1, y0, fx - 1, fy), u), lerp(g(x0, y0 + 1, fx, fy - 1), g(x0 + 1, y0 + 1, fx - 1, fy - 1), u), v) * 1.41;
}
/** Seamless fractal noise over the unit tile, about −1..1. fu, fv = cells across the tile at the first octave. */
function fbm(u, v, fu, fv, oct, seed, gain = 0.5) {
  let s = 0, a = 1, norm = 0;
  for (let o = 0; o < oct; o++) {
    const k = 2 ** o;
    s += a * perlin(u * fu * k, v * fv * k, fu * k, fv * k, seed + o * 17);
    norm += a;
    a *= gain;
  }
  return s / norm;
}
/** Seamless cellular noise: distance to the nearest and second-nearest feature, and the nearest cell's id (0..1). */
function worley(u, v, cu, cv, seed, jitter = 0.9) {
  const x = u * cu, y = v * cv, ix = Math.floor(x), iy = Math.floor(y);
  let f1 = 9, f2 = 9, id = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = ix + dx, cy = iy + dy, mx = mod(cx, cu), my = mod(cy, cv);
      const px = cx + 0.5 + (h32(mx, my, seed) - 0.5) * jitter, py = cy + 0.5 + (h32(mx, my, seed + 7) - 0.5) * jitter;
      const d = Math.hypot(px - x, py - y);
      if (d < f1) {
        f2 = f1;
        f1 = d;
        id = h32(mx, my, seed + 13);
      } else if (d < f2) f2 = d;
    }
  }
  return { f1, f2, id };
}
/** A staggered grid of bricks / tiles: returns the cell's id, the position inside it (0..1) and the distance to its edge. */
function bond(u, v, cols, rows, seed, stagger = 0.5) {
  const r = Math.floor(v * rows), fy = v * rows - r;
  const bu = u * cols + (mod(r, 2) ? stagger : 0), c = Math.floor(bu), fx = bu - c;
  const aspect = rows / cols;
  const edge = Math.min(Math.min(fx, 1 - fx) * aspect, Math.min(fy, 1 - fy));
  return { fx, fy, edge, id: h32(mod(c, cols), r, seed), id2: h32(mod(c, cols), r, seed + 5), row: r };
}

// ---- materials ---------------------------------------------------------------------------
// Bricks carry their own colour (a tint cannot separate brick from mortar): lo..hi per brick, plus the mortar.
function brick(lo, hi, mortarTone, seed) {
  return {
    scale: 0.26, rough: 0.9, bump: 2.4,
    fn(u, v) {
      const b = bond(u, v, 4, 12, seed);
      const grit = fbm(u, v, 128, 128, 2, seed + 1), wear = fbm(u, v, 7, 7, 3, seed + 2);
      const m = smooth(0.035, 0.08, b.edge + 0.008 * fbm(u, v, 60, 60, 2, seed + 3));
      const burnt = b.id2 > 0.86 ? 0.72 : 1;
      const face = mix3(lo, hi, clamp(b.id + 0.25 * wear)).map((x) => x * burnt * (1 + 0.07 * grit));
      const mortar = mul3(mortarTone, 0.95 + 0.07 * grit);
      return { c: mix3(mortar, face, m), h: m * (0.72 + 0.14 * b.id + 0.1 * grit) + (1 - m) * 0.22 };
    },
  };
}

// fn(u, v) → { c: [r, g, b] sRGB 0..1, h: height 0..1, r?: roughness, e?: emissive [r, g, b] }. v points up.
// scale = world units covered by one repeat. Tintable materials are light and nearly neutral.
const MATERIALS = {
  plaster: {
    scale: 1.0, rough: 0.92, bump: 0.3,
    fn(u, v) {
      const grain = fbm(u, v, 180, 180, 2, 1), blot = fbm(u, v, 5, 5, 4, 2), streak = fbm(u, v, 26, 2, 3, 3);
      const k = 0.94 + 0.03 * blot + 0.015 * grain - 0.06 * smooth(0.3, 0.85, streak);
      return { c: [k, k * 0.995, k * 0.985], h: 0.5 + 0.22 * grain + 0.28 * blot };
    },
  },
  brick: brick([0.6, 0.29, 0.21], [0.76, 0.43, 0.32], [0.8, 0.77, 0.72], 11),
  brickBuff: brick([0.74, 0.6, 0.38], [0.88, 0.77, 0.56], [0.84, 0.81, 0.75], 12),
  brickDark: brick([0.33, 0.22, 0.19], [0.5, 0.33, 0.27], [0.62, 0.6, 0.57], 13),
  siding: {
    scale: 0.3, rough: 0.78, bump: 2.4,
    fn(u, v) {
      const rows = 8, fy = v * rows - Math.floor(v * rows), row = Math.floor(v * rows);
      const grain = fbm(u, v, 3, 140, 3, 7 + row), joint = Math.abs(mod(u * 2 + h32(row, 0, 9), 1) - 0.5);
      const lap = smooth(0.86, 1, fy), butt = joint < 0.004 ? 1 : 0;
      const k = 0.955 + 0.02 * grain - 0.3 * lap - 0.2 * butt;
      return { c: [k, k, k * 0.992], h: 0.25 + 0.7 * (1 - fy) + 0.04 * grain - 0.4 * butt };
    },
  },
  planks: {
    scale: 0.4, rough: 0.82, bump: 2.0,
    fn(u, v) {
      const rows = 6, fy = v * rows - Math.floor(v * rows), row = Math.floor(v * rows);
      const grain = fbm(u + h32(row, 3, 1), v, 4, 150, 4, 21), ring = Math.sin((fbm(u, v, 3, 20, 3, 22 + row) * 6 + v * rows) * 9);
      const gap = smooth(0.0, 0.07, Math.min(fy, 1 - fy));
      const val = 0.84 + 0.12 * h32(row, 1, 2);
      const k = val * (1 + 0.07 * grain + 0.025 * ring) * (0.45 + 0.55 * gap);
      return { c: [k, k * 0.965, k * 0.92], h: gap * (0.7 + 0.1 * grain) };
    },
  },
  rooftile: {
    scale: 0.26, rough: 0.86, bump: 2.6,
    fn(u, v) {
      const b = bond(u, v, 8, 9, 31);
      const barrel = Math.sin(Math.PI * b.fx), side = smooth(0.0, 0.1, Math.min(b.fx, 1 - b.fx));
      const shade = smooth(0.8, 1, b.fy), moss = smooth(0.15, 0.6, fbm(u, v, 6, 6, 3, 33));
      const val = (0.84 + 0.14 * b.id) * (1 - 0.3 * shade) * (0.76 + 0.24 * side) * (1 - 0.09 * moss);
      const grit = fbm(u, v, 110, 110, 2, 34);
      return { c: [val * (1 + 0.04 * grit), val * (0.97 + 0.03 * b.id2), val * (0.94 + 0.05 * b.id2)], h: 0.15 + 0.5 * (1 - b.fy) + 0.25 * barrel * side };
    },
  },
  slate: {
    scale: 0.3, rough: 0.7, bump: 1.8,
    fn(u, v) {
      const b = bond(u, v, 7, 12, 41);
      const edge = smooth(0.0, 0.045, Math.min(b.fx, 1 - b.fx) * 0.6), shade = smooth(0.84, 1, b.fy);
      const cleave = fbm(u, v, 30, 90, 3, 42);
      const val = (0.82 + 0.16 * b.id) * (1 - 0.3 * shade) * (0.78 + 0.22 * edge) * (1 + 0.05 * cleave);
      return { c: [val * (0.97 + 0.04 * b.id2), val, val * (1.02 - 0.03 * b.id2)], h: 0.2 + 0.55 * (1 - b.fy) * edge + 0.06 * cleave, r: 0.62 + 0.2 * b.id };
    },
  },
  stone: {
    scale: 0.42, rough: 0.9, bump: 2.6,
    fn(u, v) {
      const w = worley(u, v, 5, 7, 51, 0.8), ridge = w.f2 - w.f1;
      const m = smooth(0.03, 0.1, ridge), rough = fbm(u, v, 48, 48, 3, 52);
      const val = 0.72 + 0.24 * w.id;
      const hue = h32(Math.floor(w.id * 97), 2, 53);
      const block = [val * (1 + 0.05 * hue), val * 0.975, val * (0.93 - 0.04 * hue)].map((x) => x * (1 + 0.07 * rough));
      return { c: mix3([0.8, 0.79, 0.76], block, m), h: m * (0.7 + 0.2 * w.id + 0.12 * rough) + (1 - m) * 0.2 };
    },
  },
  concrete: {
    scale: 1.0, rough: 0.88, bump: 0.6,
    fn(u, v) {
      const blot = fbm(u, v, 4, 4, 5, 61), grain = fbm(u, v, 140, 140, 2, 62), w = worley(u, v, 46, 46, 63);
      const pit = 1 - smooth(0.05, 0.16, w.f1) * 1;
      const k = 0.9 + 0.045 * blot + 0.02 * grain - 0.1 * pit * (w.id > 0.6 ? 1 : 0);
      return { c: [k, k * 0.995, k * 0.985], h: 0.5 + 0.2 * grain + 0.2 * blot - 0.4 * pit * (w.id > 0.6 ? 1 : 0) };
    },
  },
  asphalt: {
    scale: 0.5, rough: 0.9, bump: 1.6,
    fn(u, v) {
      const w = worley(u, v, 70, 70, 71), w2 = worley(u, v, 30, 30, 72), patch = fbm(u, v, 3, 3, 4, 73);
      const stone = 1 - smooth(0.12, 0.4, w.f1), big = (1 - smooth(0.1, 0.32, w2.f1)) * (w2.id > 0.72 ? 1 : 0);
      const k = 0.8 + 0.05 * patch + 0.11 * stone * (w.id - 0.35) + 0.13 * big;
      return { c: [k, k, k * 1.01], h: 0.4 + 0.35 * stone * w.id + 0.25 * big, r: 0.92 - 0.12 * big };
    },
  },
  paving: {
    scale: 0.5, rough: 0.86, bump: 1.6,
    fn(u, v) {
      const b = bond(u, v, 4, 4, 81, 0.5);
      const joint = smooth(0.012, 0.035, b.edge), grain = fbm(u, v, 120, 120, 2, 82), blot = fbm(u, v, 9, 9, 3, 83);
      const val = (0.84 + 0.13 * b.id + 0.04 * blot) * (1 + 0.03 * grain);
      return { c: mix3([0.62, 0.6, 0.57], [val, val * 0.985, val * 0.955], joint), h: joint * (0.75 + 0.1 * b.id + 0.06 * grain) };
    },
  },
  // Rolled footway tarmac: finer than the road's, no chippings standing out.
  tarmac: {
    scale: 0.5, rough: 0.93, bump: 0.9,
    fn(u, v) {
      const w = worley(u, v, 110, 110, 321), stone = 1 - smooth(0.15, 0.45, w.f1), blot = fbm(u, v, 4, 4, 4, 322);
      const k = 0.86 + 0.03 * blot + 0.13 * stone * (w.id - 0.4);
      return { c: [k, k * 0.995, k * 0.985], h: 0.4 + 0.4 * stone * w.id };
    },
  },
  cobble: {
    scale: 0.3, rough: 0.82, bump: 3.0,
    fn(u, v) {
      const w = worley(u, v, 8, 8, 91, 0.55), dome = 1 - smooth(0, 0.62, w.f1), m = smooth(0.04, 0.16, w.f2 - w.f1);
      const val = (0.7 + 0.26 * w.id) * (0.8 + 0.2 * dome);
      return { c: mix3([0.55, 0.53, 0.5], [val, val * 0.985, val * 0.95], m), h: m * (0.3 + 0.7 * dome) };
    },
  },
  metal: {
    scale: 0.6, rough: 0.42, metal: 0.85, bump: 0.5,
    fn(u, v) {
      const brush = fbm(u, v, 3, 220, 3, 101), blot = fbm(u, v, 6, 6, 3, 102);
      const k = 0.93 + 0.03 * brush + 0.02 * blot;
      return { c: [k, k, k], h: 0.5 + 0.4 * brush, r: clamp(0.4 + 0.12 * blot + 0.06 * brush) };
    },
  },
  /** Enamel on machinery: a soft sheen with hairline scratches and a few chips. */
  paint: {
    scale: 0.5, rough: 0.46, metal: 0.1, bump: 0.5,
    fn(u, v) {
      const blot = fbm(u, v, 5, 5, 4, 401), grain = fbm(u, v, 90, 90, 2, 402);
      const w = worley(u, v, 7, 7, 403, 0.95), ragged = 0.05 * fbm(u, v, 48, 48, 2, 404);
      const chip = w.id > 0.72 ? 1 - smooth(0.05, 0.075, w.f1 + ragged) : 0;
      const line = Math.abs(fbm(u, v, 3, 9, 2, 405)), scratch = (1 - smooth(0.002, 0.007, line)) * smooth(0.3, 0.5, fbm(u, v, 6, 6, 2, 406));
      const k = (0.955 + 0.03 * blot + 0.012 * grain) * (1 - 0.5 * chip) * (1 - 0.16 * scratch);
      return { c: [k, k * 0.997, k * 0.99], h: 0.6 + 0.05 * grain - 0.35 * chip - 0.12 * scratch, r: clamp(0.44 + 0.1 * blot + 0.25 * chip + 0.12 * scratch) };
    },
  },
  seam: {
    scale: 0.5, rough: 0.5, metal: 0.6, bump: 2.6,
    fn(u, v) {
      const fx = u * 6 - Math.floor(u * 6), rib = 1 - smooth(0.0, 0.07, Math.abs(fx - 0.5) - 0.0), streak = fbm(u, v, 40, 2, 3, 111);
      const k = 0.93 + 0.03 * streak - 0.16 * smooth(0.05, 0.12, Math.abs(fx - 0.5)) * (1 - smooth(0.1, 0.16, Math.abs(fx - 0.5)));
      return { c: [k, k, k * 1.005], h: 0.3 + 0.7 * rib, r: 0.48 + 0.1 * streak };
    },
  },
  shingle: {
    scale: 0.3, rough: 0.92, bump: 1.6,
    fn(u, v) {
      const b = bond(u, v, 6, 14, 121);
      const shade = smooth(0.78, 1, b.fy), grit = fbm(u, v, 150, 150, 2, 122), gap = smooth(0, 0.02, Math.min(b.fx, 1 - b.fx) * 0.45);
      const val = (0.76 + 0.2 * b.id) * (1 - 0.3 * shade) * (0.8 + 0.2 * gap) * (1 + 0.09 * grit);
      return { c: [val, val, val], h: 0.25 + 0.5 * (1 - b.fy) + 0.1 * grit };
    },
  },
  leaves: {
    scale: 0.55, rough: 0.8, bump: 2.6,
    fn(u, v) {
      const a = worley(u, v, 12, 12, 131, 1), b = worley(u, v, 30, 30, 132, 1), light = fbm(u, v, 4, 4, 3, 133);
      const clump = 1 - smooth(0.05, 0.75, a.f1), leaf = 1 - smooth(0.1, 0.7, b.f1);
      const k = (0.46 + 0.4 * clump + 0.18 * leaf) * (1 + 0.12 * light);
      const hue = a.id;
      return { c: [k * (0.6 + 0.2 * hue), k * (0.93 + 0.06 * b.id), k * (0.36 + 0.1 * (1 - hue))], h: 0.55 * clump + 0.45 * leaf };
    },
  },
  grass: {
    scale: 2.0, rough: 0.95, bump: 1.2,
    fn(u, v) {
      const blade = fbm(u, v, 420, 170, 2, 141), tuft = fbm(u, v, 70, 70, 3, 142), patch = fbm(u, v, 13, 13, 3, 143), clover = worley(u, v, 26, 26, 144);
      const spot = (1 - smooth(0.1, 0.5, clover.f1)) * (clover.id > 0.8 ? 1 : 0);
      const k = 0.82 + 0.1 * blade + 0.06 * tuft + 0.035 * patch - 0.05 * spot;
      return { c: [k * (0.6 + 0.04 * patch), k * 0.9, k * (0.52 - 0.03 * patch)], h: 0.5 + 0.3 * blade + 0.2 * tuft };
    },
  },
  bark: {
    scale: 0.35, rough: 0.95, bump: 3.4,
    fn(u, v) {
      const warp = 0.35 * fbm(u, v, 4, 5, 2, 151);
      const furrow = 1 - Math.abs(perlin(u * 22 + warp * 3, v * 3, 22, 3, 152)), fine = fbm(u, v, 70, 18, 3, 153);
      const ridge = smooth(0.25, 0.85, furrow);
      const k = (0.26 + 0.34 * ridge) * (1 + 0.14 * fine);
      return { c: [k * 1.04, k * 0.84, k * 0.66], h: 0.75 * ridge + 0.15 * fine };
    },
  },
  fabric: {
    scale: 0.3, rough: 0.95, bump: 1.0,
    fn(u, v) {
      const weave = Math.sin(u * Math.PI * 2 * 70) * Math.sin(v * Math.PI * 2 * 70), fold = fbm(u, v, 4, 4, 3, 161);
      const k = 0.95 + 0.02 * weave + 0.025 * fold;
      return { c: [k, k, k], h: 0.5 + 0.3 * weave + 0.2 * fold };
    },
  },
  soil: {
    scale: 0.5, rough: 0.96, bump: 2.4,
    fn(u, v) {
      const w = worley(u, v, 36, 36, 171), clod = fbm(u, v, 14, 14, 4, 172), peb = (1 - smooth(0.12, 0.36, w.f1)) * (w.id > 0.7 ? 1 : 0);
      const k = 0.78 + 0.14 * clod + 0.18 * peb;
      return { c: [k, k * (0.93 + 0.05 * peb), k * (0.84 + 0.1 * peb)], h: 0.5 + 0.35 * clod + 0.3 * peb };
    },
  },
  gravel: {
    scale: 0.4, rough: 0.93, bump: 2.8,
    fn(u, v) {
      const w = worley(u, v, 34, 34, 181, 1), dome = 1 - smooth(0, 0.6, w.f1), m = smooth(0.02, 0.1, w.f2 - w.f1);
      const val = (0.7 + 0.28 * w.id) * (0.75 + 0.25 * dome);
      const hue = h32(Math.floor(w.id * 51), 1, 182);
      return { c: mul3([val * (1 + 0.05 * hue), val * 0.98, val * (0.95 - 0.04 * hue)], 0.55 + 0.45 * m), h: m * (0.3 + 0.7 * dome) };
    },
  },
  sand: {
    scale: 0.5, rough: 0.95, bump: 1.0,
    fn(u, v) {
      const grain = fbm(u, v, 160, 160, 2, 221), ripple = fbm(u, v, 5, 14, 3, 222), w = worley(u, v, 40, 40, 223);
      const peb = (1 - smooth(0.1, 0.3, w.f1)) * (w.id > 0.88 ? 1 : 0);
      const k = 0.9 + 0.04 * grain + 0.04 * ripple - 0.18 * peb;
      return { c: [k, k * 0.96, k * 0.86], h: 0.5 + 0.25 * grain + 0.25 * ripple + 0.3 * peb };
    },
  },
  pooltile: {
    scale: 0.4, rough: 0.25, bump: 1.4,
    fn(u, v) {
      const b = bond(u, v, 10, 10, 191, 0);
      const joint = smooth(0.02, 0.07, b.edge);
      const val = 0.9 + 0.08 * b.id;
      return { c: mix3([0.8, 0.82, 0.84], [val, val, val], joint), h: joint * 0.8, r: lerp(0.7, 0.2 + 0.1 * b.id, joint) };
    },
  },
  water: {
    scale: 0.9, rough: 0.07, bump: 0.9,
    fn(u, v) {
      const a = fbm(u, v, 5, 5, 4, 201), b = fbm(u + 0.37, v + 0.11, 9, 9, 3, 202);
      const k = 0.92 + 0.06 * a;
      return { c: [k * 0.93, k * 0.985, k], h: 0.5 + 0.3 * a + 0.2 * (1 - Math.abs(b)) };
    },
  },
  // Falling water: streaks with gaps between them. The game draws it moving, with a shader of its own
  // (src/render/movingWater.ts); this picture is for the model sheet.
  falls: {
    scale: 1, rough: 0.15, bump: 0, alpha: true, cutout: true,
    fn(u, v) {
      const k = 0.5 + 0.5 * fbm(u, v, 9, 2, 3, 221), fine = 0.5 + 0.5 * fbm(u, v, 30, 4, 2, 222);
      const c = 0.84 + 0.16 * fine;
      return { c: [c * 0.95, c * 0.99, c], h: 0.5, a: smooth(0.4, 0.56, 0.65 * k + 0.35 * fine) };
    },
  },
  // Plumage: rows of small overlapping feathers, tips towards −v, each with a pale fringe and a dark shaft.
  feathers: {
    scale: 0.06, rough: 0.8, bump: 0.5,
    fn(u, v) {
      const n = 6, rows = 8;
      let hit = null;
      for (let r = Math.floor(v * rows) + 2; r >= Math.floor(v * rows) - 1 && !hit; r--) {
        const x = u * n + (mod(r, 2) ? 0.5 : 0), i = Math.floor(x), dx = x - i - 0.5, dy = r + 0.35 - v * rows;
        const edge = Math.hypot(dx / 0.56, Math.max(0, dy) / 1.3);
        if (dy > -1.2 && edge < 1) hit = { dx, dy, edge, tone: h32(mod(i, n), mod(r, rows), 231) };
      }
      if (!hit) return { c: [0.6, 0.6, 0.6], h: 0.2 };
      const shaft = 1 - smooth(0.02, 0.07, Math.abs(hit.dx)), fringe = smooth(0.72, 0.92, hit.edge);
      const k = 0.74 + 0.1 * hit.tone - 0.14 * shaft + 0.2 * fringe - 0.1 * smooth(0.3, 0.7, hit.edge);
      return { c: [k, k, k], h: 0.75 - 0.35 * hit.edge };
    },
  },
  // Four cut-out foliage sprays in a 2 × 2 sheet (uv: {fit: n}): 0 broad leaves, 1 small hanging leaves,
  // 2 conifer needles, 3 a flowering shrub. Alpha-tested, so crowns get a real leafy outline.
  leafcard: {
    scale: 1, rough: 0.78, bump: 0, alpha: true, cutout: true, fit: [2, 2],
    fn(u, v) {
      const cell = (u < 0.5 ? 0 : 1) + (v < 0.5 ? 2 : 0);
      const x = (u % 0.5) * 2, y = (v % 0.5) * 2;
      let a = 0, c = [0.36, 0.56, 0.22];
      const leafAt = (bx, by, ang, len, wid, tone, k) => {
        const dx = x - bx, dy = y - by, ca = Math.cos(ang), sa = Math.sin(ang);
        const al = (dx * ca + dy * sa) / len, ac = (-dx * sa + dy * ca) / wid;
        if (al < 0 || al > 1) return;
        const half = Math.sin(Math.PI * al ** 0.75) ** 0.8;
        const d = Math.abs(ac) / Math.max(half, 1e-3);
        const cover = 1 - smooth(0.82, 1.0, d);
        if (cover <= a) return;
        a = cover;
        const rib = 1 + 0.22 * (1 - smooth(0, 0.16, Math.abs(ac))) ;
        const shade = (0.72 + 0.34 * al) * rib * (0.92 + 0.16 * (ac > 0 ? 1 : 0));
        c = mul3(tone, shade * (0.85 + 0.3 * k));
      };
      const R = (i, j) => h32(i, j, 300 + cell);
      if (cell === 0) {
        for (let i = 0; i < 26; i++) {
          const t = R(i, 1), ang = (R(i, 2) - 0.5) * 2.6 + Math.PI / 2 + (R(i, 6) < 0.5 ? -0.9 : 0.9) * R(i, 7);
          const bx = 0.5 + (R(i, 3) - 0.5) * 0.62, by = 0.1 + t * 0.62;
          leafAt(bx, by, ang, 0.2 + 0.1 * R(i, 4), 0.07 + 0.03 * R(i, 5), mix3([0.3, 0.55, 0.2], [0.52, 0.74, 0.28], R(i, 8)), R(i, 9));
        }
      } else if (cell === 1) {
        for (let i = 0; i < 46; i++) {
          const bx = 0.08 + R(i, 1) * 0.84, by = 0.12 + R(i, 2) * 0.8, ang = -Math.PI / 2 + (R(i, 3) - 0.5) * 1.5;
          leafAt(bx, by, ang, 0.1 + 0.04 * R(i, 4), 0.045 + 0.02 * R(i, 5), mix3([0.5, 0.68, 0.22], [0.72, 0.84, 0.34], R(i, 8)), R(i, 9));
        }
      } else if (cell === 2) {
        for (let i = 0; i < 9; i++) {
          const ty = 0.08 + i * 0.1, side = i % 2 ? 1 : -1;
          for (let k = 0; k < 13; k++) {
            const along = (k / 12) * 0.42, bx = 0.5 + side * along, by = ty + along * 0.25 + 0.02 * R(i, k);
            for (const s2 of [-1, 1]) leafAt(bx, by, Math.PI / 2 + side * 0.5 + s2 * (0.7 + 0.4 * R(i * 13 + k, 3)), 0.085, 0.012, mix3([0.16, 0.4, 0.26], [0.3, 0.56, 0.32], R(i, k + 20)), R(k, i));
          }
          leafAt(0.5, ty, side > 0 ? 0.25 : Math.PI - 0.25, 0.44, 0.012, [0.34, 0.26, 0.18], 0.5);
        }
      } else {
        for (let i = 0; i < 40; i++) {
          const bx = 0.1 + R(i, 1) * 0.8, by = 0.1 + R(i, 2) * 0.8, ang = R(i, 3) * Math.PI * 2;
          leafAt(bx, by, ang, 0.11 + 0.04 * R(i, 4), 0.05, mix3([0.24, 0.5, 0.22], [0.42, 0.66, 0.28], R(i, 8)), R(i, 9));
        }
        for (let i = 0; i < 9; i++) {
          const fx = 0.15 + R(i, 11) * 0.7, fy = 0.15 + R(i, 12) * 0.7, d = Math.hypot(x - fx, y - fy);
          if (d < 0.055) {
            a = 1;
            c = d < 0.018 ? [0.98, 0.8, 0.25] : mix3([0.98, 0.62, 0.74], [1, 0.9, 0.93], R(i, 13));
          }
        }
      }
      return { c, h: 0.5, a };
    },
  },
  // Four window panes in a 2 × 2 sheet, mapped one cell per pane (uv: {fit: n}): what is behind the glass.
  window: {
    scale: 1, rough: 0.08, bump: 0, emissive: true, fit: [2, 2],
    fn(u, v) {
      const cell = (u < 0.5 ? 0 : 1) + (v < 0.5 ? 2 : 0);
      const x = (u % 0.5) * 2, y = (v % 0.5) * 2;
      const sky = mix3([0.2, 0.27, 0.34], [0.46, 0.6, 0.72], smooth(0.1, 1, y) * (0.75 + 0.25 * fbm(u, v, 6, 6, 2, 211)));
      const fold = 0.5 + 0.5 * Math.sin(x * Math.PI * 22);
      let c = sky, glow = 0.55 + 0.4 * (1 - Math.hypot(x - 0.5, y - 0.45) * 1.3), r = 0.08;
      const drape = (tone) => {
        c = mul3(tone, 0.8 + 0.2 * fold);
        glow *= 0.62 + 0.15 * fold;
        r = 0.6;
      };
      // A leaf of the pot plant: base, bearing, length, half width.
      const leaf = (bx, by, ang, len, wid) => {
        const dx = x - bx, dy = y - by, ca = Math.cos(ang), sa = Math.sin(ang);
        const al = (dx * ca + dy * sa) / len, ac = Math.abs(-dx * sa + dy * ca);
        return al > 0 && al < 1 && ac < wid * Math.sin(Math.PI * al ** 0.7) ? 0.7 + 0.5 * al - 0.25 * smooth(0.004, 0, ac) : 0;
      };
      if (cell === 0) {
        if (x < 0.22 - 0.06 * y || x > 0.78 + 0.06 * y) drape([0.86, 0.82, 0.74]);
      } else if (cell === 1) {
        if (y > 0.42) {
          const slat = 0.5 + 0.5 * Math.sin(y * Math.PI * 30);
          c = mul3([0.88, 0.87, 0.83], 0.72 + 0.28 * slat);
          glow *= 0.5 + 0.3 * slat;
          r = 0.5;
        }
      } else if (cell === 2) {
        const green = Array.from({ length: 11 }, (_, i) => leaf(0.68, 0.17, Math.PI * (0.06 + 0.088 * i), 0.2 + 0.09 * h32(i, 3, 212), 0.032)).reduce((a, b) => Math.max(a, b), 0);
        if (green) {
          c = mul3([0.24, 0.42, 0.2], green);
          glow *= 0.35;
          r = 0.7;
        } else if (y < 0.18 && y > 0.05 && Math.abs(x - 0.68) < 0.06 + 0.16 * (y - 0.05)) {
          c = mul3([0.68, 0.4, 0.28], 1 - 2.2 * Math.abs(x - 0.66));
          glow *= 0.4;
          r = 0.7;
        } else if (y < 0.055) {
          c = [0.8, 0.78, 0.72];
          glow *= 0.5;
        }
      } else {
        // Net curtains, drawn: the room shows faintly through them and plainly in the narrow gap between the two.
        const gap = 0.05 + 0.05 * (1 - y), side = Math.abs(x - 0.5);
        if (side > gap) {
          const soft = 0.5 + 0.5 * Math.sin(x * Math.PI * 17 + 0.7 * Math.sin(x * 23));
          const hem = side < gap + 0.02 || y < 0.05 ? 0.95 : 0.7 + 0.12 * soft;
          c = mix3(sky, mul3([0.9, 0.9, 0.87], 0.9 + 0.1 * soft), hem);
          glow *= 0.74 + 0.1 * soft;
          r = 0.55;
        }
      }
      return { c, h: 0.5, r, e: mul3([1, 0.8, 0.5], clamp(glow)) };
    },
  },
};

/** The plot's bare ground, one of the model sheet's options. Its colour is an average of its own, tinted by the game. */
MATERIALS.earth = { scale: 2, rough: 0.95, bump: 0.35, option: OPTIONS.find(({ id }) => id === 'earth') };

// ---- output ------------------------------------------------------------------------------
function png(pixels, w, h, ch = 3) {
  const raw = Buffer.alloc((w * ch + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(pixels.buffer, y * w * ch, w * ch).copy(raw, y * (w * ch + 1) + 1);
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(body) >>> 0);
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr.set([8, ch === 4 ? 6 : 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}

let cwebp = true;
function write(name, kind, pixels, quality, ch = 3) {
  const file = path.join(outDir, `${name}_${kind}.png`);
  const bytes = png(pixels, N, N, ch);
  // Unchanged textures are left alone: a Blender that has one loaded refuses to render after its file changes.
  if (fs.existsSync(file) && fs.readFileSync(file).equals(bytes) && (!cwebp || fs.existsSync(file.replace(/\.png$/, '.webp')))) return;
  fs.writeFileSync(file, bytes);
  if (!cwebp) return;
  try {
    execFileSync('cwebp', ['-quiet', '-q', String(quality), '-m', '6', file, '-o', file.replace(/\.png$/, '.webp')]);
  } catch (e) {
    cwebp = false;
  }
}

/** `paintOption` as this library's files: colour and relief with their rows from the bottom up, the close-up as it is. */
function writeOption(name, option) {
  const painted = paintOption(option), relief = option.relief[0], middle = painted.closeBrightness;
  const albedo = new Uint8Array(N * N * 3), normal = new Uint8Array(N * N * 3), close = new Uint8Array(N * N * 3);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const k = (j * N + i) * 4, o = ((N - 1 - j) * N + i) * 3, [x, y, z] = [0, 1, 2].map((c) => painted.normal[k + c] / 127.5 - 1);
      const l = Math.hypot(x * relief, y * relief, z);
      albedo.set(painted.colour.subarray(k, k + 3), o);
      normal.set([(x * relief) / l, (y * relief) / l, z / l].map((c) => Math.round(c * 127.5 + 127.5)), o);
      close.set([painted.close[k], painted.close[k + 1], Math.round(clamp(painted.close[k + 2] / 255 / middle) * 255)], (j * N + i) * 3);
    }
  }
  write(name, 'albedo', albedo, 88);
  write(name, 'normal', normal, 92);
  write(name, 'close', close, 88);
}

fs.mkdirSync(outDir, { recursive: true });
const only = process.argv.slice(2);
for (const [name, mat] of Object.entries(MATERIALS)) {
  if (only.length && !only.includes(name)) continue;
  if (mat.option) {
    writeOption(name, mat.option);
    mat.files = { normal: true, orm: false, emissive: false, close: true };
    console.log(name);
    continue;
  }
  const height = new Float32Array(N * N);
  const albedo = new Uint8Array(N * N * 3), orm = new Uint8Array(N * N * 3), emi = new Uint8Array(N * N * 3), normal = new Uint8Array(N * N * 3);
  const rgba = mat.alpha ? new Uint8Array(N * N * 4) : null;
  let hasR = false;
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const s = mat.fn((i + 0.5) / N, (j + 0.5) / N);
      const o = ((N - 1 - j) * N + i) * 3;
      for (let k = 0; k < 3; k++) albedo[o + k] = Math.round(clamp(s.c[k]) * 255);
      if (rgba) rgba.set([albedo[o], albedo[o + 1], albedo[o + 2], Math.round(clamp(s.a) * 255)], (o / 3) * 4);
      height[j * N + i] = s.h;
      if (s.r !== undefined) hasR = true;
      orm.set([255, Math.round(clamp(s.r === undefined ? mat.rough : s.r) * 255), Math.round((mat.metal || 0) * 255)], o);
      if (s.e) for (let k = 0; k < 3; k++) emi[o + k] = Math.round(clamp(s.e[k]) * 255);
    }
  }
  const strength = (mat.bump || 0) * 3.2;
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const H = (x, y) => height[mod(y, N) * N + mod(x, N)];
      const dx = (H(i + 1, j) - H(i - 1, j)) * strength, dy = (H(i, j + 1) - H(i, j - 1)) * strength;
      const l = Math.hypot(dx, dy, 1), o = ((N - 1 - j) * N + i) * 3;
      normal.set([Math.round((-dx / l) * 127.5 + 127.5), Math.round((-dy / l) * 127.5 + 127.5), Math.round((1 / l) * 127.5 + 127.5)], o);
    }
  }
  if (rgba) write(name, 'albedo', rgba, 90, 4);
  else write(name, 'albedo', albedo, 88);
  if (mat.bump) write(name, 'normal', normal, 92);
  if (hasR) write(name, 'orm', orm, 85);
  if (mat.emissive) write(name, 'emissive', emi, 85);
  mat.files = { normal: !!mat.bump, orm: hasR, emissive: !!mat.emissive };
  console.log(name);
}
if (!only.length) {
  const table = {};
  for (const [name, m] of Object.entries(MATERIALS)) table[name] = { scale: m.scale, rough: m.rough, metal: m.metal || 0, fit: m.fit || null, cutout: !!m.cutout, ...m.files };
  fs.writeFileSync(path.join(here, 'materials.gen.js'), `// Generated by kit/textures.mjs; do not edit.\nexport const MATERIALS = ${JSON.stringify(table, null, 1)};\n`);
  fs.writeFileSync(path.join(outDir, 'materials.json'), JSON.stringify({ size: N, webp: cwebp, materials: table }, null, 1));
}
