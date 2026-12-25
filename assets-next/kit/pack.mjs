// Packs every out/raw/<id>.glb that Baku exported into the game-ready out/<id>.glb (no tangents, byte
// vertex colours, one primitive per material, shared textures by relative URI) and rebuilds out/manifest.json from
// out/meta/*.json, with the numbers of the current model(s) each one replaces.
// Run: node kit/pack.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { packRig } from './pack-rig.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const repo = path.resolve(root, '..');
const out = path.join(root, 'out');

function readGlb(file) {
  const b = fs.readFileSync(file);
  const jsonLen = b.readUInt32LE(12);
  const json = JSON.parse(b.subarray(20, 20 + jsonLen).toString('utf8'));
  const binStart = 20 + jsonLen + 8;
  const bin = b.length > binStart ? b.subarray(binStart, binStart + b.readUInt32LE(20 + jsonLen)) : Buffer.alloc(0);
  return { json, bin, bytes: b.length };
}

const COMPONENTS = { VEC2: 2, VEC3: 3, VEC4: 4, SCALAR: 1 };
function accessor(glb, index) {
  const a = glb.json.accessors[index];
  const view = glb.json.bufferViews[a.bufferView];
  const n = COMPONENTS[a.type] * a.count;
  const start = glb.bin.byteOffset + (view.byteOffset || 0) + (a.byteOffset || 0);
  const Type = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array }[a.componentType];
  const copy = glb.bin.buffer.slice(start, start + n * Type.BYTES_PER_ELEMENT);
  return { data: new Type(copy), count: a.count, type: a.type, componentType: a.componentType, normalized: !!a.normalized };
}

const texInfo = fs.existsSync(path.join(out, 'tex/materials.json')) ? JSON.parse(fs.readFileSync(path.join(out, 'tex/materials.json'), 'utf8')) : { materials: {}, webp: false };
const texExt = texInfo.webp ? 'webp' : 'png';

function writeGlb(id, json, chunks) {
  let jsonBuf = Buffer.from(JSON.stringify(json), 'utf8');
  jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc((4 - (jsonBuf.length % 4)) % 4, 0x20)]);
  const bin = Buffer.concat(chunks);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + 8 + jsonBuf.length + 8 + bin.length, 8);
  const h1 = Buffer.alloc(8);
  h1.writeUInt32LE(jsonBuf.length, 0);
  h1.writeUInt32LE(0x4e4f534a, 4);
  const h2 = Buffer.alloc(8);
  h2.writeUInt32LE(bin.length, 0);
  h2.writeUInt32LE(0x004e4942, 4);
  const file = Buffer.concat([header, h1, jsonBuf, h2, bin]);
  const tmpGlb = path.join(out, `${id}.${process.pid}.tmp`);
  fs.writeFileSync(tmpGlb, file);
  fs.renameSync(tmpGlb, path.join(out, `${id}.glb`));
  return file;
}

/** The shared materials a GLB names, by the kit's material names; textures by relative URI. */
function materialTable() {
  const materials = [], textures = [], images = [];
  const samplers = [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }, { magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }];
  const texture = (uri, sampler) => {
    let i = images.findIndex((x) => x.uri === uri);
    if (i < 0) {
      images.push({ uri });
      textures.push({ sampler, source: images.length - 1 });
      i = images.length - 1;
    }
    return { index: i };
  };
  const material = (name) => {
    let i = materials.findIndex((m) => m.name === name);
    if (i >= 0) return i;
    const spec = texInfo.materials[name];
    let def;
    if (!spec) {
      def = {
        name: 'tt-palette',
        doubleSided: true,
        pbrMetallicRoughness: { baseColorTexture: texture('palette.png', 0), metallicRoughnessTexture: texture('palette-orm.png', 0), metallicFactor: 1, roughnessFactor: 1 },
        emissiveTexture: texture('palette-emissive.png', 0),
        emissiveFactor: [1, 1, 1],
      };
    } else {
      const pbr = { baseColorTexture: texture(`tex/${name}_albedo.${texExt}`, 1) };
      if (spec.orm) Object.assign(pbr, { metallicRoughnessTexture: texture(`tex/${name}_orm.${texExt}`, 1), metallicFactor: 1, roughnessFactor: 1 });
      else Object.assign(pbr, { metallicFactor: spec.metal, roughnessFactor: spec.rough });
      def = { name, doubleSided: true, pbrMetallicRoughness: pbr };
      if (spec.normal) def.normalTexture = texture(`tex/${name}_normal.${texExt}`, 1);
      if (spec.emissive) Object.assign(def, { emissiveTexture: texture(`tex/${name}_emissive.${texExt}`, 1), emissiveFactor: [1, 1, 1] });
      if (spec.cutout) Object.assign(def, { alphaMode: 'MASK', alphaCutoff: 0.4 });
    }
    materials.push(def);
    return materials.length - 1;
  };
  return { materials, textures, images, samplers, material };
}

