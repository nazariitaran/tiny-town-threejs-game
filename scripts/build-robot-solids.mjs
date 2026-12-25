// Measures what the robot bumps into and stands on: turns the models of each look into upright boxes and writes
// public/assets/robot/solids-<look>.json. Run it again after changing a model. Usage: node scripts/build-robot-solids.mjs
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { MeshoptDecoder } from 'meshoptimizer/decoder';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createServer } from 'vite';

const METRES = 8;
/** What the robot can pass beneath, in metres. */
const CLEARANCE = 1.9;
/** Samples across a box cell, so that a thin post is not missed. */
const FINE = 3;
/** Trunks of the trees, half their width in metres: the crowns are not solid. */
const TRUNKS = { oak: 0.42, pine: 0.3, birch: 0.2 };
const TRUNK_HEIGHT = 4;
/** One box round the whole model: their relief is too fine to matter. */
const PLAIN = new Set(['fence-low', 'fence-tall', 'postbox', 'mailbox', 'planter']);
/** Thin posts with things hanging off them: only the post is solid. */
const POSTS = new Set(['lamppost', 'traffic-light', 'bird-house']);
/** Stairs to drive up: measured boxes are too coarse for them. What lies in `clear` (x0 to x1, from z back) is left out for `boxes`; world units, heights from the model's origin. */
const cinemaStair = () => {
  const foot = -0.95, head = 0.2, end = 0.65, low = 0.02, deck = 0.58, inner = -0.616, outer = -0.96;
  // Under the upper part there is room to drive.
  const middle = -0.36, half = low + ((deck - low) * (middle - foot)) / (head - foot);
  const rail = 0.144, thick = 0.013, wall = -0.58;
  const along = (x0, x1, z0, z1, h, bottom) => [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, h, bottom];
  const up = (x0, x1, z0, z1, h0, h, bottom) => [(x0 + x1) / 2, (z0 + z1) / 2, z1 - z0, x1 - x0, h, bottom, h0, Math.PI / 2];
  return [
    up(foot, middle, outer, inner, low, half),
    up(middle, head, outer, inner, half, deck, half - 0.046),
    along(head, end, outer, inner, deck, 0.544),
    up(foot, middle, outer - thick, outer, low + rail, half + rail),
    up(middle, head, outer - thick, outer, half + rail, deck + rail, half - 0.046),
    along(head, end, outer - thick, outer, deck + rail, 0.544),
    along(foot, 1, inner, wall, 1.1),
    along(0.205, 0.643, outer - 0.008, outer + 0.006, 0.54),
  ];
};
const STAIRS = { town: { cinema: { clear: [-0.99, 1, -0.578], boxes: cinemaStair() } } };
/** Relief lower than this, in metres, is flat ground. */
const FLAT = 0.06;
/** ... and from here up it covers the grass. */
const COVER = 0.004;

globalThis.self ??= globalThis;
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { LOOKS } = await vite.ssrLoadModule('/src/catalog/looks.ts');
const { OBJECTS } = await vite.ssrLoadModule('/src/catalog/objects.ts');
const models = await vite.ssrLoadModule('/src/catalog/models.ts');
const { SEATS, onSeat } = await vite.ssrLoadModule('/src/fx/swingSeats.ts');
const { SOFT, SOFT_EDGES } = await vite.ssrLoadModule('/src/robot/spawn.ts');
const { LEAFY, splitLeaves } = await vite.ssrLoadModule('/src/render/leaves.ts');
const { GROUND_Y } = await vite.ssrLoadModule('/src/game/config.ts');
const manager = new THREE.LoadingManager();
manager.setURLModifier(() => 'data:image/png;base64,iVBORw0KGgo=');
const loader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder);

