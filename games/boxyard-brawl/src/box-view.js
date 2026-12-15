// The power-up boxes: a see-through cube in the item's colour with the item turning inside, over a glowing ring.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createItemModel } from './item-models.js';
import { THEME } from './theme.js';

const FLOAT = { height: 1.25, reach: 0.14, speed: 2.4 };
const GROWS_FOR = 0.35; // seconds a box takes to pop back

const cubeShape = new RoundedBoxGeometry(1.5, 1.5, 1.5, 3, 0.24);
const ringShape = new THREE.RingGeometry(0.95, 1.25, 28).rotateX(-Math.PI / 2);

function createBox(box) {
  const colour = THEME.items[box.item];
  const cube = new THREE.Mesh(cubeShape, new THREE.MeshStandardMaterial({
    color: colour, emissive: colour, emissiveIntensity: 0.35, transparent: true, opacity: 0.42, roughness: 0.15, depthWrite: false,
  }));
  const ring = new THREE.Mesh(ringShape, new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.85 }));
  ring.position.y = 0.05;
  const floating = new THREE.Group();
  floating.add(createItemModel(box.item), cube);
  const group = new THREE.Group();
  group.add(ring, floating);
  group.position.set(box.x, box.y, box.z);
  return { group, floating, ring };
}

export function createBoxView(boxes) {
  const views = boxes.map(createBox);
  const group = new THREE.Group();
  group.add(...views.map((view) => view.group));
  const sizes = boxes.map(() => 1);
  let time = 0;
  return {
    group,
    step(dt) {
      time += dt;
      views.forEach(({ floating, ring }, i) => {
        sizes[i] = boxes[i].waits > 0 ? 0 : Math.min(1, sizes[i] + dt / GROWS_FOR);
        floating.visible = sizes[i] > 0;
        floating.scale.setScalar(Math.max(0.01, sizes[i]));
        floating.position.y = FLOAT.height + Math.sin(time * FLOAT.speed + i) * FLOAT.reach;
        floating.rotation.y = time * 1.5 + i;
        ring.scale.setScalar(sizes[i] > 0 ? 1 + Math.sin(time * 4 + i) * 0.06 : 0.5); // small while it waits: coming back here
      });
    },
  };
}
