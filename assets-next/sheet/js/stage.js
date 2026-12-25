// Shared three.js plumbing: one renderer for the whole sheet, the game's lighting and the proposed one,
// the texture and material library every model shares, and model templates (rebuilt GLBs with one part per
// material, and the current game's GLBs normalised the way the game's ModelLibrary does it).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Sky } from 'three/addons/objects/Sky.js';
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

/**
 * "Proposed lighting": the game's sun and tone mapping, with a sky environment for fill and reflections
 * in place of the room environment, and the hemisphere light lowered so the two do not double up.
 */
export const PROPOSED = {
  env: 0.7,
  hemiIntensity: 0.25,
  nightEnv: 0.035,
  nightHemiIntensity: 0.7,
  shadowRadius: 4.5,
  skySaturation: 0.35,
  skyGain: 0.5,
  /** What the sky sees below the horizon: sunlit grass, in linear radiance. */
  ground: [0.13, 0.2, 0.1],
};
const GAME_SHADOW_RADIUS = 2.5;

/** Game units covered by one repeat of the grass texture (out/tex/materials.json: grass.scale). */
export const GRASS_REPEAT = 2;

/** The studio renders' backdrop, which the page shares. */
export const PAGE_BG = '#efeeef';
/** The orbit never drops below the game camera's lowest look: faces under that are culled from the models. */
export const MAX_POLAR = THREE.MathUtils.degToRad(78);

THREE.Cache.enabled = true;

let renderer = null;
let roomEnv = null;
let skyEnv = null;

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

function roomEnvironment() {
  if (roomEnv) return roomEnv;
  const pmrem = new THREE.PMREMGenerator(getRenderer());
  const room = new RoomEnvironment();
  roomEnv = pmrem.fromScene(room, 0.04).texture;
  room.dispose();
  pmrem.dispose();
  return roomEnv;
}

/** A clear sky with the sun where the game's key light is, over a plain of grass. The sun's disc is left out: the key light is the sun. */
function skyEnvironment() {
  if (skyEnv) return skyEnv;
  const pmrem = new THREE.PMREMGenerator(getRenderer());
  const world = new THREE.Scene();
  const sky = new Sky();
  sky.scale.setScalar(1000);
  const u = sky.material.uniforms;
  u.turbidity.value = 2.2;
  u.rayleigh.value = 1.1;
  u.mieCoefficient.value = 0.004;
  u.mieDirectionalG.value = 0.8;
  u.sunPosition.value.copy(GAME.day.keyDir);
  u.showSunDisc.value = 0;
  u.cloudCoverage.value = 0.35;
  u.cloudDensity.value = 0.35;
  // The addon's sky is tuned to be looked at: several times bluer and brighter than skylight beside a sun of
  // 3.0. Pulled towards grey and dimmed, its fill matches the game's in strength and stays a little cooler.
  sky.material.fragmentShader = sky.material.fragmentShader.replace(
    'gl_FragColor = vec4( texColor, 1.0 );',
    `gl_FragColor = vec4( mix( vec3( dot( texColor, vec3( 0.2126, 0.7152, 0.0722 ) ) ), texColor, ${PROPOSED.skySaturation} ) * ${PROPOSED.skyGain}, 1.0 );`,
  );
  const ground = new THREE.Mesh(new THREE.CircleGeometry(900, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(...PROPOSED.ground) }));
  ground.position.y = -0.4;
  world.add(sky, ground);
  skyEnv = pmrem.fromScene(world, 0, 0.1, 2000).texture;
  sky.geometry.dispose();
  sky.material.dispose();
  ground.geometry.dispose();
  ground.material.dispose();
  pmrem.dispose();
  return skyEnv;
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

/**
 * The game's sun + sky light + room environment on `scene`, with a day / night switch and a switch to the
 * proposed lighting ('game' | 'proposed').
 */
