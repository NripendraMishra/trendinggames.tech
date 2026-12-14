// What moves in the village besides the car: the animals (animals.js) and the one who follows the car
// (chase.js), drawn where their logic puts them. Models face -z, like the car: heading 0 = towards -z.
// At night the follower is the chudail: a white saree soaked in blood, long black hair over the face, blood
// running from her eyes, red hands, feet turned backwards,
// drawn self-lit (pale in the dark, still lost in the fog), her red eyes two dots that show through the fog and
// the dark at any distance: the first thing seen of her in the rear mirror. By day she is a village woman in a red saree with
// her face hidden under the ghoonghat: nothing strange about her, except that she keeps up with a car.
// An animal run over at night (animals.js 'dead') lies on its side in a pool of its blood.
import * as THREE from 'three';
import { THEME, IS_HORROR } from './theme.js';
import { makePs1 } from './ps1-material.js';
import { kit, box } from './props.js';
import { poseAt } from './course.js';
import { ANIMAL_KINDS } from './animals.js';

const RUN_BOB = 0.08; // metres an animal bobs while running
const FLOAT_HEIGHT = 0.15; // metres the chudail glides above the road
const UP = new THREE.Vector3(0, 1, 0);
const EYE_DOT = 2; // pixels: the chudail's eyes are never smaller than this, however far away
const CHUDAIL_EYES = '#ff2a1a';
const BLOOD = '#7a0a08'; // on her, drawn self-lit: dark enough not to glow, red enough to read on the white saree
// a dead animal: the blood under it (metres across) and how high it lies on its side (half its body's width)
const DEAD = { goat: { pool: 1.4, lift: 0.18 }, dog: { pool: 1.1, lift: 0.14 }, buffalo: { pool: 2.6, lift: 0.48 } };
const ON_SIDE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);

/** animals: from createAnimals (moved by stepAnimals). Returns { group, update(chaser, course, time) }. */
export function createCreatures(animals, snapResolution) {
  const shade = new THREE.Color(THEME.shade, THEME.shade, THEME.shade);
  const solid = makePs1(new THREE.MeshLambertMaterial({ vertexColors: true, color: shade }), snapResolution);
  const glow = makePs1(new THREE.MeshBasicMaterial({ vertexColors: true }), snapResolution);
  const group = new THREE.Group();

  const models = animalModels();
  const herds = Object.keys(ANIMAL_KINDS).map((kind) => {
    const members = animals.filter((animal) => animal.kind === kind);
    const meshes = [new THREE.InstancedMesh(models[kind].solid, solid, members.length), new THREE.InstancedMesh(models[kind].glow, glow, members.length)];
    for (const mesh of meshes) mesh.frustumCulled = false; // they move: the box made at the start would be wrong
    // its blood pool: one flat square each, drawn only under the dead
    const pool = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.01, 1), makePs1(new THREE.MeshLambertMaterial({ color: '#4a0604' }), snapResolution), members.length);
    pool.frustumCulled = false;
    group.add(...meshes, pool);
    return { kind, members, meshes, pool };
  });

  const follower = createFigure(snapResolution);
  group.add(follower);

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3(1, 1, 1);

  function update(chaser, course, time) {
    for (const { kind, members, meshes, pool } of herds) {
      members.forEach((animal, i) => {
        const isDead = animal.state === 'dead';
        const isRunning = animal.state !== 'resting' && !isDead;
        const bob = isRunning ? Math.abs(Math.sin(time * 9 + i)) * RUN_BOB : isDead ? DEAD[kind].lift : 0;
        rotation.setFromAxisAngle(UP, animal.heading);
        if (isDead) rotation.multiply(ON_SIDE);
        matrix.compose(position.set(animal.x, bob, animal.z), rotation, scale);
        for (const mesh of meshes) mesh.setMatrixAt(i, matrix);
        const poolSize = isDead ? DEAD[kind].pool : 0;
        matrix.compose(position.set(animal.x, 0.03, animal.z), rotation.setFromAxisAngle(UP, animal.heading), scale.set(poolSize, 1, poolSize * 1.3));
        pool.setMatrixAt(i, matrix);
        scale.set(1, 1, 1);
      });
      for (const mesh of [...meshes, pool]) mesh.instanceMatrix.needsUpdate = true;
    }
    const pose = poseAt(course, chaser.s, chaser.lateral);
    // the chudail glides with a slow sway; the woman runs
    const lift = IS_HORROR ? FLOAT_HEIGHT + Math.sin(time * 1.7) * 0.05 : Math.abs(Math.sin(time * 8)) * 0.06;
    follower.position.set(pose.x, lift, pose.z);
    follower.rotation.y = pose.heading;
  }

  return { group, update };
}

