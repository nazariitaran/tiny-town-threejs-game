/**
 * Sky, lighting, surrounding terrain, fog and the plot's grid overlay.
 * Fog colour is the sky's horizon colour, so distant ground melts into the horizon with no seam.
 * The afternoon day sample (t 0.55) equals the constants below, which IconStudio uses directly.
 */
import * as THREE from 'three';
import { DEFAULT_LOOK, LOOKS, type LookDef } from '../catalog/looks';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { DebugTools } from '../debug/DebugTools';
import { plot, PLOT_CONTENT_HEIGHT } from '../game/config';
import type { GraphicsProfile } from '../game/graphics';
import type { MaterialMode } from '../render/materials';
import type { ModelLibrary } from '../render/ModelLibrary';
import { AFTERNOON, DAY_KEYFRAMES, DAY_TUNING, type DayKeyframe, type DaySample } from './dayCycle';
import { DecorRing } from './DecorRing';
import { GRID_NIGHT, GridOverlay } from './GridOverlay';
import { Sky, type SkyPalette } from './Sky';
import { createSkyEnvironment } from './skyEnvironment';
import { createOuterTerrain, createPlotBase, setFieldRaised, texturePlotBase } from './Terrain';
import { KERB_WIDTH, plotHalfX, plotHalfZ, SLAB_BOTTOM_Y } from './terrainShape';

export const SKY_PALETTE: SkyPalette = {
  top: '#4f9fe3',
  horizon: '#d4ebf6',
  sunGlow: '#ffd49a',
  sun: '#fff1d2',
};

/** In world units, for the shadow texels of the whole plot; a focused shadow has finer ones and needs less. */
const NORMAL_BIAS = 0.022;
const FOCUS_BIAS = 0.35;
/** Half the width of the ground a focused shadow map covers. */
const FOCUS_REACH = 8;
/** Direction TOWARDS the sun: afternoon, ~42° up, from the build camera's left. */
export const SUN_DIRECTION = new THREE.Vector3(-0.66, 0.74, 0.42).normalize();

export const LIGHTING = {
  sunColor: '#ffe6c4',
  sunIntensity: 3.0,
  hemiSky: '#cfe6ff',
  hemiGround: '#7d9a5c',
  hemiIntensity: 0.8,
  envIntensity: 0.18,
  fogNear: 55,
  fogFar: 420,
};

const SHADOW_DISTANCE = 60;

const DAYLIGHT_TUNING = {
  /** Re-aim the key light and refit its shadow frustum only after it has moved this far (degrees). */
  shadowRefitDeg: 0.2,
  /** Fog pulled in at night: the navy horizon washes over the plot, turning green grass into "blue hour". */
  nightFogNear: 13,
  nightFogFar: 225,
  /** Fog pulled in by rain: the far side of the plot greys out behind the rain. */
  rainFogNear: 16,
  rainFogFar: 150,
  /** Cloud threshold of a clear and of a fully overcast sky (lower = more cloud). */
  clearCloudCover: 0.5,
  overcastCloudCover: 0.2,
};

export class Environment {
  readonly sun: THREE.DirectionalLight;
  /** Bumped whenever the sun's shadow must be redrawn: re-aimed, refitted or resized. */
  shadowVersion = 0;
  private shadowFocused = false;
  private readonly shadowSpot = new THREE.Vector3();
  private readonly root = new THREE.Group();
  private readonly hemi: THREE.HemisphereLight;
  private readonly sky: Sky;
  private plotBase!: THREE.Mesh;
  private terrain!: THREE.Mesh;
  /** The flat materials the ground meshes were made with; textured ones belong to the library. */
  private readonly groundMaterials: THREE.Material[] = [];
  /** The plot the terrain, grid, decor and shadow are built for. */
  private plotWidth = plot.width;
  private plotDepth = plot.depth;
  private readonly materialMode: MaterialMode;
  /** Set by populate(); the decor ring is re-planned with it on a plot resize. */
  private library: ModelLibrary | null = null;
  private readonly grid: GridOverlay;
  private readonly decor = new DecorRing();
  private readonly fog: THREE.Fog;
  private envMap: THREE.Texture | null = null;
  /** Kept for populate(). */
  private decorFraction = 1;

