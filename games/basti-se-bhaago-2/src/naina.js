// Naina's figure (art/naina.blend), put where the rules say she is (haunting.js): by the road, running after the car, on
// one of its seats, at its windows or at the driver's face. Her head follows the driver, and she moves in jerks.
import * as THREE from 'three';

const HEAD_TURN_MAX = 1.35; // radians: further than is comfortable
const HEAD_SPEED = { road: 2.2, seat: 3.6 }; // per second: slow, always a little behind
const BODY_SPEED = 5; // per second: how fast she turns round to run after the car
const LIT_SHADE = 0.42;
const FADE = 0.25; // seconds from one action into the next
// behind the car there are no headlights: a pale light of her own, or the mirror would not show her. It turns red as
// she comes into the tail lights
const GLOW = { pale: new THREE.Color('#9fb4d8'), red: new THREE.Color('#e0584a'), redFrom: 22, redFull: 6, redShare: 0.5 }; // metres behind
const UP = new THREE.Vector3(0, 1, 0);
const APPROACH = 32; // metres: she stands facing a car that far away
// mouth: how far open. slams: the head's place in the car's space, hard against a window from outside, and where it comes from; faces, leans: radians.
// closer: in front of the car, [from this age (seconds), z], nearer each time the lights come back.
//  glow: how strong her own light is. at: in the car's own space, on the seat. waits: seconds before she turns to the driver. turned: radians that she sits towards the driver all the while.
// close: once she is so near the car's middle (metres), instead of the usual. isOnRoad: in spite of her lamp.
// lamp: where the dials' light goes, so that her face is seen: { x, y, z, intensity }
const PLACES = {
  standing: { action: 'Lift', mouth: 0 },
  chasing: { action: 'Run', mouth: 0.55, pace: 1.25, glow: 0.75 },
  beside: { action: 'Run', mouth: 0.3, pace: 1.4, glow: 0.6 },
  sideWindow: { action: 'Press', mouth: 1, glow: 0.2, slams: { from: [1.9, 1.0, -0.5], to: [1.0, 1.1, -0.1] }, faces: -Math.PI / 2, lamp: { x: 0.62, y: 1.0, z: -0.25, intensity: 0.34 } },
  glass: { action: 'Press', mouth: 1, glow: 0.2, slams: { from: [0.3, 1.6, -2.6], to: [0.3, 1.13, -0.84] }, faces: 0, leans: -0.42, lamp: { x: 0.2, y: 1.0, z: -0.45, intensity: 0.3 } },
  ahead: { action: 'Stare', mouth: 0.5, glow: 0.42, leans: -0.3, closer: [[0, -6], [1.6, -4.2], [2.25, -2.75]], x: 0.2, lamp: { x: 0.25, y: 1.15, z: -2.15, intensity: 0.5 } },
  creeping: { action: 'Stare', mouth: 0.2, glow: 0.42, isOnRoad: true, close: { within: 2, leans: -0.36, mouth: 1 }, lamp: { x: 0.2, y: 1.25, z: -1.35, intensity: 1.1 } },
  backSeat: { action: 'Sit', mouth: 0, at: [0.1, -0.25, 1.05], waits: 0, glow: 0.35, lamp: { x: 0.1, y: 1.05, z: 0.4, intensity: 1.1 } },
  sideSeat: { action: 'Sit', mouth: 0, at: [-0.4, -0.36, -0.06], waits: 0.15, lamp: { x: 0.05, y: 1.0, z: -0.3, intensity: 0.2 } },
  rides: { action: 'Sit', mouth: 0, at: [-0.46, -0.34, -0.22], turned: 0.75, waits: 3, lamp: { x: 0.02, y: 1.08, z: -0.36, intensity: 0.3 } },
  wheel: { action: 'Press', mouth: 0.8, glow: 0.2, slams: { from: [-0.66, 1.05, 0.05], to: [-0.14, 1.06, -0.26] }, faces: 1.1, leans: -0.2, lamp: { x: 0.12, y: 1.12, z: -0.3, intensity: 0.4 } },
  seatScream: { action: 'Grab', mouth: 1, glow: 0.2, slams: { from: [-0.6, 1.0, -0.1], to: [-0.1, 1.17, -0.16] }, faces: 1.25, leans: -0.45, lamp: { x: 0.12, y: 1.0, z: -0.12, intensity: 0.4 } },
  // the endings. dress: her clothes can be told from her skin: worn, until she gets their colours back
  quiet: { action: 'Sit', mouth: 0, dress: 1, glow: 0.12, at: [-0.46, -0.34, -0.22], turned: 0.2, waits: Infinity, lamp: { x: -0.08, y: 1.16, z: -0.5, intensity: 0.8 } },
  asks: { action: 'Sit', mouth: 0, dress: 1, at: [-0.46, -0.34, -0.22], turned: 0.2, waits: 1, glow: 0.12, lamp: { x: -0.06, y: 1.2, z: -0.52, intensity: 0.8 } },
  strays: { action: 'WalkHome', mouth: 0, waits: Infinity, dress: 1, pace: 0.55 },
  receives: { action: 'Stand', mouth: 0, waits: 0, dress: 1 },
  walksHome: { action: 'WalkHome', mouth: 0, waits: Infinity, dress: 1 },
  farewell: { action: 'Farewell', mouth: 0, waits: 0.4, dress: 1 },
  // the other ending, once the driver is dead
  gloats: { action: 'Sit', mouth: 0.35, dress: 1, at: [-0.46, -0.34, -0.22], turned: 0.5, waits: 1.1, glow: 0.16, lamp: { x: -0.1, y: 1.2, z: -0.5, intensity: 0.8 } },
  windscreen: { action: 'Grab', mouth: 1, waits: 0, lamp: { x: 0.35, y: 1.05, z: -0.12, intensity: 0.55 } },
};
// the lunge: how far her head is from the driver's eyes, metres, and how long it takes, seconds
const SLAM = 0.09; // seconds
const EYES_GLOW = 0.55; // always: two white points in the dark
const GHOST = { eyes: 0, hair: 0, face: 0, dress: 0 }; // what she has got back
const JERK = { least: 0.02, most: 0.14, places: ['standing', 'beside', 'ahead', 'creeping', 'sideWindow', 'glass'] }; // seconds she is held still between two moves
// alive, she has no mud on her: what the colours painted on her turn into
const ALIVE = { Skin: new THREE.Color(0.62, 0.36, 0.23), Saree: new THREE.Color(0.95, 0.92, 0.85), Blouse: new THREE.Color(0.5, 0.1, 0.07), Pallu: new THREE.Color(0.6, 0.13, 0.08) };
const WORN = { Saree: new THREE.Color(0.4, 0.37, 0.32), Blouse: new THREE.Color(0.15, 0.1, 0.08), Pallu: new THREE.Color(0.22, 0.17, 0.14) }; // the same, brown with age and mud
// her eyes are blind and white; these are the places of the two irises in their texture
const IRIS = `#include <color_fragment>
float iris = min(distance(vMapUv, vec2(0.707, 0.297)), distance(vMapUv, vec2(0.292, 0.709)));
diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.16, 0.07, 0.03), vec3(1.5), smoothstep(0.104, 0.116, iris)), eyesShare);`;
const GOES_ON = { chasing: 'standing', farewell: 'walksHome', receives: 'strays', walksHome: 'receives' }; // from where she does not jump
const DARK_PARTS = ['Hair', 'Strands']; // these have no light of their own
const MOUTH_INSIDE = { aside: 0.032, low: 1.42, high: 1.495, back: 0.02, lips: 0.12 }; // metres, in the model's rest pose
const LUNGE = { from: 2.2, to: 0.5, lasts: 0.4, below: 0.03 };

