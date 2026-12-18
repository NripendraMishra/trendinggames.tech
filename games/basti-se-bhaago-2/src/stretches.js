// The world in pieces along the road: only the pieces near the car are drawn, and the farther ones in less detail.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const STRETCH = 30; // metres of road
// how far off a stretch is still drawn, and how near it must be for its full detail (metres)
export const WINDSCREEN_VIEW = { seen: 230, detailed: 60 }; // beyond, the night haze has nearly swallowed everything
export const MIRROR_VIEW = { seen: 130, detailed: 35 }; // a small picture: less will do

/** Returns { group, add, join, update }. */
export function createStretches(road) {
  const group = new THREE.Group();
  const stretches = new Map();

  function stretchAt(s) {
    const number = Math.floor(s / STRETCH);
    if (!stretches.has(number)) {
      const stretch = { always: new THREE.Group(), near: new THREE.Group(), far: new THREE.Group(), middle: road.at((number + 0.5) * STRETCH) };
      stretches.set(number, stretch);
      group.add(stretch.always, stretch.near, stretch.far);
    }
    return stretches.get(number);
  }

  /** shown: 'always', or only while the stretch is 'near' or 'far'. */
  const add = (s, object, shown = 'always') => stretchAt(s)[shown].add(object);

  /** Call once, when everything is in place: in each stretch, plain meshes of one material become one mesh. */
  function join() {
    for (const { always, far } of stretches.values()) [always, far].forEach(joinMeshes);
  }

  function update(position, view) {
    for (const { always, near, far, middle } of stretches.values()) {
      const distance = Math.hypot(middle.x - position.x, middle.z - position.z);
      always.visible = distance < view.seen;
      near.visible = distance < view.detailed;
      far.visible = always.visible && !near.visible;
    }
  }

  return { group, add, join, update };
}

function joinMeshes(group) {
  group.updateMatrixWorld(true);
  const meshes = [];
  group.traverse((part) => part.isMesh && !part.isInstancedMesh && meshes.push(part));
  // geometries can only be joined when they hold the same kinds of data
  const kindOf = ({ material, geometry, castShadow }) => [material.uuid, castShadow, !!geometry.index, ...Object.keys(geometry.attributes).sort()].join();
  for (const alike of Map.groupBy(meshes, kindOf).values()) {
    if (alike.length < 2) continue;
    const geometry = mergeGeometries(alike.map((mesh) => mesh.geometry.clone().applyMatrix4(mesh.matrixWorld)));
    const joined = new THREE.Mesh(geometry, alike[0].material);
    Object.assign(joined, { castShadow: alike[0].castShadow, receiveShadow: true });
    alike.forEach((mesh) => mesh.removeFromParent());
    group.add(joined);
  }
}
