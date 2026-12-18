// The pictures of the animals (art/animals.py), put where the rules say they are (animals.js): the deer, the wild dogs,
// the bats, and the boulders that come down like them. Their eyes throw the headlights back from afar.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { createRandom } from './random.js';
import { ANIMALS } from './animals.js';

// shade: close to the headlights their fur would burn out
const LOOKS = {
  kakar: { model: 'kakar', shade: 0.3, middle: 0.8, pace: 1.25, eyes: [0.052, 1.19, -0.61], shine: '#cfffc0' },
  dogs: { model: 'dog', shade: 0.17, middle: 0.5, pace: 1.7, eyes: [0.037, 0.775, -0.615], shine: '#ffcf66' },
};
const SEEN_FROM = 75; // metres
const EYE_SHINE = 0.085; // metres across
const LYING = 0.1; // metres: the middle of a body on its side, over the road
const BOULDER = 1.05; // metres: its size
const BATS = { from: [7, 4.5, 30], at: [0.75, 0.4, 1.35], flap: 46, size: 0.34 };
// spread: how far apart the first and the last come, as shares of hitAt
const FLOCKS = { bats: { count: 20, spread: 1.3 }, swarm: { count: 46, spread: 3 } };

/** models: the loaded glbs by name. outside, cabin: what they are put into. Returns { setPlace(world), update(dt) }. */
export function createBeasts(models, rockTexture, outside, cabin) {
  const spare = { kakar: [], dogs: [], boulder: [] }; // figures, kept from level to level
  const flocks = Object.keys(FLOCKS).map(createFlock);
  cabin.add(...flocks.map(({ group }) => group));
  let shown = []; // [{ animal, figure }]
  const stone = new THREE.MeshStandardMaterial({ map: rockTexture, roughness: 0.95 });
  let road = null;

  function setPlace({ main, run }) {
    for (const { animal, figure } of shown) {
      figure.group.visible = false;
      spare[animal.kind].push(figure);
    }
    road = main.road; // the animals stay there when the car takes a wrong one
    for (const flock of flocks) flock.follow(run.animals.filter(({ kind }) => kind === flock.kind));
    shown = run.animals.filter(({ kind }) => spare[kind]).map((animal) => ({ animal, figure: spare[animal.kind].pop() ?? newFigure(animal.kind) }));
  }

  function newFigure(kind) {
    const figure = kind === 'boulder' ? createBoulder(models.rocks, stone) : createFigure(models[LOOKS[kind].model], LOOKS[kind]);
    outside.add(figure.group);
    return figure;
  }

  function update(dt, carS) {
    for (const { animal, figure } of shown) {
      figure.group.visible = animal.state !== 'gone' && Math.abs(animal.s - carS) < SEEN_FROM;
      if (figure.group.visible) figure.place(animal, road.at(animal.s, animal.offset), dt);
    }
    for (const flock of flocks) flock.update();
  }
  return { setPlace, update };
}

function createFigure({ scene, animations }, { shade, middle, pace, eyes, shine }) {
  const body = clone(scene);
  const group = new THREE.Group(); // turns about the body's middle when it is thrown
  group.add(body);
  body.position.y = -middle;
  group.rotation.order = 'YXZ';
  body.traverse((part) => {
    if (!part.isMesh) return;
    part.castShadow = part.receiveShadow = true;
    part.frustumCulled = false; // the bounds are the rest pose's
    if (part.material.name === 'Fur') part.material.color.setScalar(shade);
  });
  group.updateMatrixWorld(true);
  const head = body.getObjectByName('head');
  const glint = new THREE.SpriteMaterial({ map: glowTexture(), color: shine, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false });
  for (const side of [-1, 1]) {
    const eye = new THREE.Sprite(glint);
    eye.position.copy(head.worldToLocal(new THREE.Vector3(side * eyes[0], eyes[1] - middle, eyes[2])));
    eye.scale.setScalar(EYE_SHINE);
    head.add(eye);
  }
  const mixer = new THREE.AnimationMixer(body);
  const actions = Object.fromEntries(animations.map((clip) => [clip.name, mixer.clipAction(clip)]));
  let current = null;

  function place({ state, h, way, spin, age }, at, dt) {
    const action = state === 'waiting' ? actions.Stand : actions.Run;
    if (action !== current) {
      current?.stop();
      action.reset().play().setEffectiveTimeScale(state === 'waiting' ? 1 : pace);
      current = action;
    }
    const isDead = state === 'thrown';
    if (!isDead || age < 0.15) mixer.update(dt);
    glint.opacity = isDead ? 0 : 1;
    group.position.set(at.x, at.y + h + middle * Math.abs(Math.cos(spin)) + LYING * Math.abs(Math.sin(spin)), at.z);
    group.rotation.set(0, at.heading + way, spin);
  }
  return { group, place };
}

