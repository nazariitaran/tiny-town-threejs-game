/**
 * Checks that the road models (rotationOffset + roadTiles rotation) connect exactly the neighbours
 * of every one of the 16 masks: a side is "open" when the road surface (y ≤ 0.012, below the 0.02
 * kerb) reaches that cell edge on both sides of its middle and nothing kerb-high stands in between.
 * Both sides, not the middle: the zebra crossroad is one surface quad per arm, with no vertex there.
 * Car-park joints must connect like their piece and keep its centre line except towards the lot.
 */
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { LOOKS, type LookDef } from '../catalog/looks';
import { ROAD_JOINT_MODELS, ROAD_PIECE_MODELS, ZEBRA_JOINT_MODELS, ZEBRA_PIECE_MODELS, type ModelId } from '../catalog/models';
import { createGlbLoader, loadNormalised } from '../testing/gltfNode';
import { isLanePaint } from '../testing/lookSurfaces';
import { roadJointFor, roadTileFor, rotateMask } from '../town/roadTiles';

interface RoadVertices {
  all: Map<ModelId, THREE.Vector3[]>;
  /** The vertices of lane paint. */
  paint: Map<ModelId, THREE.Vector3[]>;
}

const ROAD_LOOKS: readonly LookDef[] = Object.values(LOOKS);
const vertices = new Map<LookDef, RoadVertices>();

const JOINTS = [ROAD_JOINT_MODELS, ZEBRA_JOINT_MODELS].flatMap((table) => Object.values(table).flatMap((byLots) => Object.values(byLots)));

beforeAll(async () => {
  const load = await createGlbLoader();
  for (const look of ROAD_LOOKS) {
    const entry: RoadVertices = { all: new Map(), paint: new Map() };
    for (const id of new Set([...Object.values(ROAD_PIECE_MODELS), 'road-crossing' as const, ...JOINTS])) {
      const root = await loadNormalised(load, look.models[id]);
      const list: THREE.Vector3[] = [];
      const painted: THREE.Vector3[] = [];
      root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const pos = mesh.geometry.getAttribute('position');
        for (let i = 0; i < pos.count; i += 1) {
          const p = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
          list.push(p);
          if (isLanePaint(look, mesh, i)) painted.push(p);
        }
      });
      entry.all.set(id, list);
      entry.paint.set(id, painted);
    }
    vertices.set(look, entry);
  }
}, 60_000);

/** Open sides (N=1, E=2, S=4, W=8) of a model after `rotation` quarter turns CCW. */
function openMask(look: LookDef, id: ModelId, rotation: number): number {
  const turn = new THREE.Matrix4().makeRotationY((rotation * Math.PI) / 2);
  const sides: Array<[number, number, number]> = [[1, 0, -1], [2, 1, 0], [4, 0, 1], [8, -1, 0]];
  // Per side: highest vertex across the middle (|along| < 0.35), and whether low surface vertices
  // reach the edge left and right of the middle.
  const maxY = new Map<number, number>();
  const lowLeft = new Set<number>();
  const lowRight = new Set<number>();
  const v = new THREE.Vector3();
  for (const p of vertices.get(look)!.all.get(id)!) {
    v.copy(p).applyMatrix4(turn);
    for (const [bit, dx, dz] of sides) {
      const across = dx ? v.x * dx : v.z * dz;
      const along = dx ? v.z : v.x;
      if (across <= 0.45 || Math.abs(along) >= 0.35) continue;
      maxY.set(bit, Math.max(maxY.get(bit) ?? -1, v.y));
      if (v.y <= 0.012 && along <= 0) lowLeft.add(bit);
      if (v.y <= 0.012 && along >= 0) lowRight.add(bit);
    }
  }
  let mask = 0;
  for (const [bit, y] of maxY) if (y <= 0.012 && lowLeft.has(bit) && lowRight.has(bit)) mask |= bit;
  return mask;
}

/** Sides (N=1, E=2, S=4, W=8) along which a centre line (0.02 wide, 0.03 in the town look) runs out past the junction, after `rotation` quarter turns. */
function centreLineSides(look: LookDef, id: ModelId, rotation: number): number {
  const turn = new THREE.Matrix4().makeRotationY((rotation * Math.PI) / 2);
  const sides: Array<[number, number, number]> = [[1, 0, -1], [2, 1, 0], [4, 0, 1], [8, -1, 0]];
  const v = new THREE.Vector3();
  let mask = 0;
  for (const p of vertices.get(look)!.paint.get(id)!) {
    v.copy(p).applyMatrix4(turn);
    for (const [bit, dx, dz] of sides) {
      const along = dx ? v.x * dx : v.z * dz;
      const across = dx ? v.z : v.x;
      if (Math.abs(across) <= 0.0155 && along > 0.05) mask |= bit;
    }
  }
  return mask;
}

