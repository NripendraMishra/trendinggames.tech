// Draws the spare batteries (battery.js) at the road's edge: a black car battery with a glowing green band, which
// goes when the car takes it.
import * as THREE from 'three';
import { makePs1 } from './ps1-material.js';

const BODY = [0.4, 0.26, 0.28]; // metres: about a real car battery
const BODY_COLOUR = '#1a1a1c';
const TERMINAL_COLOUR = '#b08030';
// green and unfogged: with the lights dead the driver must still find the next one in the dark
const GLOW_COLOUR = '#40ff70';

/** Returns { group, update() }: add group to the scene, call update every frame. */
export function createBatteryView(battery, snapResolution) {
  const body = makePs1(new THREE.MeshLambertMaterial({ color: BODY_COLOUR }), snapResolution);
  const terminal = makePs1(new THREE.MeshLambertMaterial({ color: TERMINAL_COLOUR }), snapResolution);
  const glow = makePs1(new THREE.MeshBasicMaterial({ color: GLOW_COLOUR, fog: false }), snapResolution);
  const group = new THREE.Group();
  const meshes = battery.pickups.map((pickup) => {
    const spare = new THREE.Group();
    spare.add(box(BODY, [0, BODY[1] / 2, 0], body));
    // a band round all four sides: a glow only on the lid is edge-on to the driver and lost in the low resolution
    spare.add(box([BODY[0] + 0.01, 0.07, BODY[2] + 0.01], [0, BODY[1] * 0.65, 0], glow));
    for (const x of [-0.13, 0.13]) spare.add(box([0.04, 0.05, 0.04], [x, BODY[1] + 0.025, 0.09], terminal));
    spare.position.set(pickup.x, 0, pickup.z);
    spare.rotation.y = Math.random() * Math.PI; // dropped, not placed
    group.add(spare);
    return spare;
  });

  function update() {
    battery.pickups.forEach((pickup, i) => (meshes[i].visible = !pickup.isTaken));
  }

  return { group, update };
}

function box(size, position, material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  return mesh;
}
