import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { sliceAlong } from './slices';

const area = (geometry: THREE.BufferGeometry): number => {
  const at = geometry.getAttribute('position');
  const triangle = new THREE.Triangle();
  let sum = 0;
  for (let i = 0; i < at.count; i += 3) sum += triangle.setFromAttributeAndIndices(at, i, i + 1, i + 2).getArea();
  return sum;
};

describe('sliceAlong', () => {
  it.each(['x', 'z'] as const)('keeps the surface and its attributes, with no triangle across a cut and every edge shared by two (%s)', (axis) => {
    const box = new THREE.BoxGeometry(...(axis === 'x' ? ([0.5, 0.2, 0.1] as const) : ([0.1, 0.2, 0.5] as const)));
    const cut = sliceAlong(axis, box, 0.07);
    expect(Object.keys(cut.attributes).sort()).toEqual(['normal', 'position', 'uv']);
    expect(area(cut)).toBeCloseTo(area(box.toNonIndexed()), 6);
    const at = cut.getAttribute('position');
    const edges = new Map<string, number>();
    const key = (i: number): string => [at.getX(i), at.getY(i), at.getZ(i)].map((v) => Math.round(v * 1e5)).join();
    for (let i = 0; i < at.count; i += 3) {
      const xs = [0, 1, 2].map((k) => (axis === 'x' ? at.getX(i + k) : at.getZ(i + k)));
      expect(Math.floor(Math.min(...xs) / 0.07 + 1e-4)).toBe(Math.ceil(Math.max(...xs) / 0.07 - 1e-4) - 1);
      for (let k = 0; k < 3; k += 1) {
        const edge = [key(i + k), key(i + ((k + 1) % 3))].sort().join('|');
        edges.set(edge, (edges.get(edge) ?? 0) + 1);
      }
    }
    expect([...edges.values()].every((n) => n === 2)).toBe(true);
  });
});
