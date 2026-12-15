// A three-minute match in the container yard, the player against four bots.
// The simulation (world.js and below) runs in fixed steps and knows nothing of the screen; this file feeds it
// the keys and the mouse and draws the result.
import './style.css';
import * as THREE from 'three';
import { createArena } from './arena.js';
import { createWorld, othersOf } from './world.js';
import { createMatch, isFighting, restartMatch, stepMatch } from './match.js';
import { createNav } from './nav.js';
import { clearMind, controlBot, createBot } from './bot-brain.js';
import { SKILLS, TRAITS } from './bot-traits.js';
import { isWrecked } from './fighter.js';
import { resetCar, forwardSpeed, CAR } from './car.js';
import { isThrown } from './items.js';
import { helpAim, previewPath } from './aim.js';
import { createChaseCamera, stepChaseCamera, shakeCamera } from './chase-camera.js';
import { readControls, readPointer, takeItemPresses, takeResetPress } from './input.js';
import { createSceneryView } from './scenery-view.js';
import { createFighterView } from './fighter-view.js';
import { createEffects } from './effects.js';
import { createSlowMotion } from './slow-motion.js';
import { createConfetti } from './confetti.js';
import { createSound } from './sound.js';
import { createSharpness } from './sharpness.js';
import { createSpeedLines } from './speed-lines.js';
import { createBoxView } from './box-view.js';
import { createThrownView } from './thrown-view.js';
import { createAimView } from './aim-view.js';
import { drawItemIcons } from './item-models.js';
import { createHud } from './hud.js';
import { createHealthHud } from './health-hud.js';
import { createCarLabels } from './car-labels.js';
import { createMatchHud } from './match-hud.js';
import { THEME } from './theme.js';

const DT = 1 / 60; // the same fight on every screen's frame rate
const LONGEST_FRAME = 0.1; // seconds: after a hitch the game slows rather than leaps
const SUN = new THREE.Vector3(34, 60, 22); // from the car
const SHADOW_REACH = 48; // metres round the car that have shadows
const SHADOW_PIXELS = 2048;
const SHAKE = { perHit: 0.045, glancing: 0.4, perLanding: 0.05, softest: 4, blast: 0.9, blastFades: 30, hurtLeast: 0.3, perHealth: 0.018 }; // per m/s; m/s; metres
const WRECK_ORBIT = 0.08; // radians the camera keeps turning ahead: a slow walk round the player's wreck
const AIM_FAR = 60; // metres: the aim when the mouse points at the sky
const SMOOTHED = ['x', 'y', 'z', 'yaw', 'pitch', 'roll'];
const LEVEL = 'normal'; // the menu of step 6 will choose it
const RESET_BELOW = 4; // m/s: the reset key is for a stuck car, not a way out of a fight

const arena = createArena();
const world = createWorld(arena, arena.starts.slice(0, 1 + TRAITS.length));
const match = createMatch(world);
const player = world.fighters[0];
let carsBefore = world.fighters.map(({ car }) => ({ ...car })); // the cars one simulation step ago
const nav = createNav(arena);
const bots = TRAITS.map((trait, i) => createBot(world.fighters[i + 1], trait, SKILLS[LEVEL], nav, Math.random));
let chaseCamera = createChaseCamera(player.car);

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('game'), antialias: true });
const sharpness = createSharpness(renderer);
renderer.shadowMap.enabled = true;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, 1, 0.2, 900);
const scenery = createSceneryView(arena);
const paintOf = ({ id }) => (id === 0 ? THEME.player.paint : THEME.rivals[id - 1]);
const coloursOf = (fighter) => (fighter === player ? THEME.player : { ...THEME.player, paint: paintOf(fighter), accent: THEME.accents[fighter.id - 1] });
const people = world.fighters.map((fighter) => ({ name: fighter === player ? 'You' : TRAITS[fighter.id - 1].name, colour: paintOf(fighter) }));
const fighterViews = world.fighters.map((fighter) => createFighterView(fighter, coloursOf(fighter), people[fighter.id].name));
const effects = createEffects(world, camera, paintOf);
const slowMotion = createSlowMotion();
const confetti = createConfetti();
const sound = createSound(match, player);
const speedLines = createSpeedLines();
const boxView = createBoxView(world.boxes);
const thrownView = createThrownView(world);
const aimView = createAimView();
const hud = createHud(drawItemIcons());
const healthHud = createHealthHud(player);
const carLabels = createCarLabels(arena, camera, player, people);
const matchHud = createMatchHud(match, player, people, playAgain);
const sun = createSun();
scene.add(
  scenery.group, ...fighterViews.map((view) => view.group),
  effects.group, boxView.group, thrownView.group, aimView.group,
  new THREE.HemisphereLight(THEME.skyLight, THEME.bounceLight, THEME.ambient), sun, sun.target, camera,
);
camera.add(speedLines.mesh); // the lines ride along with the view

