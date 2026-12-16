// The smoke and fire a rocket leaves behind it.
import * as THREE from 'three';
import { createParticles } from './particles.js';
import { isRocket } from './items.js';
import { THEME } from './theme.js';

const GAP = 0.45; // metres between two puffs
const spread = (reach) => (Math.random() - 0.5) * 2 * reach;

export function createRocketTrail() {
  const puffs = createParticles({
    geometry: new THREE.IcosahedronGeometry(0.5, 0), material: new THREE.MeshLambertMaterial({ emissive: '#8a8a8a' }),
    count: 260, gravity: -0.8, drag: 2,
  });

  function puff({ before, x, y, z, item }, share, isFire) {
    puffs.spawn({
      x: before.x + (x - before.x) * share + spread(0.08), y: before.y + (y - before.y) * share, z: before.z + (z - before.z) * share + spread(0.08),
      vx: spread(0.7), vy: spread(0.5), vz: spread(0.7),
      size: isFire ? 0.42 : 0.4 + Math.random() * 0.25, life: isFire ? 0.16 : 0.5 + Math.random() * 0.35,
      colour: isFire ? THEME.trail[1] : (Math.random() < 0.4 ? THEME.items[item] : THEME.smoke),
    });
  }

  return {
    mesh: puffs.mesh,
    /** After every simulation step. */
    notice(thrown) {
      for (const each of thrown) {
        if (!isRocket(each.item)) continue;
        const { before, x, y, z } = each;
        const count = Math.ceil(Math.hypot(x - before.x, y - before.y, z - before.z) / GAP);
        for (let i = 0; i < count; i++) {
          puff(each, i / count, false);
          puff(each, i / count, true);
        }
      }
    },
    step(dt) { puffs.step(dt); },
  };
}
