// Packs the robot of assets-next/out for the game: public/assets/robot/robot.glb with its textures, and its sounds.
// The clips stay behind, the game poses it live. Usage: node scripts/build-robot.mjs
import fs from 'node:fs';
import path from 'node:path';
import { MeshoptEncoder } from 'meshoptimizer/encoder';

const FROM = 'assets-next/out', TO = 'public/assets/robot';
const MESHOPT = 'EXT_meshopt_compression';
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const TYPES = { 5121: Uint8Array, 5123: Uint16Array, 5126: Float32Array };
/** Grid steps per unit, and the bits that hold them. */
const GRID = { POSITION: [16384, 16], NORMAL: [256, 10], TEXCOORD_0: [4096, 18] };
const align4 = (n) => (n + 3) & ~3;
const bytesOf = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);

await MeshoptEncoder.ready;
const file = fs.readFileSync(`${FROM}/robot.glb`);
const length = file.readUInt32LE(12), source = JSON.parse(file.toString('utf8', 20, 20 + length)), start = 20 + length + 8;
const read = (index) => {
  const a = source.accessors[index], from = start + (source.bufferViews[a.bufferView].byteOffset ?? 0) + (a.byteOffset ?? 0), Type = TYPES[a.componentType];
  return new Type(file.buffer.slice(file.byteOffset + from, file.byteOffset + from + a.count * SIZE[a.type] * Type.BYTES_PER_ELEMENT));
};

const accessors = [], bufferViews = [], chunks = [];
let packed = 0, unpacked = 0;
function add(data, like, mode, name) {
  const size = SIZE[like.type], count = data.length / size, stride = size * data.BYTES_PER_ELEMENT, grid = GRID[name];
  const raw = grid ? MeshoptEncoder.encodeFilterExp(data.map((v) => Math.round(v * grid[0]) / grid[0]), count, stride, grid[1], 'SharedComponent') : bytesOf(data);
  const bytes = MeshoptEncoder.encodeGltfBuffer(raw, count, stride, mode, 0), byteLength = count * stride;
  bufferViews.push({
    buffer: 1, byteOffset: unpacked, byteLength, ...(mode === 'ATTRIBUTES' && name !== 'BIND' && { byteStride: stride }), ...(name !== 'BIND' && { target: mode === 'TRIANGLES' ? 34963 : 34962 }),
    extensions: { [MESHOPT]: { buffer: 0, byteOffset: packed, byteLength: bytes.length, byteStride: stride, count, mode, ...(grid && { filter: 'EXPONENTIAL' }) } },
  });
  chunks.push(bytes, Buffer.alloc(align4(bytes.length) - bytes.length));
  packed += align4(bytes.length);
  unpacked += align4(byteLength);
  const { bufferView: _view, byteOffset: _offset, ...rest } = like;
  accessors.push({ ...rest, bufferView: bufferViews.length - 1, count });
  return accessors.length - 1;
}

const meshes = source.meshes.map((mesh) => ({
  ...mesh,
  primitives: mesh.primitives.map((p) => {
    const index = Uint32Array.from(read(p.indices)), [remap, count] = MeshoptEncoder.reorderMesh(index, true, true);
    const pack = (attributes) => Object.fromEntries(Object.entries(attributes).map(([name, i]) => {
      const like = source.accessors[i], n = SIZE[like.type], old = read(i), moved = new old.constructor(count * n);
      remap.forEach((to, from) => to < count && moved.set(old.subarray(from * n, from * n + n), to * n));
      return [name, add(moved, like, 'ATTRIBUTES', name)];
    }));
    return { ...p, attributes: pack(p.attributes), ...(p.targets && { targets: p.targets.map(pack) }), indices: add(Uint16Array.from(index), source.accessors[p.indices], 'TRIANGLES') };
  }),
}));
const skins = source.skins.map((skin) => ({ ...skin, inverseBindMatrices: add(read(skin.inverseBindMatrices), source.accessors[skin.inverseBindMatrices], 'ATTRIBUTES', 'BIND') }));

const { animations: _clips, ...rest } = source;
const json = {
  ...rest, extensionsUsed: [MESHOPT], extensionsRequired: [MESHOPT], meshes, skins, accessors, bufferViews,
  images: source.images.map(({ uri }) => ({ uri: `tex/${path.basename(uri)}` })),
  buffers: [{ byteLength: packed }, { byteLength: unpacked, extensions: { [MESHOPT]: { fallback: true } } }],
};
const text = Buffer.from(JSON.stringify(json)), head = Buffer.concat([text, Buffer.alloc(align4(text.length) - text.length, 0x20)]);
const words = (...values) => Buffer.from(Uint32Array.from(values).buffer);
fs.mkdirSync(`${TO}/tex`, { recursive: true });
fs.mkdirSync(`${TO}/sounds`, { recursive: true });
fs.writeFileSync(`${TO}/robot.glb`, Buffer.concat([words(0x46546c67, 2, 28 + head.length + packed), words(head.length, 0x4e4f534a), head, words(packed, 0x004e4942), ...chunks]));
for (const { uri } of source.images) fs.copyFileSync(`${FROM}/${uri}`, `${TO}/tex/${path.basename(uri)}`);
// The game's boosters never run dry; only the model sheet plays that sound.
const sounds = JSON.parse(fs.readFileSync(`${FROM}/audio/robot/sounds.json`, 'utf8'));
const unused = sounds.shots.splutter;
delete sounds.shots.splutter;
for (const name of fs.readdirSync(`${FROM}/audio/robot`)) if (!unused.includes(name)) fs.copyFileSync(`${FROM}/audio/robot/${name}`, `${TO}/sounds/${name}`);
fs.writeFileSync(`${TO}/sounds/sounds.json`, `${JSON.stringify(sounds, null, 2)}\n`);
console.log(`robot.glb ${(file.length / 1024).toFixed(0)} → ${(fs.statSync(`${TO}/robot.glb`).size / 1024).toFixed(0)} kB`);
