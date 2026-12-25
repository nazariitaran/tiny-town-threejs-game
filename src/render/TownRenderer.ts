/**
 * Draws the town incrementally from 'town:changed'. Every visual is a set of slots in InstancedMesh
 * pools keyed by (model, part), so draw calls scale with distinct parts, not with cells.
 *
 *  - A change touches only its cells and their 4 neighbours (road, walkway and meadow re-tiling).
 *  - Adds pop in and removes shrink out, except on load / reset, reduced motion or a burst of changes,
 *    so screenshots right after setState() never catch half-grown instances.
 *  - A remove + add of the same object id in one change list is a move: the instances slide to the new pose.
 *  - Object ids are reused after reset / load, so a remove always frees its visual before the next add.
 */
import * as THREE from 'three';
import { EDGE_MODELS, GROUND_MODELS, POND_LAWN_SHORE_MODELS, POND_ROOMY_OUTER_MODELS, POND_SHORE_MODELS, ROAD_END_VERGE_MODEL, ROAD_PIECE_MODELS, ROUNDABOUT_ISLAND_MODEL, type ModelId, type RoadExtra } from '../catalog/models';
import { objectDef, placedFootprint } from '../catalog/objects';
import { CELL_SIZE, cellToWorld, GROUND_Y, ROAD_TILE_SIZE, roadBlockCentreWorld } from '../game/config';
import type { DebugTools } from '../debug/DebugTools';
import type { GameBus } from '../game/events';
import { cellKey, edgeKey, footprintCells, isPavement, NEIGHBOURS, ROAD_BLOCK, roadBlockAnchor } from '../town/grid';
import type { Cell, GroundKind, PlacedEdge, PlacedObject, Rotation, TownChange, TownStateReader } from '../town/types';
import { InstancePool, type PoolSlot } from './InstancePool';
import { applyLampLight } from './lampLight';
import { createLitMaterial, type LitMaterial } from './materials';
import type { GroundSurface } from './lookMaterials';
import { meadowScatterModel, meadowScatterOffset } from './meadowScatter';
import type { ModelLibrary } from './ModelLibrary';
import { bendPavement, closedArmSide, cornerInLawn, endCornersInLawn, featureCornerIndex, featureCornerPavement, pathInLawn, roadFeatureAt, roadLook, underRoadFeature } from '../town/roadTiles';
import { fieldTint } from '../world/Terrain';
import { isPond, POND_QUARTERS, pondQuarter, type PondQuarter } from '../town/pondTiles';
import { edgeOrigin, objectOrigin, styleMatrix } from './objectPose';
import { easeOutBack, easeOutBackPeak, easeShrink, hash01, hopArc, hopHeight, moveEase } from './tween';

const QUARTER = Math.PI / 2;
/** Quarter turns that carry the paved-corner piece (made for the north-west block) onto corner 0..3. */
const CORNER_QUARTER_TURNS: readonly Rotation[] = [0, 3, 2, 1];
/** Quarter turns from the north arm to each side (NEIGHBOURS order). */
const ARM_QUARTER_TURNS: readonly number[] = [0, 3, 2, 1];
/** Scratch for the move tween (no per-frame allocations). */
const MOVE_POSITION = new THREE.Vector3();
const MOVE_QUATERNION = new THREE.Quaternion();
const MOVE_SCALE = new THREE.Vector3();

/** Object ids both removed and added in one change list: moves (the Move tool, or undo/redo of one). */
function movedObjectIds(changes: readonly TownChange[]): Set<number> {
  const removed = new Set<number>();
  const moved = new Set<number>();
  for (const change of changes) {
    if (change.layer !== 'object') continue;
    if (change.op === 'remove') removed.add(change.object.id);
    else if (removed.has(change.object.id)) moved.add(change.object.id);
  }
  return moved;
}
/** More town:changed events than this in one frame ⇒ scripted batch ⇒ no animation. */
const BURST_EVENTS = 24;
/** More changes than this in one frame ⇒ scripted batch / huge undo ⇒ no animation. */
const BURST_CHANGES = 64;
/** Lawn (grass, meadow): a sheet at ground level. */
const LAWN_HEIGHT = GROUND_Y;
/** Walkway paving width: half a cell, so it reads as a path, not a fence. */
const WALKWAY_WIDTH = 0.5 * CELL_SIZE;
/** A walkway is laid on the field, a hair above it. */
const WALKWAY_HEIGHT = GROUND_Y + 0.0015;
/** Warm-stone multipliers applied to a light periwinkle texel's luminance. */
const WARM_STONE: readonly [number, number, number] = [1.17, 1.15, 1.1];
const QUARTER_OFFSET = CELL_SIZE / 4;
/** Grass pieces in the field's base green; each instance is tinted to the field's own colour where it lies (fieldTint). */
const FIELD_FILLER_MODELS: ReadonlySet<ModelId> = new Set<ModelId>([ROAD_END_VERGE_MODEL, ROUNDABOUT_ISLAND_MODEL, 'roundabout-corner-grass']);
/** Road pieces with a round dead end, which leaves two corners of the block open. */
const ROUND_END_MODELS: ReadonlySet<ModelId> = new Set<ModelId>([ROAD_PIECE_MODELS.end, 'road-joint-end-s']);

const isLawn = (town: TownStateReader, x: number, z: number): boolean => {
  const cell = { x, z };
  if (!town.inBounds(cell)) return false;
  const ground = town.getGround(cell);
  return ground === 'grass' || ground === 'meadow';
};

/**
 * The shore model a pond quarter draws (hashed per quarter, stable across reloads), or null for open water.
 * A corner under an object or of a one-cell pond keeps to the roomy models, and a bank beside lawn takes the lawn's green.
 */
