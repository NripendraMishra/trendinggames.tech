// The balls of paint in the air.
import * as THREE from 'three';
import { createBlobs } from './blobs.js';

const MOST = 120; // at the same time
const BALL = { radius: 0.11, stretch: 2.6 };
const FORWARD = new THREE.Vector3(0, 0, 1);

export function createPaintballView() {
  const balls = createBlobs(MOST);
  const stand = new THREE.Object3D();
  const way = new THREE.Vector3();
  stand.scale.set(BALL.radius, BALL.radius, BALL.radius * BALL.stretch);
  return {
    group: balls.mesh,
    /** rest: metres each ball still has to go until the simulation's newest step. */
    show(flying, rest) {
      const shown = flying.slice(0, MOST);
      shown.forEach(({ x, y, z, direction, colour, flown }, i) => {
        const back = Math.min(rest, flown);
        stand.position.set(x - direction.x * back, y - direction.y * back, z - direction.z * back);
        stand.quaternion.setFromUnitVectors(FORWARD, way.copy(direction));
        balls.put(i, stand, colour);
      });
      balls.finish(shown.length);
    },
  };
}
