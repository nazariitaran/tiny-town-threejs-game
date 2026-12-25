import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { applyFallingWater, FALLING_WATER_CACHE_KEY, patchFallingWater, updateWater, waterClock } from './movingWater';

const shaderOf = (lib: { vertexShader: string; fragmentShader: string }) => ({
  uniforms: {} as Record<string, { value: unknown }>,
  vertexShader: lib.vertexShader,
  fragmentShader: lib.fragmentShader,
});

describe('falling water', () => {
  afterEach(() => updateWater(0));

  it.each([['standard', THREE.ShaderLib.physical], ['lambert', THREE.ShaderLib.lambert]])('patches the %s shader and runs on the shared clock', (_, lib) => {
    const shader = shaderOf(lib);
    patchFallingWater(shader);
    expect(shader.uniforms.uWaterTime).toBe(waterClock);
    expect(shader.vertexShader).toContain('vFallLevel = step');
    expect(shader.fragmentShader).not.toContain('#include <map_fragment>');
    updateWater(3);
    expect(shader.uniforms.uWaterTime.value).toBe(3);
  });

  it('fails loudly on a shader it cannot patch', () => {
    expect(() => patchFallingWater({ uniforms: {}, vertexShader: '', fragmentShader: '' })).toThrow();
  });

  it('blends without hiding what is behind it, and repeats its streaks', () => {
    const material = new THREE.MeshStandardMaterial({ map: new THREE.Texture(), alphaTest: 0.5 });
    applyFallingWater(material);
    expect([material.transparent, material.depthWrite, material.alphaTest]).toEqual([true, false, 0]);
    expect(material.map!.wrapT).toBe(THREE.RepeatWrapping);
    expect(material.customProgramCacheKey()).toBe(FALLING_WATER_CACHE_KEY);
  });
});
