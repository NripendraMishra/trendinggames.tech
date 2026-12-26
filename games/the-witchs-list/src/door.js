// The doors: which way they open, how fast, and what they do when someone stands in the way. No picture, no keys.
import { DOORWAY } from './plan.js';
import { solid, wayOut } from './solids.js';

export const LEAF = { thickness: 0.05, gap: 0.035 }; // gap: from the frame to the hinge, so that the open leaf lies beside the frame
const WIDE_OPEN = (88 * Math.PI) / 180;
const SECONDS = 1.15; // to open or to shut
export const LEAF_WIDTH = DOORWAY.width - 2 * LEAF.gap;

/**
 * plan: one of DOORS. Returns { plan, hinge, angle (0 is shut), isShut, isToOpen, isLocked, push(from, seconds), unlock(), step(dt, bodies), leaf(), renew() }.
 * isToOpen: it stands open or is on its way there. renew: as at the start of a night, shut, and locked if it has a lock.
 * bodies: [{ x, z, radius }] that the leaf must not hit: it waits for them.
 */
export function createDoor(plan) {
  const side = plan.hinge;
  const reach = side * (DOORWAY.width / 2 - LEAF.gap);
  const hinge = plan.across === 'z' ? { x: plan.x + reach, z: plan.z } : { x: plan.x, z: plan.z + reach };
  const toLatch = plan.across === 'z' ? { x: -side, z: 0 } : { x: 0, z: -side };
  const shutTurn = Math.atan2(-toLatch.z, toLatch.x); // of a leaf that is built along x
  let target = 0;
  let pace = SECONDS; // from shut to open
  const door = { plan, hinge, shutTurn, angle: 0, isLocked: Boolean(plan.lock), push, unlock, step, leaf: () => leafAt(door.angle), renew };
  Object.defineProperty(door, 'isShut', { get: () => door.angle === 0 });
  Object.defineProperty(door, 'isToOpen', { get: () => target !== 0 });
  Object.defineProperty(door, 'isMoving', { get: () => door.angle !== target });

  function leafAt(angle) {
    const turn = shutTurn + angle;
    const half = LEAF_WIDTH / 2;
    return solid(hinge.x + Math.cos(turn) * half, hinge.z - Math.sin(turn) * half, half, LEAF.thickness / 2, turn);
  }

  /** Opens it away from whoever pushes, or shuts it. from: { x, z }, seconds: how long that takes. */
  function push(from, seconds = SECONDS) {
    if (door.isLocked) return;
    pace = seconds;
    if (target !== 0) target = 0;
    else target = -Math.sign(toLatch.z * (from.x - hinge.x) - toLatch.x * (from.z - hinge.z) || 1) * WIDE_OPEN;
  }

  function unlock() {
    door.isLocked = false;
  }

  function renew() {
    target = door.angle = 0;
    door.isLocked = Boolean(plan.lock);
  }

  function step(dt, bodies = []) {
    if (door.angle === target) return;
    const most = (WIDE_OPEN / pace) * dt;
    const next = door.angle + Math.max(-most, Math.min(most, target - door.angle));
    if (bodies.some(({ x, z, radius }) => wayOut(leafAt(next), x, z, radius) && !wayOut(leafAt(door.angle), x, z, radius - 0.02))) return;
    door.angle = next;
  }

  return door;
}
