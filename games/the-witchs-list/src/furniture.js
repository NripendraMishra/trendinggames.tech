// Puts the things of a room's list in their places.
import { Group, MathUtils } from 'three';
import { middleOf } from './solids.js';

const SMALL = 0.13; // metres: a thing this small throws no shadow that anyone would miss

/** models: Map of a prop ("kitchen/table") to its model, see things.js. Returns a group in its place in the house. */
export function furnish(room, models) {
  const furniture = new Group();
  furniture.position.set(middleOf(room.x), 0, middleOf(room.z));
  for (const { prop, x, y = 0, z, turn = 0, size = 1 } of room.things) {
    const thing = models.get(prop).clone();
    thing.position.set(x, y, z);
    thing.rotation.y = MathUtils.degToRad(turn);
    thing.scale.setScalar(size);
    thing.traverse((part) => {
      if (part.isMesh) part.castShadow &&= part.geometry.boundingSphere.radius * size > SMALL;
    });
    furniture.add(thing);
  }
  return furniture;
}
