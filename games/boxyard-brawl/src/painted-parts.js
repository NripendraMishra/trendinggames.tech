// Simple painted shapes that join into one mesh: scenery made of many parts, drawn in one go.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Gives a whole shape one colour, kept in its corners. */
export function paint(geometry, colour) {
  const { r, g, b } = new THREE.Color(colour);
  const colours = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < colours.length; i += 3) colours.set([r, g, b], i);
  return geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
}

/** A box of size [x, y, z] with its middle at [x, y, z]. */
export const paintedBox = (size, middle, colour) => paint(new THREE.BoxGeometry(...size).translate(...middle), colour);

/** A square bar from one spot to another. */
export function paintedBar(from, to, thickness, colour) {
  const start = new THREE.Vector3(...from);
  const along = new THREE.Vector3(...to).sub(start);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.clone().normalize());
  const middle = along.clone().multiplyScalar(0.5).add(start);
  return paint(new THREE.BoxGeometry(thickness, along.length(), thickness).applyQuaternion(turn).translate(...middle), colour);
}

export const joinPainted = (parts) => new THREE.Mesh(mergeGeometries(parts), new THREE.MeshLambertMaterial({ vertexColors: true }));
