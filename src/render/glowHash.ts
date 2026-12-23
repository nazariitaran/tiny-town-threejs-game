/** GLSL: a home's place in the order windows light up (0..1), from its position to a quarter unit so float noise can't move it. */
export const GLOW_HASH = /* glsl */ `float glowHash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float glowSeedAt(vec2 origin) {
  return glowHash12(floor(origin * 4.0 + 0.5) + vec2(113.0, 71.0));
}
`;
