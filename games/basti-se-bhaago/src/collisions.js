// Collisions between the car and the props, and what the front wheels are on (a pothole, mud). Plain logic, no Three.js or DOM (the game and the Node checks use it).
// Seen from above: each solid prop is a box on the ground (turned with the prop), the car is two circles,
// one over the front wheels and one over the back. Props are kept in a grid of cells so a step only tests
// the few near the car.

// Half sizes on the ground in metres, in the prop's own axes (x = towards the road, z = along it), at scale 1.
// Props not listed (crops, reeds, lane dashes, the bridge's beams and pillars under the deck) are driven through.
const FOOTPRINTS = {
  house: [2.5, 3],
  peepal: [0.4, 0.4], // the trunk: the crown is above the car
  swing: [0.15, 1.1],
  scarecrow: [0.8, 0.15], // the arms reach across the road
  haystack: [1.1, 1.1],
  hut: [1.5, 1.5],
  pyre: [1.2, 1.2],
  deadTree: [0.3, 0.3],
  wall: [0.2, 2],
  boulder: [0.8, 0.8],
  railingPost: [0.08, 0.08],
  railingBar: [0.06, 1],
  lamp: [0.1, 0.1],
  sign: [1.5, 0.1],
  // the road blocks: across the road (local x)
  fallenTree: [4, 0.4],
  bailgadi: [1.7, 1],
  malba: [1.5, 1.2],
};

// Flat things on the road the car drives over: half sizes like FOOTPRINTS (a pothole is round: [radius]).
const SURFACES = {
  pothole: [0.55],
  mud: [2.6, 7],
};

const CELL = 10; // metres
const CAR_RADIUS = 0.85; // the car is about 1.7 m wide
const CAR_CIRCLES = [-1.7, 0.5]; // metres along the car from the driver's eye (-z = forward): front and back

/** layout: from createLayout. Returns the world the car collides with and drives over. */
export function createColliders(layout) {
  const cells = new Map();
  const potholes = [];
  const mudPatches = [];
  for (const { kit, poses } of layout) {
    if (kit === 'pothole') {
      for (const pose of poses) potholes.push({ x: pose.x, z: pose.z, radius: SURFACES.pothole[0] * pose.scale });
    }
    if (kit === 'mud') for (const pose of poses) mudPatches.push(orientedBox(pose, SURFACES.mud));
    const footprint = FOOTPRINTS[kit];
    if (!footprint) continue;
    for (const pose of poses) {
      const collider = orientedBox(pose, footprint);
      const reach = Math.hypot(collider.halfX, collider.halfZ);
      forEachCell(pose.x - reach, pose.z - reach, pose.x + reach, pose.z + reach, (key) => {
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(collider);
      });
    }
  }
  return { cells, potholes, mudPatches };
}

/**
 * What the front wheels are on: { pothole: the pothole they are in or null, isOnMud }.
 * A plain list scan: a level has a few dozen potholes and patches.
 */
export function surfaceUnder(world, car) {
  // the front circle's centre (CAR_CIRCLES[0] is negative: ahead of the eye)
  const x = car.x + Math.sin(car.heading) * CAR_CIRCLES[0];
  const z = car.z + Math.cos(car.heading) * CAR_CIRCLES[0];
  const pothole = world.potholes.find((hole) => Math.hypot(x - hole.x, z - hole.z) < hole.radius) ?? null;
  const isOnMud = world.mudPatches.some((patch) => isInsideBox(x, z, patch));
  return { pothole, isOnMud };
}

/**
 * Pushes the car out of any prop it overlaps. Returns the hit's normal { x, z } (pointing away from the props)
 * or null when the car touches nothing. Moves the car only; what the hit does to it is the car's job.
 */
export function pushOutOfProps(world, car) {
  let pushX = 0;
  let pushZ = 0;
  const forwardX = -Math.sin(car.heading);
  const forwardZ = -Math.cos(car.heading);
  for (const along of CAR_CIRCLES) {
    const centreX = car.x - forwardX * along;
    const centreZ = car.z - forwardZ * along;
    for (const collider of nearbyColliders(world, centreX, centreZ)) {
      const push = circleOutOfBox(centreX + pushX, centreZ + pushZ, CAR_RADIUS, collider);
      if (!push) continue;
      pushX += push.x;
      pushZ += push.z;
    }
  }
  if (pushX === 0 && pushZ === 0) return null;
  car.x += pushX;
  car.z += pushZ;
  const length = Math.hypot(pushX, pushZ);
  return { x: pushX / length, z: pushZ / length };
}

// The colliders in the cells around a point (a collider can sit in several cells: a Set drops the repeats).
function nearbyColliders(world, x, z) {
  const found = new Set();
  forEachCell(x - CAR_RADIUS, z - CAR_RADIUS, x + CAR_RADIUS, z + CAR_RADIUS, (key) => {
    for (const collider of world.cells.get(key) ?? []) found.add(collider);
  });
  return found;
}

function orientedBox(pose, halfSize) {
  return {
    x: pose.x,
    z: pose.z,
    cos: Math.cos(pose.yaw),
    sin: Math.sin(pose.yaw),
    halfX: halfSize[0] * pose.scale,
    halfZ: halfSize[1] * pose.scale,
  };
}

function isInsideBox(x, z, box) {
  const dx = x - box.x;
  const dz = z - box.z;
  return Math.abs(box.cos * dx - box.sin * dz) <= box.halfX && Math.abs(box.sin * dx + box.cos * dz) <= box.halfZ;
}

// The smallest move that takes the circle out of the box, or null if they do not overlap.
function circleOutOfBox(x, z, radius, box) {
  // into the box's own axes (the same turn as the prop's yaw)
  const dx = x - box.x;
  const dz = z - box.z;
  const localX = box.cos * dx - box.sin * dz;
  const localZ = box.sin * dx + box.cos * dz;
  const nearestX = Math.max(-box.halfX, Math.min(box.halfX, localX));
  const nearestZ = Math.max(-box.halfZ, Math.min(box.halfZ, localZ));
  let awayX = localX - nearestX;
  let awayZ = localZ - nearestZ;
  let distance = Math.hypot(awayX, awayZ);
  let depth;
  if (distance > 0) {
    if (distance >= radius) return null;
    depth = radius - distance;
    awayX /= distance;
    awayZ /= distance;
  } else {
    // the centre is inside the box: out through the nearest side
    const outX = box.halfX - Math.abs(localX);
    const outZ = box.halfZ - Math.abs(localZ);
    if (outX < outZ) [awayX, awayZ, depth] = [Math.sign(localX) || 1, 0, outX + radius];
    else [awayX, awayZ, depth] = [0, Math.sign(localZ) || 1, outZ + radius];
  }
  // back to world axes
  return {
    x: (box.cos * awayX + box.sin * awayZ) * depth,
    z: (-box.sin * awayX + box.cos * awayZ) * depth,
  };
}

function forEachCell(minX, minZ, maxX, maxZ, visit) {
  for (let cellX = Math.floor(minX / CELL); cellX <= Math.floor(maxX / CELL); cellX++) {
    for (let cellZ = Math.floor(minZ / CELL); cellZ <= Math.floor(maxZ / CELL); cellZ++) visit(`${cellX},${cellZ}`);
  }
}
