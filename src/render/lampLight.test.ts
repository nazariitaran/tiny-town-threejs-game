import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { applyLampLight, lampFalloff, layLampLight, patchLampShader, setLampLight } from './lampLight';

function uniformsOf(): Record<string, { value: unknown }> {
  const shader = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
  patchLampShader(shader);
  return shader.uniforms;
}

describe('lamp light', () => {
  it('is full under the lamp and fades to nothing at its reach', () => {
    expect(lampFalloff(0, 0.5, 2)).toBe(1);
    expect(lampFalloff(2, 0.5, 2)).toBe(0);
    let before = 1;
    for (let d = 0.1; d < 2; d += 0.1) {
      const light = lampFalloff(d, 0.5, 2);
      expect(light).toBeLessThan(before);
      before = light;
    }
  });

  it('draws lamps into the map where they stand, each with the way to it', () => {
    layLampLight([{ x: 3, y: 0.5, z: -2 }, { x: 3.5, y: 0.5, z: -2 }], 0.5, 1.5);
    const map = uniformsOf().uLampMap.value as THREE.DataTexture;
    const area = uniformsOf().uLampArea.value as THREE.Vector2;
    const { width, height } = map.image;
    const data = map.image.data as unknown as Uint16Array;
    const at = (x: number, z: number): number[] => {
      const i = Math.floor((x * area.x + 0.5) * width);
      const k = Math.floor((z * area.y + 0.5) * height);
      return [0, 1, 2].map((c) => THREE.DataUtils.fromHalfFloat(data[(k * width + i) * 4 + c]));
    };
    expect(at(3, -2)[0]).toBeGreaterThan(1); // both lamps
    expect(at(-3, 2)[0]).toBe(0);
    const [light, x, z] = at(2, -2);
    expect(light).toBeGreaterThan(0);
    expect(x).toBeGreaterThan(0); // the lamps are towards +x
    expect(Math.abs(z)).toBeLessThan(x * 0.1);
  });

  it('is off at strength 0', () => {
    const { uLampHeight } = uniformsOf();
    setLampLight(new THREE.Color(1, 1, 1), 2, 0.5);
    expect(uLampHeight.value).toBe(0.5);
    setLampLight(new THREE.Color(1, 1, 1), 0, 0.5);
    expect(uLampHeight.value).toBe(0);
  });

  it('patches both lit families once, after what was patched before', () => {
    for (const [material, lib] of [[new THREE.MeshStandardMaterial(), THREE.ShaderLib.standard], [new THREE.MeshLambertMaterial(), THREE.ShaderLib.lambert]] as const) {
      const calls: string[] = [];
      material.onBeforeCompile = () => void calls.push('first');
      applyLampLight(applyLampLight(material));
      const shader = { uniforms: {}, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader };
      material.onBeforeCompile(shader as never, null as never);
      expect(calls).toEqual(['first']);
      expect(shader.fragmentShader.split('uniform sampler2D uLampMap').length).toBe(2);
      expect(shader.vertexShader).toContain('vLampAt = ');
    }
  });
});
