// What a car's driving throws up: smoke, skid marks and charge sparks in a drift, sparks off a wall, dust on a
// landing. It decides when and where; particles.js and skid-marks.js do the drawing.
import * as THREE from 'three';
import { createParticles } from './particles.js';
import { createSkidMarks } from './skid-marks.js';
import { driftLevel } from './car.js';
import { THEME } from './theme.js';

const REAR_WHEELS = [{ side: 0.86, along: -1.05 }, { side: -0.86, along: -1.05 }];
const SMOKE_EVERY = 0.035; // seconds
const HARD_HIT = 4; // m/s: softer scrapes throw no sparks
const HARD_LANDING = 3;

const spread = (reach) => (Math.random() - 0.5) * 2 * reach;

export function createCarEffects() {
  const smoke = createParticles({
    geometry: new THREE.IcosahedronGeometry(0.5, 1),
    material: new THREE.MeshLambertMaterial({ emissive: '#8890a8' }),
    count: 110, gravity: -1.2, drag: 2.5,
  });
  const sparks = createParticles({
    geometry: new THREE.BoxGeometry(0.14, 0.14, 0.14),
    material: new THREE.MeshBasicMaterial(),
    count: 120, gravity: 16, drag: 0.6,
  });
  const skids = createSkidMarks(REAR_WHEELS.length);
  const group = new THREE.Group();
  group.add(smoke.mesh, sparks.mesh, skids.mesh);
  let sinceSmoke = 0;

  const wheelSpot = (car, { side, along }) => {
    const sin = Math.sin(car.yaw);
    const cos = Math.cos(car.yaw);
    return { x: car.x + cos * side + sin * along, y: car.y, z: car.z - sin * side + cos * along };
  };

  function puff(spot, car, size) {
    smoke.spawn({
      x: spot.x + spread(0.15), y: spot.y + 0.25, z: spot.z + spread(0.15),
      vx: car.vx * 0.12 + spread(1.8), vy: 0.4 + Math.random() * 1.4, vz: car.vz * 0.12 + spread(1.8),
      size: size * (0.7 + Math.random() * 0.6), life: 0.35 + Math.random() * 0.4, colour: THEME.smoke,
    });
  }

  function driftEffects(car, dt) {
    REAR_WHEELS.forEach((wheel, i) => {
      if (car.driftSide !== 0) skids.extend(i, wheelSpot(car, wheel));
      else skids.lift(i);
    });
    sinceSmoke += dt;
    if (car.driftSide === 0 || sinceSmoke < SMOKE_EVERY) return;
    sinceSmoke = 0;
    const level = driftLevel(car);
    for (const wheel of REAR_WHEELS) {
      const spot = wheelSpot(car, wheel);
      puff(spot, car, 0.62);
      if (level === 0) continue;
      sparks.spawn({ // their colour tells how big a boost is waiting
        ...spot, y: spot.y + 0.1,
        vx: car.vx * 0.4 + spread(3), vy: 2.5 + Math.random() * 2.5, vz: car.vz * 0.4 + spread(3),
        size: level === 2 ? 1.5 : 1.1, life: 0.35, colour: THEME.driftSparks[level - 1],
      });
    }
  }

  function hitSparks({ strength, x, y, z, normalX, normalZ }) {
    const count = Math.min(22, Math.round(strength * 1.3));
    for (let i = 0; i < count; i++) {
      const out = 2 + Math.random() * strength * 0.35;
      sparks.spawn({
        x, y, z,
        vx: normalX * out + spread(4), vy: 1.5 + Math.random() * 4, vz: normalZ * out + spread(4),
        size: 0.7 + Math.random() * 0.7, life: 0.3 + Math.random() * 0.3, colour: THEME.hitSparks[i % THEME.hitSparks.length],
      });
    }
  }

  return {
    group,
    /** After every simulation step: hits and landings last only one step. */
    notice(car) {
      if (car.hit && car.hit.strength > HARD_HIT) hitSparks(car.hit);
      if (car.landing > HARD_LANDING) {
        for (let i = 0; i < 12; i++) {
          puff({ x: car.x + Math.cos(i) * 1.2, y: car.y, z: car.z + Math.sin(i) * 1.2 }, car, 1);
        }
      }
    },
    step(car, dt) {
      driftEffects(car, dt);
      smoke.step(dt);
      sparks.step(dt);
    },
  };
}
