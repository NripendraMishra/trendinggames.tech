// Core steps 1-4: a Three.js scene in the PS1 look, a long straight test road, and the car driven from the
// driver's seat with the keyboard: bonnet, dashboard, wheel, speedometer and a rear mirror. Levels and the chase
// are built on top of this next.
import './style.css';
import * as THREE from 'three';
import { THEME } from './theme.js';
import { createPs1Screen } from './ps1-screen.js';
import { makePs1 } from './ps1-material.js';
import { createPixelTexture } from './textures.js';
import { createCar, stepCar } from './car.js';
import { readControls } from './input.js';
import { createCockpit, INTERIOR_LAYER } from './cockpit.js';
import { createRearMirror } from './rear-mirror.js';
import { createDriverHead } from './driver-head.js';

const DT = 1 / 60; // fixed simulation step: the same drive on every screen's frame rate
const TEST_ROAD_LENGTH = 2000; // metres; the 6 levels replace this test road in step 5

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
scene.add(createGround(), createRoad(), createRoadsidePosts());

const car = createCar(0, TEST_ROAD_LENGTH / 2 - 10);
const carRig = new THREE.Group(); // the car's own space: follows the car, holds the cockpit, mirror and head
const cockpit = createCockpit(ps1Screen.resolution);
const rearMirror = createRearMirror(ps1Screen.resolution);
const updateHead = createDriverHead(camera);
carRig.add(cockpit.group, rearMirror.mesh, rearMirror.camera, camera);
scene.add(carRig);

// Big planes are cut into many tiles: with affine textures one huge polygon would bend its texture far too much.
function createGround() {
  const texture = createPixelTexture(THEME.ground, 0.25, 11);
  texture.repeat.set(100, TEST_ROAD_LENGTH / 4);
  return createFlat(new THREE.PlaneGeometry(400, TEST_ROAD_LENGTH, 80, TEST_ROAD_LENGTH / 5), texture, 0);
}

function createRoad() {
  const texture = createPixelTexture(THEME.road, 0.3, 23);
  texture.repeat.set(2, TEST_ROAD_LENGTH / 3);
  const tiles = TEST_ROAD_LENGTH / 4;
  return createFlat(new THREE.PlaneGeometry(6, TEST_ROAD_LENGTH, 2, tiles), texture, 0.01); // above the ground: no flicker
}

function createFlat(geometry, texture, height) {
  const material = makePs1(new THREE.MeshLambertMaterial({ map: texture }), ps1Screen.resolution);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = height;
  return mesh;
}

/** Placeholder posts every 20 m on both sides, to feel the speed and steering until the levels have real props. */
function createRoadsidePosts() {
  const material = makePs1(new THREE.MeshLambertMaterial({ color: '#d8d0b8' }), ps1Screen.resolution);
  const geometry = new THREE.BoxGeometry(0.2, 1, 0.2);
  const count = TEST_ROAD_LENGTH / 20;
  const posts = new THREE.InstancedMesh(geometry, material, count * 2);
  const place = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const z = TEST_ROAD_LENGTH / 2 - i * 20;
    posts.setMatrixAt(i * 2, place.makeTranslation(-4, 0.5, z));
    posts.setMatrixAt(i * 2 + 1, place.makeTranslation(4, 0.5, z));
  }
  return posts;
}

function placeCarRig(time, dt) {
  carRig.position.set(car.x, 0, car.z);
  carRig.rotation.y = car.heading;
  cockpit.update(car);
  updateHead(car, time, dt);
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
    stepCar(car, controls, DT);
    unsteppedTime -= DT;
  }
  placeCarRig(now / 1000, frameTime);
  rearMirror.render(renderer, scene);
  ps1Screen.render(scene, camera);
}

window.addEventListener('resize', resize);
resize();
renderer.setAnimationLoop(frame);
