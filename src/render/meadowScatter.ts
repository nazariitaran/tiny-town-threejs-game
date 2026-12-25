/** What a meadow cell grows: one clump, hashed per cell, stable across reloads. */
import type { ModelId } from '../catalog/models';
import { CELL_SIZE } from '../game/config';
import type { Cell } from '../town/types';
import { hash01 } from './tween';

/** Where the cell's clump stands, from the cell's centre. */
export function meadowScatterOffset(cell: Cell): { x: number; z: number } {
  return { x: (hash01(cell.x, cell.z, 2) - 0.5) * 0.36 * CELL_SIZE, z: (hash01(cell.x, cell.z, 3) - 0.5) * 0.36 * CELL_SIZE };
}

export function meadowScatterModel(cell: Cell): ModelId {
  const pick = hash01(cell.x, cell.z, 1);
  return pick < 0.45 ? 'meadow-flowers' : pick < 0.72 ? 'meadow-flowers-tall' : 'grass-tuft';
}
