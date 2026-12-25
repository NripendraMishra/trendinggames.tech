// Puts the things of a room's list in their places.
import { Group, MathUtils, MeshStandardMaterial } from 'three';
import { middleOf } from './solids.js';

// The downloaded glass has lost its see-through part.
const GLASS = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.08, transparent: true, opacity: 0.1, depthWrite: false });
const SHARPNESS = 4; // of pictures seen from the side
const SMALL = 0.13; // metres: a thing this small throws no shadow that anyone would miss

/** sets: Map of a set's name ("kitchen") to the scene of its file. letShine: see lights.js. Returns a group in its place in the house. */
export function furnish(room, sets, letShine) {
  const furniture = new Group();
  furniture.position.set(middleOf(room.x), 0, middleOf(room.z));
  for (const { prop, x, y = 0, z, turn = 0, size = 1 } of room.things) {
    const [set, name] = prop.split('/');
    const model = sets.get(set)?.getObjectByName(name);
    if (!model) throw new Error(`there is no "${prop}"`);
    const thing = model.clone();
    thing.position.set(x, y, z);
    thing.rotation.y = MathUtils.degToRad(turn);
    thing.scale.setScalar(size);
    thing.traverse((part) => {
      if (!part.isMesh) return;
      const isGlass = /glass/i.test(part.material.name);
      if (isGlass) part.material = GLASS;
      else if (part.material.transmission) part.material.transmission = 0; // it would have the whole house drawn twice a frame
      for (const map of [part.material.map, part.material.normalMap]) if (map) map.anisotropy = SHARPNESS;
      letShine(part.material);
      part.geometry.computeBoundingSphere();
      part.castShadow = !part.material.transparent && part.geometry.boundingSphere.radius * size > SMALL;
      part.receiveShadow = !isGlass;
    });
    furniture.add(thing);
  }
  return furniture;
}
