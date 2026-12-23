// Puts the game together: the picture, the night's rules, and what the player does.
import { ACESFilmicToneMapping, Color, HalfFloatType, PCFShadowMap, Scene, WebGLRenderer, WebGLRenderTarget } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { createEyes } from './eyes.js';
import { furnish } from './furnish.js';
import { createGlow } from './glow.js';
import { createLights } from './lights.js';
import { createMistress, DOOR_WITH_HER } from './mistress.js';
import { createNight, MISTAKES } from './night.js';
import { createPower } from './power.js';
import { createQuality } from './quality.js';
import { ROOMS } from './rooms/index.js';
import { createScreen } from './screen.js';
import { createStage } from './stage.js';

const SWING = { tilt: 0.022, seconds: 3.1 }; // of the bulb: radians
const FRAMES_TO_TIME = 4;
const LONGEST_STEP = 0.1; // seconds: a tab that slept goes on where it was

const renderer = new WebGLRenderer({ powerPreference: 'high-performance' });
renderer.toneMapping = ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
document.body.prepend(renderer.domElement);

const place = ROOMS[(new URLSearchParams(location.search).get('night') ?? 1) - 1] ?? ROOMS[0]; // until the nights follow each other
const loader = new GLTFLoader();
const [room, props, figure] = (await Promise.all([place.id, `${place.id}-props`, 'mistress'].map((name) => loader.loadAsync(`./models/${name}.glb`)))).map((file) => file.scene);

const scene = new Scene();
scene.background = new Color(0x020203);
scene.add(room, furnish(place.things, props), figure);
for (const leaf of Object.keys(place.leaves)) scene.getObjectByName(leaf).traverse((part) => {
  if (part.isMesh) part.material = part.material.clone(); // or the wood round it would shine with it
});
scene.updateMatrixWorld(true);
room.traverse((part) => {
  if (part.isMesh) part.castShadow = part.receiveShadow = true;
});
scene.traverse((thing) => {
  if (!thing.isMesh) return;
  for (const map of [thing.material.map, thing.material.normalMap]) if (map) map.anisotropy = 8;
});
room.getObjectByName('garden').castShadow = false; // the moon stands behind this picture of the garden

const mistress = createMistress(figure, place.herPlaces);
const lights = createLights(scene, room, place.moonFrom);
lights.measure(renderer, scene);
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
quality.settle(secondsAFrame);
warmUp();

/** Draws a few frames right now and waits for each of them. */
function secondsAFrame() {
  const context = renderer.getContext();
  const pixel = new Uint8Array(4);
  const draw = () => {
    composer.render();
    context.readPixels(0, 0, 1, 1, context.RGBA, context.UNSIGNED_BYTE, pixel); // comes back only when the picture is done
  };
  draw(); // the first one also gets things ready
  const start = performance.now();
  for (let i = 0; i < FRAMES_TO_TIME; i++) draw();
  return (performance.now() - start) / 1000 / FRAMES_TO_TIME;
}

/** Draws her once before anyone looks: the first picture with something new in it takes most of a second. */
function warmUp() {
  mistress.standAt(MISTAKES);
  lights.redrawMoon();
  for (const brightness of [0, 1]) {
    lights.show(brightness);
    composer.render();
  }
  mistress.standAt(0);
  lights.redrawMoon();
}

const stage = createStage(place, scene);
const glow = createGlow();
const screen = createScreen({ onStart: startNight, onFine: () => night?.sayFine() });
let power = createPower();
let night = null;

function startNight() {
  stage.reset();
  mistress.standAt(0);
  lights.redrawMoon();
  power = createPower();
  night = createNight({ power, changes: place.changes, onDark: changeRoom });
}

function changeRoom(change, mistakes) {
  stage.apply(change);
  if (mistakes === MISTAKES - 1) stage.open('door', DOOR_WITH_HER);
  mistress.standAt(mistakes);
  lights.redrawMoon();
}

function follow(night, before) {
  if (night.phase === before) return;
  if (before === 'answer') glow.stop();
  if (night.phase === 'answer' && night.change) glow.start(night.change.things.map((name) => stage.things.get(name)), night.verdict === 'right' ? 'right' : 'missed');
  if (night.phase === 'won' || night.phase === 'lost') screen.openCard(night);
}

renderer.domElement.addEventListener('pointerdown', (event) => {
  if (night?.phase !== 'search') return;
  const name = stage.lookAt({ x: (event.clientX / innerWidth) * 2 - 1, y: 1 - (event.clientY / innerHeight) * 2 }, eyes.camera);
  if (name) night.point(name); // a bare wall is no answer
});
screen.openCard(null);

let last = performance.now();
let seconds = 0;
let phase = null; // of the frame before
renderer.setAnimationLoop((now) => {
  quality.note((now - last) / 1000);
  const dt = Math.min((now - last) / 1000, LONGEST_STEP);
  last = now;
  seconds += dt;
  if (night) {
    night.step(dt);
    follow(night, phase);
    phase = night.phase;
    screen.show(night);
  }
  glow.step(dt);
  lights.show(power.brightness);
  const swing = (seconds * 2 * Math.PI) / SWING.seconds;
  bulb.rotation.set(SWING.tilt * Math.sin(swing), 0, SWING.tilt * 0.7 * Math.sin(swing * 0.83 + 1));
  eyes.step(seconds);
  composer.render();
});

if (import.meta.env.DEV) window.game = { stage, mistress, lights, eyes, changeRoom, changes: place.changes, get night() { return night; }, get power() { return power; } };