async function load(spec) {
  const bytes = fs.readFileSync(path.join('public', spec.url));
  const { scene } = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const root = new THREE.Group().add(scene);
  scene.scale.setScalar(spec.scale);
  scene.rotation.y = (spec.rotationOffset * Math.PI) / 2;
  root.updateMatrixWorld(true);
  const [ox, oy, oz] = spec.offset ?? [0, 0, 0];
  if (spec.nativeOrigin) scene.position.set(ox, oy, oz);
  else {
    const bounds = new THREE.Box3().setFromObject(root), centre = bounds.getCenter(new THREE.Vector3());
    scene.position.set(ox - centre.x, oy - bounds.min.y, oz - centre.z);
  }
  root.updateMatrixWorld(true);
  return root;
}

/** A leafy model in two: the hedges, beds and bushes that give way, and the rest. */
function apart(id, root) {
  const meshes = [];
  root.traverse((mesh) => mesh.isMesh && meshes.push({ geometry: mesh.geometry.clone().applyMatrix4(mesh.matrixWorld), material: mesh.material.name }));
  const sides = [new THREE.Group(), new THREE.Group()];
  for (const { leaves, rest } of splitLeaves(id, meshes)) {
    if (leaves) sides[0].add(new THREE.Mesh(leaves));
    if (rest) sides[1].add(new THREE.Mesh(rest));
  }
  return sides;
}

function triangles(root, [sx, sy, sz]) {
  const out = [], v = new THREE.Vector3();
  root.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const position = mesh.geometry.getAttribute('position'), index = mesh.geometry.index;
    const n = index ? index.count : position.count;
    for (let i = 0; i < n; i += 3) {
      const t = [];
      for (let k = 0; k < 3; k += 1) {
        v.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld);
        t.push(v.x * sx * METRES, (v.y * sy - GROUND_Y) * METRES, v.z * sz * METRES);
      }
      out.push(t);
    }
  });
  return out;
}

/** Fine where a wheel rolls, coarse where only the outline matters. */
const round = (h) => {
  const step = h < 0.3 ? 0.05 : h < 1.2 ? 0.15 : h < 4 ? 0.4 : 2;
  return +(Math.round(h / step) * step).toFixed(2);
};

