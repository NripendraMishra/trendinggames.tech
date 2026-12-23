// Step 1: one room to look at, and the power that goes and comes back.
import { ACESFilmicToneMapping, Color, HalfFloatType, PCFShadowMap, Scene, WebGLRenderer, WebGLRenderTarget } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { createEyes } from './eyes.js';
import { furnish } from './furnish.js';
import { createLights } from './lights.js';
import { createPower } from './power.js';
import { createQuality } from './quality.js';
import { SITTING_ROOM } from './sitting-room.js';

const SWING = { tilt: 0.022, seconds: 3.1 }; // of the bulb: radians
const LONGEST_STEP = 0.1; // seconds: a tab that slept goes on where it was

const renderer = new WebGLRenderer({ powerPreference: 'high-performance' });
renderer.toneMapping = ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
document.body.prepend(renderer.domElement);

const loader = new GLTFLoader();
const [room, props] = (await Promise.all(['room', 'props'].map((name) => loader.loadAsync(`./models/${name}.glb`)))).map((file) => file.scene);

const scene = new Scene();
scene.background = new Color(0x020203);
scene.add(room, furnish(SITTING_ROOM, props));
scene.updateMatrixWorld(true);
room.traverse((part) => {
  if (part.isMesh) part.castShadow = part.receiveShadow = true;
});
scene.traverse((thing) => {
  if (!thing.isMesh) return;
  for (const map of [thing.material.map, thing.material.normalMap]) if (map) map.anisotropy = 8;
});
room.getObjectByName('garden').castShadow = false; // the moon stands behind this picture of the garden

const lights = createLights(scene, room);
lights.measure(renderer, scene);
const power = createPower();
const eyes = createEyes();
const bulb = room.getObjectByName('bulb');

const composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { type: HalfFloatType }));
const corners = new GTAOPass(scene, eyes.camera, 1, 1);
corners.updateGtaoMaterial({ radius: 0.32, distanceExponent: 1.4, thickness: 0.6, scale: 1.15, samples: 8 });
composer.addPass(new RenderPass(scene, eyes.camera));
composer.addPass(corners);
composer.addPass(new OutputPass());
const quality = createQuality(resize);

function resize() {
  const { most, samples, corners: hasCorners } = quality.quality;
  renderer.setPixelRatio(Math.min(devicePixelRatio, most));
  renderer.setSize(innerWidth, innerHeight, false);
  for (const target of [composer.renderTarget1, composer.renderTarget2]) target.samples = samples;
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(innerWidth, innerHeight);
  corners.enabled = hasCorners;
  corners.setSize(renderer.domElement.width / 2, renderer.domElement.height / 2); // soft dark corners need no sharp picture
  eyes.resize(innerWidth / innerHeight);
}
addEventListener('resize', resize);
resize();

const button = document.getElementById('cut');
button.addEventListener('click', () => power.cut());
addEventListener('keydown', (event) => {
  if (event.code !== 'Space') return;
  event.preventDefault(); // or a focused button would press itself too
  power.cut();
});

let last = performance.now();
let seconds = 0;
renderer.setAnimationLoop((now) => {
  quality.note((now - last) / 1000);
  const dt = Math.min((now - last) / 1000, LONGEST_STEP);
  last = now;
  seconds += dt;
  power.step(dt);
  button.disabled = !power.isBurning;
  lights.show(power.brightness);
  const swing = (seconds * 2 * Math.PI) / SWING.seconds;
  bulb.rotation.set(SWING.tilt * Math.sin(swing), 0, SWING.tilt * 0.7 * Math.sin(swing * 0.83 + 1));
  eyes.step(seconds);
  composer.render();
});
