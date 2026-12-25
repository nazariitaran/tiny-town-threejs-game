// Lets the arrow keys and the space bar drive a jointed model around the viewer's floor.
import { THREE } from './stage.js';
import { isTyping } from './dom.js';
import { createBoosters } from './boosters.js';
import { createDriveSound } from './drive-sound.js';
import { OBSTACLES, createPlayground } from './playground.js';

const KEYS = { ArrowUp: 'ahead', ArrowDown: 'back', ArrowLeft: 'left', ArrowRight: 'right', ' ': 'jump', Shift: 'boost' };
/** Seconds to ease from the clip's pose into the live one. */
const FADE = 0.2;
const GRID = 0.125;
const REACH = 4.5;
/** Camera: seconds to close half the way to the model, seconds of travel it looks ahead, and the same for height. */
const CATCH_UP = 0.1, AHEAD = 0.25, RISE = 0.3;

/** Floor lines around the model that thin out with distance; every fourth is a town cell. */
function floorGrid(y) {
  const points = [], colours = [];
  const n = Math.round(REACH / GRID);
  const add = (x, z, strong) => {
    const alpha = Math.max(0, 1 - Math.hypot(x, z) / REACH) * (strong ? 0.75 : 0.3);
    points.push(x, 0, z);
    colours.push(0.11, 0.11, 0.12, alpha);
  };
  for (let i = -n; i <= n; i++) {
    for (let k = -n; k < n; k++) {
      for (const j of [k, k + 1]) add(i * GRID, j * GRID, i % 4 === 0);
      for (const j of [k, k + 1]) add(j * GRID, i * GRID, i % 4 === 0);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 4));
  const lines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
  lines.frustumCulled = false;
  lines.position.y = y + 0.001;
  lines.visible = false;
  return lines;
}