  private appliedT = Number.NaN;
  private daylightDirty = false;
  private rain = 0;
  /** Direction the key light and its shadow frustum are currently fitted to. */
  private readonly fittedDir = SUN_DIRECTION.clone();
  private readonly keyDir = new THREE.Vector3();
  // fitSunShadow scratch: no allocations when the key light moves.
  private readonly fitView = new THREE.OrthographicCamera();
  private readonly fitToLight = new THREE.Matrix4();
  private readonly fitBox = new THREE.Box3();
  private readonly fitPoint = new THREE.Vector3();

  /** `materialMode`, `look`: the terrain's lit material family and the look, fixed at boot. */
  constructor(
    private readonly scene: THREE.Scene,
    private readonly renderer: THREE.WebGLRenderer,
    debug?: DebugTools,
    materialMode: MaterialMode = 'standard',
    private readonly look: LookDef = LOOKS[DEFAULT_LOOK],
  ) {
    this.root.name = 'environment';
    this.materialMode = materialMode;
    scene.add(this.root);

    this.sky = new Sky(SKY_PALETTE, SUN_DIRECTION);
    this.root.add(this.sky.mesh);
    this.fog = new THREE.Fog(SKY_PALETTE.horizon, LIGHTING.fogNear, LIGHTING.fogFar);
    scene.fog = this.fog;
    scene.background = null;

    this.hemi = new THREE.HemisphereLight(LIGHTING.hemiSky, LIGHTING.hemiGround, LIGHTING.hemiIntensity);
    this.root.add(this.hemi);
    this.sun = new THREE.DirectionalLight(LIGHTING.sunColor, LIGHTING.sunIntensity);
    this.sun.name = 'sun';
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.00025;
    this.sun.shadow.normalBias = NORMAL_BIAS;
    this.sun.shadow.radius = look.lighting?.shadowRadius ?? 2.5;
    this.root.add(this.sun, this.sun.target);
    this.fitSunShadow();

    // On every preset, Lambert included, so every device sees the same colours.
    this.envMap = look.lighting ? createSkyEnvironment(renderer, SUN_DIRECTION) : this.createEnvMap();
    scene.environment = this.envMap;
    scene.environmentIntensity = LIGHTING.envIntensity;

    this.buildGround();

    this.grid = new GridOverlay();
    this.root.add(this.grid.mesh);
    this.root.add(this.decor.group);

    this.installDebug(debug);
  }

  /** Called once after models load. */
  populate(library: ModelLibrary): void {
    this.library = library;
    this.textureGround();
    this.decor.populate(library);
    this.decor.setFraction(this.decorFraction);
  }

  /** Rebuilds the plot slab, the terrain around it, the grid, the decor ring and the shadow fit for the live plot (`plot`). */
  setPlotSize(): void {
    if (plot.width === this.plotWidth && plot.depth === this.plotDepth) return;
    this.plotWidth = plot.width;
    this.plotDepth = plot.depth;
    this.disposeGround();
    this.buildGround();
    this.grid.setPlotSize();
    if (this.library) this.populate(this.library);
    this.fitSunShadow();
  }

  private buildGround(): void {
    this.terrain = createOuterTerrain(this.materialMode, this.look.ground?.meadow);
    this.plotBase = createPlotBase(this.materialMode);
    this.groundMaterials.push(this.terrain.material as THREE.Material, this.plotBase.material as THREE.Material);
    this.root.add(this.terrain, this.plotBase);
  }

  /** Swaps the flat ground for the look's textured one, once its materials are loaded. */
  private textureGround(): void {
    const field = this.library?.named?.ground('field');
    const meadow = this.library?.named?.ground('meadow');
    if (!field || !meadow || Array.isArray(this.plotBase.material)) return;
    this.terrain.material = meadow;
    texturePlotBase(this.plotBase, field);
  }

