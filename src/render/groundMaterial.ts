/**
 * Textured ground: the texture is laid on the world's x and z, so tiles, model pieces and the field run
 * into each other with no seam whatever their own UVs or rotation.
 * The texture only adds detail: its average is divided out, so a surface keeps the colour it is given.
 */
import type * as THREE from 'three';
import { WATER_PARS, waterClock } from './movingWater';
import type { SurfaceArrays } from './surfaceLayers';

export const GROUND_CACHE_KEY = 'tiny-town:ground:v2';
export const WATER_CACHE_KEY = 'tiny-town:ground-water:v1';
export const SOIL_CACHE_KEY = 'tiny-town:ground-soil:v1';

/** Size of the large, faint patches against one repeat of the texture; they hide that it repeats. */
export const PATCH_SCALE = 0.113;
export const PATCH_STRENGTH = 0.55;

const VERTEX_UV = /* glsl */ `#include <uv_vertex>
{
  vec4 groundPoint = vec4(position, 1.0);
  #ifdef USE_INSTANCING
    groundPoint = instanceMatrix * groundPoint;
  #endif
  vec2 groundUv = (modelMatrix * groundPoint).xz * uGroundRepeat;
  #ifdef USE_MAP
    vMapUv = groundUv;
  #endif
  #ifdef USE_NORMALMAP
    vNormalMapUv = groundUv;
  #endif
}
`;

// The large bias reads the smallest mip: the texture's average colour.
const FRAGMENT_MAP = /* glsl */ `#ifdef USE_MAP
{
  vec3 groundMean = max(texture(uGroundColour, vec3(vMapUv, uGroundLayers.x), 16.0).rgb, vec3(0.01));
  vec3 groundPatch = texture(uGroundColour, vec3(vMapUv * ${PATCH_SCALE.toFixed(3)} + 0.37, uGroundLayers.x), 1.0).rgb / groundMean;
  vec3 groundDetail = texture(uGroundColour, vec3(vMapUv, uGroundLayers.x)).rgb / groundMean;
  #ifdef GROUND_CLOSE_UP
    vec2 groundAt = vMapUv / uGroundRepeat;
    float groundNear = 1.0 - smoothstep(1.5, 7.0, length(vViewPosition));
    groundDetail = mix(groundDetail, mix(vec3(1.0), groundDetail, 0.3) * closeUpShade(groundAt), groundNear) * (1.0 - 0.4 * lawnPressed(groundAt).r);
  #endif
  diffuseColor.rgb *= groundDetail * mix(vec3(1.0), groundPatch, ${PATCH_STRENGTH.toFixed(2)});
}
#endif
`;

const FRAGMENT_NORMAL = /* glsl */ `#ifdef USE_NORMALMAP_TANGENTSPACE
{
  vec3 mapN = texture(uGroundNormal, vec3(vNormalMapUv, uGroundLayers.y)).xyz * 2.0 - 1.0;
  mapN.xy *= normalScale;
  normal = normalize(tbn * mapN);
}
#endif
`;

// Two sizes of patches, from a small mip: single stones must not show in them, blown up.
const SOIL_MAP = /* glsl */ `#ifdef USE_MAP
{
  vec3 groundMean = max(texture(uGroundColour, vec3(vMapUv, uGroundLayers.x), 16.0).rgb, vec3(0.01));
  vec3 small = textureLod(uGroundColour, vec3(vMapUv * ${PATCH_SCALE.toFixed(3)} + 0.37, uGroundLayers.x), 3.6).rgb / groundMean;
  vec3 large = textureLod(uGroundColour, vec3(mat2(0.8, 0.6, -0.6, 0.8) * vMapUv * 0.043 + 0.71, uGroundLayers.x), 3.6).rgb / groundMean;
  vec3 groundDetail = texture(uGroundColour, vec3(vMapUv, uGroundLayers.x)).rgb / groundMean;
  #ifdef GROUND_CLOSE_UP
    vec2 groundAt = vMapUv / uGroundRepeat;
    soilNear = 1.0 - smoothstep(1.5, 7.0, length(vViewPosition));
    soilClose = closeUpSoil(groundAt);
    float bright = 2.0 * soilClose.z;
    // Stones are the pale part of it, and greyer than the soil.
    vec3 closeColour = bright * mix(vec3(1.0, 0.985, 0.96), vec3(1.0, 1.02, 1.05), smoothstep(0.9, 1.4, bright));
    groundDetail = mix(groundDetail, mix(vec3(1.0), groundDetail, 0.3) * closeColour, soilNear) * (1.0 - 0.24 * lawnPressed(groundAt).r);
  #endif
  diffuseColor.rgb *= groundDetail * mix(vec3(1.0), small, 1.3) * mix(vec3(1.0), large, 1.3);
}
#endif
`;

const SOIL_NORMAL = /* glsl */ `#ifdef USE_NORMALMAP_TANGENTSPACE
{
  vec3 mapN = texture(uGroundNormal, vec3(vNormalMapUv, uGroundLayers.y)).xyz * 2.0 - 1.0;
  mapN.xy *= normalScale;
  #ifdef GROUND_CLOSE_UP
    mapN.xy = mapN.xy * (1.0 - 0.8 * soilNear) + (soilClose.xy * 2.0 - 1.0) * 1.3 * soilNear;
  #endif
  normal = normalize(tbn * mapN);
}
#endif
`;

