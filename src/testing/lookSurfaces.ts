/** Test-only: what a road or car-park surface is, told from the classic atlas's texels or the town look's materials and tints. */
import type * as THREE from 'three';
import type { LookDef } from '../catalog/looks';

/** The classic colormap.png's lane paint, glTF UV (v down). */
const CLASSIC_PAINT = [0.40625, 0.875] as const;
/** The town palette (16 × 32 swatches): `paintWhite`'s column and row. */
const TOWN_PAINT = [5, 9] as const;

/** The town look's palette swatch at vertex `i`, or null on a textured material. */
function townSwatch(mesh: THREE.Mesh, i: number): readonly [number, number] | null {
  if ((mesh.material as THREE.Material).name !== 'tt-palette') return null;
  const uv = mesh.geometry.getAttribute('uv');
  return [Math.floor(uv.getX(i) * 16), Math.floor(uv.getY(i) * 32)];
}

/** Whether vertex `i` belongs to lane paint. */
export function isLanePaint(look: LookDef, mesh: THREE.Mesh, i: number): boolean {
  if (look.id === 'town') {
    const swatch = townSwatch(mesh, i);
    return swatch !== null && swatch[0] === TOWN_PAINT[0] && swatch[1] === TOWN_PAINT[1];
  }
  const uv = mesh.geometry.getAttribute('uv');
  return Math.abs(uv.getX(i) - CLASSIC_PAINT[0]) < 2e-3 && Math.abs(uv.getY(i) - CLASSIC_PAINT[1]) < 2e-3;
}

/** Vertex colours (the baked tints of assets-next/models/roads/_lib.js) that tell the town's asphalts apart. */
const TOWN_BAY = [31, 33, 39] as const;

/**
 * The surface at vertex `i` of a town car park, in the classic atlas's texel names where the layout knows them:
 * `bay` (its darker asphalt and the course of setts at its mouth), `paint` and `walk_top` (whatever lies on the kerb).
 */
export function townLotSurface(mesh: THREE.Mesh, i: number): string {
  const swatch = townSwatch(mesh, i);
  if (swatch) return swatch[0] === TOWN_PAINT[0] && swatch[1] === TOWN_PAINT[1] ? 'paint' : `swatch ${swatch.join()}`;
  const { name } = mesh.material as THREE.Material;
  if (name === 'cobble') return 'bay';
  if (name === 'concrete' || name === 'paving' || name === 'tarmac' || name === 'soil') return 'walk_top';
  if (name !== 'asphalt') return name;
  const color = mesh.geometry.getAttribute('color');
  return TOWN_BAY.every((c, k) => Math.round(color.getComponent(i, k) * 255) === c) ? 'bay' : 'asphalt';
}
