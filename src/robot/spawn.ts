/** Where the robot may appear: a free cell of ground, path, pavement or road with room to drive off. Pure. */
import { edgeOfCellSide, NEIGHBOURS } from '../town/grid';
import type { Cell, EdgeKind, ObjectKind, TownStateReader } from '../town/types';

/** Cells it must be able to reach, or it would be boxed in. */
export const ROOM = 24;
/** Things it drives through; `scripts/build-robot-solids.mjs` leaves them out. */
export const SOFT: ReadonlySet<ObjectKind> = new Set<ObjectKind>(['bush', 'tulips', 'zebra-crossing', 'lily-pads', 'reeds', 'cattails']);
export const SOFT_EDGES: ReadonlySet<EdgeKind> = new Set<EdgeKind>(['hedge']);

export interface Spawn {
  cell: Cell;
  /** NEIGHBOURS index it faces: the side with the longest free way. */
  side: number;
}

const scratch: Cell = { x: 0, z: 0 };

function passable(town: TownStateReader, x: number, z: number): boolean {
  scratch.x = x;
  scratch.z = z;
  if (!town.inBounds(scratch) || town.getGround(scratch) === 'pond' || town.getCanopyAt(scratch)) return false;
  const object = town.getObjectAt(scratch);
  return object === undefined || SOFT.has(object.kind);
}

function open(town: TownStateReader, x: number, z: number, side: number): boolean {
  const next = NEIGHBOURS[side];
  if (!passable(town, x + next.x, z + next.z)) return false;
  const placed = town.getEdge(edgeOfCellSide({ x, z }, side as 0 | 1 | 2 | 3));
  return placed === undefined || SOFT_EDGES.has(placed.kind);
}

/** A free spot picked evenly with `rand`, or null in a town without one. `taken`: cells a car is on or near. */
export function findSpawn(town: TownStateReader, rand: () => number, taken: (cell: Cell) => boolean = () => false): Spawn | null {
  const { width, depth } = town;
  /** 0: not visited; otherwise the number of the region it is in. */
  const region = new Uint16Array(width * depth);
  const sizes = [0];
  const queue: number[] = [];
  const spots: number[] = [];
  for (let start = 0; start < region.length; start += 1) {
    if (region[start] || !passable(town, start % width, Math.floor(start / width))) continue;
    const id = sizes.length;
    region[start] = id;
    queue.length = 0;
    queue.push(start);
    for (let i = 0; i < queue.length; i += 1) {
      const x = queue[i] % width;
      const z = Math.floor(queue[i] / width);
      for (let side = 0; side < 4; side += 1) {
        const next = (z + NEIGHBOURS[side].z) * width + x + NEIGHBOURS[side].x;
        if (!open(town, x, z, side) || region[next]) continue;
        region[next] = id;
        queue.push(next);
      }
    }
    sizes.push(queue.length);
  }
  for (let index = 0; index < region.length; index += 1) {
    if (sizes[region[index]] < ROOM) continue;
    const cell = { x: index % width, z: Math.floor(index / width) };
    if (town.getObjectAt(cell) === undefined && !taken(cell)) spots.push(index);
  }
  if (spots.length === 0) return null;
  const spot = spots[Math.min(spots.length - 1, Math.floor(rand() * spots.length))];
  const cell = { x: spot % width, z: Math.floor(spot / width) };
  let side = 0;
  let longest = -1;
  const first = Math.floor(rand() * 4);
  for (let n = 0; n < 4; n += 1) {
    const way = (first + n) % 4;
    let far = 0;
    while (far < 6 && open(town, cell.x + NEIGHBOURS[way].x * far, cell.z + NEIGHBOURS[way].z * far, way)) far += 1;
    if (far > longest) {
      longest = far;
      side = way;
    }
  }
  return { cell, side };
}
