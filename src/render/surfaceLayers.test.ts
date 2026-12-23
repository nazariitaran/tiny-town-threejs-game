import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { applyWindSway } from '../fx/windSway';
import { layOutSurfaces } from './lookMaterials';
import { applySurfaceLayers, copySurfaceLayers, patchSurfaceShader, setSurface, SURFACE_CACHE_KEY, type SurfaceArrays } from './surfaceLayers';

const ARRAYS: SurfaceArrays = { colour: new THREE.DataArrayTexture(), normal: new THREE.DataArrayTexture(), orm: new THREE.DataArrayTexture() };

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
    patchSurfaceShader(shader, ARRAYS);
    expect(shader.vertexShader).toContain('vSurface = surface;');
    for (const chunk of ['map_fragment', 'normal_fragment_maps', 'roughnessmap_fragment', 'metalnessmap_fragment']) expect(shader.fragmentShader).not.toContain(`#include <${chunk}>`);
    expect(shader.uniforms.uSurfaceColour.value).toBe(ARRAYS.colour);
  });

  it('fails loudly on a shader it cannot patch', () => {
    expect(() => patchSurfaceShader({ uniforms: {}, vertexShader: '', fragmentShader: '' }, ARRAYS)).toThrow();
    expect(() => patchSurfaceShader({ uniforms: {}, vertexShader: '#include <uv_vertex>', fragmentShader: '' }, ARRAYS)).toThrow();
  });

  it('a clone reads the layers too, together with the wind', () => {
    const source = new THREE.MeshStandardMaterial();
    applySurfaceLayers(source, ARRAYS);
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
