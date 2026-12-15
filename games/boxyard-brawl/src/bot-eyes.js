// What a bot knows of the others: only what it has seen. A car behind a container is remembered where it was last
// seen, and forgotten after a while.
import { clearShare } from './collisions.js';
import { isWrecked } from './fighter.js';

const SIGHT = { range: 55, painted: 14, hears: 9 }; // metres; hears = notices a car behind it
const FIELD = 1.9; // radians to each side of the nose
const MEMORY = 5; // seconds
const EYE = 1; // metres above the ground

export const canSeeSpot = (arena, from, to) =>
  clearShare(arena, { x: from.x, y: (from.y ?? 0) + EYE, z: from.z }, { x: to.x, y: (to.y ?? 0) + EYE, z: to.z }, 0) === 1;

function isSeen(arena, fighter, other) {
  const { car } = fighter;
  const x = other.car.x - car.x;
  const z = other.car.z - car.z;
  const distance = Math.hypot(x, z);
  if (distance > (fighter.paintTime > 0 ? SIGHT.painted : SIGHT.range)) return false;
  const off = Math.atan2(x, z) - car.yaw;
  if (distance > SIGHT.hears && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > FIELD) return false;
  return canSeeSpot(arena, car, other.car);
}

/** sightings: other fighter → { x, y, z, vx, vz, isVisible, time }; time: seconds in view, or since it was lost. */
export function look(sightings, world, fighter, dt) {
  for (const other of world.fighters) {
    if (other === fighter) continue;
    const known = sightings.get(other);
    if (isWrecked(other)) {
      sightings.delete(other);
    } else if (isSeen(world.arena, fighter, other)) {
      const { x, y, z, vx, vz } = other.car;
      sightings.set(other, { x, y, z, vx, vz, isVisible: true, time: known?.isVisible ? known.time + dt : 0 });
    } else if (known) {
      known.time = known.isVisible ? 0 : known.time + dt;
      known.isVisible = false;
      if (known.time > MEMORY) sightings.delete(other);
    }
  }
}
