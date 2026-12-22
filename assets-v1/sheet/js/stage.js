// Shared three.js plumbing: one renderer for the whole sheet, the game's lighting, and model templates
// (rebuilt GLBs and the current game's GLBs normalised the way the game's ModelLibrary does it).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROOT } from './data.js';

export { THREE };

/** The game's values (src/world/Environment.ts, src/world/dayCycle.ts, src/core/Renderer.ts). */
export const GAME = {
  groundY: 0.02,
  grass: '#84c27c',
  water: '#5bb3d9',
  waterY: 0.008,
  cell: 0.5,
  exposure: 1.05,
  fov: 35,
  yawDeg: 45,
  polarDeg: 52,
  day: {
    keyDir: new THREE.Vector3(-0.66, 0.74, 0.42).normalize(),
    key: '#ffe6c4',
    keyIntensity: 3.0,
    hemiSky: '#cfe6ff',
    hemiGround: '#7d9a5c',
    hemiIntensity: 0.8,
    env: 0.18,
    horizon: '#d4ebf6',
    emissive: 0,
  },
  night: {
    keyDir: new THREE.Vector3(0.723, 0.643, -0.253).normalize(),
    key: '#8aa2ff',
    keyIntensity: 0.95,
    hemiSky: '#3c54b4',
    hemiGround: '#1c2444',
    hemiIntensity: 0.85,
    env: 0,
    horizon: '#22325a',
    emissive: 1.9,
  },
};

/** The studio renders' backdrop, which the page shares. */
export const PAGE_BG = '#efeeef';
/** The orbit never drops below the game camera's lowest look: faces under that are culled from the models. */
export const MAX_POLAR = THREE.MathUtils.degToRad(78);

THREE.Cache.enabled = true;

let renderer = null;
let envMap = null;

/** The one WebGL renderer; its canvas is moved into whichever view is showing. */
export function getRenderer() {
  if (renderer) return renderer;
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = GAME.exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.className = 'gl';
  return renderer;
}

function environment() {
  if (envMap) return envMap;
  const pmrem = new THREE.PMREMGenerator(getRenderer());
  const room = new RoomEnvironment();
  envMap = pmrem.fromScene(room, 0.04).texture;
  room.dispose();
  pmrem.dispose();
  return envMap;
}

/** Puts the shared canvas into `host` and keeps it sized to it. Returns a release function. */
export function attachCanvas(host, { maxDpr = 2, onResize } = {}) {
  const r = getRenderer();
  const canvas = r.domElement;
  host.append(canvas);
  let dprCap = maxDpr;
  const fit = () => {
    const w = Math.max(1, Math.floor(host.clientWidth));
    const hgt = Math.max(1, Math.floor(host.clientHeight));
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    r.setSize(w, hgt, false);
    onResize?.(w, hgt);
  };
  const observer = new ResizeObserver(fit);
  observer.observe(host);
  fit();
  return {
    setMaxDpr(value) {
      dprCap = value;
      fit();
    },
    release() {
      observer.disconnect();
      if (canvas.parentNode === host) canvas.remove();
    },
  };
}

