import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Joins a group's meshes into one per material, so a model of many small parts costs few draw calls. */
export function mergeMeshes(group) {
  const partsOf = new Map(); // material → its shapes, placed as they stand in the group
  for (const mesh of group.children) {
    mesh.updateMatrix();
    const shape = (mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()).applyMatrix4(mesh.matrix);
    partsOf.set(mesh.material, [...(partsOf.get(mesh.material) ?? []), shape]);
  }
  const merged = new THREE.Group();
  for (const [material, shapes] of partsOf) merged.add(new THREE.Mesh(mergeGeometries(shapes), material));
  return merged;
}
