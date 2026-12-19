// Many small round blobs of paint in the teams' colours, drawn in one go.
import * as THREE from 'three';
import { THEME } from './theme.js';

const COLOURS = THEME.team.map((colour) => new THREE.Color(colour));

/** { mesh, most, put(i, stand, colour), finish(count) }; stand: a THREE.Object3D with the blob's place and size. */
export function createBlobs(most) {
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial(), most);
  mesh.frustumCulled = false; // they are all over the yard
  mesh.setColorAt(0, COLOURS[0]); // makes room for the colours before the first frame
  mesh.count = 0;
  return {
    mesh,
    most,
    put(i, stand, colour) {
      stand.updateMatrix();
      mesh.setMatrixAt(i, stand.matrix);
      mesh.setColorAt(i, COLOURS[colour]);
    },
    finish(count) {
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    },
  };
}
