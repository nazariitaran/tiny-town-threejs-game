import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { applyWindSway } from '../fx/windSway';
import { layOutSurfaces, paletteGlowLookup } from './lookMaterials';
import { applyFloodlight, GlowRegistry } from './nightGlow';
import { applySurfaceLayers, copySurfaceLayers, darkGlow, patchSurfaceShader, setPaletteGlow, setSurface, SURFACE_CACHE_KEY, SURFACE_GLOWS, type SurfaceArrays } from './surfaceLayers';

const ARRAYS: SurfaceArrays = { colour: new THREE.DataArrayTexture(), normal: new THREE.DataArrayTexture(), orm: new THREE.DataArrayTexture(), glow: { palette: new THREE.Texture(), window: { surface: 4, glow: 9 } } };

const GLOW = darkGlow();

const shaderOf = (lib: { vertexShader: string; fragmentShader: string }) => ({
  uniforms: {} as Record<string, { value: unknown }>,
  vertexShader: lib.vertexShader,
  fragmentShader: lib.fragmentShader,
});

/** Runs a material's own compile hook on a stock shader. */
function compile(material: THREE.Material, lib: { vertexShader: string; fragmentShader: string }) {
  const shader = shaderOf(lib);
  material.onBeforeCompile(shader as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
  return shader;
}

describe('surface layers', () => {
  it.each([['standard', THREE.ShaderLib.physical], ['lambert', THREE.ShaderLib.lambert]])('patches every texture lookup of the %s shader', (_, lib) => {
    const shader = shaderOf(lib);
    patchSurfaceShader(shader, ARRAYS, darkGlow());
    expect(shader.vertexShader).toContain('vSurface = surface;');
    for (const chunk of ['map_fragment', 'normal_fragment_maps', 'roughnessmap_fragment', 'metalnessmap_fragment']) expect(shader.fragmentShader).not.toContain(`#include <${chunk}>`);
    expect(shader.uniforms.uSurfaceColour.value).toBe(ARRAYS.colour);
  });

  it('fails loudly on a shader it cannot patch', () => {
    expect(() => patchSurfaceShader({ uniforms: {}, vertexShader: '', fragmentShader: '' }, ARRAYS, darkGlow())).toThrow();
    expect(() => patchSurfaceShader({ uniforms: {}, vertexShader: '#include <uv_vertex>', fragmentShader: '' }, ARRAYS, darkGlow())).toThrow();
  });

  it('a clone reads the layers too, together with the wind', () => {
    const source = new THREE.MeshStandardMaterial();
    applySurfaceLayers(source, ARRAYS, GLOW);
    const clone = source.clone();
    expect(clone.customProgramCacheKey()).not.toContain(SURFACE_CACHE_KEY);
    copySurfaceLayers(source, clone);
    applyWindSway(clone);
    const shader = compile(clone, THREE.ShaderLib.physical);
    expect(shader.vertexShader).toContain('vSurface = surface;');
    expect(shader.vertexShader).toContain('uWindTime');
    expect(clone.customProgramCacheKey()).toContain(SURFACE_CACHE_KEY);
    expect(clone.customProgramCacheKey()).not.toBe(source.customProgramCacheKey());
  });

  it('leaves copies of other materials alone', () => {
    const copy = new THREE.MeshStandardMaterial();
    copySurfaceLayers(new THREE.MeshStandardMaterial(), copy);
    expect(copy.customProgramCacheKey()).not.toContain(SURFACE_CACHE_KEY);
  });

  it('writes one surface to every vertex', () => {
    const geometry = new THREE.PlaneGeometry();
    setSurface(geometry, [3, 2, 0, 230]);
    const attribute = geometry.getAttribute('surface');
    expect(attribute.count).toBe(4);
    expect([...attribute.array].slice(-4)).toEqual([3, 2, 0, 230]);
  });
});

describe('surface table', () => {
  const ROWS = [
    { name: 'plaster', map: 'p.webp', normalMap: 'pn.webp', roughness: 0.92, metalness: 0 },
    { name: 'window', map: 'w.webp', ormMap: 'wo.webp', roughness: 0.08, metalness: 0 },
    { name: 'slate', map: 's.webp', normalMap: 'sn.webp', ormMap: 'so.webp', roughness: 0.7, metalness: 0 },
  ];

  it('numbers layers from 1 in file order, 0 for a texture the material lacks', () => {
    const plan = layOutSurfaces(ROWS, 'standard');
    expect(Object.fromEntries(plan.surfaces)).toEqual({ plaster: [1, 1, 0, 235], window: [2, 0, 1, 20], slate: [3, 2, 2, 179] });
    expect([plan.colour, plan.normal, plan.orm]).toEqual([['p.webp', 'w.webp', 's.webp'], ['pn.webp', 'sn.webp'], ['wo.webp', 'so.webp']]);
  });

  it('lambert: the colour files alone', () => {
    const plan = layOutSurfaces(ROWS, 'lambert');
    expect([plan.colour.length, plan.normal, plan.orm]).toEqual([3, [], []]);
    expect(plan.surfaces.get('slate')?.slice(0, 3)).toEqual([3, 0, 0]);
  });

  it('refuses metalness it has nowhere to keep', () => {
    expect(() => layOutSurfaces([{ name: 'tin', map: 't.webp', metalness: 0.5 }], 'standard')).toThrow('tin');
  });
});

describe('surface glow', () => {
  const level = (registry: GlowRegistry, kind: (typeof SURFACE_GLOWS)[number]) => registry.uniforms.uGlowLevels.value[SURFACE_GLOWS.indexOf(kind)];

  it('is exactly dark by day', () => {
    const registry = new GlowRegistry();
    registry.update({ night: 0, lightsOn: 1, lightsOff: 0 }, 1);
    expect(registry.uniforms.uGlowLevels.value).toEqual(SURFACE_GLOWS.map(() => 0));
  });

  it('at night lights everything but the floodlights, which wait for a match', () => {
    const registry = new GlowRegistry();
    registry.update({ night: 1, lightsOn: 1, lightsOff: 0 });
    for (const kind of SURFACE_GLOWS) expect(level(registry, kind) > 0, kind).toBe(kind !== 'none' && kind !== 'floodlight');
    registry.update({ night: 1, lightsOn: 1, lightsOff: 0 }, 1);
    expect(level(registry, 'floodlight')).toBeGreaterThan(0);
  });

  it('shaders share the registry\'s numbers; an unlit copy keeps its own, all dark', () => {
    const source = new THREE.MeshStandardMaterial();
    applySurfaceLayers(source, ARRAYS, GLOW);
    const lit = source.clone();
    const unlit = source.clone();
    copySurfaceLayers(source, lit);
    copySurfaceLayers(source, unlit, false);
    expect(compile(lit, THREE.ShaderLib.physical).uniforms.uGlowLevels).toBe(GLOW.uGlowLevels);
    expect(compile(unlit, THREE.ShaderLib.physical).uniforms.uGlowLevels).not.toBe(GLOW.uGlowLevels);
  });

  it('the stadium keeps its lights and takes the floodlights as well', () => {
    const material = new THREE.MeshStandardMaterial();
    applySurfaceLayers(material, ARRAYS, GLOW);
    applyFloodlight(material, new GlowRegistry().flood);
    const shader = compile(material, THREE.ShaderLib.physical);
    expect(shader.fragmentShader).toContain('vSurfaceGlow > 0.0');
    expect(shader.fragmentShader).toContain('uFloodLevel > 0.0');
  });

  it('marks palette vertices by the cell they are painted with', () => {
    const geometry = new THREE.PlaneGeometry();
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0.01, 0.32, 0.07, 0.32, 0.01, 0.01, 0.99, 0.99], 2));
    setSurface(geometry, [0, 0, 0, 0]);
    setPaletteGlow(geometry, paletteGlowLookup({ cols: 16, rows: 32, glow: { lamp: [[0, 10]], traffic: [[1, 10]] } }));
    expect([0, 1, 2, 3].map((i) => SURFACE_GLOWS[geometry.getAttribute('surface').getW(i)])).toEqual(['lamp', 'traffic', 'none', 'none']);
  });

  it('refuses a kind of light it does not know', () => {
    expect(() => paletteGlowLookup({ cols: 16, rows: 32, glow: { disco: [[0, 0]] } })).toThrow('disco');
  });
});
