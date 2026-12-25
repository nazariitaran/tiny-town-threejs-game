/**
 * The street lamps' light on whatever stands under them. No real lights: the lamps are drawn into one small map of the
 * plot, and every lit material looks up how much falls on it and from where, so any number of lamps costs one lookup.
 */
import * as THREE from 'three';
import { CELL_SIZE, plot } from '../game/config';

export const LAMP_LIGHT_CACHE_KEY = 'tiny-town:lamp-light:v1';

/** Map texels along a cell. */
const TEXELS = 4;
/** Cells of the land round the plot that a lamp at its edge still lights. */
const MARGIN = 4;

export interface LampSpot {
  x: number;
  y: number;
  z: number;
}

const uniforms = {
  /** Light on level ground, then how far off the lamp is in x and z, weighted by that light. */
  uLampMap: { value: null as THREE.DataTexture | null },
  /** One over the map's size in world units. */
  uLampArea: { value: new THREE.Vector2(1, 1) },
  uLampLight: { value: new THREE.Color(0, 0, 0) },
  /** The lamps' height; 0 while they are off. */
  uLampHeight: { value: 0 },
};

/** Light on level ground `d` from under a lamp `height` up, 1 right below it and 0 from `reach` on. */
export function lampFalloff(d: number, height: number, reach: number): number {
  if (d >= reach) return 0;
  const edge = 1 - (d / reach) ** 2;
  return (edge * edge) / (1 + (d / height) ** 2) ** 1.5;
}

/** Draws the lamps into the map; they share one height. */
export function layLampLight(lamps: Iterable<LampSpot>, height: number, reach: number): void {
  const w = (plot.width + 2 * MARGIN) * TEXELS;
  const d = (plot.depth + 2 * MARGIN) * TEXELS;
  const size = CELL_SIZE / TEXELS;
  const sum = new Float32Array(w * d * 4);
  for (const lamp of lamps) {
    const cx = lamp.x / size + w / 2 - 0.5;
    const cz = lamp.z / size + d / 2 - 0.5;
    const r = reach / size;
    for (let k = Math.max(0, Math.ceil(cz - r)); k <= Math.min(d - 1, cz + r); k += 1) {
      for (let i = Math.max(0, Math.ceil(cx - r)); i <= Math.min(w - 1, cx + r); i += 1) {
        const dx = (cx - i) * size;
        const dz = (cz - k) * size;
        const light = lampFalloff(Math.hypot(dx, dz), height, reach);
        const at = (k * w + i) * 4;
        sum[at] += light;
        sum[at + 1] += light * dx;
        sum[at + 2] += light * dz;
      }
    }
  }
  let map = uniforms.uLampMap.value;
  if (!map || map.image.width !== w || map.image.height !== d) {
    map?.dispose();
    map = new THREE.DataTexture(new Uint16Array(w * d * 4), w, d, THREE.RGBAFormat, THREE.HalfFloatType);
    map.name = 'lamp-light';
    map.minFilter = map.magFilter = THREE.LinearFilter;
    uniforms.uLampMap.value = map;
  }
  const data = map.image.data as unknown as Uint16Array;
  for (let i = 0; i < sum.length; i += 1) data[i] = THREE.DataUtils.toHalfFloat(sum[i]);
  map.needsUpdate = true;
  uniforms.uLampArea.value.set(1 / (w * size), 1 / (d * size));
}

/** `height` 0 turns the lamps off. */
export function setLampLight(colour: THREE.Color, strength: number, height: number): void {
  uniforms.uLampLight.value.copy(colour).multiplyScalar(strength);
  uniforms.uLampHeight.value = strength > 0 ? height : 0;
}

export function disposeLampLight(): void {
  uniforms.uLampMap.value?.dispose();
  uniforms.uLampMap.value = null;
  uniforms.uLampHeight.value = 0;
}

const VERTEX_PARS = /* glsl */ `varying vec3 vLampAt;
`;

const VERTEX = /* glsl */ `#include <project_vertex>
{
  vec4 lampAt = vec4(transformed, 1.0);
  #ifdef USE_BATCHING
    lampAt = batchingMatrix * lampAt;
  #endif
  #ifdef USE_INSTANCING
    lampAt = instanceMatrix * lampAt;
  #endif
  vLampAt = (modelMatrix * lampAt).xyz;
}
`;

const FRAGMENT_PARS = /* glsl */ `varying vec3 vLampAt;
uniform sampler2D uLampMap;
uniform vec2 uLampArea;
uniform vec3 uLampLight;
uniform float uLampHeight;
`;

const FRAGMENT = /* glsl */ `#include <emissivemap_fragment>
if (uLampHeight > 0.0) {
  vec4 lamp = texture2D(uLampMap, vLampAt.xz * uLampArea + 0.5);
  if (lamp.r > 0.001) {
    vec3 lampWay = normalize(vec3(lamp.g / lamp.r, max(uLampHeight - vLampAt.y, 0.02), lamp.b / lamp.r));
    // The map's light already counts how level ground faces the lamp.
    float lampFacing = max(dot(normal, (viewMatrix * vec4(lampWay, 0.0)).xyz), 0.0) / max(lampWay.y, 0.3);
    // The shade over the bulb keeps the light down.
    float lampBelow = 1.0 - smoothstep(0.3, 0.85, vLampAt.y / uLampHeight);
    // Part grey, as eyes see little colour by lamplight: full colour turns lawns acid green.
    vec3 lampSeen = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))), 0.4);
    totalEmissiveRadiance += lampSeen * uLampLight * (lamp.r * min(lampFacing, 1.4) * lampBelow);
  }
}
`;

interface ShaderLike {
  uniforms: Record<string, { value: unknown }>;
  vertexShader: string;
  fragmentShader: string;
}

/** Shaders without the hooks are left alone. */
export function patchLampShader(shader: ShaderLike): void {
  if (!shader.vertexShader.includes('#include <project_vertex>') || !shader.fragmentShader.includes('#include <emissivemap_fragment>')) return;
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = VERTEX_PARS + shader.vertexShader.replace('#include <project_vertex>', VERTEX);
  shader.fragmentShader = FRAGMENT_PARS + shader.fragmentShader.replace('#include <emissivemap_fragment>', FRAGMENT);
}

const lit = new WeakSet<THREE.Material>();

/** Lets the lamps shine on a lit material. Call it after the material's other shader patches; a clone needs its own call. Idempotent. */
export function applyLampLight<T extends THREE.Material>(material: T): T {
  if (lit.has(material)) return material;
  lit.add(material);
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    patchLampShader(shader);
  };
  const previousKey = material.customProgramCacheKey;
  material.customProgramCacheKey = () => `${previousKey.call(material)}|${LAMP_LIGHT_CACHE_KEY}`;
  material.needsUpdate = true;
  return material;
}
