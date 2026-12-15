// Core steps 1-7c: a Three.js scene in the PS1 look, the 6 levels as one road with their scenery, and the car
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
// the road's edge, and the engine stalling in the shamshaan until the starter is tapped three times. Step 7c: the
// start screen, falling off the bridge where its railing is broken, losing (her face at night first) and winning,
// and a retry from the level lost in.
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
import { createRun, beginRun, rememberLevelStart, stepRun, RUN } from './run.js';
import { createScreens } from './screens.js';
import { createTouchControls } from './touch.js';
import { createAsh } from './ash.js';
import { createDriftFog } from './drift-fog.js';
import { createNightSky, MOON_DIRECTION } from './sky.js';
import { runStart, runEnd } from './track.js';

const DT = 1 / 60; // fixed simulation step: the same drive on every screen's frame rate
const START_DISTANCE = 8; // metres into the course where the car starts
const RETRY_KEY = 'basti-se-bhaago-retry'; // sessionStorage: the level to retry, kept over the page reload
const OFF_DECK = 0.4; // metres past the bridge's edge at which the car goes over (only a broken railing lets it)
const FALL = { drop: 6, pitch: -0.6 }; // metres the car drops to the river, and radians it tips nose-down (~35°)
// seconds from losing to the lost screen: at night her face and scream come first
const LOST_SCREEN_AFTER = IS_HORROR ? 1.2 : 0.3;
const FOG_CHANGE_RATE = 0.5; // per second: the fog thickens or clears over a few seconds at a level change
// the screen's dark edges and grain: [calm, her in full view] (by day just a touch)
const SCREEN_MOOD = IS_HORROR ? { vignette: [0.5, 0.9], grain: [0.4, 1] } : { vignette: [0.12, 0.3], grain: [0.08, 0.2] };
const MOON_LIGHT_COLOUR = '#8fa6d8'; // cold blue: the roofs and trees just show against the dark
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
const nightSky = IS_HORROR ? createNightSky(THEME.horizon, THEME.sky) : null; // by day the plain sky is enough
if (nightSky) {
  scene.add(nightSky.group);
  const moonLight = new THREE.DirectionalLight(MOON_LIGHT_COLOUR, THEME.moonLight);
  moonLight.position.copy(MOON_DIRECTION); // a directional light shines from its position towards the origin
  scene.add(moonLight);
}
const course = createCourse();
const layout = createLayout(course);
const scenery = createScenery(course, layout, ps1Screen.resolution);
scene.add(scenery.group);
const windowLights = IS_HORROR ? createWindowLights() : null; // by day the windows are not lit
const colliders = createColliders(layout);

const retry = readRetry();
sessionStorage.removeItem(RETRY_KEY); // once: a later reload starts afresh
const startDistance = retry ? course.levelStarts[retry.levelIndex] + START_DISTANCE : testStartDistance();
const startPose = poseAt(course, startDistance);
const car = createCar(startPose.x, startPose.z);
car.heading = startPose.heading;
if (retry) car.damage = retry.damage;
let carOnCourse = locate(course, car.x, car.z, startDistance);
let fogScale = 1;
let lastPothole = null; // a pothole shakes the car once, as the wheels drop in
let isLightOn = IS_HORROR; // by day there are no headlights to switch
let lastScare = null; // the scare showing last step: when it is gone, it leaves its marks
const chaser = createChaser(carOnCourse.s, retry ? CHASE.retryGap : CHASE.startGap);
const animals = createAnimals(course);
const creatures = createCreatures(animals, ps1Screen.resolution);
scene.add(creatures.group);
const scares = createScares(course, !IS_HORROR, startDistance);
const scareView = createScareView(ps1Screen.resolution);
scene.add(scareView.worldGroup);
const goreView = IS_HORROR ? createGoreView() : null;
const sound = createSound(IS_HORROR);
const carRig = new THREE.Group(); // the car's own space: follows the car, holds the cockpit, mirror and head
carRig.rotation.order = 'YXZ'; // turned to the heading first, so a fall tips the car about its own axle line
const cockpit = createCockpit(ps1Screen.resolution);
const rearMirror = createRearMirror(ps1Screen.resolution);
const driverHead = createDriverHead(camera);
carRig.add(cockpit.group, rearMirror.mesh, rearMirror.camera, camera, scareView.carGroup);
if (goreView) carRig.add(goreView.group);
const battery = IS_HORROR ? createBattery(course) : null; // by day there are no headlights to power
if (battery && retry) battery.charge = retry.charge;
const batteryView = battery ? createBatteryView(battery, ps1Screen.resolution) : null;
if (batteryView) scene.add(batteryView.group);
const stalls = createStalls(course, startDistance);
const headlights = IS_HORROR ? createHeadlights() : null;
if (headlights) carRig.add(headlights.group);
scene.add(carRig);
const run = createRun(Boolean(retry));
const pyres = layout.filter((entry) => entry.kit === 'pyre').flatMap((entry) => entry.poses);
const ash = createAsh(pyres, IS_HORROR);
scene.add(ash.group);
const driftFog = createDriftFog(course, 'khet', IS_HORROR);
scene.add(driftFog.group);
const fogColours = { plain: new THREE.Color(THEME.fog), ash: new THREE.Color(THEME.ashFog) };
const eye = new THREE.Vector3();
const screens = createScreens(IS_HORROR);
const touchControls = createTouchControls(IS_HORROR);
let isLostScreenShown = false;
const startLevelIndex = levelIndexAt(course, startDistance);
if (retry) beginPlaying(); // a retry goes straight back in
else screens.showStart();

