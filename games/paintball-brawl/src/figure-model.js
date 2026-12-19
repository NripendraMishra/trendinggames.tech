// The player's body: a chunky paint fighter in a suit of one colour, with goggles and a paint gun.
// Built as a few joints that figure-view.js moves. The figure looks along +z, so its right hand is at -x.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { paint } from './painted-parts.js';
import { SURFACE, createSuitPaint } from './suit-paint.js';
import { markTexture } from './team-marks.js';
import { THEME } from './theme.js';

const COLOUR = THEME.figure;
const OUTLINE = 0.022; // metres
// where the joints are, in metres: the hips over the feet, the others from the joint they hang on
export const JOINT = { hips: 0.66, hipAside: 0.15, knee: 0.3, chest: 0.1, shoulder: 0.42, neck: 0.56 };

const ball = (radius, [x, y, z], [sx, sy, sz] = [1, 1, 1]) => new THREE.SphereGeometry(radius, 20, 14).scale(sx, sy, sz).translate(x, y, z);
const block = (size, [x, y, z], round = 0.06) => new RoundedBoxGeometry(...size, 2, round).translate(x, y, z);
const tube = (radius, length, [x, y, z]) => new THREE.CylinderGeometry(radius, radius, length, 16).rotateX(Math.PI / 2).translate(x, y, z);

function limb(from, to, radius) {
  const start = new THREE.Vector3(...from);
  const along = new THREE.Vector3(...to).sub(start);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.clone().normalize());
  const middle = start.addScaledVector(along, 0.5);
  return new THREE.CapsuleGeometry(radius, along.length(), 5, 12).applyQuaternion(turn).translate(middle.x, middle.y, middle.z);
}