/** The game's sun + sky light + room environment on `scene`, with a day / night switch. */
export function createRig(scene, { shadowSize = 2048 } = {}) {
  const hemi = new THREE.HemisphereLight(GAME.day.hemiSky, GAME.day.hemiGround, GAME.day.hemiIntensity);
  const sun = new THREE.DirectionalLight(GAME.day.key, GAME.day.keyIntensity);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.022;
  sun.shadow.radius = 2.5;
  scene.add(hemi, sun, sun.target);
  scene.environment = environment();

  const centre = new THREE.Vector3();
  let radius = 4;
  let mood = GAME.day;

  const aim = () => {
    sun.target.position.copy(centre);
    sun.position.copy(centre).addScaledVector(mood.keyDir, radius * 3 + 10);
    const cam = sun.shadow.camera;
    cam.left = cam.bottom = -radius;
    cam.right = cam.top = radius;
    cam.near = 1;
    cam.far = radius * 6 + 20;
    cam.updateProjectionMatrix();
    sun.target.updateMatrixWorld();
  };

  const rig = {
    sun,
    hemi,
    night: false,
    /** Fit the shadow to a sphere around what is on show. */
    frame(c, r) {
      centre.copy(c);
      radius = Math.max(0.5, r);
      aim();
    },
    setNight(on) {
      rig.night = !!on;
      mood = on ? GAME.night : GAME.day;
      sun.color.set(mood.key);
      sun.intensity = mood.keyIntensity;
      hemi.color.set(mood.hemiSky);
      hemi.groundColor.set(mood.hemiGround);
      hemi.intensity = mood.hemiIntensity;
      scene.environmentIntensity = mood.env;
      setEmissive(mood.emissive);
      aim();
    },
    setShadows(on) {
      sun.castShadow = !!on;
    },
    dispose() {
      scene.remove(hemi, sun, sun.target);
      sun.shadow.map?.dispose();
      sun.dispose();
      hemi.dispose();
    },
  };
  rig.setNight(false);
  return rig;
}

// --- templates -------------------------------------------------------------------------------

const loader = new GLTFLoader();
const templates = new Map();
let palette = null;
let emissiveLevel = 0;
const currentMaterials = new Map();

function setEmissive(level) {
  emissiveLevel = level;
  if (palette) palette.emissiveIntensity = level;
}

