// Turns the packed models (out/*.glb, from kit/pack.mjs) into the game's "town" look:
//   public/assets/looks/town/models/<id>.glb   geometry; its materials carry names only
//   public/assets/looks/town/tex/*             the palette atlas and the tiling textures those names stand for
//   public/assets/looks/town/look.json         material settings (their order is the texture-array layer order),
//                                              the palette's glow cells and the light anchors
//   src/catalog/models.town.ts                 the catalog table
// Everything it writes is generated: change the models or the tables below, then run it again.
// Run: node kit/pack-game.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const repo = path.resolve(root, '..');
const out = path.join(root, 'out');
const LOOK_URL = '/assets/looks/town';
const dest = path.join(repo, 'public', LOOK_URL);

const PALETTE = 'tt-palette';
const PALETTE_COLS = 16;
const PALETTE_ROWS = 32;

/** Foliage the wind moves. */
const SWAY = new Set(['oak', 'oak-far', 'pine', 'pine-far', 'birch', 'birch-small', 'bush', 'tulips-a', 'tulips-b', 'tulips-c', 'reeds-a', 'reeds-b', 'cattails-a', 'cattails-b', 'grass-tuft', 'meadow-flowers', 'meadow-flowers-tall']);
/** What floats is drawn this far up, so it lies on the pond's water (y 0.008) and not in it. */
const FLOAT = [0, 0.009, 0];
const EXTRA = {
  'lily-pads-a': { offset: FLOAT },
  'lily-pads-b': { offset: FLOAT },
  'lily-pads-c': { offset: FLOAT },
  // Scaled so the raft clears the banks of a one-cell-wide pond.
  'bird-house': { scale: 0.85, offset: FLOAT },
  // Its masts light the whole model on match nights.
  stadium: { glow: 'floodlight' },
};
/** The background ring's own, simpler trees, by the catalog model they stand in for. */
const RING = { oak: 'oak-far', pine: 'pine-far' };
/** The cinema's poster panels, left to right: each is a swatch nothing else on the model uses. */
const POSTERS = {
  cinema: { url: '/assets/posters/cinema-posters.webp', slots: { 'poster-1': 'awnOrange', 'poster-2': 'wallTeal', 'poster-3': 'awnPink', 'poster-4': 'awnNavy' } },
};
/** Where a model's light comes from, for the glows the game draws in the air: the middle of a swatch's faces, one per group. */
const quadrant = (x, z) => (z > 0 ? 2 : 0) + (x > 0 ? 1 : 0);
const ANCHORS = {
  lamppost: { lamp: { swatch: 'lampGlass', groups: 1, group: () => 0 } },
  // Masts in the order north-west, north-east, south-west, south-east.
  stadium: { floodlight: { swatch: 'floodlight', groups: 4, group: quadrant } },
};
/** Materials the game's own ground and water use, whether or not a model does. */
const GROUND_MATERIALS = ['grass', 'gravel', 'water'];
/** Flat grass a model brings at ground level takes the game's own ground material, so it runs into the field or lawn round it. */
const GROUND_SWATCHES = { 'ground-field': 'grassField', 'ground-lawn': 'grassLawn' };
const GROUND_Y = 0.02;