  private disposeGround(): void {
    for (const mesh of [this.terrain, this.plotBase]) {
      this.root.remove(mesh);
      mesh.geometry.dispose();
    }
    for (const material of this.groundMaterials) material.dispose();
    this.groundMaterials.length = 0;
  }

  /** The live parts of a graphics preset; a cloud-octave change recompiles the sky once. */
  applyGraphics(profile: Readonly<Pick<GraphicsProfile, 'shadowMapSize' | 'decorFraction' | 'skyOctaves'>>): void {
    const size = profile.shadowMapSize;
    if (this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      // Force the renderer to reallocate the shadow render target at the new size.
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
      this.shadowVersion += 1;
    }
    this.decorFraction = profile.decorFraction;
    this.decor.setFraction(profile.decorFraction);
    this.sky.octaves = profile.skyOctaves;
  }

  /** Bare field stands at ground level; a painted cell drops to the bed under its tile. */
  setFieldRaised(x: number, z: number, raised: boolean): void {
    setFieldRaised(this.plotBase, x, z, raised);
  }

  get graphicsState(): { shadowMapSize: number; decorFraction: number; decorInstances: number; skyOctaves: number } {
    return {
      shadowMapSize: this.sun.shadow.mapSize.x,
      decorFraction: this.decor.decorFraction,
      decorInstances: this.decor.instanceCount,
      skyOctaves: this.sky.octaves,
    };
  }

  setGridVisible(visible: boolean): void {
    this.grid.setVisible(visible);
  }

  /** Called every frame; skipped while `t` is unchanged, and allocates nothing. */
  applyDaylight(s: Readonly<DaySample>): void {
    if (s.t === this.appliedT && !this.daylightDirty) return;
    this.appliedT = s.t;
    this.daylightDirty = false;

    // Lights and fog are colour-managed: DaySample colours are display-space sRGB, like '#rrggbb'.
    this.sun.color.setRGB(s.keyColor.r, s.keyColor.g, s.keyColor.b, THREE.SRGBColorSpace);
    this.sun.intensity = s.keyIntensity;
    this.hemi.color.setRGB(s.hemiSky.r, s.hemiSky.g, s.hemiSky.b, THREE.SRGBColorSpace);
    this.hemi.groundColor.setRGB(s.hemiGround.r, s.hemiGround.g, s.hemiGround.b, THREE.SRGBColorSpace);
    this.fog.color.setRGB(s.skyHorizon.r, s.skyHorizon.g, s.skyHorizon.b, THREE.SRGBColorSpace);
    const n = s.night;
    this.fog.near = n > 0 ? LIGHTING.fogNear + (DAYLIGHT_TUNING.nightFogNear - LIGHTING.fogNear) * n : LIGHTING.fogNear;
    this.fog.far = n > 0 ? LIGHTING.fogFar + (DAYLIGHT_TUNING.nightFogFar - LIGHTING.fogFar) * n : LIGHTING.fogFar;
    if (this.rain > 0) {
      this.fog.near += (Math.min(this.fog.near, DAYLIGHT_TUNING.rainFogNear) - this.fog.near) * this.rain;
      this.fog.far += (Math.min(this.fog.far, DAYLIGHT_TUNING.rainFogFar) - this.fog.far) * this.rain;
    }
    const { lighting } = this.look;
    if (lighting) {
      // The keyframes' room light says how far it is from night to afternoon.
      const day = s.envIntensity / AFTERNOON.envIntensity;
      // Squared: the hemisphere light stays up through dawn and dusk, where the sky's own light is still weak.
      this.hemi.intensity = s.hemiIntensity * THREE.MathUtils.lerp(lighting.hemi[0], lighting.hemi[1], Math.min(1, day * day));
      this.scene.environmentIntensity = THREE.MathUtils.lerp(lighting.env[0], lighting.env[1], day);
    } else {
      this.hemi.intensity = s.hemiIntensity;
      this.scene.environmentIntensity = s.envIntensity;
    }

    this.sky.applyDaylight(s);
    this.grid.setNight(s.night);

    // Re-aim + refit the shadow only when the key light has really moved (sun drift, sun ↔ moon swap).
    this.keyDir.set(s.keyDir.x, s.keyDir.y, s.keyDir.z);
    if (this.keyDir.dot(this.fittedDir) < Math.cos(THREE.MathUtils.degToRad(DAYLIGHT_TUNING.shadowRefitDeg))) {
      this.fittedDir.copy(this.keyDir);
      this.fitSunShadow();
    }
  }

