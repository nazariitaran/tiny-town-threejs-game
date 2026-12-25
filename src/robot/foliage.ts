/** The plants the robot can touch: which ones it brushes through, which trees shake, and what comes off them. World units. */
import type { LookId } from '../catalog/looks';
import type { ModelId } from '../catalog/models';
import { footprintOf, objectDef } from '../catalog/objects';
import { CELL_SIZE, cellToWorld, edgeToWorld, footprintCentreWorld, worldToCell } from '../game/config';
import { meadowScatterModel, meadowScatterOffset } from '../render/meadowScatter';
import type { Cell, Edge, TownStateReader } from '../town/types';
import { METRES } from './driver';
import type { Solid, World } from './world';

export interface Plant {
  model: ModelId;
  x: number;
  z: number;
}

/** From the robot's middle to that of a plant it touches, and how high it can fly and still brush it. */
const BUSH = { near: 0.25, tall: 0.175 };
/** From the middle line of a hedge. */
const HEDGE = { near: 0.17, tall: 0.15 };
/** From the edge of a hedge or bush that is part of a bigger model. */
const LEAVES_NEAR = 0.125;
const FLOWER = { near: 0.145, tall: 0.06 };
const TRUNK_NEAR = 0.24;

const LEAF = ['#4a5f2a', '#5d7636', '#6d8a3f'];
const NEEDLE = ['#2c4a2c', '#3a5a34'];
const CLASSIC_LEAF = ['#1f8a5c', '#36a06c'];
const PETALS: Readonly<Record<LookId, Partial<Record<ModelId, readonly string[]>>>> = {
  town: {
    bush: [...LEAF, ...LEAF, '#e58fab', '#eda9bd', '#e58fab'],
    'tulips-a': ['#c8232c', '#c8232c', '#efb92e', LEAF[1]],
    'tulips-b': ['#ea86ab', '#ea86ab', '#f4efe2', LEAF[1]],
    'tulips-c': ['#6f3fb0', '#6f3fb0', '#ea7f27', LEAF[1]],
    'meadow-flowers': ['#f4efe2', '#efb92e', '#c8232c', LEAF[2]],
    'meadow-flowers-tall': ['#8a62bd', '#f4efe2', '#efb92e', LEAF[2]],
    oak: LEAF,
    birch: [...LEAF, '#93a044'],
    'birch-small': [...LEAF, '#93a044'],
    pine: NEEDLE,
  },
  classic: {
    'tulips-a': ['#d42a34', '#9a6fd8', '#f0a02c'],
    'tulips-b': ['#d42a34', '#9a6fd8', '#f0a02c'],
    'tulips-c': ['#d42a34', '#9a6fd8', '#f0a02c'],
    'meadow-flowers': ['#5b6fc0', '#6f82cf'],
    'meadow-flowers-tall': ['#d9512b', '#e8703f'],
  },
};

/** The colours of the leaves and petals that come off a plant. */
export function bitsOf(look: LookId, model: ModelId): readonly string[] {
  return PETALS[look][model] ?? (look === 'classic' ? CLASSIC_LEAF : LEAF);
}

const SIDES = ['n', 'w'] as const;
const found: Plant = { model: 'bush', x: 0, z: 0 };
const cell: Cell = { x: 0, z: 0 };
const edge: Edge = { x: 0, z: 0, side: 'n' };
const at = { x: 0, z: 0 };

