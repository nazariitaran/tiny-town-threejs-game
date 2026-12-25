import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createNamedMaterial, type NamedMaterialSpec } from './lookMaterials';

const SLATE: NamedMaterialSpec = { name: 'slate', map: 'a.webp', normalMap: 'n.webp', ormMap: 'o.webp', roughness: 0.7, metalness: 0 };

function build(spec: NamedMaterialSpec, mode: 'standard' | 'lambert') {
  const asked: Array<[string, boolean]> = [];
  const material = createNamedMaterial(spec, (file, colour) => {
    asked.push([file, colour]);
    return new THREE.Texture();
  }, mode);
  return { material, asked };
}

describe('named look materials', () => {
  it('standard: every map, only the colour map as colour, and the roughness map at full strength', () => {
    const { material, asked } = build(SLATE, 'standard');
    expect(asked).toEqual([['a.webp', true], ['n.webp', false], ['o.webp', false]]);
    const standard = material as THREE.MeshStandardMaterial;
    expect(standard.isMeshStandardMaterial).toBe(true);
    expect(standard.name).toBe('slate');
    expect(standard.vertexColors).toBe(true);
    expect([standard.roughness, standard.metalness]).toEqual([1, 1]);
    expect(standard.normalScale.toArray()).toEqual([1, -1]);
  });

  it('standard without a roughness map: the two numbers', () => {
    const { material } = build({ name: 'plaster', map: 'a.webp', roughness: 0.92, metalness: 0 }, 'standard');
    const standard = material as THREE.MeshStandardMaterial;
    expect([standard.roughness, standard.metalness, standard.roughnessMap]).toEqual([0.92, 0, null]);
  });

  it('lambert: the colour map alone, so the others are never downloaded', () => {
    const { material, asked } = build({ ...SLATE, alphaTest: 0.4 }, 'lambert');
    expect(asked).toEqual([['a.webp', true]]);
    expect((material as THREE.MeshLambertMaterial).isMeshLambertMaterial).toBe(true);
    expect([material.vertexColors, material.alphaTest, material.side]).toEqual([true, 0.4, THREE.DoubleSide]);
  });
});