function animalModels() {
  const eyes = (y, z, apart) => kit([
    [box(0.04, 0.04, 0.02), THEME.eyeShine, [-apart, y, z]],
    [box(0.04, 0.04, 0.02), THEME.eyeShine, [apart, y, z]],
  ]);
  const legs = (colour, height, apartX, apartZ, size = 0.08) => [-1, 1].flatMap((sideX) =>
    [-1, 1].map((sideZ) => [box(size, height, size), colour, [sideX * apartX, height / 2, sideZ * apartZ]]));
  return {
    goat: {
      solid: kit([
        [box(0.35, 0.4, 0.85), '#d8d0c0', [0, 0.62, 0]],
        [box(0.22, 0.25, 0.3), '#d0c8b8', [0, 0.86, -0.5]],
        [box(0.04, 0.18, 0.04), '#5a4a3a', [-0.07, 1.04, -0.44], [0.5, 0, 0]], // horns
        [box(0.04, 0.18, 0.04), '#5a4a3a', [0.07, 1.04, -0.44], [0.5, 0, 0]],
        [box(0.06, 0.15, 0.06), '#d8d0c0', [0, 0.85, 0.44], [-0.6, 0, 0]], // tail
        ...legs('#c8c0b0', 0.45, 0.12, 0.3),
      ]),
      glow: eyes(0.9, -0.66, 0.08),
    },
    dog: {
      solid: kit([
        [box(0.28, 0.3, 0.75), '#8a6a40', [0, 0.52, 0]],
        [box(0.22, 0.22, 0.28), '#7a5c38', [0, 0.7, -0.48]],
        [box(0.12, 0.1, 0.16), '#6a4c2c', [0, 0.64, -0.68]], // snout
        [box(0.06, 0.12, 0.04), '#5a4028', [-0.08, 0.86, -0.44]], // ears
        [box(0.06, 0.12, 0.04), '#5a4028', [0.08, 0.86, -0.44]],
        [box(0.05, 0.3, 0.05), '#8a6a40', [0, 0.72, 0.42], [-0.7, 0, 0]], // tail up
        ...legs('#7a5c38', 0.38, 0.1, 0.26, 0.07),
      ]),
      glow: eyes(0.74, -0.63, 0.07),
    },
    buffalo: {
      solid: kit([
        [box(0.95, 0.95, 2.1), '#2a2624', [0, 1.15, 0]],
        [box(0.5, 0.55, 0.7), '#242020', [0, 1.05, -1.3], [0.3, 0, 0]], // head hanging low
        [box(1.0, 0.1, 0.12), '#9a9080', [0, 1.4, -1.25]], // horns, swept out and back
        [box(0.1, 0.1, 0.35), '#9a9080', [-0.5, 1.42, -1.1]],
        [box(0.1, 0.1, 0.35), '#9a9080', [0.5, 1.42, -1.1]],
        ...legs('#22201e', 0.7, 0.32, 0.75, 0.18),
      ]),
      glow: eyes(1.12, -1.66, 0.2),
    },
  };
}

/** The one who follows the car, as a model facing -z, standing on y = 0: the chudail at night, the woman by day. */
export function createFigure(snapResolution) {
  if (!IS_HORROR) {
    const shade = new THREE.Color(THEME.shade, THEME.shade, THEME.shade);
    return new THREE.Mesh(villageWomanModel(), makePs1(new THREE.MeshLambertMaterial({ vertexColors: true, color: shade }), snapResolution));
  }
  const figure = new THREE.Group();
  figure.add(new THREE.Mesh(chudailModel(), makePs1(new THREE.MeshBasicMaterial({ vertexColors: true }), snapResolution)));
  const eyes = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-0.05, 2.02, -0.17, 0.05, 2.02, -0.17], 3));
  figure.add(new THREE.Points(eyes, new THREE.PointsMaterial({ color: CHUDAIL_EYES, size: EYE_DOT, sizeAttenuation: false, fog: false })));
  return figure;
}

