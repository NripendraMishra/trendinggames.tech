// How near the leaves of the main door come to somebody while they swing, as main-door-view.js draws them.
import { MAIN_DOOR } from '../src/plan.js';

const LEAF = { long: 0.96, hinge: 0.96, open: (104 * Math.PI) / 180 };

/** open: 0 to 1. Returns metres. */
export function fromLeaves({ x, z }, open) {
  const angle = open * LEAF.open;
  let nearest = Infinity;
  for (let share = 0; share <= 1; share += 0.1) for (const side of [-1, 1]) {
    const at = { x: MAIN_DOOR.x + side * (LEAF.hinge - share * LEAF.long * Math.cos(angle)), z: MAIN_DOOR.z - 0.08 - share * LEAF.long * Math.sin(angle) };
    nearest = Math.min(nearest, Math.hypot(at.x - x, at.z - z));
  }
  return nearest;
}
