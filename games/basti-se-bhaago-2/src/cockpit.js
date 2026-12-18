// The inside of the car (made in Blender: art/props.py) brought to life: the steering wheel, lit dials, the radio, the
// nimbu-mirchi that swings under the mirror, and the mirror itself, which really shows the road behind.
// In the car's own space: x right, y up, -z forward. The inside is on INTERIOR_LAYER, so the mirror's camera skips it.
import * as THREE from 'three';
import { CAR } from './car.js';

export const INTERIOR_LAYER = 1;
const WHEEL_TURN = 2.4; // radians at full steer
const SPEEDO_MAX = 120; // km/h at the end of the dial
const DIAL_SWEEP = Math.PI * 1.4;
const DAMAGE_BAR = { length: 0.06, height: 0.008, from: new THREE.Color('#ffb03a'), to: new THREE.Color('#ff2a10') };
const DIAL_GLOW = { x: 0.35, y: 1.0, z: -0.4, intensity: 0.035 };
const GLOW_COLOUR = { dials: '#ffb46a', naina: '#b4c6e0' };
const MIRROR = { width: 0.23, height: 0.068, lens: 15, pixels: 512 };
// what the mirror's camera sees: the road, or, at the end, the back seat, or who sits on it
const MIRROR_VIEWS = { road: { lens: MIRROR.lens, pitch: -0.05, pixels: MIRROR.pixels, isInside: false }, seat: { lens: 30, pitch: -0.36, pixels: 1024, isInside: true }, her: { lens: 27, pitch: -0.17, pixels: 1024, isInside: true } };
const CHARM = { stiffness: 42, damping: 1.1, push: 18 }; // a light thing on a thread

/** sharpness: of the mirror's picture, { share (of its pixels), samples }. Returns { group, update(car, time, dt), setGlow(lamp or null), renderMirror(renderer, scene), prepareMirror(renderer, scene) (a promise), setMirrorView(a name of MIRROR_VIEWS), setShadows(isOn) }. */
export function createCockpit(model, sharpness) {
  const group = new THREE.Group();
  group.add(model);
  model.traverse((part) => (part.receiveShadow = true));
  const wheel = model.getObjectByName('SteeringWheel');
  const wheelRest = wheel.quaternion.clone();
  const charm = model.getObjectByName('Charm');

  const speedo = createDial('km/h', [0, 20, 40, 60, 80, 100, 120]);
  model.getObjectByName('DialLeft').add(speedo.face);
  const fuel = createDial('FUEL', ['E', '', '½', '', 'F']);
  model.getObjectByName('DialRight').add(fuel.face);
  model.getObjectByName('RadioScreen').add(radioScreen());
  const damage = createDamageBar();
  damage.bar.position.set(0.078, 0.006, 0.001); // between the dials
  model.getObjectByName('DialLeft').add(damage.bar);
  const glow = new THREE.PointLight(GLOW_COLOUR.dials, 0, 0.9, 1.6); // the dials light the wheel and the dash a little
  group.add(glow);

  const mirror = createMirror(model.getObjectByName('MirrorGlass').position, sharpness);
  group.add(mirror.panel);
  group.traverse((part) => {
    part.layers.set(INTERIOR_LAYER);
    part.renderOrder = -1; // drawn first: the road hidden behind the dashboard then costs nothing
  });
  group.add(mirror.camera);
  glow.layers.enable(0); // the mirror shows who sits in its light

  const swing = { angle: 0, rate: 0 };
  const turn = new THREE.Quaternion();
  const wheelAxis = new THREE.Vector3(0, 0, 1);
  function update(car, time, dt) {
    wheel.quaternion.copy(wheelRest).multiply(turn.setFromAxisAngle(wheelAxis, car.steer * WHEEL_TURN));
    speedo.setShare(Math.min((Math.abs(car.speed) * 3.6) / SPEEDO_MAX, 1));
    fuel.setShare(car.fuel);
    damage.setShare(car.damage / CAR.maxDamage);
    const roughRoad = car.speed / 11;
    const push = car.steer * CHARM.push + Math.sin(time * 6.3) * 0.5 * roughRoad;
    swing.rate += (push - CHARM.stiffness * swing.angle - CHARM.damping * swing.rate) * dt;
    swing.angle += swing.rate * dt;
    charm.rotation.z = swing.angle;
    charm.rotation.x = Math.sin(time * 5.1) * 0.03 * roughRoad;
  }

  /** lamp: { x, y, z, intensity } to show Naina by, or null for the dials. One light does both: another would cost time in every pixel. */
  function setGlow(lamp) {
    const { x, y, z, intensity } = lamp ?? DIAL_GLOW;
    glow.position.set(x, y, z);
    glow.intensity = intensity;
    glow.color.set(lamp ? GLOW_COLOUR.naina : GLOW_COLOUR.dials);
  }
  setGlow(null);

  /** By moonlight nobody misses the cabin's own shadows; the low sun would shine through its roof without them. */
  const setShadows = (isOn) => model.traverse((part) => (part.castShadow = isOn));

  return { group, update, setGlow, setShadows, renderMirror: mirror.render, prepareMirror: mirror.prepare, setMirrorView: mirror.setView };
}

