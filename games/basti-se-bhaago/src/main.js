// Core steps 1-7b: a Three.js scene in the PS1 look, the 6 levels as one road with their scenery, and the car
// driven from the driver's seat with the keyboard: bonnet, dashboard, wheel, speedometer, damage meter and a
// rear mirror. The car crashes into the props and takes damage; the road is broken (potholes, mud by the river)
// and blocked in places, with galis round the blocks. Someone follows the car down the road (the chudail at
// night, a woman in a red saree by day), and animals set off by the headlights (by day: by the car coming
// near) run after it. Step 6b, the fear: her payal and the driver's heartbeat as she gains, her eyes in the
// mirror, static on the glass when she is close, and jump scares along the road. Step 6c: she stands in the
// car's path to be steered round (hit, she leaps onto the windscreen and damages the car), she slams on the
// driver's window, the gore (night), and a reverse gear. Step 6d (night): she waits on the road just ahead when
// the car comes out of a reverse, the house windows flicker as the power fails, and creepier sounds all round.
// Step 7a: damage slows the car and at 100 kills its engine; she takes the car 1 m behind its bumper, never
// while it reverses; the fear needle on the dashboard. Step 7b: the headlights' battery (night) with spares at
// the road's edge, and the engine stalling in the shamshaan until the starter is tapped three times. Losing and
// winning come next.
import './style.css';
import * as THREE from 'three';
import { THEME, IS_HORROR } from './theme.js';
import { createPs1Screen } from './ps1-screen.js';
import { createCar, stepCar, applyHit, takeKnock, CAR } from './car.js';
import { readControls } from './input.js';
import { createCockpit, INTERIOR_LAYER } from './cockpit.js';
import { createRearMirror } from './rear-mirror.js';
import { createDriverHead } from './driver-head.js';
import { createCourse, locate, poseAt, roadWidthAt, levelIndexAt } from './course.js';
import { createScenery, LEVEL_LOOKS } from './scenery.js';
import { createWindowLights, stepWindowLights } from './window-lights.js';
import { createLayout } from './layout.js';
import { createColliders, pushOutOfProps, surfaceUnder } from './collisions.js';
import { createChaser, stepChaser, chaserNearness, chaserFear, CHASE } from './chase.js';
import { createAnimals, stepAnimals } from './animals.js';
import { createCreatures } from './creatures.js';
import { createHeadlights } from './headlights.js';
import { createScares, stepScares, SCARE } from './scares.js';
import { createScareView } from './scare-view.js';
import { createGoreView } from './gore-view.js';
import { createSound } from './sound.js';
import { createBattery, stepBattery, hasCharge } from './battery.js';
import { createBatteryView } from './battery-view.js';
import { createStalls, stepStalls } from './stall.js';

const DT = 1 / 60; // fixed simulation step: the same drive on every screen's frame rate
const START_DISTANCE = 8; // metres into the course where the car starts
const FOG_CHANGE_RATE = 0.5; // per second: the fog thickens or clears over a few seconds at a level change
const FACE_JOLT = 8; // m/s of impact the driver's head jolts as if hit when her face hits the windscreen
// the head whips right to her at the window (camera study: a whip pan to a sudden new threat, used rarely):
// 72°, so she is a little right of the middle of the screen, with the door's frame round her
const SIDE_GLANCE = { yaw: -1.25, seconds: 0.9 };
const FLICKER_DARK = 0.6; // share of frames the headlights are out while they flicker
const MIRROR_STATIC_BEHIND = 0.15; // static on the mirror while she is right behind the car (backSeat scare)
// the sounds each scare starts with; by day the lighter ones: her payal, no scream
const SCARE_SOUNDS = IS_HORROR
  ? {
      fake: ['thud'],
      roadGhost: ['whoosh'],
      reverseGhost: ['jumpScreech'],
      ghostHit: ['thud', 'crack', 'scream'],
      windscreen: ['scream'],
      sideWindow: ['thud', 'scream'],
      backSeat: ['whisper'],
    }
  : { roadGhost: ['payalBurst'], reverseGhost: ['payalBurst'], ghostHit: ['thud'], backSeat: ['payalBurst'] };
// the marks each scare leaves on the glass (night): on the windscreen once her face is gone (on, it would hide her
// face); on the driver's window at once, beside her face, as the head only looks there while she is there
const SCARE_GORE = { ghostHit: ['windscreen'], windscreen: ['windscreen'] };

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false }); // PS1 look: no smoothing
const ps1Screen = createPs1Screen(renderer);
const scene = new THREE.Scene();
scene.background = new THREE.Color(THEME.sky);
scene.fog = new THREE.Fog(THEME.fog, THEME.fogNear, THEME.fogFar);