function pack(id) {
  const glb = readGlb(path.join(out, 'raw', `${id}.glb`));
  const prims = glb.json.meshes.flatMap((m) => m.primitives);
  const chunks = [];
  const views = [];
  let offset = 0;
  const add = (arr, target) => {
    const buf = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength);
    const pad = (4 - (buf.length % 4)) % 4;
    views.push({ buffer: 0, byteOffset: offset, byteLength: buf.length, target });
    chunks.push(buf, Buffer.alloc(pad));
    offset += buf.length + pad;
    return views.length - 1;
  };
  const accessors = [];
  const { materials, textures, images, samplers, material } = materialTable();
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  let triangles = 0, vertices = 0;
  const outPrims = [];
  for (const prim of prims) {
    const pos = accessor(glb, prim.attributes.POSITION);
    const nrm = accessor(glb, prim.attributes.NORMAL);
    const uv = accessor(glb, prim.attributes.TEXCOORD_0);
    const colIn = prim.attributes.COLOR_0 !== undefined ? accessor(glb, prim.attributes.COLOR_0) : null;
    const idx = accessor(glb, prim.indices);
    const col = new Uint8Array(pos.count * 4).fill(255);
    if (colIn) {
      const k = colIn.componentType === 5126 ? 255 : colIn.componentType === 5123 ? 255 / 65535 : 1;
      const comps = COMPONENTS[colIn.type];
      for (let i = 0; i < pos.count; i++) for (let c = 0; c < 3; c++) col[i * 4 + c] = Math.round(Math.min(255, colIn.data[i * comps + c] * k));
    }
    const indices = pos.count > 65535 ? new Uint32Array(idx.data) : new Uint16Array(idx.data);
    const plo = [Infinity, Infinity, Infinity], phi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pos.count; i++) {
      for (let c = 0; c < 3; c++) {
        plo[c] = Math.min(plo[c], pos.data[i * 3 + c]);
        phi[c] = Math.max(phi[c], pos.data[i * 3 + c]);
      }
    }
    for (let c = 0; c < 3; c++) {
      lo[c] = Math.min(lo[c], plo[c]);
      hi[c] = Math.max(hi[c], phi[c]);
    }
    const base = accessors.length;
    accessors.push(
      { bufferView: add(pos.data, 34962), componentType: 5126, count: pos.count, type: 'VEC3', min: plo, max: phi },
      { bufferView: add(nrm.data, 34962), componentType: 5126, count: pos.count, type: 'VEC3' },
      { bufferView: add(uv.data, 34962), componentType: 5126, count: pos.count, type: 'VEC2' },
      { bufferView: add(col, 34962), componentType: 5121, normalized: true, count: pos.count, type: 'VEC4' },
      { bufferView: add(indices, 34963), componentType: indices instanceof Uint32Array ? 5125 : 5123, count: indices.length, type: 'SCALAR' },
    );
    const name = prim.material !== undefined ? glb.json.materials[prim.material].name : 'tt-palette';
    outPrims.push({ attributes: { POSITION: base, NORMAL: base + 1, TEXCOORD_0: base + 2, COLOR_0: base + 3 }, indices: base + 4, material: material(name) });
    triangles += indices.length / 3;
    vertices += pos.count;
  }
  const json = {
    asset: { version: '2.0', generator: 'tiny-town assets-next kit' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: id, mesh: 0 }],
    meshes: [{ name: id, primitives: outPrims }],
    materials,
    textures,
    images,
    samplers,
    accessors,
    bufferViews: views,
    buffers: [{ byteLength: offset }],
  };
  const file = writeGlb(id, json, chunks);
  return { triangles, vertices, bytes: file.length, materials: materials.map((m) => m.name), min: lo.map((x) => +x.toFixed(4)), max: hi.map((x) => +x.toFixed(4)) };
}