function canvasTexture(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/** Returns { face, setShare(0..1) }: a lit dial and its needle. */
function createDial(label, marks) {
  const map = canvasTexture(256, 256, (draw) => {
    draw.fillStyle = '#080705';
    draw.arc(128, 128, 127, 0, 7);
    draw.fill();
    draw.strokeStyle = draw.fillStyle = '#ffc27a';
    draw.textAlign = 'center';
    draw.textBaseline = 'middle';
    draw.font = '600 25px system-ui, sans-serif';
    const steps = (marks.length - 1) * 4;
    for (let i = 0; i <= steps; i++) {
      const a = -DIAL_SWEEP / 2 + (DIAL_SWEEP * i) / steps;
      const isMain = i % 4 === 0;
      const inner = isMain ? 98 : 108;
      draw.lineWidth = isMain ? 5 : 2;
      draw.beginPath();
      draw.moveTo(128 + Math.sin(a) * 118, 128 - Math.cos(a) * 118);
      draw.lineTo(128 + Math.sin(a) * inner, 128 - Math.cos(a) * inner);
      draw.stroke();
      if (isMain) draw.fillText(marks[i / 4], 128 + Math.sin(a) * 78, 128 - Math.cos(a) * 78);
    }
    draw.font = '500 19px system-ui, sans-serif';
    draw.fillText(label, 128, 196);
  });
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.041, 48), new THREE.MeshBasicMaterial({ map, color: '#b8b0a0', fog: false }));
  const needle = new THREE.Group();
  const hand = new THREE.Mesh(new THREE.BoxGeometry(0.0016, 0.034, 0.0006), new THREE.MeshBasicMaterial({ color: '#ff4a22', fog: false }));
  hand.position.set(0, 0.013, 0.002);
  needle.add(hand);
  face.add(needle);
  const setShare = (share) => (needle.rotation.z = DIAL_SWEEP / 2 - share * DIAL_SWEEP);
  return { face, setShare };
}

/** Returns { bar, setShare(0..1) }: how battered the car is. It fills from the left and reddens. */
function createDamageBar() {
  const { length, height, from, to } = DAMAGE_BAR;
  const map = canvasTexture(256, 40, (draw) => {
    draw.fillStyle = '#ffc27a';
    draw.font = '600 30px system-ui, sans-serif';
    draw.textBaseline = 'middle';
    draw.fillText('DAMAGE', 2, 21);
  });
  const unlit = (options) => new THREE.MeshBasicMaterial({ fog: false, ...options });
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.056, 0.00875), unlit({ map, transparent: true, color: '#b8b0a0' }));
  label.position.set(-0.002, 0.0125, 0);
  const trough = new THREE.Mesh(new THREE.PlaneGeometry(length, height), unlit({ color: '#2a2118' }));
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(length, height).translate(length / 2, 0, 0), unlit());
  fill.position.set(-length / 2, 0, 0.0005);
  const bar = new THREE.Group();
  bar.add(label, trough, fill);
  return {
    bar,
    setShare(share) {
      fill.scale.x = Math.max(share, 0.001); // nothing would break the matrix
      fill.material.color.lerpColors(from, to, share);
    },
  };
}