/** `make` builds a fresh driver from { obstacles }: update(dt, input), pose(), state(), tune(changes). */
export function createDrive(group, rigged, make, floor, host, soundsUrl) {
  const { scene } = rigged;
  const grid = floorGrid(floor);
  group.add(grid);
  const bones = new Map();
  scene.traverse((object) => object.isBone && bones.set(object.name, object));
  const belts = ['track_L', 'track_R'].map((name) => scene.getObjectByName(name));
  const held = new Set();
  const sound = createDriveSound(soundsUrl);
  const place = new THREE.Vector3();
  const at = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3();
  let driver = null, boosters = null;
  let playground = null, wanted = true, lines = true;
  /** Where the camera looks, chasing the model. */
  const look = new THREE.Vector3(), aim = new THREE.Vector3();
  let footing = 0;
  /** The pose the clips left, to ease out of and to hand back: the mixer only writes what it changes. */
  let before = null;
  let blend = 0;

  const seen = () => {
    const box = host.getBoundingClientRect();
    return box.bottom > 0 && box.top < innerHeight;
  };
  // Caught on the way down, before the page's own shortcuts for the same keys and before a focused button takes the space.
  const onKey = (event) => {
    const name = KEYS[event.key];
    if (!name) return;
    if (event.type === 'keyup' && !held.delete(name)) return;
    if (event.type === 'keydown') {
      if (!driver || !seen() || event.metaKey || event.ctrlKey || event.altKey || (isTyping(event.target) && (event.target.type !== 'range' || event.target.matches(':focus-visible')))) return;
      held.add(name);
    }
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  const release = () => held.clear();
  addEventListener('keydown', onKey, true);
  addEventListener('keyup', onKey, true);
  addEventListener('blur', release);

  const axis = (plus, minus) => Number(held.has(plus)) - Number(held.has(minus));

  function apply() {
    const pose = driver.pose();
    for (const joint of pose.joints) {
      const bone = bones.get(joint.name);
      at.fromArray(joint.translation);
      turn.fromArray(joint.rotation);
      size.fromArray(joint.scale);
      if (blend < 1) {
        const from = before.bones.get(bone);
        at.lerpVectors(from.position, at, blend);
        turn.slerpQuaternions(from.quaternion, turn, blend);
        size.lerpVectors(from.scale, size, blend);
      }
      bone.position.copy(at);
      bone.quaternion.copy(turn);
      bone.scale.copy(size);
    }
    pose.belts.forEach((f, i) => {
      const weights = belts[i].morphTargetInfluences;
      weights[0] = f < 0.5 ? 2 * f : 2 - 2 * f;
      weights[1] = f < 0.5 ? 0 : 2 * f - 1;
    });
    const { x, z, heading } = driver.state();
    place.set(x, 0, z);
    scene.position.copy(place);
    scene.rotation.y = heading;
    const cell = GRID * 4;
    grid.position.x = Math.round(x / cell) * cell;
    grid.position.z = Math.round(z / cell) * cell;
  }

  /** The camera trails a little, so that pulling away, braking and drifting show, and follows height only once it lasts. */
  function chase(dt) {
    const { x, y, z, vx, vz, phase } = driver.state();
    if (phase === 'ground' || phase === 'crouch') footing = y;
    aim.set(x + vx * AHEAD, footing, z + vz * AHEAD);
    const near = 1 - 2 ** (-dt / CATCH_UP), up = 1 - 2 ** (-dt / RISE);
    look.set(look.x + (aim.x - look.x) * near, look.y + (aim.y - look.y) * up, look.z + (aim.z - look.z) * near);
  }
  function build() {
    driver = make({ obstacles: wanted ? OBSTACLES : [] });
    boosters?.dispose();
    boosters = driver.jets ? createBoosters(group, bones, driver.jets) : null;
    look.set(0, 0, 0);
    footing = 0;
    if (wanted && !playground) {
      playground = createPlayground();
      group.add(playground.group);
    }
    if (playground) playground.group.visible = wanted;
  }

  return {
    on: () => !!driver,
    offset: () => look,
    /** Back to the start, with or without things in the way. */
    restart(obstacles = wanted) {
      wanted = obstacles;
      if (!driver) return;
      build();
      sound.start();
    },
    tune: (changes) => driver?.tune(changes),
    state: () => driver?.state(),
    start() {
      before = {
        bones: new Map([...bones.values()].map((bone) => [bone, { position: bone.position.clone(), quaternion: bone.quaternion.clone(), scale: bone.scale.clone() }])),
        belts: belts.map((mesh) => [...mesh.morphTargetInfluences]),
      };
      blend = 0;
      build();
      grid.visible = lines;
      sound.start();
    },
    setGrid(on) {
      lines = on;
      grid.visible = on && !!driver;
    },
    setSound: (on) => sound.setOn(on),
    /** For checks: the loudness going out now, and what has been played. */
    heard: () => sound.heard(),
    stop() {
      if (!driver) return;
      for (const [bone, was] of before.bones) {
        bone.position.copy(was.position);
        bone.quaternion.copy(was.quaternion);
        bone.scale.copy(was.scale);
      }
      belts.forEach((mesh, i) => before.belts[i].forEach((w, k) => (mesh.morphTargetInfluences[k] = w)));
      driver = null;
      boosters?.dispose();
      boosters = null;
      if (playground) playground.group.visible = false;
      look.set(0, 0, 0);
      sound.stop();
      release();
      place.set(0, 0, 0);
      scene.position.set(0, 0, 0);
      scene.rotation.y = 0;
      grid.visible = false;
    },
    update(dt, real) {
      blend = Math.min(1, blend + real / FADE);
      if (dt) {
        driver.update(dt, { drive: axis('ahead', 'back'), turn: axis('left', 'right'), jump: held.has('jump'), boost: held.has('boost') });
        chase(dt);
      }
      sound.update(driver.state(), dt, real);
      apply();
      boosters?.update(driver.state(), dt);
    },
    dispose() {
      this.stop();
      sound.dispose();
      playground?.dispose();
      removeEventListener('keydown', onKey, true);
      removeEventListener('keyup', onKey, true);
      removeEventListener('blur', release);
      grid.geometry.dispose();
      grid.material.dispose();
      grid.removeFromParent();
    },
  };
}
