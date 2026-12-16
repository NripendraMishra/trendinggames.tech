// The burning streak behind every car in a boost or in a turbo rocket's dash.
import * as THREE from 'three';
import { createParticles } from './particles.js';
import { isWrecked } from './fighter.js';
import { THEME } from './theme.js';

const EVERY = 0.016; // seconds between two flames of a car
const PIPES = [-0.45, 0.45]; // metres off the middle
const TAIL = 1.9; // metres behind the middle
const spread = (reach) => (Math.random() - 0.5) * 2 * reach;

export function createBoostTrail() {
  const flames = createParticles({
    geometry: new THREE.IcosahedronGeometry(0.5, 0), material: new THREE.MeshBasicMaterial(), count: 220, gravity: -1.5, drag: 2,
  });
  const waits = new Map(); // fighter → seconds to its next flame

  function burn({ x, y, z, yaw, vx, vz }) {
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    for (const side of PIPES) {
      flames.spawn({
        x: x + cos * side - sin * TAIL, y: y + 0.5, z: z - sin * side - cos * TAIL,
        vx: vx * 0.25 + spread(1), vy: spread(0.6), vz: vz * 0.25 + spread(1),
        size: 0.5 + Math.random() * 0.35, life: 0.3 + Math.random() * 0.2, colour: THEME.trail[Math.floor(Math.random() * THEME.trail.length)],
      });
    }
  }

  return {
    mesh: flames.mesh,
    step(fighters, dt) {
      for (const fighter of fighters) {
        let wait = (waits.get(fighter) ?? 0) - dt;
        const isBoosting = (fighter.car.boostTime > 0 || fighter.dash) && !isWrecked(fighter);
        for (; isBoosting && wait <= 0; wait += EVERY) burn(fighter.car);
        waits.set(fighter, Math.max(0, wait));
      }
      flames.step(dt);
    },
  };
}
