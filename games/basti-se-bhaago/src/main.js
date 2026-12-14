// Core steps 1-2: a Three.js scene in the PS1 look, a road running into the fog, seen from the driver's seat
// height. The car, levels and the chase are built on top of this in the next sub-steps.
import './style.css';
import * as THREE from 'three';
import { THEME } from './theme.js';
import { createPs1Screen } from './ps1-screen.js';
import { makePs1 } from './ps1-material.js';
import { createPixelTexture } from './textures.js';

const DRIVER_EYE_HEIGHT = 1.2; // metres, a small car's driver seat

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false }); // PS1 look: no smoothing
const ps1Screen = createPs1Screen(renderer);
const scene = new THREE.Scene();
scene.background = new THREE.Color(THEME.sky);
scene.fog = new THREE.Fog(THEME.fog, THEME.fogNear, THEME.fogFar);

const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 200);
camera.position.set(0, DRIVER_EYE_HEIGHT, 0);

scene.add(new THREE.HemisphereLight(0xffffff, 0x222222, THEME.light));
scene.add(createGround(), createRoad());

// Big planes are cut into many tiles: with affine textures one huge polygon would bend its texture far too much.
function createGround() {
  const texture = createPixelTexture(THEME.ground, 0.25, 11);
  texture.repeat.set(100, 100);
  return createFlat(new THREE.PlaneGeometry(400, 400, 80, 80), texture, 0);
}

function createRoad() {
  const texture = createPixelTexture(THEME.road, 0.3, 23);
  texture.repeat.set(2, 130);
  return createFlat(new THREE.PlaneGeometry(6, 400, 2, 130), texture, 0.01); // just above the ground: no flicker
}

function createFlat(geometry, texture, height) {
  const material = makePs1(new THREE.MeshLambertMaterial({ map: texture }), ps1Screen.resolution);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = height;
  return mesh;
}

function resize() {
  ps1Screen.resize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}

window.addEventListener('resize', resize);
resize();
renderer.setAnimationLoop(() => ps1Screen.render(scene, camera));
