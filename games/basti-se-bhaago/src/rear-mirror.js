// The rear-view mirror: a second camera looks back from the mirror into a tiny low-res image, shown flipped
// (a mirror reverses left and right) on a small panel at the top of the windscreen. This is where the chudail
// will be seen coming. The camera skips the INTERIOR_LAYER, so it sees the road, not the inside of the car.
import * as THREE from 'three';
import { THEME } from './theme.js';
import { makePs1 } from './ps1-material.js';
import { INTERIOR_LAYER } from './cockpit.js';

const IMAGE_WIDTH = 120; // pixels: coarser than the main picture, a small dirty mirror
const IMAGE_HEIGHT = 40;
const PANEL_WIDTH = 0.26; // metres
// in the car's space, top of the windscreen; a little right of the middle so the whole mirror stays on a 16:9 screen
const MIRROR_POSITION = [0.14, 1.42, -0.6];

/** Returns { mesh, camera, render(renderer, scene) }: add mesh and camera to the car's rig. */
export function createRearMirror(snapResolution) {
  const target = new THREE.WebGLRenderTarget(IMAGE_WIDTH, IMAGE_HEIGHT, {
    type: THREE.HalfFloatType,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  });
  target.texture.repeat.x = -1; // the flip
  target.texture.offset.x = 1;

  const camera = new THREE.PerspectiveCamera(22, IMAGE_WIDTH / IMAGE_HEIGHT, 0.5, 200);
  camera.position.set(...MIRROR_POSITION);
  camera.rotation.set(-0.08, Math.PI, 0, 'YXZ'); // turn round first, then tip down: mostly road, little sky
  camera.layers.set(0);

  const material = makePs1(new THREE.MeshBasicMaterial({ map: target.texture, fog: false }), snapResolution);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(PANEL_WIDTH, PANEL_WIDTH * (IMAGE_HEIGHT / IMAGE_WIDTH)), material);
  mesh.position.set(...MIRROR_POSITION);
  // turned towards the driver (0.21 m to the right, 0.22 m lower): the driver sees it nearly face-on
  mesh.rotation.set(0.25, 0.3, 0, 'YXZ');
  // a dark frame round the glass: without it the mirror's sky melts into the real sky and the edges vanish
  const panelHeight = (PANEL_WIDTH * IMAGE_HEIGHT) / IMAGE_WIDTH;
  const frame = new THREE.Mesh(
    new THREE.PlaneGeometry(PANEL_WIDTH + 0.025, panelHeight + 0.025),
    makePs1(new THREE.MeshLambertMaterial({ color: THEME.trim }), snapResolution),
  );
  frame.position.z = -0.005; // just behind the glass
  mesh.add(frame);
  mesh.traverse((object) => object.layers.set(INTERIOR_LAYER));

  function render(renderer, scene) {
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
  }

  return { mesh, camera, render };
}
