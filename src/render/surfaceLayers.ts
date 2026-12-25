/**
 * One material for every tiled surface of a look: the textures sit in arrays, and each vertex says which
 * layers it takes. A model is then one draw whatever it is built of, instead of one per material.
 *
 * `surface` (4 bytes a vertex, the same across a triangle):
 *   x  colour layer + 1, or 0 for the palette, which stays the material's own `map` and `roughnessMap`;
 *      a palette vertex keeps what kind of light it is in w, an index into SURFACE_GLOWS
 *   y  normal layer + 1, or 0 for none
 *   z  roughness/metalness layer + 1, or 0 for the plain roughness in w
 *   w  roughness, 0..255
 */
import * as THREE from 'three';
import { GLOW_HASH } from './glowHash';
import { WATER_PARS, waterClock } from './movingWater';

export const SURFACE_CACHE_KEY = 'tiny-town:surface-layers:v3';

export type Surface = readonly [colour: number, normal: number, orm: number, roughness: number];

export const PALETTE_SURFACE: Surface = [0, 0, 0, 0];

/** What a palette cell can be at night; the index is the vertex's `w`. */
export const SURFACE_GLOWS = ['none', 'windows', 'shop', 'lamp', 'traffic', 'headlights', 'floodlight', 'ember'] as const;
export type SurfaceGlow = (typeof SURFACE_GLOWS)[number];

/** Levels and switches every merged material shares; a frame update writes numbers. */
export interface SurfaceGlowUniforms {
  /** Brightness by SURFACE_GLOWS index; 0 adds nothing. */
  uGlowLevels: { value: number[] };
  uLightsOn: { value: number };
  uLightsOff: { value: number };
}

export const darkGlow = (): SurfaceGlowUniforms => ({ uGlowLevels: { value: SURFACE_GLOWS.map(() => 0) }, uLightsOn: { value: 0 }, uLightsOff: { value: 0 } });

/** Where the glow colours are: the palette's own picture, and one tiling surface that lights up like a window. */
export interface SurfaceGlowMaps {
  palette: THREE.Texture;
  /** Colour layers of the lit surface and of its glow; −1 for none. */
  window: { surface: number; glow: number };
}

/** `normal` and `orm` are null in the Lambert family. */
export interface SurfaceArrays {
  colour: THREE.DataArrayTexture;
  normal: THREE.DataArrayTexture | null;
  orm: THREE.DataArrayTexture | null;
  glow: SurfaceGlowMaps;
  /** Colour layer of the surface that drifts like water; none without it. */
  water?: number;
}

/** Writes each palette vertex's kind of light, by the atlas cell its UV falls in. Call after `setSurface`. */
export function setPaletteGlow(geometry: THREE.BufferGeometry, glowOf: (u: number, v: number) => SurfaceGlow): void {
  const uv = geometry.getAttribute('uv');
  const surface = geometry.getAttribute('surface');
  for (let i = 0; i < uv.count; i += 1) surface.setW(i, SURFACE_GLOWS.indexOf(glowOf(uv.getX(i), uv.getY(i))));
}

export function setSurface(geometry: THREE.BufferGeometry, surface: Surface): void {
  const { count } = geometry.getAttribute('position');
  const data = new Uint8Array(count * 4);
  for (let i = 0; i < data.length; i += 1) data[i] = surface[i % 4];
  geometry.setAttribute('surface', new THREE.BufferAttribute(data, 4));
}

interface ShaderLike {
  uniforms: Record<string, { value: unknown }>;
  vertexShader: string;
  fragmentShader: string;
}

const VERTEX_PARS = /* glsl */ `attribute vec4 surface;
varying vec4 vSurface;
varying float vSurfaceGlow;
uniform float uGlowLevels[${SURFACE_GLOWS.length}];
uniform float uGlowWindow;
uniform float uLightsOn;
uniform float uLightsOff;
${GLOW_HASH}`;

// Homes light up one by one, seeded by where they stand, like the classic look's.
const VERTEX = /* glsl */ `#include <uv_vertex>
vSurface = surface;
vSurfaceGlow = 0.0;
if (surface.x < 0.5) vSurfaceGlow = uGlowLevels[int(surface.w + 0.5)];
else if (abs(surface.x - 1.0 - uGlowWindow) < 0.5) {
  #ifdef USE_INSTANCING
    float glowSeed = glowSeedAt(instanceMatrix[3].xz);
  #else
    float glowSeed = glowSeedAt(modelMatrix[3].xz);
  #endif
  vSurfaceGlow = uGlowLevels[${SURFACE_GLOWS.indexOf('windows')}] * step(glowSeed, uLightsOn) * step(uLightsOff, 1.0 - glowSeed);
}
`;

const FRAGMENT_PARS = /* glsl */ `varying vec4 vSurface;
varying float vSurfaceGlow;
uniform sampler2D uGlowPalette;
uniform float uGlowLayer;
uniform sampler2DArray uSurfaceColour;
uniform float uWaterLayer;
#ifdef USE_NORMALMAP_TANGENTSPACE
  uniform sampler2DArray uSurfaceNormal;
#endif
#ifdef USE_ROUGHNESSMAP
  uniform sampler2DArray uSurfaceOrm;
#endif
${WATER_PARS}
bool isWater() { return abs(vSurface.x - 1.0 - uWaterLayer) < 0.5; }
`;