// 60° vertical: the camera study's "wide, close to the action = immersion" lens (a 40° normal lens feels
// like tunnel vision from a driver's seat)
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 200);
camera.layers.enable(INTERIOR_LAYER);

scene.add(new THREE.HemisphereLight(0xffffff, 0x222222, THEME.light));
const course = createCourse();
const layout = createLayout(course);
const scenery = createScenery(course, layout, ps1Screen.resolution);
scene.add(scenery.group);
const windowLights = IS_HORROR ? createWindowLights() : null; // by day the windows are not lit
const colliders = createColliders(layout);

const startDistance = testStartDistance();
const startPose = poseAt(course, startDistance);
const car = createCar(startPose.x, startPose.z);
car.heading = startPose.heading;
let carOnCourse = locate(course, car.x, car.z, startDistance);
let fogScale = 1;
let lastPothole = null; // a pothole shakes the car once, as the wheels drop in
let isLightOn = IS_HORROR; // by day there are no headlights to switch
let lastScare = null; // the scare showing last step: when it is gone, it leaves its marks
const chaser = createChaser(carOnCourse.s);
const animals = createAnimals(course);
const creatures = createCreatures(animals, ps1Screen.resolution);
scene.add(creatures.group);
const scares = createScares(course, !IS_HORROR, startDistance);
const scareView = createScareView(ps1Screen.resolution);
scene.add(scareView.worldGroup);
const goreView = IS_HORROR ? createGoreView() : null;
const sound = createSound(IS_HORROR);
const carRig = new THREE.Group(); // the car's own space: follows the car, holds the cockpit, mirror and head
const cockpit = createCockpit(ps1Screen.resolution);
const rearMirror = createRearMirror(ps1Screen.resolution);
const driverHead = createDriverHead(camera);
carRig.add(cockpit.group, rearMirror.mesh, rearMirror.camera, camera, scareView.carGroup);
if (goreView) carRig.add(goreView.group);
const battery = IS_HORROR ? createBattery(course) : null; // by day there are no headlights to power
const batteryView = battery ? createBatteryView(battery, ps1Screen.resolution) : null;
if (batteryView) scene.add(batteryView.group);
const stalls = createStalls(course, startDistance);
const headlights = IS_HORROR ? createHeadlights() : null;
if (headlights) carRig.add(headlights.group);
scene.add(carRig);

// testing aid: ?level=3 starts at the 3rd level, to check a level without driving all the ones before it
function testStartDistance() {
  const level = Number(new URLSearchParams(location.search).get('level'));
  const levelIndex = Number.isInteger(level) && level >= 1 && level <= course.levels.length ? level - 1 : 0;
  return course.levelStarts[levelIndex] + START_DISTANCE;
}

function isOffRoad() {
  return Math.abs(carOnCourse.lateral) > roadWidthAt(course, carOnCourse.s) / 2;
}

function levelId() {
  return course.levels[levelIndexAt(course, carOnCourse.s)].id;
}

// radians between the car's heading and the road's, from -PI to PI
function headingOffRoad() {
  const difference = car.heading - poseAt(course, carOnCourse.s).heading;
  return Math.atan2(Math.sin(difference), Math.cos(difference));
}

// the car on the road, as the scares and the chase need it
function carOnRoad() {
  return { ...carOnCourse, speed: car.speed, headingError: headingOffRoad(), isOnRoad: !isOffRoad() };
}

// pothole: the one under the front wheels, or null. It slows and shakes the car as the wheels drop in.
function dropIntoPothole(pothole) {
  if (pothole && pothole !== lastPothole) driverHead.jolt(takeKnock(car, CAR.pothole));
  lastPothole = pothole;
}

function collide() {
  const normal = pushOutOfProps(colliders, car);
  if (!normal) return;
  const impact = applyHit(car, normal);
  if (impact) driverHead.jolt(impact);
}

// a flat battery: the switch does nothing (it is left on, so the lights come back with the next spare)
function switchLights() {
  if (headlights && hasCharge(battery)) isLightOn = !isLightOn;
}

// the lights are switched on and have power
function isLit() {
  return isLightOn && (!battery || hasCharge(battery));
}

// lit or not, with the scares' flicker on top
function updateHeadlights() {
  if (!headlights) return;
  const isFlickeredOut = scares.flickerLeft > 0 && Math.random() < FLICKER_DARK;
  headlights.setOn(isLit() && !isFlickeredOut);
}

const STALL_SOUNDS = { stall: 'cough', tap: 'starter', start: 'engineCatch' };

// once a frame, not a step: the starter's taps are counted per frame
function updateStalls(starterTaps) {
  const happened = stepStalls(stalls, carOnCourse.s, starterTaps);
  if (happened) sound.play(STALL_SOUNDS[happened]);
}

