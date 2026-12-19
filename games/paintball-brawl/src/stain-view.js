// The stains that paint leaves on the yard. The newest replace the oldest, so a long fight never gets slow.
import * as THREE from 'three';
import { canvasTexture } from './canvas-texture.js';
import { THEME } from './theme.js';

const MOST = 700;
const LIFT = { least: 0.012, each: 0.0004, steps: 40 }; // metres off the surface; a little different, or two would flicker
const COLOURS = THEME.team.map((colour) => new THREE.Color(colour));
const FACING = new THREE.Vector3(0, 0, 1);

/** A blot with arms and a few drops around it. */
const blotTexture = () => canvasTexture(256, (ctx, size) => {
  const middle = size / 2;
  const dot = (angle, away, radius) => {
    ctx.beginPath();
    ctx.arc(middle + Math.cos(angle) * away, middle + Math.sin(angle) * away, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  ctx.fillStyle = '#ffffff';
  dot(0, 0, size * 0.27);
  for (let i = 0; i < 11; i++) {
    const angle = i * 0.571 + Math.sin(i * 7.3) * 0.2;
    const reach = size * (0.3 + 0.12 * Math.abs(Math.sin(i * 4.1)));
    for (let step = 0; step < 6; step++) dot(angle, (reach * (step + 3)) / 8, size * (0.075 - step * 0.007));
    if (i % 3 === 0) dot(angle + 0.25, size * 0.44, size * 0.03);
  }
});

export function createStainView() {
  const material = new THREE.MeshLambertMaterial({ map: blotTexture(), transparent: true, depthWrite: false });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), material, MOST);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.setColorAt(0, COLOURS[0]); // makes room for the colours before the first frame
  mesh.count = 0;
  const stand = new THREE.Object3D();
  const away = new THREE.Vector3();
  let next = 0;
  return {
    mesh,
    /** surface: from findSurface in collisions.js. */
    add({ x, y, z, normal, radius }, colour) {
      const lift = LIFT.least + (next % LIFT.steps) * LIFT.each;
      away.copy(normal);
      stand.position.set(x, y, z).addScaledVector(away, lift);
      stand.quaternion.setFromUnitVectors(FACING, away);
      stand.rotateZ(Math.random() * Math.PI * 2);
      stand.scale.setScalar(radius);
      stand.updateMatrix();
      mesh.setMatrixAt(next, stand.matrix);
      mesh.setColorAt(next, COLOURS[colour]);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      mesh.count = Math.max(mesh.count, next + 1);
      next = (next + 1) % MOST;
    },
    clear() {
      mesh.count = 0;
      next = 0;
    },
  };
}
