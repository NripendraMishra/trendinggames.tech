// What is right before the thief's eyes, their hands or a face: a scene of its own, drawn after the house and over it, or it would
// stick in every wall one stands at. In it the eyes are at 0, 0, 0 and look towards -z.
import { PerspectiveCamera } from 'three';

/** Returns { eye, draw(renderer, camera) }; draw gives the eye the view of the camera in the house. */
export function createOverlay(scene) {
  const eye = new PerspectiveCamera(60, 1, 0.02, 5);

  function draw(renderer, camera) {
    eye.fov = camera.fov;
    eye.aspect = camera.aspect;
    eye.updateProjectionMatrix();
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(scene, eye);
    renderer.autoClear = true;
  }

  return { eye, draw };
}
