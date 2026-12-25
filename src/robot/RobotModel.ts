/** The robot's model, posed joint by joint by the driver. */
import * as THREE from 'three';
import { assetUrl } from '../game/config';
import { applyLampLight } from '../render/lampLight';
import { litMaterial, type MaterialMode } from '../render/materials';
import { createModelLoader } from '../render/modelLoader';
import type { Driver, RobotState } from './driver';

const MODEL_URL = '/assets/robot/robot.glb';

export class RobotModel {
  readonly root: THREE.Group;
  readonly bones = new Map<string, THREE.Object3D>();
  private readonly belts: THREE.Mesh[];
  private readonly materials = new Set<THREE.Material>();
  private readonly geometries = new Set<THREE.BufferGeometry>();

  static async load(mode: MaterialMode): Promise<RobotModel> {
    const { scene } = await createModelLoader().loadAsync(assetUrl(MODEL_URL));
    return new RobotModel(scene, mode);
  }

  private constructor(scene: THREE.Group, mode: MaterialMode) {
    this.root = scene;
    scene.name = 'robot';
    const lit = new Map<THREE.Material, THREE.Material>();
    scene.traverse((object) => {
      if ((object as THREE.Bone).isBone) this.bones.set(object.name, object);
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      const source = mesh.material as THREE.Material;
      const material = lit.get(source) ?? applyLampLight(litMaterial(source, mode));
      lit.set(source, material);
      mesh.material = material;
      this.materials.add(material);
      this.geometries.add(mesh.geometry);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      // Its bounds are the rest pose's, and it is always in the picture.
      mesh.frustumCulled = false;
    });
    this.belts = ['track_L', 'track_R'].map((name) => scene.getObjectByName(name) as THREE.Mesh);
  }

  /** `base`: the height of ground level. */
  apply(pose: ReturnType<Driver['pose']>, state: Readonly<RobotState>, base: number): void {
    for (const joint of pose.joints) {
      const bone = this.bones.get(joint.name);
      if (!bone) continue;
      bone.position.fromArray(joint.translation);
      bone.quaternion.fromArray(joint.rotation);
      bone.scale.fromArray(joint.scale);
    }
    // A belt moves by one link through two morph targets, then starts again.
    for (let i = 0; i < 2; i += 1) {
      const f = pose.belts[i];
      const weights = this.belts[i].morphTargetInfluences;
      if (!weights) continue;
      weights[0] = f < 0.5 ? 2 * f : 2 - 2 * f;
      weights[1] = f < 0.5 ? 0 : 2 * f - 1;
    }
    this.root.position.set(state.x, base, state.z);
    this.root.rotation.y = state.heading;
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) {
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
      material.dispose();
    }
  }
}
