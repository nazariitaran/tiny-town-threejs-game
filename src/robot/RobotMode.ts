/**
 * Driving the robot through the town: loads its parts once, puts it somewhere free, and runs it until the player goes
 * back to building. It reads the town and never changes it, so one picture of what is solid lasts for a whole drive.
 */
import * as THREE from 'three';
import type { AudioOutput } from '../audio/AudioManager';
import { closeFoliage, partFoliage } from '../fx/windSway';
import { assetUrl, cellToWorld, GROUND_Y } from '../game/config';
import type { GameBus } from '../game/events';
import type { GraphicsPreset } from '../game/graphics';
import type { CarPose, LifeSystem } from '../life/LifeSystem';
import type { ModelLibrary } from '../render/ModelLibrary';
import { NEIGHBOURS } from '../town/grid';
import type { Cell, TownStateReader } from '../town/types';
import { Boosters, type Bits } from './Boosters';
import { ChaseCamera } from './ChaseCamera';
import { createDriver, METRES, type Driver, type RobotState } from './driver';
import { DriveKeys } from './DriveKeys';
import type { Car } from '../life/TrafficSim';
import { hash01 } from '../render/tween';
import { CarHorns } from './CarHorns';
import { bitsOf, brushedLeaves, brushedPlant, touchedTree } from './foliage';
import { Lawn, loadSoil } from './Lawn';
import type { RobotInput } from './physics';
import { RobotModel } from './RobotModel';
import { RobotSound } from './RobotSound';
import { carSolids, createTownWorld, placeCar, type SolidTable, type TownWorld } from './solids';
import { findSpawn } from './spawn';
import { SwingRides } from './SwingRides';
import { TreeKnocks } from './TreeKnocks';
import type { Solid } from './world';

export interface RobotDiagnostics {
  /** World units; y is the height over ground level. */
  x: number;
  y: number;
  z: number;
  heading: number;
  /** World units a second. */
  speed: number;
  phase: RobotState['phase'];
  fuel: number;
  burn: number;
  bumps: number;
  /** Falls into water in this drive. */
  splashes: number;
  /** Times it brushed a bush, a hedge or flowers in this drive, and ran into a tree. */
  rustles: number;
  shaken: number;
  /** Swing seats it has knocked in this drive. */
  swung: number;
  /** Times a car it kept waiting has honked in this drive. */
  honks: number;
  /** Real blades are drawn. */
  grass: boolean;
}

export interface RobotHost {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  canvas: HTMLElement;
  renderer: THREE.WebGLRenderer;
  town: TownStateReader;
  library: ModelLibrary;
  life: LifeSystem;
  bus: GameBus;
}

/** Seconds under water before it is put back on dry land. */
const SINK_S = 0.7;
/** In metres: a dry spot has no water this near. */
const SHORE = 1.6;
/** World units: no car this near a spawn. */
const CAR_ROOM = 1;
/** World units: a horn this far off sounds half as loud, and farther than `EARSHOT` not at all. */
const HORN_HALF = 1.6;
const EARSHOT = 9;
/** In metres: above this it is over the cars, which then drive on under it. */
const OVER_CARS = 1;
/** World units driven through plants between two rustles, and the speed that makes the loudest. */
const RUSTLE_EVERY = 0.16;
const RUSTLE_FAST = 0.9;
/** Seconds for a brushed plant to come to rest. */
const SETTLE = 0.25;
const BUSH_BITS: Bits = { count: 9, inner: 0.09, outer: 0.17, low: GROUND_Y + 0.06, high: GROUND_Y + 0.2, out: 0.28, up: 0.42, vx: 0, vz: 0, size: 0.01, life: 1, sink: 0.6 };
const FLOWER_BITS: Bits = { count: 5, inner: 0, outer: 0.03, low: GROUND_Y + 0.04, high: GROUND_Y + 0.08, out: 0.2, up: 0.36, vx: 0, vz: 0, size: 0.007, life: 0.9, sink: 0.5 };
const TREE_BITS: Bits = { count: 14, inner: 0.05, outer: 0.2, low: GROUND_Y + 0.4, high: GROUND_Y + 0.9, out: 0.06, up: 0, vx: 0, vz: 0, size: 0.011, life: 2.8, sink: 0.32 };
const OAK_BITS: Bits = { ...TREE_BITS, count: 22, inner: 0.1, outer: 0.42, low: GROUND_Y + 0.6, high: GROUND_Y + 1.1 };
const IDLE: Readonly<RobotInput> = { drive: 0, turn: 0, jump: false, boost: false };

