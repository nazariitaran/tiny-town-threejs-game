/**
 * Moving water of a look with textured materials: level surfaces drift, and what falls streams.
 * Both run on one clock, which PlacementFx drives with the wind's, so they rest with it (reduced motion, screenshots).
 */
import * as THREE from 'three';

export const FALLING_WATER_CACHE_KEY = 'tiny-town:falling-water:v1';

/** Seconds; shared by every patched program. */
export const waterClock = { value: 0 };

export function updateWater(elapsed: number): void {
  waterClock.value = elapsed;
}

/**
 * Two copies of a water texture drifting across each other. `waterShade` is a factor round 1 for the colour,
 * with bright threads where the two copies match (faded out before they get finer than the pixels);
 * `waterRelief` is a tangent-space normal.
 */
export const WATER_PARS = /* glsl */ `uniform float uWaterTime;
vec2 waterDriftA(vec2 uv) { return uv + vec2(0.046, 0.028) * uWaterTime; }
vec2 waterDriftB(vec2 uv) { return uv.yx * 1.37 + 0.37 - vec2(0.036, 0.05) * uWaterTime; }
vec3 waterShade(sampler2DArray colour, vec2 uv, float layer) {
  vec3 mean = max(texture(colour, vec3(uv, layer), 16.0).rgb, vec3(0.01));
  vec3 a = texture(colour, vec3(waterDriftA(uv * 1.6), layer)).rgb / mean;
  vec3 b = texture(colour, vec3(waterDriftB(uv * 1.6), layer)).rgb / mean;
  vec3 c = texture(colour, vec3(waterDriftB(uv * 2.6).yx, layer)).rgb / mean;
  vec2 grain = fwidth(uv);
  float threads = 1.0 - smoothstep(0.0, 0.035, abs(a.g - c.g));
  threads *= smoothstep(0.96, 1.08, b.g) * (1.0 - smoothstep(0.004, 0.016, max(grain.x, grain.y)));
  vec3 light = a * b;
  return light * light + 0.4 * threads;
}
vec3 waterRelief(sampler2DArray relief, vec2 uv, float layer) {
  vec3 a = texture(relief, vec3(waterDriftA(uv), layer)).xyz * 2.0 - 1.0;
  vec3 b = texture(relief, vec3(waterDriftB(uv), layer)).xyz * 2.0 - 1.0;
  return normalize(vec3(a.xy + b.yx, a.z));
}
`;

const VERTEX = /* glsl */ `#include <uv_vertex>
vFallLevel = step(0.9, normal.y);
`;

// The model's v grows with the time water has fallen, from 1 at the lip; on the level rings it goes 1..2 outwards.
const FRAGMENT = /* glsl */ `{
  float along = vMapUv.y - 1.0;
  vec2 strand = vec2(vMapUv.x / 9.0, along);
  vec4 water;
  if (vFallLevel > 0.5) {
    float ragged = texture2D(map, vec2(strand.x * 0.5, uWaterTime * 0.11)).a;
    float ring = 0.5 + 0.5 * sin((along * 3.0 - uWaterTime * 1.1 + ragged * 0.35) * 6.2832);
    float foam = (1.0 - smoothstep(0.0, 0.3, along)) * (0.45 + 0.55 * ragged);
    water = vec4(vec3(0.93, 0.98, 1.0), max(foam * 0.85, ring * ring * ring * 0.5 * (1.0 - along)) * smoothstep(1.0, 0.8, along));
  } else {
    vec4 broad = texture2D(map, vec2(strand.x, along * 0.22 - uWaterTime * 0.75));
    vec4 fine = texture2D(map, vec2(strand.x * 1.7 + 0.37, along * 0.31 - uWaterTime * 1.05));
    float body = broad.a * 0.6 + fine.a * 0.45;
    water = vec4(mix(vec3(0.72, 0.86, 0.92), vec3(1.0), body), smoothstep(0.15, 0.95, body) * 0.85);
  }
  diffuseColor *= water;
}
`;

interface ShaderLike {
  uniforms: Record<string, { value: unknown }>;
  vertexShader: string;
  fragmentShader: string;
}

export function patchFallingWater(shader: ShaderLike): void {
  if (!shader.vertexShader.includes('#include <uv_vertex>') || !shader.fragmentShader.includes('#include <map_fragment>')) throw new Error('falling water: the shader has no UV or map chunk to patch');
  shader.uniforms.uWaterTime = waterClock;
  shader.vertexShader = `varying float vFallLevel;\n${shader.vertexShader.replace('#include <uv_vertex>', VERTEX)}`;
  shader.fragmentShader = `varying float vFallLevel;\nuniform float uWaterTime;\n${shader.fragmentShader.replace('#include <map_fragment>', FRAGMENT)}`;
}

/** Turns a (private) material whose map holds streaks in its alpha into water that runs along +v. */
export function applyFallingWater(material: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial): void {
  if (material.map) material.map.wrapS = material.map.wrapT = THREE.RepeatWrapping;
  material.alphaTest = 0;
  material.transparent = true;
  material.depthWrite = false;
  material.onBeforeCompile = (shader) => patchFallingWater(shader);
  material.customProgramCacheKey = () => FALLING_WATER_CACHE_KEY;
  material.needsUpdate = true;
}
