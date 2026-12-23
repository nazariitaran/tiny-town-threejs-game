import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CELL_SIZE, GROUND_Y, plot, PLOT_DEPTH, PLOT_WIDTH, setPlotSize } from '../game/config';
import { createPlotBase, setFieldRaised, texturePlotBase } from './Terrain';
import { FIELD_Y, plotHalfX, plotHalfZ } from './terrainShape';

/** Heights of the six vertices of a cell's field quad, with the quad's XZ bounds. */
function cellQuad(mesh: THREE.Mesh, x: number, z: number): { ys: number[]; min: [number, number]; max: [number, number] } {
  const position = mesh.geometry.getAttribute('position');
  const first = (x * plot.depth + z) * 6;
  const ys: number[] = [];
  const min: [number, number] = [Infinity, Infinity];
  const max: [number, number] = [-Infinity, -Infinity];
  for (let i = first; i < first + 6; i += 1) {
    ys.push(position.getY(i));
    min[0] = Math.min(min[0], position.getX(i));
    min[1] = Math.min(min[1], position.getZ(i));
    max[0] = Math.max(max[0], position.getX(i));
    max[1] = Math.max(max[1], position.getZ(i));
  }
  return { ys, min, max };
}

describe('plot field', () => {
  it('starts at ground level everywhere, one quad per cell', () => {
    const mesh = createPlotBase();
    for (const [x, z] of [[0, 0], [5, 9], [PLOT_WIDTH - 1, PLOT_DEPTH - 1]]) {
      const quad = cellQuad(mesh, x, z);
      expect(quad.ys.every((y) => Math.abs(y - GROUND_Y) < 1e-6), `${x},${z}`).toBe(true);
      expect(quad.min[0]).toBeCloseTo(-plotHalfX() + x * CELL_SIZE, 5);
      expect(quad.min[1]).toBeCloseTo(-plotHalfZ() + z * CELL_SIZE, 5);
      expect(quad.max[0]).toBeCloseTo(-plotHalfX() + (x + 1) * CELL_SIZE, 5);
      expect(quad.max[1]).toBeCloseTo(-plotHalfZ() + (z + 1) * CELL_SIZE, 5);
    }
  });

  it('a painted cell drops to the bed and comes back, leaving its neighbours alone', () => {
    const mesh = createPlotBase();
    setFieldRaised(mesh, 5, 9, false);
    expect(cellQuad(mesh, 5, 9).ys.every((y) => Math.abs(y - FIELD_Y) < 1e-6)).toBe(true);
    for (const [x, z] of [[4, 9], [6, 9], [5, 8], [5, 10]]) expect(cellQuad(mesh, x, z).ys.every((y) => Math.abs(y - GROUND_Y) < 1e-6), `${x},${z}`).toBe(true);
    setFieldRaised(mesh, 5, 9, true);
    expect(cellQuad(mesh, 5, 9).ys.every((y) => Math.abs(y - GROUND_Y) < 1e-6)).toBe(true);
  });

  it('textured: every cell and the soil under them take the grass, the kerb and sides keep their own material', () => {
    const mesh = createPlotBase();
    const own = mesh.material;
    const grass = new THREE.MeshStandardMaterial();
    texturePlotBase(mesh, grass);
    expect(mesh.material).toEqual([grass, own]);
    const [field, sides] = mesh.geometry.groups;
    expect([field.start, field.count]).toEqual([0, (PLOT_WIDTH * PLOT_DEPTH + 1) * 6]);
    expect(sides.start).toBe(field.count);
    expect(field.count + sides.count).toBe(mesh.geometry.getAttribute('position').count);
  });
});

describe('plot field on the large plot', () => {
  afterEach(() => setPlotSize(PLOT_WIDTH, PLOT_DEPTH));

  it('has one quad per large-plot cell, and a cell drops on the slab it was built for', () => {
    setPlotSize(84, 84);
    const mesh = createPlotBase();
    const last = cellQuad(mesh, 83, 83);
    expect(plotHalfX()).toBe(21);
    expect(last.max[0]).toBeCloseTo(21, 5);
    expect(last.max[1]).toBeCloseTo(21, 5);
    setFieldRaised(mesh, 83, 3, false);
    expect(cellQuad(mesh, 83, 3).ys.every((y) => Math.abs(y - FIELD_Y) < 1e-6)).toBe(true);
    expect(cellQuad(mesh, 83, 4).ys.every((y) => Math.abs(y - GROUND_Y) < 1e-6)).toBe(true);
  });
});
