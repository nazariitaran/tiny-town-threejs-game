/**
 * Ground to drive over, in a look with textured ground: soil and grass that stay sharp close up, and real blades on the
 * lawns around the camera only. The blades are one fixed set of clumps that wraps round as the camera moves, so they cost the same in a
 * town of any size.
 */
import * as THREE from 'three';
import { CELL_SIZE, GROUND_Y, plot } from '../game/config';
import type { GraphicsPreset } from '../game/graphics';
import { objectDef } from '../catalog/objects';
import { groundMappingOf, PATCH_SCALE, PATCH_STRENGTH, setGroundCloseUp, type GroundCloseUp } from '../render/groundMaterial';
import { applyLampLight } from '../render/lampLight';
import { createLitMaterial, type LitMaterial, type MaterialMode } from '../render/materials';
import type { Cell, TownStateReader } from '../town/types';
import { createSeededRandom } from '../utils/random';
import { METRES, type RobotState } from './driver';
import type { TownWorld } from './solids';
import type { Solid } from './world';

/** Clumps in a square twice `reach` metres across; no clump is drawn beyond `reach`. */
const BLADES: Readonly<Record<GraphicsPreset, { clumps: number; reach: number } | null>> = {
  low: null,
  medium: { clumps: 2000, reach: 7.5 },
  high: { clumps: 4800, reach: 10 },
};
const PER_CLUMP = 7;
/** World units from here on, but where metres are named. */
const CLUMP = 0.2 / METRES;
const TALL = 0.17 / METRES;
const WIDE = 0.021 / METRES;
/** One repeat of the fine texture, and of the soil's. */
const FINE = 1.7 / METRES;
const SOIL = 2 / METRES;
/** Seconds for pressed grass to stand up again. Any length costs the same. */
const RECOVER = 180;
/** The map of when grass was pressed: cells across, a power of two, and the size of one. It is a window that moves with
 * the robot, CHUNK cells at a time, and wraps; what falls out of it is forgotten. */
const CELLS = 1024;
const CELL = 0.125 / METRES;
const CHUNK = 16;
/** In metres: the tracks from the robot's middle: aside, half their width and half their length on the ground. */
const TRACK = { aside: 0.7565, half: 0.19, long: 0.68 };
/** In metres: higher than this off the ground the tracks press nothing. */
const LOW = 0.1;
/** In metres: the height from which a solid thing keeps grass from growing, and the gap round it. */
const COVERS = 0.03;
const CLEAR = 0.05;

/** Blades seen from above, as brightness around 1; it repeats. */
function fineTexture(): { texture: THREE.CanvasTexture; mean: number } {
  const size = 512;
  const random = createSeededRandom(77);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const pen = canvas.getContext('2d', { willReadFrequently: true })!;
  pen.fillStyle = 'rgb(70 70 70)';
  pen.fillRect(0, 0, size, size);
  pen.lineCap = 'round';
  const strokes = 9000;
  for (let i = 0; i < strokes; i += 1) {
    const x = random() * size;
    const y = random() * size;
    const turn = random() * 2 * Math.PI;
    const long = 9 + 17 * random();
    const bend = (random() - 0.5) * 9;
    const light = Math.round(70 + 120 * (i / strokes) ** 0.7 + 55 * (random() - 0.5));
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    pen.strokeStyle = `rgb(${light} ${light} ${light})`;
    pen.lineWidth = 1.2 + 1.5 * random();
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const px = x + ox;
        const py = y + oy;
        if (px < -40 || py < -40 || px > size + 40 || py > size + 40) continue;
        pen.beginPath();
        pen.moveTo(px, py);
        pen.quadraticCurveTo(px + (c * long) / 2 - s * bend, py + (s * long) / 2 + c * bend, px + c * long, py + s * long);
        pen.stroke();
      }
    }
  }
  const { data } = pen.getImageData(0, 0, size, size);
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) sum += data[i];
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return { texture, mean: sum / (data.length / 4) / 255 };
}

