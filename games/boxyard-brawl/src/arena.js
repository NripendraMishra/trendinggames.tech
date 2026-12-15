// The yard as plain data: containers, ramps, start spots, and the solid shapes the car and camera run into.
// No drawing here, so the bots, the headless check and later the online server can use the same yard.
// Metres; y is up. A yaw turns a shape's own x / z axes the way Three.js rotation.y does.

export const YARD_HALF = 60;
export const CONTAINER = { length: 12, width: 4, height: 3.6, wall: 0.24 };
const BORDER_HEIGHT = 30; // far above any jump: nothing leaves the yard

// One quarter of the yard; the other three are this one turned by 90°, so no corner has an advantage.
// The length runs along x at yaw 0.
const QUARTER = [
  { x: 30, z: 18, yaw: 0 }, // this one and the next make an L to hide in
  { x: 38, z: 24, yaw: Math.PI / 2 },
  { x: 22, z: 32, yaw: 0, isOpen: true },
  { x: 48, z: 44, yaw: Math.PI / 2, levels: 2 },
  { x: 32, z: 46, yaw: 0 },
  { x: 16, z: 46, yaw: Math.PI / 2 },
  { x: 54, z: 28, yaw: 0 },
  { x: 14, z: 20, yaw: Math.PI / 4 },
  { x: 2, z: 44, yaw: Math.PI / 2 },
];
// straight down the lane beside the ramp, into the middle; and out of each corner along the yard's edge
const STARTS = [{ x: 6.5, z: 47, yaw: Math.PI }, { x: 50, z: 56, yaw: -Math.PI / 2 }];

// Power-up boxes in each quarter. Two names take turns round the yard, so the middle holds two barrels and two magnets.
const BOXES = [
  { x: 8.5, z: 8.5, items: ['barrel', 'magnet'] },
  { x: 33, z: 23.2, items: ['tyre'] }, // in the nook of the L
  { x: 22, z: 32, items: ['shield'] }, // inside the open container
  { x: 55, z: 50, items: ['paint', 'nitro'] },
  { x: 56, z: 33, items: ['repair'] }, // the best hidden lane, walled on both sides
];
// on the two roofs the ramps point at: only a jump gets there
const ROOF_BOXES = [{ x: 2, z: 44 }, { x: -2, z: -44 }].map((spot) => ({ ...spot, y: CONTAINER.height, item: 'jackpot' }));

// Each ramp rises along its own +z and points at a container 10 m on: at top speed the car lands on its roof.
const RAMPS = [
  { x: 2, z: 24, yaw: 0 },
  { x: -2, z: -24, yaw: Math.PI },
];
const RAMP = { halfX: 2.4, halfZ: 4, height: 2.6 };

function turnQuarter(spot, turns) {
  let { x, z } = spot;
  for (let i = 0; i < turns; i++) [x, z] = [z, -x];
  return { ...spot, x, z, yaw: (spot.yaw ?? 0) + (turns * Math.PI) / 2 };
}

const allQuarters = (spots) => [0, 1, 2, 3].flatMap((turns) => spots.map((spot) => turnQuarter(spot, turns)));

const makeShape = ({ x, z, yaw }, halfX, halfZ) => ({ x, z, cos: Math.cos(yaw), sin: Math.sin(yaw), halfX, halfZ });

function solidsOfContainer(container) {
  const { length, width, height, wall } = CONTAINER;
  const top = height * container.levels;
  if (!container.isOpen) return [{ ...makeShape(container, length / 2, width / 2), bottom: 0, top }];
  const sides = [-1, 1].map((side) => {
    const offset = side * (width / 2 - wall / 2);
    const x = container.x + Math.sin(container.yaw) * offset;
    const z = container.z + Math.cos(container.yaw) * offset;
    return { ...makeShape({ x, z, yaw: container.yaw }, length / 2, wall / 2), bottom: 0, top };
  });
  return [...sides, { ...makeShape(container, length / 2, width / 2), bottom: top - wall, top }];
}

function borderSolids() {
  const thickness = CONTAINER.width / 2;
  const middle = YARD_HALF + thickness;
  return [0, 1, 2, 3].map((side) => {
    const yaw = (side * Math.PI) / 2;
    const spot = { x: Math.sin(yaw) * middle, z: Math.cos(yaw) * middle, yaw };
    return { ...makeShape(spot, YARD_HALF + CONTAINER.width, thickness), bottom: 0, top: BORDER_HEIGHT };
  });
}

function boxSpots() {
  const onGround = [0, 1, 2, 3].flatMap((turns) =>
    BOXES.map((box) => {
      const { x, z } = turnQuarter(box, turns);
      return { x, y: 0, z, item: box.items[turns % box.items.length] };
    }));
  return [...onGround, ...ROOF_BOXES];
}

/** The whole yard: { containers, ramps, starts, boxes, solids }. */
export function createArena() {
  const containers = allQuarters(QUARTER).map((spot) => ({ isOpen: false, levels: 1, ...spot }));
  return {
    containers,
    ramps: RAMPS.map((ramp) => ({ ...makeShape(ramp, RAMP.halfX, RAMP.halfZ), yaw: ramp.yaw, height: RAMP.height })),
    starts: STARTS.flatMap((start) => allQuarters([start])),
    boxes: boxSpots(),
    solids: [...containers.flatMap(solidsOfContainer), ...borderSolids()],
  };
}
