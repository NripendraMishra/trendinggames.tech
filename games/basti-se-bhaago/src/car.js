// The car: plain logic, no Three.js or DOM (the view and the Node checks both use it).
// It always drives forward; the player steers, brakes for tight turns and boosts.
// Heading 0 = driving towards -z (into the screen); a positive heading turns left.

export const CAR = {
  cruiseSpeed: 14, // m/s (~50 km/h), the speed with no button held
  boostSpeed: 22, // m/s (~80 km/h)
  brakeSpeed: 5, // m/s: braking slows the car to this, never to a stop (the car must keep moving: the chase)
  offRoadSpeed: 7, // m/s: the most the car does off the road, boost or not
  acceleration: 6, // m/s², speeding up and easing back from a boost
  braking: 14, // m/s², slowing down with the brake held
  turnRate: 0.9, // rad/s at cruise speed or faster (1.3 felt too twitchy); a 40 m bend needs 0.35 at cruise
  steerResponse: 6, // per second: how fast the wheel follows the key, so a key press is not a jerk
  // at least this share of the turn rate at any speed: after a crash the car is almost stopped and must still
  // be able to steer away from the wall
  minTurnShare: 0.35,
  bounce: 0.3, // share of the impact speed the car rolls back with after a hit
  damagePerImpact: 2, // damage points per m/s of impact: head-on at cruise = 28, at boost = 44
  scrapeSpeed: 1.5, // m/s: impacts below this are scrapes (no damage, no bounce)
  maxDamage: 100,
};

export function createCar(x, z) {
  return { x, z, heading: 0, speed: CAR.cruiseSpeed, steer: 0, damage: 0 };
}

/** controls: { steer: -1..1 (+1 = left), isBraking, isBoosting }. dt in seconds. isOffRoad: off the road surface. */
export function stepCar(car, controls, dt, isOffRoad) {
  car.speed = approach(car.speed, targetSpeed(controls, isOffRoad), (controls.isBraking ? CAR.braking : CAR.acceleration) * dt);
  car.steer = approach(car.steer, controls.steer, CAR.steerResponse * dt);
  car.heading += car.steer * CAR.turnRate * turnShare(car.speed) * dt;
  car.x -= Math.sin(car.heading) * car.speed * dt;
  car.z -= Math.cos(car.heading) * car.speed * dt;
}

/**
 * A hit against a prop: normal = the push-out direction from collisions.js ({ x, z }, away from the prop).
 * Returns the impact speed in m/s (0 for a scrape), so the view can shake the driver's head with it.
 */
export function applyHit(car, normal) {
  const forwardX = -Math.sin(car.heading);
  const forwardZ = -Math.cos(car.heading);
  const impact = -(forwardX * normal.x + forwardZ * normal.z) * car.speed; // the speed straight into the prop
  if (impact < CAR.scrapeSpeed) {
    // a glancing touch: the car slides along, losing the speed that went into the prop
    car.speed -= Math.max(impact, 0);
    return 0;
  }
  car.damage = Math.min(CAR.maxDamage, car.damage + impact * CAR.damagePerImpact);
  car.speed = -impact * CAR.bounce;
  return impact;
}

// slower = turns less, like a real car's turning circle at low speed; reversing turns the other way
function turnShare(speed) {
  const share = Math.max(CAR.minTurnShare, Math.min(1, Math.abs(speed) / CAR.cruiseSpeed));
  return speed < 0 ? -share : share;
}

function targetSpeed(controls, isOffRoad) {
  if (controls.isBraking) return CAR.brakeSpeed;
  if (isOffRoad) return CAR.offRoadSpeed;
  if (controls.isBoosting) return CAR.boostSpeed;
  return CAR.cruiseSpeed;
}

function approach(value, target, maxChange) {
  if (value < target) return Math.min(target, value + maxChange);
  return Math.max(target, value - maxChange);
}
