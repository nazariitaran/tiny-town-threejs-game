import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { waterClock } from './movingWater';
import { applyGroundMapping, patchGroundShader, setGroundCloseUp, type GroundTexture } from './groundMaterial';

const TEXTURE: GroundTexture = { arrays: { colour: new THREE.DataArrayTexture(), normal: null, orm: null, glow: { palette: new THREE.Texture(), window: { surface: -1, glow: -1 } } }, colour: 3, normal: 2 };

const shaderOf = (lib: { vertexShader: string; fragmentShader: string }) => ({
  uniforms: {} as Record<string, { value: unknown }>,
  vertexShader: lib.vertexShader,
  fragmentShader: lib.fragmentShader,
});

describe('ground material', () => {
  it.each([['standard', THREE.ShaderLib.physical], ['lambert', THREE.ShaderLib.lambert]])('patches the %s shader', (_, lib) => {
    const shader = shaderOf(lib);
    patchGroundShader(shader, 2, TEXTURE);
    expect(shader.uniforms.uGroundRepeat.value).toBe(0.5);
    expect(shader.uniforms.uGroundLayers.value).toEqual([3, 2]);
    // After three's own UVs, so it replaces them.
    expect(shader.vertexShader.indexOf('vMapUv = groundUv')).toBeGreaterThan(shader.vertexShader.indexOf('#include <uv_vertex>'));
    expect(shader.fragmentShader).toContain('groundMean');
    expect(shader.fragmentShader).not.toContain('#include <map_fragment>');
  });

  it('drifts water on the shared clock, in a program of its own', () => {
    const shader = shaderOf(THREE.ShaderLib.physical);
    patchGroundShader(shader, 2, { ...TEXTURE, water: true });
    expect(shader.uniforms.uWaterTime).toBe(waterClock);
    expect(shader.fragmentShader).toContain('waterShade(uGroundColour');
    expect(shader.fragmentShader).toContain('waterRelief(uGroundNormal');
    const [field, pond] = [0, 1].map(() => new THREE.MeshStandardMaterial());
    applyGroundMapping(field, 2, TEXTURE);
    applyGroundMapping(pond, 2, { ...TEXTURE, water: true });
    expect(pond.customProgramCacheKey()).not.toBe(field.customProgramCacheKey());
  });

  it.each([['standard', THREE.ShaderLib.physical], ['lambert', THREE.ShaderLib.lambert]])('gives soil a close-up of its own in the %s shader', (_, lib) => {
    const [field, lawn] = [0, 1].map(() => new THREE.MeshStandardMaterial());
    applyGroundMapping(field, 2, { ...TEXTURE, soil: true });
    applyGroundMapping(lawn, 2, TEXTURE);
    expect(field.customProgramCacheKey()).not.toBe(lawn.customProgramCacheKey());
    const uSoil = { value: null };
    setGroundCloseUp(field, { pars: 'uniform sampler2D uSoil;', uniforms: { uSoil } });
    expect(field.defines).toHaveProperty('GROUND_CLOSE_UP');
    const shader = shaderOf(lib);
    field.onBeforeCompile(shader as never, null as never);
    expect(shader.uniforms.uSoil).toBe(uSoil);
    expect(shader.fragmentShader).toContain('closeUpSoil(groundAt)');
    setGroundCloseUp(field, null);
    expect(field.defines).not.toHaveProperty('GROUND_CLOSE_UP');
  });

  it('fails loudly on a shader it cannot patch', () => {
    expect(() => patchGroundShader({ uniforms: {}, vertexShader: '', fragmentShader: '' }, 2, TEXTURE)).toThrow();
  });

  it('gives ground its own program, shared whatever the repeat', () => {
    const [plain, field, meadow] = [0, 1, 2].map(() => new THREE.MeshStandardMaterial());
    applyGroundMapping(field, 2, TEXTURE);
    applyGroundMapping(meadow, 4, TEXTURE);
    expect(field.customProgramCacheKey()).toBe(meadow.customProgramCacheKey());
    expect(field.customProgramCacheKey()).not.toBe(plain.customProgramCacheKey());
  });
});