  /**
   * Weather's part of the look, before applyDaylight: cloud cover and rain haze (both 0..1) and the
   * lightning flash with its heading. The day sample already carries the weather's light and colours.
   */
  applyWeather(overcast: number, rain: number, flash: number, flashX: number, flashZ: number): void {
    this.sky.cloudCover = DAYLIGHT_TUNING.clearCloudCover + (DAYLIGHT_TUNING.overcastCloudCover - DAYLIGHT_TUNING.clearCloudCover) * overcast;
    this.sky.setFlash(flash, flashX, flashZ);
    this.rain = rain;
    this.daylightDirty = true;
  }

  /** Ambient animation (clouds drift). `elapsed` is frozen under reduced motion. */
  update(_delta: number, elapsed: number): void {
    this.sky.setTime(elapsed);
  }

  dispose(): void {
    this.decor.dispose(); // shares GPU resources with ModelLibrary: never dispose those here
    this.sky.dispose();
    this.grid.dispose();
    this.disposeGround();
    this.sun.shadow.map?.dispose();
    this.sun.dispose();
    this.hemi.dispose();
    if (this.scene.environment === this.envMap) this.scene.environment = null;
    this.envMap?.dispose();
    this.envMap = null;
    if (this.scene.fog === this.fog) this.scene.fog = null;
    this.scene.remove(this.root);
  }

  /** Spends the shadow map on what lies near one spot, for a view from close up; null: the whole plot again. */
  focusShadow(spot: Readonly<{ x: number; z: number }> | null): void {
    if (!spot && !this.shadowFocused) return;
    this.shadowFocused = spot !== null;
    if (spot) this.shadowSpot.set(spot.x, 0, spot.z);
    this.sun.shadow.normalBias = spot ? NORMAL_BIAS * FOCUS_BIAS : NORMAL_BIAS;
    this.fitSunShadow();
  }

  /** Aims the key light along `fittedDir` and fits its shadow camera tightly around the plot, or around `shadowSpot`. */
  private fitSunShadow(): void {
    this.shadowVersion += 1;
    this.sun.target.position.set(0, 0, 0);
    this.sun.position.copy(this.fittedDir).multiplyScalar(SHADOW_DISTANCE);

    // Same orientation the renderer will give the shadow camera (lookAt target, up = +y). Must be a
    // camera: Object3D.lookAt points +z at the target, cameras point -z.
    const view = this.fitView;
    view.position.copy(this.sun.position);
    view.lookAt(this.sun.target.position);
    view.updateMatrixWorld(true);
    const toLight = this.fitToLight.copy(view.matrixWorld).invert();

    const hx = plotHalfX() + KERB_WIDTH + 0.3;
    const hz = plotHalfZ() + KERB_WIDTH + 0.3;
    const box = this.fitBox.makeEmpty();
    const p = this.fitPoint;
    for (let i = 0; i < 8; i++) {
      p.set(i & 1 ? hx : -hx, i & 4 ? PLOT_CONTENT_HEIGHT : SLAB_BOTTOM_Y, i & 2 ? hz : -hz);
      box.expandByPoint(p.applyMatrix4(toLight));
    }
    if (this.shadowFocused) {
      // In whole texels, or edges would shimmer as the spot moves.
      const texel = (2 * FOCUS_REACH) / this.sun.shadow.mapSize.x;
      p.copy(this.shadowSpot).applyMatrix4(toLight);
      const x = Math.round(p.x / texel) * texel;
      const y = Math.round(p.y / texel) * texel;
      box.min.set(x - FOCUS_REACH, y - FOCUS_REACH, box.min.z);
      box.max.set(x + FOCUS_REACH, y + FOCUS_REACH, box.max.z);
    }
    const cam = this.sun.shadow.camera;
    cam.left = box.min.x;
    cam.right = box.max.x;
    cam.bottom = box.min.y;
    cam.top = box.max.y;
    // Camera looks down -z in its own space.
    cam.near = Math.max(0.5, -box.max.z - 1);
    cam.far = -box.min.z + 1;
    cam.updateProjectionMatrix();
  }

