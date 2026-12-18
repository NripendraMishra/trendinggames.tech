// The driver cannot look away: for a moment the eyes are drawn to one thing and the lens closes in on it.
// Camera study: a zoom fixes the eye and feels trapped. Used rarely, or it is a gimmick: at most once in a level.
import * as THREE from 'three';

const LENS = 34; // degrees, vertical: the study's normal lens, down from the driver's wide one
const LAG = 0.22; // seconds, in and out
const SHARE = 0.75; // of the way to it: the road stays in the picture

/** camera: the driver's eyes, a child of the car. Returns { update(target, dt) }, to be called after the head has moved. */
export function createStare(camera) {
  const wide = camera.fov;
  const to = new THREE.Vector3();
  const last = { yaw: 0, pitch: 0 }; // where it was, for the way back
  let strength = 0;

  /** target: a place in the world, or null to let go. */
  function update(target, dt) {
    strength += ((target ? 1 : 0) - strength) * (1 - Math.exp(-dt / LAG));
    if (strength < 0.002 && !target) strength = 0;
    if (target) {
      camera.parent.worldToLocal(to.copy(target)).sub(camera.position);
      last.yaw = Math.atan2(-to.x, -to.z);
      last.pitch = Math.atan2(to.y, Math.hypot(to.x, to.z));
    }
    camera.rotation.y += (last.yaw - camera.rotation.y) * strength * SHARE;
    camera.rotation.x += (last.pitch - camera.rotation.x) * strength * SHARE;
    const fov = wide + (LENS - wide) * strength;
    if (fov === camera.fov) return;
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  return { update };
}