const MAP = /* glsl */ `#ifdef USE_MAP
  if (isWater()) diffuseColor.rgb *= waterShade(uSurfaceColour, vMapUv, uWaterLayer);
  else diffuseColor *= vSurface.x < 0.5 ? texture2D(map, vMapUv) : texture(uSurfaceColour, vec3(vMapUv, vSurface.x - 1.0));
#endif
`;

const ROUGHNESS = /* glsl */ `float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
  vec4 surfaceOrm = vec4(0.0, vSurface.w / 255.0, 0.0, 0.0);
  if (vSurface.x < 0.5) surfaceOrm = texture2D(roughnessMap, vRoughnessMapUv);
  else if (vSurface.z > 0.5) surfaceOrm = texture(uSurfaceOrm, vec3(vRoughnessMapUv, vSurface.z - 1.0));
  roughnessFactor *= surfaceOrm.g;
#endif
`;

const METALNESS = /* glsl */ `float metalnessFactor = metalness;
#ifdef USE_ROUGHNESSMAP
  metalnessFactor *= surfaceOrm.b;
#endif
`;

const NORMAL = /* glsl */ `#ifdef USE_NORMALMAP_TANGENTSPACE
  if (vSurface.y > 0.5) {
    vec3 mapN = isWater() ? waterRelief(uSurfaceNormal, vNormalMapUv, vSurface.y - 1.0) : texture(uSurfaceNormal, vec3(vNormalMapUv, vSurface.y - 1.0)).xyz * 2.0 - 1.0;
    mapN.xy *= normalScale;
    normal = normalize(tbn * mapN);
  }
#endif
`;

const GLOW = /* glsl */ `#include <emissivemap_fragment>
#ifdef USE_MAP
  if (vSurfaceGlow > 0.0) {
    totalEmissiveRadiance += vSurfaceGlow * (vSurface.x < 0.5 ? texture2D(uGlowPalette, vMapUv) : texture(uSurfaceColour, vec3(vMapUv, uGlowLayer))).rgb;
  }
#endif
`;

const FRAGMENT_CHUNKS: ReadonlyArray<readonly [chunk: string, code: string, standardOnly: boolean]> = [
  ['#include <map_fragment>', MAP, false],
  ['#include <normal_fragment_maps>', NORMAL, false],
  ['#include <emissivemap_fragment>', GLOW, false],
  ['#include <roughnessmap_fragment>', ROUGHNESS, true],
  ['#include <metalnessmap_fragment>', METALNESS, true],
];

export function patchSurfaceShader(shader: ShaderLike, arrays: SurfaceArrays, glow: SurfaceGlowUniforms): void {
  if (!shader.vertexShader.includes('#include <uv_vertex>')) throw new Error('surface layers: the shader has no UV chunk to patch');
  shader.uniforms.uSurfaceColour = { value: arrays.colour };
  shader.uniforms.uSurfaceNormal = { value: arrays.normal };
  shader.uniforms.uSurfaceOrm = { value: arrays.orm };
  shader.uniforms.uGlowPalette = { value: arrays.glow.palette };
  shader.uniforms.uGlowWindow = { value: arrays.glow.window.surface };
  shader.uniforms.uGlowLayer = { value: Math.max(0, arrays.glow.window.glow) };
  shader.uniforms.uWaterLayer = { value: arrays.water ?? -9 };
  shader.uniforms.uWaterTime = waterClock;
  Object.assign(shader.uniforms, glow);
  shader.vertexShader = VERTEX_PARS + shader.vertexShader.replace('#include <uv_vertex>', VERTEX);
  let fragment = shader.fragmentShader;
  const standard = fragment.includes('#include <roughnessmap_fragment>');
  for (const [chunk, code, standardOnly] of FRAGMENT_CHUNKS) {
    if (standardOnly && !standard) continue;
    if (!fragment.includes(chunk)) throw new Error(`surface layers: the shader has no ${chunk} to patch`);
    fragment = fragment.replace(chunk, code);
  }
  shader.fragmentShader = FRAGMENT_PARS + fragment;
}

const patched = new WeakMap<THREE.Material, { arrays: SurfaceArrays; glow: SurfaceGlowUniforms }>();

/** Makes a (private) material read `surface` and light up by `glow`. Chains with other shader patches; a clone needs its own call. */
export function applySurfaceLayers(material: THREE.Material, arrays: SurfaceArrays, glow: SurfaceGlowUniforms): void {
  if (patched.has(material)) return;
  patched.set(material, { arrays, glow });
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    patchSurfaceShader(shader, arrays, glow);
  };
  const previousKey = material.customProgramCacheKey;
  material.customProgramCacheKey = () => `${previousKey.call(material)}|${SURFACE_CACHE_KEY}`;
  material.needsUpdate = true;
}

/** Material.clone drops shader patches: gives `copy` the layers `source` reads, if it reads any. `lit` false leaves its lights off. */
export function copySurfaceLayers(source: THREE.Material, copy: THREE.Material, lit = true): void {
  const from = patched.get(source);
  if (from) applySurfaceLayers(copy, from.arrays, lit ? from.glow : darkGlow());
}