interface Drive {
  town: TownWorld;
  driver: Driver;
  camera: ChaseCamera;
  boosters: Boosters;
  sound: RobotSound | null;
  lawn: Lawn | null;
  knocks: TreeKnocks;
  swings: SwingRides;
  horns: CarHorns;
}

export class RobotMode {
  private drive: Drive | null = null;
  private readonly keys: DriveKeys;
  private readonly cars = new Map<number, Solid[]>();
  private readonly carPose: CarPose = { x: 0, y: 0, z: 0, yaw: 0, scale: 1, front: 0, beam: false };
  private readonly dry = { x: 0, z: 0, heading: 0 };
  private readonly obstacle = { x: 0, z: 0 };
  private sinking = 0;
  private splashes = 0;
  private rustles = 0;
  private shaken = 0;
  /** Bumps already answered. */
  private bumped = 0;
  /** World units since the last rustle. */
  private brushed = RUSTLE_EVERY;
  private shake = 0;
  private shownFuel = -1;
  private shownState = '';

  static async load(host: RobotHost): Promise<RobotMode> {
    // Low has no close-up ground.
    const soil = host.library.materialMode === 'standard' ? host.library.named?.fieldCloseUp : null;
    const [model, response, close] = await Promise.all([
      RobotModel.load(host.library.materialMode),
      fetch(assetUrl(`/assets/robot/solids-${host.library.look.id}.json`)),
      soil ? loadSoil(soil) : null,
    ]);
    if (!response.ok) throw new Error(`robot solids: HTTP ${response.status}`);
    return new RobotMode(host, model, (await response.json()) as SolidTable, close);
  }

  private constructor(private readonly host: RobotHost, private readonly model: RobotModel, private readonly table: SolidTable, private readonly soil: THREE.Texture | null) {
    this.keys = new DriveKeys(() => host.bus.emit('intent:leave-robot'));
  }

  /** False when the town has no room for it; then nothing has changed. */
  enter(rand: () => number, audio: AudioOutput | null, preset: GraphicsPreset): boolean {
    this.leave();
    const { scene, camera, canvas, renderer, town, library } = this.host;
    const spawn = findSpawn(town, rand, (cell) => this.carNear(cell));
    if (!spawn) return false;
    const at = cellToWorld(spawn.cell);
    const way = NEIGHBOURS[spawn.side];
    const world = createTownWorld(town, library.look, this.table);
    const driver = createDriver(world.world);
    const field = library.named?.ground('field');
    const lawn = library.named?.ground('lawn');
    scene.add(this.model.root);
    this.drive = {
      town: world,
      driver,
      camera: new ChaseCamera(camera, canvas, world.world),
      boosters: new Boosters(scene, this.model.bones, driver.jets),
      sound: audio ? new RobotSound(audio.context, audio.node) : null,
      lawn: field && lawn && this.soil && preset !== 'low' ? new Lawn(scene, renderer, town, world, field, lawn, this.soil, preset, library.materialMode) : null,
      knocks: new TreeKnocks(),
      swings: new SwingRides(town, library.look.id),
      horns: new CarHorns(),
    };
    this.keys.attach();
    this.shownFuel = -1;
    this.splashes = this.rustles = this.shaken = this.bumped = this.shake = 0;
    this.brushed = RUSTLE_EVERY;
    this.put(at.x, at.z, Math.atan2(way.x, way.z));
    this.update(0, 0, true);
    return true;
  }

  leave(): void {
    if (!this.drive) return;
    const { camera, boosters, sound, lawn, knocks, swings } = this.drive;
    this.keys.detach();
    camera.dispose();
    boosters.dispose();
    sound?.dispose();
    lawn?.dispose();
    this.model.root.removeFromParent();
    this.host.life.sim.obstacle = null;
    closeFoliage();
    knocks.clear();
    swings.clear();
    this.cars.clear();
    this.drive = null;
  }

