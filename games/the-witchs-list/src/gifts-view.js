// The four things as they leave the thief's bag at the end, see endings.js: into the witch's open hand, or into the flame of her candle.
import { Box3, Group, Vector3 } from 'three';
import { WANTED } from './chain.js';
import { ROOMS } from './plan.js';

const FROM = new Vector3(-0.3, -0.42, -0.42); // from the eyes: out of the bag, below what one sees
const RISES = 0.09; // metres: the way is a bow
const BURNING = { arrives: 0.58, begins: 0.42, shrinks: 0.66, size: 0.72 }; // shares of the time that it has, see endings.js; size: beside the one in the witch's hand
/** size: metres, the longest side. in the hand: place from the middle of her palm (x to her left, z ahead of her) and turn, in degrees. */
const GIFTS = {
  diary: { size: 0.19, at: [0, 0, 0.0], turn: [0, 8, 0] },
  comb: { size: 0.15, at: [0.012, 0.036, 0.035], turn: [0, 50, 0] },
  doll: { size: 0.2, at: [0, 0.04, -0.045], turn: [-8, 10, 0] },
  ring: { size: 0.034, at: [-0.02, 0.05, 0.06], turn: [0, 30, 0] },
};
const EMBER = [1, 0.22, 0.03];
const GLARE = { reach: 0.42, fading: 1.45 }; // nearer than so many metres to the flame a thing would be burned out white in the picture; fading: as the light in lights.js

const smooth = (t) => { const s = Math.max(0, Math.min(1, t)); return s * s * (3 - 2 * s); };
const propOf = (id) => ROOMS.flatMap(({ things }) => things).find(({ find }) => find === id).prop;

/** things: see things.js. Returns { group, bring(): gets the four ready, step(scene, eye, palm, flame) }; scene: see endings.js, or another or null; eye: the camera,
 * palm: a group in the witch's hand, flame: where that of the candle is, both in the house. */
export function createGiftsView(things) {
  const group = new Group();
  const gifts = new Map();
  let isComing = false;
  const [from, to] = [new Vector3(), new Vector3()];

  async function bring() {
    if (isComing) return;
    isComing = true;
    await Promise.all(WANTED.map(async (id) => gifts.set(id, wrap(await things.take(propOf(id)), GIFTS[id]))));
    group.add(...[...gifts.values()].map(({ holder }) => holder));
  }

  function step(scene, eye, palm, flame) {
    const going = scene?.things;
    group.visible = Boolean(going) && !scene.isAlone;
    if (!group.visible) return;
    for (const [id, gift] of gifts) {
      const share = going.shares[id];
      gift.holder.visible = share > 0 && (going.to === 'hand' || share < 1);
      if (!gift.holder.visible) continue;
      eye.localToWorld(from.copy(FROM));
      if (going.to === 'hand') give(gift, share, palm);
      else burn(gift, share, flame);
    }
  }

  function give({ holder, place, turn }, share, palm) {
    palm.localToWorld(to.fromArray(place));
    holder.position.lerpVectors(from, to, smooth(share));
    holder.position.y += RISES * Math.sin(Math.PI * smooth(share));
    palm.getWorldQuaternion(holder.quaternion).multiply(turn);
    glow(holder, 0);
    holder.scale.setScalar(1);
  }

  /** It comes up to the flame, turns black, glows and is gone. */
  function burn({ holder }, share, flame) {
    const comes = smooth(share / BURNING.arrives);
    const burns = smooth((share - BURNING.begins) / (0.92 - BURNING.begins));
    holder.position.lerpVectors(from, flame, comes);
    const glare = Math.min(1, holder.position.distanceTo(flame) / GLARE.reach) ** GLARE.fading;
    holder.position.y += 0.015 * comes;
    holder.rotation.set(0.5, Math.PI + 0.8 * share, 0.5 * share);
    holder.scale.setScalar(BURNING.size * (1 - 0.92 * smooth((share - BURNING.shrinks) / (1 - BURNING.shrinks))));
    glow(holder, burns, glare);
  }

  return { group, bring, step };
}

/** A copy with materials of its own, its middle at 0 and its foot at 0. */
function wrap(model, { size, at, turn }) {
  const copy = model.clone();
  copy.position.set(0, 0, 0);
  copy.rotation.set(0, 0, 0);
  copy.traverse((part) => {
    if (!part.isMesh) return;
    part.material = part.material.clone();
    part.userData.colour = part.material.color.clone();
    part.castShadow = false; // right at the flame it would darken the whole house
    part.frustumCulled = false;
  });
  const box = new Box3().setFromObject(copy);
  const [middle, sides] = [box.getCenter(new Vector3()), box.getSize(new Vector3())];
  const share = size / Math.max(sides.x, sides.y, sides.z);
  copy.position.set(-middle.x, -box.min.y, -middle.z);
  const inner = new Group().add(copy);
  inner.scale.setScalar(share);
  const holder = new Group().add(inner);
  holder.visible = false;
  const turned = new Group();
  turned.rotation.set(...turn.map((degrees) => (degrees * Math.PI) / 180));
  return { holder, place: at, turn: turned.quaternion.clone() };
}

/** burns: 0 as it was, 1 a coal. share: of the light that falls on it. */
function glow(holder, burns, share = 1) {
  holder.traverse(({ material, userData }) => {
    if (!material) return;
    material.color.copy(userData.colour).multiplyScalar(Math.max(0.004, share) * (1 - 0.95 * burns));
    material.emissive?.setRGB(...EMBER).multiplyScalar(0.3 * burns ** 2);
  });
}