const palette = JSON.parse(fs.readFileSync(path.join(out, 'palette.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(out, 'manifest.json'), 'utf8'));
const texInfo = JSON.parse(fs.readFileSync(path.join(out, 'tex/materials.json'), 'utf8'));

const TYPES = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array };
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

function readGlb(file) {
  const b = fs.readFileSync(file);
  const jsonLength = b.readUInt32LE(12);
  const json = JSON.parse(b.subarray(20, 20 + jsonLength).toString('utf8'));
  const start = b.byteOffset + 20 + jsonLength + 8;
  const read = (index) => {
    const a = json.accessors[index];
    const from = start + (json.bufferViews[a.bufferView].byteOffset || 0) + (a.byteOffset || 0);
    const Type = TYPES[a.componentType];
    return new Type(b.buffer.slice(from, from + a.count * SIZE[a.type] * Type.BYTES_PER_ELEMENT));
  };
  return json.meshes[0].primitives.map((p) => ({
    material: json.materials[p.material].name,
    position: read(p.attributes.POSITION),
    normal: read(p.attributes.NORMAL),
    uv: read(p.attributes.TEXCOORD_0),
    color: read(p.attributes.COLOR_0),
    index: read(p.indices),
  }));
}

/** Whether triangle `t` (an offset into the index) is painted with a palette swatch. */
function inSwatch(prim, t, name) {
  if (prim.material !== PALETTE) return false;
  const { col, row } = palette[name];
  let u = 0;
  let v = 0;
  for (let k = 0; k < 3; k += 1) {
    u += prim.uv[prim.index[t + k] * 2] / 3;
    v += prim.uv[prim.index[t + k] * 2 + 1] / 3;
  }
  return Math.floor(u * PALETTE_COLS) === col && Math.floor(v * PALETTE_ROWS) === row;
}

/** Moves a poster panel's faces out of the palette primitive into one of their own, its UVs 0..1 across the panel (v down). */
function takePoster(id, prims, slot, swatch) {
  const source = prims.find((p) => p.material === PALETTE);
  const mine = [];
  const rest = [];
  for (let t = 0; t < source.index.length; t += 3) (inSwatch(source, t, swatch) ? mine : rest).push(...source.index.subarray(t, t + 3));
  if (mine.length !== 6) throw new Error(`${id}: ${slot} (${swatch}) has ${mine.length / 3} triangles, not one quad`);
  source.index = Uint16Array.from(rest);
  const vertices = [...new Set(mine)];
  const pick = (array, n) => array.constructor.from(vertices.flatMap((v) => [...array.subarray(v * n, v * n + n)]));
  const position = pick(source.position, 3);
  const span = (axis) => {
    const values = vertices.map((_, i) => position[i * 3 + axis]);
    return [Math.min(...values), Math.max(...values)];
  };
  const [x0, x1] = span(0);
  const [y0, y1] = span(1);
  const [z0, z1] = span(2);
  if (z1 - z0 > 1e-4) throw new Error(`${id}: ${slot} does not face the street squarely`);
  prims.push({
    material: slot,
    position,
    normal: pick(source.normal, 3),
    uv: Float32Array.from(vertices.flatMap((_, i) => [(position[i * 3] - x0) / (x1 - x0), 1 - (position[i * 3 + 1] - y0) / (y1 - y0)])),
    // White: the swatch's shading would darken the picture.
    color: new Uint8Array(vertices.length * 4).fill(255),
    index: Uint16Array.from(mine, (v) => vertices.indexOf(v)),
  });
}

/** Moves the palette's level grass into primitives of its own. */
function takeGround(prims) {
  const source = prims.find((p) => p.material === PALETTE);
  if (!source) return prims;
  for (const [material, swatch] of Object.entries(GROUND_SWATCHES)) {
    const mine = [];
    const rest = [];
    for (let t = 0; t < source.index.length; t += 3) {
      const corners = source.index.subarray(t, t + 3);
      const level = corners.every((v) => Math.abs(source.position[v * 3 + 1] - GROUND_Y) < 1e-4);
      (level && inSwatch(source, t, swatch) ? mine : rest).push(...corners);
    }
    if (!mine.length) continue;
    source.index = Uint16Array.from(rest);
    const vertices = [...new Set(mine)];
    const pick = (array, n) => array.constructor.from(vertices.flatMap((v) => [...array.subarray(v * n, v * n + n)]));
    prims.push({ material, position: pick(source.position, 3), normal: pick(source.normal, 3), uv: pick(source.uv, 2), color: pick(source.color, 4), index: Uint16Array.from(mine, (v) => vertices.indexOf(v)) });
  }
  return prims.filter((p) => p.index.length);
}

/** Area centroid of a swatch's faces, one per group. */
function anchor(id, prims, { swatch, groups, group }) {
  const sums = Array.from({ length: groups }, () => [0, 0, 0, 0]);
  for (const prim of prims) {
    for (let t = 0; t < prim.index.length; t += 3) {
      if (!inSwatch(prim, t, swatch)) continue;
      const [a, b, c] = [0, 1, 2].map((k) => prim.position.subarray(prim.index[t + k] * 3, prim.index[t + k] * 3 + 3));
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const area = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
      const middle = [0, 1, 2].map((k) => (a[k] + b[k] + c[k]) / 3);
      const sum = sums[group(middle[0], middle[2])];
      for (let k = 0; k < 3; k += 1) sum[k] += middle[k] * area;
      sum[3] += area;
    }
  }
  return sums.map((sum, i) => {
    if (!sum[3]) throw new Error(`${id}: no ${swatch} faces for anchor ${i}`);
    return sum.slice(0, 3).map((x) => +(x / sum[3]).toFixed(4));
  });
}

function writeGlb(file, id, prims) {
  const chunks = [];
  const bufferViews = [];
  const accessors = [];
  let offset = 0;
  const add = (array, type, target, extra = {}) => {
    const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
    const pad = (4 - (bytes.length % 4)) % 4;
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, target });
    chunks.push(bytes, Buffer.alloc(pad));
    offset += bytes.length + pad;
    const componentType = Number(Object.keys(TYPES).find((k) => array instanceof TYPES[k]));
    accessors.push({ bufferView: bufferViews.length - 1, componentType, count: array.length / SIZE[type], type, ...extra });
    return accessors.length - 1;
  };
  const primitives = prims.map((p, material) => {
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    p.position.forEach((x, i) => {
      min[i % 3] = Math.min(min[i % 3], x);
      max[i % 3] = Math.max(max[i % 3], x);
    });
    return {
      attributes: {
        POSITION: add(p.position, 'VEC3', 34962, { min, max }),
        NORMAL: add(p.normal, 'VEC3', 34962),
        TEXCOORD_0: add(p.uv, 'VEC2', 34962),
        COLOR_0: add(p.color, 'VEC4', 34962, { normalized: true }),
      },
      indices: add(p.index, 'SCALAR', 34963),
      material,
    };
  });
  const json = {
    asset: { version: '2.0', generator: 'tiny-town pack-game' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: id, mesh: 0 }],
    meshes: [{ name: id, primitives }],
    materials: prims.map((p) => ({ name: p.material, doubleSided: true })),
    accessors,
    bufferViews,
    buffers: [{ byteLength: offset }],
  };
  const text = Buffer.from(JSON.stringify(json), 'utf8');
  const head = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
  const words = (...values) => {
    const b = Buffer.alloc(values.length * 4);
    values.forEach((v, i) => b.writeUInt32LE(v, i * 4));
    return b;
  };
  const glb = Buffer.concat([words(0x46546c67, 2, 28 + head.length + offset), words(head.length, 0x4e4f534a), head, words(offset, 0x004e4942), ...chunks]);
  fs.writeFileSync(file, glb);
  return glb.length;
}