/** Boxes [x, z, w, d, height, bottom?] in metres over ground level, in the model's own frame. */
function solids(tris, floor, coarse = 0, paved = null) {
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const t of tris) for (const k of [0, 3, 6]) [x0, x1, z0, z1] = [Math.min(x0, t[k]), Math.max(x1, t[k]), Math.min(z0, t[k + 2]), Math.max(z1, t[k + 2])];
  const cell = coarse || Math.min(0.5, Math.max(0.1, Math.max(x1 - x0, z1 - z0) / 60)), step = cell / FINE;
  const w = Math.max(1, Math.ceil((x1 - x0) / cell - 1e-6)), d = Math.max(1, Math.ceil((z1 - z0) / cell - 1e-6));
  const W = w * FINE, D = d * FINE;
  x0 = (x0 + x1) / 2 - (w * cell) / 2;
  z0 = (z0 + z1) / 2 - (d * cell) / 2;
  const hits = Array.from({ length: W * D }, () => []);
  for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of tris) {
    const area = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    if (Math.abs(area) < 1e-7) continue;
    const from = (v, o) => Math.max(0, Math.ceil((v - o) / step - 0.5)), to = (v, o, n) => Math.min(n - 1, Math.floor((v - o) / step - 0.5));
    for (let k = from(Math.min(az, bz, cz), z0); k <= to(Math.max(az, bz, cz), z0, D); k += 1) {
      for (let i = from(Math.min(ax, bx, cx), x0); i <= to(Math.max(ax, bx, cx), x0, W); i += 1) {
        const x = x0 + (i + 0.5) * step, z = z0 + (k + 0.5) * step;
        const u = ((z - az) * (cx - ax) - (x - ax) * (cz - az)) / area, v = ((bz - az) * (x - ax) - (bx - ax) * (z - az)) / area;
        if (u < -1e-9 || v < -1e-9 || u + v > 1 + 1e-9) continue;
        hits[k * W + i].push([ay + u * (by - ay) + v * (cy - ay), area > 0]);
      }
    }
  }
  const low = Array(w * d).fill(null), high = Array(w * d).fill(null), flat = Array(w * d).fill(null);
  hits.forEach((column, at) => {
    if (!column.length) return;
    const spans = [];
    let top = floor, under = null;
    // A top with no underside below it stands on what is beneath: hidden faces are not in the files.
    for (const [y, up] of column.sort((a, b) => a[0] - b[0])) {
      if (!up) under ??= y;
      else {
        spans.push([under ?? top, y]);
        top = y;
        under = null;
      }
    }
    let reach = floor, over = null;
    for (const [from, to] of spans) {
      if (over) over[1] = Math.max(over[1], to);
      else if (from - reach < CLEARANCE) reach = Math.max(reach, to);
      else over = [from, to];
    }
    const slot = Math.floor(Math.floor(at / W) / FINE) * w + Math.floor((at % W) / FINE);
    if (reach > floor + COVER && reach <= floor + FLAT) flat[slot] = 1;
    if (reach > floor + FLAT) low[slot] = Math.max(low[slot] ?? -Infinity, reach);
    if (over) high[slot] = high[slot] ? [Math.min(high[slot][0], over[0]), Math.max(high[slot][1], over[1])] : over;
  });
  let boxes = [];
  const merge = (keys, box) => {
    const used = new Uint8Array(w * d);
    for (;;) {
      // The largest rectangle left goes first: few, big boxes.
      let best = null;
      for (let k = 0; k < d; k += 1) {
        for (let i = 0; i < w; i += 1) {
          const key = keys[k * w + i];
          if (key === null || used[k * w + i]) continue;
          let wide = Infinity;
          for (let j = k; j < d && wide; j += 1) {
            let run = 0;
            while (run < wide && i + run < w && keys[j * w + i + run] === key && !used[j * w + i + run]) run += 1;
            wide = run;
            if (wide && (!best || wide * (j - k + 1) > best.w * best.d)) best = { i, k, w: wide, d: j - k + 1, key };
          }
        }
      }
      if (!best) return;
      for (let j = best.k; j < best.k + best.d; j += 1) used.fill(1, j * w + best.i, j * w + best.i + best.w);
      boxes.push([x0 + (best.i + best.w / 2) * cell, z0 + (best.k + best.d / 2) * cell, best.w * cell, best.d * cell, ...box(best.key)].map((v) => +v.toFixed(3)));
    }
  };
  if (paved) {
    merge(flat, () => []);
    paved.push(...boxes);
    boxes = [];
  }
  merge(low.map((h) => (h === null ? null : round(h))), (h) => [h]);
  merge(high.map((s) => (s ? `${round(s[1])}/${Math.floor(s[0] * 5) / 5}` : null)), (key) => key.split('/').map(Number));
  return boxes;
}

function wrapped(tris) {
  const [low, high] = [[Infinity, 0, Infinity], [-Infinity, 0, -Infinity]];
  for (const t of tris) for (let i = 0; i < 9; i += 1) [low[i % 3], high[i % 3]] = [Math.min(low[i % 3], t[i]), Math.max(high[i % 3], t[i])];
  return [[(low[0] + high[0]) / 2, (low[2] + high[2]) / 2, high[0] - low[0], high[2] - low[2], high[1]].map((v) => +v.toFixed(2))];
}

