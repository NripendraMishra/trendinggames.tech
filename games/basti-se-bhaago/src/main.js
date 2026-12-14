// Core steps 1-5c: a Three.js scene in the PS1 look, the 6 levels as one road with their scenery, and the car
// driven from the driver's seat with the keyboard: bonnet, dashboard, wheel, speedometer, damage meter and a
// rear mirror. The car crashes into the props and takes damage; the road is broken (potholes, mud by the river)
// and blocked in places, with galis round the blocks. The chase is built on top of this.
import './style.css';
import * as THREE from 'three';
import { THEME } from './theme.js';
import { createPs1Screen } from './ps1-screen.js';
import { createCar, stepCar, applyHit, hitPothole } from './car.js';
import { readControls } from './input.js';
import { createCockpit, INTERIOR_LAYER } from './cockpit.js';
import { createRearMirror } from './rear-mirror.js';
import { createDriverHead } from './driver-head.js';
import { createCourse, locate, poseAt, roadWidthAt, levelIndexAt } from './course.js';
import { createScenery, LEVEL_LOOKS } from './scenery.js';
import { createLayout } from './layout.js';
import { createColliders, pushOutOfProps, surfaceUnder } from './collisions.js';

const DT = 1 / 60; // fixed simulation step: the same drive on every screen's frame rate
const START_DISTANCE = 8; // metres into the course where the car starts
const FOG_CHANGE_RATE = 0.5; // per second: the fog thickens or clears over a few seconds at a level change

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
scene.add(createScenery(course, layout, ps1Screen.resolution));
const colliders = createColliders(layout);

const startDistance = testStartDistance();
const startPose = poseAt(course, startDistance);
const car = createCar(startPose.x, startPose.z);
car.heading = startPose.heading;
let carOnCourse = locate(course, car.x, car.z, startDistance);
let fogScale = 1;
let lastPothole = null; // a pothole shakes the car once, as the wheels drop in
const carRig = new THREE.Group(); // the car's own space: follows the car, holds the cockpit, mirror and head
const cockpit = createCockpit(ps1Screen.resolution);
const rearMirror = createRearMirror(ps1Screen.resolution);
const driverHead = createDriverHead(camera);
carRig.add(cockpit.group, rearMirror.mesh, rearMirror.camera, camera);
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

// pothole: the one under the front wheels, or null. It slows and shakes the car as the wheels drop in.
function dropIntoPothole(pothole) {
  if (pothole && pothole !== lastPothole) driverHead.jolt(hitPothole(car));
  lastPothole = pothole;
}

function collide() {
  const normal = pushOutOfProps(colliders, car);
  if (!normal) return;
  const impact = applyHit(car, normal);
  if (impact) driverHead.jolt(impact);
}

function updateFog(dt) {
  const look = LEVEL_LOOKS[course.levels[levelIndexAt(course, carOnCourse.s)].id];
  fogScale += (look.fogScale - fogScale) * Math.min(1, FOG_CHANGE_RATE * dt);
  scene.fog.near = THEME.fogNear * fogScale;
  scene.fog.far = THEME.fogFar * fogScale;
}

function placeCarRig(time, dt) {
  carRig.position.set(car.x, 0, car.z);
  carRig.rotation.y = car.heading;
  cockpit.update(car);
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
  while (unsteppedTime >= DT) {
    const surface = surfaceUnder(colliders, car);
    dropIntoPothole(surface.pothole);
    stepCar(car, controls, DT, { isOffRoad: isOffRoad(), isOnMud: surface.isOnMud });
    collide();
    carOnCourse = locate(course, car.x, car.z, carOnCourse.index);
    unsteppedTime -= DT;
  }
  placeCarRig(now / 1000, frameTime);
  updateFog(frameTime);
  rearMirror.render(renderer, scene);
  ps1Screen.render(scene, camera);
}

window.addEventListener('resize', resize);
resize();
renderer.setAnimationLoop(frame);
