import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { lowOnes, splitLeaves } from './leaves';

/** A box of leaves standing between two heights, `x` along. */
const clump = (x: number, from: number, to: number): THREE.BufferGeometry => new THREE.BoxGeometry(0.1, to - from, 0.1).translate(x, (from + to) / 2, 0);
const triangles = (geometry: THREE.BufferGeometry | null): number => (geometry ? geometry.index!.count / 3 : 0);

describe('splitLeaves', () => {
  it('takes the hedge and leaves the tree, the window box and the wall', () => {
    const meshes = [
      { geometry: clump(0, 0, 0.15), material: 'leaves' },
      { geometry: clump(1, 0.1, 0.6), material: 'leaves' },
      { geometry: clump(2, 0.18, 0.24), material: 'leafcard' },
      { geometry: clump(3, 0, 0.1), material: 'brick' },
    ];
    expect(splitLeaves('townhouse', meshes).map(({ leaves, rest }) => [triangles(leaves), triangles(rest)])).toEqual([[12, 0], [0, 12], [0, 12], [0, 12]]);
  });

  it('knows the leaves of the atlas only in the classic car parks', () => {
    const geometry = clump(0, 0, 0.1);
    geometry.getAttribute('uv').array.fill(0.96);
    const mesh = [{ geometry, material: 'colormap' }];
    expect(triangles(splitLeaves('parking-small', mesh)[0].leaves)).toBe(12);
    expect(splitLeaves('cottage', mesh)[0].leaves).toBeNull();
  });
});

describe('lowOnes', () => {
  it('counts a chain of touching leaves as one plant, in any order', () => {
    expect(lowOnes([[0, 0, 0, 1, 0.1, 1], [5, 0, 0, 6, 0.1, 1], [0, 0.18, 0, 1, 0.5, 1], [0, 0.09, 0, 1, 0.2, 1]])).toEqual([false, true, false, false]);
  });
});
