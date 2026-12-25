// How a door looks: the frame in the wall, the leaf on its hinge, the knobs.
import { Group, Mesh, SphereGeometry } from 'three';
import { boxes } from './boxes.js';
import { LEAF, LEAF_WIDTH } from './door.js';
import { DOORWAY, WALL } from './plan.js';

const TRIM = { wide: 0.13, thick: 0.05 };
const KNOB = { height: 1.02, fromEdge: 0.075, out: 0.07, radius: 0.032 };
const RIM = 0.016; // how far the frame of the leaf stands out from its panels

/** Built along x, the doorway in the middle. */
function frameWood() {
  const [half, deep] = [DOORWAY.width / 2, WALL / 2 + 0.001];
  const { height } = DOORWAY;
  const list = [[-half - 0.02, 0, -deep, -half + 0.012, height, deep], [half - 0.012, 0, -deep, half + 0.02, height, deep], [-half, height - 0.012, -deep, half, height + 0.02, deep], [-half, -0.02, -deep, half, 0.012, deep]];
  for (const side of [-1, 1]) {
    const [near, far] = [side * deep, side * (deep + TRIM.thick)];
    list.push([-half - TRIM.wide, 0, near, -half, height + TRIM.wide, far], [half, 0, near, half + TRIM.wide, height + TRIM.wide, far], [-half, height, near, half, height + TRIM.wide, far],
      [-half - TRIM.wide - 0.04, height + TRIM.wide, near, half + TRIM.wide + 0.04, height + TRIM.wide + 0.05, side * (deep + 0.08)]);
  }
  return list;
}

/** Built along x, from the hinge to the latch. */
function leafWood() {
  const [wide, top, half] = [LEAF_WIDTH, DOORWAY.height - 0.02, LEAF.thickness / 2];
  const rim = half + RIM;
  return [
    [0, 0.018, -half, wide, top, half],
    ...[[0, 0.12, 0.018, top], [wide - 0.12, wide, 0.018, top], [0, wide, 0.018, 0.25], [0, wide, top - 0.14, top], [0, wide, 0.92, 1.1], [wide / 2 - 0.05, wide / 2 + 0.05, 0.018, top]]
      .map(([x0, x1, y0, y1]) => [x0, y0, -rim, x1, y1, rim]),
  ];
}

/** plan: one of PASSAGES. */
export function buildFrame({ x, z, across, floor = 0 }, surfaces) {
  const frame = new Mesh(boxes(frameWood()), surfaces.wood);
  frame.position.set(x, floor, z);
  if (across === 'x') frame.rotation.y = Math.PI / 2;
  frame.castShadow = frame.receiveShadow = true;
  return frame;
}

/** door: see door.js. Returns { group, show() }: show puts the leaf where the door is now. */
export function createDoorView(door, surfaces) {
  const group = new Group();
  const leaf = new Group();
  leaf.position.set(door.hinge.x, door.plan.floor ?? 0, door.hinge.z);
  leaf.add(new Mesh(boxes(leafWood()), surfaces.wood));
  for (const side of [-1, 1]) {
    const knob = new Mesh(new SphereGeometry(KNOB.radius, 16, 10), surfaces.brass);
    knob.position.set(LEAF_WIDTH - KNOB.fromEdge, KNOB.height, side * KNOB.out);
    leaf.add(knob);
  }
  leaf.traverse((part) => { part.castShadow = part.receiveShadow = part.isMesh === true; });
  group.add(buildFrame(door.plan, surfaces), leaf);
  return { group, show: () => { leaf.rotation.y = door.shutTurn + door.angle; } };
}
