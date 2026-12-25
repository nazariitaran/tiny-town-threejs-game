// Ground laid on the world's x and z, as src/render/groundMaterial.ts draws it, with a close-up texture near the camera.
import { ROOT } from './data.js';
import { FINE, fineTexture } from './lawn.js';
import { THREE, getRenderer, loadTexture } from './stage.js';

const METRES = 8;
/** World units one repeat of an option's broad texture covers. */
const BROAD = 2;
/** The game's patches: their size against one repeat of the texture, and their strength. */
const PATCH_SCALE = 0.113, PATCH_STRENGTH = 0.55;

const COMMON = `
  varying vec2 groundAt;
  uniform float groundRepeat;
  uniform sampler2D closeUp;
  float groundNear;`;
const NEAR = 'groundNear = 1.0 - smoothstep(1.5, 7.0, length(vViewPosition));';

const KIT_MAP = `
  vec2 groundUv = groundAt / groundRepeat;
  vec3 groundMean = max(texture2D(map, groundUv, 16.0).rgb, vec3(0.01));
  vec3 groundPatch = texture2D(map, groundUv * ${PATCH_SCALE} + 0.37, 1.0).rgb / groundMean;
  vec3 groundDetail = texture2D(map, groundUv).rgb / groundMean;
  ${NEAR}
  #ifdef CLOSE_GRASS
    float bladeNear = texture2D(closeUp, groundAt / ${FINE.toFixed(4)}).r;
    float bladeFar = texture2D(closeUp, mat2(0.8, 0.6, -0.6, 0.8) * groundAt / ${(FINE * 2.7).toFixed(4)}).r;
    groundDetail = mix(groundDetail, mix(vec3(1.0), groundDetail, 0.3) * mix(1.0, mix(bladeNear, bladeFar, 0.35) / CLOSE_GRASS, 0.85), groundNear);
  #endif
  diffuseColor.rgb *= groundDetail * mix(vec3(1.0), groundPatch, ${PATCH_STRENGTH});`;

const OPTION_PARS = `
  uniform vec3 closeMean, tintA, tintB;
  uniform float patchStrength, closeRelief, closeRepeat;
  vec4 closeSheet;
  float groundHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float groundNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(groundHash(i), groundHash(i + vec2(1, 0)), f.x), mix(groundHash(i + vec2(0, 1)), groundHash(i + vec2(1, 1)), f.x), f.y);
  }
  // Slides the sheet to another place from one stretch of ground to the next, so that its repeat never lines up.
  vec4 groundClose(vec2 p) {
    vec2 uv = p / closeRepeat, dx = dFdx(uv), dy = dFdy(uv);
    float place = 9.0 * groundNoise(p * 2.6 + 50.0), i = floor(place), f = place - i;
    vec4 a = textureGrad(closeUp, uv + sin(vec2(3.0, 7.0) * i), dx, dy), b = textureGrad(closeUp, uv + sin(vec2(3.0, 7.0) * (i + 1.0)), dx, dy);
    return mix(a, b, smoothstep(0.35, 0.65, f + 0.35 * (b.b - a.b)));
  }`;
// The mean is known, so the sample that would find it draws a second, larger set of patches instead. Both sets read a
// small mip: single stalks and stones must not show in them, blown up.
const OPTION_MAP = `
  const vec3 groundMean = vec3(0.45);
  vec2 groundUv = groundAt / groundRepeat;
  vec3 groundPatch = mix(vec3(1.0), textureLod(map, groundUv * ${PATCH_SCALE} + 0.37, 3.6).rgb / groundMean, patchStrength);
  groundPatch *= mix(vec3(1.0), textureLod(map, mat2(0.8, 0.6, -0.6, 0.8) * groundUv * 0.043 + 0.71, 3.6).rgb / groundMean, patchStrength);
  vec3 groundDetail = texture2D(map, groundUv).rgb / groundMean;
  ${NEAR}
  closeSheet = groundClose(groundAt);
  vec3 closeColour = 2.0 * closeSheet.b * mix(tintA, tintB, closeSheet.a) / closeMean;
  groundDetail = mix(groundDetail, mix(vec3(1.0), groundDetail, 0.3) * closeColour, groundNear);
  diffuseColor.rgb *= groundDetail * groundPatch;`;
