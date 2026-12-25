/** The swing's two seats, turned about its top beam in the vertex shader, so a swing stays one instance of one model. */
import type * as THREE from 'three';
import type { LookId } from '../catalog/looks';
import { copySurfaceLayers } from '../render/surfaceLayers';

export const SWING_SEATS_CACHE_KEY = 'tiny-town:swing-seats:v1';

/** Where the seats hang in the model, in world units: the middle of each along the beam (one on either side), half its width, the height no other part near it reaches down to, the beam's, and the seat's. */
export interface SeatSpec {
  at: number;
  half: number;
  low: number;
  beam: number;
  seat: number;
}

export const SEATS: Readonly<Record<LookId, SeatSpec>> = {
  town: { at: 0.14, half: 0.06, low: 0.06, beam: 0.28, seat: 0.087 },
  classic: { at: 0.11, half: 0.08, low: 0.03, beam: 0.35, seat: 0.043 },
};

/** Whether a point of the model belongs to a seat or its chains. */
export function onSeat({ at, half, low, beam }: SeatSpec, x: number, y: number): boolean {
  return Math.abs(Math.abs(x) - at) < half && y > low && y < beam + 0.002;
}

/** Swings that can move at once. */
export const SWINGS = 3;

const uniforms = {
  /** The swing's x and z, then how far each seat is turned, −x first. */
  uSwing: { value: new Float32Array(SWINGS * 4) },
};

const PARS = /* glsl */ `uniform vec4 uSwing[${SWINGS}];
float seatTurn = 0.0;
`;

const NORMAL = ({ at, half, low, beam }: SeatSpec): string => /* glsl */ `#include <beginnormal_vertex>
if (abs(abs(position.x) - ${at.toFixed(3)}) < ${half.toFixed(3)} && position.y > ${low.toFixed(3)} && position.y < ${(beam + 0.002).toFixed(3)}) {
  #ifdef USE_INSTANCING
    vec2 swingAt = instanceMatrix[3].xz;
  #else
    vec2 swingAt = modelMatrix[3].xz;
  #endif
  for (int i = 0; i < ${SWINGS}; i++) {
    if (distance(swingAt, uSwing[i].xy) < 0.02) seatTurn = position.x < 0.0 ? uSwing[i].z : uSwing[i].w;
  }
}
mat2 seatTurned = mat2(cos(seatTurn), -sin(seatTurn), sin(seatTurn), cos(seatTurn));
objectNormal.yz = seatTurned * objectNormal.yz;
`;

const POSITION = ({ beam }: SeatSpec): string => /* glsl */ `#include <begin_vertex>
transformed.yz = seatTurned * (transformed.yz - vec2(${beam.toFixed(3)}, 0.0)) + vec2(${beam.toFixed(3)}, 0.0);
`;

interface ShaderLike {
  uniforms: Record<string, { value: unknown }>;
  vertexShader: string;
}

export function patchSwingShader(shader: ShaderLike, seats: SeatSpec): void {
  if (!shader.vertexShader.includes('#include <beginnormal_vertex>') || !shader.vertexShader.includes('#include <begin_vertex>')) throw new Error('swing seats: the shader has no position or normal chunk to patch');
  shader.uniforms.uSwing = uniforms.uSwing;
  shader.vertexShader = PARS + shader.vertexShader.replace('#include <beginnormal_vertex>', NORMAL(seats)).replace('#include <begin_vertex>', POSITION(seats));
}

/** A private copy of `source` whose seats can swing. */
export function swingMaterial(source: THREE.Material, seats: SeatSpec): THREE.Material {
  const material = source.clone();
  material.name = `${source.name}:swing`;
  copySurfaceLayers(source, material);
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    patchSwingShader(shader, seats);
  };
  const previousKey = material.customProgramCacheKey;
  material.customProgramCacheKey = () => `${previousKey.call(material)}|${SWING_SEATS_CACHE_KEY}`;
  return material;
}

/** Turns the seats of the swing at (x, z), in radians towards the model's front; 0 is as modelled. */
export function turnSeats(slot: number, x: number, z: number, left: number, right: number): void {
  const { value } = uniforms.uSwing;
  value[slot * 4] = x;
  value[slot * 4 + 1] = z;
  value[slot * 4 + 2] = left;
  value[slot * 4 + 3] = right;
}
