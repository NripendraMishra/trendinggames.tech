// Where one can hide: in a cupboard, under a table or a bed, made from the things in src/rooms that have "hides". Answers only.
import { ROOMS } from './plan.js';
import { solidOfThing } from './solids.js';

// deep: metres from the edge of the thing to the eyes; in a cupboard they are at its door, which nook-view.js draws before them.
// height: of the eyes. turn, pitch: how far one can look round in there, radians.
const KINDS = {
  inside: { deep: -0.06, height: 1.58, turn: 0.4, pitch: 0.5 },
  under: { deep: 0.42, height: 0.5, turn: 1.1, pitch: 0.3 },
  underBed: { deep: 0.3, height: 0.25, turn: 1, pitch: 0.2 },
};
const FRONT = 0.75; // metres before it: there one gets out, and there she stands

/** Returns [{ kind, room (its id), x, z, yaw (looking out), height, turn, pitch, edge: { x, z }, front: { x, z } }]. */
export function nooksOfHouse() {
  return ROOMS.flatMap((room) => room.things.filter(({ hides }) => hides).map((thing) => {
    const kind = KINDS[thing.hides];
    const box = solidOfThing(room, thing);
    const angle = ((thing.opens ?? thing.turn ?? 0) * Math.PI) / 180;
    const [outX, outZ] = [Math.sin(angle), Math.cos(angle)];
    const half = box.halfX * Math.abs(outX * box.cos - outZ * box.sin) + box.halfZ * Math.abs(outX * box.sin + outZ * box.cos);
    const at = (away) => ({ x: box.x + outX * (half + away), z: box.z + outZ * (half + away) });
    return { ...kind, ...at(-kind.deep), kind: thing.hides, room: room.id, yaw: angle + Math.PI, edge: at(0), front: at(FRONT) };
  }));
}