fs.rmSync(dest, { recursive: true, force: true });
fs.mkdirSync(path.join(dest, 'models'), { recursive: true });
fs.mkdirSync(path.join(dest, 'tex'), { recursive: true });

const used = new Set(GROUND_MATERIALS);
const anchors = {};
const specs = [];
const ring = [];
let bytes = 0;
for (const model of [...manifest.models].sort((a, b) => a.id.localeCompare(b.id))) {
  const prims = takeGround(readGlb(path.join(out, `${model.id}.glb`)));
  for (const [slot, swatch] of Object.entries(POSTERS[model.id]?.slots ?? {})) takePoster(model.id, prims, slot, swatch);
  for (const p of prims) if (texInfo.materials[p.material]) used.add(p.material);
  for (const [kind, rule] of Object.entries(ANCHORS[model.id] ?? {})) (anchors[model.id] ??= {})[kind] = anchor(model.id, prims, rule);
  bytes += writeGlb(path.join(dest, 'models', `${model.id}.glb`), model.id, prims);

  // Cars are not catalog models: src/catalog/looks.ts lists them.
  if (model.category === 'vehicles') continue;
  const ringId = Object.keys(RING).find((id) => RING[id] === model.id);
  for (const id of ringId ? [ringId] : model.replaces) {
    const { scale = 1, offset, glow } = EXTRA[model.id] ?? {};
    const extra = [];
    if (offset) extra.push(`offset: [${offset.join(', ')}]`);
    if (SWAY.has(model.id)) extra.push('sway: true');
    if (glow) extra.push(`glow: '${glow}'`);
    const posters = POSTERS[model.id];
    if (posters) extra.push(`posters: { url: '${posters.url}', slots: [${Object.keys(posters.slots).map((s) => `'${s}'`).join(', ')}] }`);
    (ringId ? ring : specs).push([id, `M('${model.id}'${extra.length || scale !== 1 ? `, ${scale}` : ''}${extra.length ? `, { ${extra.join(', ')} }` : ''})`]);
  }
}

