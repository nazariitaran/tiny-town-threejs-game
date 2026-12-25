/**
 * Wind sway for foliage materials. A patched material clone is shared by every instance of its model,
 * so per-instance variation comes from the instance's world position. PlacementFx drives the shared uniforms.
 *
 * The offset is computed in world space, so every tree leans the same way whatever its rotation, then
 * mapped back to object space with Mᵀ / s² (rotation × uniform scale). Shadows use three's depth
 * material and don't sway; the motion is a few cm, so the mismatch is invisible.
 *
 * The robot's touch comes on top: bushes, hedges and flowers part, pressed down and pushed aside by its tracks, and a tree it
 * runs into shakes. A hedge stands still in the wind, and moves by world position alone, so its pieces stay joined.
 */
import * as THREE from 'three';
import { GROUND_Y } from '../game/config';

export const WIND_SWAY_CACHE_KEY = 'tiny-town:wind-sway:v1';

/** World-space wind heading (xz). */
const WIND_DIR_X = 0.86;
const WIND_DIR_Z = 0.51;
/** Bend at 1 world unit above the model base: linear and quadratic terms (world units). */
const BEND_LINEAR = 0.045;
const BEND_QUADRATIC = 0.035;

/** Nothing is pressed by something this high. */
const FAR_UP = 1e3;
/** World units: what is this near is pressed all the way, and this far not at all. */
const PART_NEAR = 0.1;
const PART_FAR = 0.3;
/** How far it is pushed aside, and the share of its height that is left. */
const PART_ASIDE = 0.07;
const PART_LEFT = 0.25;

/** Trees that can shake at once. */
export const KNOCKS = 3;
/** World units a tree leans at one unit up, and how far its leaves shiver. */
const KNOCK_LEAN = 0.075;
const KNOCK_SHIVER = 0.016;

/** What the robot's touch does to a plant. */
export type Touch = 'parts' | 'shakes';

/** Shared by every patched program: one write per frame animates all foliage. */
const uniforms = {
  uWindTime: { value: 0 },
  uWindStrength: { value: 1 },
  uPartAt: { value: new THREE.Vector3(0, FAR_UP, 0) },
  uPartShake: { value: 0 },
  /** The tree's x and z, then its lean. */
  uKnock: { value: Array.from({ length: KNOCKS }, () => new THREE.Vector4()) },
  uKnockShiver: { value: new Array<number>(KNOCKS).fill(0) },
};

const VERTEX_PARS = /* glsl */ `uniform float uWindTime;
uniform float uWindStrength;
`;

const VERTEX_SWAY = /* glsl */ `#include <begin_vertex>
{
  mat4 swayModel = modelMatrix;
  #ifdef USE_INSTANCING
    swayModel = modelMatrix * instanceMatrix;
  #endif
  vec3 swayOrigin = swayModel[3].xyz;
  float swayScale = max(length(swayModel[0].xyz), 1e-4);
  // Height above the base in world units: a tree stretched taller (Y only) bends by its real height.
  float swayH = max(position.y, 0.0) * max(length(swayModel[1].xyz), 1e-4);
  // Past 1 unit (only towering trees get there) the bend grows at half rate: a taller tree sways
  // more, but not so much that it leans into the next cell. Natural trees (< 1 unit) are untouched.
  swayH -= 0.5 * max(swayH - 1.0, 0.0);
  float swayPhase = swayOrigin.x * 0.37 + swayOrigin.z * 0.23;
  float swayGust = sin(uWindTime * 0.9 + swayPhase) * 0.65 + sin(uWindTime * 0.41 + swayPhase * 0.5 + 1.3) * 0.35;
  float swayFlutter = sin(uWindTime * 3.3 + swayPhase * 2.1 + position.x * 5.0 + position.z * 3.0) * 0.22;
  float swayBend = uWindStrength * (swayH * ${BEND_LINEAR.toFixed(4)} + swayH * swayH * ${BEND_QUADRATIC.toFixed(4)});
  vec3 swayWorld = vec3(${WIND_DIR_X.toFixed(3)}, 0.0, ${WIND_DIR_Z.toFixed(3)}) * (swayGust + swayFlutter) * swayBend;
  transformed += (transpose(mat3(swayModel)) * swayWorld) / (swayScale * swayScale);
}
`;

const PART_PARS = /* glsl */ `uniform vec3 uPartAt;
uniform float uPartShake;
`;

const VERTEX_PART = /* glsl */ `#include <begin_vertex>
{
  mat4 partModel = modelMatrix;
  #ifdef USE_INSTANCING
    partModel = modelMatrix * instanceMatrix;
  #endif
  vec3 partFrom = (partModel * vec4(position, 1.0)).xyz;
  float partH = max(partFrom.y - ${GROUND_Y.toFixed(4)}, 0.0);
  vec2 partWay = partFrom.xz - uPartAt.xz;
  float partAway = length(partWay);
  float partDown = max(partH - max(uPartAt.y - ${GROUND_Y.toFixed(4)} + 0.03, partH * ${PART_LEFT.toFixed(2)}), 0.0) * (1.0 - smoothstep(${PART_NEAR.toFixed(2)}, ${PART_FAR.toFixed(2)}, partAway));
  vec3 partMove = vec3(0.0, -partDown, 0.0);
  partMove.xz = partWay / max(partAway, 1e-4) * ${PART_ASIDE.toFixed(2)} * partDown / max(partH, 1e-4);
  float partNear = uPartShake * partH * (1.0 - smoothstep(0.15, 0.6, partAway));
  partMove.xz += partNear * 0.09 * vec2(sin(uWindTime * 41.0 + partFrom.y * 30.0), cos(uWindTime * 35.0 + (partFrom.x + partFrom.z) * 24.0));
  // A bush may be squashed: each axis has a scale of its own.
  mat3 partTurn = mat3(partModel);
  transformed += (transpose(partTurn) * partMove) / vec3(dot(partTurn[0], partTurn[0]), dot(partTurn[1], partTurn[1]), dot(partTurn[2], partTurn[2]));
}
`;

