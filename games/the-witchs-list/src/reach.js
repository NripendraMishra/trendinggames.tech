// What the player's hand can reach: the door they look at. Answers only.
import { DOORWAY } from './plan.js';

const ARM = 1.9; // metres
const AIM = 0.5; // radians to either side

/** eye: { x, z, yaw }. Returns the door, or null. */
export function doorInReach(eye, doors) {
  let [best, nearest] = [null, ARM];
  for (const door of doors) {
    const { x, z, cos, sin, halfX } = door.leaf();
    const along = Math.max(-halfX, Math.min(halfX, (eye.x - x) * cos - (eye.z - z) * sin)); // the nearest place on the leaf
    const middle = { x: (x + along * cos + door.plan.x) / 2, z: (z - along * sin + door.plan.z) / 2 };
    const targets = [{ x, z }, { x: x + along * cos, z: z - along * sin }, middle];
    for (const target of targets) {
      const distance = Math.hypot(target.x - eye.x, target.z - eye.z);
      const turn = Math.atan2(-(target.x - eye.x), -(target.z - eye.z)) - eye.yaw;
      const isAhead = distance < DOORWAY.width / 4 || Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) < AIM;
      if (isAhead && distance < nearest) [best, nearest] = [door, distance];
    }
  }
  return best;
}