/** gltf: the loaded naina.glb. outside, cabin: what she is put into, on the road and in the car. Call setPlace before update. */
export function createNaina(gltf, outside, cabin) {
  const group = gltf.scene;
  group.rotation.order = 'YXZ'; // she leans back from wherever she faces
  const mouths = [];
  const skins = []; // all that glows
  const brows = [];
  const feet = []; // turns them round
  // see ending.js. colours: of her clothes, WORN to ALIVE
  const fate = { eyes: { value: 0 }, face: { value: 0 }, dress: { value: 0 }, gone: { value: 0 }, hair: { value: 0 }, colours: Object.fromEntries(Object.keys(WORN).map((name) => [name, { value: new THREE.Color() }])) };
  group.traverse((part) => {
    if (part.isMesh) prepare(part, fate);
    if (part.isMesh && !DARK_PARTS.includes(part.material.name)) skins.push(part.material);
    if (part.morphTargetDictionary && part.material.name === 'Skin') darkenMouth(part.geometry.attributes);
    if (part.morphTargetDictionary?.FeetForward !== undefined) feet.push((turned) => turnFeet(part, turned));
    if (part.morphTargetDictionary?.Calm !== undefined) brows.push(part);
    if (part.morphTargetDictionary?.MouthOpen !== undefined) mouths.push((open) => (part.morphTargetInfluences[part.morphTargetDictionary.MouthOpen] = open));
  });
  outside.add(group);
  const mixer = new THREE.AnimationMixer(group);
  const actions = Object.fromEntries(gltf.animations.map((clip) => [clip.name, mixer.clipAction(clip)]));
  for (const once of [actions.Grab, actions.Farewell]) once.setLoop(THREE.LoopOnce).clampWhenFinished = true;
  const head = group.getObjectByName('head');
  const pallu = group.getObjectByName('Naina_Pallu');
  const strands = group.getObjectByName('Naina_Strands'); // the wet hair over her face
  let road = null;
  let ground = null;
  let current = null; // the action
  let place = null;
  let headYaw = 0;
  let mouth = 0;
  let held = 0; // seconds since she last moved
  let holds = 0; // seconds until she may again
  const headRest = new THREE.Quaternion();

  const headPlace = new THREE.Vector3();
  const neckUp = new THREE.Vector3();
  const neckTurn = new THREE.Quaternion();
  const turn = new THREE.Quaternion();

  /** view: from haunting.js. gap: metres she is behind the car. camera: the driver's eyes, a child of the cabin. eye: where they are in the world. */
  function update(view, gap, dt, camera, eye) {
    group.visible = !['none', 'dark'].includes(view.place);
    pallu.visible = !['windscreen', 'glass'].includes(view.place); // it would hang through the dashboard
    if (!group.visible) return (place = null);
    group.rotation.x = 0;
    const { action, waits = 0, at, turned = 0, slams, closer, close } = PLACES[view.place];
    const isClose = !!close && -gap < close.within;
    // the same place twice: after a retry
    const isThereAtOnce = (view.place !== place || view.age < dt) && enter(view.place, action);
    move(dt, isThereAtOnce);
    mouth += ((isClose ? close.mouth : PLACES[view.place].mouth) - mouth) * (1 - Math.exp(-dt * 9));
    mouths.forEach((open) => open(mouth));
    const { back = GHOST, gone = 0 } = view;
    feet.forEach((turnTo) => turnTo(view.feet ?? 0));
    for (const { morphTargetInfluences: shapes, morphTargetDictionary: { Calm } } of brows) shapes[Calm] = back.face;
    fate.face.value = back.face;
    fate.eyes.value = back.eyes;
    fate.dress.value = PLACES[place].dress ?? 0;
    for (const [name, { value }] of Object.entries(fate.colours)) value.lerpColors(WORN[name], ALIVE[name], back.dress);
    fate.gone.value = gone;
    strands.visible = back.hair < 1;
    fate.hair.value = back.hair;
    const red = view.place !== 'chasing' ? 0 : 1 - THREE.MathUtils.smoothstep(gap, GLOW.redFull, GLOW.redFrom);
    for (const skin of skins) {
      skin.emissive.lerpColors(GLOW.pale, GLOW.red, red);
      const own = (PLACES[place].glow ?? 0) * (1 - red * (1 - GLOW.redShare));
      skin.emissiveIntensity = skin.name === 'Eyes' ? Math.max(own, EYES_GLOW * (1 - back.eyes)) : own;
    }
    if (view.place === 'windscreen') lunge(view.age, camera);
    else if (slams) slam(view.age, PLACES[place]);
    else if (closer) {
      const [, z] = closer.findLast(([from]) => view.age >= from);
      group.position.set(PLACES[place].x, 0, z);
      group.rotation.set(PLACES[place].leans, 0, 0); // facing the driver, bent back, or the hair hides her face
    } else if (at) {
      group.position.set(...at);
      group.rotation.y = Math.PI - turned; // the way the car goes
    } else if (view.at) {
      group.position.set(view.at.x, view.at.y, view.at.z);
      group.rotation.y = view.at.heading + Math.PI;
    } else placeOnRoad(view, dt, isThereAtOnce);
    if (isClose) group.rotation.x = close.leans;
    group.updateWorldMatrix(true, true);
    if (view.place !== 'windscreen' && !slams) turnHead(dt, eye, view.age >= waits);
  }

  /** Returns whether she is simply there, rather than going on from where she was. */
  function enter(to, name) {
    const isJump = GOES_ON[to] !== place; // anywhere else she is just there
    place = to;
    (PLACES[to].lamp && !PLACES[to].isOnRoad ? cabin : outside).add(group);
    const action = actions[name];
    if (action !== current) {
      action.reset().play().setEffectiveTimeScale(PLACES[to].pace ?? 1);
      if (current && !isJump) current.crossFadeTo(action, FADE);
      else if (current) current.stop();
      current = action;
    }
    if (!isJump) return false;
    headYaw = 0;
    mouth = to === 'windscreen' ? 0 : PLACES[to].mouth;
    return true;
  }

  function placeOnRoad({ s, offset }, dt, isThereAtOnce) {
    const beyond = Math.abs(offset) - road.halfWidthAt(s);
    const here = beyond > 0.5 ? ground.at(s, Math.sign(offset), beyond) : road.at(s, offset);
    const { heading } = road.at(s);
    group.position.set(here.x, here.y, here.z);
    const from = road.at(s - APPROACH);
    const facing = ['standing', 'creeping'].includes(place) ? Math.atan2(from.x - here.x, from.z - here.z) : heading + Math.PI;
    const off = facing - group.rotation.y;
    group.rotation.y += Math.atan2(Math.sin(off), Math.cos(off)) * (isThereAtOnce ? 1 : 1 - Math.exp(-BODY_SPEED * dt));
  }

  /** On with her action, smoothly or in jerks: held still for a moment, then all the missed movement at once. */
  function move(dt, isThereAtOnce) {
    held += dt;
    if (JERK.places.includes(place) && !isThereAtOnce && held < holds) return head.quaternion.copy(headRest);
    mixer.update(held);
    headRest.copy(head.quaternion); // before it is turned to the driver
    held = 0;
    holds = JERK.least + Math.random() * (JERK.most - JERK.least);
  }

  /** Her head hits the window from outside and stays there. */
  function slam(age, { slams: { from, to }, faces, leans = 0 }) {
    const share = Math.min(age / SLAM, 1) ** 2;
    group.rotation.set(leans, faces, 0);
    group.position.set(0, 0, 0);
    group.updateWorldMatrix(true, true);
    cabin.worldToLocal(head.getWorldPosition(headPlace));
    group.position.set(...from.map((value, i) => value + (to[i] - value) * share)).sub(headPlace);
  }

  /** Her face flies at the driver's, wherever the driver is looking. */
  function lunge(age, camera) {
    const share = Math.min(age / LUNGE.lasts, 1);
    const away = LUNGE.from + (LUNGE.to - LUNGE.from) * share * share;
    const yaw = camera.rotation.y;
    group.rotation.y = yaw;
    group.position.set(0, 0, 0);
    group.updateWorldMatrix(true, true);
    cabin.worldToLocal(head.getWorldPosition(headPlace));
    const { x, y, z } = camera.position;
    group.position.set(x - Math.sin(yaw) * away - headPlace.x, y - LUNGE.below - headPlace.y, z - Math.cos(yaw) * away - headPlace.z);
  }

  function turnHead(dt, eye, isLooking) {
    const to = group.worldToLocal(headPlace.copy(eye));
    const wanted = isLooking ? THREE.MathUtils.clamp(Math.atan2(to.x, to.z), -HEAD_TURN_MAX, HEAD_TURN_MAX) : 0;
    headYaw += (wanted - headYaw) * (1 - Math.exp(-(place === 'sideSeat' ? HEAD_SPEED.seat : HEAD_SPEED.road) * dt));
    // about the world's up, whatever the neck is doing: up taken into the neck's own space
    head.parent.getWorldQuaternion(neckTurn).invert();
    neckUp.copy(UP).applyQuaternion(neckTurn).normalize();
    head.quaternion.premultiply(turn.setFromAxisAngle(neckUp, headYaw));
  }

  /** Where the dials' light should go for her, or null. */
  const lamp = () => PLACES[place]?.lamp ?? null;

  return { group, head, update, lamp, setPlace: (world) => ({ road, ground } = world) };
}

