/** The hedges, beds and bushes that are part of a bigger model, and give way to the robot like the ones that stand alone. */
import * as THREE from 'three';
import type { ModelId } from '../catalog/models';

export const LEAFY: ReadonlySet<ModelId> = new Set<ModelId>([
  'parking-small', 'parking-medium', 'parking-large', 'swimming-pool',
  'cottage', 'townhouse', 'townhouse-alt', 'bungalow', 'bungalow-l', 'family-home', 'big-house-d', 'big-house-n',
  'garage-house-c', 'garage-house-o', 'garage-house-s', 'garage-house-u',
]);

const LEAF_MATERIALS: ReadonlySet<string> = new Set(['leaves', 'leafcard']);
/** The classic car parks have one atlas for everything, with the leaves in a corner (`UV` in scripts/build-parking.py). */
const isLeaf = (id: ModelId, material: string, u: number, v: number): boolean =>
  LEAF_MATERIALS.has(material) || (id.startsWith('parking-') && material === 'colormap' && u > 0.94 && v > 0.75);

/** World units. Leaves that hang together and start higher, or reach higher, are a tree, a climber or a window box: they stand firm. */
const STARTS = 0.12;
const REACHES = 0.27;
/** Leaves this close hang together. */
const JOIN = 0.002;

type Bounds = [x0: number, y0: number, z0: number, x1: number, y1: number, z1: number];

/** Which triangles are part of something low, given the bounds of each. */
export function lowOnes(bounds: readonly Bounds[]): boolean[] {
  const low = new Array<boolean>(bounds.length).fill(false);
  const left = new Set(bounds.keys());
  for (const first of left) {
    left.delete(first);
    const clump = [first];
    for (const at of clump) {
      const a = bounds[at];
      for (const other of left) {
        const b = bounds[other];
        if (![0, 1, 2].every((k) => a[k] <= b[k + 3] + JOIN && b[k] <= a[k + 3] + JOIN)) continue;
        left.delete(other);
        clump.push(other);
      }
    }
    if (Math.min(...clump.map((i) => bounds[i][1])) > STARTS || Math.max(...clump.map((i) => bounds[i][4])) > REACHES) continue;
    for (const i of clump) low[i] = true;
  }
  return low;
}

export interface LeafySplit {
  leaves: THREE.BufferGeometry | null;
  rest: THREE.BufferGeometry | null;
}

/** Takes the meshes of a leafy model (in world units, standing on y = 0) apart into what gives way and what does not; null for a side with nothing. The meshes stay as they were. */
export function splitLeaves(id: ModelId, meshes: ReadonlyArray<{ geometry: THREE.BufferGeometry; material: string }>): LeafySplit[] {
  const triangles = meshes.map(({ geometry }) => {
    const index = geometry.index ? Array.from(geometry.index.array) : Array.from({ length: geometry.getAttribute('position').count }, (_, i) => i);
    return Array.from({ length: index.length / 3 }, (_, i) => index.slice(i * 3, i * 3 + 3));
  });
  const leafy: { mesh: number; triangle: number }[] = [];
  const bounds: Bounds[] = [];
  meshes.forEach(({ geometry, material }, mesh) => {
    const uv = geometry.getAttribute('uv');
    const at = geometry.getAttribute('position');
    triangles[mesh].forEach((corners, triangle) => {
      if (!isLeaf(id, material, uv?.getX(corners[0]) ?? 0, uv?.getY(corners[0]) ?? 0)) return;
      const span = (pick: (...values: number[]) => number): number[] => [0, 1, 2].map((k) => pick(...corners.map((c) => at.getComponent(c, k))));
      leafy.push({ mesh, triangle });
      bounds.push([...span(Math.min), ...span(Math.max)] as Bounds);
    });
  });
  const soft = meshes.map(() => new Set<number>());
  lowOnes(bounds).forEach((low, i) => low && soft[leafy[i].mesh].add(leafy[i].triangle));
  return meshes.map(({ geometry }, mesh) => {
    const part = (corners: number[]): THREE.BufferGeometry | null => {
      if (corners.length === 0) return null;
      const copy = geometry.clone();
      copy.setIndex(corners);
      return copy;
    };
    return {
      leaves: part(triangles[mesh].filter((_, i) => soft[mesh].has(i)).flat()),
      rest: part(triangles[mesh].filter((_, i) => !soft[mesh].has(i)).flat()),
    };
  });
}