// The current game's models, for the "replaces" comparison.
const catalog = fs.readFileSync(path.join(repo, 'src/catalog/models.ts'), 'utf8');
const current = {};
for (const m of catalog.matchAll(/^\s*'?([\w-]+)'?:\s*M\('([^']+\.glb)'(?:,\s*([\d./A-Z_ ]+))?(?:,\s*(\d))?(?:,\s*\{([^}]*)\})?/gm)) {
  const [, id, url, scale, rot, extra] = m;
  const offset = extra && /offset:\s*\[([^\]]+)\]/.exec(extra);
  const file = path.join(repo, 'public', url);
  if (!fs.existsSync(file)) continue;
  const glb = readGlb(file);
  let tris = 0;
  for (const mesh of glb.json.meshes) {
    for (const p of mesh.primitives) tris += (p.indices !== undefined ? glb.json.accessors[p.indices].count : glb.json.accessors[p.attributes.POSITION].count) / 3;
  }
  const s = scale === undefined ? 1 : scale.includes('HOME_SCALE') ? 4 / 3 : Number(scale);
  current[id] = { id, url, scale: s, rotationOffset: Number(rot || 0), offset: offset ? offset[1].split(',').map(Number) : [0, 0, 0], nativeOrigin: !!extra && /nativeOrigin:\s*true/.test(extra), triangles: tris, bytes: glb.bytes, meshes: glb.json.meshes.length, materials: (glb.json.materials || []).length };
}

const ORDER = ['homes', 'shops', 'civic', 'roads', 'street', 'vehicles', 'trees', 'plants', 'pond', 'garden', 'robots'];
const metaDir = path.join(out, 'meta');
const models = [];
for (const f of fs.existsSync(metaDir) ? fs.readdirSync(metaDir).filter((x) => x.endsWith('.json')).sort() : []) {
  // Other modellers publish at the same time: a file caught half-written is skipped and picked up by the next run.
  let meta, packed;
  try {
    meta = JSON.parse(fs.readFileSync(path.join(metaDir, f), 'utf8'));
    if (!fs.existsSync(path.join(out, 'raw', `${meta.id}.glb`))) continue;
    const rig = path.join(out, 'raw', `${meta.id}.rig.json`);
    packed = fs.existsSync(rig) ? packRig(JSON.parse(fs.readFileSync(rig, 'utf8')), { materialTable, writeGlb }) : pack(meta.id);
  } catch (e) {
    console.warn(`skipped ${f}: ${e.message}`);
    continue;
  }
  models.push({
    ...meta,
    glb: `out/${meta.id}.glb`,
    ...packed,
    current: (meta.replaces || []).map((id) => current[id] || { id, missing: true }),
  });
}
models.sort((a, b) => ORDER.indexOf(a.category) - ORDER.indexOf(b.category) || (a.order ?? 500) - (b.order ?? 500) || a.id.localeCompare(b.id));
const tmp = path.join(out, `manifest.${process.pid}.tmp`);
fs.writeFileSync(tmp, JSON.stringify({ categories: ORDER, textures: ['out/palette.png', 'out/palette-orm.png', 'out/palette-emissive.png'], currentModels: current, models }, null, 1));
fs.renameSync(tmp, path.join(out, 'manifest.json'));
const total = models.reduce((a, m) => a + m.triangles, 0);
console.log(`packed ${models.length} models, ${total} triangles → out/manifest.json`);