/** How pressed the grass is at p, and how much of it is under something solid; nothing outside the window. */
const PRESSED = /* glsl */ `
  uniform highp sampler2D uPressed;
  uniform vec2 uPressedMiddle;
  uniform float uPressedClock;
  vec2 lawnCell(ivec2 cell) {
    float when = texelFetch(uPressed, cell & ${CELLS - 1}, 0).r;
    return vec2(when > 0.0 ? clamp(1.0 - (uPressedClock - when) / ${RECOVER.toFixed(1)}, 0.0, 1.0) : 0.0, when < 0.0 ? 1.0 : 0.0);
  }
  vec2 lawnPressed(vec2 p) {
    vec2 off = abs(p - uPressedMiddle) / ${((CELLS * CELL) / 2).toFixed(4)};
    if (max(off.x, off.y) > 0.97) return vec2(0.0);
    // Times cannot be blended by the sampler, only what they come to.
    vec2 at = p / ${CELL.toFixed(6)} - 0.5, f = fract(at);
    ivec2 i = ivec2(floor(at));
    return mix(mix(lawnCell(i), lawnCell(i + ivec2(1, 0)), f.x), mix(lawnCell(i + ivec2(0, 1)), lawnCell(i + ivec2(1, 1)), f.x), f.y);
  }`;

/** Shared by every drive: a ground material keeps the uniforms its close-up shader was first compiled with. */
const PRESSED_UNIFORMS = {
  uPressed: { value: null as THREE.Texture | null },
  uPressedMiddle: { value: new THREE.Vector2() },
  uPressedClock: { value: 1 },
};
let fine: ReturnType<typeof fineTexture> | null = null;
let closeUp: GroundCloseUp | null = null;
let soilCloseUp: GroundCloseUp | null = null;

const closeUpPars = (mean: number): string => /* glsl */ `${PRESSED}
  uniform sampler2D uFine;
  float closeUpShade(vec2 p) {
    // Two sizes at an angle to each other hide the repeat.
    float near = texture2D(uFine, p / ${FINE.toFixed(4)}).r;
    float far = texture2D(uFine, mat2(0.8, 0.6, -0.6, 0.8) * p / ${(FINE * 2.7).toFixed(4)}).r;
    return mix(1.0, mix(near, far, 0.35) / ${mean.toFixed(4)}, 0.85);
  }`;

const SOIL_PARS = /* glsl */ `${PRESSED}
  uniform sampler2D uSoil;
  float soilHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float soilNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(soilHash(i), soilHash(i + vec2(1, 0)), f.x), mix(soilHash(i + vec2(0, 1)), soilHash(i + vec2(1, 1)), f.x), f.y);
  }
  // Slides the picture to another place from one stretch of ground to the next, so that its repeat never lines up.
  vec3 closeUpSoil(vec2 p) {
    vec2 uv = p / ${SOIL.toFixed(4)}, dx = dFdx(uv), dy = dFdy(uv);
    float place = 9.0 * soilNoise(p * 2.6 + 50.0), i = floor(place), f = place - i;
    vec3 a = textureGrad(uSoil, uv + sin(vec2(3.0, 7.0) * i), dx, dy).rgb, b = textureGrad(uSoil, uv + sin(vec2(3.0, 7.0) * (i + 1.0)), dx, dy).rgb;
    return mix(a, b, smoothstep(0.35, 0.65, f + 0.35 * (b.z - a.z)));
  }`;
const SOIL_UNIFORM = { value: null as THREE.Texture | null };