/** What stands a metre over the ground, as one tall box. */
function post(tris) {
  const at = [];
  for (const t of tris) {
    for (const [a, b] of [[0, 3], [3, 6], [6, 0]]) {
      const k = (1 - t[a + 1]) / (t[b + 1] - t[a + 1]);
      if (k >= 0 && k <= 1) at.push([t[a] + k * (t[b] - t[a]), t[a + 2] + k * (t[b + 2] - t[a + 2])]);
    }
  }
  const span = (i) => [Math.min(...at.map((p) => p[i])), Math.max(...at.map((p) => p[i]))];
  const [[x0, x1], [z0, z1]] = [span(0), span(1)];
  return [[(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, 4].map((v) => +v.toFixed(3))];
}

for (const look of Object.values(LOOKS)) {
  const table = {}, paved = {}, leafy = {};
  const add = async (key, spec, scale, floor, kind) => {
    const root = await load(spec);
    const [leaves, rest] = LEAFY.has(key) ? apart(key, root) : [null, root];
    let tris = triangles(rest, scale);
    if (leaves) {
      // Only where they are matters: as if all were a metre high, they merge into few boxes.
      const flat = triangles(leaves, scale).map((t) => t.map((v, k) => (k % 3 === 1 ? 1 : v)));
      if (flat.length) leafy[key] = solids(flat, 0, 0.2).map((box) => box.slice(0, 4));
    }
    // The seats give way.
    if (kind === 'swing') tris = tris.filter((t) => ![0, 3, 6].every((k) => onSeat(SEATS[look.id], t[k] / METRES, t[k + 1] / METRES + GROUND_Y)));
    const stairs = STAIRS[look.id]?.[key];
    if (stairs) {
      const [x0, x1, z1] = stairs.clear.map((v) => v * METRES);
      tris = tris.filter((t) => ![0, 3, 6].every((k) => t[k] > x0 && t[k] < x1 && t[k + 2] < z1));
    }
    table[key] = PLAIN.has(kind) ? wrapped(tris) : POSTS.has(kind) ? post(tris) : solids(tris, floor, 0, floor === 0 ? (paved[key] = []) : null);
    if (stairs) {
      const height = (y) => (y - GROUND_Y) * METRES;
      for (const [x, z, w, d, h, bottom, h0, turn] of stairs.boxes) {
        const box = [x * METRES, z * METRES, w * METRES, d * METRES, height(h), bottom ? height(bottom) : 0];
        table[key].push([...box, ...(turn ? [height(h0), turn] : [])].map((v) => +v.toFixed(3)));
      }
    }
    if (!paved[key]?.length) delete paved[key];
  };
  const road = -(GROUND_Y - look.splash.surfaces[1].top) * METRES;
  for (const def of Object.values(OBJECTS)) {
    if (SOFT.has(def.kind)) continue;
    for (const id of def.models) {
      const [x, y, z] = look.styles[id]?.scale ?? [1, 1, 1];
      const trunk = TRUNKS[def.kind];
      if (trunk) table[id] = [[0, 0, 2 * trunk, 2 * trunk, TRUNK_HEIGHT]];
      else await add(id, look.models[id], [x, y * (def.height ?? 1), z], def.roadFeature ? road : 0, def.kind);
    }
  }
  for (const [kind, id] of Object.entries(models.EDGE_MODELS)) if (!SOFT_EDGES.has(kind)) await add(id, look.models[id], look.styles[id]?.scale ?? [1, 1, 1], 0, kind);
  const roads = [models.ROAD_PIECE_MODELS, models.ZEBRA_PIECE_MODELS, models.ROAD_JOINT_MODELS, models.ZEBRA_JOINT_MODELS].flatMap((t) => JSON.stringify(t).match(/"road-[^"]+"/g).map((s) => JSON.parse(s)));
  for (const id of new Set(roads)) if (look.models[id]) await add(id, look.models[id], [1, 1, 1], road);
  const cars = [];
  for (const url of look.cars.urls) cars.push(solids(triangles(await load({ url, scale: look.cars.scale, rotationOffset: 0, offset: [0, GROUND_Y, 0] }), [1, 1, 1]), 0, 0.3));
  const file = `public/assets/robot/solids-${look.id}.json`;
  fs.writeFileSync(file, `${JSON.stringify({ road, models: table, paved, leafy, cars })}\n`);
  const counts = Object.entries(table).map(([id, b]) => [id, b.length]).sort((a, b) => b[1] - a[1]);
  console.log(look.id, `road ${road.toFixed(3)} m`, counts.length, 'models', counts.reduce((n, [, c]) => n + c, 0), 'boxes', Object.values(paved).flat().length, 'paved,', (fs.statSync(file).size / 1024).toFixed(0), 'kB', counts.slice(0, 40).map((c) => c.join(':')).join(' '));
}
await vite.close();
