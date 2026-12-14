// The rear-view mirror: a second camera looks back from the mirror into a tiny low-res image, shown flipped
// (a mirror reverses left and right) on a small panel at the top of the windscreen. This is where the chudail
// is seen coming. The camera skips the INTERIOR_LAYER, so it sees the road, not the inside of the car.
// Camera study (~/.claude/camera_research.md): a long lens compresses a far figure so it looks closer and closing
// in; the mirror's narrow view makes her bigger in it. As she comes near, the glass flickers with static.
import * as THREE from 'three';
import { THEME } from './theme.js';
import { makePs1 } from './ps1-material.js';
import { INTERIOR_LAYER } from './cockpit.js';

// pixels: coarser than the main picture, a dirty mirror; 40 lines were too few, she was 2-3 pixels in the fog
const IMAGE_WIDTH = 160;
const IMAGE_HEIGHT = 64;
const PANEL_WIDTH = 0.3; // metres
const LENS = 16; // degrees, vertical: ~39 across; she is ~16 pixels tall at 30 m
const NOISE_WIDTH = 48; // pixels of the static laid over the glass
const NOISE_HEIGHT = 18;
// in the car's space, top of the windscreen; a little right of the middle so the whole mirror stays on a 16:9 screen
const MIRROR_POSITION = [0.14, 1.42, -0.6];

/** Returns { mesh, camera, render(renderer, scene), setStatic(amount 0-1) }: add mesh and camera to the car's rig. */
export function createRearMirror(snapResolution) {
  const target = new THREE.WebGLRenderTarget(IMAGE_WIDTH, IMAGE_HEIGHT, {
    type: THREE.HalfFloatType,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  });
  target.texture.repeat.x = -1; // the flip
  target.texture.offset.x = 1;

  const camera = new THREE.PerspectiveCamera(LENS, IMAGE_WIDTH / IMAGE_HEIGHT, 0.5, 200);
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
  const noise = new THREE.DataTexture(new Uint8Array(NOISE_WIDTH * NOISE_HEIGHT * 4), NOISE_WIDTH, NOISE_HEIGHT);
  const staticGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(PANEL_WIDTH, panelHeight),
    new THREE.MeshBasicMaterial({ map: noise, transparent: true, opacity: 0, fog: false, depthWrite: false }),
  );
  staticGlass.position.z = 0.002; // just in front of the glass
  mesh.add(staticGlass);
  mesh.traverse((object) => object.layers.set(INTERIOR_LAYER));

  function render(renderer, scene) {
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
  }

  // amount: 0 = a clear mirror, 1 = full static. The glass also dims and flickers.
  function setStatic(amount) {
    staticGlass.visible = amount > 0;
    material.color.setScalar(1 - amount * Math.random() * 0.7);
    if (amount === 0) return;
    // squared: the dark mirror is brightened on the way to the screen (linear to sRGB), so even a faint layer of
    // static shows; light static far off, thick only when she has the car
    staticGlass.material.opacity = 0.5 * amount ** 2;
    const pixels = noise.image.data;
    for (let i = 0; i < pixels.length; i += 4) {
      pixels[i] = pixels[i + 1] = pixels[i + 2] = Math.random() * 255;
      pixels[i + 3] = 255;
    }
    noise.needsUpdate = true;
  }

  return { mesh, camera, render, setStatic };
}