function createSun() {
  const light = new THREE.DirectionalLight(THEME.sun, THEME.sunLight);
  light.castShadow = true;
  light.shadow.mapSize.set(SHADOW_PIXELS, SHADOW_PIXELS);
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

const aimRay = new THREE.Raycaster();
const yardFloor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

/** The spot on the yard's floor under the mouse. */
function aimedSpot() {
  aimRay.setFromCamera(readPointer(), camera);
  const { origin, direction } = aimRay.ray;
  const spot = aimRay.ray.intersectPlane(yardFloor, new THREE.Vector3());
  if (spot && origin.distanceTo(spot) < AIM_FAR) return { x: spot.x, z: spot.z };
  const flat = Math.hypot(direction.x, direction.z) || 1;
  return { x: origin.x + (direction.x / flat) * AIM_FAR, z: origin.z + (direction.z / flat) * AIM_FAR };
}

function shakeFromStep() {
  const { hit, landing, x, z } = player.car;
  if (hit && hit.strength > SHAKE.softest) shakeCamera(chaseCamera, hit.strength * SHAKE.perHit * (hit.isGlancing ? SHAKE.glancing : 1));
  if (landing > SHAKE.softest) shakeCamera(chaseCamera, landing * SHAKE.perLanding);
  for (const event of world.events) {
    if (event.type === 'burst' && event.item === 'barrel') {
      shakeCamera(chaseCamera, SHAKE.blast * Math.max(0, 1 - Math.hypot(event.x - x, event.z - z) / SHAKE.blastFades));
    }
    if (event.type === 'hurt' && event.fighter === player) shakeCamera(chaseCamera, SHAKE.hurtLeast + event.amount * SHAKE.perHealth);
    if (event.type === 'wreck' && event.fighter === player) shakeCamera(chaseCamera, 1);
  }
}

function playAgain() {
  restartMatch(match);
  confetti.stop();
  sound.restart();
  bots.forEach(clearMind);
  carsBefore = world.fighters.map(({ car }) => ({ ...car }));
  chaseCamera = createChaseCamera(player.car);
}

function everyonesControls(playerControls) {
  return [playerControls, ...bots.map((bot) => controlBot(bot, bots, world, DT))];
}

/** New cars stand somewhere else: nothing may glide there from the wreck. */
function noticeNewCars() {
  for (const { type, fighter } of world.events) {
    if (type !== 'return') continue;
    carsBefore[fighter.id] = { ...fighter.car };
    if (fighter === player) chaseCamera = createChaseCamera(player.car);
  }
}

/** The player's own big moments. */
function celebrate() {
  for (const event of match.events) {
    if (event.type === 'wrecked' && event.isPoint && event.by === player) slowMotion.start();
    if (event.type === 'phase' && event.phase === 'over' && match.winner === player) confetti.start();
  }
}

function simulate() {
  carsBefore = world.fighters.map(({ car }) => ({ ...car }));
  const playerControls = { ...readControls(), ...takeItemPresses(), aim: aimedSpot() }; // read in every phase: a click before GO is no throw
  stepMatch(match, () => everyonesControls(playerControls), DT);
  matchHud.notice(match.events);
  noticeNewCars();
  celebrate();
  sound.notice(world.events, match.events);
  for (const watcher of [effects, healthHud, carLabels]) watcher.notice(world.events);
  if (world.events.some(({ type, fighter }) => type === 'refuse' && fighter === player)) hud.refuse();
  world.fighters.forEach(({ car }, i) => { if (car.landing > 0) fighterViews[i].land(car.landing); });
  shakeFromStep();
}

/** A car between its last two steps, so it moves evenly on a 144 Hz screen too. */
function poseBetweenSteps(i, share) {
  const { car } = world.fighters[i];
  const pose = { ...car };
  for (const key of SMOOTHED) pose[key] = carsBefore[i][key] + (car[key] - carsBefore[i][key]) * share;
  return pose;
}

function placeSun(pose) {
  // moved in whole shadow pixels, or the shadows' edges shimmer as the car drives
  const pixel = ((SHADOW_REACH * 2) / SHADOW_PIXELS) * 8;
  sun.target.position.set(Math.round(pose.x / pixel) * pixel, 0, Math.round(pose.z / pixel) * pixel);
  sun.position.copy(sun.target.position).add(SUN);
}

/** The wreck lies still for the camera, which circles it slowly instead of spinning along. */
const wreckPose = (pose) => ({ ...pose, yaw: chaseCamera.yaw + WRECK_ORBIT, turnRate: 0, vx: 0, vz: 0 });

function placeCamera(pose, dt) {
  const view = stepChaseCamera(chaseCamera, isWrecked(player) ? wreckPose(pose) : pose, arena, dt);
  camera.position.copy(view.position);
  camera.lookAt(view.target.x, view.target.y, view.target.z);
  camera.rotateZ(view.roll);
  if (Math.abs(camera.fov - view.fov) > 0.01) {
    camera.fov = view.fov;
    camera.updateProjectionMatrix();
  }
  camera.updateMatrixWorld(); // the aim is read from it before the next drawing
}

function showAim(pose, dt) {
  const [item] = player.items;
  if (!isThrown(item)) {
    aimView.hide();
    return;
  }
  const target = helpAim(arena, item, pose, othersOf(world, player), aimedSpot());
  aimView.show(item, previewPath(arena, item, pose, target), dt);
}

/** 0 up to near top speed, 1 in a boost. */
function airStrength(pose) {
  const overTown = (forwardSpeed(pose) / CAR.topSpeed - 0.85) / 0.3;
  return pose.boostTime > 0 ? 1 : Math.min(0.5, Math.max(0, overTown));
}

function draw(share, dt) {
  const poses = world.fighters.map((_, i) => poseBetweenSteps(i, share));
  const [pose] = poses;
  fighterViews.forEach((view, i) => view.show(poses[i], dt));
  effects.step(poses, dt);
  boxView.step(dt);
  thrownView.show(share, dt);
  scenery.step(dt);
  speedLines.step(airStrength(pose), dt);
  placeSun(pose);
  placeCamera(pose, dt);
  showAim(pose, dt);
  hud.show(player);
  healthHud.show(chaseCamera.yaw, dt);
  matchHud.show(dt);
  carLabels.show(world.fighters, poses, dt);
  confetti.step(dt);
  sound.step(camera);
  renderer.render(scene, camera);
}

renderer.compile(scene, camera); // hidden things too: the first blast or dent must not make the game stutter

let lastTime = performance.now();
let unsimulated = 0;
renderer.setAnimationLoop((now) => {
  const realTime = Math.max(0, (now - lastTime) / 1000);
  const dt = slowMotion.step(Math.min(LONGEST_FRAME, realTime));
  sharpness.step(realTime);
  lastTime = now;
  const canReset = isFighting(match) && !isWrecked(player) && Math.hypot(player.car.vx, player.car.vz) < RESET_BELOW;
  if (takeResetPress() && canReset) {
    resetCar(player.car, arena);
    player.pull = null;
    carsBefore[0] = { ...player.car };
    chaseCamera = createChaseCamera(player.car);
  }
  for (unsimulated += dt; unsimulated >= DT; unsimulated -= DT) simulate();
  draw(unsimulated / DT, dt);
});