  /** After the cars have moved. `night`: 0 day to 1 night; `calm`: no shake and no wind. */
  update(dt: number, night: number, calm: boolean): void {
    if (!this.drive) return;
    const { driver, town, camera, boosters, sound, lawn } = this.drive;
    this.placeCars(town);
    driver.update(dt, this.sinking > 0 ? IDLE : this.keys.input);
    this.watchWater(driver.state(), dt);
    const state = driver.state();
    this.brushPlants(state, dt, calm);
    this.shakeTrees(state, dt, calm);
    this.pushSwings(state, dt, calm);
    this.drive.horns.update(this.host.life.sim.cars, dt, this.honk);
    this.model.apply(driver.pose(), state, GROUND_Y);
    boosters.update(state, GROUND_Y, night, dt);
    if (dt > 0) sound?.update(state, dt);
    camera.update(state, GROUND_Y, dt, calm);
    lawn?.update(state, this.host.camera, calm, dt);
    this.obstacle.x = state.x;
    this.obstacle.z = state.z;
    this.host.life.sim.obstacle = state.y * METRES < OVER_CARS ? this.obstacle : null;
    this.announce(state);
  }

  get state(): Readonly<RobotState> | null {
    return this.drive?.driver.state() ?? null;
  }

  get diagnostics(): RobotDiagnostics | null {
    const { state } = this;
    if (!state) return null;
    const { x, y, z, heading, vx, vz, phase, fuel, burn, bumps } = state;
    return { x, y, z, heading, speed: Math.hypot(vx, vz), phase, fuel, burn, bumps, splashes: this.splashes, rustles: this.rustles, shaken: this.shaken, swung: this.drive?.swings.struck ?? 0, honks: this.drive?.horns.honks ?? 0, grass: this.drive?.lawn?.hasBlades === true };
  }

  /** Puts the driven robot somewhere, for tests. */
  put(x: number, z: number, heading: number): void {
    if (!this.drive) return;
    this.drive.driver.place(x, z, heading);
    this.sinking = 0;
    this.dry.x = x;
    this.dry.z = z;
    this.dry.heading = heading;
    this.drive.camera.start(this.drive.driver.state());
  }

  dispose(): void {
    this.leave();
    this.model.dispose();
    this.soil?.dispose();
  }

