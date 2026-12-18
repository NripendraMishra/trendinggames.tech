// Moonlight with shadows that follow the car, the headlights with their faint beams, and slow mist over the road.
import * as THREE from 'three';
import { MOON_DIRECTION } from './sky.js';
import { createRandom } from './random.js';

const SHADOW_REACH = 34; // metres round the car
const MOON = 1.5;
const AIR = 0.75; // the light that comes from everywhere
const MORNING = { sun: 3.4, sunColour: new THREE.Color('#ffc08a'), air: 2.1, sky: new THREE.Color('#a9bddb'), ground: new THREE.Color('#6b5a48') };
const BEAM = { colour: '#ffe3b0', spread: 0.5, softEdge: 0.75, decay: 1.25 };
const LAMPS = { x: [-0.6, 0.6], y: 0.72, z: -2.25 };
// the lamps turn with the steering, or the inside of a hairpin stays dark
const SWIVEL = { most: 0.42, lag: 0.22 }; // radians at full steer, seconds
// seconds before a flicker ends in which the lamps are out: two blinks, far below what could harm anyone
const BLINKS = [[0.4, 0.26], [0.16, 0.06]];
const MIST_PUFFS = 26;
const MIST_OPACITY = 0.16;
const MIST_EVERY = 7.5; // metres of road, puff to puff
const MIST_BEHIND = 25; // metres behind the car: then a puff moves to the front of the line

/** Are the lamps out at this moment? flicker: seconds they still flicker. */
export const isBlinkedOut = (flicker) => BLINKS.some(([from, to]) => flicker < from && flicker > to);

/** shadow: { pixels, every (frames) }. Returns { group, follow(position), setStrength(share), setDawn(share, sun) }. sun: the way to it: in the morning the moon's light becomes the sun's. */
export function createMoonlight(shadow) {
  const group = new THREE.Group();
  const moon = new THREE.DirectionalLight('#a9c2f0', MOON);
  moon.castShadow = true;
  moon.shadow.mapSize.set(shadow.pixels, shadow.pixels);
  Object.assign(moon.shadow.camera, { left: -SHADOW_REACH, right: SHADOW_REACH, top: SHADOW_REACH, bottom: -SHADOW_REACH, near: 1, far: 190 });
  moon.shadow.bias = -0.0006;
  moon.shadow.normalBias = 0.05;
  const air = new THREE.HemisphereLight('#36507e', '#0e0f10', AIR);
  group.add(moon, moon.target, air);
  moon.shadow.autoUpdate = false;
  const night = { moon: moon.color.clone(), sky: air.color.clone(), ground: air.groundColor.clone() };
  const towards = MOON_DIRECTION.clone();
  let [strength, dawn] = [1, 0];
  let frame = 0;
  function follow(position) {
    // nearly all its shadows stand still, so they are drawn again only every few frames
    if (frame++ % shadow.every !== 0) return;
    moon.shadow.needsUpdate = true;
    moon.target.position.copy(position);
    moon.position.copy(position).addScaledVector(towards, 100);
  }
  function setStrength(share) {
    strength = share;
    shine();
  }
  function setDawn(share, sun) {
    dawn = share;
    towards.lerpVectors(MOON_DIRECTION, sun, share).normalize();
    shine();
  }
  function shine() {
    const { lerp } = THREE.MathUtils;
    moon.intensity = lerp(MOON * strength, MORNING.sun, dawn);
    moon.color.lerpColors(night.moon, MORNING.sunColour, dawn);
    air.intensity = lerp(AIR * strength, MORNING.air, dawn);
    air.color.lerpColors(night.sky, MORNING.sky, dawn);
    air.groundColor.lerpColors(night.ground, MORNING.ground, dawn);
  }
  return { group, follow, setStrength, setDawn };
}

