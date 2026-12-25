/** The hedges and bushes that are part of a bigger model, and give way to the robot like the ones that stand alone. */
import * as THREE from 'three';
import type { ModelId } from '../catalog/models';

export const LEAFY: ReadonlySet<ModelId> = new Set<ModelId>(['parking-small', 'parking-medium', 'parking-large']);

const LEAF_MATERIALS: ReadonlySet<string> = new Set(['leaves', 'leafcard']);

/** `u`, `v`: a point's place in the texture. The classic models have one atlas for everything, with the leaves in a corner (`UV` in scripts/build-parking.py). */
export function isLeaf(material: string, u: number, v: number): boolean {
  return LEAF_MATERIALS.has(material) || (material === 'colormap' && u > 0.94 && v > 0.75);
}

/** Takes a mesh of a leafy model apart, by triangle; null for a side with none. The geometry stays as it was. */
export function splitLeaves(geometry: THREE.BufferGeometry, material: string): { leaves: THREE.BufferGeometry | null; rest: THREE.BufferGeometry | null } {
  const { index } = geometry;
  const uv = geometry.getAttribute('uv');
  const sides: [number[], number[]] = [[], []];
  const count = index ? index.count : geometry.getAttribute('position').count;
  for (let i = 0; i < count; i += 3) {
    const corners = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k));
    sides[isLeaf(material, uv.getX(corners[0]), uv.getY(corners[0])) ? 0 : 1].push(...corners);
  }
  const [leaves, rest] = sides.map((corners) => {
    if (corners.length === 0) return null;
    const part = geometry.clone();
    part.setIndex(corners);
    return part;
  });
  return { leaves, rest };
}