export function pondShoreModel(town: TownStateReader, cell: Cell, q: number, quarter: PondQuarter): ModelId | null {
  if (quarter.piece === 'open') return null;
  const [sx, sz] = POND_QUARTERS[q];
  // A one-cell pond is all corners: the bigger ones would leave it hardly any water.
  const tight = quarter.piece === 'outer' && (town.getObjectAt(cell) !== undefined || !NEIGHBOURS.some((n) => isPond(town, cell.x + n.x, cell.z + n.z)));
  const models = tight ? POND_ROOMY_OUTER_MODELS : POND_SHORE_MODELS[quarter.piece];
  const pick = hash01(cell.x * 2 + (sx > 0 ? 1 : 0), cell.z * 2 + (sz > 0 ? 1 : 0), 7);
  const model = models[Math.min(models.length - 1, Math.floor(pick * models.length))];
  // The land this bank belongs to: the one dry side of an edge, the diagonal of a notch, most of a corner's three cells.
  const sideX = isLawn(town, cell.x + sx, cell.z);
  const sideZ = isLawn(town, cell.x, cell.z + sz);
  const diagonal = isLawn(town, cell.x + sx, cell.z + sz);
  const lawn = quarter.piece === 'inner' ? diagonal : quarter.piece === 'outer' ? Number(sideX) + Number(sideZ) + Number(diagonal) >= 2 : sideX || sideZ;
  return lawn ? POND_LAWN_SHORE_MODELS[model] ?? model : model;
}

const triangleCount = (geometry: THREE.BufferGeometry): number => (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3;

/**
 * Block piece UVs (origin at the block's centre, one repeat a cell) as the cell tiles have them: turned with the piece's
 * quarter turns, and slid half a repeat, because a tile's origin is the middle of its cell.
 */
function layUvsAsTiles(geometry: THREE.BufferGeometry, rotation: number): void {
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i += 1) {
    let u = uv.getX(i);
    let v = uv.getY(i);
    for (let turn = 0; turn < rotation; turn += 1) [u, v] = [v, -u];
    uv.setXY(i, u + 0.5, v + 0.5);
  }
}

const EDGE_MODEL_IDS: ReadonlySet<string> = new Set(Object.values(EDGE_MODELS));

/** Something that can be instanced: a model's merged parts or a procedural tile. */
interface PieceSource {
  key: string;
  parts: ReadonlyArray<{ geometry: THREE.BufferGeometry; material: THREE.Material }>;
  castShadow: boolean;
  triangles: number[];
  /** Its instances take a colour (PieceSpec.tint). */
  tinted?: boolean;
}

interface PieceSpec {
  source: PieceSource;
  /** Transform relative to the visual's origin. */
  local: THREE.Matrix4;
  /** Multiplies the piece's colour; needs a `tinted` source. */
  tint?: THREE.Color;
}

interface Piece extends PieceSpec {
  slots: PoolSlot[];
}

type AnimMode = 'idle' | 'in' | 'out' | 'move';

/** A move in flight: the origin goes from → to (TRS), lifted by a hop of `hop` world units. */
interface MoveTween {
  fromPosition: THREE.Vector3;
  fromQuaternion: THREE.Quaternion;
  fromScale: THREE.Vector3;
  toPosition: THREE.Vector3;
  toQuaternion: THREE.Quaternion;
  toScale: THREE.Vector3;
  hop: number;
}

interface Visual {
  /** Identity of what is drawn (e.g. "road:road-corner:1"); equal signature ⇒ nothing to redraw. */
  sig: string;
  origin: THREE.Matrix4;
  pieces: Piece[];
  mode: AnimMode;
  /** Seconds into the current animation. */
  t: number;
  /** Scale when a shrink-out started (a pop-in can be interrupted). */
  from: number;
  scale: number;
  /** Mode 'move' only. While it runs, `origin` holds the current in-between pose. */
  move?: MoveTween;
  /** A ground tile shrinking out of a cell that turns to bare field: the field rises there once it is gone. */
  fieldCell?: Cell;
}

export interface RenderTuning {
  popInSeconds: number;
  shrinkOutSeconds: number;
  moveSeconds: number;
  /** easeOutBack c1: 1.5 ⇒ peak 1.08. */
  overshoot: number;
  animate: boolean;
}

