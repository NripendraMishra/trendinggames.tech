// Draws the jump scare that scares.js has started:
//   roadGhost  - the follower's figure standing on the road ahead, facing the car
//   backSeat   - the figure right behind the car, her face filling the rear mirror
//   windscreen - (night only) her face pressed to the glass in front of the driver, hands either side
import * as THREE from 'three';
import { IS_HORROR } from './theme.js';
import { makePs1 } from './ps1-material.js';
import { kit, box } from './props.js';
import { poseAt } from './course.js';
import { createFigure } from './creatures.js';
import { INTERIOR_LAYER, DRIVER_X } from './cockpit.js';

const MIRROR_HEAD_HEIGHT = 1.28; // metres: where the mirror's camera looks, 1.7 m behind it (rear-mirror.js)
// the height on the figure the mirror centres on: the chudail's eyes; the woman's shoulders, so the ghoonghat
// reads as a head under a saree and not a red block
const HEAD_HEIGHT = IS_HORROR ? 2.0 : 1.6;
// x, z in the car's space, in line with the mirror: the chudail's head fills it; the woman stands a little further
const BEHIND = IS_HORROR ? [0.12, 1.1] : [0.12, 2.3];
const FACE_AT = [DRIVER_X, 1.2, -1.15]; // in the car's space: on the windscreen, in front of the driver's eyes
const LUNGE_TIME = 0.08; // seconds the face takes to fly at the glass
const LUNGE_FROM = 3; // metres further out it comes from

/** Returns { worldGroup (add to the scene), carGroup (add to the car's rig), update(active scare or null, course) }. */
export function createScareView(snapResolution) {
  const worldGroup = new THREE.Group();
  const carGroup = new THREE.Group();

  const roadGhost = createFigure(snapResolution);
  worldGroup.add(roadGhost);

  const behind = createFigure(snapResolution);
  behind.position.set(BEHIND[0], MIRROR_HEAD_HEIGHT - HEAD_HEIGHT, BEHIND[1]); // facing -z: facing the mirror
  carGroup.add(behind);

  const face = IS_HORROR ? new THREE.Mesh(faceModel(), makePs1(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), snapResolution)) : null;
  if (face) {
    face.rotation.y = Math.PI; // the model faces -z; this one looks in at the driver
    face.traverse((object) => object.layers.set(INTERIOR_LAYER)); // seen through the windscreen, not in the mirror
    carGroup.add(face);
  }

  function update(scare, course) {
    const kind = scare?.kind;
    roadGhost.visible = kind === 'roadGhost';
    behind.visible = kind === 'backSeat';
    if (face) face.visible = kind === 'windscreen';
    if (kind === 'roadGhost') {
      const pose = poseAt(course, scare.ghostS);
      roadGhost.position.set(pose.x, 0, pose.z);
      roadGhost.rotation.y = pose.heading + Math.PI; // facing the car coming at her
    }
    if (kind === 'windscreen') {
      const flight = Math.max(0, 1 - scare.age / LUNGE_TIME);
      const tremble = (Math.random() - 0.5) * 0.015;
      face.position.set(FACE_AT[0] + tremble, FACE_AT[1] + tremble, FACE_AT[2] - flight * LUNGE_FROM);
    }
  }

  update(null);
  return { worldGroup, carGroup, update };
}

// her face close up, modelled facing -z like the other models: pale, hair hanging over it, red eyes, an open
// black mouth, and two long-fingered hands flat on the glass
function faceModel() {
  const skin = '#b8b4a4';
  const hair = '#060404';
  const red = '#ff2010';
  const socket = '#1a1414';
  const hand = (side) => [
    [box(0.15, 0.16, 0.04), skin, [side * 0.42, -0.06, 0.02]],
    ...[-0.055, -0.018, 0.018, 0.055].flatMap((x, i) => {
      const length = 0.2 + (i % 2) * 0.04;
      return [
        [box(0.022, length, 0.022), skin, [side * 0.42 + x, 0.02 + length / 2, 0.02]],
        [box(0.024, 0.04, 0.024), socket, [side * 0.42 + x, 0.04 + length, 0.02]], // long dark nails
      ];
    }),
  ];
  return kit([
    [box(0.42, 0.56, 0.3), skin, [0, 0, 0.15]],
    [box(0.62, 0.8, 0.08), hair, [0, 0.04, 0.32]], // hair behind and round the head
    [box(0.46, 0.12, 0.05), hair, [0, 0.25, -0.02]], // the fringe, low over the eyes
    ...[[-0.19, 0.7], [-0.12, 0.5], [0.13, 0.62], [0.2, 0.75]].map(([x, length]) =>
      [box(0.06, length, 0.04), hair, [x, 0.28 - length / 2, -0.025]]), // strands hanging over the face
    [box(0.12, 0.09, 0.01), socket, [-0.08, 0.1, -0.003]], // sunken eyes
    [box(0.12, 0.09, 0.01), socket, [0.08, 0.1, -0.003]],
    [box(0.06, 0.035, 0.01), red, [-0.08, 0.1, -0.01]],
    [box(0.06, 0.035, 0.01), red, [0.08, 0.1, -0.01]],
    [box(0.13, 0.2, 0.02), '#050000', [0, -0.14, -0.005]], // the mouth, wide open
    ...hand(-1),
    ...hand(1),
  ]);
}