/** The model's mouth is as pale inside as her cheeks: open, it looked stopped up instead of hollow. */
function darkenMouth({ position, color }) {
  const { aside, low, high, back, lips } = MOUTH_INSIDE;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    if (Math.abs(x) < aside && y > low && y < high && z > back && z < lips) color.setXYZ(i, 0.01, 0.004, 0.004);
  }
}

/** See art/naina_feet.py: the two shapes together are a real turn. share: 0 backwards, 1 the right way round. */
function turnFeet({ morphTargetInfluences: shapes, morphTargetDictionary: { FeetForward, FeetSide } }, share) {
  shapes[FeetForward] = (1 - Math.cos(share * Math.PI)) / 2;
  shapes[FeetSide] = Math.sin(share * Math.PI);
}

function prepare(part, fate) {
  part.castShadow = part.receiveShadow = true;
  part.frustumCulled = false; // the bounds are the rest pose's
  const { name } = part.material;
  const alive = fate.colours[name] ?? { value: ALIVE[name] ?? null };
  // white cloth in headlights burns out and the mud on it is lost: darker here than in Blender
  if (!DARK_PARTS.includes(part.material.name)) {
    part.material.color.setScalar(LIT_SHADE);
    part.material.emissiveMap = part.material.map;
    // her own light shows her colours and the mud too, or she would be a flat shape
  }
  const isLit = !DARK_PARTS.includes(part.material.name);
  part.material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { aliveShare: name === 'Skin' ? fate.face : fate.dress, goneShare: fate.gone, partShare: part.name.includes('Strands') ? fate.hair : fate.gone });
    if (alive.value) shader.uniforms.alive = alive;
    let code = `uniform float aliveShare, goneShare, partShare;\n${alive.value ? 'uniform vec3 alive;\n' : ''}${shader.fragmentShader}`;
    const painted = alive.value ? 'mix(vColor.rgb, alive, aliveShare)' : 'vColor.rgb';
    if (isLit) code = code.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance *= ${painted};`);
    if (alive.value) code = code.replace('#include <color_fragment>', `diffuseColor.rgb *= ${painted};`);
    if (name === 'Eyes') {
      code = code.replace('uniform float', 'uniform float eyesShare;\nuniform float').replace('#include <color_fragment>', IRIS);
      shader.uniforms.eyesShare = fate.eyes;
    }
    // she turns into light, and goes grain by grain
    code = code.replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, vec3(1.7, 1.15, 0.6), smoothstep(0.0, 0.5, goneShare));\n#include <opaque_fragment>');
    code = code.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) < max(goneShare, partShare)) discard;');
    shader.fragmentShader = code;
  };
  part.material.customProgramCacheKey = () => `naina ${isLit} ${!!alive.value} ${name === 'Eyes'}`;
  if (['Hair', 'Brow'].includes(part.material.name)) {
    // cut out, not blended: the strands sort correctly; alpha to coverage keeps their edges soft
    Object.assign(part.material, { transparent: false, alphaTest: 0.3, alphaToCoverage: true, depthWrite: true });
  }
}