function chudailModel() {
  const skin = '#bcb8ae';
  const hair = '#080606';
  return kit([
    [new THREE.ConeGeometry(0.45, 1.25, 6), '#d8d4c8', [0, 0.85, 0]], // the saree's fall
    [box(0.38, 0.5, 0.22), '#d0ccc0', [0, 1.6, 0]],
    [box(0.08, 0.8, 0.08), skin, [-0.25, 1.32, -0.05]], // long thin arms, hanging
    [box(0.08, 0.8, 0.08), skin, [0.25, 1.32, -0.05]],
    [box(0.22, 0.26, 0.24), skin, [0, 2.0, 0]],
    [box(0.32, 1.0, 0.1), hair, [0, 1.7, 0.14]], // hair down the back...
    [box(0.24, 0.6, 0.04), hair, [0, 1.82, -0.14]], // ...and over the face
    [box(0.04, 0.03, 0.01), CHUDAIL_EYES, [-0.05, 2.02, -0.165]], // eyes through the hair
    [box(0.04, 0.03, 0.01), CHUDAIL_EYES, [0.05, 2.02, -0.165]],
    [box(0.02, 0.22, 0.01), BLOOD, [-0.05, 1.9, -0.166]], // blood running from her eyes, down through the hair
    [box(0.02, 0.3, 0.01), BLOOD, [0.05, 1.86, -0.166]],
    [box(0.3, 0.28, 0.02), BLOOD, [0.02, 1.5, -0.115]], // the saree soaked from the chest...
    [box(0.08, 0.9, 0.02), BLOOD, [0.03, 0.82, -0.255], [0.35, 0, 0]], // ...running down its front
    [box(0.05, 0.6, 0.02), BLOOD, [-0.14, 0.62, -0.28], [0.35, 0, 0.25]],
    [box(0.2, 0.02, 0.15), BLOOD, [0.12, 0.23, -0.38]], // dripping off the hem
    [box(0.1, 0.16, 0.1), BLOOD, [-0.25, 0.86, -0.05]], // her hands red to the wrist
    [box(0.1, 0.16, 0.1), BLOOD, [0.25, 0.86, -0.05]],
    // feet turned backwards: the toes point behind her
    [box(0.1, 0.06, 0.3), skin, [-0.1, 0.18, 0.35]],
    [box(0.1, 0.06, 0.3), skin, [0.1, 0.18, 0.35]],
  ]);
}

function villageWomanModel() {
  const red = '#b0181a';
  const gold = '#d8a830';
  const skin = '#a87a52';
  return kit([
    [new THREE.ConeGeometry(0.42, 1.3, 6), red, [0, 0.72, 0]],
    [box(0.36, 0.5, 0.22), '#a01418', [0, 1.55, 0]],
    [box(0.34, 0.55, 0.32), red, [0, 1.88, 0]], // the ghoonghat over the head and face
    [box(0.36, 0.04, 0.34), gold, [0, 1.62, 0]], // its border
    [box(0.07, 0.6, 0.07), skin, [-0.23, 1.35, -0.05], [-0.3, 0, 0]], // arms swinging as she runs
    [box(0.07, 0.6, 0.07), skin, [0.23, 1.35, -0.05], [0.3, 0, 0]],
    [box(0.09, 0.05, 0.09), gold, [-0.23, 1.12, -0.12]], // bangles
    [box(0.09, 0.05, 0.09), gold, [0.23, 1.12, 0.02]],
    [box(0.1, 0.06, 0.22), '#7a5034', [-0.1, 0.03, -0.12]],
    [box(0.1, 0.06, 0.22), '#7a5034', [0.1, 0.03, -0.12]],
  ]);
}
