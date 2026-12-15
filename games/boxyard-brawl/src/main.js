// Step 1: one car driven round the container yard. The simulation (arena.js, car.js) runs in fixed steps and
// knows nothing of the screen; this file feeds it the keys and draws the result.
import './style.css';
import * as THREE from 'three';
import { createArena } from './arena.js';
import { createCar, stepCar, resetCar, forwardSpeed, CAR } from './car.js';
import { createChaseCamera, stepChaseCamera, shakeCamera } from './chase-camera.js';
import { readControls, takeResetPress } from './input.js';
import { createContainerView } from './container-view.js';
import { createYardView } from './yard-view.js';
import { createCarView } from './car-view.js';
import { createCarEffects } from './car-effects.js';
import { createSpeedLines } from './speed-lines.js';
import { THEME } from './theme.js';

const DT = 1 / 60; // the same drive on every screen's frame rate
const LONGEST_FRAME = 0.1; // seconds: after a hitch the game slows rather than leaps
const SUN = new THREE.Vector3(34, 60, 22); // from the car
const SHADOW_REACH = 48; // metres round the car that have shadows
const SHAKE = { perHit: 0.045, perLanding: 0.05, softest: 4 }; // per m/s; gentler knocks than softest don't shake
const SMOOTHED = ['x', 'y', 'z', 'yaw', 'pitch', 'roll'];

const arena = createArena();
const car = createCar(arena.starts[0]);
let before = { ...car }; // the car one simulation step ago
let chaseCamera = createChaseCamera(car);

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('game'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, 1, 0.2, 900);
const yardView = createYardView(arena);
const carView = createCarView(THEME.player);
const carEffects = createCarEffects();
const speedLines = createSpeedLines();
scene.add(yardView.group, createContainerView(arena), carView.group, carEffects.group, camera);
camera.add(speedLines.mesh); // the lines ride along with the view
scene.add(new THREE.HemisphereLight(THEME.skyLight, THEME.bounceLight, THEME.ambient));
const sun = createSun();
scene.add(sun, sun.target);

const speedText = document.querySelector('#speed b');

function createSun() {
  const light = new THREE.DirectionalLight(THEME.sun, THEME.sunLight);
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  Object.assign(light.shadow.camera, {
    left: -SHADOW_REACH, right: SHADOW_REACH, top: SHADOW_REACH, bottom: -SHADOW_REACH, near: 1, far: 160,
  });
  light.shadow.normalBias = 0.06;
  return light;
}

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

function simulate() {
  before = { ...car };
  stepCar(car, readControls(), arena, DT);
  carEffects.notice(car);
  if (car.landing > 0) carView.land(car.landing);
  if (car.hit && car.hit.strength > SHAKE.softest) shakeCamera(chaseCamera, car.hit.strength * SHAKE.perHit);
  if (car.landing > SHAKE.softest) shakeCamera(chaseCamera, car.landing * SHAKE.perLanding);
}

/** The car between its last two steps, so it moves evenly on a 144 Hz screen too. */
function poseBetweenSteps(share) {
  const pose = { ...car };
  for (const key of SMOOTHED) pose[key] = before[key] + (car[key] - before[key]) * share;
  return pose;
}

function placeSun(pose) {
  // moved in whole shadow pixels, or the shadows' edges shimmer as the car drives
  const pixel = (SHADOW_REACH * 2) / 2048 * 8;
  sun.target.position.set(Math.round(pose.x / pixel) * pixel, 0, Math.round(pose.z / pixel) * pixel);
  sun.position.copy(sun.target.position).add(SUN);
}

/** 0 up to near top speed, 1 in a boost. */
function airStrength(pose) {
  const overTown = (forwardSpeed(pose) / CAR.topSpeed - 0.85) / 0.3;
  return pose.boostTime > 0 ? 1 : Math.min(0.5, Math.max(0, overTown));
}

function draw(pose, dt) {
  carView.show(pose, dt);
  carEffects.step(pose, dt);
  speedLines.step(airStrength(pose), dt);
  yardView.step(dt);
  placeSun(pose);
  const view = stepChaseCamera(chaseCamera, pose, arena, dt);
  camera.position.copy(view.position);
  camera.lookAt(view.target.x, view.target.y, view.target.z);
  camera.rotateZ(view.roll);
  if (Math.abs(camera.fov - view.fov) > 0.01) {
    camera.fov = view.fov;
    camera.updateProjectionMatrix();
  }
  speedText.textContent = Math.round(Math.hypot(pose.vx, pose.vz) * 3.6);
  renderer.render(scene, camera);
}

let lastTime = performance.now();
let unsimulated = 0;
renderer.setAnimationLoop((now) => {
  const dt = Math.min(LONGEST_FRAME, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  if (takeResetPress()) {
    resetCar(car, arena);
    before = { ...car };
    chaseCamera = createChaseCamera(car);
  }
  for (unsimulated += dt; unsimulated >= DT; unsimulated -= DT) simulate();
  draw(poseBetweenSteps(unsimulated / DT), dt);
});
