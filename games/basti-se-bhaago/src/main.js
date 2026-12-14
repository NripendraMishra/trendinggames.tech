// Project setup (core step 1): an empty Three.js scene, a road running into the fog, seen from the driver's seat
// height. The car, PS1 render, levels and the chase are built on top of this in the next sub-steps.
import './style.css';
import * as THREE from 'three';
import { THEME } from './theme.js';

const DRIVER_EYE_HEIGHT = 1.2; // metres, a small car's driver seat

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false }); // PS1 look: no smoothing
const scene = new THREE.Scene();
scene.background = new THREE.Color(THEME.sky);
scene.fog = new THREE.Fog(THEME.fog, THEME.fogNear, THEME.fogFar);

const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 200);
camera.position.set(0, DRIVER_EYE_HEIGHT, 0);

scene.add(new THREE.HemisphereLight(0xffffff, 0x222222, THEME.light));
scene.add(createGround(), createRoad());

function createGround() {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: THEME.ground }));
  ground.rotation.x = -Math.PI / 2;
  return ground;
}

function createRoad() {
  const road = new THREE.Mesh(new THREE.PlaneGeometry(6, 400), new THREE.MeshLambertMaterial({ color: THEME.road }));
  road.rotation.x = -Math.PI / 2;
  road.position.y = 0.01; // just above the ground, so the two never flicker
  return road;
}

function resize() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}

window.addEventListener('resize', resize);
resize();
renderer.setAnimationLoop(() => renderer.render(scene, camera));