export function createRig(scene, { shadowSize = 2048, lighting = 'game' } = {}) {
  const hemi = new THREE.HemisphereLight(GAME.day.hemiSky, GAME.day.hemiGround, GAME.day.hemiIntensity);
  const sun = new THREE.DirectionalLight(GAME.day.key, GAME.day.keyIntensity);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.022;
  sun.shadow.radius = GAME_SHADOW_RADIUS;
  scene.add(hemi, sun, sun.target);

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

  const apply = () => {
    const proposed = rig.lighting === 'proposed';
    const night = rig.night;
    sun.color.set(mood.key);
    sun.intensity = mood.keyIntensity;
    sun.shadow.radius = proposed ? PROPOSED.shadowRadius : GAME_SHADOW_RADIUS;
    hemi.color.set(mood.hemiSky);
    hemi.groundColor.set(mood.hemiGround);
    hemi.intensity = proposed ? (night ? PROPOSED.nightHemiIntensity : PROPOSED.hemiIntensity) : mood.hemiIntensity;
    scene.environment = proposed ? skyEnvironment() : roomEnvironment();
    scene.environmentIntensity = proposed ? (night ? PROPOSED.nightEnv : PROPOSED.env) : mood.env;
    setEmissive(mood.emissive);
    aim();
  };

  const rig = {
    sun,
    hemi,
    night: false,
    lighting: lighting === 'proposed' ? 'proposed' : 'game',
    /** Fit the shadow to a sphere around what is on show. */
    frame(c, r) {
      centre.copy(c);
      radius = Math.max(0.5, r);
      aim();
    },
    setNight(on) {
      rig.night = !!on;
      mood = on ? GAME.night : GAME.day;
      apply();
    },
    setLighting(name) {
      rig.lighting = name === 'proposed' ? 'proposed' : 'game';
      apply();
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

// --- shared textures and materials -------------------------------------------------------------

/** One decode per image file, whoever asks and however many ask at once. */
const bitmaps = new Map();
function bitmapOf(url) {
  const href = new URL(url, location.href).href;
  let promise = bitmaps.get(href);
  if (!promise) {
    promise = fetch(href)
      .then((res) => {
        if (!res.ok) throw new Error(`${href}: ${res.status}`);
        return res.blob();
      })
      .then((blob) => createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
    bitmaps.set(href, promise);
    promise.catch(() => bitmaps.delete(href));
  }
  return promise;
}

// The GLBs name their images by URL and many load at once. three's ImageBitmapLoader hands a second request
// for a file still in flight an empty image, so image files go through bitmapOf instead.
const manager = new THREE.LoadingManager();
manager.addHandler(/\.(png|jpe?g|webp)$/i, {
  load(url, onLoad, onProgress, onError) {
    bitmapOf(url).then((image) => {
      const texture = new THREE.Texture(image);
      texture.needsUpdate = true;
      onLoad(texture);
    }, onError);
  },
});
const loader = new GLTFLoader(manager);
const templates = new Map();
/** One Texture per file and sampling, whichever model or view asks first: one copy on the GPU. */
const textures = new Map();
const newMaterials = new Map();
const currentMaterials = new Map();
/** Rebuilt materials with an emissive map (the palette's lamps, lit windows): off by day, on at night. */
const glowing = new Set();
let emissiveLevel = 0;

export const TEXTURE_SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap'];

function setEmissive(level) {
  emissiveLevel = level;
  for (const material of glowing) material.emissiveIntensity = level;
}

const textureKey = (scope, url, texture) => [scope, url, texture.colorSpace, texture.wrapS, texture.wrapT, texture.channel].join('|');

/** The shared copy of `texture` (an image at `url`); the first one seen becomes the shared one. */
function shareTexture(scope, texture, url, anisotropy) {
  const key = textureKey(scope, url, texture);
  const existing = textures.get(key);
  if (existing) return existing;
  texture.anisotropy = anisotropy ?? (texture.wrapS === THREE.RepeatWrapping ? getRenderer().capabilities.getMaxAnisotropy() : 1);
  textures.set(key, texture);
  return texture;
}

/**
 * A texture file as the rebuilt GLBs sample it (glTF orientation, mipmaps), from the same cache, so the
 * ground and the material previews share the models' copies. `texture.userData.ready` resolves once it has its image.
 */
export function loadTexture(url, { srgb = false, repeat = true } = {}) {
  const href = new URL(url, location.href).href;
  const texture = new THREE.Texture();
  texture.flipY = false;
  texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = texture.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  const shared = shareTexture('new', texture, href);
  if (shared !== texture) {
    shared.userData.ready ||= Promise.resolve(shared);
    return shared;
  }
  texture.userData.ready = bitmapOf(href).then((image) => {
    texture.image = image;
    texture.needsUpdate = true;
    return texture;
  });
  texture.userData.ready.catch(() => textures.delete(textureKey('new', href, texture)));
  return texture;
}

/** Bytes a texture takes on the GPU with its mip chain. */
export const textureBytes = (width, height) => Math.round(width * height * 4 * 1.33);

/** Distinct materials and textures behind a set of templates, and the textures' GPU memory estimate. */
export function resourceStats(list) {
  const materials = new Set();
  const used = new Set();
  for (const template of list) {
    for (const part of template.parts) {
      materials.add(part.material);
      for (const slot of TEXTURE_SLOTS) if (part.material[slot]) used.add(part.material[slot]);
    }
  }
  let bytes = 0;
  for (const texture of used) bytes += textureBytes(texture.image?.width || 0, texture.image?.height || 0);
  return { materials: materials.size, textures: used.size, textureBytes: bytes };
}

function imageKey(texture, gltf, fileUrl) {
  const link = gltf.parser.associations.get(texture);
  const source = link && gltf.parser.json.textures?.[link.textures]?.source;
  const uri = source !== undefined ? gltf.parser.json.images?.[source]?.uri : null;
  return uri ? new URL(uri, new URL(fileUrl, location.href)).href : texture.uuid;
}

function materialKey(material, gltf, fileUrl) {
  return [
    material.type,
    ...TEXTURE_SLOTS.map((slot) => (material[slot] ? imageKey(material[slot], gltf, fileUrl) : 'none')),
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
}

/**
 * A rebuilt model's material as its GLB defines it, shared by every model that names it: the loader's own
 * material, with the sheet's needs set on it. Vertex colours, cut-out and sidedness stay as loaded.
 */
function sharedNewMaterial(material, gltf, fileUrl) {
  const key = `${material.name}|${materialKey(material, gltf, fileUrl)}`;
  const existing = newMaterials.get(key);
  if (existing) return existing;
  for (const slot of TEXTURE_SLOTS) {
    if (material[slot]) material[slot] = shareTexture('new', material[slot], imageKey(material[slot], gltf, fileUrl));
  }
  material.shadowSide = THREE.DoubleSide;
  if (material.emissiveMap) {
    material.emissiveIntensity = emissiveLevel;
    glowing.add(material);
  }
  newMaterials.set(key, material);
  return material;
}

/** One material per look, as the game shares them, so draw state changes are comparable. */
function sharedCurrentMaterial(material, gltf, fileUrl) {
  const key = materialKey(material, gltf, fileUrl);
  const existing = currentMaterials.get(key);
  if (existing) return existing;
  for (const slot of TEXTURE_SLOTS) {
    if (material[slot]) material[slot] = shareTexture('current', material[slot], imageKey(material[slot], gltf, fileUrl), slot === 'map' ? 4 : material[slot].anisotropy);
  }
  currentMaterials.set(key, material);
  return material;
}

// --- templates -------------------------------------------------------------------------------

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

/** Every mesh under `root` in world space, merged per shared material: one part per draw call. */
function templateOf(key, id, root, share, cloneGeometry) {
  const byMaterial = new Map();
  root.traverse((object) => {
    if (!object.isMesh) return;
    const material = share(Array.isArray(object.material) ? object.material[0] : object.material);
    // A jointed model stands in its rest pose here; loadRigged() is the moving one.
    if (object.isSkinnedMesh || object.morphTargetInfluences) {
      for (const name of ['skinIndex', 'skinWeight']) object.geometry.deleteAttribute(name);
      object.geometry.morphAttributes = {};
      object.geometry.morphTargetsRelative = false;
    }
    const geometry = (cloneGeometry ? object.geometry.clone() : object.geometry).applyMatrix4(object.matrixWorld);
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
  if (!parts.length) throw new Error(`${id}: the GLB has no mesh`);
  return { key, id, parts, bounds, triangles };
}

/** A rebuilt model: one part per material of its GLB, on the materials every rebuilt model shares. */
export function loadNew(model) {
  if (!model.glb) return Promise.reject(new Error(`${model.id}: the manifest names no GLB`));
  const url = `${ROOT}${model.glb}?v=${model.bytes || 0}`;
  return remember(`new:${url}`, async () => {
    const gltf = await loader.loadAsync(url);
    gltf.scene.updateMatrixWorld(true);
    return templateOf(`new:${model.id}`, model.id, gltf.scene, (material) => sharedNewMaterial(material, gltf, url), false);
  });
}

/** A jointed model with its clips, on the shared materials. One copy per page: only one viewer shows at a time. */
export function loadRigged(model) {
  const url = `${ROOT}${model.glb}?v=${model.bytes || 0}`;
  return remember(`rigged:${url}`, async () => {
    const gltf = await loader.loadAsync(url);
    const meshes = [];
    gltf.scene.traverse((object) => {
      if (object.isMesh) meshes.push(object);
    });
    for (const mesh of meshes) {
      mesh.material = sharedNewMaterial(mesh.material, gltf, url);
      mesh.castShadow = mesh.receiveShadow = true;
      // Its bounds are the rest pose's; a jump leaves them.
      mesh.frustumCulled = false;
    }
    return { scene: gltf.scene, meshes, clips: gltf.animations };
  });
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
    return templateOf(`current:${spec.id}`, spec.id, root, (material) => sharedCurrentMaterial(material, gltf, fileUrl), true);
  });
}

// --- ground ----------------------------------------------------------------------------------

let grass = null;

/** UVs from world x / z, so a ground of any shape tiles the grass at its real size. Positions must be in world space. */
export function groundUv(geometry) {
  const position = geometry.getAttribute('position');
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    uv[i * 2] = position.getX(i) / GRASS_REPEAT;
    uv[i * 2 + 1] = position.getZ(i) / GRASS_REPEAT;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

/** The proposed ground: the kit's grass texture set. One material for the whole sheet; it is never disposed. */
export function texturedGrass() {
  if (grass) return grass;
  grass = new THREE.MeshStandardMaterial({
    name: 'ground-grass',
    map: loadTexture(`${ROOT}out/tex/grass_albedo.webp`, { srgb: true }),
    normalMap: loadTexture(`${ROOT}out/tex/grass_normal.webp`),
    // glTF-oriented textures on derivative tangents, as GLTFLoader sets its own materials up.
    normalScale: new THREE.Vector2(1, -1),
    roughness: 0.95,
    metalness: 0,
  });
  return grass;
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