const SHAKE_PARS = /* glsl */ `uniform vec4 uKnock[${KNOCKS}];
uniform float uKnockShiver[${KNOCKS}];
`;

const VERTEX_SHAKE = /* glsl */ `#include <begin_vertex>
for (int i = 0; i < ${KNOCKS}; i++) {
  if (uKnockShiver[i] <= 0.0) continue;
  mat4 knockModel = modelMatrix;
  #ifdef USE_INSTANCING
    knockModel = modelMatrix * instanceMatrix;
  #endif
  if (distance(knockModel[3].xz, uKnock[i].xy) > 0.02) continue;
  float knockH = max(position.y, 0.0) * length(knockModel[1].xyz);
  knockH -= 0.5 * max(knockH - 1.0, 0.0);
  vec3 knockMove = vec3(uKnock[i].z, 0.0, uKnock[i].w) * ${KNOCK_LEAN.toFixed(3)} * knockH * (0.5 + 0.5 * knockH);
  // Leaves shiver, the trunk does not.
  vec3 knockFlutter = vec3(sin(uWindTime * 43.0 + position.y * 31.0 + position.z * 17.0), sin(uWindTime * 37.0 + position.x * 29.0), cos(uWindTime * 39.0 + position.x * 23.0 + position.y * 19.0));
  knockMove += knockFlutter * uKnockShiver[i] * ${KNOCK_SHIVER.toFixed(3)} * smoothstep(0.1, 0.4, knockH) * smoothstep(0.06, 0.2, length(position.xz) * length(knockModel[0].xyz));
  mat3 knockTurn = mat3(knockModel);
  transformed += (transpose(knockTurn) * knockMove) / vec3(dot(knockTurn[0], knockTurn[0]), dot(knockTurn[1], knockTurn[1]), dot(knockTurn[2], knockTurn[2]));
}
`;

interface ShaderLike {
  uniforms: Record<string, { value: unknown }>;
  vertexShader: string;
}

/** Makes a private foliage material sway (unless it is `still`), and feel the robot's touch. Idempotent. */
export function applyWindSway(material: THREE.Material, touch?: Touch, still = false): void {
  if (material.userData.windSway) return;
  material.userData.windSway = true;
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    patchShader(shader, touch, still);
  };
  const previousKey = material.customProgramCacheKey;
  material.customProgramCacheKey = () => `${previousKey.call(material)}|${WIND_SWAY_CACHE_KEY}${touch ? `:${touch}` : ''}${still ? ':still' : ''}`;
  material.needsUpdate = true;
}

export function patchShader(shader: ShaderLike, touch?: Touch, still = false): void {
  if (!shader.vertexShader.includes('#include <begin_vertex>')) return;
  shader.uniforms.uWindTime = uniforms.uWindTime;
  shader.uniforms.uWindStrength = uniforms.uWindStrength;
  shader.vertexShader = VERTEX_PARS + (still ? shader.vertexShader : shader.vertexShader.replace('#include <begin_vertex>', VERTEX_SWAY));
  if (touch === 'parts') {
    shader.uniforms.uPartAt = uniforms.uPartAt;
    shader.uniforms.uPartShake = uniforms.uPartShake;
    shader.vertexShader = PART_PARS + shader.vertexShader.replace('#include <begin_vertex>', VERTEX_PART);
  } else if (touch === 'shakes') {
    shader.uniforms.uKnock = uniforms.uKnock;
    shader.uniforms.uKnockShiver = uniforms.uKnockShiver;
    shader.vertexShader = SHAKE_PARS + shader.vertexShader.replace('#include <begin_vertex>', VERTEX_SHAKE);
  }
}

/** Shakes the tree that stands at (x, z): its lean and how hard its leaves shiver, about 0 to 1; 0 is at rest. */
export function knockTree(slot: number, x: number, z: number, leanX: number, leanZ: number, shiver: number): void {
  uniforms.uKnock.value[slot].set(x, z, leanX, leanZ);
  uniforms.uKnockShiver.value[slot] = shiver;
}

/** The underside of what bushes and flowers make way for, in world units, and how hard it shakes them, 0 to 1. */
export function partFoliage(x: number, y: number, z: number, shake: number): void {
  uniforms.uPartAt.value.set(x, y, z);
  uniforms.uPartShake.value = shake;
}

export function closeFoliage(): void {
  partFoliage(0, FAR_UP, 0, 0);
}

/** `elapsed`: seconds of accumulated animation time. */
export function updateWindSway(elapsed: number): void {
  uniforms.uWindTime.value = elapsed;
}

let breeze = 1;
let gust = 1;

/** 0 = rest pose (reduced motion / screenshots), 1 = normal breeze. */
export function setWindStrength(strength: number): void {
  breeze = strength;
  uniforms.uWindStrength.value = breeze * gust;
}

/** Weather's multiplier on the breeze: 1 = calm. */
export function setWindGust(multiplier: number): void {
  gust = multiplier;
  uniforms.uWindStrength.value = breeze * gust;
}

export function windTime(): number {
  return uniforms.uWindTime.value;
}

export function windStrength(): number {
  return breeze;
}
