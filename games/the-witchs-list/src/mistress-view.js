// The mistress as one sees her: she glides, her cloth trails, her head turns before she does, her arms rise when she hunts. And her
// face, unveiled, when she has caught the thief: drawn after the house and over it, like the hands.
import { Group, MathUtils, PointLight, Scene, Vector3 } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createDraught, hang } from './cloth.js';
import { HER_PACE } from './mistress.js';
import { createOverlay } from './overlay.js';
import { floorAt } from './plan.js';

const NECK = new Vector3(0, 1.56, 0); // her head turns round it, and the veil with it
const LEAN = 0.17; // radians, in a hunt
const STOOPS = 0.17; // metres: before a hiding place, to look in
const TRAIL = 0.17; // metres that the hem stays behind, at a metre a second
const HEAD = { most: 0.95, tilt: 0.16, seconds: 11 }; // radians
const RIM = { inTheLight: 0.05, inTheDark: 0.16, ghost: 0.38 }; // ghost: she stands where no candle shines, and is seen only for a moment
const VEIL = 0.9; // a hint of a face
const REACH_FROM = 7; // metres: so near she stretches out her arms
const SOFT = { head: 5, arms: 5, lean: 3, trail: 4 };

const FACE = new Vector3(0, 1.76, 0); // the middle of her head
const LUNGE = { from: 0.8, to: 0.335, seconds: 0.17, creep: 0.015 }; // metres from the eyes; creep: metres a second when she is there
const ABOVE = 0.035; // metres: she looks down on us
const MOUTH = { from: 0.3, seconds: 0.22 }; // it tears open while she comes
const SHAKE = { turn: 0.12, tilt: 0.1, tremble: 0.022, speed: 27 }; // radians
const LAMP = { colour: 0xcfe0ff, candela: 0.42, reach: 1.6, at: new Vector3(0.12, -0.33, 0.42) }; // cold, from below: where from her face

const between = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle)); // -PI to PI

/** Returns { figure, face (a scene), step(dt, mistress, thief, isDark), scream(seconds), draw(renderer, camera) }. figure belongs into the house. mistress: see mistress.js, or in endings.js, with floor (out on the porch there is no room) and bows (radians that her head is bent), or in scares.js, with isGhost. */
export async function createMistressView() {
  const { scene: model } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('./models/mistress.glb');
  const draught = createDraught();
  hang(model.getObjectByName('gown').material, draught, { hem: 0, top: 1.05 });
  const veil = model.getObjectByName('veil');
  hang(veil.material, draught, { hem: 0.85, top: 1.5 });
  for (const name of ['gown', 'veil', 'arms']) model.getObjectByName(name).traverse((part) => { part.castShadow = true; }); // her head is under the veil

  const face = createFace(model.clone());
  veil.material.opacity = VEIL;
  model.getObjectByName('hair').removeFromParent(); // nobody sees it under the veil, and it is a third of the work of drawing her
  const head = new Group();
  head.position.copy(NECK);
  for (const part of [veil, model.getObjectByName('head')]) {
    part.position.sub(NECK);
    head.add(part);
  }
  model.add(head);
  const figure = new Group();
  figure.add(model);
  const arms = model.getObjectByName('arms');
  let [time, reach, lean, stoop] = [0, 0, 0, 0];
  const back = new Vector3(); // how far the hem stays behind, as she sees it

  function step(dt, { x, z, yaw, speed, mood, certainty, floor = floorAt(x, z), bows = 0, isGhost = false }, thief, isDark) {
    time += dt;
    const soft = (what) => 1 - Math.exp(-SOFT[what] * dt);
    const distance = Math.hypot(thief.x - x, thief.z - z);
    const isAfterThem = mood === 'hunts' || mood === 'startled';
    figure.position.set(x, floor, z);
    figure.rotation.y = yaw + Math.PI; // the model looks the other way
    lean += ((mood === 'hunts' ? LEAN : 0) - lean) * soft('lean');
    model.rotation.x = lean;
    stoop += ((mood === 'suspects' && speed < 0.1 ? STOOPS : 0) - stoop) * soft('lean');
    model.position.y = -stoop;

    const turn = MathUtils.clamp(between(Math.atan2(-(thief.x - x), -(thief.z - z)) - yaw), -HEAD.most, HEAD.most);
    const looks = isAfterThem ? 1 : Math.min(1, certainty * 4);
    head.rotation.x = bows;
    head.rotation.y += (turn * looks - head.rotation.y) * soft('head');
    head.rotation.z += ((mood === 'startled' ? 2.2 : 0.5 - 0.5 * Math.cos((time * 2 * Math.PI) / HEAD.seconds)) * HEAD.tilt - head.rotation.z) * soft('head');
    reach += ((mood === 'hunts' && distance < REACH_FROM ? 1 : 0) - reach) * soft('arms');
    for (const part of [arms, ...arms.children]) if (part.morphTargetInfluences) part.morphTargetInfluences[0] = reach;

    back.z += (-speed * TRAIL - back.z) * soft('trail');
    draught.trail.value.copy(back);
    draught.time.value = time;
    draught.stir.value = speed / HER_PACE.hunts;
    draught.rim.value = isGhost ? RIM.ghost : isDark ? RIM.inTheDark : RIM.inTheLight;
  }

  return { figure, face: face.scene, step, scream: face.scream, draw: face.draw };
}

/** Her face before the thief's eyes, see overlay.js. */
function createFace(figure) {
  const scene = new Scene();
  const { draw } = createOverlay(scene);
  const lamp = new PointLight(LAMP.colour, LAMP.candela, LAMP.reach, 2);
  figure.getObjectByName('veil').visible = false;
  scene.add(figure, lamp);
  const moving = { scream: [], reach: [] }; // the parts that a shape key moves
  figure.traverse((part) => {
    for (const name of Object.keys(moving)) if (part.morphTargetDictionary?.[name] !== undefined) moving[name].push(part);
  });
  const shape = (name, share) => { for (const part of moving[name]) part.morphTargetInfluences[part.morphTargetDictionary[name]] = share; };
  shape('reach', 1);
  const middle = new Vector3();

  /** seconds: since she caught the thief. */
  function scream(seconds) {
    const lunge = 1 - (1 - Math.min(seconds / LUNGE.seconds, 1)) ** 3;
    const distance = MathUtils.lerp(LUNGE.from, LUNGE.to, lunge) - LUNGE.creep * seconds;
    shape('scream', MathUtils.lerp(MOUTH.from, 1, Math.min(seconds / MOUTH.seconds, 1)));
    figure.rotation.set(0, SHAKE.turn, SHAKE.tilt + SHAKE.tremble * Math.sin(SHAKE.speed * seconds));
    middle.set(0, ABOVE, -distance);
    figure.position.copy(middle).sub(FACE.clone().applyEuler(figure.rotation));
    lamp.position.copy(middle).add(LAMP.at);
  }

  scream(0);
  return { scene, scream, draw };
}
