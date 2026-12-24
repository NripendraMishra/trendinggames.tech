// "Woh": every mistake brings her one place nearer. She only ever moves in the dark.
import { MathUtils } from 'three';

export const DOOR_WITH_HER = 100; // degrees

/** figure: the scene of mistress.glb, places: hers in this room, after one, two and three mistakes. Returns { figure, standAt(mistakes) }. */
export function createMistress(figure, places) {
  figure.traverse((part) => {
    if (part.isMesh) part.castShadow = part.receiveShadow = part.name !== 'veil';
  });
  figure.getObjectByName('hair').visible = false; // nobody sees it under the veil, and it is a third of the work of drawing her
  standAt(0);

  function standAt(mistakes) {
    const place = places[mistakes - 1];
    figure.visible = Boolean(place);
    if (!place) return;
    figure.position.set(place.x, place.y ?? 0, place.z);
    figure.rotation.y = MathUtils.degToRad(place.turn ?? 0);
  }

  return { figure, standAt };
}
