// Candidate pavement textures. The body of an object literal in kit/textures.mjs's own terms: build.mjs runs that
// script with these in place of its MATERIALS, so a chosen one can be pasted into the kit as it is.
// Every one repeats each 0.5 units (4 m, one pavement cell), like the paving it would replace.
({
  // Two bays a cell each way (2 m), narrow tooled joints, a fine brushed finish turned from bay to bay.
  concrete: {
    scale: 0.5, rough: 0.9, bump: 0.7,
    fn(u, v) {
      const x = u * 2, y = v * 2, ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
      const edge = Math.min(fx, 1 - fx, fy, 1 - fy);
      const joint = smooth(0.005, 0.014, edge), arris = smooth(0.014, 0.04, edge);
      const brush = (ix + iy) % 2 ? fbm(u, v, 12, 150, 2, 301) : fbm(u, v, 150, 12, 2, 301);
      const blot = fbm(u, v, 5, 5, 4, 302), grain = fbm(u, v, 170, 170, 1, 303), id = h32(mod(ix, 2), mod(iy, 2), 304);
      const k = 0.93 + 0.018 * (id - 0.5) + 0.02 * blot + 0.014 * brush + 0.012 * grain + 0.018 * (1 - arris);
      return { c: mix3([0.66, 0.645, 0.62], [k, k * 0.993, k * 0.975], joint), h: joint * (0.72 + 0.06 * arris + 0.04 * brush + 0.02 * grain) };
    },
  },
  // Sawn stone in mixed sizes up to 2 m, laid without a repeating bond; tones a few percent apart.
  stone: {
    scale: 0.5, rough: 0.82, bump: 0.9,
    fn(u, v) {
      // [x, y, w, h] on a 6 x 6 grid, wrapping round the edges.
      const FLAGS = [[0, 0, 3, 2], [3, 0, 2, 3], [5, 0, 1, 2], [1, 2, 2, 2], [5, 2, 2, 3], [3, 3, 2, 3], [1, 4, 2, 2], [5, 5, 2, 1]];
      const x = u * 6, y = v * 6;
      let edge = 0, id = 0;
      FLAGS.forEach(([fx, fy, w, h], i) => {
        const dx = mod(x - fx, 6), dy = mod(y - fy, 6);
        if (dx <= w && dy <= h) {
          edge = Math.min(dx, w - dx, dy, h - dy);
          id = h32(i, 3, 311);
        }
      });
      const joint = smooth(0.018, 0.05, edge), vein = fbm(u, v, 5, 22, 4, 312), blot = fbm(u, v, 7, 7, 3, 313), grain = fbm(u, v, 160, 160, 1, 314);
      const k = 0.9 + 0.05 * (id - 0.5) + 0.018 * vein + 0.02 * blot + 0.012 * grain;
      const warm = 0.02 * (h32(Math.round(id * 97), 5, 315) - 0.5);
      return { c: mix3([0.68, 0.65, 0.6], [k * (1 + warm), k * 0.985, k * (0.95 - warm)], joint), h: joint * (0.75 + 0.04 * id + 0.03 * vein + 0.02 * grain) };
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
  // Resin-bound gravel: rounded grains of a few colours, trowelled flat, no joints.
  resin: {
    scale: 0.5, rough: 0.8, bump: 1.0,
    fn(u, v) {
      const w = worley(u, v, 84, 84, 331, 0.95), gap = smooth(0.03, 0.16, w.f2 - w.f1), blot = fbm(u, v, 4, 4, 4, 332);
      const tone = h32(Math.floor(w.id * 4096), 7, 333);
      const grain = tone < 0.12 ? [0.76, 0.7, 0.63] : tone < 0.3 ? [0.98, 0.97, 0.94] : tone < 0.55 ? [0.92, 0.88, 0.81] : [0.89, 0.86, 0.8];
      return { c: mul3(mix3([0.7, 0.65, 0.57], grain, gap), 1 + 0.03 * blot), h: gap * (0.6 + 0.25 * w.id) };
    },
  },
  // One panel a cell: washed aggregate inside a smooth trowelled margin.
  aggregate: {
    scale: 0.5, rough: 0.86, bump: 1.1,
    fn(u, v) {
      const edge = Math.min(u, 1 - u, v, 1 - v), joint = smooth(0.002, 0.007, edge), field = smooth(0.05, 0.054, edge);
      const w = worley(u, v, 72, 72, 341, 0.95), gap = smooth(0.02, 0.18, w.f2 - w.f1), blot = fbm(u, v, 5, 5, 4, 342), grain = fbm(u, v, 150, 150, 1, 343);
      const smoothTone = 0.95 + 0.015 * blot + 0.012 * grain, peb = (0.78 + 0.18 * w.id) * (0.86 + 0.14 * gap) * (1 + 0.03 * blot);
      const c = mix3([smoothTone, smoothTone * 0.99, smoothTone * 0.97], [peb, peb * 0.975, peb * 0.93], field);
      return { c: mix3([0.66, 0.64, 0.61], c, joint), h: joint * (0.7 + field * (0.22 * gap * w.id - 0.1)) };
    },
  },
})