const copy = (from, name) => {
  fs.copyFileSync(path.join(out, from), path.join(dest, 'tex', name));
  bytes += fs.statSync(path.join(dest, 'tex', name)).size;
  return name;
};
const materials = Object.entries(texInfo.materials)
  .filter(([name]) => used.has(name))
  .map(([name, m]) => {
    const texture = (kind) => copy(`tex/${name}_${kind}.webp`, `${name}_${kind}.webp`);
    return {
      name,
      map: texture('albedo'),
      ...(m.normal && { normalMap: texture('normal') }),
      ...(m.orm && { ormMap: texture('orm') }),
      ...(m.emissive && { emissiveMap: texture('emissive') }),
      roughness: m.rough,
      metalness: m.metal,
      ...(m.cutout && { alphaTest: 0.4 }),
    };
  });
const glow = {};
for (const { col, row, glow: kind } of Object.values(palette)) if (kind) (glow[kind] ??= []).push([col, row]);
const look = {
  textureSize: texInfo.size,
  palette: { name: PALETTE, cols: PALETTE_COLS, rows: PALETTE_ROWS, map: copy('palette.png', 'palette.png'), ormMap: copy('palette-orm.png', 'palette-orm.png'), emissiveMap: copy('palette-emissive.png', 'palette-emissive.png'), glow },
  materials,
  anchors,
};
fs.writeFileSync(path.join(dest, 'look.json'), `${JSON.stringify(look, null, 1)}\n`);

const table = (rows) => rows.sort(([a], [b]) => a.localeCompare(b)).map(([id, spec]) => `  ${key(id)}: ${spec},`).join('\n');
const key = (id) => (/^[a-z]+$/.test(id) ? id : `'${id}'`);
fs.writeFileSync(
  path.join(repo, 'src/catalog/models.town.ts'),
  `// Generated by assets-next/kit/pack-game.mjs. Do not edit by hand.
import type { ModelId, ModelSpec } from './models';

/** Every file is in the game's frame: world units, front towards +z, origin at the footprint's centre on the ground. */
const M = (file: string, scale = 1, extra: Partial<ModelSpec> = {}): ModelSpec => ({
  url: \`${LOOK_URL}/models/\${file}.glb\`,
  scale,
  rotationOffset: 0,
  nativeOrigin: true,
  ...extra,
});

export const TOWN_MODELS: Readonly<Record<ModelId, ModelSpec>> = {
${table(specs)}
};

/** Simpler trees for the background ring. */
export const TOWN_RING: Readonly<Partial<Record<ModelId, ModelSpec>>> = {
${table(ring)}
};
`,
);
const unused = Object.keys(texInfo.materials).filter((name) => !used.has(name));
console.log(`${manifest.models.length} models, ${specs.length} catalog ids, ${materials.length} materials, ${(bytes / 2 ** 20).toFixed(2)} MiB${unused.length ? `; unused materials: ${unused.join(', ')}` : ''}`);