  private createEnvMap(): THREE.Texture {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    const texture = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    pmrem.dispose();
    return texture;
  }

  private installDebug(debug?: DebugTools): void {
    const folder = debug?.folder('World');
    if (!folder) return;
    folder.add(this.sun, 'intensity', 0, 6, 0.05).name('sun');
    folder.add(this.hemi, 'intensity', 0, 3, 0.05).name('hemi fill');
    folder.add(this.scene, 'environmentIntensity', 0, 1.5, 0.01).name('env map');
    folder.add(this.fog, 'near', 0, 200, 1).name('fog near');
    folder.add(this.fog, 'far', 50, 900, 1).name('fog far');
    folder.add(this.sun.shadow, 'normalBias', 0, 0.1, 0.001);
    folder.add(this.sun.shadow, 'bias', -0.005, 0.005, 0.0001);
    folder.add(this.sky, 'cloudCover', 0.2, 0.9, 0.01).name('cloud cover');
    folder.add(this.grid, 'opacity', 0, 0.2, 0.005).name('grid opacity');
    this.installDaylightDebug(debug);
  }

  /** lil-gui `Daylight`: the keyframes (except the pinned afternoon) and the non-keyframed tunables. */
  private installDaylightDebug(debug?: DebugTools): void {
    const folder = debug?.folder('Daylight');
    if (!folder) return;
    const dirty = () => {
      this.daylightDirty = true;
    };
    folder.add(GRID_NIGHT, 'boost', 0, 2, 0.05).name('grid night boost').onChange(dirty);
    folder.addColor(GRID_NIGHT, 'color').name('grid night colour').onChange(dirty);
    folder.add(DAY_TUNING, 'minKeyElevationDeg', 0, 40, 1).name('min key elevation°').onChange(dirty);
    folder.add(DAYLIGHT_TUNING, 'shadowRefitDeg', 0, 2, 0.05).name('shadow refit°');
    folder.add(DAYLIGHT_TUNING, 'nightFogNear', 0, 120, 1).name('night fog near').onChange(dirty);
    folder.add(DAYLIGHT_TUNING, 'nightFogFar', 40, 500, 1).name('night fog far').onChange(dirty);
    for (const frame of DAY_KEYFRAMES) {
      if (frame.name === 'afternoon') continue; // pinned: screenshot baselines and IconStudio rely on it
      this.addKeyframeDebug(folder.addFolder(`${frame.name} (${frame.t})`), frame, dirty);
    }
    folder.close();
  }

  private addKeyframeDebug(folder: NonNullable<ReturnType<DebugTools['folder']>>, f: DayKeyframe, dirty: () => void): void {
    folder.addColor(f, 'keyColor').name('key').onChange(dirty);
    folder.add(f, 'keyIntensity', 0, 4, 0.01).name('key ×').onChange(dirty);
    folder.addColor(f, 'hemiSky').name('hemi sky').onChange(dirty);
    folder.addColor(f, 'hemiGround').name('hemi ground').onChange(dirty);
    folder.add(f, 'hemiIntensity', 0, 3, 0.01).name('hemi ×').onChange(dirty);
    folder.addColor(f, 'skyTop').name('sky top').onChange(dirty);
    folder.addColor(f, 'skyHorizon').name('horizon / fog').onChange(dirty);
    folder.addColor(f, 'skyGlow').name('glow').onChange(dirty);
    folder.add(f, 'envIntensity', 0, 1, 0.01).name('env').onChange(dirty);
    folder.add(f, 'cloudShade', 0, 1, 0.01).name('cloud shade').onChange(dirty);
    folder.add(f, 'stars', 0, 1, 0.01).name('stars').onChange(dirty);
    folder.close();
  }
}