  /** Water: it splashes in, sinks, and turns up again at the last dry spot, facing away. */
  private watchWater(state: Readonly<RobotState>, dt: number): void {
    const { town, boosters, sound } = this.drive!;
    const x = state.x * METRES;
    const z = state.z * METRES;
    if (this.sinking > 0) {
      this.sinking -= dt;
      if (this.sinking <= 0) this.put(this.dry.x, this.dry.z, this.dry.heading + Math.PI);
      return;
    }
    if (town.inWater(x, z, state.y * METRES)) {
      this.sinking = SINK_S;
      this.splashes += 1;
      boosters.splash(state.x, GROUND_Y, state.z);
      sound?.splash();
      return;
    }
    if (state.phase !== 'ground' || state.y > 0.05) return;
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4;
      if (town.inWater(x + Math.cos(a) * SHORE, z + Math.sin(a) * SHORE, -Infinity)) return;
    }
    this.dry.x = state.x;
    this.dry.z = state.z;
    this.dry.heading = state.heading;
  }

  /** Bushes, hedges and flowers part for it, and lose a few leaves and petals. */
  private brushPlants(state: Readonly<RobotState>, dt: number, calm: boolean): void {
    const { town, boosters, sound } = this.drive!;
    const { x, y, z, vx, vz } = state;
    const speed = Math.hypot(vx, vz);
    const hard = Math.min(1, speed / RUSTLE_FAST);
    this.shake *= Math.exp(-dt / SETTLE);
    const plant = brushedPlant(this.host.town, x, z, y) ?? brushedLeaves(town.leafy, x, z, y);
    if (!plant) this.brushed = RUSTLE_EVERY;
    else if (hard > 0.05) {
      this.shake = Math.max(this.shake, hard);
      this.brushed += speed * dt;
      if (this.brushed >= RUSTLE_EVERY) {
        this.brushed = 0;
        this.rustles += 1;
        const bush = plant.model === 'bush' || plant.model === 'hedge';
        const bits = bush ? BUSH_BITS : FLOWER_BITS;
        bits.vx = 0.3 * vx;
        bits.vz = 0.3 * vz;
        // A bush or hedge is all round it; flowers are where they grow.
        boosters.scatter(bush ? x : plant.x, bush ? z : plant.z, bits, bitsOf(this.host.library.look.id, plant.model));
        if (bush) sound?.rustle(0.95 + 0.15 * hard, 0.35 + 0.65 * hard);
        else sound?.rustle(1.3, 0.12 + 0.25 * hard);
      }
    }
    partFoliage(x, GROUND_Y + y, z, calm ? 0 : this.shake);
  }

  private shakeTrees(state: Readonly<RobotState>, dt: number, calm: boolean): void {
    const { boosters, sound, knocks } = this.drive!;
    if (state.bumps > this.bumped) {
      const tree = touchedTree(this.host.town, state.x, state.z);
      if (tree) {
        const hard = Math.max(0.3, state.impact);
        const away = Math.hypot(tree.x - state.x, tree.z - state.z) || 1;
        if (!calm) knocks.hit(tree.x, tree.z, (tree.x - state.x) / away, (tree.z - state.z) / away, hard);
        const bits = tree.model === 'oak' ? OAK_BITS : TREE_BITS;
        boosters.scatter(tree.x, tree.z, bits, bitsOf(this.host.library.look.id, tree.model));
        sound?.rustle(0.75, 0.4 + 0.6 * hard);
        this.shaken += 1;
      }
    }
    this.bumped = state.bumps;
    knocks.update(dt);
  }

  private pushSwings(state: Readonly<RobotState>, dt: number, calm: boolean): void {
    const { swings, sound } = this.drive!;
    const before = swings.struck;
    swings.update(state, dt, calm);
    if (swings.struck > before) sound?.swing(0.92 + 0.2 * swings.hard, 0.4 + 0.6 * swings.hard);
  }

  private readonly honk = (car: Car, fedUp: boolean): void => {
    const { sound, driver } = this.drive!;
    const { x, z } = driver.state();
    const away = Math.hypot(car.x - x, car.z - z);
    if (away > EARSHOT) return;
    // The camera's right, on the ground.
    const { elements } = this.host.camera.matrixWorld;
    const side = ((car.x - x) * elements[0] + (car.z - z) * elements[2]) / Math.max(1, away);
    sound?.honk(fedUp, hash01(car.id, 0, 13), 1 / (1 + (away / HORN_HALF) ** 2), 0.7 * side);
  };

  private placeCars({ world }: TownWorld): void {
    const { life } = this.host;
    world.moving.length = 0;
    for (let i = 0; i < life.carCount; i += 1) {
      if (!life.carPose(i, this.carPose)) continue;
      const { id, model } = life.sim.cars[i];
      const boxes = this.table.cars[model % this.table.cars.length];
      let solids = this.cars.get(id);
      if (!solids) {
        solids = carSolids(boxes);
        this.cars.set(id, solids);
      }
      placeCar(solids, boxes, this.carPose.x, this.carPose.z, this.carPose.yaw);
      for (const box of solids) world.moving.push(box);
    }
  }

  private carNear(cell: Cell): boolean {
    const at = cellToWorld(cell);
    return this.host.life.sim.cars.some((car) => Math.hypot(car.x - at.x, car.z - at.z) < CAR_ROOM);
  }

  private announce(state: Readonly<RobotState>): void {
    const mode = state.burn > 0.3 ? 'burning' : state.dry ? 'empty' : 'ready';
    if (mode === this.shownState && Math.abs(state.fuel - this.shownFuel) < 0.01) return;
    this.shownState = mode;
    this.shownFuel = state.fuel;
    this.host.bus.emit('robot:boost', { fuel: state.fuel, state: mode });
  }
}