function createBoulder(rocks, stone) {
  const group = new THREE.Group();
  const rock = new THREE.Mesh(rocks.getObjectByName('Rock2').geometry, stone);
  rock.scale.setScalar(BOULDER);
  rock.castShadow = rock.receiveShadow = true;
  group.add(rock);
  group.rotation.order = 'YXZ';
  function place({ offset, side, h, spin }, at) {
    group.position.set(at.x, at.y + h + BOULDER * 0.75, at.z);
    group.rotation.set(0, at.heading, side * (offset / BOULDER) + spin);
  }
  return { group, place };
}

function createFlock(kind) {
  const { count, spread } = FLOCKS[kind];
  const random = createRandom(77);
  const group = new THREE.Group();
  const skin = new THREE.MeshLambertMaterial({ color: '#2a1d18', emissive: '#0c0706', side: THREE.DoubleSide });
  const wing = new THREE.ShapeGeometry(wingShape());
  const around = (reach) => (random() * 2 - 1) * reach;
  const list = Array.from({ length: count }, () => {
    const bat = new THREE.Group();
    const wings = [1, -1].map((side) => {
      const half = new THREE.Mesh(wing, skin);
      half.scale.x = side;
      bat.add(half);
      return half;
    });
    bat.scale.setScalar(BATS.size * (0.7 + random() * 0.7));
    group.add(bat);
    const [fx, fy, fz] = BATS.from;
    const [ax, ay, az] = BATS.at;
    return {
      bat, wings, phase: random() * 6,
      from: new THREE.Vector3(around(fx), 1.5 + random() * fy, -fz - random() * 8),
      to: new THREE.Vector3(0.25 + around(ax), 1.2 + around(ay), -az - random() * 0.5),
      off: new THREE.Vector3(around(1) < 0 ? -5 : 5, 2 + random() * 3, 5 + random() * 4),
      arrives: ANIMALS[kind].hitAt * (0.7 + random() * spread),
    };
  });
  group.visible = false;
  let visits = [];

  function update() {
    const swarm = visits.find(({ state }) => state === 'coming');
    group.visible = !!swarm;
    if (!swarm) return;
    for (const { bat, wings, phase, from, to, off, arrives } of list) {
      const share = swarm.age / arrives;
      const isPast = share > 1;
      if (isPast) bat.position.copy(to).addScaledVector(off, Math.max(0, swarm.age - arrives - 0.12) * 1.8); // a moment against the glass
      else bat.position.lerpVectors(from, to, share);
      bat.position.x += Math.sin(swarm.age * 13 + phase) * 0.35 * Math.abs(1 - share);
      bat.position.y += Math.sin(swarm.age * 17 + phase) * 0.2 * Math.abs(1 - share);
      const flap = Math.sin(swarm.age * BATS.flap + phase) * 0.95;
      wings[0].rotation.y = -flap;
      wings[1].rotation.y = flap;
      bat.rotation.z = Math.sin(swarm.age * 9 + phase) * 0.5;
    }
  }
  return { kind, group, update, follow: (some) => (visits = some) };
}

/** Half a bat seen from the front: half of its body, and one wing with its ribs. 1 across. */
function wingShape() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.2).lineTo(0.05, 0.3).lineTo(0.09, 0.17).quadraticCurveTo(0.25, 0.16, 0.42, 0.36).quadraticCurveTo(0.8, 0.32, 1, -0.04);
  shape.quadraticCurveTo(0.83, 0, 0.74, -0.17).quadraticCurveTo(0.6, -0.05, 0.47, -0.22).quadraticCurveTo(0.32, -0.07, 0.15, -0.18).lineTo(0.06, -0.3).lineTo(0, -0.24);
  return shape;
}

function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const draw = canvas.getContext('2d');
  const glow = draw.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, 'rgba(255,255,255,1)');
  glow.addColorStop(0.25, 'rgba(255,255,255,0.75)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  draw.fillStyle = glow;
  draw.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}
