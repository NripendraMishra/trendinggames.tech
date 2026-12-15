// Draws the jump scare that scares.js has started:
//   roadGhost  - the follower's figure standing on the road ahead, always turned to the car: coming at her, and
//                watching it go once it is past (in the mirror); reverseGhost is the same figure, just closer
//   backSeat   - the figure right behind the car, her face filling the rear mirror
//   windscreen - (night only) her face pressed to the glass in front of the driver, hands either side
//   ghostHit   - (night only) the same, as she lands on it from the road, sliding slowly down the glass
//   sideWindow - (night only) her face and hands on the driver's window
//   caught     - (night only, set by main.js when the run is lost) her face flying at the driver, filling the view
import * as THREE from 'three';
import { IS_HORROR } from './theme.js';
import { makePs1 } from './ps1-material.js';
import { kit, box } from './props.js';
import { poseAt } from './course.js';
import { createFigure } from './creatures.js';
import { INTERIOR_LAYER, DRIVER_X, DOOR_X } from './cockpit.js';

const MIRROR_HEAD_HEIGHT = 1.28; // metres: where the mirror's camera looks, 1.7 m behind it (rear-mirror.js)
// the height on the figure the mirror centres on: the chudail's eyes; the woman's shoulders, so the ghoonghat
// reads as a head under a saree and not a red block
const HEAD_HEIGHT = IS_HORROR ? 2.0 : 1.6;
// x, z in the car's space, in line with the mirror: the chudail's head fills it; the woman stands a little further
const BEHIND = IS_HORROR ? [0.12, 1.1] : [0.12, 2.3];
const FACE_AT = [DRIVER_X, 1.2, -1.15]; // in the car's space: on the windscreen, in front of the driver's eyes
// in the car's space, outside the driver's window, where the head turned by SIDE_GLANCE (main.js) looks: 0.75 m
// from the eye (at 0.5 m, right on the glass, she filled the screen and read as boxes)
const WINDOW_FACE_AT = [DOOR_X + 0.28, 1.2, -0.25];
const LUNGE_TIME = 0.08; // seconds the face takes to fly at the glass
const LUNGE_FROM = 3; // metres further out it comes from
// in the car's space, just in front of the driver's eyes: her face fills the view (through the glass: the car is hers)
const CAUGHT_AT = [DRIVER_X, 1.2, -0.5];
const CAUGHT_LUNGE_TIME = 0.15; // slower than at the glass: it is seen coming, which is worse
const SLIDE_DOWN = 0.12; // m/s she slides down the windscreen after landing on it from the road

/** Returns { worldGroup (add to the scene), carGroup (add to the car's rig), update(active scare or null, course) }. */
export function createScareView(snapResolution) {
  const worldGroup = new THREE.Group();
  const carGroup = new THREE.Group();

  const roadGhost = createFigure(snapResolution);
  worldGroup.add(roadGhost);

  const behind = createFigure(snapResolution);
  behind.position.set(BEHIND[0], MIRROR_HEAD_HEIGHT - HEAD_HEIGHT, BEHIND[1]); // facing -z: facing the mirror
  carGroup.add(behind);

  // the model faces -z: turned round, the windscreen's looks in at the driver; turned left, the window's does
  const face = IS_HORROR ? createFace(snapResolution, Math.PI) : null;
  const windowFace = IS_HORROR ? createFace(snapResolution, Math.PI / 2) : null;
  if (face) carGroup.add(face, windowFace);

  function update(scare, course, car) {
    const kind = scare?.kind;
    roadGhost.visible = kind === 'roadGhost' || kind === 'reverseGhost';
    behind.visible = kind === 'backSeat';
    if (face) {
      face.visible = kind === 'windscreen' || kind === 'ghostHit' || kind === 'caught';
      windowFace.visible = kind === 'sideWindow';
    }
    if (roadGhost.visible) {
      const pose = poseAt(course, scare.ghostS, scare.ghostLateral);
      roadGhost.position.set(pose.x, 0, pose.z);
      roadGhost.rotation.y = Math.atan2(pose.x - car.x, pose.z - car.z); // turned to the car (heading 0 faces -z)
    }
    if (kind === 'caught') {
      const [flight, tremble] = lunge(scare.age, CAUGHT_LUNGE_TIME);
      face.position.set(CAUGHT_AT[0] + tremble, CAUGHT_AT[1] + tremble, CAUGHT_AT[2] - flight * LUNGE_FROM);
    } else if (face?.visible) {
      const [flight, tremble] = lunge(scare.age);
      const slide = kind === 'ghostHit' ? scare.age * SLIDE_DOWN : 0;
      face.position.set(FACE_AT[0] + tremble, FACE_AT[1] + tremble - slide, FACE_AT[2] - flight * LUNGE_FROM);
    }
    if (windowFace?.visible) {
      const [flight, tremble] = lunge(scare.age);
      windowFace.position.set(WINDOW_FACE_AT[0] + flight * LUNGE_FROM, WINDOW_FACE_AT[1] + tremble, WINDOW_FACE_AT[2] + tremble);
    }
  }

  update(null);
  return { worldGroup, carGroup, update };
}

// [share of the flight still to go (1 = LUNGE_FROM away, 0 = on the glass), a tremble in metres]
function lunge(age, time = LUNGE_TIME) {
  return [Math.max(0, 1 - age / time), (Math.random() - 0.5) * 0.015];
}

function createFace(snapResolution, turn) {
  const face = new THREE.Mesh(faceModel(), makePs1(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), snapResolution));
  face.rotation.y = turn;
  face.layers.set(INTERIOR_LAYER); // seen through the glass, not in the mirror
  return face;
}

// her face close up, modelled facing -z like the other models: pale, hair hanging over it, red eyes weeping blood,
// an open black mouth with broken teeth and blood running from it, and two long-fingered bloody hands flat on the glass
function faceModel() {
  const skin = '#b8b4a4';
  const hair = '#060404';
  const red = '#ff2010';
  const socket = '#1a1414';
  const blood = '#6a0604';
  const hand = (side) => [
    [box(0.15, 0.16, 0.04), skin, [side * 0.42, -0.06, 0.02]],
    [box(0.1, 0.1, 0.01), blood, [side * 0.43, -0.08, -0.002]], // blood on the palm
    ...[-0.055, -0.018, 0.018, 0.055].flatMap((x, i) => {
      const length = 0.2 + (i % 2) * 0.04;
      return [
        [box(0.022, length, 0.022), skin, [side * 0.42 + x, 0.02 + length / 2, 0.02]],
        [box(0.024, 0.04, 0.024), blood, [side * 0.42 + x, 0.04 + length, 0.02]], // long nails, red to the quick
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
    ...[-0.045, -0.015, 0.02, 0.05].map((x, i) =>
      [box(0.018, 0.03 + (i % 2) * 0.02, 0.01), '#c8c0a0', [x, -0.05 - (i % 2) * 0.01, -0.012]]), // broken teeth
    [box(0.02, 0.2, 0.01), blood, [-0.09, -0.01, -0.011]], // blood running from the eyes...
    [box(0.02, 0.26, 0.01), blood, [0.075, -0.04, -0.011]],
    [box(0.015, 0.12, 0.01), blood, [-0.065, 0.0, -0.011]],
    [box(0.06, 0.14, 0.01), blood, [0.02, -0.28, -0.011]], // ...and from the mouth down her chin
    [box(0.025, 0.1, 0.01), blood, [-0.04, -0.27, -0.011]],
    [box(0.1, 0.07, 0.01), blood, [0.14, -0.08, -0.004]], // smeared on her cheek
    ...hand(-1),
    ...hand(1),
  ]);
}
