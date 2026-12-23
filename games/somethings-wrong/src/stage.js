// Changes the room and tells what a look at a point of the screen meets.
import { Box3, MathUtils, Matrix4, Ray, Raycaster, Vector3 } from 'three';
import { put } from './furnish.js';

const REACH = 0.05; // metres round a changed thing that still count as a hit: some are small
const isShown = (thing) => thing.visible;

/** list: the room's list, furniture: what furnish made of it, door: the door leaf. */
export function createStage({ list, furniture, door }) {
  const things = new Map([['door', door], ...furniture.children.map((thing) => [thing.name, thing])]);
  const home = new Map(list.map(({ prop, ...place }) => [prop, place]));
  const boxes = new Map([...things].map(([name, thing]) => [name, boxOf(thing)]));
  const raycaster = new Raycaster();
  let spots = []; // of the last change: { name, box, inverse }, where a thing stood and where it stands now

  function boxOf(thing) {
    const box = new Box3();
    const toThing = thing.matrixWorld.clone().invert();
    thing.traverse((part) => {
      if (!part.isMesh) return;
      part.geometry.computeBoundingBox();
      box.union(part.geometry.boundingBox.clone().applyMatrix4(new Matrix4().multiplyMatrices(toThing, part.matrixWorld)));
    });
    return box;
  }

  function markSpots(names) {
    for (const name of names) {
      const thing = things.get(name);
      thing.updateMatrixWorld(true);
      spots.push({ name, box: boxes.get(name).clone().expandByScalar(REACH / thing.scale.x), inverse: thing.matrixWorld.clone().invert() });
    }
  }

  function apply(change) {
    spots = [];
    if (!change) return;
    markSpots(change.things);
    const [first, second] = change.things.map((name) => things.get(name));
    if (change.open) openDoor(change.open);
    if (change.gone) first.visible = false;
    if (change.to) put(first, { ...home.get(first.name), ...change.to });
    if (change.swap) {
      const place = first.position.clone();
      first.position.copy(second.position);
      second.position.copy(place);
    }
    markSpots(change.things);
  }

  function openDoor(degrees) {
    door.rotation.y = -MathUtils.degToRad(degrees); // into the passage
  }

  function reset() {
    spots = [];
    openDoor(0);
    for (const [name, place] of home) {
      things.get(name).visible = true;
      put(things.get(name), place);
    }
  }

  /** screen: { x, y } from -1 to 1. Returns the name of the thing there, or null for a bare wall or the floor. */
  function lookAt(screen, camera) {
    raycaster.setFromCamera(screen, camera);
    const [hit] = raycaster.intersectObjects([...things.values()].filter(isShown), true);
    let name = null;
    for (let part = hit?.object; part && !name; part = part.parent) if (things.get(part.name) === part) name = part.name;
    const near = spots.find((spot) => spot.name === name) ?? spots.find((spot) => distanceTo(spot) < (hit?.distance ?? Infinity));
    return near?.name ?? name;
  }

  function distanceTo({ box, inverse }) {
    const at = new Ray().copy(raycaster.ray).applyMatrix4(inverse).intersectBox(box, new Vector3());
    return at ? at.applyMatrix4(inverse.clone().invert()).distanceTo(raycaster.ray.origin) : Infinity; // measured in the room, not in the thing's own size
  }

  return { things, apply, openDoor, reset, lookAt };
}
