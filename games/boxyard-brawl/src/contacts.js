// Cars bumping into each other: pushed apart, with part of the speed handed over.
import { CAR, bodyCircles } from './car.js';

const BOUNCE = 0.35;

/** Moves both cars out of each other along the normal (one → other); returns how fast they met. */
function separate(one, other, normalX, normalZ, depth) {
  one.x -= (normalX * depth) / 2;
  one.z -= (normalZ * depth) / 2;
  other.x += (normalX * depth) / 2;
  other.z += (normalZ * depth) / 2;
  const closing = (one.vx - other.vx) * normalX + (one.vz - other.vz) * normalZ;
  if (closing <= 0) return 0;
  const push = (closing * (1 + BOUNCE)) / 2; // equal weights: half each
  one.vx -= normalX * push;
  one.vz -= normalZ * push;
  other.vx += normalX * push;
  other.vz += normalZ * push;
  return closing;
}

/** Returns the hardest bump's speed in m/s, 0 for none. */
export function bumpCars(one, other) {
  if (Math.abs(one.y - other.y) > CAR.height) return 0;
  if (Math.hypot(one.x - other.x, one.z - other.z) > 2 * (CAR.radius + CAR.axle)) return 0;
  let hardest = 0;
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      const a = bodyCircles(one)[i];
      const b = bodyCircles(other)[j];
      const distance = Math.hypot(b.x - a.x, b.z - a.z);
      const depth = CAR.radius * 2 - distance;
      if (depth <= 0) continue;
      const normalX = distance > 0 ? (b.x - a.x) / distance : 1;
      const normalZ = distance > 0 ? (b.z - a.z) / distance : 0;
      hardest = Math.max(hardest, separate(one, other, normalX, normalZ, depth));
    }
  }
  return hardest;
}
