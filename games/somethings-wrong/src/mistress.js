// "Woh": every mistake brings her one place nearer. She only ever moves in the dark. After the last one she is upon us, unveiled.
import { MathUtils, PointLight, Vector3 } from 'three';

export const DOOR_WITH_HER = 100; // degrees
const FACE = new Vector3(0, 1.76, 0); // the middle of her head, on the figure
const LUNGE = { from: 0.8, to: 0.335, seconds: 0.17, creep: 0.02 }; // metres from the eyes; creep: metres a second when she is there
const ABOVE = 0.07; // metres: she looks down on us
const MOUTH = { from: 0.3, seconds: 0.22 }; // it tears open while she comes
const HEAD = { turn: 0.12, tilt: 0.1, tremble: 0.022, speed: 27 }; // radians
const LAMP = { colour: 0xcfe0ff, candela: 0.42, reach: 1.6, at: new Vector3(0.12, -0.33, 0.42) }; // cold, from below: where from her face

/**
 * figure: the scene of mistress.glb, places: hers in this room, after one, two and three mistakes.
 * Returns { figure, lamp, standAt(mistakes), scream(eyes, seconds) }. The lamp belongs into the scene, even while it is out:
 * with one light more or less every material is made anew, and the picture stops.
 */
export function createMistress(figure, places) {
  const veil = figure.getObjectByName('veil');
  const hair = figure.getObjectByName('hair');
  const mouths = []; // the parts that the shape key "scream" moves
  figure.traverse((part) => {
    if (part.isMesh) part.castShadow = part.receiveShadow = part.name !== 'veil';
    if (part.morphTargetInfluences) mouths.push(part.morphTargetInfluences);
  });
  const lamp = new PointLight(LAMP.colour, 0, LAMP.reach, 2);
  standAt(0);

  function standAt(mistakes) {
    unveil(false);
    const place = places[mistakes - 1];
    figure.visible = Boolean(place);
    if (!place) return;
    figure.position.set(place.x, place.y ?? 0, place.z);
    figure.rotation.set(0, MathUtils.degToRad(place.turn ?? 0), 0);
  }

  function unveil(isBare) {
    veil.visible = !isBare;
    hair.visible = isBare; // nobody sees it under the veil, and it is a third of the work of drawing her
    lamp.intensity = isBare ? LAMP.candela : 0;
    openMouth(0);
  }

  function openMouth(share) {
    for (const mouth of mouths) mouth[0] = share;
  }

  /** eyes: where the player's are, seconds: since she began. Returns the middle of her face. standAt ends it. */
  function scream(eyes, seconds) {
    const lunge = 1 - (1 - Math.min(seconds / LUNGE.seconds, 1)) ** 3;
    const distance = MathUtils.lerp(LUNGE.from, LUNGE.to, lunge) - LUNGE.creep * seconds;
    const face = new Vector3(eyes.x, eyes.y + ABOVE, eyes.z - distance);
    unveil(true);
    openMouth(MathUtils.lerp(MOUTH.from, 1, Math.min(seconds / MOUTH.seconds, 1)));
    figure.visible = true;
    figure.rotation.set(0, HEAD.turn, HEAD.tilt + HEAD.tremble * Math.sin(HEAD.speed * seconds));
    figure.position.copy(face).sub(FACE.clone().applyEuler(figure.rotation));
    lamp.position.copy(face).add(LAMP.at);
    return face;
  }

  return { figure, lamp, standAt, scream };
}
