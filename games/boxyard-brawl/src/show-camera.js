// The camera behind the menus. From the camera study: it follows the cars a little late, the subject stands beside the
// menu and not under it, the car in the garage is seen from below (it looks strong), and no shot stands quite still.
// metres, rad/s, per second; stays: seconds with one car before another may take its place; near: metres that make a fight
const TITLE = { reach: 17, height: 10.5, turn: 0.07, follow: 1.1, aside: 4.5, within: 74, fov: 50, stays: 7, near: 40 };
const GARAGE = { reach: 8.2, height: 0.75, looksAt: 0.35, swing: 0.45, pace: 0.22, fov: 38 }; // metres, radians, rad/s

const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));

export const createShowCamera = () => ({ time: 0, x: 0, z: 0, star: 0, staysFor: 0 });

/** Which car to follow: the one with the nearest rival. */
function pickStar(cars) {
  const rivalNear = cars.map((car) => Math.min(...cars.map((other) => (other === car ? Infinity : Math.hypot(other.x - car.x, other.z - car.z)))));
  return rivalNear.indexOf(Math.min(...rivalNear));
}

/** The spot between the car and its nearest rival, nearer to the car; just the car when it is alone. */
function fightSpot(cars, star) {
  const car = cars[star];
  const farness = (other) => Math.hypot(other.x - car.x, other.z - car.z);
  const [rival] = cars.filter((other) => other !== car).sort((a, b) => farness(a) - farness(b));
  const pull = 0.35 * Math.max(0, 1 - farness(rival) / TITLE.near);
  return { x: car.x + (rival.x - car.x) * pull, z: car.z + (rival.z - car.z) * pull };
}

/** Circles one fight after another. cars: [{ x, z }]. Returns { position, target, fov }. */
export function stepTitleCamera(camera, cars, dt) {
  camera.time += dt;
  const share = 1 - Math.exp(-TITLE.follow * dt);
  camera.staysFor -= dt;
  if (camera.staysFor <= 0) Object.assign(camera, { star: pickStar(cars), staysFor: TITLE.stays });
  const spot = fightSpot(cars, camera.star);
  for (const axis of ['x', 'z']) camera[axis] += (spot[axis] - camera[axis]) * share;
  const angle = 0.6 + camera.time * TITLE.turn;
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  return {
    position: {
      x: clamp(camera.x + sin * TITLE.reach, TITLE.within),
      y: TITLE.height + Math.sin(camera.time * 0.5) * 0.8,
      z: clamp(camera.z + cos * TITLE.reach, TITLE.within),
    },
    target: { x: camera.x - cos * TITLE.aside, y: 0, z: camera.z + sin * TITLE.aside }, // left of the cars: they stand on the right
    fov: TITLE.fov,
  };
}

/** Swings to and fro before a car on show at { x, y, z }; behind it lies the harbour. */
export function stepGarageCamera(camera, { x, y, z }, dt) {
  camera.time += dt;
  const angle = Math.sin(camera.time * GARAGE.pace) * GARAGE.swing;
  return {
    position: {
      x: x + Math.sin(angle) * GARAGE.reach,
      y: y + GARAGE.height + Math.sin(camera.time * 0.6) * 0.08,
      z: z + Math.cos(angle) * GARAGE.reach,
    },
    target: { x, y: y + GARAGE.looksAt, z },
    fov: GARAGE.fov,
  };
}
