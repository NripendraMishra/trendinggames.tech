// "Woh": every mistake brings her one place nearer. She only ever moves in the dark.
import { MathUtils } from 'three';

const PLACES = [
  null, // no mistake yet: not to be seen
  { x: -1.53, y: 0.1, z: -3.02, turn: 18 }, // outside the window
  { x: 2.02, z: -2.72, turn: -22 }, // in the door
  { x: 0.02, z: 2.35, turn: 0 }, // in front of the player
];
export const DOOR_WITH_HER = 100; // degrees

/** figure: the scene of mistress.glb. Returns { standAt(mistakes) }. */
export function createMistress(figure) {
  figure.traverse((part) => {
    if (part.isMesh) part.castShadow = part.receiveShadow = part.name !== 'veil';
  });
  standAt(0);

  function standAt(mistakes) {
    const place = PLACES[mistakes];
    figure.visible = place !== null;
    if (!place) return;
    figure.position.set(place.x, place.y ?? 0, place.z);
    figure.rotation.y = MathUtils.degToRad(place.turn);
  }

  return { standAt };
}
