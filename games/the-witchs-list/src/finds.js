// What the thief's hand can do something with, besides doors and hiding places: things to take, what they lie in, the main door.
// Made from the things in src/rooms that have "find", "case" or "isExit". Answers only.
import { ROOMS } from './plan.js';
import SIZES from './prop-sizes.json' with { type: 'json' };
import { middleOf } from './solids.js';

/** Returns [{ id, kind: 'find', 'case' or 'exit', room (its id), within (the id of its case, or undefined), moves (see rooms/hall.js), x, z: its middle
 * in the house, low, high: metres above the floor of its room }]. What lies in a case is where it is when that is open. */
export function findsOfHouse() {
  return ROOMS.flatMap((room) => {
    const slideOf = (id) => (id && room.things.find((thing) => thing.case === id).moves.z) ?? 0;
    return room.things.filter((thing) => thing.find || thing.case || thing.isExit).map((thing) => {
      const { prop, x, y = 0, z, turn = 0, size = 1, within, moves } = thing;
      const { min, max } = SIZES[prop];
      const angle = (turn * Math.PI) / 180;
      const [middleX, middleZ] = [((min[0] + max[0]) / 2) * size, ((min[2] + max[2]) / 2) * size];
      return {
        id: thing.find ?? thing.case ?? 'exit', kind: thing.find ? 'find' : thing.case ? 'case' : 'exit', room: room.id, within, moves,
        x: middleOf(room.x) + x + middleX * Math.cos(angle) + middleZ * Math.sin(angle),
        z: middleOf(room.z) + z - middleX * Math.sin(angle) + middleZ * Math.cos(angle) + slideOf(within),
        low: y + min[1] * size, high: y + max[1] * size,
      };
    });
  });
}
