/**
 * Flocks that now and then fly over the town: InstancedMeshes with `aFlap` (inner, outer wing angle) written
 * every frame. A look has either a detailed bird for each species (birdGeometry.ts), drawn only while one is
 * in the air, or one procedural 18-triangle bird with a per-instance colour (the species). The vertex
 * shader folds the wings; the shadow depth material has the same patch, so the shadow flaps too.
 */
import * as THREE from 'three';
import type { DebugTools } from '../debug/DebugTools';
import { createLitMaterial, type LitMaterial, type MaterialMode } from '../render/materials';
import type { DayPhase } from '../world/dayCycle';
import type { TownStateReader } from '../town/types';
import { createDetailedBird, HINGE_Y, INNER_HINGE, OUTER_HINGE } from './birdGeometry';
import { BIRD_SPECIES, FlockSim, MAX_BIRDS, SPECIES, type BirdSpecies } from './FlockSim';

const BIRD_CACHE_KEY = 'tiny-town:bird-flap:v2';

/** The birds drawn by one mesh. */
interface Batch {
  mesh: THREE.InstancedMesh;
  flap: THREE.InstancedBufferAttribute;
  count: number;
}

export interface BirdDiagnostics {
  /** Spontaneous flocks on. */
  auto: boolean;
  flocks: number;
  birds: number;
  /** Flocks launched since the last reset. */
  spawned: number;
  /** Seconds. */
  nextFlockIn: number;
  species: BirdSpecies[];
  drawCalls: number;
  /** Not counted in renderer.calls. */
  shadowDrawCalls: number;
  /** Rounded to mm. */
  positions: Array<{ x: number; y: number; z: number }>;
}

export class BirdSystem {
  readonly sim: FlockSim;
  private readonly batches: readonly Batch[];
  /** The batch that draws each species. */
  private readonly batchOf: Readonly<Record<BirdSpecies, Batch>>;
  private readonly material: LitMaterial;
  private readonly depthMaterial: THREE.MeshDepthMaterial;
  private colourVersion = -1;
  /** lil-gui `Birds` folder. */
  private readonly tuning = { visible: true, scale: 1 };
  private readonly matrix = new THREE.Matrix4();
  private readonly position = new THREE.Vector3();
  private readonly quaternion = new THREE.Quaternion();
  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly scale = new THREE.Vector3();
  private readonly colour = new THREE.Color();

  constructor(
    scene: THREE.Scene,
    town: TownStateReader,
    seed: number,
    debug?: DebugTools,
    materialMode: MaterialMode = 'standard',
    private readonly detailed = false,
  ) {
    this.sim = new FlockSim(seed, () => town.stats().trees);
    this.material = createLitMaterial(
      {
        name: 'life:birds',
        vertexColors: true,
        flatShading: !detailed,
        roughness: 0.9,
        metalness: 0,
        side: THREE.DoubleSide,
      },
      materialMode,
    );
    applyWingFlap(this.material);
    this.depthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    applyWingFlap(this.depthMaterial);
    if (detailed) {
      const own = Object.fromEntries(BIRD_SPECIES.map((species) => [species, this.createBatch(createDetailedBird(species))])) as Record<BirdSpecies, Batch>;
      this.batchOf = own;
      this.batches = Object.values(own);
    } else {
      const all = this.createBatch(createBirdGeometry());
      this.batchOf = { pigeon: all, starling: all, goose: all, gull: all };
      this.batches = [all];
    }
    for (const { mesh } of this.batches) scene.add(mesh);

    const folder = debug?.folder('Birds');
    if (folder) {
      folder.add(this.tuning, 'visible').name('birds visible').onChange(() => this.sync());
      folder.add(this.tuning, 'scale', 0.5, 2.5, 0.05).name('size').onChange(() => this.sync());
      folder.add(this.sim, 'speedScale', 0.25, 3, 0.05).name('speed');
      const actions = { spawn: () => this.spawnFlock() };
      folder.add(actions, 'spawn').name('spawn a flock');
    }
  }

  /** animDelta 0 freezes birds and the schedule. */
  update(animDelta: number): void {
    this.sim.step(Math.min(animDelta, 0.1));
    this.sync();
  }