/** The plant nearest its reach that the robot, its tracks `y` over the ground, brushes through; a shared scratch. */
export function brushedPlant(town: TownStateReader, x: number, z: number, y: number): Plant | null {
  let best = 1;
  const middle = worldToCell(x, z);
  for (cell.z = middle.z - 1; cell.z <= middle.z + 1; cell.z += 1) {
    for (cell.x = middle.x - 1; cell.x <= middle.x + 1; cell.x += 1) {
      if (!town.inBounds(cell)) continue;
      const object = town.getObjectAt(cell);
      const meadow = !object && town.getGround(cell) === 'meadow';
      if (!meadow && object?.kind !== 'bush' && object?.kind !== 'tulips') continue;
      const model = object ? objectDef(object.kind).models[object.variant] : meadowScatterModel(cell);
      const reach = object?.kind === 'bush' ? BUSH : FLOWER;
      if (y > reach.tall || model === 'grass-tuft') continue;
      const { x: px, z: pz } = cellToWorld(cell);
      const off = meadow ? meadowScatterOffset(cell) : null;
      const away = Math.hypot(px + (off?.x ?? 0) - x, pz + (off?.z ?? 0) - z) / reach.near;
      if (away >= best) continue;
      best = away;
      found.model = model;
      found.x = px + (off?.x ?? 0);
      found.z = pz + (off?.z ?? 0);
    }
  }
  if (y > HEDGE.tall) return best < 1 ? found : null;
  for (edge.z = middle.z - 1; edge.z <= middle.z + 1; edge.z += 1) {
    for (edge.x = middle.x - 1; edge.x <= middle.x + 1; edge.x += 1) {
      for (const side of SIDES) {
        edge.side = side;
        if (town.getEdge(edge)?.kind !== 'hedge') continue;
        const { x: ex, z: ez, alongX } = edgeToWorld(edge);
        const nearX = alongX ? Math.min(Math.max(x, ex - CELL_SIZE / 2), ex + CELL_SIZE / 2) : ex;
        const nearZ = alongX ? ez : Math.min(Math.max(z, ez - CELL_SIZE / 2), ez + CELL_SIZE / 2);
        const away = Math.hypot(nearX - x, nearZ - z) / HEDGE.near;
        if (away >= best) continue;
        best = away;
        found.model = 'hedge';
        found.x = nearX;
        found.z = nearZ;
      }
    }
  }
  return best < 1 ? found : null;
}

const near: Solid[] = [];

/** The hedge or bush of a bigger model (`TownWorld.leafy`) that the robot brushes through; a shared scratch. */
export function brushedLeaves(leafy: World, x: number, z: number, y: number): Plant | null {
  if (y > HEDGE.tall) return null;
  let best = LEAVES_NEAR * METRES;
  let any = false;
  for (const box of leafy.collect(x * METRES, z * METRES, best, near)) {
    const dx = x * METRES - box.x;
    const dz = z * METRES - box.z;
    const across = Math.min(box.w / 2, Math.max(-box.w / 2, dx * box.c - dz * box.s));
    const along = Math.min(box.d / 2, Math.max(-box.d / 2, dx * box.s + dz * box.c));
    const nx = box.x + across * box.c + along * box.s;
    const nz = box.z - across * box.s + along * box.c;
    const away = Math.hypot(nx - x * METRES, nz - z * METRES);
    if (away >= best) continue;
    best = away;
    any = true;
    found.model = 'hedge';
    found.x = nx / METRES;
    found.z = nz / METRES;
  }
  return any ? found : null;
}

/** The tree whose trunk the robot is up against; a shared scratch. */
export function touchedTree(town: TownStateReader, x: number, z: number): Plant | null {
  let best = TRUNK_NEAR;
  const middle = worldToCell(x, z);
  for (cell.z = middle.z - 1; cell.z <= middle.z + 1; cell.z += 1) {
    for (cell.x = middle.x - 1; cell.x <= middle.x + 1; cell.x += 1) {
      const object = town.inBounds(cell) ? (town.getCanopyAt(cell) ?? town.getObjectAt(cell)) : undefined;
      if (!object) continue;
      const def = objectDef(object.kind);
      if (def.group !== 'tree') continue;
      footprintCentreWorld(object.anchor, footprintOf(def, object.variant), object.rotation, at);
      const away = Math.hypot(at.x - x, at.z - z);
      if (away >= best) continue;
      best = away;
      found.model = def.models[object.variant];
      found.x = at.x;
      found.z = at.z;
    }
  }
  return best < TRUNK_NEAR ? found : null;
}
