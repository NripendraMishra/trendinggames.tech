// Changes the room and tells what a look at a point of the screen meets.
import { Box3, MathUtils, Matrix4, Ray, Raycaster, Vector3 } from 'three';
import { put } from './furnish.js';

const REACH = 0.05; // metres round a changed thing that still count as a hit: some are small
const isShown = (thing) => thing.visible;

/** room: one of the rooms, scene: where its things are by now. */
export function createStage(room, scene) {
  const things = new Map([...Object.keys(room.leaves), ...room.things.map(({ prop }) => prop)].map((name) => [name, scene.getObjectByName(name)]));
  const home = new Map(room.things.map(({ prop, ...place }) => [prop, place]));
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
      spots.push({ name, box: boxes.get(name).clone().expandByScalar(REACH / thing.scale.y), inverse: thing.matrixWorld.clone().invert() });
    }
  }

  function apply(change) {
    spots = [];
    if (!change) return;
    markSpots(change.things);
    const [first, second] = change.things.map((name) => things.get(name));
    if (change.open) open(first.name, change.open);
    if (change.to) put(first, { ...home.get(first.name), ...change.to });
    if (change.swap) {
      const place = first.position.clone();
      first.position.copy(second.position);
      second.position.copy(place);
      [first.visible, second.visible] = [second.visible, first.visible];
    }
    markSpots(change.things);
  }

  function open(leaf, degrees) {
    things.get(leaf).rotation.y = room.leaves[leaf] * MathUtils.degToRad(degrees);
  }

  function reset() {
    spots = [];
    for (const leaf of Object.keys(room.leaves)) open(leaf, 0);
    for (const [name, place] of home) put(things.get(name), place);
  }

  /**
   * points: { x, y } from -1 to 1; first the one pointed at, then those a finger covers round it. Returns the name of the
   * thing at the first, or null for a bare wall or the floor; but where the finger also meets what changed, that was meant.
   */
  function lookAt([middle, ...round], camera) {
    const isChanged = (name) => spots.some((spot) => spot.name === name);
    const meant = nameAt(middle, camera);
    if (isChanged(meant)) return meant;
    return round.filter((point) => isNearSpot(point, camera)).map((point) => nameAt(point, camera)).find(isChanged) ?? meant;
  }

  /** Quick to tell, unlike what stands in front. */
  function isNearSpot(point, camera) {
    raycaster.setFromCamera(point, camera);
    return spots.some((spot) => distanceTo(spot) < Infinity);
  }

  function nameAt(point, camera) {
    raycaster.setFromCamera(point, camera);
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

  return { things, apply, open, reset, lookAt };
}
