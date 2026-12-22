// Environment light for three.js pages: an HDR assigned to the scene with one intensity and rotation, an optional sun
// that replaces the HDR's own, and a calibration rig (grey card and white sphere) to set exposure by measurement.
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/** Loads an equirect HDR and makes it the scene's light (and background unless background: false). */
export async function useEnvironment(scene, url, { intensity = 1, rotationDeg = 0, background = true, blur = 0 } = {}) {
  const tex = await new HDRLoader().loadAsync(url);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = tex;
  scene.environmentIntensity = intensity;
  scene.environmentRotation.set(0, THREE.MathUtils.degToRad(rotationDeg), 0);
  if (background) {
    scene.background = tex;
    scene.backgroundIntensity = intensity;
    scene.backgroundRotation.copy(scene.environmentRotation);
    scene.backgroundBlurriness = blur;
  }
  return tex;
}

/** One shadowed directional light standing in for the sun of an outdoor HDR (whose own sun should be painted out or clamped). */
export function addSun(scene, { elevationDeg = 35, azimuthDeg = 140, intensity = 3, colour = 0xfff1e0, extent = 10, mapSize = 2048 } = {}) {
  const sun = new THREE.DirectionalLight(colour, intensity);
  const e = THREE.MathUtils.degToRad(elevationDeg);
  const a = THREE.MathUtils.degToRad(azimuthDeg);
  sun.position.set(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)).multiplyScalar(extent * 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mapSize, mapSize);
  Object.assign(sun.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent, near: 0.1, far: extent * 5 });
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  return sun;
}

/** An 18 % grey card and a white sphere at `at`, for a calibration capture; returns the group (hide it for the real shot). */
export function calibrationRig(scene, { at = [0, 0.15, 0], size = 0.2 } = {}) {
  const g = new THREE.Group();
  g.name = 'calibration';
  const card = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ color: new THREE.Color().setScalar(0.18), roughness: 0.9 }));
  card.name = 'grey_card';
  card.position.set(-size * 0.6, 0, 0);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(size * 0.4, 48, 24), new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.5 }));
  ball.name = 'white_sphere';
  ball.position.set(size * 0.6, 0, 0);
  g.add(card, ball);
  g.position.fromArray(at);
  scene.add(g);
  return g;
}

/** The default light when a page has no HDR: a soft room for reflections, one shadowed key fitted to the model's bounds,
 * and a shadow-only floor under it, so the model sits on something instead of floating in a flat void. */
export async function studioStage(renderer, scene, box, { keyIntensity = 1.9, keyAzimuthDeg = 35, envIntensity = 0.6, rimIntensity = 1.5,
  background = 0x5a5e66, backgroundEdge = 0x2a2c31, traced = false } = {}) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = (pmrem.fromSceneAsync ? await pmrem.fromSceneAsync(room, 0.04) : pmrem.fromScene(room, 0.04)).texture;
  scene.environmentIntensity = envIntensity;
  // A sweep: lighter behind the subject, darker at the edges, like a lit studio backdrop. A traced page keeps a plain
  // colour, which the path tracer reads the same way.
  if (traced || typeof document === 'undefined') scene.background = new THREE.Color(background);
  else {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 512;
    const g = cv.getContext('2d');
    const grad = g.createRadialGradient(256, 230, 20, 256, 256, 360);
    grad.addColorStop(0, `#${new THREE.Color(background).getHexString()}`);
    grad.addColorStop(1, `#${new THREE.Color(backgroundEdge).getHexString()}`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 512);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    scene.background = tex;
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap ?? THREE.PCFShadowMap; // r188 dropped the soft variant
  const c = box.getCenter(new THREE.Vector3());
  const r = Math.max(box.getSize(new THREE.Vector3()).length() / 2, 0.05);
  const key = new THREE.DirectionalLight(0xfff3e6, keyIntensity);
  key.name = 'studio_key';
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -r * 1.6, right: r * 1.6, top: r * 1.6, bottom: -r * 1.6, near: 0.01, far: r * 8 });
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = r * 0.01;
  key.target.position.copy(c);
  const aim = (azimuthDeg) => {
    const a = THREE.MathUtils.degToRad(azimuthDeg);
    key.position.set(c.x + Math.sin(a) * r * 2, c.y + r * 2.6, c.z + Math.cos(a) * r * 2);
    key.shadow.camera.updateProjectionMatrix();
  };
  aim(keyAzimuthDeg);
  // A cool rim from behind and above separates the silhouette from the backdrop.
  const rim = new THREE.DirectionalLight(0xdfe8ff, rimIntensity);
  rim.name = 'studio_rim';
  rim.position.set(c.x - r * 1.5, c.y + r * 1.8, c.z - r * 2.4);
  rim.target.position.copy(c);
  // The path tracer cannot trace a shadow-only material, so a traced page gets a matte floor in the background colour.
  const ground = new THREE.Mesh(new THREE.CircleGeometry(r * (traced ? 40 : 4), 64), traced
    ? new THREE.MeshStandardMaterial({ color: background, roughness: 1 }) : new THREE.ShadowMaterial({ opacity: 0.4 }));
  ground.name = 'studio_ground';
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(c.x, box.min.y, c.z);
  ground.receiveShadow = true;
  scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(key, key.target, rim, rim.target, ground);
  return { key, rim, ground, aim };
}
