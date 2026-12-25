// The game's plot for the ground options: the raised slab with its kerb, the meadow round it, and a corner of town to put on it.
// Shapes and colours are the game's (src/world/Terrain.ts, terrainShape.ts, src/catalog/looks.ts).
import { roadPiece } from './layout.js';
import { randomFrom } from './ground-options.js';
import { THREE, GAME, disposeInstanced, instanced, loadNew } from './stage.js';
import { kitGround } from './ground-surface.js';

const CELL = GAME.cell, Y = GAME.groundY, BED = -0.005;
/** Cells across the small plot, and half its width in units. */
export const CELLS = 64;
export const HALF = (CELLS * CELL) / 2;
const KERB = { width: 0.24, top: 0.035, foot: -0.095, bottom: -0.5 };
const SLAB = { kerbTop: '#e6cf9e', kerbSide: '#c4a674', soilTop: '#a0693f', soilBottom: '#6e4429' };
const MEADOW = { a: '#6a934c', b: '#7ea058', dry: '#a7ae6c', far: '#93ad7c' };
const LAWN = '#6a9348', PATH = '#c2b08e';
const MEADOW_Y = -0.32;

// ---- the land outside ------------------------------------------------------------------------
function hash2(ix, iz, seed) {
  let h = Math.imul(ix | 0, 0x27d4eb2d) ^ Math.imul(iz | 0, 0x165667b1) ^ Math.imul(seed | 0, 0x9e3779b9);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x, z, seed) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz, seed), b = hash2(ix + 1, iz, seed), c = hash2(ix, iz + 1, seed), d = hash2(ix + 1, iz + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z, octaves, seed) {
  let sum = 0, amp = 0.5, norm = 0, f = 1;
  for (let i = 0; i < octaves; i++) {
    sum += noise(x * f, z * f, seed + i * 17) * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return sum / norm;
}
const smoothstep = THREE.MathUtils.smoothstep;
const fromPlot = (x, z) => Math.hypot(Math.max(Math.abs(x) - HALF, 0), Math.max(Math.abs(z) - HALF, 0));
function landHeight(x, z) {
  const d = fromPlot(x, z), hills = fbm(x * 0.012 + 5.3, z * 0.012 - 2.1, 4, 23) ** 1.3 * 26 * smoothstep(Math.hypot(x, z), 150, 330);
  return MEADOW_Y + (fbm(x * 0.07, z * 0.07, 3, 11) - 0.45) * 1.6 * smoothstep(d, 1.5, 12) + smoothstep(d, 12, 140) * 3.5 + hills;
}

function landGeometry() {
  const rings = 64, segments = 128, positions = [], colours = [], index = [];
  const [a, b, dry, far] = [MEADOW.a, MEADOW.b, MEADOW.dry, MEADOW.far].map((c) => new THREE.Color(c)), tone = new THREE.Color();
  for (let i = 0; i <= rings; i++) {
    const r = 6 + 374 * (i / rings) ** 2;
    for (let s = 0; s < segments; s++) {
      const x = Math.cos((s / segments) * Math.PI * 2) * r, z = Math.sin((s / segments) * Math.PI * 2) * r;
      positions.push(x, landHeight(x, z), z);
      tone.lerpColors(a, b, smoothstep(fbm(x * 0.05 + 9.2, z * 0.05 - 4.4, 3, 31), 0.35, 0.7)).lerp(dry, smoothstep(fbm(x * 0.021 - 3.3, z * 0.021 + 8.1, 2, 41), 0.55, 0.8) * 0.55).lerp(far, smoothstep(r, 80, 260));
      colours.push(tone.r, tone.g, tone.b);
      if (i === rings) continue;
      const p = i * segments + s, q = i * segments + ((s + 1) % segments);
      index.push(p, q, p + segments, q, q + segments, p + segments);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  return withUv(geometry.setIndex(index));
}

/** The kerb's inside and top, or its outer face and the soil under it: four sides with mitred corners. */
function slabGeometry(outside) {
  const positions = [], colours = [], inner = HALF, outer = HALF + KERB.width;
  const [top, side, soil, deep] = [SLAB.kerbTop, SLAB.kerbSide, SLAB.soilTop, SLAB.soilBottom].map((c) => new THREE.Color(c));
  // Each strip runs from one ring of the profile to the next: [half width, height].
  const strips = [
    [[inner, BED], [inner, KERB.top], side, side],
    [[inner, KERB.top], [outer, KERB.top], top, top],
    [[outer, KERB.top], [outer, KERB.foot], side, side],
    [[outer, KERB.foot], [outer, KERB.bottom], soil, deep],
  ];
  const corner = ([w, y], k) => [[-w, y, w], [w, y, w], [w, y, -w], [-w, y, -w]][k % 4];
  for (const [from, to, near, off] of outside ? strips.slice(2) : strips.slice(0, 2)) {
    for (let k = 0; k < 4; k++) {
      const [a, b, c, d] = [corner(from, k), corner(to, k), corner(to, k + 1), corner(from, k + 1)];
      for (const [point, colour] of [[a, near], [b, off], [c, off], [a, near], [c, off], [d, near]]) {
        positions.push(...point);
        colours.push(colour.r, colour.g, colour.b);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** three.js computes the surfaces' map coordinates only for a geometry that has some. */
function withUv(geometry) {
  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geometry.getAttribute('position').count * 2), 2));
  geometry.computeVertexNormals();
  return geometry;
}

/** Level rectangles [x0, z0, x1, z1] at height y. */
function sheets(rects, y) {
  const positions = [], index = [];
  rects.forEach(([x0, z0, x1, z1], i) => {
    positions.push(x0, y, z0, x0, y, z1, x1, y, z1, x1, y, z0);
    index.push(...[0, 1, 2, 0, 2, 3].map((k) => i * 4 + k));
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return withUv(geometry.setIndex(index));
}

/** The build grid's lines (src/world/GridOverlay.ts): white, stronger every second cell. */
function gridMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ink: { value: new THREE.Color(1, 1, 1) }, strength: { value: 0.14 } },
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 at;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        at = position;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec3 at;
      uniform vec3 ink;
      uniform float strength;
      float lines(vec2 p) {
        vec2 w = fwidth(p), g = abs(fract(p - 0.5) - 0.5) / max(w, vec2(1e-4));
        return (1.0 - smoothstep(0.1, 1.1, min(g.x, g.y))) * (1.0 - smoothstep(0.18, 0.45, max(w.x, w.y)));
      }
      void main() {
        vec2 p = (at.xz + ${HALF.toFixed(1)}) / ${CELL};
        float a = max(lines(p) * 0.45, lines(p / 2.0)) * 0.8 * (1.0 - smoothstep(30.0, 75.0, distance(cameraPosition, at))) * strength;
        gl_FragColor = vec4(ink, a);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`,
    fog: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false,
  });
}

// ---- the corner of town ----------------------------------------------------------------------
// In units from the plot's north-west corner. Roads are whole units, everything else sits on half-unit cells.
const ROADS = [...Array.from({ length: 9 }, (_, i) => [i, 5]), [5, 6], [5, 7], [5, 8], [5, 9]];
const ROAD_FILL = { 'road-corner': 'road-corner-grass', 'road-end': 'road-end-verge' };
const TARMAC = [[0, 4.5, 9, 5], [6, 6, 9, 6.5]];
const SLABS = [[0, 6, 5, 6.5]];
const LAWNS = [[0.5, 1, 3.5, 4.5], [0.5, 7, 3, 9.5], [7.5, 6.5, 9.5, 8.5]];
const PATHS = [[7.62, 1.6, 7.88, 4.5], [7.88, 1.6, 9.6, 1.86], [3.4, 6.5, 3.66, 9.8]];
const LOTS = [
  { id: 'family-home', x: 2, z: 3.5, w: 2, d: 2 },
  { id: 'cottage', x: 5.5, z: 3.5, w: 2, d: 2 },
  { id: 'corner-shop', x: 6.75, z: 7.25, w: 1.5, d: 1.5, turns: 2 },
];
const THINGS = [
  ['oak', 1.4, 1.7], ['oak', 1.8, 8.4, 1], ['birch', 4.4, 1.6], ['birch', 4.1, 7.4, 2], ['pine', 9.8, 3.2], ['pine', 10.5, 2.6, 1], ['birch', 9.6, 5.2, 3], ['oak', 6.6, 1.2, 2],
  ['bush', 4.3, 3.2], ['bush', 9.2, 6.8, 1], ['bush', 0.4, 8.2, 1], ['decor-rocks', 10.3, 5.9], ['decor-rocks', 8.9, 2.7, 2], ['long-bench', 8.7, 1.45], ['garden-table', 2.4, 1.6],
  ['meadow-flowers', 4.2, 8.7], ['meadow-flowers-tall', 4.35, 8.9], ['grass-tuft', 4.1, 9.0], ['tulips-a', 1.0, 4.2], ['tulips-b', 1.2, 4.25], ['grass-tuft', 10.4, 9.4], ['grass-tuft', 10.9, 6.9],
  ['lamppost', 4.25, 4.75, 0], ['lamppost', 8.25, 4.75, 0], ['postbox', 6.9, 4.72], ['bench', 1.3, 6.25, 2], ['car-sedan', 2.6, 5.315, 3], ['car-hatchback', 6.8, 5.685, 1],
];
export const TOWN_CENTRE = [5.4 - HALF, 5.4 - HALF];
/** Where the robot stands, heading west towards the town. */
export const ROBOT = { x: 10.45 - HALF, z: 8.75 - HALF, heading: -Math.PI / 2 - 0.42 };

const cellsOf = ([x0, z0, x1, z1]) => {
  const out = [];
  for (let i = Math.round(x0 / CELL); i < Math.round(x1 / CELL); i++) for (let j = Math.round(z0 / CELL); j < Math.round(z1 / CELL); j++) out.push([i, j]);
  return out;
};
const keyOf = ([i, j]) => j * CELLS + i;
const inWorld = (rects) => rects.map((rect) => rect.map((v) => v - HALF));

export function createGroundScene(scene, data) {
  const root = new THREE.Group(), town = new THREE.Group(), robot = new THREE.Group();
  scene.add(root);
  root.add(town, robot);
  const own = [];
  const mesh = (geometry, material, parent = root) => {
    const made = new THREE.Mesh(geometry, material);
    made.receiveShadow = true;
    parent.add(made);
    own.push(geometry);
    return made;
  };
  const meadow = kitGround({ texture: 'grass', repeat: 4, vertexColors: true });
  const lawn = kitGround({ texture: 'grass', repeat: 2, colour: LAWN, grass: true });
  const path = kitGround({ texture: 'gravel', repeat: 0.8, colour: PATH, over: true });
  const slab = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, shadowSide: THREE.DoubleSide });
  mesh(landGeometry(), meadow);
  mesh(slabGeometry(false), slab);
  mesh(slabGeometry(true), slab).castShadow = true;

  const roadCells = ROADS.flatMap(([x, z]) => cellsOf([x, z, x + 1, z + 1]));
  const paved = new Set([...roadCells, ...[...TARMAC, ...SLABS, ...LAWNS].flatMap(cellsOf)].map(keyOf));
  const lots = new Set(LOTS.flatMap(({ x, z, w, d }) => cellsOf([x - w / 2, z - d / 2, x + w / 2, z + d / 2])).map(keyOf));
  const lawnCells = new Set(LAWNS.flatMap(cellsOf).map(keyOf));
  const open = [];
  for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) if (!paved.has(keyOf([i, j]))) open.push([i * CELL - HALF, j * CELL - HALF, (i + 1) * CELL - HALF, (j + 1) * CELL - HALF]);

  const blank = new THREE.MeshStandardMaterial({ color: '#a19888', roughness: 1 });
  const whole = mesh(sheets([[-HALF, -HALF, HALF, HALF]], Y), blank), holed = mesh(sheets(open, Y), blank, town);
  const bed = mesh(sheets([[-HALF, -HALF, HALF, HALF]], BED), blank, town);
  mesh(sheets(inWorld(LAWNS), Y), lawn, town);
  mesh(sheets(inWorld(PATHS), Y + 0.0015), path, town);
  const gridLines = gridMaterial(), grid = mesh(sheets([[-HALF, -HALF, HALF, HALF]], 0.028), gridLines);
  grid.receiveShadow = false;
  grid.renderOrder = 1;
  /** The bare ground that road pieces bring with them takes the option's material too. */
  const fills = [];

  const matrix = (x, y, z, turns, scale = 1) => new THREE.Matrix4().makeRotationY((turns * Math.PI) / 2).scale(new THREE.Vector3(scale, scale, scale)).setPosition(x, y, z);
  const wanted = new Map();
  const want = (id, at, { parent = town, fill = false } = {}) => {
    const key = `${id}|${parent.id}`;
    if (!wanted.has(key)) wanted.set(key, { id, parent, fill, matrices: [] });
    wanted.get(key).matrices.push(at);
  };
  const isRoad = (x, z) => ROADS.some(([a, b]) => a === x && b === z);
  for (const [x, z] of ROADS) {
    const sides = [isRoad(x, z - 1) ? 'N' : '', isRoad(x + 1, z) ? 'E' : '', isRoad(x, z + 1) ? 'S' : '', isRoad(x - 1, z) ? 'W' : ''].join('');
    const { piece, turns } = roadPiece(sides), at = matrix(x + 0.5 - HALF, 0, z + 0.5 - HALF, turns);
    want(piece, at);
    if (ROAD_FILL[piece]) want(ROAD_FILL[piece], at, { fill: true });
  }
  for (const [rects, id] of [[TARMAC, 'pavement-tile'], [SLABS, 'pavement-slabs-tile']]) for (const [i, j] of rects.flatMap(cellsOf)) want(id, matrix((i + 0.5) * CELL - HALF, 0, (j + 0.5) * CELL - HALF, 0));
  for (const { id, x, z, turns = 0 } of LOTS) want(id, matrix(x - HALF, 0, z - HALF, turns));
  for (const [id, x, z, turns = 0] of THINGS) want(id, matrix(x - HALF, 0, z - HALF, turns));
  want('robot', matrix(ROBOT.x, Y, ROBOT.z, ROBOT.heading / (Math.PI / 2)), { parent: robot });
  // The hedgerow and the woods of the game's surroundings, thinner.
  const random = randomFrom(77);
  const plant = (id, x, z, scale, sunk) => want(id, matrix(x, landHeight(x, z) - sunk * scale, z, random() * 4, scale), { parent: root });
  for (let side = 0; side < 4; side++) {
    for (let run = 0, at = -HALF; run < 4; run++) {
      const from = at + 1 + 3 * random(), to = Math.min(HALF + 1, from + 3 + 4 * random());
      for (let along = from; along < to; along += 0.32) {
        const away = HALF + 2.1 + (random() - 0.5) * 0.2;
        plant('oak-far', ...[[along, away], [away, along], [along, -away], [-away, along]][side], 0.42 + 0.08 * random(), 0.85);
      }
      const away = HALF + 2.4 + random();
      plant(random() < 0.4 ? 'pine-far' : 'oak-far', ...[[to + 1, away], [away, to + 1], [to + 1, -away], [-away, to + 1]][side], 0.4 + 0.15 * random(), 0.03);
      at = to + 1;
    }
  }
  for (let i = 0; i < 170; i++) {
    const turn = random() * Math.PI * 2, r = 60 + 60 * random();
    plant(random() < 0.45 ? 'pine-far' : 'oak-far', Math.cos(turn) * r, Math.sin(turn) * r, 0.45 + 0.25 * random(), 0.3);
  }

  let alive = true, ground = blank;
  const made = [];
  const ready = Promise.all([...wanted.values()].map(async ({ id, parent, fill, matrices }) => {
    const model = data.byId.get(id);
    if (!model) return void console.warn(`Not in the manifest: ${id}`);
    const template = await loadNew(model);
    if (!alive) return;
    const group = instanced(template, matrices);
    made.push(group);
    parent.add(group);
    if (!fill) return;
    for (const child of group.children) {
      child.castShadow = false;
      child.material = ground;
      fills.push(child);
    }
  }));

  const linear = new THREE.Color(), shade = new THREE.Color(LAWN);
  const grown = new THREE.DataTexture(new Uint8Array(CELLS * CELLS * 4), CELLS, CELLS);
  return {
    ready,
    /** Where grass grows, for lawn.js. */
    grown,
    cell: CELL,
    lawn,
    setGround(material, blades) {
      ground = material;
      for (const part of [whole, holed, bed, ...fills]) part.material = material;
      const pixels = grown.image.data;
      if (blades) linear.set(blades.colour);
      for (let k = 0; k < CELLS * CELLS; k++) {
        const grass = lawnCells.has(k) ? 1 : blades && !paved.has(k) ? blades.density : 0, colour = lawnCells.has(k) ? shade : linear;
        pixels.set([colour.r, colour.g, colour.b, lots.has(k) ? 0 : grass].map((v) => Math.round(v * 255)), k * 4);
      }
      grown.needsUpdate = true;
    },
    setGrid(on, night) {
      grid.visible = on;
      gridLines.uniforms.ink.value.set(night ? '#7896c4' : '#ffffff');
      gridLines.uniforms.strength.value = night ? 0.175 : 0.14;
    },
    show({ built, driven }) {
      town.visible = built;
      whole.visible = !built;
      robot.visible = driven;
    },
    dispose() {
      alive = false;
      for (const group of made) disposeInstanced(group);
      for (const geometry of own) geometry.dispose();
      for (const material of [meadow, lawn, path, slab, blank, gridLines]) material.dispose();
      grown.dispose();
      root.removeFromParent();
    },
  };
}
