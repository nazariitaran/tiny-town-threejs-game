/** Each look's surface table against its GLBs, normalised as ModelLibrary does. */
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { LOOKS, type LookDef } from '../catalog/looks';
import { ROUNDABOUT_ISLAND_MODEL, type ModelId } from '../catalog/models';
import { OBJECT_KINDS, OBJECTS } from '../catalog/objects';
import { CELL_SIZE } from '../game/config';
import { hasJitter } from '../render/objectPose';
import { createGlbLoader, loadNormalised } from '../testing/gltfNode';
import { TownState } from '../town/TownState';
import type { TownChange } from '../town/types';
import { CLASSIC_SPLASH, rasterSplashSurface, SPLASH_GROUND, SPLASH_ROAD, SPLASH_SURFACE_STRIDE, SPLASH_TEXELS_PER_CELL, type SurfaceShape } from './splashSurface';

const SPLASH_LOOKS: readonly LookDef[] = Object.values(LOOKS);
const SHAPED = Object.keys(CLASSIC_SPLASH.shapes) as ModelId[];
/** Overlapping land shapes, each drawn over the last: checked as a whole, not shape by shape. */
const LAYERED: readonly ModelId[] = ['roundabout'];
const FLAT = SHAPED.filter((model) => !LAYERED.includes(model));
const loaded = new Map<LookDef, Map<ModelId, THREE.Object3D>>();

beforeAll(async () => {
  const load = await createGlbLoader();
  for (const look of SPLASH_LOOKS) {
    const roots = new Map<ModelId, THREE.Object3D>();
    for (const id of [...SHAPED, 'road-straight', ROUNDABOUT_ISLAND_MODEL, 'roundabout-corner-grass'] as ModelId[]) roots.set(id, await loadNormalised(load, look.models[id]));
    loaded.set(look, roots);
  }
}, 60_000);

/** Vertices of the model's upward-facing triangles that lie flat at height `y`. */
function flatVertices(root: THREE.Object3D, y: number): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const normal = new THREE.Vector3();
  const edge = new THREE.Vector3();
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    const position = mesh.geometry.getAttribute('position');
    const index = mesh.geometry.index;
    const count = index ? index.count : position.count;
    // The town stadium's concrete lies level with its pitch, outside the bowl.
    if ((mesh.material as THREE.Material).name === 'concrete') return;
    for (let i = 0; i < count; i += 3) {
      for (let k = 0; k < 3; k += 1) v[k].fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld);
      if (v.some((p) => Math.abs(p.y - y) > 1e-3)) continue;
      normal.subVectors(v[1], v[0]).cross(edge.subVectors(v[2], v[0]));
      if (normal.y <= 1e-9) continue;
      out.push(...v.map((p) => p.clone()));
    }
  });
  return out;
}

function inside(shape: SurfaceShape, x: number, z: number, margin: number): boolean {
  if ('rect' in shape) {
    const [x0, z0, x1, z1] = shape.rect;
    return x >= x0 - margin && x <= x1 + margin && z >= z0 - margin && z <= z1 + margin;
  }
  const [cx, cz, r] = shape.circle;
  return Math.hypot(x - cx, z - cz) <= r + margin;
}

