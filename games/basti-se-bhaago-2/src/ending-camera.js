// Where the ending is seen from, shot by shot: in the car's own space, or in that of the figure or the house that the shot is of.
// Camera study: lenses near the normal one; a slow push-in as he understands, so slow that nobody sees the camera move; no shot is fully
// still (breathing, mostly rotation); eased at both ends. Her feet from close to the ground, at her own pace; then eye level: honest, no threat.
// The dead driver's eyes lie on the wheel, and the picture with them: a tilt as far as it goes.
import * as THREE from 'three';

const BREATH = { pitch: 0.0032, yaw: 0.0028, roll: 0.0015 }; // radians

/** placeOnPaper(up, away): see car-papers.js. spaceOf: { naina(), home() }: the figures whose space some shots are in. Returns { camera, place(shot, age, time) }: false = this shot is the driver's own view. */
export function createEndingCamera(placeOnPaper, spaceOf) {
  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 2500);
  const point = (x, y, z) => new THREE.Vector3(x, y, z);
  // from, to: where the camera is. at: what it looks at, first and last. lasts: seconds that the move takes. lens: degrees, vertical. space: none = the car's. roll: radians. goesOn: it is a part of one longer move, with no easing
  const moves = {
    mirror: { from: point(0.33, 1.27, 0), to: point(0.235, 1.315, -0.16), at: [point(0.075, 1.365, -0.42), point(0.07, 1.37, -0.42)], lasts: 5, lens: 40 },
    seat: { from: point(-0.03, 1.4, 0.2), to: point(0.04, 1.34, 0.36), at: [point(0.06, 0.6, 1.05), point(0.1, 0.52, 0.95)], lasts: 6.4, lens: 48 },
    papers: { from: placeOnPaper(0.08, 0.68), to: placeOnPaper(0.012, 0.25), at: [placeOnPaper(0.066, 0), placeOnPaper(0, 0)], lasts: 7.5, lens: 34 },
    asks: { from: point(0.27, 1.16, -0.42), to: point(0.14, 1.14, -0.42), at: [point(-0.42, 1.06, -0.36), point(-0.42, 1.1, -0.36)], lasts: 5.4, lens: 36 },
    backwards: { space: 'home', from: point(1.95, 0.36, 6.5), to: point(1.75, 0.32, 6.8), at: [point(0, 0.26, 6.25), point(0, 0.24, 6.75)], lasts: 4.6, lens: 34 },
    ticket: { space: 'naina', goesOn: true, from: point(0.42, 1.44, 1.75), to: point(0.36, 1.45, 1.62), at: [point(0, 1.32, 0), point(0, 1.33, 0)], lasts: 3.4, lens: 36 },
    chitthi: { space: 'naina', goesOn: true, from: point(0.36, 1.45, 1.62), to: point(0.3, 1.46, 1.5), at: [point(0, 1.33, 0), point(0, 1.35, 0)], lasts: 3.2, lens: 36 },
    photo: { space: 'naina', goesOn: true, from: point(0.3, 1.46, 1.5), to: point(0.22, 1.47, 1.36), at: [point(0, 1.35, 0), point(0, 1.37, 0)], lasts: 3.4, lens: 36 },
    chunri: { space: 'naina', goesOn: true, from: point(0.22, 1.47, 1.36), to: point(0.16, 1.46, 1.5), at: [point(0, 1.37, 0), point(0, 1.32, 0)], lasts: 3.4, lens: 36 },
    payal: { space: 'naina', from: point(0.75, 0.42, 1.25), to: point(0.5, 0.3, 0.95), at: [point(0, 0.16, 0), point(0, 0.12, 0)], lasts: 5.4, lens: 34 },
    radio: { from: point(0.22, 1.02, -0.02), to: point(0.12, 0.92, -0.16), at: [point(-0.02, 0.765, -0.43), point(-0.02, 0.764, -0.43)], lasts: 6, lens: 36 },
    behind: { from: point(0.3, 1.285, -0.05), to: point(0.2, 1.33, -0.2), at: [point(0.075, 1.365, -0.42), point(0.07, 1.37, -0.42)], lasts: 2.6, lens: 36 },
    dead: { from: point(0.34, 1.08, -0.16), to: point(0.32, 1.05, -0.17), at: [point(-0.42, 1.1, -0.44), point(-0.42, 1.12, -0.42)], lasts: 4.2, lens: 50, roll: -1.15 },
    feet: { space: 'naina', from: point(-1.75, 0.3, 0.1), to: point(-1.35, 0.26, 0.35), at: [point(0, 0.24, 0.3), point(0, 0.2, 0.2)], lasts: 3.2, lens: 34 },
    door: { space: 'home', from: point(1.5, 1.5, 7.2), to: point(0.85, 1.5, 4.6), at: [point(0.1, 1.25, 1.4), point(0.06, 1.35, 1)], lasts: 7.6, lens: 36 },
  };
  const target = new THREE.Vector3();
  const turn = new THREE.Matrix4();

  function intoCar(spot, space) {
    space.updateWorldMatrix(true, false);
    camera.parent.worldToLocal(space.localToWorld(spot));
  }

  function place(shot, age, time) {
    const move = moves[shot];
    if (!move) return false;
    const t = move.goesOn ? age / move.lasts : THREE.MathUtils.smootherstep(age, -move.lasts * 0.12, move.lasts); // already moving at the cut
    camera.position.lerpVectors(move.from, move.to, t);
    target.lerpVectors(...move.at, t);
    if (move.space) for (const spot of [camera.position, target]) intoCar(spot, spaceOf[move.space]());
    camera.quaternion.setFromRotationMatrix(turn.lookAt(camera.position, target, camera.up));
    camera.rotateX(Math.sin(time * 1.45) * BREATH.pitch);
    camera.rotateY(Math.sin(time * 1.07 + 1.3) * BREATH.yaw);
    camera.rotateZ(Math.sin(time * 0.8 + 2) * BREATH.roll + (move.roll ?? 0));
    if (camera.fov !== move.lens) {
      camera.fov = move.lens;
      camera.updateProjectionMatrix();
    }
    return true;
  }
  return { camera, place };
}
