// What the player's hand can reach: the door, the hiding place or the thing they look at. Answers only.
import { DOORWAY } from './plan.js';

const ARM = 1.9; // metres
const AIM = 0.5; // radians to either side
const NOOK = 1.7; // metres
const THING = { far: 1.75, bends: 0.5, aim: 0.33 }; // metres from the eyes, so much more for what lies on the floor, radians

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

/** The hiding place before the eye, or null; one that lies behind a wall does not count. */
export function nookInReach(eye, room, nooks) {
  return nooks.find(({ edge, front, room: its }) => {
    const [dx, dz] = [edge.x - eye.x, edge.z - eye.z];
    const isBefore = dx * (edge.x - front.x) + dz * (edge.z - front.z) > 0;
    const turn = Math.atan2(-dx, -dz) - eye.yaw;
    return its === room.id && isBefore && Math.hypot(dx, dz) < NOOK && Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) < AIM;
  }) ?? null;
}

/** eye: { x, z, yaw, pitch, height }. Returns the one of the finds (see finds.js) that they look at, or null. A tall one may be looked at anywhere. */
export function findInReach(eye, room, finds) {
  let [best, least] = [null, THING.aim];
  for (const find of finds) {
    if (find.room !== room.id) continue;
    const [dx, dz] = [find.x - eye.x, find.z - eye.z];
    const away = Math.hypot(dx, dz);
    const up = Math.max(find.low, Math.min(find.high, eye.height + Math.tan(eye.pitch) * away)) - eye.height;
    const far = Math.hypot(away, up);
    const straight = -Math.sin(eye.yaw) * Math.cos(eye.pitch) * dx + Math.sin(eye.pitch) * up - Math.cos(eye.yaw) * Math.cos(eye.pitch) * dz;
    const angle = Math.acos(Math.max(-1, Math.min(1, straight / far)));
    if (far < THING.far + (find.isOnFloor ? THING.bends : 0) && angle < least) [best, least] = [find, angle];
  }
  return best;
}
