// The aim line: dots along the path the throw will take, and a ring where a lob comes down.
import * as THREE from 'three';
import { ITEMS } from './items.js';
import { THEME } from './theme.js';

const DOTS = 60; // enough for a lob at full speed
const SPACING = { roll: 1.1, lob: 0.95, rocket: 1.1 }; // metres between dots
const SKIP = 2.2; // metres: the first dots would sit inside the car
const MARCH = 5; // m/s the dots run along the line

export function createAimView() {
  const material = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95 });
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.15, 10, 8), material, DOTS);
  dots.frustumCulled = false;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false }),
  );
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(0.9, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.22, depthWrite: false }),
  );
  const landing = new THREE.Group();
  landing.add(ring, disc);
  const group = new THREE.Group();
  group.add(dots, landing);
  const matrix = new THREE.Matrix4();
  let time = 0;

  /** Sets dots evenly along the path, however fast the throw goes at each point. */
  function placeDots(path, spacing) {
    let wanted = SKIP + ((time * MARCH) % spacing);
    let walked = 0;
    let used = 0;
    for (let i = 1; i < path.length && used < DOTS; i++) {
      const from = path[i - 1];
      const to = path[i];
      const length = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
      while (walked + length >= wanted && used < DOTS) {
        const share = (wanted - walked) / length;
        const size = 1 - 0.55 * (used / DOTS);
        matrix.makeScale(size, size, size).setPosition(
          from.x + (to.x - from.x) * share, from.y + (to.y - from.y) * share, from.z + (to.z - from.z) * share);
        dots.setMatrixAt(used++, matrix);
        wanted += spacing;
      }
      walked += length;
    }
    dots.count = used;
    dots.instanceMatrix.needsUpdate = true;
  }

  return {
    group,
    hide() { group.visible = false; },
    show(item, path, dt) {
      time += dt;
      group.visible = true;
      const { use, reach, radius } = ITEMS[item];
      for (const part of [dots, ring, disc]) part.material.color.set(THEME.items[item]);
      placeDots(path, SPACING[use]);
      landing.visible = use === 'lob';
      if (!landing.visible) return;
      const end = path.at(-1);
      landing.position.set(end.x, end.y - radius + 0.07, end.z);
      landing.scale.setScalar(reach); // the whole area it will catch
    },
  };
}