/** The same shape a little bigger, dark and seen from inside: a drawn line round the figure, so it stands out. */
function createOutlinePaint() {
  const material = new THREE.MeshBasicMaterial({ color: COLOUR.outline, side: THREE.BackSide });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${OUTLINE};`);
  };
  return material;
}

/** One material per team, shared by all figures. */
const MARKS = THEME.team.map((_, team) => new THREE.MeshLambertMaterial({ map: markTexture(team), alphaTest: 0.5 }));

/** The team's sign as flat plates on a joint; plates: [size, [x, y, z], yaw]. */
function createMarks(joint, plates) {
  const shapes = plates.map(([size, place, yaw]) => new THREE.PlaneGeometry(size, size).rotateY(yaw).translate(...place));
  const marks = new THREE.Mesh(mergeGeometries(shapes), MARKS[0]);
  joint.add(marks);
  return marks;
}

/** A shape ready to be joined with the others; colour: only the trim's. */
function coat(shape, surface, colour = COLOUR.outline) {
  const plain = paint(shape.index ? shape.toNonIndexed() : shape, colour); // all parts of a whole must be alike
  plain.deleteAttribute('uv'); // no pictures on it, and it would keep equal corners apart
  return plain.setAttribute('surface', new THREE.BufferAttribute(new Float32Array(plain.attributes.position.count).fill(surface), 1));
}

/** suit: shapes that take the paint. badge: shapes always in the team's colour. trim: [shape, colour] pairs. */
function createJoint(paints, position, { suit = [], badge = [], trim = [] }) {
  const joint = new THREE.Group();
  joint.position.set(...position);
  const shapes = [
    ...suit.map((shape) => coat(shape, SURFACE.suit)),
    ...badge.map((shape) => coat(shape, SURFACE.badge)),
    ...trim.map(([shape, colour]) => coat(shape, SURFACE.trim, colour)),
  ];
  const whole = mergeVertices(mergeGeometries(shapes)); // each corner once: a fifth of the work for the graphics chip
  const skin = new THREE.Mesh(whole, paints.skin);
  skin.castShadow = true;
  joint.add(skin, new THREE.Mesh(whole, paints.outline));
  return joint;
}

function createLeg(paints, side) {
  const thigh = createJoint(paints, [side * JOINT.hipAside, 0, 0], { suit: [limb([0, -0.04, 0], [0, -JOINT.knee, 0], 0.115)] });
  const shin = createJoint(paints, [0, -JOINT.knee, 0], {
    suit: [limb([0, 0, 0], [0, -0.17, 0], 0.105)],
    trim: [[block([0.23, 0.15, 0.36], [0, -0.265, 0.06]), COLOUR.dark], [block([0.25, 0.06, 0.39], [0, -0.33, 0.06], 0.025), COLOUR.sole]],
  });
  thigh.add(shin);
  return { thigh, shin };
}

const createChest = (paints) => createJoint(paints, [0, JOINT.chest, 0], {
  suit: [ball(0.3, [0, 0.2, 0], [1, 1.12, 0.82]), ball(0.27, [0, 0.02, 0], [1, 0.8, 0.85])],
  badge: [new THREE.TorusGeometry(0.25, 0.055, 8, 24).rotateX(Math.PI / 2).scale(1.05, 1, 0.9).translate(0, -0.05, 0)], // belt
  trim: [
    [block([0.3, 0.36, 0.17], [0, 0.22, -0.29], 0.07), COLOUR.dark], // a pack on the back
  ],
});

const createHead = (paints) => createJoint(paints, [0, JOINT.neck, 0], {
  suit: [ball(0.275, [0, 0.2, 0], [1, 0.98, 1])],
  badge: [block([0.1, 0.16, 0.46], [0, 0.48, -0.03], 0.045)], // a crest over the helmet
  trim: [
    [new THREE.TorusGeometry(0.268, 0.04, 8, 28).rotateX(Math.PI / 2).translate(0, 0.2, 0), COLOUR.dark], // the goggles' strap
    [block([0.42, 0.22, 0.14], [0, 0.2, 0.215], 0.065), COLOUR.sole],
    [block([0.35, 0.15, 0.08], [0, 0.2, 0.268], 0.035), COLOUR.lens],
    [block([0.07, 0.05, 0.02], [0.09, 0.235, 0.306], 0.009), COLOUR.shine],
    [block([0.2, 0.1, 0.1], [0, 0.045, 0.235], 0.04), COLOUR.dark], // the mask's mouth
  ],
});

/** Both arms and the gun: one joint at shoulder height, which tips up and down with the aim. */
const createArms = (paints) => createJoint(paints, [0, JOINT.shoulder, 0], {
  suit: [
    limb([-0.3, -0.06, 0], [-0.36, -0.25, 0.1], 0.085), limb([-0.36, -0.25, 0.1], [-0.2, -0.2, 0.34], 0.075),
    limb([0.3, -0.06, 0], [0.31, -0.24, 0.2], 0.085), limb([0.31, -0.24, 0.2], [-0.08, -0.17, 0.58], 0.075),
  ],
  badge: [ball(0.1, [-0.15, 0.085, 0.4], [1, 0.95, 1.25])], // the paint in the gun's tank
  trim: [
    [ball(0.088, [-0.18, -0.18, 0.36]), COLOUR.glove], [ball(0.088, [-0.11, -0.15, 0.6]), COLOUR.glove],
    [block([0.11, 0.14, 0.5], [-0.15, -0.06, 0.45], 0.035), COLOUR.gun],
    [block([0.07, 0.17, 0.09], [-0.16, -0.17, 0.35], 0.025), COLOUR.dark],
    [tube(0.042, 0.34, [-0.15, -0.04, 0.8]), COLOUR.dark], [tube(0.06, 0.07, [-0.15, -0.04, 0.95]), COLOUR.gunTrim],
    [tube(0.05, 0.1, [-0.15, 0.02, 0.56]), COLOUR.gunTrim],
  ],
});

/**
 * { group, body, hips, legs, chest, head, arms, showPaint }: group stands at the feet, body holds everything else.
 * showPaint(shares 0..1 by colour, team, isSafe)
 */
export function createFigure() {
  const suitPaint = createSuitPaint();
  const paints = {
    skin: suitPaint.material,
    outline: createOutlinePaint(),
  };
  const hips = createJoint(paints, [0, 0, 0], { suit: [ball(0.22, [0, 0, 0], [1.05, 0.75, 0.95])] });
  const legs = [-1, 1].map((side) => createLeg(paints, side));
  hips.add(...legs.map(({ thigh }) => thigh));
  const chest = createChest(paints);
  const head = createHead(paints);
  const arms = createArms(paints);
  chest.add(head, arms);
  const marks = [
    createMarks(chest, [[0.27, [0, 0.22, -0.381], Math.PI], [0.2, [0, 0.27, 0.256], 0]]), // on the pack and the chest
    createMarks(head, [[0.22, [0.316, 0.2, 0], Math.PI / 2], [0.22, [-0.316, 0.2, 0], -Math.PI / 2]]), // over the ears
  ];
  const body = new THREE.Group();
  body.position.y = JOINT.hips;
  body.add(hips, chest);
  const group = new THREE.Group();
  group.add(body);

  function showPaint(shares, team, isSafe) {
    suitPaint.show(shares, team);
    for (const mark of marks) mark.material = MARKS[team];
    paints.outline.color.set(isSafe ? COLOUR.safe : COLOUR.outline);
  }

  return { group, body, hips, legs, chest, head, arms, showPaint };
}