/** The soil's close-up picture (LookMaterials.fieldCloseUp); the caller disposes it. */
export async function loadSoil(url: string): Promise<THREE.Texture> {
  const texture = await new THREE.TextureLoader().loadAsync(url);
  texture.flipY = false;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** A handful of blades: position is (across, up the blade 0 to 1, 0), root is where each stands and which way it faces. */
function clumpGeometry(clumps: number, reach: number): THREE.InstancedBufferGeometry {
  let random = createSeededRandom(5);
  const position: number[] = [];
  const normal: number[] = [];
  const root: number[] = [];
  const shape: number[] = [];
  const index: number[] = [];
  for (let b = 0; b < PER_CLUMP; b += 1) {
    const a = random() * 2 * Math.PI;
    const r = CLUMP * Math.sqrt(random());
    const face = random() * 2 * Math.PI;
    const tall = 0.62 + 0.6 * random();
    const lean = 0.25 + 0.55 * random();
    const first = position.length / 3;
    for (const [across, up] of [[-1, 0], [1, 0], [-0.72, 0.5], [0.72, 0.5], [0, 1]]) {
      position.push(across, up, 0);
      // Without normals three.js shades the faces flat.
      normal.push(0, 1, 0);
      root.push(Math.cos(a) * r, Math.sin(a) * r, face);
      shape.push(tall, lean);
    }
    index.push(first, first + 1, first + 2, first + 2, first + 1, first + 3, first + 2, first + 3, first + 4);
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('root', new THREE.Float32BufferAttribute(root, 3));
  geometry.setAttribute('shape', new THREE.Float32BufferAttribute(shape, 2));
  geometry.setIndex(index);

  random = createSeededRandom(23);
  const side = Math.ceil(Math.sqrt(clumps));
  const step = (2 * reach) / side;
  const places = new Float32Array(side * side * 4);
  for (let i = 0; i < side * side; i += 1) {
    places[i * 4] = ((i % side) + random()) * step;
    places[i * 4 + 1] = (Math.floor(i / side) + random()) * step;
    places[i * 4 + 2] = random() * 2 * Math.PI;
    places[i * 4 + 3] = random();
  }
  geometry.setAttribute('clump', new THREE.InstancedBufferAttribute(places, 4));
  geometry.instanceCount = side * side;
  return geometry;
}

function patchBlades(shader: THREE.WebGLProgramParametersWithUniforms): void {
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      /* glsl */ `#include <common>
      attribute vec3 root;
      attribute vec2 shape;
      attribute vec4 clump;
      uniform sampler2D uTiles;
      uniform highp sampler2DArray uGroundColour;
      uniform vec2 uGroundLook;
      uniform vec2 uMiddle, uJet, uJetWay;
      uniform float uReach, uTime, uWind, uBlast;
      varying vec3 vBlade;
      ${PRESSED}`,
    )
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
    .replace(
      '#include <begin_vertex>',
      /* glsl */ `// Each clump stands at the one of its places, a square apart, that is nearest the middle.
      vec2 home = uMiddle + mod(clump.xy - uMiddle + uReach, 2.0 * uReach) - uReach;
      float c = cos(clump.z), s = sin(clump.z), up = position.y;
      vec2 at = home + mat2(c, s, -s, c) * root.xy * (0.8 + 0.5 * clump.w);
      ivec2 tiles = textureSize(uTiles, 0), tile = ivec2(floor(at / ${CELL_SIZE.toFixed(4)} + 0.5 * vec2(tiles)));
      bool inside = all(greaterThanEqual(tile, ivec2(0))) && all(lessThan(tile, tiles));
      vec4 lawn = inside ? texelFetch(uTiles, tile, 0) : vec4(0.0);
      vec2 press = lawnPressed(at);
      // Each clump comes in at a distance of its own, and in the colour of the ground, so none is seen to arrive.
      float away = distance(at, uMiddle) / uReach, late = 0.45 + 0.4 * clump.w;
      float edge = 1.0 - smoothstep(late, late + 0.14, away), fine = 1.0 - smoothstep(0.3, 0.75, away);
      float tall = ${TALL.toFixed(5)} * shape.x * (0.75 + 0.5 * clump.w) * edge * (1.0 - smoothstep(0.25, 0.6, press.g)) * lawn.a;
      float face = root.z + clump.z;
      vec2 side = vec2(cos(face), sin(face)), lean = vec2(-side.y, side.x) * shape.y;
      float gust = sin(uTime * 1.7 + dot(at, vec2(5.1, 3.3))) + 0.5 * sin(uTime * 4.3 + dot(at, vec2(13.0, -9.0)) + clump.w * 6.0);
      lean += vec2(0.8, 0.6) * (0.12 + 0.13 * gust) * uWind;
      // The boosters blow it flat behind them, and it flutters.
      vec2 off = at - uJet;
      float along = dot(off, uJetWay), across = dot(off, vec2(-uJetWay.y, uJetWay.x));
      float blown = uBlast * smoothstep(-0.05, 0.05, along) * (1.0 - smoothstep(0.1, 0.6, along)) * exp(-across * across * 60.0);
      lean += uJetWay * blown * (2.2 + 0.5 * sin(uTime * 47.0 + clump.w * 30.0));
      lean += normalize(lean + 0.001) * 2.6 * press.r;
      // It bends over without growing longer.
      float bent = length(lean), stand = 1.0 / sqrt(1.0 + bent * bent * up);
      float wide = ${WIDE.toFixed(5)} * (1.0 + 0.9 * smoothstep(0.3, 1.6, distance(at, cameraPosition.xz))) * step(1e-5, tall);
      vec3 transformed = vec3(at.x, 0.0, at.y);
      transformed.xz += side * position.x * wide * 0.5 + lean * up * up * tall * stand;
      transformed.y += up * tall * stand;
      // The ground's own large patches, so that the blades grow out of the colour under them.
      vec3 mean = max(textureLod(uGroundColour, vec3(0.5, 0.5, uGroundLook.y), 16.0).rgb, vec3(0.01));
      vec3 patched = textureLod(uGroundColour, vec3(at * uGroundLook.x * ${PATCH_SCALE.toFixed(3)} + 0.37, uGroundLook.y), 3.0).rgb / mean;
      // Dark at the root and pale at the tip, which is what tells one blade from the next.
      vBlade = lawn.rgb * mix(vec3(1.0), patched, ${PATCH_STRENGTH.toFixed(2)}) * mix(vec3(1.0), mix(0.55, 1.42 + 0.3 * (clump.w - 0.5), up) * mix(vec3(1.0), vec3(1.1, 1.02, 0.8), up * shape.y), fine) * (1.0 - 0.35 * press.r);`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vBlade;')
    .replace('#include <map_fragment>', 'diffuseColor.rgb = vBlade;')
    // Both faces of a blade are lit as the lawn is.
    .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0;\nvec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;');
}

/** When each spot was last pressed, in seconds of `clock`: 0 is never, below 0 something stands there. */
class PressedMap {
  readonly texture: THREE.DataTexture;
  readonly middle = new THREE.Vector2();
  clock = 1;
  private readonly data = new Float32Array(CELLS * CELLS);
  /** Never drawn with: it is how three.js is told to send a part of the same numbers. */
  private readonly source: THREE.DataTexture;
  private readonly region = new THREE.Box2();
  private readonly corner = new THREE.Vector2();
  private cx = NaN;
  private cz = NaN;

  /** What keeps the grass from growing. */
  private readonly covers: readonly Solid[];

  constructor(private readonly renderer: THREE.WebGLRenderer, { world, paved }: TownWorld) {
    this.covers = [...world.boxes.filter((b) => b.bottom <= 0 && b.h >= COVERS), ...paved];
    this.texture = new THREE.DataTexture(this.data, CELLS, CELLS, THREE.RedFormat, THREE.FloatType);
    this.source = new THREE.DataTexture(this.data, CELLS, CELLS, THREE.RedFormat, THREE.FloatType);
  }

  update(state: Readonly<RobotState>, dt: number): void {
    const { x, y, z, heading, phase } = state;
    this.clock += dt;
    this.shift(x, z);
    const lying = phase === 'down' || phase === 'rise';
    if (dt <= 0 || phase === 'air' || phase === 'fall' || (y * METRES > LOW && !lying)) return;
    const c = Math.cos(heading);
    const s = Math.sin(heading);
    const r = Math.ceil(1.2 / METRES / CELL);
    const i0 = Math.floor(x / CELL) - r;
    const k0 = Math.floor(z / CELL) - r;
    for (let k = k0; k <= k0 + 2 * r; k += 1) {
      for (let i = i0; i <= i0 + 2 * r; i += 1) {
        const dx = ((i + 0.5) * CELL - x) * METRES;
        const dz = ((k + 0.5) * CELL - z) * METRES;
        const over = lying ? dx * dx + dz * dz < 0.9 : Math.abs(dx * s + dz * c) < TRACK.long && Math.abs(Math.abs(dx * c - dz * s) - TRACK.aside) < TRACK.half;
        const slot = this.slot(i, k);
        if (over && this.data[slot] >= 0) this.data[slot] = this.clock;
      }
    }
    this.send(i0, k0, 2 * r + 1, 2 * r + 1);
  }

  dispose(): void {
    this.texture.dispose();
    this.source.dispose();
  }

  private slot(i: number, k: number): number {
    return (k & (CELLS - 1)) * CELLS + (i & (CELLS - 1));
  }

  /** Sends w × d cells from (i, k), in up to four parts where they run over the map's edge. */
  private send(i: number, k: number, w: number, d: number): void {
    for (let z = 0; z < d; ) {
      const row = (k + z) & (CELLS - 1);
      const deep = Math.min(d - z, CELLS - row);
      for (let x = 0; x < w; ) {
        const column = (i + x) & (CELLS - 1);
        const wide = Math.min(w - x, CELLS - column);
        this.corner.set(column, row);
        this.region.min.copy(this.corner);
        this.region.max.set(column + wide, row + deep);
        this.renderer.copyTextureToTexture(this.source, this.texture, this.region, this.corner);
        x += wide;
      }
      z += deep;
    }
  }

  /** Ground that has just come into the window: untouched, but for what stands on it. */
  private fresh(i0: number, k0: number, w: number, d: number): void {
    const { data } = this;
    for (let k = k0; k < k0 + d; k += 1) for (let i = i0; i < i0 + w; i += 1) data[this.slot(i, k)] = 0;
    const m = CELL * METRES;
    for (const b of this.covers) {
      const reach = b.reach + m;
      const iFrom = Math.max(i0, Math.floor((b.x - reach) / m));
      const iTo = Math.min(i0 + w, Math.ceil((b.x + reach) / m));
      if (iFrom >= iTo) continue;
      const kFrom = Math.max(k0, Math.floor((b.z - reach) / m));
      const kTo = Math.min(k0 + d, Math.ceil((b.z + reach) / m));
      for (let k = kFrom; k < kTo; k += 1) {
        for (let i = iFrom; i < iTo; i += 1) {
          const x = (i + 0.5) * m - b.x;
          const z = (k + 0.5) * m - b.z;
          if (Math.abs(x * b.c - z * b.s) < b.w / 2 + CLEAR && Math.abs(x * b.s + z * b.c) < b.d / 2 + CLEAR) data[this.slot(i, k)] = -1;
        }
      }
    }
  }

  private shift(x: number, z: number): void {
    const nx = Math.round(x / CELL / CHUNK) * CHUNK;
    const nz = Math.round(z / CELL / CHUNK) * CHUNK;
    const half = CELLS / 2;
    if (nx === this.cx && nz === this.cz) return;
    const dx = nx - this.cx;
    const dz = nz - this.cz;
    if (Math.abs(dx) < CELLS && Math.abs(dz) < CELLS) {
      if (dx) this.renew(dx > 0 ? this.cx + half : nx - half, nz - half, Math.abs(dx), CELLS);
      if (dz) this.renew(nx - half, dz > 0 ? this.cz + half : nz - half, CELLS, Math.abs(dz));
    } else {
      this.fresh(nx - half, nz - half, CELLS, CELLS);
      this.texture.needsUpdate = true;
    }
    this.cx = nx;
    this.cz = nz;
    this.middle.set(nx * CELL, nz * CELL);
  }

  private renew(i: number, k: number, w: number, d: number): void {
    this.fresh(i, k, w, d);
    this.send(i, k, w, d);
  }
}

/** The lawn's colour in each cell, linear, and in alpha whether grass grows there. */
function tileTexture(town: TownStateReader, lawn: THREE.Color): THREE.DataTexture {
  const { width, depth } = plot;
  const data = new Uint8Array(width * depth * 4);
  const cell: Cell = { x: 0, z: 0 };
  for (cell.z = 0; cell.z < depth; cell.z += 1) {
    for (cell.x = 0; cell.x < width; cell.x += 1) {
      const kind = town.getGround(cell);
      const object = town.getObjectAt(cell);
      if ((kind !== 'grass' && kind !== 'meadow') || (object && objectDef(object.kind).coversGround)) continue;
      data.set([Math.round(lawn.r * 255), Math.round(lawn.g * 255), Math.round(lawn.b * 255), 255], (cell.z * width + cell.x) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, width, depth, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.needsUpdate = true;
  return texture;
}

export class Lawn {
  private readonly map: PressedMap;
  private readonly tiles: THREE.DataTexture;
  private readonly blades: THREE.Mesh | null = null;
  private readonly look = new THREE.Vector3();
  private readonly reach: number;
  private readonly uniforms = {
    uMiddle: { value: new THREE.Vector2() },
    uTime: { value: 0 },
    uWind: { value: 1 },
    uBlast: { value: 0 },
    uJet: { value: new THREE.Vector2() },
    uJetWay: { value: new THREE.Vector2(0, -1) },
  };

  /** `field`, `lawn`: the look's grounds. They are the look's own materials, handed back as they were on dispose. */
  constructor(
    scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
    town: TownStateReader,
    world: TownWorld,
    private readonly field: LitMaterial,
    private readonly lawn: LitMaterial,
    soil: THREE.Texture,
    preset: GraphicsPreset,
    mode: MaterialMode,
  ) {
    this.map = new PressedMap(renderer, world);
    this.tiles = tileTexture(town, lawn.color);
    PRESSED_UNIFORMS.uPressed.value = this.map.texture;
    PRESSED_UNIFORMS.uPressedMiddle.value = this.map.middle;
    fine ??= fineTexture();
    closeUp ??= { pars: closeUpPars(fine.mean), uniforms: { ...PRESSED_UNIFORMS, uFine: { value: fine.texture } } };
    SOIL_UNIFORM.value = soil;
    soilCloseUp ??= { pars: SOIL_PARS, uniforms: { ...PRESSED_UNIFORMS, uSoil: SOIL_UNIFORM } };
    setGroundCloseUp(field, soilCloseUp);
    setGroundCloseUp(lawn, closeUp);

    const plan = BLADES[preset];
    const mapping = groundMappingOf(lawn);
    this.reach = plan ? plan.reach / METRES : 0;
    if (!plan || !mapping) return;
    const material = createLitMaterial({ roughness: 0.95, metalness: 0, side: THREE.DoubleSide }, mode);
    material.name = 'robot-lawn';
    const { texture, repeat } = mapping;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, PRESSED_UNIFORMS, this.uniforms, {
        uReach: { value: this.reach },
        uTiles: { value: this.tiles },
        uGroundColour: { value: texture.arrays.colour },
        uGroundLook: { value: new THREE.Vector2(1 / repeat, texture.colour) },
      });
      patchBlades(shader);
    };
    material.customProgramCacheKey = () => 'tiny-town:robot-lawn:v1';
    applyLampLight(material);
    this.blades = new THREE.Mesh(clumpGeometry(plan.clumps, this.reach), material);
    this.blades.name = 'robot-lawn';
    this.blades.position.y = GROUND_Y;
    this.blades.receiveShadow = true;
    this.blades.frustumCulled = false;
    scene.add(this.blades);
  }

  get hasBlades(): boolean {
    return this.blades !== null;
  }

  /** After the camera has moved. `calm`: no wind. */
  update(state: Readonly<RobotState>, camera: THREE.Camera, calm: boolean, dt: number): void {
    const u = this.uniforms;
    u.uTime.value = (u.uTime.value + dt) % 1000;
    u.uWind.value = calm ? 0 : 1;
    this.map.update(state, dt);
    PRESSED_UNIFORMS.uPressedClock.value = this.map.clock;
    // Most of the set stands in front of the camera, where it is seen.
    const { look } = this;
    camera.getWorldDirection(look).setY(0).normalize();
    u.uMiddle.value.set(camera.position.x + look.x * this.reach * 0.82, camera.position.z + look.z * this.reach * 0.82);
    u.uJetWay.value.set(-Math.sin(state.heading), -Math.cos(state.heading));
    u.uJet.value.set(state.x, state.z).addScaledVector(u.uJetWay.value, 0.7 / METRES);
    u.uBlast.value = state.burn * Math.max(0, 1 - (state.y * METRES) / 1.5);
  }

  dispose(): void {
    setGroundCloseUp(this.field, null);
    setGroundCloseUp(this.lawn, null);
    if (this.blades) {
      this.blades.removeFromParent();
      this.blades.geometry.dispose();
      (this.blades.material as THREE.Material).dispose();
    }
    this.tiles.dispose();
    fine?.texture.dispose(); // from the GPU only: the next drive sends it again
    this.map.dispose();
  }
}
