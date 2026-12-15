// What comes off a hurt car: smoke by how bad it is, sparks, fire and flying parts at a wreck, pluses while it heals.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createParticles } from './particles.js';
import { createDebris } from './debris.js';
import { DAMAGE, damageLevel } from './car-damage.js';
import { THEME } from './theme.js';

// by damage level: seconds between puffs, their size in metres and colours
const SMOKE = {
  [DAMAGE.dented]: { every: 0.13, size: 0.65, colours: ['#e6e9f2', '#c9cedd'] },
  [DAMAGE.broken]: { every: 0.06, size: 0.95, colours: ['#3a3845', '#24222c', '#55525f'] },
  [DAMAGE.wreck]: { every: 0.045, size: 1.1, colours: ['#24222c', '#3a3845', '#ff7a18', '#ffc928'] },
};
const SPARK_CHANCE = 0.2; // with each puff of a broken car
const PLUS_EVERY = 0.09; // seconds
const spread = (reach) => (Math.random() - 0.5) * 2 * reach;
const pick = (list) => list[Math.floor(Math.random() * list.length)];

export function createDamageEffects(paintOf) {
  const smoke = createParticles({
    geometry: new THREE.IcosahedronGeometry(0.5, 1), material: new THREE.MeshLambertMaterial({ emissive: '#1c1a22' }),
    count: 170, gravity: -2.5, drag: 1.2,
  });
  const sparks = createParticles({
    geometry: new THREE.BoxGeometry(0.12, 0.12, 0.12), material: new THREE.MeshBasicMaterial(), count: 50, gravity: 14, drag: 0.4,
  });
  const pluses = createParticles({
    geometry: mergeGeometries([new THREE.BoxGeometry(0.5, 0.17, 0.17), new THREE.BoxGeometry(0.17, 0.5, 0.17), new THREE.BoxGeometry(0.17, 0.17, 0.5)]),
    material: new THREE.MeshBasicMaterial(), count: 50, gravity: -1, drag: 1,
  });
  const wheels = createDebris({
    geometry: new THREE.CylinderGeometry(0.48, 0.48, 0.42, 16), material: new THREE.MeshLambertMaterial(), count: 12, radius: 0.35,
  });
  const panels = createDebris({
    geometry: new THREE.BoxGeometry(0.75, 0.07, 0.5), material: new THREE.MeshLambertMaterial(), count: 24, radius: 0.12,
  });
  const group = new THREE.Group();
  group.add(smoke.mesh, sparks.mesh, pluses.mesh, wheels.mesh, panels.mesh);
  const clocks = new Map(); // fighter → seconds since its last { puff, plus }

  function puff({ x, y, z, vx, vz, yaw }, { size, colours }) {
    smoke.spawn({
      x: x + Math.sin(yaw) * 0.9 + spread(0.4), y: y + 1.1, z: z + Math.cos(yaw) * 0.9 + spread(0.4), // out of the bonnet
      vx: vx * 0.25 + spread(0.7), vy: 1.6 + Math.random() * 1.4, vz: vz * 0.25 + spread(0.7),
      size: size * (0.7 + Math.random() * 0.6), life: 0.7 + Math.random() * 0.6, colour: pick(colours),
    });
  }

  function smoulder(fighter, clock, dt) {
    const level = damageLevel(fighter);
    const look = SMOKE[level];
    clock.puff += dt;
    if (!look || clock.puff < look.every) return;
    clock.puff = 0;
    const { car } = fighter;
    puff(car, look);
    if (level !== DAMAGE.broken || Math.random() > SPARK_CHANCE) return;
    for (let i = 0; i < 4; i++) {
      sparks.spawn({
        x: car.x + spread(0.7), y: car.y + 0.8, z: car.z + spread(0.7), vx: car.vx * 0.5 + spread(4), vy: 2 + Math.random() * 4, vz: car.vz * 0.5 + spread(4),
        size: 1, life: 0.35, colour: pick(THEME.hitSparks),
      });
    }
  }

  function glowWithHealth({ car, healLeft }, clock, dt) {
    clock.plus += dt;
    if (healLeft <= 0 || clock.plus < PLUS_EVERY) return;
    clock.plus = 0;
    pluses.spawn({
      x: car.x + spread(1.3), y: car.y + 0.5 + Math.random(), z: car.z + spread(1.3), vx: car.vx * 0.8, vy: 2 + Math.random(), vz: car.vz * 0.8,
      size: 0.9, life: 0.8, colour: pick(THEME.healing),
    });
  }

  function flyApart({ fighter, x, y, z }) {
    const paint = paintOf(fighter);
    const toss = (pool, colour) => pool.toss({
      x: x + spread(0.8), y, z: z + spread(0.8), vx: spread(8), vy: 6 + Math.random() * 6, vz: spread(8), life: 2.2 + Math.random() * 0.8, colour,
    });
    for (let i = 0; i < 3; i++) toss(wheels, THEME.player.tyre);
    for (let i = 0; i < 8; i++) toss(panels, i % 4 === 3 ? THEME.soot : paint);
  }

  return {
    group,
    /** After every simulation step. */
    notice(events) {
      for (const event of events) if (event.type === 'wreck') flyApart(event);
    },
    step(fighters, dt) {
      for (const fighter of fighters) {
        if (!clocks.has(fighter)) clocks.set(fighter, { puff: 0, plus: 0 });
        const clock = clocks.get(fighter);
        smoulder(fighter, clock, dt);
        glowWithHealth(fighter, clock, dt);
      }
      for (const pool of [smoke, sparks, pluses, wheels, panels]) pool.step(dt);
    },
  };
}
