// Dark tyre marks left on the ground: one long-lived mesh of short strips, the oldest making way for the newest.
import * as THREE from 'three';

const STRIPS = 700;
const HALF_WIDTH = 0.17;
const SHORTEST = 0.25; // metres between strips
const LONGEST = 2.5; // further than this the car was moved, not driven: start a new mark
const LIFT = 0.03; // metres above the ground

export function createSkidMarks(wheelCount) {
  const positions = new Float32Array(STRIPS * 12);
  const indices = Array.from({ length: STRIPS }, (_, i) => [0, 1, 2, 2, 1, 3].map((corner) => i * 4 + corner)).flat();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    color: '#2a2d3d', transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2,
  }));
  mesh.frustumCulled = false;
  const ends = Array(wheelCount).fill(null); // where each wheel's mark has got to
  let next = 0;

  return {
    mesh,
    /** Wheel number i is sliding at this spot. */
    extend(i, { x, y, z }) {
      const end = ends[i];
      if (!end) {
        ends[i] = { x, y, z };
        return;
      }
      const dx = x - end.x;
      const dz = z - end.z;
      const distance = Math.hypot(dx, dz);
      if (distance < SHORTEST) return;
      if (distance < LONGEST) {
        const sideX = (-dz / distance) * HALF_WIDTH;
        const sideZ = (dx / distance) * HALF_WIDTH;
        positions.set([
          end.x + sideX, end.y + LIFT, end.z + sideZ, end.x - sideX, end.y + LIFT, end.z - sideZ,
          x + sideX, y + LIFT, z + sideZ, x - sideX, y + LIFT, z - sideZ,
        ], next * 12);
        geometry.attributes.position.needsUpdate = true;
        next = (next + 1) % STRIPS;
      }
      ends[i] = { x, y, z };
    },
    /** Wheel number i grips again: its next mark starts fresh. */
    lift(i) { ends[i] = null; },
  };
}