// a retry after losing ({ levelIndex, damage, charge }, from the lost screen's Enter), or null
function readRetry() {
  const saved = sessionStorage.getItem(RETRY_KEY);
  return saved ? JSON.parse(saved) : null;
}

// testing aid: ?level=3 starts at the 3rd level, to check a level without driving all the ones before it
function testStartDistance() {
  const level = Number(new URLSearchParams(location.search).get('level'));
  const levelIndex = Number.isInteger(level) && level >= 1 && level <= course.levels.length ? level - 1 : 0;
  return course.levelStarts[levelIndex] + START_DISTANCE;
}

function isOffRoad() {
  return Math.abs(carOnCourse.lateral) > roadWidthAt(course, carOnCourse.s) / 2;
}

// on the bridge and past its edge: only where the railing has broken away
function isOffBridge() {
  return levelId() === 'pul' && Math.abs(carOnCourse.lateral) > roadWidthAt(course, carOnCourse.s) / 2 + OFF_DECK;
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
  stepChaser(chaser, course, carOnRoad(), DT);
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
  const colour = levelId() === 'shamshaan' ? fogColours.ash : fogColours.plain;
  scene.fog.color.lerp(colour, Math.min(1, FOG_CHANGE_RATE * dt));
}

function updateAir(dt) {
  camera.getWorldPosition(eye);
  ash.update(dt, car, levelId() === 'shamshaan');
  nightSky?.update(eye);
  driftFog.update(dt, carOnCourse.s, eye);
}

// 0 on the road, rising to 1 as the car hits the river
function fallShare() {
  if (run.state === 'falling') return Math.min(1, run.stateAge / RUN.fallSeconds);
  return run.state === 'lost' && run.reason === 'fell' ? 1 : 0;
}

function placeCarRig(time, dt) {
  const fall = fallShare();
  carRig.position.set(car.x, -FALL.drop * fall * fall, car.z); // falling faster and faster
  carRig.rotation.y = car.heading;
  carRig.rotation.x = FALL.pitch * Math.min(1, fall * 1.5); // the nose goes over first
  cockpit.update(car, isLit(), fear(), battery ? battery.charge : 1);
  driverHead.update(car, time, dt);
}

// 0..1: she is in sight, nearer = more
function fear() {
  return chaserFear(chaser, carOnCourse.s, scene.fog.far);
}

function updateScreenMood(time) {
  const share = fear();
  const between = ([calm, scared]) => calm + (scared - calm) * share;
  ps1Screen.setMood(between(SCREEN_MOOD.vignette), between(SCREEN_MOOD.grain), time);
}

function resize() {
  ps1Screen.resize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}

function stepWorld(controls) {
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
}

