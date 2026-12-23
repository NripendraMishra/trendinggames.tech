// Puts the things of a room's list in their places.
import { Group, MathUtils, MeshStandardMaterial } from 'three';

// The downloaded glass has lost its see-through part.
const GLASS = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.08, transparent: true, opacity: 0.1, depthWrite: false });

/** place: { x, y, z, turn (degrees), size, isUpsideDown }, as in a room's list. */
export function put(thing, { x, y = 0, z, turn = 0, size = 1, isUpsideDown = false }) {
  thing.position.set(x, y, z);
  thing.rotation.set(0, MathUtils.degToRad(turn), isUpsideDown ? Math.PI : 0, 'YXZ'); // head over heels first, then turned
  thing.scale.setScalar(size);
}

/** props: the scene of props.glb. Returns a group; every thing in it carries the name of its prop. */
export function furnish(list, props) {
  const furniture = new Group();
  for (const { prop, ...place } of list) {
    const model = props.getObjectByName(prop);
    if (!model) throw new Error(`props.glb has no "${prop}"`);
    const thing = model.clone();
    put(thing, place);
    thing.traverse((part) => {
      if (!part.isMesh) return;
      const isGlass = part.material.name.includes('glass');
      if (isGlass) part.material = GLASS;
      part.castShadow = part.receiveShadow = !isGlass;
    });
    furniture.add(thing);
  }
  return furniture;
}
