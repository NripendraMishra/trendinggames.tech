// Puts the things of a room's list in their places.
import { Group, MathUtils } from 'three';
import { middleOf } from './solids.js';

const SMALL = 0.13; // metres: a thing this small throws no shadow that anyone would miss

/** models: Map of a prop ("kitchen/table") to its model, see things.js. Returns a group in its place in the house; in its userData.named are
 * the things that one can take or open, by their names, the main door as 'exit', and what is written in a language by that; each knows in its own userData where it was put: { at, turn }. */
export function furnish(room, models) {
  const furniture = new Group();
  furniture.position.set(middleOf(room.x), 0, middleOf(room.z));
  const named = (furniture.userData.named = new Map());
  for (const { prop, x, y = 0, z, turn = 0, tip = 0, size = 1, ...more } of room.things) {
    const thing = models.get(prop).clone();
    thing.position.set(x, y, z);
    thing.rotation.set(0, MathUtils.degToRad(turn), MathUtils.degToRad(tip));
    thing.scale.setScalar(size);
    thing.traverse((part) => {
      if (part.isMesh) part.castShadow &&= part.geometry.boundingSphere.radius * size > SMALL;
    });
    const name = more.find ?? more.case ?? more.language ?? (more.isExit && 'exit');
    if (name) named.set(name, thing);
    thing.userData = { at: thing.position.clone(), turn: thing.rotation.y };
    furniture.add(thing);
  }
  return furniture;
}