function radioScreen() {
  const map = canvasTexture(256, 64, (draw) => {
    draw.fillStyle = '#04120e';
    draw.fillRect(0, 0, 256, 64);
    draw.fillStyle = '#63e6c0';
    draw.font = 'bold 40px ui-monospace, Consolas, monospace';
    draw.textBaseline = 'middle';
    draw.fillText('FM 102.6', 22, 34);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.0275), new THREE.MeshBasicMaterial({ map, color: '#a0a0a0', fog: false }));
}

// Camera study: a long lens brings a far figure closer, so whatever follows looks nearer in the mirror.
function createMirror(position, { share, samples }) {
  const aspect = MIRROR.width / MIRROR.height;
  const sizeOf = (pixels) => [pixels * share, (pixels * share) / aspect].map(Math.round);
  const target = new THREE.WebGLRenderTarget(...sizeOf(MIRROR.pixels), { type: THREE.HalfFloatType, samples });
  const camera = new THREE.PerspectiveCamera(MIRROR.lens, aspect, 0.5, 2500);
  camera.position.copy(position);
  camera.rotation.set(MIRROR_VIEWS.road.pitch, Math.PI, 0, 'YXZ');

  const [w, h, r] = [MIRROR.width / 2, MIRROR.height / 2, 0.018];
  const shape = new THREE.Shape();
  shape.moveTo(-w + r, -h).lineTo(w - r, -h).quadraticCurveTo(w, -h, w, -h + r).lineTo(w, h - r).quadraticCurveTo(w, h, w - r, h);
  shape.lineTo(-w + r, h).quadraticCurveTo(-w, h, -w, h - r).lineTo(-w, -h + r).quadraticCurveTo(-w, -h, -w + r, -h);
  const glass = new THREE.ShapeGeometry(shape, 8);
  const at = glass.attributes.position;
  // u runs backwards: a mirror swaps left and right
  for (let i = 0; i < at.count; i++) glass.attributes.uv.setXY(i, 0.5 - at.getX(i) / MIRROR.width, at.getY(i) / MIRROR.height + 0.5);
  const housing = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 3 }),
    new THREE.MeshStandardMaterial({ color: '#0b0b0c', roughness: 0.45 }),
  );
  housing.position.z = -0.0195;
  const face = new THREE.Mesh(glass, new THREE.MeshBasicMaterial({ map: target.texture, fog: false, color: '#c9d2dc' }));
  face.position.z = 0.0005;
  const panel = new THREE.Group();
  panel.add(housing, face);
  panel.position.copy(position);
  panel.rotation.set(0.2, 0.42, 0, 'YXZ'); // turned to the driver

  function render(renderer, scene) {
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
  }
  /** Its picture needs shaders of its own: this builds them ahead. */
  function prepare(renderer, scene) {
    renderer.setRenderTarget(target);
    const isReady = renderer.compileAsync(scene, camera);
    renderer.setRenderTarget(null);
    return isReady;
  }
  let shown = MIRROR_VIEWS.road;
  function setView(name) {
    if (shown === MIRROR_VIEWS[name]) return;
    shown = MIRROR_VIEWS[name];
    camera.fov = shown.lens;
    camera.updateProjectionMatrix();
    camera.rotation.x = shown.pitch;
    camera.layers[shown.isInside ? 'enable' : 'disable'](INTERIOR_LAYER);
    target.setSize(...sizeOf(shown.pixels));
  }
  return { panel, camera, render, prepare, setView };
}
