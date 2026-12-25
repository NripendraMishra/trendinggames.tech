// What one sees from inside a cupboard: its two doors, old planks with cracks between them, that fall shut before the eyes.
import { Group, Mesh, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, TextureLoader } from 'three';
import { boxes } from './boxes.js';
import { floorAt } from './plan.js';

const AWAY = 0.29; // metres from the eyes
const LEAF = { wide: 0.64, slit: 0.036, low: 0.1, top: 2.05, thick: 0.012 }; // slit: half of the gap that stays between the two
const PLANKS = [0.07, 0.095, 0.06, 0.085, 0.105, 0.115]; // widths, from the slit to the hinge
const CRACK = 0.018;
const GRAIN = 0.7; // metres of wood in one picture
const BARS = [[0.16, 0.24], [1.02, 1.1], [1.9, 1.98]]; // heights of the bars that hold the planks
const OPEN = 1.75; // radians
const FALLS = { from: 0.45, to: 0.97 }; // shares of the way in: the doors follow the thief

/** Built from the hinge at 0; side: 1 when the leaf goes to the right from there. */
function leafWood(side) {
  const list = [];
  let at = LEAF.wide;
  for (const wide of PLANKS) {
    list.push([side * at, LEAF.low, 0, side * (at - wide), LEAF.top, LEAF.thick]);
    at -= wide + CRACK;
  }
  for (const [low, top] of BARS) list.push([0, low, 0, side * (LEAF.wide - 0.01), top, -0.02]);
  return list;
}

/** Returns { group, step(hiding) }; hiding: see hiding.js. */
export async function createNookView() {
  const group = new Group();
  const map = await new TextureLoader().loadAsync('./pictures/wood.webp');
  map.wrapS = map.wrapT = RepeatWrapping;
  map.colorSpace = SRGBColorSpace;
  const wood = new MeshStandardMaterial({ map, roughness: 0.9 });
  const leaves = [1, -1].map((side) => {
    const leaf = new Mesh(boxes(leafWood(side), GRAIN), wood);
    leaf.position.set(-side * (LEAF.wide + LEAF.slit), 0, -AWAY);
    group.add(leaf);
    return { leaf, side };
  });

  function step({ nook, share }) {
    group.visible = nook?.kind === 'inside';
    if (!group.visible) return;
    group.position.set(nook.x, floorAt(nook.front.x, nook.front.z), nook.z);
    group.rotation.y = nook.yaw;
    const t = Math.max(0, Math.min(1, (share - FALLS.from) / (FALLS.to - FALLS.from)));
    for (const { leaf, side } of leaves) leaf.rotation.y = side * OPEN * (1 - t * t); // they fall faster and faster
  }

  return { group, step };
}
