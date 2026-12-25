// The models of the things: brings each file once, unpacks a thing when the first room wants it and clears it away after the last
// one. Its pictures are what fills the memory of the graphics card, not the files, so the files stay.
import { MeshStandardMaterial } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// The downloaded glass has lost its see-through part.
const GLASS = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.08, transparent: true, opacity: 0.1, depthWrite: false });
const SHARPNESS = 4; // of pictures seen from the side

/** letShine: see lights.js, inTurn: see turns.js, upload, warm: see workshop.js. Returns { fetch(prop), take(prop), giveBack(prop) }; a prop is "kitchen/table".
 * take: a promise of the model, ready to be drawn; whoever takes it gives it back once, also when the promise fails. */
export function createThings(letShine, inTurn, { upload, warm }) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); // packed by art/shrink_models.mjs
  const files = new Map(); // prop: promise of the bytes
  const things = new Map(); // prop: { users, model: a promise }
  letShine(GLASS);

  function fetchFile(prop) {
    if (!files.has(prop)) files.set(prop, bytesOf(prop).catch((error) => { files.delete(prop); throw error; })); // the next one tries again
    return files.get(prop);
  }

  async function unpack(prop) {
    const bytes = await fetchFile(prop);
    const { scene } = await inTurn(() => loader.parseAsync(bytes, ''));
    const [model] = scene.children;
    model.traverse((part) => part.isMesh && dress(part));
    const pictures = picturesOf(model);
    await Promise.all(pictures.map(upload));
    await warm(model);
    for (const picture of pictures) picture.image.close?.(); // the card has it now
    return model;
  }

  function dress(part) {
    const { material } = part;
    const isGlass = /glass/i.test(material.name);
    part.receiveShadow = !isGlass;
    part.castShadow = !material.transparent;
    if (isGlass) part.material = GLASS;
    else {
      if (material.transmission) material.transmission = 0; // it would have the whole house drawn twice a frame
      letShine(material);
      for (const map of [material.map, material.normalMap]) if (map) map.anisotropy = SHARPNESS;
    }
    part.geometry.computeBoundingSphere();
  }

  function take(prop) {
    if (!things.has(prop)) things.set(prop, { users: 0, model: unpack(prop) });
    const thing = things.get(prop);
    thing.users += 1;
    return thing.model;
  }

  function giveBack(prop) {
    const thing = things.get(prop);
    thing.users -= 1;
    if (thing.users > 0) return;
    things.delete(prop);
    thing.model.then(clear, () => {}); // who took it has heard of the failure
  }

  return { fetch: fetchFile, take, giveBack };
}

async function bytesOf(prop) {
  const answer = await fetch(`./models/${prop}.glb`);
  if (!answer.ok) throw new Error(`the thing ${prop} did not come: ${answer.status}`);
  return answer.arrayBuffer();
}

const picturesOf = (model) => {
  const pictures = new Set();
  model.traverse(({ material }) => { for (const value of Object.values(material ?? {})) if (value?.isTexture && !value.isRenderTargetTexture) pictures.add(value); });
  return [...pictures];
};

/** The materials are not disposed of: with the last one its shader would go, and be made anew when the thing comes back. */
function clear(model) {
  for (const picture of picturesOf(model)) picture.dispose();
  model.traverse((part) => part.geometry?.dispose());
}