const OPTION_NORMAL = `
  vec3 mapN = texture2D(normalMap, groundUv).xyz * 2.0 - 1.0;
  mapN.xy = mapN.xy * normalScale * (1.0 - 0.8 * groundNear) + (closeSheet.rg * 2.0 - 1.0) * closeRelief * groundNear;
  normal = normalize(tbn * mapN);`;
const KIT_NORMAL = `
  vec3 mapN = texture2D(normalMap, groundUv).xyz * 2.0 - 1.0;
  mapN.xy *= normalScale;
  normal = normalize(tbn * mapN);`;

let fine = null;

function patch(material, { key, pars, map, normal, uniforms }) {
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 groundAt;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvec4 groundPoint = vec4(position, 1.0);\n#ifdef USE_INSTANCING\ngroundPoint = instanceMatrix * groundPoint;\n#endif\ngroundAt = (modelMatrix * groundPoint).xz;\nvMapUv = vNormalMapUv = groundAt;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>${COMMON}${pars}`).replace('#include <map_fragment>', map).replace('#include <normal_fragment_maps>', normal);
  };
  return material;
}

/** One of the kit's texture sets as the game lays it. `grass`: blades drawn into it close up. `vertexColors`: the mesh carries the colours. */
export function kitGround({ texture, repeat, colour = '#ffffff', grass = false, vertexColors = false, over = false }) {
  if (grass) fine ??= fineTexture();
  const material = new THREE.MeshStandardMaterial({
    name: `ground-${texture}`, color: colour, vertexColors, roughness: 0.95, metalness: 0,
    map: loadTexture(`${ROOT}out/tex/${texture}_albedo.webp`, { srgb: true }),
    normalMap: loadTexture(`${ROOT}out/tex/${texture}_normal.webp`),
    normalScale: new THREE.Vector2(1, -1),
    polygonOffset: over, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  if (grass) material.defines = { ...material.defines, CLOSE_GRASS: fine.mean.toFixed(4) };
  return patch(material, { key: 'ground-kit', pars: '', map: KIT_MAP, normal: KIT_NORMAL, uniforms: { groundRepeat: { value: repeat }, closeUp: { value: fine?.texture ?? null } } });
}

function sheet(data, size, srgb) {
  const texture = new THREE.DataTexture(data, size, size);
  texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = Math.min(8, getRenderer().capabilities.getMaxAnisotropy());
  texture.needsUpdate = true;
  return texture;
}

/** An option of ground-options.js with the pixels ground-worker.js painted for it. */
export function optionGround(option, { size, colour, normal, close, closeMean }) {
  const material = new THREE.MeshStandardMaterial({
    name: `ground-${option.id}`, color: option.colour, roughness: 0.95, metalness: 0,
    map: sheet(colour, size, true),
    normalMap: sheet(normal, size, false),
    normalScale: new THREE.Vector2(option.relief[0], option.relief[0]),
  });
  const closeUp = sheet(close, size, false);
  material.addEventListener('dispose', () => {
    for (const texture of [material.map, material.normalMap, closeUp]) texture.dispose();
  });
  return patch(material, {
    key: 'ground-option', pars: OPTION_PARS, map: OPTION_MAP, normal: OPTION_NORMAL,
    uniforms: {
      groundRepeat: { value: BROAD }, closeUp: { value: closeUp }, closeMean: { value: closeMean }, closeRelief: { value: option.relief[1] }, closeRepeat: { value: option.span / METRES },
      tintA: { value: option.tints[0] }, tintB: { value: option.tints[1] }, patchStrength: { value: option.patch },
    },
  });
}
