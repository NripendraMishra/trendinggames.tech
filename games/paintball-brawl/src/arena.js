// The yard as plain data: containers, crates, barriers, ramps, start spots, and the solid shapes that players and
// the camera run into. No drawing here, so the bots, the headless check and later the online server share it.
// Metres; y is up. A yaw turns a shape's own x / z axes the way Three.js rotation.y does.

export const YARD_HALF = 54; // about 14 seconds on foot from wall to wall
export const CONTAINER = { length: 12, width: 4, height: 3.6, wall: 0.24 };
// both hide a standing player, and one jump still leads onto them; two crates reach a container's roof
export const CRATE = 1.85; // a cube
export const BARRIER = { length: 3, width: 0.5, height: 1.85 };
const BORDER_HEIGHT = 30; // far above any jump: nobody leaves the yard

// One quarter of the yard; the other three are this one turned by 90°, so no colour starts with an advantage.
// The length runs along x at yaw 0.
// The gaps of 3.8 between the one-level containers are for jumping from roof to roof: a ring round the middle, from it
// a way out over the tunnel, and a row along each side of the yard. check-walk jumps all of them.
const CONTAINERS = [
  { x: 2.8, z: 9, yaw: 0 }, // the ring round the middle; a ramp leads onto its roof
  { x: 5, z: 20.8, yaw: Math.PI / 2, isOpen: true }, // a tunnel on the way out; crates lead onto its roof
  { x: 5, z: 36.6, yaw: Math.PI / 2 }, // where the way out meets the row
  { x: 16.8, z: 40, yaw: 0 }, // the row's one end, with a ramp
  { x: 40, z: 6.8, yaw: Math.PI / 2 }, // the next side's row,
  { x: 40, z: 22.6, yaw: Math.PI / 2, isOpen: true }, // and its other end: a second tunnel, with crates
  { x: 27, z: 27, yaw: Math.PI / 4, levels: 2 }, // a tower between the middle and the corner
  { x: 45, z: 45, yaw: Math.PI / 4, levels: 2 }, // across the corner, with room to hide behind
];
const CRATES = [
  { x: 8, z: 18.6, yaw: 0 }, // steps up to the first tunnel's roof
  { x: 8, z: 20.5, yaw: 0, levels: 2 },
  { x: 43, z: 26.4, yaw: 0 }, // steps up to the second one's
  { x: 43, z: 24.5, yaw: 0, levels: 2 },
  { x: 4, z: 4, yaw: Math.PI / 4 }, // cover in the middle
  { x: 19.5, z: 16, yaw: 0.2 },
  { x: 21.36, z: 15.62, yaw: 0.2, levels: 2 },
  { x: 14, z: 26, yaw: 0.3 },
  { x: 33, z: 13.5, yaw: 0, levels: 2 },
  { x: 33, z: 15.4, yaw: 0 },
  { x: 16.5, z: 34.5, yaw: 0.1 },
  { x: 33.5, z: 33.5, yaw: Math.PI / 4 },
  { x: 34.5, z: 21.5, yaw: 0.4 },
  { x: 53.05, z: 16, yaw: 0, levels: 2 }, // along the wall
  { x: 53.05, z: 17.9, yaw: 0 },
  { x: 51, z: 36.5, yaw: 0.2 },
  { x: 14, z: 50, yaw: 0.15, levels: 2 },
  { x: 15.88, z: 49.72, yaw: 0.15 },
  { x: 35.5, z: 53.05, yaw: 0 },
  { x: 51, z: 51, yaw: Math.PI / 4 }, // in the corner, behind the stack
];
const BARRIERS = [
  { x: -2.5, z: 19, yaw: 0 }, // across the lane into the middle
  { x: 18, z: 29, yaw: Math.PI / 2 },
  { x: 28, z: 14.5, yaw: 0.5 },
  { x: -3.5, z: 31, yaw: 0.35 },
  { x: 33, z: 4, yaw: Math.PI / 2 },
  { x: 49, z: 25, yaw: 0 },
  { x: 24.5, z: 35.6, yaw: 0.2 },
  { x: 37.5, z: 37.5, yaw: Math.PI / 4 },
  { x: 0, z: 49, yaw: 0 },
];
// A ramp rises along its own +z, right up to the edge of a roof.
const RAMP = { halfX: 1.5, halfZ: 4.5, height: CONTAINER.height };
const RAMPS = [{ x: 13.3, z: 9, yaw: -Math.PI / 2 }, { x: 27.3, z: 40, yaw: -Math.PI / 2 }];
// medicine packs: shelter in each tunnel, and one on a roof for those who climb
const MEDICINES = [{ x: 5, y: 0, z: 20.8 }, { x: 40, y: 0, z: 22.6 }, { x: 16.8, y: CONTAINER.height, z: 40 }];
// along the wall, with room for the camera behind, looking into the yard
const STARTS = [{ x: 49, z: 4.5 }, { x: 49, z: 21.5 }, { x: 28, z: 49 }];

function turnQuarter(spot, turns) {
  let { x, z, yaw = 0 } = spot;
  for (let i = 0; i < turns; i++) [x, z] = [z, -x];
  return { ...spot, x, z, yaw: yaw + (turns * Math.PI) / 2 };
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

const solidOfCrate = (crate) => ({ ...makeShape(crate, CRATE / 2, CRATE / 2), bottom: 0, top: CRATE * crate.levels });
const solidOfBarrier = (barrier) => ({ ...makeShape(barrier, BARRIER.length / 2, BARRIER.width / 2), bottom: 0, top: BARRIER.height });

function borderSolids() {
  const thickness = CONTAINER.width / 2;
  const middle = YARD_HALF + thickness;
  return [0, 1, 2, 3].map((side) => {
    const yaw = (side * Math.PI) / 2;
    const spot = { x: Math.sin(yaw) * middle, z: Math.cos(yaw) * middle, yaw };
    return { ...makeShape(spot, YARD_HALF + CONTAINER.width, thickness), bottom: 0, top: BORDER_HEIGHT };
  });
}

/** The whole yard: { containers, crates, barriers, ramps, medicines, starts, solids }. */
export function createArena() {
  const containers = allQuarters(CONTAINERS).map((spot) => ({ isOpen: false, levels: 1, ...spot }));
  const crates = allQuarters(CRATES).map((spot) => ({ levels: 1, ...spot }));
  const barriers = allQuarters(BARRIERS);
  return {
    containers,
    crates,
    barriers,
    ramps: allQuarters(RAMPS).map((ramp) => ({ ...makeShape(ramp, RAMP.halfX, RAMP.halfZ), yaw: ramp.yaw, height: RAMP.height })),
    medicines: allQuarters(MEDICINES),
    starts: allQuarters(STARTS.map((start) => ({ ...start, yaw: Math.atan2(-start.x, -start.z) }))),
    solids: [...containers.flatMap(solidsOfContainer), ...crates.map(solidOfCrate), ...barriers.map(solidOfBarrier), ...borderSolids()],
  };
}
