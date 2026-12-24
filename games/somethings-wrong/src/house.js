// The house: only one of its rooms stands in the scene at a time. Brings a room's files, builds it, and clears the one before away.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { furnish } from './furnish.js';
import { createLights } from './lights.js';
import { createMistress } from './mistress.js';
import { createStage } from './stage.js';

const SHARPNESS = 8; // of the pictures on things seen from the side

/** Returns { room, prepare(place), open(place) }. place: one of the rooms in rooms/; room: what stands there now. */
export async function createHouse(renderer, scene) {
  const loader = new GLTFLoader();
  const bring = async (name) => (await loader.loadAsync(`./models/${name}.glb`)).scene;
  const onTheWay = new Map(); // a room's id: the promise of its files
  const figure = await bring('mistress');
  sharpen(figure);
  const house = { room: null, prepare, open };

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
