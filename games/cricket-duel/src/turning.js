// Small helps to move people about.
import { MathUtils } from 'three';

/** The direction from a to b as a turn about the up axis, 0 = to the bowler's end. */
export const facingTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

/** Turns by the short way, faster the more there is to turn. */
export function turnTowards(model, facing, seconds, quickness = 9) {
  const way = MathUtils.euclideanModulo(facing - model.rotation.y + Math.PI, 2 * Math.PI) - Math.PI;
  model.rotation.y += way * (1 - Math.exp(-seconds * quickness));
}
