/**
 * One material for every tiled surface of a look: the textures sit in arrays, and each vertex says which
 * layers it takes. A model is then one draw whatever it is built of, instead of one per material.
 *
 * `surface` (4 bytes a vertex, the same across a triangle):
 *   x  colour layer + 1, or 0 for the palette, which stays the material's own `map` and `roughnessMap`
 *   y  normal layer + 1, or 0 for none
 *   z  roughness/metalness layer + 1, or 0 for the plain roughness in w
 *   w  roughness, 0..255
 */
import * as THREE from 'three';

export const SURFACE_CACHE_KEY = 'tiny-town:surface-layers:v1';

export type Surface = readonly [colour: number, normal: number, orm: number, roughness: number];

export const PALETTE_SURFACE: Surface = [0, 0, 0, 0];

/** `normal` and `orm` are null in the Lambert family. */
export interface SurfaceArrays {
  colour: THREE.DataArrayTexture;
  normal: THREE.DataArrayTexture | null;
  orm: THREE.DataArrayTexture | null;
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
`;

const FRAGMENT_PARS = /* glsl */ `varying vec4 vSurface;
uniform sampler2DArray uSurfaceColour;
#ifdef USE_NORMALMAP_TANGENTSPACE
  uniform sampler2DArray uSurfaceNormal;
#endif
#ifdef USE_ROUGHNESSMAP
  uniform sampler2DArray uSurfaceOrm;
#endif
`;

const MAP = /* glsl */ `#ifdef USE_MAP
  diffuseColor *= vSurface.x < 0.5 ? texture2D(map, vMapUv) : texture(uSurfaceColour, vec3(vMapUv, vSurface.x - 1.0));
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
    vec3 mapN = texture(uSurfaceNormal, vec3(vNormalMapUv, vSurface.y - 1.0)).xyz * 2.0 - 1.0;
    mapN.xy *= normalScale;
    normal = normalize(tbn * mapN);
  }
#endif
`;

const FRAGMENT_CHUNKS: ReadonlyArray<readonly [chunk: string, code: string, standardOnly: boolean]> = [
  ['#include <map_fragment>', MAP, false],
  ['#include <normal_fragment_maps>', NORMAL, false],
  ['#include <roughnessmap_fragment>', ROUGHNESS, true],
  ['#include <metalnessmap_fragment>', METALNESS, true],
];

export function patchSurfaceShader(shader: ShaderLike, arrays: SurfaceArrays): void {
  if (!shader.vertexShader.includes('#include <uv_vertex>')) throw new Error('surface layers: the shader has no UV chunk to patch');
  shader.uniforms.uSurfaceColour = { value: arrays.colour };
  shader.uniforms.uSurfaceNormal = { value: arrays.normal };
  shader.uniforms.uSurfaceOrm = { value: arrays.orm };
  shader.vertexShader = VERTEX_PARS + shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvSurface = surface;');
  let fragment = shader.fragmentShader;
  const standard = fragment.includes('#include <roughnessmap_fragment>');
  for (const [chunk, code, standardOnly] of FRAGMENT_CHUNKS) {
    if (standardOnly && !standard) continue;
    if (!fragment.includes(chunk)) throw new Error(`surface layers: the shader has no ${chunk} to patch`);
    fragment = fragment.replace(chunk, code);
  }
  shader.fragmentShader = FRAGMENT_PARS + fragment;
}

const patched = new WeakMap<THREE.Material, SurfaceArrays>();

/** Makes a (private) material read `surface`. Chains with other shader patches; a clone needs its own call. */
export function applySurfaceLayers(material: THREE.Material, arrays: SurfaceArrays): void {
  if (patched.has(material)) return;
  patched.set(material, arrays);
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    patchSurfaceShader(shader, arrays);
  };
  const previousKey = material.customProgramCacheKey;
  material.customProgramCacheKey = () => `${previousKey.call(material)}|${SURFACE_CACHE_KEY}`;
  material.needsUpdate = true;
}

/** Material.clone drops shader patches: gives `copy` the layers `source` reads, if it reads any. */
export function copySurfaceLayers(source: THREE.Material, copy: THREE.Material): void {
  const arrays = patched.get(source);
  if (arrays) applySurfaceLayers(copy, arrays);
}
