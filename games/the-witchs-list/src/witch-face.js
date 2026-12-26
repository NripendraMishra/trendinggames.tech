// The witch's face right before the thief's eyes, lit from below: the last thing they see, see deaths.js.
import { MathUtils, PointLight, Scene, Vector3 } from 'three';
import { createOverlay } from './overlay.js';

const EYES = new Vector3(0, 1.4, 0.3); // between hers, in the model
const BENDS = 0.12; // radians: how far her head is raised again, she looks up from under her brows
const LAMP = { colour: 0xffb060, candela: 0.3, reach: 0.75, at: new Vector3(0.05, -0.24, 0.2) }; // from her eyes; a flame that one does not see
const ABOVE = -0.02; // metres: her eyes stand in the upper third
const SHAKE = { turn: 0.16, tilt: -0.13, laughs: 0.028, speed: 21, nears: 0.03 }; // radians
const FLICKERS = 0.18;

/** model: a copy of the witch, for this scene alone. Returns { scene, step(face), draw(renderer, camera) }; face: see deaths.js. */
export function createWitchFace(model) {
  const scene = new Scene();
  const { draw } = createOverlay(scene);
  const lamp = new PointLight(LAMP.colour, LAMP.candela, LAMP.reach, 2);
  model.getObjectByName('shawl').removeFromParent(); // from below one would look into its hood, which is open at the top
  scene.add(model, lamp);
  const mouths = [];
  model.traverse((part) => part.morphTargetInfluences && mouths.push(part));
  const middle = new Vector3();

  function step({ light, near, mouth, seconds }) {
    const laughs = Math.sin(SHAKE.speed * seconds) * (0.6 + 0.4 * Math.sin(seconds * 5.3));
    for (const part of mouths) part.morphTargetInfluences[0] = MathUtils.clamp(mouth + 0.1 * laughs, 0, 1);
    model.rotation.set(-BENDS + SHAKE.laughs * laughs, SHAKE.turn * (0.5 + near), SHAKE.tilt + SHAKE.nears * Math.sin(seconds * 2.2));
    middle.set(0, ABOVE, -near);
    model.position.copy(middle).sub(EYES.clone().applyEuler(model.rotation));
    lamp.position.copy(middle).add(LAMP.at);
    lamp.intensity = LAMP.candela * light * (1 - FLICKERS * (0.5 + 0.5 * Math.sin(seconds * 31) * Math.sin(seconds * 13)));
  }

  step({ light: 1, near: 0.5, mouth: 0, seconds: 0 });
  return { scene, step, draw };
}