function drainBattery(controls) {
  if (!battery) return;
  const taken = stepBattery(battery, car, { isLit: isLit(), isBoosting: controls.isBoosting }, DT);
  if (taken) sound.play('click');
}

function startScare(scare) {
  for (const name of SCARE_SOUNDS[scare.kind] ?? []) sound.play(name);
  if (scare.kind === 'windscreen') driverHead.jolt(FACE_JOLT);
  if (scare.kind === 'ghostHit') {
    driverHead.jolt(Math.max(FACE_JOLT, takeKnock(car, SCARE.ghostHit)));
    goreView?.splash('crack'); // the glass cracks as she strikes it
  }
  if (scare.kind === 'sideWindow') {
    driverHead.glance(SIDE_GLANCE.yaw, SIDE_GLANCE.seconds);
    goreView?.splash('window');
  }
}

function endScare(scare) {
  for (const mark of SCARE_GORE[scare.kind] ?? []) goreView?.splash(mark);
}

// static on the mirror (night): from her coming close in (closeIn) to her having the car, and while she is behind
function mirrorStatic() {
  if (!IS_HORROR) return 0;
  const gap = carOnCourse.s - chaser.s;
  const closeness = Math.min(1, Math.max(0, (CHASE.closeIn - gap) / (CHASE.closeIn - CHASE.catchGap)));
  return scares.active?.kind === 'backSeat' ? Math.max(closeness, MIRROR_STATIC_BEHIND) : closeness;
}

function stepAnimalsAndChaser() {
  for (const knock of stepAnimals(animals, car, DT, { isLightOn: isLit(), isDay: !IS_HORROR })) {
    driverHead.jolt(takeKnock(car, knock));
    sound.play('thud');
    goreView?.splash('animal'); // at night it is run over (animals.js)
  }
  const wasCaught = chaser.isCaught;
  stepChaser(chaser, course, carOnRoad(), DT);
  if (chaser.isCaught && !wasCaught) console.info('caught'); // a stand-in until the lose screen (step 7)
}

// the power fails now and then; the hum and crackle only where the houses are
function updateWindowLights(dt) {
  if (!windowLights) return;
  const flickerSeconds = stepWindowLights(windowLights, dt);
  if (flickerSeconds && levelId() === 'basti') sound.play('powerFlicker', flickerSeconds);
  scenery.setWindowBrightness(windowLights.brightness);
}

function updateFog(dt) {
  const look = LEVEL_LOOKS[levelId()];
  fogScale += (look.fogScale - fogScale) * Math.min(1, FOG_CHANGE_RATE * dt);
  scene.fog.near = THEME.fogNear * fogScale;
  scene.fog.far = THEME.fogFar * fogScale;
}

function placeCarRig(time, dt) {
  carRig.position.set(car.x, 0, car.z);
  carRig.rotation.y = car.heading;
  cockpit.update(car, isLit(), chaserFear(chaser, carOnCourse.s, scene.fog.far), battery ? battery.charge : 1);
  driverHead.update(car, time, dt);
}

function resize() {
  ps1Screen.resize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}

let last = performance.now();
let unsteppedTime = 0;

function frame(now) {
  const frameTime = Math.min((now - last) / 1000, 0.25); // a long pause (hidden tab) must not jump the car far
  unsteppedTime += frameTime;
  last = now;
  const controls = readControls();
  if (controls.switchLights) switchLights();
  updateStalls(controls.starterTaps);
  while (unsteppedTime >= DT) {
    const surface = surfaceUnder(colliders, car);
    dropIntoPothole(surface.pothole);
    stepCar(car, controls, DT, { isOffRoad: isOffRoad(), isOnMud: surface.isOnMud, isStalled: stalls.isStalled });
    collide();
    carOnCourse = locate(course, car.x, car.z, carOnCourse.index);
    stepAnimalsAndChaser();
    drainBattery(controls);
    const startedScare = stepScares(scares, carOnRoad(), DT);
    if (startedScare) startScare(startedScare);
    if (lastScare && scares.active !== lastScare) endScare(lastScare);
    lastScare = scares.active;
    unsteppedTime -= DT;
  }
  placeCarRig(now / 1000, frameTime);
  updateFog(frameTime);
  updateWindowLights(frameTime);
  creatures.update(chaser, course, now / 1000);
  scareView.update(scares.active, course, car);
  goreView?.update(frameTime);
  batteryView?.update();
  updateHeadlights();
  sound.update(chaserNearness(chaser, carOnCourse.s), levelId());
  rearMirror.setStatic(mirrorStatic());
  rearMirror.render(renderer, scene);
  ps1Screen.render(scene, camera);
}

window.addEventListener('resize', resize);
// browsers allow sound only after the player presses something
window.addEventListener('keydown', sound.start);
window.addEventListener('pointerdown', sound.start);
resize();
renderer.setAnimationLoop(frame);
