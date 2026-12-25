/** How a jointed model's authoring axes (x, y back, z up) and joint poses become glTF's. */
import type { Bone, JointPose, Quat, Vec3 } from './rig';

export const axes = ([x, y, z]: Vec3): Vec3 => [x, z, -y];

/** An x-turn, then a y-turn, both in authoring axes. */
export const quat = (rx = 0, ry = 0): Quat => {
  const a = Math.sin(rx / 2);
  const b = Math.cos(rx / 2);
  const c = Math.sin(ry / 2);
  const d = Math.cos(ry / 2);
  return [a * d, -a * c, -b * c, b * d];
};

const turnBack = ([x, y, z]: Vec3, rx: number): Vec3 => [x, y * Math.cos(rx) + z * Math.sin(rx), -y * Math.sin(rx) + z * Math.cos(rx)];

export interface RestJoint {
  name: string;
  /** Its rest place in its parent's frame, and its turn about x there. */
  move: Vec3;
  local: number;
}

export function restJoints(bones: readonly Bone[]): RestJoint[] {
  const byName = new Map(bones.map((bone) => [bone[0], bone]));
  return bones.map(([name, parent, at, turn]) => {
    const up = parent === null ? undefined : byName.get(parent);
    const from = up?.[2] ?? [0, 0, 0];
    const tilt = up?.[3] ?? 0;
    return { name, move: turnBack([at[0] - from[0], at[1] - from[1], at[2] - from[2]], tilt), local: turn - tilt };
  });
}

export interface PlacedJoint {
  name: string;
  translation: Vec3;
  rotation: Quat;
  scale: Vec3;
}

export function placeJoint(joint: RestJoint, pose: JointPose = {}, unit = 1): PlacedJoint {
  const [x, y, z] = joint.move;
  const [mx, my, mz] = pose.move ?? [0, 0, 0];
  return {
    name: joint.name,
    translation: axes([(x + mx) * unit, (y + my) * unit, (z + mz) * unit]),
    rotation: pose.q ?? quat(pose.rx ?? joint.local, pose.ry),
    scale: pose.scale ? [pose.scale[0], pose.scale[2], pose.scale[1]] : [1, 1, 1],
  };
}
