// A fixed pool of small solid bits in one draw call: smoke puffs, sparks, dust. Solid and shrinking rather than
// see-through, which suits the toy look and costs little.
import * as THREE from 'three';

/** gravity: m/s² down (negative floats up). drag: share of speed lost per second. */
export function createParticles({ geometry, material, count, gravity = 0, drag = 0 }) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false; // the bits are spread all over the yard
  const bits = Array.from({ length: count }, () => ({ age: 1, life: 1, size: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, tint: [1, 1, 1] }));
  const matrix = new THREE.Matrix4();
  const tint = new THREE.Color();
  let next = 0;

  mesh.setColorAt(0, tint); // makes room for the colours
  mesh.count = 0;

  return {
    mesh,
    /** bit: { x, y, z, vx, vy, vz, size, life, colour }. The oldest bit makes way when the pool is full. */
    spawn({ colour, ...bit }) {
      Object.assign(bits[next], bit, { age: 0 });
      tint.set(colour).toArray(bits[next].tint);
      next = (next + 1) % count;
    },
    step(dt) {
      const slow = Math.exp(-drag * dt);
      let shown = 0; // only living bits are drawn: the dead ones would cost the graphics chip as much
      for (const bit of bits) {
        if (bit.age >= bit.life) continue;
        bit.age += dt;
        bit.vx *= slow;
        bit.vz *= slow;
        bit.vy = bit.vy * slow - gravity * dt;
        bit.x += bit.vx * dt;
        bit.y = Math.max(0.03, bit.y + bit.vy * dt);
        bit.z += bit.vz * dt;
        const share = Math.min(1, bit.age / bit.life);
        const size = bit.size * Math.min(1, 0.4 + share * 3) * (1 - share); // pops open, then shrinks away
        mesh.setMatrixAt(shown, matrix.makeScale(size, size, size).setPosition(bit.x, bit.y, bit.z));
        mesh.setColorAt(shown, tint.fromArray(bit.tint));
        shown++;
      }
      mesh.count = shown;
      mesh.visible = shown > 0;
      if (!shown) return;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    },
  };
}