/** The car's headlights, in the car's own space. shadow: { pixels, every (frames) }. Returns { group, setOn(isOn), setBeam({ reach, intensity }), update(steer, dt, flicker, power) }. */
export function createHeadlights(shadow) {
  const group = new THREE.Group();
  const beamMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { strength: { value: 1 } },
    vertexShader: `varying float vAlong; varying vec3 vNormalView, vView;
      void main() { vAlong = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.0); vView = normalize(-p.xyz); vNormalView = normalMatrix * normal; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform float strength; varying float vAlong; varying vec3 vNormalView, vView;
      void main() { float soft = pow(abs(dot(normalize(vNormalView), vView)), 2.5); gl_FragColor = vec4(vec3(1.0, 0.88, 0.68) * soft * pow(vAlong, 3.0) * 0.07 * strength, 1.0); }`,
  });
  const beams = LAMPS.x.map((x) => {
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 5.5, 20, 32, 1, true), beamMaterial);
    cone.rotation.x = Math.PI / 2; // the narrow end at the lamp
    cone.position.z = -10.05;
    const beam = new THREE.Group(); // turns about the lamp
    beam.position.set(x, LAMPS.y, LAMPS.z);
    beam.add(cone);
    group.add(beam);
    return beam;
  });
  // two beams are seen, but one wide light does the work: a second one costs time in every pixel
  const lamp = new THREE.SpotLight(BEAM.colour, 0, 90, BEAM.spread, BEAM.softEdge, BEAM.decay);
  lamp.position.set(0, LAMPS.y, LAMPS.z);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(shadow.pixels, shadow.pixels);
  lamp.shadow.autoUpdate = false;
  lamp.shadow.camera.near = 0.5;
  lamp.shadow.bias = -0.002;
  lamp.shadow.normalBias = 0.03;
  group.add(lamp, lamp.target);

  let turn = 0;
  let isOn = true;
  let frame = 0;
  let full = 0; // intensity
  function setBeam({ reach, intensity }) {
    lamp.distance = reach;
    full = intensity;
  }

  /** flicker: seconds the lamps still flicker. power: their strength, 0 to 1. */
  function update(steer, dt, flicker, power) {
    turn += (steer * SWIVEL.most - turn) * (1 - Math.exp(-dt / SWIVEL.lag));
    beams.forEach((beam) => (beam.rotation.y = turn));
    lamp.target.position.set(-Math.sin(turn) * 22, 0.1, LAMPS.z - Math.cos(turn) * 22); // dipped a little
    if (++frame % shadow.every === 0) lamp.shadow.needsUpdate = true; // with every 2, in the frames that do not draw the mirror
    const isLit = isOn && !isBlinkedOut(flicker);
    // the intensity, not visible: taking a light out of the scene would rebuild every material's shader
    const share = isLit ? power : 0;
    lamp.intensity = full * share;
    beamMaterial.uniforms.strength.value = share;
  }
  return { group, update, setBeam, setOn: (value) => (isOn = value) };
}

/** Thin mist in slow drifts. placeAt(s, k): where puff k hangs at distance s. opacity: of the thickest puff. Returns { group, update(time, eye, carAt, share) }. */
export function createMist(placeAt, opacity = MIST_OPACITY) {
  const random = createRandom(8);
  const map = mistTexture(random);
  const group = new THREE.Group();
  const puffs = Array.from({ length: MIST_PUFFS }, (_, k) => {
    const puff = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: '#7f95bb', transparent: true, depthWrite: false }));
    const size = 9 + random() * 9;
    puff.scale.set(size * 1.8, size * 0.6, 1);
    puff.userData = { s: null, home: null, phase: random() * 6.28 };
    group.add(puff);
    return puff;
  });
  const lineLength = MIST_PUFFS * MIST_EVERY;
  function update(time, eye, carAt, share) {
    puffs.forEach((puff, k) => {
      const rounds = Math.ceil((carAt - MIST_BEHIND - k * MIST_EVERY) / lineLength);
      const s = k * MIST_EVERY + rounds * lineLength;
      if (puff.userData.s !== s) Object.assign(puff.userData, { s, home: placeAt(s, k) });
      const { home, phase } = puff.userData;
      puff.position.set(home.x + Math.sin(time * 0.11 + phase) * 2.5, home.y + Math.sin(time * 0.17 + phase) * 0.2, home.z + Math.cos(time * 0.09 + phase) * 2);
      // fades out near the eye, or it would cover the windscreen; and at the far end, where it comes in
      const fadeIn = 1 - THREE.MathUtils.smoothstep(s - carAt, lineLength - MIST_BEHIND - 45, lineLength - MIST_BEHIND);
      puff.material.opacity = opacity * share * fadeIn * THREE.MathUtils.smoothstep(puff.position.distanceTo(eye), 7, 20);
    });
  }
  return { group, update };
}

function mistTexture(random) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const draw = canvas.getContext('2d');
  for (let i = 0; i < 26; i++) {
    const a = random() * 6.28;
    const r = random() * 26;
    const x = 64 + Math.cos(a) * r;
    const y = 64 + Math.sin(a) * r;
    const size = 14 + random() * 22;
    const blur = draw.createRadialGradient(x, y, 0, x, y, size);
    blur.addColorStop(0, 'rgba(255,255,255,0.10)');
    blur.addColorStop(1, 'rgba(255,255,255,0)');
    draw.fillStyle = blur;
    draw.fillRect(0, 0, 128, 128);
  }
  return new THREE.CanvasTexture(canvas);
}
