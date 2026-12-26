// What the thief walks on. Answers only.
import { middleOf } from './solids.js';

const STONE = ['floor_tiles_06', 'monastery_stone_floor'];
export const RUNNER = 0.8; // metres: how wide the carpet on the stairs is

export const isStone = ({ look }) => STONE.includes(look.floor);

/** x, z: a place, room: the one it is in, see plan.js. Returns 'wood', 'stone' or 'carpet'. */
export function underfoot(x, z, room) {
  const { look: { carpet }, stairs, x: sides } = room;
  const isOnIt = stairs ? Math.abs(x - middleOf(sides)) < RUNNER / 2 : carpet && Math.abs(x - carpet.x) < carpet.width / 2 && Math.abs(z - carpet.z) < carpet.depth / 2;
  if (carpet && isOnIt) return 'carpet';
  return isStone(room) ? 'stone' : 'wood';
}
