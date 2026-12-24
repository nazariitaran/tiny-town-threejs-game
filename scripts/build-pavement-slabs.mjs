#!/usr/bin/env node
/**
 * Builds the classic look's slab pavement in public/assets/models/roads/:
 *   pavement-slabs.glb           one 0.5 cell
 *   roundabout-corner-slabs.glb  the wedge of roundabout-corner.glb
 *
 *   node scripts/build-pavement-slabs.mjs
 *
 * Slabs and joints are faces side by side in one plane, at the level of every other ground (y 0.02), so nothing stands
 * up or flickers. The slabs lie in a plain grid because the wedge is drawn in quarter turns. Every face samples one texel
 * of the roads' colormap.png, light enough for the renderer's warm stone tint.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const roads = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/assets/models/roads');
const TOP = 0.02;
const SLAB = 0.25;
/** Half a joint's width; a slab's edge lies this far inside its grid square. */
const JOINT = 0.007;
/** Texels of the colour atlas (UV, v down): slab a0a8c9, as the plain pavement; joint 8e95b3. */
const SLAB_UV = [0.40625, 0.625];
const JOINT_UV = [0.40625, 0.875];

/** Upward and outward triangles of a GLB's one primitive, as [a, b, c] of [x, y, z]. */
function triangles(file) {
  const b = fs.readFileSync(file);
  const length = b.readUInt32LE(12);
  const json = JSON.parse(b.subarray(20, 20 + length).toString('utf8'));
  const bin = b.subarray(28 + length);
  const { attributes, indices } = json.meshes[0].primitives[0];
  const at = (accessor) => (json.bufferViews[accessor.bufferView].byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const position = json.accessors[attributes.POSITION];
  const index = json.accessors[indices];
  const vertex = (i) => [0, 1, 2].map((k) => bin.readFloatLE(at(position) + i * 12 + k * 4));
  const out = [];
  for (let t = 0; t < index.count; t += 3) out.push([0, 1, 2].map((k) => vertex(bin.readUInt16LE(at(index) + (t + k) * 2))));
  return out;
}

/** The part of a polygon of [x, z] with `axis` at least (sign 1) or at most (sign -1) `limit`. */
function clip(polygon, axis, limit, sign) {
  const out = [];
  polygon.forEach((p, i) => {
    const q = polygon[(i + 1) % polygon.length];
    const a = (p[axis] - limit) * sign;
    const b = (q[axis] - limit) * sign;
    if (a >= 0) out.push(p);
    if ((a > 0 && b < 0) || (a < 0 && b > 0)) {
      const r = [...p];
      r[axis] = limit;
      r[1 - axis] = p[1 - axis] + ((q[1 - axis] - p[1 - axis]) * a) / (a - b);
      out.push(r);
    }
  });
  return out;
}

/** Cuts a flat outline into slabs and joints: strips of x, then of z. */
function pave(polygon, emit) {
  const cuts = [];
  for (let k = -2; k <= 2; k += 1) cuts.push(k * SLAB - JOINT, k * SLAB + JOINT);
  const strips = cuts.slice(1).map((to, i) => ({ from: cuts[i], to, joint: i % 2 === 0 }));
  for (const x of strips) {
    const column = clip(clip(polygon, 0, x.from, 1), 0, x.to, -1);
    // A joint that runs the whole way is one face.
    for (const z of x.joint ? [{ from: -Infinity, to: Infinity, joint: true }] : strips) {
      const piece = x.joint ? column : clip(clip(column, 1, z.from, 1), 1, z.to, -1);
      if (piece.length >= 3) emit(piece, x.joint || z.joint);
    }
  }
}

function build(name, polygons, walls) {
  const position = [];
  const normal = [];
  const uv = [];
  const index = [];
  const face = (corners, n, texel) => {
    const first = position.length / 3;
    for (const c of corners) {
      position.push(...c);
      normal.push(...n);
      uv.push(...texel);
    }
    for (let k = 1; k < corners.length - 1; k += 1) index.push(first, first + k, first + k + 1);
  };
  for (const polygon of polygons) {
    pave(polygon, (piece, joint) => {
      const area = piece.reduce((sum, [x, z], i) => sum + x * piece[(i + 1) % piece.length][1] - piece[(i + 1) % piece.length][0] * z, 0);
      if (Math.abs(area) < 1e-8) return;
      // Counter-clockwise seen from above is clockwise in (x, z).
      face((area < 0 ? piece : [...piece].reverse()).map(([x, z]) => [x, TOP, z]), [0, 1, 0], joint ? JOINT_UV : SLAB_UV);
    });
  }
  for (const { corners, n } of walls) face(corners, n, JOINT_UV);

  const floats = (values) => Buffer.from(Float32Array.from(values).buffer);
  const chunks = [floats(position), floats(normal), floats(uv), Buffer.from(Uint16Array.from(index).buffer)];
  if (chunks[3].length % 4) chunks[3] = Buffer.concat([chunks[3], Buffer.alloc(2)]);
  let byteOffset = 0;
  const bufferViews = chunks.map((chunk, i) => {
    const view = { buffer: 0, byteLength: chunk.length, byteOffset, target: i === 3 ? 34963 : 34962 };
    byteOffset += chunk.length;
    return view;
  });
  const count = position.length / 3;
  const bound = (pick) => [0, 1, 2].map((axis) => Math.fround(pick(...position.filter((_, i) => i % 3 === axis))));
  const json = {
    asset: { version: '2.0', generator: 'original model for Tiny Town' },
    scene: 0,
    scenes: [{ nodes: [0], name }],
    nodes: [{ mesh: 0, name }],
    materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0 }, doubleSided: true, name: 'colormap' }],
    meshes: [{ name, primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: 0 }] }],
    accessors: [
      { bufferView: 0, componentType: 5126, count, max: bound(Math.max), min: bound(Math.min), type: 'VEC3' },
      { bufferView: 1, componentType: 5126, count, type: 'VEC3' },
      { bufferView: 2, componentType: 5126, count, type: 'VEC2' },
      { bufferView: 3, componentType: 5123, count: index.length, type: 'SCALAR' },
    ],
    bufferViews,
    buffers: [{ byteLength: byteOffset }],
    textures: [{ sampler: 0, source: 0, name: 'colormap' }],
    images: [{ uri: 'Textures/colormap.png', name: 'colormap' }],
    samplers: [{ minFilter: 9987 }],
  };
  const text = Buffer.from(JSON.stringify(json), 'utf8');
  const head = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
  const words = (...values) => Buffer.from(Uint32Array.from(values).buffer);
  const bin = Buffer.concat(chunks);
  fs.writeFileSync(path.join(roads, `${name}.glb`), Buffer.concat([words(0x46546c67, 2, 28 + head.length + bin.length), words(head.length, 0x4e4f534a), head, words(bin.length, 0x004e4942), bin]));
  console.log(`${name}.glb: ${index.length / 3} triangles`);
}

const H = SLAB;
const side = (a, b, n) => ({ corners: [[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], TOP, b[1]], [a[0], TOP, a[1]]], n });
build('pavement-slabs', [[[-H, -H], [H, -H], [H, H], [-H, H]]], [
  side([-H, H], [H, H], [0, 0, 1]),
  side([H, H], [H, -H], [1, 0, 0]),
  side([H, -H], [-H, -H], [0, 0, -1]),
  side([-H, -H], [-H, H], [-1, 0, 0]),
]);

const wedge = triangles(path.join(roads, 'roundabout-corner.glb'));
const flat = wedge.filter((t) => t.every((v) => Math.abs(v[1] - TOP) < 1e-6));
const upright = wedge.filter((t) => !flat.includes(t));
build('roundabout-corner-slabs', flat.map((t) => t.map(([x, , z]) => [x, z])), upright.map((corners) => {
  const [a, b, c] = corners;
  const u = [0, 1, 2].map((k) => b[k] - a[k]);
  const v = [0, 1, 2].map((k) => c[k] - a[k]);
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const size = Math.hypot(...n);
  return { corners, n: n.map((k) => k / size + 0) };
}));
