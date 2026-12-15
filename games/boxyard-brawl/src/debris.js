// Big loose parts thrown off a wreck: they tumble, bounce on the ground and shrink away. One draw call a kind.
import * as THREE from 'three';

const GRAVITY = 20;
const BOUNCE = 0.5;
const SHRINKS_FOR = 0.4; // seconds at the end of its life

export function createDebris({ geometry, material, count, radius }) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  const parts = Array.from({ length: count }, () => ({ left: 0, position: new THREE.Vector3(), speed: new THREE.Vector3(), turn: new THREE.Euler(), spin: 0, floor: 0 }));
  const matrix = new THREE.Matrix4();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const tint = new THREE.Color();
  let next = 0;
  parts.forEach((_, i) => {
    mesh.setMatrixAt(i, matrix.makeScale(0, 0, 0));
    mesh.setColorAt(i, tint.set('#ffffff'));
  });

  function move(part, dt) {
    part.speed.y -= GRAVITY * dt;
    part.position.addScaledVector(part.speed, dt);
    part.turn.x += part.spin * dt;
    part.turn.z += part.spin * 0.6 * dt;
    if (part.position.y > part.floor + radius || part.speed.y > 0) return;
    part.position.y = part.floor + radius;
    part.speed.set(part.speed.x * 0.7, -part.speed.y * BOUNCE, part.speed.z * 0.7);
    part.spin *= 0.7;
  }

  return {
    mesh,
    /** part: { x, y, z, vx, vy, vz, life, colour }; y is the ground it bounces on. */
    toss({ x, y, z, vx, vy, vz, life, colour }) {
      const part = parts[next];
      part.position.set(x, y + 0.6, z);
      part.speed.set(vx, vy, vz);
      part.turn.set(Math.random() * 6, Math.random() * 6, 0);
      part.spin = 6 + Math.random() * 10;
      part.floor = y;
      part.left = life;
      mesh.setColorAt(next, tint.set(colour));
      mesh.instanceColor.needsUpdate = true;
      next = (next + 1) % count;
    },
    step(dt) {
      parts.forEach((part, i) => {
        if (part.left <= 0) return;
        part.left -= dt;
        move(part, dt);
        scale.setScalar(Math.max(0, Math.min(1, part.left / SHRINKS_FOR)));
        mesh.setMatrixAt(i, matrix.compose(part.position, rotation.setFromEuler(part.turn), scale));
        mesh.instanceMatrix.needsUpdate = true;
      });
    },
  };
}