describe.each(SPLASH_LOOKS)('splash surface shapes of the $id look', (look) => {
  const { surfaces, shapes } = look.splash;
  const root = (id: ModelId): THREE.Object3D => loaded.get(look)!.get(id)!;

  it('has the same surfaces and shaped models as every other look', () => {
    expect(surfaces.map((s) => s.water)).toEqual(CLASSIC_SPLASH.surfaces.map((s) => s.water));
    expect(Object.keys(shapes).sort()).toEqual([...SHAPED].sort());
  });

  it('belong to one-model kinds drawn without stretch, jitter or style scale', () => {
    for (const model of SHAPED) {
      const kinds = OBJECT_KINDS.filter((kind) => OBJECTS[kind].models.includes(model));
      expect(kinds, model).toHaveLength(1);
      const def = OBJECTS[kinds[0]];
      expect(def.models, model).toEqual([model]);
      expect(def.height, model).toBeUndefined();
      expect(def.footprints, model).toBeUndefined();
      expect(hasJitter(def), model).toBe(false);
      expect(look.styles[model]?.scale, model).toBeUndefined();
      expect(look.models[model].offset, model).toBeUndefined();
    }
  });

  it('lie inside their footprint', () => {
    for (const model of SHAPED) {
      const def = OBJECTS[OBJECT_KINDS.find((kind) => OBJECTS[kind].models.includes(model))!];
      const hx = (def.footprint[0] * CELL_SIZE) / 2;
      const hz = (def.footprint[1] * CELL_SIZE) / 2;
      for (const shape of shapes[model]!) {
        const [x0, z0, x1, z1] = 'rect' in shape ? shape.rect : [shape.circle[0] - shape.circle[2], shape.circle[1] - shape.circle[2], shape.circle[0] + shape.circle[2], shape.circle[1] + shape.circle[2]];
        expect(x0 >= -hx && x1 <= hx && z0 >= -hz && z1 <= hz, `${model} ${JSON.stringify(shape)}`).toBe(true);
      }
    }
  });

  it('match a flat surface of the model at their height, covering it and no more', () => {
    for (const model of FLAT) {
      for (const shape of shapes[model]!) {
        const label = `${model} ${JSON.stringify(shape)}`;
        const vertices = flatVertices(root(model), surfaces[shape.id].top);
        expect(vertices.length, label).toBeGreaterThan(0);
        for (const p of vertices) expect(inside(shape, p.x, p.z, 1e-3), `${label}: (${p.x.toFixed(3)}, ${p.z.toFixed(3)})`).toBe(true);
        if ('rect' in shape) {
          const box = new THREE.Box3().setFromPoints(vertices);
          const [x0, z0, x1, z1] = shape.rect;
          for (const [a, b] of [[x0, box.min.x], [z0, box.min.z], [x1, box.max.x], [z1, box.max.z]]) expect(Math.abs(a - b), label).toBeLessThan(0.01);
        } else {
          const [cx, cz, r] = shape.circle;
          const reach = Math.max(...vertices.map((p) => Math.hypot(p.x - cx, p.z - cz)));
          expect(r - reach, label).toBeLessThan(0.01);
        }
      }
    }
  });

  it('are seen from above: rain falling inside a shape often lands first on its surface', () => {
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    const from = new THREE.Vector3();
    for (const model of FLAT) {
      for (const shape of shapes[model]!) {
        const [x0, z0, x1, z1] = 'rect' in shape ? shape.rect : [shape.circle[0] - shape.circle[2], shape.circle[1] - shape.circle[2], shape.circle[0] + shape.circle[2], shape.circle[1] + shape.circle[2]];
        let samples = 0;
        let hits = 0;
        for (let i = 0; i < 40; i += 1) {
          for (let j = 0; j < 40; j += 1) {
            const x = x0 + ((i + 0.5) / 40) * (x1 - x0);
            const z = z0 + ((j + 0.5) / 40) * (z1 - z0);
            if (!inside(shape, x, z, 0)) continue;
            samples += 1;
            ray.set(from.set(x, 10, z), down);
            // Falling water is see-through and lets the rain past.
            const hit = ray.intersectObject(root(model), true).find(({ object }) => ((object as THREE.Mesh).material as THREE.Material).name !== 'falls');
            if (hit && Math.abs(hit.point.y - surfaces[shape.id].top) < 1e-3) hits += 1;
          }
        }
        expect(hits / samples, `${model} ${JSON.stringify(shape)}`).toBeGreaterThan(0.4);
      }
    }
  });

  it('give the roundabout road rings on its asphalt and ground rings on its kerbs, island and corners', () => {
    // As TownRenderer draws it: the island at its centre and a grass wedge (the north-west one, turned) in each corner block.
    const whole = new THREE.Group();
    whole.add(root('roundabout').clone(), root(ROUNDABOUT_ISLAND_MODEL).clone());
    for (let k = 0; k < 4; k += 1) {
      const turn = new THREE.Group();
      turn.rotation.y = (k * Math.PI) / 2;
      const wedge = root('roundabout-corner-grass').clone();
      wedge.position.set(-CELL_SIZE * 2, 0, -CELL_SIZE * 2);
      turn.add(wedge);
      whole.add(turn);
    }
    whole.updateMatrixWorld(true);

    const town = new TownState(64, 64);
    const anchor = { x: 20, z: 22 };
    const [w, d] = OBJECTS.roundabout.footprint;
    const changes: TownChange[] = [];
    for (let z = anchor.z; z < anchor.z + d; z += 1) {
      for (let x = anchor.x; x < anchor.x + w; x += 1) changes.push({ layer: 'ground', cell: { x, z }, before: 'field', after: 'road' });
    }
    changes.push({ layer: 'object', op: 'add', object: { id: 1, kind: 'roundabout', anchor, rotation: 0, variant: 0 } });
    town.applyChanges(changes);
    const stride = SPLASH_SURFACE_STRIDE;
    const map = new Uint8Array(stride * stride);
    rasterSplashSurface(town, map, stride, look.splash);

    const T = SPLASH_TEXELS_PER_CELL;
    const unit = CELL_SIZE / T;
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    const from = new THREE.Vector3();
    const tally = { road: 0, roadAgrees: 0, ground: 0, groundAgrees: 0 };
    for (let tz = anchor.z * T; tz < (anchor.z + d) * T; tz += 1) {
      for (let tx = anchor.x * T; tx < (anchor.x + w) * T; tx += 1) {
        // Texel centre in model space; the footprint's centre is a texel corner.
        const x = (tx + 0.5 - (anchor.x + w / 2) * T) * unit;
        const z = (tz + 0.5 - (anchor.z + d / 2) * T) * unit;
        ray.set(from.set(x, 10, z), down);
        // What stands on the island (a tree, in the town look) is no surface.
        const hit = ray.intersectObject(whole, true).find((h) => h.point.y < surfaces[SPLASH_GROUND].top + 0.009)!;
        expect(hit, `(${x}, ${z})`).toBeDefined();
        const id = map[tz * stride + tx];
        if (Math.abs(hit.point.y - surfaces[SPLASH_ROAD].top) < 1e-3) {
          tally.road += 1;
          if (id === SPLASH_ROAD) tally.roadAgrees += 1;
        } else {
          expect(Math.abs(hit.point.y - surfaces[SPLASH_GROUND].top), `(${x}, ${z})`).toBeLessThan(0.009);
          tally.ground += 1;
          if (id === SPLASH_GROUND) tally.groundAgrees += 1;
        }
      }
    }
    expect(tally.road + tally.ground).toBe(w * d * T * T);
    expect(tally.roadAgrees / tally.road, JSON.stringify(tally)).toBeGreaterThanOrEqual(0.9);
    expect(tally.groundAgrees / tally.ground, JSON.stringify(tally)).toBeGreaterThanOrEqual(0.9);
  });

  it('puts road rings over the asphalt', () => {
    expect(flatVertices(root('road-straight'), surfaces[SPLASH_ROAD].top).length).toBeGreaterThan(0);
  });
});
