/**
 * Textured ground: the texture is laid on the world's x and z, so tiles, model pieces and the field run
 * into each other with no seam whatever their own UVs or rotation.
 * The texture only adds detail: its average is divided out, so a surface keeps the colour it is given.
 */
import type * as THREE from 'three';

export const GROUND_CACHE_KEY = 'tiny-town:ground:v1';

/** Size of the large, faint patches against one repeat of the texture; they hide that it repeats. */
const PATCH_SCALE = 0.113;
const PATCH_STRENGTH = 0.55;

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
  vec3 groundMean = max(texture2D(map, vMapUv, 16.0).rgb, vec3(0.01));
  vec3 groundPatch = texture2D(map, vMapUv * ${PATCH_SCALE.toFixed(3)} + 0.37, 1.0).rgb / groundMean;
  diffuseColor.rgb *= texture2D(map, vMapUv).rgb / groundMean * mix(vec3(1.0), groundPatch, ${PATCH_STRENGTH.toFixed(2)});
}
#endif
`;

interface ShaderLike {
  uniforms: Record<string, { value: unknown }>;
  vertexShader: string;
  fragmentShader: string;
}

export function patchGroundShader(shader: ShaderLike, repeat: number): void {
  if (!shader.vertexShader.includes('#include <uv_vertex>') || !shader.fragmentShader.includes('#include <map_fragment>')) {
    throw new Error('ground material: the shader has no UV or map chunk to patch');
  }
  shader.uniforms.uGroundRepeat = { value: 1 / repeat };
  shader.vertexShader = `uniform float uGroundRepeat;\n${shader.vertexShader.replace('#include <uv_vertex>', VERTEX_UV)}`;
  shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', FRAGMENT_MAP);
}

/** Lays a (private) textured material on the world; one repeat of its texture covers `repeat` world units. */
export function applyGroundMapping(material: THREE.Material, repeat: number): void {
  material.onBeforeCompile = (shader) => patchGroundShader(shader, repeat);
  material.customProgramCacheKey = () => GROUND_CACHE_KEY;
  material.needsUpdate = true;
}