describe.each(ROAD_LOOKS)('car-park joints of the $id look', (look) => {
  it.each(Array.from({ length: 15 }, (_, i) => i + 1))('mask %i: every set of lot sides has a joint that connects like the piece and drops only those centre lines', (mask) => {
    const tile = roadTileFor(mask);
    const base = centreLineSides(look, ROAD_PIECE_MODELS[tile.piece], tile.rotation);
    expect(base, `${tile.piece} has its centre lines`).toBe(mask);
    for (let plain = mask; plain > 0; plain = (plain - 1) & mask) {
      const joint = roadJointFor(mask, plain);
      expect(joint.piece).toBe(tile.piece);
      expect(rotateMask(joint.plain, joint.rotation), `plain ${plain}`).toBe(plain);
      const id = ROAD_JOINT_MODELS[joint.piece]?.[joint.plain];
      expect(id, `${joint.piece} lots ${joint.plain}`).toBeDefined();
      expect(openMask(look, id!, joint.rotation), `${id} r${joint.rotation} connects`).toBe(mask);
      expect(centreLineSides(look, id!, joint.rotation), `${id} r${joint.rotation} lines`).toBe(mask & ~plain);
    }
  });

  it('the zebra straight beside a lot keeps its stripes and loses the centre line towards it', () => {
    for (const mask of [1 | 4, 2 | 8]) {
      const tile = roadTileFor(mask);
      for (let plain = mask; plain > 0; plain = (plain - 1) & mask) {
        const joint = roadJointFor(mask, plain);
        const id = ZEBRA_JOINT_MODELS.straight![joint.plain];
        expect(openMask(look, id, joint.rotation)).toBe(mask);
        expect(centreLineSides(look, id, joint.rotation)).toBe(centreLineSides(look, ZEBRA_PIECE_MODELS.straight!, tile.rotation) & ~plain);
        // Stripes and edge lines stay: only centre-line paint changes.
        const lost = vertices.get(look)!.paint.get(ZEBRA_PIECE_MODELS.straight!)!.length - vertices.get(look)!.paint.get(id)!.length;
        expect(lost).toBeLessThanOrEqual(8);
      }
    }
  });
});

describe.each(ROAD_LOOKS)('road models of the $id look connect every mask', (look) => {
  it.each(Array.from({ length: 16 }, (_, mask) => mask))('mask %i', (mask) => {
    const { piece, rotation } = roadTileFor(mask);
    expect(openMask(look, ROAD_PIECE_MODELS[piece], rotation), `${piece} r${rotation}`).toBe(mask);
  });
});

describe('the pieces that finish off a road tile', () => {
  /** Area of what faces up, seen from above. */
  const areaFromAbove = (root: THREE.Object3D): number => {
    let area = 0;
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    root.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      const index = mesh.geometry.index!;
      const position = mesh.geometry.getAttribute('position');
      for (let i = 0; i < index.count; i += 3) {
        [a, b, c].forEach((v, k) => v.fromBufferAttribute(position, index.getX(i + k)).applyMatrix4(mesh.matrixWorld));
        area += Math.max(0, ((b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z)) / 2);
      }
    });
    return area;
  };

  const BENDS: ModelId[] = ['road-corner', ...Object.values(ROAD_JOINT_MODELS.corner!)];
  const cases = ROAD_LOOKS.filter((look) => look.roadExtras).flatMap((look) => (['bendGrass', 'bendPaved', 'bendSlabs'] as const).map((kind) => ({ look, kind, spec: look.roadExtras![kind], name: look.id })));

  it.each(cases)('$name: $kind completes every bend to a whole block, at ground level', async ({ look, spec }) => {
    const load = await createGlbLoader();
    const fill = await loadNormalised(load, spec);
    const box = new THREE.Box3().setFromObject(fill);
    expect(box.min.y).toBeCloseTo(0.02, 4);
    expect(box.max.y).toBeCloseTo(0.02, 4);
    for (const id of BENDS) expect(areaFromAbove(await loadNormalised(load, look.models[id])) + areaFromAbove(fill), id).toBeCloseTo(1, 3);
  });
});