function triangleCount(geometry) {
  return Math.round((geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3);
}

function remember(key, make) {
  let promise = templates.get(key);
  if (!promise) {
    promise = make();
    templates.set(key, promise);
    promise.catch(() => templates.delete(key));
  }
  return promise;
}

/** A rebuilt model: one mesh on the shared palette material. */
export function loadNew(model) {
  if (!model.glb) return Promise.reject(new Error(`${model.id}: the manifest names no GLB`));
  const url = `${ROOT}${model.glb}?v=${model.bytes || 0}`;
  return remember(`new:${url}`, async () => {
    const gltf = await loader.loadAsync(url);
    gltf.scene.updateMatrixWorld(true);
    const geometries = [];
    let material = null;
    gltf.scene.traverse((object) => {
      if (!object.isMesh) return;
      const geometry = object.geometry;
      geometry.applyMatrix4(object.matrixWorld);
      geometries.push(geometry);
      material ||= Array.isArray(object.material) ? object.material[0] : object.material;
    });
    if (!geometries.length) throw new Error(`${model.id}: the GLB has no mesh`);
    if (!palette) {
      palette = material;
      palette.name = 'tt-palette';
      palette.side = THREE.DoubleSide;
      palette.shadowSide = THREE.DoubleSide;
      palette.emissiveIntensity = emissiveLevel;
    }
    const geometry = geometries.length === 1 ? geometries[0] : mergeGeometries(geometries, false) || geometries[0];
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return { key: `new:${model.id}`, id: model.id, parts: [{ geometry, material: palette }], bounds: geometry.boundingBox.clone(), triangles: triangleCount(geometry) };
  });
}

function imageKey(texture, gltf, fileUrl) {
  const link = gltf.parser.associations.get(texture);
  const source = link && gltf.parser.json.textures?.[link.textures]?.source;
  const uri = source !== undefined ? gltf.parser.json.images?.[source]?.uri : null;
  return uri ? new URL(uri, new URL(fileUrl, location.href)).href : texture.uuid;
}

/** One material per look, as the game shares them, so draw state changes are comparable. */
function sharedCurrentMaterial(material, gltf, fileUrl) {
  const key = [
    material.type,
    material.map ? imageKey(material.map, gltf, fileUrl) : 'none',
    material.color?.getHexString() ?? '',
    material.emissive?.getHexString() ?? '',
    material.metalness ?? '',
    material.roughness ?? '',
    material.transparent,
    material.opacity,
    material.side,
    material.vertexColors,
    material.alphaTest,
  ].join('|');
  const existing = currentMaterials.get(key);
  if (existing) return existing;
  if (material.map) material.map.anisotropy = 4;
  currentMaterials.set(key, material);
  return material;
}

/**
 * A model of the current game, normalised like src/render/ModelLibrary.ts: scale, quarter turns so the
 * front faces +Z, base on y = 0 and footprint centre on the origin (unless nativeOrigin), plus the offset.
 */
export function loadCurrent(spec) {
  return remember(`current:${spec.id}`, async () => {
    // The catalog's URLs are relative to the game's public/ folder.
    const fileUrl = `/public${spec.url}`;
    const gltf = await loader.loadAsync(fileUrl);
    const scene = gltf.scene;
    const root = new THREE.Group();
    root.add(scene);
    scene.scale.setScalar(spec.scale ?? 1);
    scene.rotation.y = ((spec.rotationOffset || 0) * Math.PI) / 2;
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const centre = box.getCenter(new THREE.Vector3());
    const [ox, oy, oz] = spec.offset || [0, 0, 0];
    if (spec.nativeOrigin) scene.position.set(ox, oy, oz);
    else scene.position.set(-centre.x + ox, -box.min.y + oy, -centre.z + oz);
    root.updateMatrixWorld(true);

    const byMaterial = new Map();
    root.traverse((object) => {
      if (!object.isMesh) return;
      const source = Array.isArray(object.material) ? object.material[0] : object.material;
      const material = sharedCurrentMaterial(source, gltf, fileUrl);
      const geometry = object.geometry.clone().applyMatrix4(object.matrixWorld);
      if (!byMaterial.has(material)) byMaterial.set(material, []);
      byMaterial.get(material).push(geometry);
    });

    const parts = [];
    const bounds = new THREE.Box3();
    let triangles = 0;
    for (const [material, geometries] of byMaterial) {
      const merged = geometries.length > 1 ? mergeGeometries(geometries, false) : geometries[0];
      for (const geometry of merged ? [merged] : geometries) {
        geometry.computeBoundingBox();
        geometry.computeBoundingSphere();
        bounds.union(geometry.boundingBox);
        triangles += triangleCount(geometry);
        parts.push({ geometry, material });
      }
    }
    if (!parts.length) throw new Error(`${spec.id}: the GLB has no mesh`);
    return { key: `current:${spec.id}`, id: spec.id, parts, bounds, triangles };
  });
}

/** A plain object of a template (meshes share the template's geometry and materials). */
export function instantiate(template) {
  const group = new THREE.Group();
  group.name = template.key;
  for (const part of template.parts) {
    const mesh = new THREE.Mesh(part.geometry, part.material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

/** A template drawn `matrices.length` times: one InstancedMesh per part, as the game batches a model. */
export function instanced(template, matrices) {
  const group = new THREE.Group();
  group.name = `${template.key}×${matrices.length}`;
  for (const part of template.parts) {
    const mesh = new THREE.InstancedMesh(part.geometry, part.material, matrices.length);
    for (let i = 0; i < matrices.length; i++) mesh.setMatrixAt(i, matrices[i]);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  return group;
}

/** Frees the per-view objects made by instanced(); geometry and materials belong to the templates. */
export function disposeInstanced(group) {
  group.traverse((object) => {
    if (object.isInstancedMesh) object.dispose();
  });
}

/** Camera position for a yaw (0 = from the front, +Z) and a polar angle from vertical, `distance` from `target`. */
export function orbitPosition(target, yawDeg, polarDeg, distance, out = new THREE.Vector3()) {
  const yaw = THREE.MathUtils.degToRad(yawDeg);
  const polar = THREE.MathUtils.degToRad(polarDeg);
  return out.set(
    target.x + distance * Math.sin(polar) * Math.sin(yaw),
    target.y + distance * Math.cos(polar),
    target.z + distance * Math.sin(polar) * Math.cos(yaw),
  );
}

/** Distance at which a sphere of `radius` fills the view of `camera`. */
export function fitDistance(camera, radius, margin = 1.1) {
  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
  return (radius * margin) / Math.sin(Math.min(vFov, hFov) / 2);
}
