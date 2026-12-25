// Which rooms can be seen from where the player stands: their own, and those behind open doors as far as the doorways let the
// eyes through. The rest need not be drawn. Answers only.
import { ARCHES, DOORWAY, roomOf, WALL } from './plan.js';

const NEAR = 0.75; // metres: so near a doorway shows everything behind it
const WHOLE = [-Math.PI, Math.PI];
const OPEN = ARCHES.map((plan) => ({ plan, isShut: false }));

const between = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle)); // -PI to PI

/** The directions in which a doorway is seen, clipped to those of [from, to]; null when none is left. 0 is straight ahead. */
function through({ x, z, across }, eye, [from, to]) {
  if (Math.hypot(x - eye.x, z - eye.z) < NEAR) return [from, to];
  const half = DOORWAY.width / 2;
  const corners = [-WALL / 2, WALL / 2].flatMap((deep) => [-half, half].map((wide) => (across === 'x' ? [x + deep, z + wide] : [x + wide, z + deep])));
  const middle = Math.atan2(-(x - eye.x), -(z - eye.z));
  const turns = corners.map(([cx, cz]) => between(Math.atan2(-(cx - eye.x), -(cz - eye.z)) - middle)); // small, so they do not wrap round
  const ahead = between(middle - eye.yaw);
  const [least, most] = [Math.max(from, ahead + Math.min(...turns)), Math.min(to, ahead + Math.max(...turns))];
  return least < most ? [least, most] : null;
}

/** eye: { x, z, yaw }, room: where it is, width: half of what it sees sideways, in radians. Returns the ids. */
export function roomsInSight(eye, room, doors, width) {
  const seen = new Set([room.id]);
  const look = (here, sector, path) => {
    for (const door of [...doors, ...OPEN]) {
      if (door.isShut || path.includes(door) || !door.plan.rooms.includes(here.id)) continue;
      const part = through(door.plan, eye, sector);
      if (!part) continue;
      const next = roomOf(door.plan.rooms.find((id) => id !== here.id));
      seen.add(next.id);
      look(next, part, [...path, door]);
    }
  };
  look(room, width >= Math.PI ? WHOLE : [-width, width], []);
  return seen;
}
