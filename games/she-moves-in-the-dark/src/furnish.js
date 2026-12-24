// Puts the things of a room's list in their places.
import { Group, MathUtils, MeshStandardMaterial } from 'three';

// The downloaded glass has lost its see-through part.
const GLASS = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.08, transparent: true, opacity: 0.1, depthWrite: false });

/** place: { x, y, z, turn (degrees), size, isGone, isUpsideDown, isMirrored }, as in a room's list. */
export function put(thing, { x, y = 0, z, turn = 0, size = 1, isGone = false, isUpsideDown = false, isMirrored = false }) {
  thing.visible = !isGone;
  thing.position.set(x, y, z);
  thing.rotation.set(0, MathUtils.degToRad(turn), isUpsideDown ? Math.PI : 0, 'YXZ'); // head over heels first, then turned
  thing.scale.set(isMirrored ? -size : size, size, size);
}

/** props: the scene of a room's props file. Returns a group; every thing in it carries the name of its prop. */
export function furnish(list, props) {
  const furniture = new Group();
  for (const { prop, ...place } of list) {
    const model = props.getObjectByName(prop);
    if (!model) throw new Error(`the props have no "${prop}"`);
    const thing = model.clone();
    put(thing, place);
    thing.traverse((part) => {
      if (!part.isMesh) return;
      const isGlass = /glass/i.test(part.material.name);
      if (isGlass) part.material = GLASS;
      else if (part.material.transmission) part.material.transmission = 0; // the lantern's: it would have the whole room drawn twice a frame
      part.castShadow = part.receiveShadow = !isGlass;
    });
    furniture.add(thing);
  }
  return furniture;
}