  /** No new flocks at night, more at dawn and dusk. Called every frame. */
  setDaylight(night: number, phase: DayPhase): void {
    this.sim.setNight(night, phase === 'dawn' || phase === 'dusk');
  }

  /** Spontaneous flocks on/off. */
  setAuto(on: boolean): void {
    this.sim.auto = on;
  }

  /** `?debug&flock=N`: a fixed N-second wait between flocks; null = the normal schedule. */
  setIntervalOverride(seconds: number | null): void {
    this.sim.intervalOverride = seconds;
  }

  /** Clears the sky, re-seeds and restarts the schedule. */
  reset(seed: number): void {
    this.sim.reset(seed);
    this.sync();
  }

  /** Clears the sky for reduced motion: a bird frozen in mid-air looks broken. */
  settle(): void {
    this.sim.clear();
    this.sync();
  }

  /** Returns the flock's bird count; 0 when the sky is full. */
  spawnFlock(species?: BirdSpecies): number {
    const count = this.sim.spawn(species);
    this.sync();
    return count;
  }

  get castsShadows(): boolean {
    return this.batches.some(({ mesh }) => mesh.visible && mesh.castShadow);
  }

  getDiagnostics(): BirdDiagnostics {
    const stats = this.sim.stats;
    const drawn = this.batches.filter(({ mesh }) => mesh.visible);
    return {
      auto: stats.auto,
      flocks: stats.flocks,
      birds: stats.birds,
      spawned: stats.spawned,
      nextFlockIn: Math.round(stats.nextFlockIn * 100) / 100,
      species: this.sim.flocks.map((flock) => flock.species),
      drawCalls: drawn.length,
      shadowDrawCalls: drawn.filter(({ mesh }) => mesh.castShadow).length,
      positions: this.sim.birds.map((b) => ({ x: round3(b.x), y: round3(b.y), z: round3(b.z) })),
    };
  }

  dispose(): void {
    for (const { mesh } of this.batches) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.material.dispose();
    this.depthMaterial.dispose();
  }

