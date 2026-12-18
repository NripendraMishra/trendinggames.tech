// Blood running over the dead driver's eyes: a pane before the ending's camera. It runs straight down, however the head lies.
import * as THREE from 'three';
import { trickle } from './glass.js';
import { createRandom } from './random.js';

const PANE = { away: 0.12, size: 0.34 }; // metres: larger than the picture, so that it may be turned
const PIXELS = 1024;
const RUNS = { share: 0.5, lasts: 3.4 }; // of the pane's height, seconds
const STREAKS = 26;

/** Returns { update(age or null) }. age: seconds into the shot that shows it. */
export function createBloodInEyes(camera) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PIXELS;
  const draw = canvas.getContext('2d');
  const random = createRandom(53);
  for (let i = 0; i < STREAKS; i++) trickle(draw, random, PIXELS * random(), -10, PIXELS * (0.12 + 0.42 * random() ** 1.6), 5 + random() * 13);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(PANE.size, PANE.size), new THREE.MeshBasicMaterial({ map, color: '#ff9a90', transparent: true, depthTest: false, depthWrite: false, fog: false }));
  pane.renderOrder = 60;
  pane.visible = false;
  camera.add(pane);
  const up = new THREE.Vector3();

  function update(age) {
    pane.visible = age !== null;
    if (!pane.visible) return;
    up.setFromMatrixColumn(camera.matrixWorldInverse, 1); // the world's up, as the camera sees it
    const lean = Math.atan2(-up.x, up.y);
    const still = RUNS.share * (1 - THREE.MathUtils.smoothstep(age, -0.6, RUNS.lasts)) * PANE.size;
    pane.rotation.z = lean;
    pane.position.set(-Math.sin(lean) * still, Math.cos(lean) * still, -PANE.away);
  }
  return { update };
}
