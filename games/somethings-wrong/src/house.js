// The house: only one of its rooms stands in the scene at a time. Brings a room's files, builds it, and clears the one before away.
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { furnish } from './furnish.js';
import { createLights } from './lights.js';
import { createMistress } from './mistress.js';
import { createStage } from './stage.js';

const FILES_FOR_ONE = 3; // she, the walls of a room, and its things
const SHARPNESS = 8; // of the pictures on things seen from the side

/**
 * first: the place that is opened first. onShare(share) tells how much of all that is needed for it has come, from 0 to 1.
 * Returns { room, prepare(place), open(place) }. place: one of the rooms in rooms/; room: what stands there now.
 */
export async function createHouse(renderer, scene, first, onShare) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); // packed by art/shrink_models.mjs
  const sizes = new Map(); // a file's name: { loaded, total } in bytes
  const bring = async (name) => (await loader.loadAsync(`./models/${name}.glb`, ({ loaded, total }) => {
    sizes.set(name, { loaded, total });
    tellShare();
  })).scene;
  let house = null;
  const onTheWay = new Map(); // a room's id: the promise of its files
  const [figure] = await Promise.all([bring('mistress'), filesOf(first)]);
  sharpen(figure);
  house = { room: null, prepare, open };

  function tellShare() {
    const sum = (what) => [...sizes.values()].reduce((all, size) => all + size[what], 0);
    if (!house && sizes.size === FILES_FOR_ONE && sum('total')) onShare(sum('loaded') / sum('total')); // a server may keep the sizes to itself
  }

  function filesOf({ id }) {
    if (!onTheWay.has(id)) {
      const files = Promise.all([bring(id), bring(`${id}-props`)]);
      files.catch(() => onTheWay.delete(id)); // the next try asks for them again
      onTheWay.set(id, files);
    }
    return onTheWay.get(id);
  }

  /** Lets a room's files come while the player is still busy with something else. */
  function prepare(place) {
    if (place !== house.room.place) filesOf(place);
  }

  /** Until the files are there, the room before stays as it is; then the picture stands still while the new one is built. */
  async function open(place) {
    const [walls, props] = await filesOf(place);
    onTheWay.delete(place.id);
    clear();
    house.room = build(place, walls, props);
  }

  function clear() {
    house.room?.lights.dispose();
    scene.remove(figure); // she comes along
    scene.traverse(free);
    scene.clear();
  }

  function build(place, walls, props) {
    scene.add(walls, furnish(place.things, props), figure);
    for (const leaf of Object.keys(place.leaves)) scene.getObjectByName(leaf).traverse((part) => {
      if (part.isMesh) part.material = part.material.clone(); // or the wood round it would shine with it
    });
    scene.updateMatrixWorld(true);
    walls.traverse((part) => {
      if (part.isMesh) part.castShadow = part.receiveShadow = true;
    });
    walls.getObjectByName('garden').castShadow = false; // the moon stands behind this picture of the garden
    sharpen(scene);
    const mistress = createMistress(figure, place.herPlaces);
    scene.add(mistress.lamp);
    const lights = createLights(scene, walls, place.moonFrom);
    lights.measure(renderer, scene);
    return { place, stage: createStage(place, scene), mistress, lights, bulb: walls.getObjectByName('bulb') };
  }

  return house;
}

function sharpen(things) {
  things.traverse((part) => {
    if (part.isMesh) for (const map of [part.material.map, part.material.normalMap]) if (map) map.anisotropy = SHARPNESS;
  });
}

/** Gives back the memory of the graphics chip, which nobody else does. */
function free(thing) {
  thing.geometry?.dispose();
  if (!thing.material) return;
  for (const value of Object.values(thing.material)) if (value?.isTexture) value.dispose();
  thing.material.dispose();
}
