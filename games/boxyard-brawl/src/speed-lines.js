// Streaks of air rushing past the edges of the view near top speed. They hang on the camera, not in the yard.
import * as THREE from 'three';

const COUNT = 34;
const TUNNEL = { near: 1.6, far: 3.4, depth: 16, rush: 34 }; // metres from the middle of the view, metres, m/s

export function createSpeedLines() {
  const material = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false });
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.012, 1.6), material, COUNT);
  mesh.frustumCulled = false;
  const lines = Array.from({ length: COUNT }, (_, i) => {
    const angle = i * 2.4; // the golden angle: evenly spread, no pattern to see
    const reach = TUNNEL.near + (TUNNEL.far - TUNNEL.near) * ((i * 0.618) % 1);
    return { x: Math.cos(angle) * reach * 1.5, y: Math.sin(angle) * reach, z: -TUNNEL.depth * ((i * 0.37) % 1) };
  });
  const matrix = new THREE.Matrix4();

  return {
    mesh,
    /** strength 0..1: how strongly the air shows. */
    step(strength, dt) {
      material.opacity += (strength * 0.5 - material.opacity) * (1 - Math.exp(-6 * dt));
      mesh.visible = material.opacity > 0.01;
      if (!mesh.visible) return;
      lines.forEach((line, i) => {
        line.z += TUNNEL.rush * dt;
        if (line.z > 0) line.z -= TUNNEL.depth;
        mesh.setMatrixAt(i, matrix.makeTranslation(line.x, line.y, line.z));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