  private createBatch(geometry: THREE.BufferGeometry): Batch {
    const flap = new THREE.InstancedBufferAttribute(new Float32Array(MAX_BIRDS * 2), 2);
    flap.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aFlap', flap);
    const mesh = new THREE.InstancedMesh(geometry, this.material, MAX_BIRDS);
    mesh.name = 'life:birds';
    mesh.customDepthMaterial = this.depthMaterial;
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false; // birds spread over the whole sky; ≤ 16 instances
    mesh.count = 0;
    mesh.visible = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Up front, so the program is built once with instance colours (setColorAt would add it lazily).
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_BIRDS * 3).fill(1), 3);
    return { mesh, flap, count: 0 };
  }

  /** Colours are rewritten only when the set of birds changed. */
  private sync(): void {
    const birds = this.sim.birds;
    const recolour = !this.detailed && this.colourVersion !== this.sim.version;
    this.colourVersion = this.sim.version;
    for (const batch of this.batches) batch.count = 0;
    for (let i = 0; i < birds.length; i += 1) {
      const bird = birds[i];
      const batch = this.batchOf[bird.species];
      const slot = batch.count;
      batch.count += 1;
      this.position.set(bird.x, bird.y, bird.z);
      this.euler.set(0, bird.yaw, bird.bank);
      this.quaternion.setFromEuler(this.euler);
      this.scale.setScalar(Math.max(bird.scale * this.tuning.scale, 0.0001));
      this.matrix.compose(this.position, this.quaternion, this.scale);
      batch.mesh.setMatrixAt(slot, this.matrix);
      batch.flap.setXY(slot, bird.wingInner, bird.wingOuter);
      if (recolour) batch.mesh.setColorAt(slot, this.colour.setHex(SPECIES[bird.species].color));
    }
    for (const { mesh, flap, count } of this.batches) {
      mesh.count = count;
      mesh.visible = this.tuning.visible && count > 0;
      if (count === 0) continue;
      mesh.instanceMatrix.needsUpdate = true;
      flap.needsUpdate = true;
      if (recolour && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
}

export function isBirdSpecies(name: unknown): name is BirdSpecies {
  return typeof name === 'string' && (BIRD_SPECIES as readonly string[]).includes(name);
}

/**
 * The base bird: wingspan 0.36 units, beak towards +Z, back up, +X = its left wing; non-indexed.
 * `color` is a grey shading pattern the species colour multiplies; `aWing` is the part
 * (0 body/tail, 1 inner wing, 2 outer wing).
 */
export function createBirdGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colours: number[] = [];
  const wing: number[] = [];
  const tri = (a: number[], b: number[], c: number[], shade: number, part: number) => {
    positions.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i += 1) {
      colours.push(shade, shade, shade);
      wing.push(part);
    }
  };
  // Body: a faceted dart.
  const nose = [0, 0.005, 0.12];
  const tailRoot = [0, 0.01, -0.09];
  const top = [0, 0.035, 0];
  const belly = [0, -0.025, 0];
  const left = [0.032, 0.005, 0];
  const right = [-0.032, 0.005, 0];
  for (const tip of [nose, tailRoot]) {
    tri(tip, top, left, 0.82, 0);
    tri(tip, left, belly, 1, 0);
    tri(tip, belly, right, 1, 0);
    tri(tip, right, top, 0.82, 0);
  }
  // Tail fan.
  tri(tailRoot, [0.042, 0.01, -0.155], [0, 0.01, -0.13], 0.72, 0);
  tri(tailRoot, [0, 0.01, -0.13], [-0.042, 0.01, -0.155], 0.72, 0);
  // Wings (mirrored): inner panel shoulder → wrist, outer panel wrist → swept-back tip.
  for (const s of [1, -1]) {
    const y = HINGE_Y;
    const rootLead = [s * INNER_HINGE, y, 0.035];
    const rootTrail = [s * INNER_HINGE, y, -0.035];
    const wristLead = [s * OUTER_HINGE, y, 0.03];
    const wristTrail = [s * OUTER_HINGE, y, -0.045];
    tri(rootLead, wristLead, wristTrail, 0.95, 1);
    tri(rootLead, wristTrail, rootTrail, 0.95, 1);
    tri(wristLead, [s * 0.15, y, 0.005], [s * 0.18, y, -0.05], 0.62, 2);
    tri(wristLead, [s * 0.18, y, -0.05], wristTrail, 0.62, 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setAttribute('aWing', new THREE.Float32BufferAttribute(wing, 1));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * Folds the wings: an outer-wing vertex turns about the wrist by aFlap.y, then every wing vertex turns
 * about the shoulder by aFlap.x (+ = tip up, mirrored per side). Needs a material with begin_vertex.
 */
function applyWingFlap(material: THREE.Material): void {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
attribute float aWing;
attribute vec2 aFlap;
vec2 wingTurn(vec2 p, float a) { return vec2(cos(a) * p.x - sin(a) * p.y, sin(a) * p.x + cos(a) * p.y); }
`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        /* glsl */ `#include <beginnormal_vertex>
if (aWing > 0.5) objectNormal.xy = wingTurn(objectNormal.xy, (position.x >= 0.0 ? 1.0 : -1.0) * (aFlap.x + (aWing > 1.5 ? aFlap.y : 0.0)));
`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
{
  float wingSide = transformed.x >= 0.0 ? 1.0 : -1.0;
  if (aWing > 1.5) {
    vec2 hinge = vec2(wingSide * ${OUTER_HINGE.toFixed(4)}, ${HINGE_Y.toFixed(4)});
    transformed.xy = hinge + wingTurn(transformed.xy - hinge, wingSide * aFlap.y);
  }
  if (aWing > 0.5) {
    vec2 hinge = vec2(wingSide * ${INNER_HINGE.toFixed(4)}, ${HINGE_Y.toFixed(4)});
    transformed.xy = hinge + wingTurn(transformed.xy - hinge, wingSide * aFlap.x);
  }
}`,
      );
  };
  material.customProgramCacheKey = () => BIRD_CACHE_KEY;
}

function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}