const SOIL_PARS = /* glsl */ `
#ifdef GROUND_CLOSE_UP
  float soilNear = 0.0;
  vec3 soilClose = vec3(0.5);
#endif
`;

const WATER_MAP = /* glsl */ `#ifdef USE_MAP
  diffuseColor.rgb *= waterShade(uGroundColour, vMapUv, uGroundLayers.x);
#endif
`;

const WATER_NORMAL = /* glsl */ `#ifdef USE_NORMALMAP_TANGENTSPACE
{
  vec3 mapN = waterRelief(uGroundNormal, vNormalMapUv, uGroundLayers.y);
  mapN.xy *= normalScale;
  normal = normalize(tbn * mapN);
}
#endif
`;

const FRAGMENT_PARS = /* glsl */ `uniform sampler2DArray uGroundColour;
uniform sampler2DArray uGroundNormal;
uniform vec2 uGroundLayers;
`;

/** Where a ground's texture is in the look's arrays. */
export interface GroundTexture {
  arrays: SurfaceArrays;
  colour: number;
  normal: number;
  /** Drifts like water. */
  water?: boolean;
  /** Bare soil: stronger patches, and a close-up with relief instead of grass. */
  soil?: boolean;
}

interface ShaderLike {
  uniforms: Record<string, { value: unknown }>;
  vertexShader: string;
  fragmentShader: string;
}

export function patchGroundShader(shader: ShaderLike, repeat: number, texture: GroundTexture): void {
  if (!shader.vertexShader.includes('#include <uv_vertex>') || !shader.fragmentShader.includes('#include <map_fragment>') || !shader.fragmentShader.includes('#include <normal_fragment_maps>')) {
    throw new Error('ground material: the shader has no UV, map or normal chunk to patch');
  }
  shader.uniforms.uGroundRepeat = { value: 1 / repeat };
  shader.uniforms.uGroundColour = { value: texture.arrays.colour };
  shader.uniforms.uGroundNormal = { value: texture.arrays.normal };
  shader.uniforms.uGroundLayers = { value: [texture.colour, texture.normal] };
  shader.vertexShader = `uniform float uGroundRepeat;\n${shader.vertexShader.replace('#include <uv_vertex>', VERTEX_UV)}`;
  if (texture.water) shader.uniforms.uWaterTime = waterClock;
  const [pars, map, normal] = texture.water
    ? [FRAGMENT_PARS + WATER_PARS, WATER_MAP, WATER_NORMAL]
    : texture.soil
    ? [FRAGMENT_PARS + SOIL_PARS, SOIL_MAP, SOIL_NORMAL]
    : [FRAGMENT_PARS, FRAGMENT_MAP, FRAGMENT_NORMAL];
  shader.fragmentShader = pars + shader.fragmentShader.replace('#include <map_fragment>', map).replace('#include <normal_fragment_maps>', normal);
}

const laid = new WeakMap<THREE.Material, { repeat: number; texture: GroundTexture; closeUp: GroundCloseUp | null }>();

/** What a material of `applyGroundMapping` is laid with. */
export function groundMappingOf(material: THREE.Material): { repeat: number; texture: GroundTexture } | undefined {
  return laid.get(material);
}

/** Detail for ground seen from its own height; `pars` declares, of a world point, `vec2 lawnPressed(vec2)` and `float closeUpShade(vec2)`, or for soil `vec3 closeUpSoil(vec2)`: normal x and y, and half the brightness. */
export interface GroundCloseUp {
  pars: string;
  uniforms: Record<string, { value: unknown }>;
}

/** Turns the close-up detail on, or off with null. Recompiles the material. */
export function setGroundCloseUp(material: THREE.Material, closeUp: GroundCloseUp | null): void {
  const mapping = laid.get(material);
  if (!mapping || mapping.closeUp === closeUp) return;
  mapping.closeUp = closeUp;
  const { GROUND_CLOSE_UP: _off, ...defines } = material.defines ?? {};
  material.defines = closeUp ? { ...defines, GROUND_CLOSE_UP: '' } : defines;
  material.needsUpdate = true;
}

/** Lays a (private) material on the world; it needs some `map`, and some `normalMap` to have relief, for their UVs. One repeat of its texture covers `repeat` world units. */
export function applyGroundMapping(material: THREE.Material, repeat: number, texture: GroundTexture): void {
  const mapping = { repeat, texture, closeUp: null as GroundCloseUp | null };
  laid.set(material, mapping);
  material.onBeforeCompile = (shader) => {
    patchGroundShader(shader, repeat, texture);
    if (!mapping.closeUp) return;
    Object.assign(shader.uniforms, mapping.closeUp.uniforms);
    shader.fragmentShader = `uniform float uGroundRepeat;\n${mapping.closeUp.pars}\n${shader.fragmentShader}`;
  };
  material.customProgramCacheKey = () => (texture.water ? WATER_CACHE_KEY : texture.soil ? SOIL_CACHE_KEY : GROUND_CACHE_KEY);
  material.needsUpdate = true;
}
