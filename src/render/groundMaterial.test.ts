import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { applyGroundMapping, patchGroundShader, type GroundTexture } from './groundMaterial';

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
