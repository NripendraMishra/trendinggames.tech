// The witch as one sees her: bent over her stick, a candle before her. She shuffles, breathes, looks at the thief, and her mouth moves when she speaks.
import { Group, MathUtils, Vector3 } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { candleBrass, createCandlestick } from './candlestick.js';
import { createFlame } from './flame.js';
import { MAIN_DOOR } from './plan.js';
import { createWitchFace } from './witch-face.js';

const FIST = new Vector3(-0.15, 1.06, 0.56); // round the candle, see art/witch.py
const PALM = new Vector3(-0.17, 1.082, 0.52); // of her open hand
const NECK = new Vector3(0, 1.31, 0.12);
const LIGHT = { from: new Vector3(-0.02, 0.06, 0.2), strength: 0.25 }; // from the flame towards who looks at her: right at the wick it would burn her face white. strength: beside the thief's 1
const WALK = { step: 0.27, up: 0.016, roll: 0.035 }; // metres and radians
const BREATH = { seconds: 3.4, lean: 0.009 };
const HEAD = { turn: 0.07, tilt: 0.045, seconds: 5.3, nod: 0.05 }; // radians
const MOUTH = { least: 0.05, most: 0.36, soft: 18 }; // of her widest laugh, while she speaks

/** letShine: see lights.js. Returns { figure, fire: { place, strength } and candle (the place of her fist) in the house, palm (a group in
 * her open hand, z ahead of her), step(dt, scene, camera, mouth), face (see witch-face.js) }; mouth: how far her voice opens it, 0 to 1, or undefined: nothing is heard; scene: see opening.js, deaths.js and endings.js, or null when she is not there. */
export async function createWitchView(letShine) {
  const { scene: model } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('./models/witch.glb');
  model.traverse((part) => { part.castShadow = part.receiveShadow = part.isMesh === true; });
  const [fist, openHand] = [model.getObjectByName('fist'), model.getObjectByName('palm')];
  openHand.visible = false;
  const face = createWitchFace(model.clone());
  const head = new Group();
  head.position.copy(NECK);
  for (const name of ['head', 'hair']) {
    const part = model.getObjectByName(name);
    part.position.sub(NECK);
    head.add(part);
  }
  const mouths = [];
  head.traverse((part) => part.morphTargetInfluences && mouths.push(part));
  const brass = candleBrass();
  letShine(brass);
  const stick = createCandlestick(brass);
  stick.group.position.copy(FIST);
  const flame = createFlame();
  const palm = new Group();
  palm.position.copy(PALM);
  model.add(head, stick.group, palm);
  const figure = new Group();
  figure.add(model, flame.mesh);
  const fire = { place: new Vector3(), strength: LIGHT.strength };
  const [candle, wick] = [new Vector3(), new Vector3()];
  let [time, open] = [0, 0]; // open: her mouth

  function step(dt, scene, camera, mouth) {
    figure.visible = scene !== null && scene.door > 0 && !scene.isAlone && !scene.face; // with her face one would see her twice
    if (!figure.visible) return;
    time += dt;
    const { away, turn = 0, grin, isTalking, isTaken, holdsOut = false } = scene;
    [fist.visible, openHand.visible] = [!holdsOut, holdsOut];
    figure.position.set(MAIN_DOOR.x, 0, MAIN_DOOR.z + away);
    figure.rotation.y = Math.PI + turn; // she looks into the house
    const foot = (away / WALK.step) * Math.PI;
    const breath = Math.sin((time * 2 * Math.PI) / BREATH.seconds);
    model.position.y = WALK.up * Math.abs(Math.sin(foot));
    model.rotation.set(BREATH.lean * breath, 0, WALK.roll * Math.sin(foot));
    const slow = (time * 2 * Math.PI) / HEAD.seconds;
    head.rotation.set(isTalking ? HEAD.nod * Math.sin(time * 3.1) * Math.sin(time * 1.3) : 0, HEAD.turn * Math.sin(slow), HEAD.tilt * Math.sin(slow * 0.62 + 1));
    const babble = Math.abs(Math.sin(time * 8.3) * Math.sin(time * 5.1 + 1));
    const speaks = isTalking ? MathUtils.lerp(MOUTH.least, MOUTH.most, mouth ?? babble) : 0;
    open += (Math.max(grin, speaks) - open) * (1 - Math.exp(-MOUTH.soft * dt));
    for (const part of mouths) part.morphTargetInfluences[0] = open;

    stick.group.visible = !isTaken;
    figure.updateWorldMatrix(true, true);
    stick.group.getWorldPosition(candle);
    stick.wick.getWorldPosition(wick);
    fire.strength = LIGHT.strength * (0.94 + 0.06 * Math.sin(time * 9.1) * Math.sin(time * 5.7));
    fire.place.copy(LIGHT.from).applyQuaternion(figure.quaternion).add(wick);
    flame.mesh.position.copy(figure.worldToLocal(wick));
    flame.mesh.position.y += 0.004;
    flame.mesh.quaternion.copy(figure.quaternion).invert().multiply(camera.quaternion);
    flame.set(time, isTaken ? 0 : 1, 0.25 * Math.sin(time * 1.7));
  }

  stick.shine(1);
  stick.ember(1);
  return { figure, fire, candle, palm, step, face };
}