export class TownRenderer {
  readonly root = new THREE.Group();
  readonly tuning: RenderTuning = { popInSeconds: 0.22, shrinkOutSeconds: 0.15, moveSeconds: 0.3, overshoot: 1.5, animate: true };
  private readonly groundLayer = new THREE.Group();
  private readonly objectLayer = new THREE.Group();
  private readonly edgeLayer = new THREE.Group();
  private readonly groundByCell = new Map<string, Visual>();
  private readonly objectsById = new Map<number, Visual>();
  /** Road markings (zebra crossings) on the town: no visual of their own, the road tile draws them. */
  private readonly markingIds = new Set<number>();
  private readonly edgesByKey = new Map<string, Visual>();
  /** Visuals currently popping in or shrinking out (shrinking ones are in no map). */
  private readonly animating = new Set<Visual>();
  private readonly pools = new Map<string, InstancePool>();
  private readonly modelSources = new Map<ModelId, PieceSource>();
  private readonly roadExtraSources = new Map<RoadExtra, PieceSource>();
  private readonly derivedSources = new Map<string, PieceSource>();
  private readonly lawnSources = new Map<string, PieceSource>();
  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];
  private readonly ownedTextures: THREE.Texture[] = [];
  private readonly warmMaterials = new Map<THREE.Material, THREE.Material>();
  private readonly off: () => void;
  private eventsThisFrame = 0;
  private changesThisFrame = 0;
  /** A 'reset'/'load' happened this frame: whatever follows in the same frame is a scripted rebuild. */
  private quietFrame = false;
  private pendingRebuild = false;
  // Scratch (no per-frame allocations).
  private readonly scratch = new THREE.Matrix4();
  private readonly scaleMatrix = new THREE.Matrix4();

  /** The plot field, which this renderer raises under bare field and drops under tiles. */
  fieldSurface: { setFieldRaised(x: number, z: number, raised: boolean): void } | null = null;

  constructor(
    scene: THREE.Scene,
    private readonly library: ModelLibrary,
    private readonly town: TownStateReader,
    bus: GameBus,
    debug?: DebugTools,
  ) {
    this.root.name = 'town';
    this.groundLayer.name = 'town-ground';
    this.objectLayer.name = 'town-objects';
    this.edgeLayer.name = 'town-edges';
    this.root.add(this.groundLayer, this.objectLayer, this.edgeLayer);
    scene.add(this.root);
    this.off = bus.on('town:changed', ({ changes, cause }) => this.applyChanges(changes, cause));
    const folder = debug?.folder('Render');
    if (folder) {
      folder.add(this.tuning, 'animate');
      folder.add(this.tuning, 'popInSeconds', 0.05, 1, 0.01);
      folder.add(this.tuning, 'shrinkOutSeconds', 0.05, 1, 0.01);
      folder.add(this.tuning, 'overshoot', 0, 3, 0.05).name('overshoot c1 (1.5 ⇒ 1.08)');
    }
  }

  /** Full rebuild from state (after load). Never animates. */
  rebuildAll(): void {
    if (!this.ready()) {
      this.pendingRebuild = true;
      return;
    }
    this.pendingRebuild = false;
    for (const visual of this.animating) if (visual.mode === 'out') this.freeVisual(visual);
    this.animating.clear();
    for (const map of [this.groundByCell, this.objectsById, this.edgesByKey] as Array<Map<unknown, Visual>>) {
      for (const visual of map.values()) this.freeVisual(visual);
      map.clear();
    }
    this.markingIds.clear();
    for (let z = 0; z < this.town.depth; z += 1) for (let x = 0; x < this.town.width; x += 1) this.refreshGround({ x, z }, false);
    for (const object of this.town.objects()) this.addObject(object, false);
    for (const placed of this.town.edges()) this.addEdge(placed, false);
    this.flush();
  }

  /**
   * What is actually drawn (not derived from TownState), so tests can compare the two. objects /
   * groundTiles / edges count live visuals; `dying` counts the ones shrinking out.
   * drawCallsEstimate is the town's share of the main pass (one call per non-empty pool), the pass
   * renderer.info.render.calls counts: info is reset after the shadow pass.
   */
  getDiagnostics(): {
    objects: number;
    groundTiles: number;
    edges: number;
    instances: number;
    pools: number;
    drawCallsEstimate: number;
    shadowCallsEstimate: number;
    trianglesEstimate: number;
    animating: number;
    dying: number;
    materials: number;
    /** Road tiles drawn as a car-park joint. */
    roadJoints: number;
  } {
    let instances = 0;
    let pools = 0;
    let drawCalls = 0;
    let shadowCalls = 0;
    let triangles = 0;
    for (const pool of this.pools.values()) {
      if (pool.count === 0) continue;
      instances += pool.count;
      pools += 1;
      drawCalls += 1;
      if (pool.castShadow) shadowCalls += 1;
      triangles += pool.count * pool.trianglesPerInstance;
    }
    let dying = 0;
    for (const visual of this.animating) if (visual.mode === 'out') dying += 1;
    let roadJoints = 0;
    for (const visual of this.groundByCell.values()) if (visual.sig.startsWith('road:road-joint-')) roadJoints += 1;
    return {
      objects: this.objectsById.size + this.markingIds.size,
      groundTiles: this.groundByCell.size,
      edges: this.edgesByKey.size,
      instances,
      pools,
      drawCallsEstimate: drawCalls,
      shadowCallsEstimate: shadowCalls,
      trianglesEstimate: triangles,
      animating: this.animating.size,
      dying,
      materials: this.library.materialCount + this.ownedMaterials.length,
      roadJoints,
    };
  }

  /** Per-frame animation hook. delta 0 (reduced motion) settles every tween immediately. */
  update(delta: number): void {
    this.eventsThisFrame = 0;
    this.changesThisFrame = 0;
    this.quietFrame = false;
    if (this.pendingRebuild && this.ready()) this.rebuildAll();
    if (this.animating.size === 0) return;
    if (delta <= 0 || !this.tuning.animate) {
      this.settle();
      return;
    }
    const { popInSeconds, shrinkOutSeconds, moveSeconds, overshoot } = this.tuning;
    for (const visual of this.animating) {
      visual.t += delta;
      if (visual.mode === 'move') {
        const u = visual.t / moveSeconds;
        if (u >= 1) this.finishMove(visual);
        else this.writeMove(visual, u);
        continue;
      }
      if (visual.mode === 'in') {
        const u = visual.t / popInSeconds;
        if (u >= 1) {
          this.finishPopIn(visual);
          continue;
        }
        this.writeVisual(visual, easeOutBack(u, overshoot));
      } else {
        const u = visual.t / shrinkOutSeconds;
        if (u >= 1) {
          this.freeVisual(visual);
          this.animating.delete(visual);
          continue;
        }
        this.writeVisual(visual, visual.from * easeShrink(u));
      }
    }
    this.flush();
  }

  /** Finish every running pop-in/shrink-out now (screenshots, reduced motion, scripted batches). */
  settle(): void {
    for (const visual of this.animating) {
      if (visual.mode === 'in') this.finishPopIn(visual);
      else if (visual.mode === 'move') this.finishMove(visual);
      else this.freeVisual(visual);
    }
    this.animating.clear();
    this.flush();
  }

  get isAnimating(): boolean {
    return this.animating.size > 0;
  }

  get popPeak(): number {
    return easeOutBackPeak(this.tuning.overshoot);
  }

  dispose(): void {
    this.off();
    this.root.removeFromParent();
    for (const pool of this.pools.values()) pool.dispose();
    this.pools.clear();
    for (const geometry of this.ownedGeometries) geometry.dispose();
    for (const material of this.ownedMaterials) {
      this.library.glow.unregister(material);
      material.dispose();
    }
    for (const texture of this.ownedTextures) texture.dispose();
    this.groundByCell.clear();
    this.objectsById.clear();
    this.markingIds.clear();
    this.edgesByKey.clear();
    this.animating.clear();
  }

  private applyChanges(changes: readonly TownChange[], cause: 'edit' | 'undo' | 'redo' | 'load' | 'reset'): void {
    if (!this.ready()) {
      this.pendingRebuild = true;
      return;
    }
    if (cause === 'load' || cause === 'reset') this.quietFrame = true;
    let animate = this.tuning.animate && !this.quietFrame;
    this.eventsThisFrame += 1;
    this.changesThisFrame += changes.length;
    if (this.eventsThisFrame > BURST_EVENTS || this.changesThisFrame > BURST_CHANGES) {
      if (this.animating.size > 0) this.settle();
      animate = false;
    }

    // Cells whose own ground changed (animate), and neighbours that may need re-tiling (don't).
    const changedCells = new Map<string, Cell>();
    const touchedCells = new Map<string, Cell>();
    const touch = (cell: Cell) => {
      for (const offset of NEIGHBOURS) {
        const neighbour = { x: cell.x + offset.x, z: cell.z + offset.z };
        if (this.town.inBounds(neighbour)) touchedCells.set(cellKey(neighbour), neighbour);
      }
      // Pond shores read the diagonals too.
      for (const [dx, dz] of POND_QUARTERS) {
        const diagonal = { x: cell.x + dx, z: cell.z + dz };
        if (this.town.inBounds(diagonal)) touchedCells.set(cellKey(diagonal), diagonal);
      }
      // Road tiles belong to block anchors: re-tile this block and the 4 neighbouring blocks.
      const anchor = roadBlockAnchor(cell);
      touchedCells.set(cellKey(anchor), anchor);
      for (const offset of NEIGHBOURS) {
        const neighbour = { x: anchor.x + offset.x * ROAD_BLOCK, z: anchor.z + offset.z * ROAD_BLOCK };
        if (this.town.inBounds(neighbour)) touchedCells.set(cellKey(neighbour), neighbour);
      }
    };
    const moved = movedObjectIds(changes);
    for (const change of changes) {
      if (change.layer === 'ground') {
        changedCells.set(cellKey(change.cell), change.cell);
        touch(change.cell);
      } else if (change.layer === 'object') {
        // A move keeps its visual: skip the remove, tween to the add.
        if (moved.has(change.object.id)) {
          if (change.op === 'add') this.moveObject(change.object, animate);
        } else if (change.op === 'add') this.addObject(change.object, animate);
        else this.removeObject(change.object.id, animate);
        // Meadow scatter hides under objects, and all ground under a coversGround model: refresh the
        // covered cells. A road feature also hides the road tiles under it and changes how the
        // neighbouring road blocks join up.
        const def = objectDef(change.object.kind);
        for (const cell of footprintCells(change.object.anchor, placedFootprint(change.object), change.object.rotation)) {
          if (!this.town.inBounds(cell)) continue;
          touchedCells.set(cellKey(cell), cell);
          if (def.roadFeature) touch(cell);
        }
      } else if (change.op === 'add') this.addEdge(change.placed, animate);
      else this.removeEdge(change.placed, animate);
    }
    for (const [key, cell] of changedCells) {
      touchedCells.delete(key);
      this.refreshGround(cell, animate);
    }
    for (const cell of touchedCells.values()) this.refreshGround(cell, false);
    this.flush();
  }

  private refreshGround(cell: Cell, animate: boolean): void {
    const key = cellKey(cell);
    const current = this.groundByCell.get(key);
    const kind = this.town.getGround(cell);
    // A roundabout corner is one wedge piece per 2 × 2 block, owned by the block's anchor cell: paving
    // on pavement, grass on road.
    const corner = isPavement(kind) || kind === 'road' ? this.featureCorner(cell) : -1;
    const cornerFiller = corner >= 0 && (cell.x % ROAD_BLOCK !== 0 || cell.z % ROAD_BLOCK !== 0);
    // A road block draws one tile, owned by its anchor (min corner) cell; the other cells draw nothing,
    // and nor does a block under a road feature (the roundabout or car park model draws the road there),
    // except for the kerb that closes a roundabout arm no road joins.
    const roadAnchor = cell.x % ROAD_BLOCK === 0 && cell.z % ROAD_BLOCK === 0;
    const closedArm = kind === 'road' && roadAnchor && this.library.look.roadExtras ? closedArmSide(this.town, cell) : -1;
    const roadFiller = kind === 'road' && corner < 0 && closedArm < 0 && (!roadAnchor || underRoadFeature(this.town, cell));
    const spec = kind === 'field' || roadFiller || cornerFiller || this.underSlab(cell) ? null : this.describeGround(kind, cell, corner, closedArm);
    if (current && spec && current.sig === spec.sig) return;
    const kindChanged = !current || !spec || current.sig.split(':')[0] !== spec.sig.split(':')[0];

    let inherit: Visual | null = null;
    if (current) {
      this.groundByCell.delete(key);
      if (animate && kindChanged) {
        // The field stays down until the old tile has shrunk away, or it would cover it.
        current.fieldCell = cell;
        this.retire(current);
      } else {
        // Re-tile (same kind, new shape): swap instantly but keep any running pop-in going.
        inherit = current.mode === 'in' ? current : null;
        this.animating.delete(current);
        this.freeVisual(current);
      }
    }
    if (!current?.fieldCell) this.syncField(cell);
    if (!spec) return;
    const world = kind === 'road' || corner >= 0 ? roadBlockCentreWorld(cell) : cellToWorld(cell);
    const origin = new THREE.Matrix4().makeRotationY(spec.rotation * QUARTER).setPosition(world.x, 0, world.z);
    const visual = this.createVisual(spec.sig, origin, spec.pieces, animate && kindChanged);
    if (inherit) {
      visual.mode = 'in';
      visual.t = inherit.t;
      this.animating.add(visual);
      this.writeVisual(visual, inherit.scale);
    }
    this.groundByCell.set(key, visual);
  }

  /** Bare field is drawn at ground level, and a walkway is laid on it, or on a sheet of lawn; any other tile, or a model's own slab, fills the cell's hole. */
  private syncField(cell: Cell): void {
    const kind = this.town.getGround(cell);
    this.fieldSurface?.setFieldRaised(cell.x, cell.z, (kind === 'field' || (kind === 'walkway' && !this.pathOnLawn(cell))) && !this.underSlab(cell));
  }

  /** Whether the look's field is bare soil, which must not show in a lawn. */
  private get bareField(): boolean {
    return this.library.named !== null;
  }

  private pathOnLawn(cell: Cell): boolean {
    return this.bareField && pathInLawn(this.town, cell);
  }

  /** The field's colour at a cell's road block, as a tint for a grass filler there. */
  private blockTint(cell: Cell): THREE.Color {
    const world = roadBlockCentreWorld(cell);
    return fieldTint(world.x, world.z);
  }

  /** True under an object whose model brings its own ground (ObjectDef.coversGround). */
  private underSlab(cell: Cell): boolean {
    const object = this.town.getObjectAt(cell);
    return object !== undefined && objectDef(object.kind).coversGround === true;
  }

  /** The roundabout corner (0..3) a cell lies in, or −1. */
  private featureCorner(cell: Cell): number {
    const feature = roadFeatureAt(this.town, cell);
    return feature ? featureCornerIndex(feature, cell) : -1;
  }

  private describeGround(kind: Exclude<GroundKind, 'field'>, cell: Cell, corner = -1, closedArm = -1): { sig: string; rotation: number; pieces: PieceSpec[] } {
    if (corner >= 0) {
      const rotation = CORNER_QUARTER_TURNS[corner];
      const paved = isPavement(kind) ? kind : this.library.look.roadExtras ? featureCornerPavement(this.town, cell, rotation) : null;
      const lawn = this.bareField && cornerInLawn(this.town, cell, rotation);
      const piece: PieceSpec =
        paved === 'pavement-slabs'
          ? { source: this.levelCourses(this.modelSource('roundabout-corner-slabs', false), rotation), local: new THREE.Matrix4() }
          : paved
          ? { source: this.modelSource('roundabout-corner', false), local: new THREE.Matrix4() }
          : { source: this.inLawn(this.modelSource('roundabout-corner-grass', false), lawn), local: new THREE.Matrix4(), tint: this.blockTint(cell) };
      return { sig: `${kind}:corner:${corner}:${paved ?? (lawn ? 'lawn' : 'field')}`, rotation, pieces: [piece] };
    }
    if (closedArm >= 0) {
      return { sig: `road:arm-end:${closedArm}`, rotation: ARM_QUARTER_TURNS[closedArm], pieces: [{ source: this.roadExtraSource('armEnd')!, local: new THREE.Matrix4() }] };
    }
    if (kind === 'road') {
      // The auto-tiled piece, or its zebra / car-park joint variant (roadLook).
      const look = roadLook(this.town, cell);
      if (look.piece === 'single') {
        // Isolated road: two round dead-end caps squashed to half a cell each, back to back, so a
        // lone tile matches the rounded ends of every other dead end.
        const end = this.modelSource(ROAD_PIECE_MODELS.end, false);
        const north = new THREE.Matrix4().makeTranslation(0, 0, -0.25 * ROAD_TILE_SIZE).multiply(new THREE.Matrix4().makeScale(1, 1, 0.5));
        const south = new THREE.Matrix4().makeRotationY(Math.PI).multiply(north);
        const verge = this.modelSource(ROAD_END_VERGE_MODEL, false);
        const tint = this.blockTint(cell);
        return {
          sig: 'road:single:0',
          rotation: 0,
          pieces: [{ source: end, local: north }, { source: end, local: south }, { source: verge, local: north, tint }, { source: verge, local: south, tint }],
        };
      }
      if (look.piece === 'corner') {
        const paved = bendPavement(this.town, cell, look.rotation);
        const extra: RoadExtra = paved === 'pavement-slabs' ? 'bendSlabs' : paved ? 'bendPaved' : 'bendGrass';
        const piece = this.roadExtraSource(extra);
        const lawn = extra === 'bendGrass' && this.bareField && cornerInLawn(this.town, cell, look.rotation);
        const fill = piece && extra === 'bendSlabs' ? this.levelCourses(piece, look.rotation) : piece && this.inLawn(piece, lawn);
        const bend: PieceSpec = { source: this.modelSource(look.model, false), local: new THREE.Matrix4() };
        if (fill) return { sig: `road:${look.model}:${look.rotation}:${extra}${lawn ? ':lawn' : ''}`, rotation: look.rotation, pieces: [bend, { source: fill, local: new THREE.Matrix4() }] };
      }
      if (this.bareField && ROUND_END_MODELS.has(look.model)) {
        const lawns = endCornersInLawn(this.town, cell, look.rotation);
        const verge = this.modelSource(ROAD_END_VERGE_MODEL, false);
        return {
          sig: `road:${look.model}:${look.rotation}:${lawns.map(Number).join('')}`,
          rotation: look.rotation,
          pieces: [
            { source: this.modelSource(look.model, false), local: new THREE.Matrix4() },
            ...lawns.map((lawn, side) => ({ source: this.inLawn(this.halfOf(verge, side ? 1 : -1), lawn), local: new THREE.Matrix4() })),
          ],
        };
      }
      return {
        sig: `road:${look.model}:${look.rotation}`,
        rotation: look.rotation,
        // A round dead end leaves its block's two far corners open: grass fills them.
        pieces: ROUND_END_MODELS.has(look.model)
          ? [
              { source: this.modelSource(look.model, false), local: new THREE.Matrix4() },
              { source: this.modelSource(ROAD_END_VERGE_MODEL, false), local: new THREE.Matrix4(), tint: this.blockTint(cell) },
            ]
          : [{ source: this.modelSource(look.model, false), local: new THREE.Matrix4() }],
      };
    }
    if (kind === 'walkway') return this.describeWalkway(cell);
    if (kind === 'pond') return this.describePond(cell);
    const visual = GROUND_MODELS[kind];
    if (visual.type === 'model') {
      const local = styleMatrix(this.library.look, visual.model, new THREE.Matrix4());
      return { sig: kind, rotation: 0, pieces: [{ source: this.modelSource(visual.model, false), local }] };
    }
    const pieces: PieceSpec[] = [{ source: this.lawnSource(kind, visual.color), local: new THREE.Matrix4() }];
    if (kind !== 'meadow') return { sig: kind, rotation: 0, pieces };
    // Meadow: deterministic scatter per cell, hidden when an object stands here.
    const occupied = this.town.getObjectAt(cell) !== undefined;
    if (!occupied) pieces.push(...this.meadowScatter(cell));
    return { sig: `meadow:${occupied ? 'covered' : 'open'}`, rotation: 0, pieces };
  }

  private describeWalkway(cell: Cell): { sig: string; rotation: number; pieces: PieceSpec[] } {
    let mask = 0;
    NEIGHBOURS.forEach((offset, i) => {
      const ground = this.town.getGround({ x: cell.x + offset.x, z: cell.z + offset.z });
      if (ground === 'walkway' || isPavement(ground)) mask |= 1 << i;
    });
    // A lone walkway still reads as a short path (north–south) rather than a square pad.
    const arms = mask === 0 ? 0b0101 : mask;
    const color = GROUND_MODELS.walkway.type === 'flat' ? GROUND_MODELS.walkway.color : '#c9b99a';
    const hub = this.sheetSource('walkway-hub', 'path', color, WALKWAY_WIDTH, WALKWAY_WIDTH, WALKWAY_HEIGHT, true);
    const armLength = (CELL_SIZE - WALKWAY_WIDTH) / 2;
    const arm = this.sheetSource('walkway-arm', 'path', color, WALKWAY_WIDTH, armLength, WALKWAY_HEIGHT, true);
    const pieces: PieceSpec[] = [{ source: hub, local: new THREE.Matrix4() }];
    const lawn = this.pathOnLawn(cell);
    if (lawn) pieces.unshift({ source: this.lawnSource('grass', ''), local: new THREE.Matrix4() });
    // Arms run along Z, from the hub edge to the cell edge, towards each connected neighbour (N, E, S, W).
    const reach = WALKWAY_WIDTH / 2 + armLength / 2;
    NEIGHBOURS.forEach((offset, i) => {
      if (!(arms & (1 << i))) return;
      const local = new THREE.Matrix4().makeRotationY(offset.x !== 0 ? QUARTER : 0);
      local.setPosition(offset.x * reach, 0, offset.z * reach);
      pieces.push({ source: arm, local });
    });
    return { sig: `walkway:${arms}${lawn ? ':lawn' : ''}`, rotation: 0, pieces };
  }

  /** The water sheet plus one shore piece per quarter that touches land (town/pondTiles.ts). */
  private describePond(cell: Cell): { sig: string; rotation: number; pieces: PieceSpec[] } {
    const water = GROUND_MODELS.pond;
    const height = water.type === 'flat' ? water.height : 0.008;
    const color = water.type === 'flat' ? water.color : '#5bb3d9';
    const pieces: PieceSpec[] = [{ source: this.sheetSource('pond-water', 'water', color, CELL_SIZE, CELL_SIZE, height), local: new THREE.Matrix4() }];
    let sig = 'pond:';
    POND_QUARTERS.forEach(([sx, sz], q) => {
      const quarter = pondQuarter(this.town, cell, q);
      const model = pondShoreModel(this.town, cell, q, quarter);
      sig += model ? `${model}@${quarter.rotation},` : 'open,';
      if (!model) return;
      const local = new THREE.Matrix4().makeRotationY(quarter.rotation * QUARTER).setPosition(sx * QUARTER_OFFSET, 0, sz * QUARTER_OFFSET);
      pieces.push({ source: this.modelSource(model, false), local });
    });
    return { sig, rotation: 0, pieces };
  }

  private meadowScatter(cell: Cell): PieceSpec[] {
    const model = meadowScatterModel(cell);
    const { x, z } = meadowScatterOffset(cell);
    const yaw = hash01(cell.x, cell.z, 4) * Math.PI * 2;
    const scale = 0.8 + hash01(cell.x, cell.z, 5) * 0.4;
    const local = new THREE.Matrix4().makeRotationY(yaw).scale(new THREE.Vector3(scale, scale, scale));
    local.setPosition(x, LAWN_HEIGHT, z);
    return [{ source: this.modelSource(model, false), local }];
  }

  private addObject(placed: PlacedObject, animate: boolean): void {
    this.removeObject(placed.id, false);
    const def = objectDef(placed.kind);
    if (def.roadMarking) {
      // Drawn by the road tile under it (describeGround), re-tiled by the caller.
      this.markingIds.add(placed.id);
      return;
    }
    const model = def.models[placed.variant % def.models.length];
    // Trees get their stable per-id jitter (objectPose, shared with the ghost).
    const origin = objectOrigin(placed, def, new THREE.Matrix4());
    const local = styleMatrix(this.library.look, model, new THREE.Matrix4());
    const pieces: PieceSpec[] = [{ source: this.modelSource(model, true), local }];
    if (model === 'roundabout') {
      const centre = new THREE.Vector3().setFromMatrixPosition(origin);
      pieces.push({ source: this.inLawn(this.modelSource(ROUNDABOUT_ISLAND_MODEL, false)), local: new THREE.Matrix4(), tint: fieldTint(centre.x, centre.z) });
    }
    const visual = this.createVisual(`object:${model}`, origin, pieces, animate);
    this.objectsById.set(placed.id, visual);
  }

  private removeObject(id: number, animate: boolean): void {
    this.markingIds.delete(id);
    const visual = this.objectsById.get(id);
    if (!visual) return;
    this.objectsById.delete(id);
    if (animate) this.retire(visual);
    else {
      this.animating.delete(visual);
      this.freeVisual(visual);
    }
  }

  private addEdge(placed: PlacedEdge, animate: boolean): void {
    const key = edgeKey(placed.edge);
    this.removeEdgeByKey(key, false);
    const origin = edgeOrigin(placed.edge, new THREE.Matrix4());
    const model = EDGE_MODELS[placed.kind];
    const local = styleMatrix(this.library.look, model, new THREE.Matrix4());
    const visual = this.createVisual(`edge:${model}`, origin, [{ source: this.modelSource(model, true), local }], animate);
    this.edgesByKey.set(key, visual);
  }

  private removeEdge(placed: PlacedEdge, animate: boolean): void {
    this.removeEdgeByKey(edgeKey(placed.edge), animate);
  }

  private removeEdgeByKey(key: string, animate: boolean): void {
    const visual = this.edgesByKey.get(key);
    if (!visual) return;
    this.edgesByKey.delete(key);
    if (animate) this.retire(visual);
    else {
      this.animating.delete(visual);
      this.freeVisual(visual);
    }
  }

  private createVisual(sig: string, origin: THREE.Matrix4, specs: PieceSpec[], animate: boolean): Visual {
    const visual: Visual = { sig, origin, pieces: [], mode: animate ? 'in' : 'idle', t: 0, from: 1, scale: animate ? 0 : 1 };
    for (const spec of specs) {
      const piece: Piece = { ...spec, slots: [] };
      this.composeInto(this.scratch, origin, visual.scale, spec.local);
      spec.source.parts.forEach((part, i) => {
        piece.slots.push(this.pool(spec.source, i, part.geometry, part.material).add(this.scratch, spec.tint));
      });
      visual.pieces.push(piece);
    }
    if (animate) this.animating.add(visual);
    return visual;
  }

  /** Start a shrink-out; the visual's slots are freed when it finishes. */
  private retire(visual: Visual): void {
    visual.from = visual.scale;
    visual.mode = 'out';
    visual.t = 0;
    this.animating.add(visual);
  }

  private finishPopIn(visual: Visual): void {
    visual.mode = 'idle';
    this.animating.delete(visual);
    this.writeVisual(visual, 1);
  }

  /**
   * Move an object's visual to `placed`'s pose (same id, same model): a slide-and-hop tween from
   * wherever it is drawn now (even mid-move), or a jump when not animating. Anything unexpected (no
   * visual yet, another model, shrinking out) falls back to a plain add.
   */
  private moveObject(placed: PlacedObject, animate: boolean): void {
    const def = objectDef(placed.kind);
    const visual = this.objectsById.get(placed.id);
    const model = def.models[placed.variant % def.models.length];
    if (def.roadMarking || !visual || visual.sig !== `object:${model}` || visual.mode === 'out') {
      this.addObject(placed, animate);
      return;
    }
    const target = objectOrigin(placed, def, new THREE.Matrix4());
    if (!animate) {
      visual.origin.copy(target);
      visual.move = undefined;
      visual.mode = 'idle';
      this.animating.delete(visual);
      this.writeVisual(visual, 1);
      return;
    }
    const tween = visual.move ?? {
      fromPosition: new THREE.Vector3(),
      fromQuaternion: new THREE.Quaternion(),
      fromScale: new THREE.Vector3(),
      toPosition: new THREE.Vector3(),
      toQuaternion: new THREE.Quaternion(),
      toScale: new THREE.Vector3(),
      hop: 0,
    };
    visual.origin.decompose(tween.fromPosition, tween.fromQuaternion, tween.fromScale);
    target.decompose(tween.toPosition, tween.toQuaternion, tween.toScale);
    tween.hop = hopHeight(tween.fromPosition.distanceTo(tween.toPosition));
    visual.move = tween;
    visual.mode = 'move';
    visual.t = 0;
    this.animating.add(visual);
    this.writeMove(visual, 0);
  }

  /** Write a moving visual at progress u (0..1): eased slide, hop on top, turn slerped. */
  private writeMove(visual: Visual, u: number): void {
    const tween = visual.move!;
    const e = moveEase(u);
    MOVE_POSITION.lerpVectors(tween.fromPosition, tween.toPosition, e);
    MOVE_POSITION.y += tween.hop * hopArc(u);
    MOVE_QUATERNION.slerpQuaternions(tween.fromQuaternion, tween.toQuaternion, e);
    MOVE_SCALE.lerpVectors(tween.fromScale, tween.toScale, e);
    visual.origin.compose(MOVE_POSITION, MOVE_QUATERNION, MOVE_SCALE);
    this.writeVisual(visual, 1);
  }

  private finishMove(visual: Visual): void {
    const tween = visual.move;
    if (tween) visual.origin.compose(tween.toPosition, tween.toQuaternion, tween.toScale);
    visual.mode = 'idle';
    this.animating.delete(visual);
    this.writeVisual(visual, 1);
  }

  private freeVisual(visual: Visual): void {
    for (const piece of visual.pieces) for (const slot of piece.slots) slot.pool.remove(slot);
    visual.pieces.length = 0;
    if (visual.fieldCell) {
      const cell = visual.fieldCell;
      visual.fieldCell = undefined;
      this.syncField(cell);
    }
  }

  private writeVisual(visual: Visual, scale: number): void {
    visual.scale = scale;
    for (const piece of visual.pieces) {
      this.composeInto(this.scratch, visual.origin, scale, piece.local);
      for (const slot of piece.slots) slot.pool.set(slot, this.scratch);
    }
  }

  /** out = origin · S(scale) · local */
  private composeInto(out: THREE.Matrix4, origin: THREE.Matrix4, scale: number, local: THREE.Matrix4): void {
    if (scale === 1) {
      out.multiplyMatrices(origin, local);
      return;
    }
    const s = Math.max(scale, 1e-4);
    this.scaleMatrix.makeScale(s, s, s);
    out.multiplyMatrices(origin, this.scaleMatrix).multiply(local);
  }

  private flush(): void {
    for (const pool of this.pools.values()) pool.flush();
  }

  private pool(source: PieceSource, part: number, geometry: THREE.BufferGeometry, material: THREE.Material): InstancePool {
    const key = `${source.key}#${part}`;
    let pool = this.pools.get(key);
    if (!pool) {
      const layer = source.castShadow ? (EDGE_MODEL_IDS.has(source.key) ? this.edgeLayer : this.objectLayer) : this.groundLayer;
      pool = new InstancePool(key, geometry, material, layer, source.castShadow && !material.transparent, source.triangles[part] ?? 0, source.tinted);
      this.pools.set(key, pool);
    }
    return pool;
  }

  private modelSource(id: ModelId, castShadow: boolean): PieceSource {
    let source = this.modelSources.get(id);
    if (!source) {
      const template = this.library.get(id);
      const style = this.library.look.styles[id];
      const parts = style?.warmAtlas
        ? template.parts.map((part) => ({ geometry: part.geometry, material: this.warmAtlasMaterial(part.material) }))
        : style?.color
        ? template.parts.map((part) => {
            // Private recoloured clone (one per styled model, shared by all its instances).
            const material = part.material.clone() as LitMaterial; // Lambert on the Low preset
            material.map = null;
            material.color.set(style.color!);
            material.name = `${part.material.name}:style:${id}`;
            applyLampLight(material);
            material.needsUpdate = true;
            this.ownedMaterials.push(material);
            // clone() keeps a glow clone's emissiveMap (the lamppost's lamp face; its UVs remain
            // although the map is dropped), so the style clone joins the night intensity updates.
            this.library.glow.register(material);
            return { geometry: part.geometry, material };
          })
        : template.parts;
      source = {
        key: id,
        parts,
        castShadow,
        triangles: template.parts.map((p) => triangleCount(p.geometry)),
        // Textured ground has one colour everywhere, so its fillers need no tint.
        tinted: FIELD_FILLER_MODELS.has(id) && !this.library.look.ground,
      };
      this.modelSources.set(id, source);
    }
    return source;
  }

  /** A piece that finishes off a road tile, or null in a look that adds none. */
  private roadExtraSource(kind: RoadExtra): PieceSource | null {
    let source = this.roadExtraSources.get(kind);
    if (!source) {
      const template = this.library.roadExtra(kind);
      if (!template) return null;
      source = { key: `road-extra:${kind}`, parts: template.parts, castShadow: false, triangles: template.parts.map((p) => triangleCount(p.geometry)) };
      this.roadExtraSources.set(kind, source);
    }
    return source;
  }

  /** `source` for a block piece drawn at `rotation`, its texture laid as on the cell tiles, so slab courses run on into the tiles beside it. */
  private levelCourses(source: PieceSource, rotation: number): PieceSource {
    if (!this.library.look.materials) return source;
    return this.derived(`${source.key}:level:${rotation}`, () => ({
      ...source,
      parts: source.parts.map((part) => {
        const geometry = part.geometry.clone();
        layUvsAsTiles(geometry, rotation);
        this.ownedGeometries.push(geometry);
        return { ...part, geometry };
      }),
    }));
  }

  /** `source` with the field it brings drawn as lawn. */
  private inLawn(source: PieceSource, lawn = true): PieceSource {
    const { named } = this.library;
    const field = named?.ground('field');
    if (!lawn || !named || !source.parts.some((part) => part.material === field)) return source;
    return this.derived(`${source.key}:lawn`, () => ({ ...source, parts: source.parts.map((part) => (part.material === field ? { ...part, material: named.ground('lawn')! } : part)) }));
  }

  /** The triangles of `source` on one side of its middle, −x or +x. */
  private halfOf(source: PieceSource, side: 1 | -1): PieceSource {
    return this.derived(`${source.key}:half:${side}`, () => {
      const parts = source.parts.map((part) => {
        const geometry = part.geometry.clone();
        const position = geometry.getAttribute('position');
        const index = geometry.index ? Array.from(geometry.index.array) : Array.from({ length: position.count }, (_, i) => i);
        const kept: number[] = [];
        for (let i = 0; i < index.length; i += 3) {
          const corners = index.slice(i, i + 3);
          if (corners.reduce((sum, v) => sum + position.getX(v), 0) * side > 0) kept.push(...corners);
        }
        geometry.setIndex(kept);
        this.ownedGeometries.push(geometry);
        return { ...part, geometry };
      });
      return { ...source, parts, triangles: parts.map((part) => triangleCount(part.geometry)) };
    });
  }

  private derived(key: string, make: () => PieceSource): PieceSource {
    let source = this.derivedSources.get(key);
    if (!source) this.derivedSources.set(key, (source = { ...make(), key }));
    return source;
  }

  /** Procedural lawn: a flat sheet at ground level, flush with the field round it. */
  private lawnSource(kind: string, color: string): PieceSource {
    return this.sheetSource(`lawn-${kind}`, 'lawn', color, CELL_SIZE, CELL_SIZE, LAWN_HEIGHT);
  }

  /** A flat sheet (a top face only) at height `y`; `decal` biases its depth so it never flickers against the surface just under it. Cached by key. */
  private sheetSource(key: string, surface: GroundSurface, color: string, width: number, depth: number, y: number, decal = false): PieceSource {
    let source = this.lawnSources.get(key);
    if (!source) {
      const geometry = new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2).translate(0, y, 0);
      geometry.name = `slab:${key}`;
      this.ownedGeometries.push(geometry);
      const material = this.library.named?.ground(surface) ?? this.flatMaterial(key, color, decal);
      source = { key, parts: [{ geometry, material }], castShadow: false, triangles: [2] };
      this.lawnSources.set(key, source);
    }
    return source;
  }

  private flatMaterial(key: string, color: string, decal: boolean): LitMaterial {
    const material = applyLampLight(createLitMaterial({ color, roughness: 1 }, this.library.materialMode));
    material.name = `slab:${key}`;
    if (decal) {
      material.polygonOffset = true;
      material.polygonOffsetFactor = -2;
      material.polygonOffsetUnits = -2;
    }
    this.ownedMaterials.push(material);
    return material;
  }

  /**
   * A clone of `base` whose colour atlas has its light periwinkle texels (blue ≫ red, luminance > 130:
   * kerbs, paving, lane paint) re-tinted to warm stone at the same luminance. Dark blue-grey asphalt
   * and every saturated colour are untouched. Cached per base material, so all road pieces still share
   * one material + one texture.
   */
  private warmAtlasMaterial(base: THREE.Material): THREE.Material {
    const cached = this.warmMaterials.get(base);
    if (cached) return cached;
    const source = (base as LitMaterial).map;
    const image = source?.image as (CanvasImageSource & { width: number; height: number }) | undefined;
    if (!source || !image || typeof document === 'undefined') return base;
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return base;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    const data = pixels.data;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const luminance = 0.3 * r + 0.59 * g + 0.11 * b;
      if (b - r < 20 || b - g < 10 || luminance < 130) continue;
      data[i] = Math.min(255, luminance * WARM_STONE[0]);
      data[i + 1] = Math.min(255, luminance * WARM_STONE[1]);
      data[i + 2] = Math.min(255, luminance * WARM_STONE[2]);
    }
    context.putImageData(pixels, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.flipY = source.flipY;
    texture.colorSpace = source.colorSpace;
    texture.anisotropy = source.anisotropy;
    texture.wrapS = source.wrapS;
    texture.wrapT = source.wrapT;
    texture.magFilter = source.magFilter;
    texture.minFilter = source.minFilter;
    this.ownedTextures.push(texture);
    const material = applyLampLight(base.clone() as LitMaterial);
    material.map = texture;
    material.name = `${base.name}:warm`;
    this.ownedMaterials.push(material);
    this.warmMaterials.set(base, material);
    return material;
  }

  private ready(): boolean {
    return this.library.has('road-straight');
  }
}
