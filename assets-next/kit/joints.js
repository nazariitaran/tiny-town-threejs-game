// How a jointed model's authoring axes (x, y back, z up) and joint poses become glTF's. The packer and anything that
// poses a published model live share it.
export const axes = ([x, y, z]) => [x, z, -y];
/** An x-turn, then a y-turn, both in authoring axes. */
export const quat = (rx = 0, ry = 0) => {
  const [a, b, c, d] = [Math.sin(rx / 2), Math.cos(rx / 2), Math.sin(ry / 2), Math.cos(ry / 2)];
  return [a * d, -a * c, -b * c, b * d];
};
export const turnBack = ([x, y, z], rx) => [x, y * Math.cos(rx) + z * Math.sin(rx), -y * Math.sin(rx) + z * Math.cos(rx)];

/** bones: [[name, parent, place, turn about x]] in the model's frame → each joint's rest place and turn in its parent's. */
export function restJoints(bones) {
  const index = new Map(bones.map(([name], i) => [name, i]));
  return bones.map(([name, parent, at, turn]) => {
    const up = parent === null ? { at: [0, 0, 0], turn: 0 } : { at: bones[index.get(parent)][2], turn: bones[index.get(parent)][3] };
    return { name, parent, at, turn, move: turnBack(at.map((v, k) => v - up.at[k]), up.turn), local: turn - up.turn };
  });
}

/** One joint's glTF translation, rotation and scale. A pose may give a finished glTF rotation as `q`. */
export function placeJoint(joint, pose = {}, unit = 1) {
  return {
    translation: axes(joint.move.map((v, k) => v + (pose.move ? pose.move[k] : 0))).map((v) => v * unit),
    rotation: pose.q || quat(pose.rx ?? joint.local, pose.ry),
    scale: pose.scale ? [pose.scale[0], pose.scale[2], pose.scale[1]] : [1, 1, 1],
  };
}
