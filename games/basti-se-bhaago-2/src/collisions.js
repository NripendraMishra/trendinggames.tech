// The car against what stands beside the road: pushes it back out and tells the car about the hit. Plain logic.
import { applyHit } from './car.js';

// the body, in metres from the driver's place (the car's middle)
const BODY = { front: 2.1, back: 1.9, halfWidth: 0.85 };
const CORNERS = [[BODY.front, -1], [BODY.front, 1], [-BODY.back, -1], [-BODY.back, 1]];
const DEEP = 0.6; // metres in one step: the car ran into the wall's end, not its side

/** Returns collide(car, before, dt): before = { x, z } of the last step. Answers the hardest impact in m/s. */
export function createCollisions(road, edges, posts) {
  return function collide(car, before, dt) {
    let hardest = 0;
    for (const [ahead, side] of CORNERS) hardest = Math.max(hardest, hitWall(car, ahead, side * BODY.halfWidth, before, dt));
    for (const post of posts) hardest = Math.max(hardest, hitPost(car, post, dt));
    return hardest;
  };

  function hitWall(car, ahead, across, before, dt) {
    const [sin, cos] = [Math.sin(car.heading), Math.cos(car.heading)];
    const at = road.locate(car.x - sin * ahead + cos * across, car.z - cos * ahead - sin * across, car.s);
    const side = Math.sign(at.offset) || 1;
    const depth = Math.abs(at.offset) - road.halfWidthAt(at.s) - edges.wallAt(at.s, side);
    if (depth <= 0) return 0;
    if (depth > DEEP) {
      Object.assign(car, before);
      const way = Math.sign(car.speed);
      return applyHit(car, { x: sin * way, z: cos * way }, dt);
    }
    const heading = road.at(at.s).heading;
    return push(car, { x: -side * Math.cos(heading), z: side * Math.sin(heading) }, depth, dt);
  }
}

function hitPost(car, { x, z, radius }, dt) {
  const [dx, dz] = [x - car.x, z - car.z];
  if (Math.abs(dx) + Math.abs(dz) > 5) return 0;
  const [sin, cos] = [Math.sin(car.heading), Math.cos(car.heading)];
  const ahead = -dx * sin - dz * cos;
  const across = dx * cos - dz * sin;
  const overAhead = Math.abs(ahead - (BODY.front - BODY.back) / 2) - (BODY.front + BODY.back) / 2 - radius;
  const overAcross = Math.abs(across) - BODY.halfWidth - radius;
  if (overAhead >= 0 || overAcross >= 0) return 0;
  if (overAhead > overAcross) { // out by the nearer face: the front (or back), or the side
    const way = Math.sign(ahead);
    return push(car, { x: sin * way, z: cos * way }, -overAhead, dt);
  }
  const way = -Math.sign(across);
  return push(car, { x: cos * way, z: -sin * way }, -overAcross, dt);
}

function push(car, normal, depth, dt) {
  car.x += normal.x * depth;
  car.z += normal.z * depth;
  return applyHit(car, normal, dt);
}