function updateRun() {
  rememberLevelStart(run, levelIndexAt(course, carOnCourse.s), car.damage, battery ? battery.charge : 1);
  const events = { isCaught: chaser.isCaught, isOffBridge: isOffBridge(), isAtEnd: carOnCourse.s >= course.length - RUN.finishBefore };
  const changedTo = stepRun(run, DT, events);
  if (changedTo) reactToRun(changedTo);
  if (run.state === 'lost' && !isLostScreenShown && run.stateAge >= LOST_SCREEN_AFTER) {
    isLostScreenShown = true;
    screens.showLost(run.reason);
  }
}

function reactToRun(state) {
  if (state === 'falling') sound.play('whoosh');
  if (state === 'lost' && run.reason === 'fell') sound.play('splash');
  if (state === 'lost' && IS_HORROR) {
    sound.play('jumpScreech');
    sound.play('scream');
  }
  if (state === 'won') screens.showWon(run.time, run.isFromLevel);
  if (state === 'won' || state === 'lost') {
    runEnd(course.levels[startLevelIndex].id, levelId(), state === 'won', run.reason, run.time, car.damage);
  }
}

// night: her face flying at the driver once the run is lost
function lostScare() {
  return IS_HORROR && run.state === 'lost' ? { kind: 'caught', age: run.stateAge } : null;
}

function beginPlaying() {
  beginRun(run);
  runStart(startLevelIndex, course.levels[startLevelIndex].id);
}

function startPlaying() {
  if (run.state !== 'start') return;
  beginPlaying();
  screens.hide();
}

function retryLevel() {
  const levelIndex = levelIndexAt(course, carOnCourse.s);
  sessionStorage.setItem(RETRY_KEY, JSON.stringify({ levelIndex, ...run.levelStarts[levelIndex] }));
  location.reload();
}

function playFromStart() {
  location.href = location.pathname; // without ?level: from the very beginning
}

// the screens' keys: Enter starts; after losing, Enter retries the level and N starts over; after winning, both start over
function onScreenKey(event) {
  if (run.state === 'start' && event.code === 'Enter') startPlaying();
  const isLostScreen = run.state === 'lost' && isLostScreenShown;
  if (!isLostScreen && run.state !== 'won') return;
  if (event.code === 'Enter' && isLostScreen) retryLevel();
  else if (event.code === 'Enter' || event.code === 'KeyN') playFromStart();
}

// the lost and won screens' buttons (tapped on a phone, or clicked)
function onScreenButton(event) {
  const action = event.target.closest('button')?.dataset.action;
  if (action === 'retry') retryLevel();
  if (action === 'restart') playFromStart();
}

let last = performance.now();
let unsteppedTime = 0;

function frame(now) {
  const frameTime = Math.min((now - last) / 1000, 0.25); // a long pause (hidden tab) must not jump the car far
  unsteppedTime += frameTime;
  last = now;
  touchControls.update(run.state === 'playing', stalls.isStalled);
  if (touchControls.isTurnShown()) unsteppedTime = 0; // the phone is upright: the game waits until it is turned
  const controls = readControls();
  const isPlaying = run.state === 'playing';
  if (isPlaying && controls.switchLights) switchLights();
  if (isPlaying) updateStalls(controls.starterTaps);
  while (unsteppedTime >= DT) {
    if (run.state === 'playing') stepWorld(controls);
    if (run.state !== 'start') updateRun();
    unsteppedTime -= DT;
  }
  placeCarRig(now / 1000, frameTime);
  updateFog(frameTime);
  updateAir(frameTime);
  updateScreenMood(now / 1000);
  updateWindowLights(frameTime);
  creatures.update(chaser, course, now / 1000);
  scareView.update(lostScare() ?? scares.active, course, car);
  goreView?.update(frameTime);
  batteryView?.update();
  updateHeadlights();
  sound.update(isPlaying ? chaserNearness(chaser, carOnCourse.s) : 0, levelId()); // no steps or heartbeat on a screen
  rearMirror.setStatic(mirrorStatic());
  rearMirror.render(renderer, scene);
  ps1Screen.render(scene, camera);
}

window.addEventListener('resize', resize);
// browsers allow sound only after the player presses something
window.addEventListener('keydown', sound.start);
window.addEventListener('pointerdown', sound.start);
window.addEventListener('keydown', onScreenKey);
screens.element.addEventListener('pointerdown', startPlaying); // the start screen: "or click" (not the page's text below)
screens.element.addEventListener('click', onScreenButton);
resize();
renderer.setAnimationLoop(frame);
