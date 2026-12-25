// Plays a jointed model's clips in the viewer: blends between them, scrubs, and slides marks along the ground so a
// driving robot can be judged for slip.
import { createDrive } from './drive.js';
import { THREE } from './stage.js';

const FADE = 0.22;
/** Rest between two passes of a clip that does not loop. */
const GAP = 0.6;
const MARK_GAP = 0.06;
const MARKS = 26;
const ORIGIN = new THREE.Vector3();

function groundMarks(y) {
  const points = [];
  for (let i = -MARKS / 2; i <= MARKS / 2; i++) {
    const long = i % 4 === 0;
    for (const side of [-1, 1]) points.push(side * 0.125, 0, i * MARK_GAP, side * (long ? 0.175 : 0.15), 0, i * MARK_GAP);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const lines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: '#1c1c1f', transparent: true, opacity: 0, depthWrite: false }));
  lines.position.y = y + 0.001;
  return lines;
}

/**
 * specs: the manifest's clips. `floor` is the height of the ground under the model. `driver`, if the model has one,
 * adds 'drive' to the clips: the keys move the model and the driver poses it.
 */
export function createMotion(group, rigged, specs, floor, { driver, host, soundsUrl } = {}) {
  const mixer = new THREE.AnimationMixer(rigged.scene);
  const lanes = specs.map((spec) => {
    const action = mixer.clipAction(rigged.clips.find((clip) => clip.name === spec.name));
    action.play();
    action.timeScale = 0;
    action.weight = 0;
    return { spec, action, time: 0, weight: 0 };
  });
  const marks = groundMarks(floor);
  group.add(marks);
  const drive = driver ? createDrive(group, rigged, driver, floor, host, soundsUrl) : null;
  let current = null;
  let travelled = 0;
  let wires = [];

  function pose() {
    for (const lane of lanes) {
      lane.action.weight = lane.weight;
      lane.action.time = Math.min(lane.time, lane.spec.duration - 1e-5);
    }
    mixer.update(0);
  }

  return {
    play(name) {
      drive?.stop();
      current = lanes.find((lane) => lane.spec.name === name) || null;
      if (name === 'drive') drive?.start();
      if (current) current.time = 0;
    },
    seek(seconds) {
      if (!current) return;
      for (const lane of lanes) lane.weight = lane === current ? 1 : 0;
      travelled += ((seconds - current.time) * (current.spec.travel || 0)) / current.spec.duration;
      current.time = seconds;
    },
    /** dt drives the clip (0 while paused); real is the wall clock, which the blends follow. */
    update(dt, real) {
      if (drive?.on()) {
        for (const lane of lanes) lane.weight = 0;
        marks.visible = false;
        drive.update(dt, real);
        return;
      }
      for (const lane of lanes) {
        lane.weight = THREE.MathUtils.clamp(lane.weight + ((lane === current ? 1 : -1) * real) / FADE, 0, 1);
        if (!lane.weight) continue;
        const { duration, loop, travel } = lane.spec;
        lane.time += dt;
        if (loop) lane.time %= duration;
        else if (lane.time > duration + GAP) lane.time = lane === current ? 0 : duration;
        if (travel) travelled += (dt * travel * lane.weight) / duration;
      }
      const rolling = lanes.reduce((sum, lane) => sum + (lane.spec.travel ? lane.weight : 0), 0);
      marks.material.opacity = 0.4 * rolling;
      marks.visible = rolling > 0;
      // The model faces +Z, so the ground runs towards −Z. Every fourth mark is long.
      marks.position.z = -(travelled % (MARK_GAP * 4));
      pose();
    },
    time: () => (current ? Math.min(current.time, current.spec.duration) : 0),
    duration: () => current?.spec.duration || 0,
    /** How far the model has driven from where it stands. */
    offset: () => drive?.offset() || ORIGIN,
    driven: () => drive?.state(),
    heard: () => drive?.heard(),
    setGrid: (on) => drive?.setGrid(on),
    setSound: (on) => drive?.setSound(on),
    restart: (obstacles) => drive?.restart(obstacles),
    tune: (changes) => drive?.tune(changes),
    apex: (name) => (name === 'drive' ? Math.max(0, ...specs.map((spec) => spec.apex || 0)) : specs.find((spec) => spec.name === name)?.apex || 0),
    setWire(on, material) {
      if (on === wires.length > 0) return;
      if (on) {
        wires = rigged.meshes.map((mesh) => {
          const wire = mesh.clone(false);
          wire.name = '';
          wire.material = material;
          wire.castShadow = wire.receiveShadow = false;
          if (mesh.morphTargetInfluences) wire.morphTargetInfluences = mesh.morphTargetInfluences;
          mesh.parent.add(wire);
          return wire;
        });
      } else {
        for (const wire of wires) wire.removeFromParent();
        wires = [];
      }
    },
    dispose() {
      this.setWire(false);
      drive?.dispose();
      mixer.stopAllAction();
      mixer.uncacheRoot(rigged.scene);
      rigged.scene.removeFromParent();
      marks.geometry.dispose();
      marks.material.dispose();
    },
  };
}
