// The medicine packs: a green first-aid case that turns over a ring on the floor. The ring stays while a pack is gone.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paintedBox } from './painted-parts.js';
import { THEME } from './theme.js';

const FLOAT = { height: 0.95, swing: 0.1, rate: 2.4, turn: 1.6 }; // metres; radians per second
const GROW = 7; // per second: a new pack pops up

function caseShape() {
  const { box, cross, trim } = THEME.medicine;
  const parts = [
    paintedBox([0.9, 0.66, 0.36], [0, 0, 0], box),
    paintedBox([0.94, 0.08, 0.4], [0, 0.33, 0], trim),
    paintedBox([0.94, 0.08, 0.4], [0, -0.33, 0], trim),
    paintedBox([0.36, 0.07, 0.1], [0, 0.45, 0], trim),
  ];
  for (const z of [-0.19, 0.19]) parts.push(paintedBox([0.44, 0.15, 0.03], [0, 0, z], cross), paintedBox([0.15, 0.44, 0.03], [0, 0, z], cross));
  return mergeGeometries(parts);
}

function createInstances(shape, material, count) {
  const mesh = new THREE.InstancedMesh(shape, material, count);
  mesh.frustumCulled = false; // they are all over the yard
  return mesh;
}

/** places: [{ x, y, z }], in the order of the simulation's packs. */
export function createMedicineView(places) {
  const packs = createInstances(caseShape(), new THREE.MeshLambertMaterial({ vertexColors: true }), places.length);
  packs.castShadow = true;
  const ringShape = new THREE.RingGeometry(0.62, 0.8, 32).rotateX(-Math.PI / 2);
  const rings = createInstances(ringShape, new THREE.MeshBasicMaterial({ color: THEME.medicine.box }), places.length);
  const stand = new THREE.Object3D();
  places.forEach(({ x, y, z }, i) => {
    stand.position.set(x, y + 0.06, z); // clear of the tunnels' painted floor
    stand.updateMatrix();
    rings.setMatrixAt(i, stand.matrix);
  });
  const sizes = places.map(() => 1);
  const group = new THREE.Group();
  group.add(packs, rings);
  let time = 0;
  return {
    group,
    show(medicines, dt) {
      time += dt;
      medicines.forEach(({ x, y, z, wait }, i) => {
        sizes[i] = wait > 0 ? 0 : sizes[i] + (1 - sizes[i]) * (1 - Math.exp(-GROW * dt));
        stand.position.set(x, y + FLOAT.height + Math.sin(time * FLOAT.rate + i) * FLOAT.swing, z);
        stand.rotation.y = time * FLOAT.turn + i;
        stand.scale.setScalar(sizes[i]);
        stand.updateMatrix();
        packs.setMatrixAt(i, stand.matrix);
      });
      packs.instanceMatrix.needsUpdate = true;
    },
  };
}
