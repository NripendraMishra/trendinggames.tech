// The car: plain logic, no Three.js or DOM (the view and the Node checks both use it).
// It always drives forward; the player steers, brakes for tight turns and boosts, and holds reverse to back out of
// a wrong gali or off a wall (let go, and it drives forward again).
// Heading 0 = driving towards -z (into the screen); a positive heading turns left.

export const CAR = {
  cruiseSpeed: 14, // m/s (~50 km/h), the speed with no button held
  boostSpeed: 22, // m/s (~80 km/h)
  brakeSpeed: 5, // m/s: braking slows the car to this, never to a stop (the car must keep moving: the chase)
  reverseSpeed: 4, // m/s backwards while reverse is held: slow, so backing out costs ground to the chudail
  offRoadSpeed: 7, // m/s: the most the car does off the road, boost or not
  acceleration: 6, // m/s², speeding up and easing back from a boost
  braking: 14, // m/s², slowing down with the brake held
  turnRate: 0.9, // rad/s at most (1.3 felt too twitchy); a 40 m bend needs 0.35 at cruise
  // the tightest circle the car turns in: like a real car, a slow car turns sharper, so braking is how the
  // galis' 90° corners are taken (turn rate = speed / radius, up to turnRate: from about 4.5 m/s)
  minTurnRadius: 5,
  // at least this turn rate at any speed: after a crash the car is almost stopped and must still be able to
  // steer away from the wall
  minTurnRate: 0.3,
  steerResponse: 6, // per second: how fast the wheel follows the key, so a key press is not a jerk
  bounce: 0.3, // share of the impact speed the car rolls back with after a hit
  // damage points per m/s of impact: head-on at cruise = 14, at boost = 22 (halved from 2 once damage slowed and
  // then stopped the car: a careful run was dying in the khet)
  damagePerImpact: 1,
  scrapeSpeed: 1.5, // m/s: impacts below this are scrapes (no damage, no bounce)
  maxDamage: 100, // at this the engine dies for good, and the car rolls to a stop
  // share of its speed the car has lost at maxDamage: each hit makes it slower, so she gains on a battered car
  damageSlowdown: 0.4,
  pothole: { damage: 0, slowdown: 2 }, // a knock: damage points and m/s lost
  // how hard a knock shakes the driver per m/s it costs, in the same m/s as a crash's impact (a pothole = 3)
  knockJolt: 1.5,
  mudGrip: 0.5, // share of the steering left on mud
  // m/s the car slides sideways on mud, to the left: mud is only on the nadi road, where the river is on the left
  mudSlide: 1.2,
};

/** The engine has died of its damage: the car cannot drive on. */
export function isEngineDead(car) {
  return car.damage >= CAR.maxDamage;
}

export function createCar(x, z) {
  return { x, z, heading: 0, speed: CAR.cruiseSpeed, steer: 0, damage: 0 };
}

/**
 * controls: { steer: -1..1 (+1 = left), isBraking, isBoosting, isReversing }. dt in seconds.
 * ground: { isOffRoad: off the road surface, isOnMud, isStalled: the engine has stalled (stall.js) }.
 */
export function stepCar(car, controls, dt, ground) {
  const isSlowing = controls.isBraking || controls.isReversing;
  car.speed = approach(car.speed, targetSpeed(car, controls, ground), (isSlowing ? CAR.braking : CAR.acceleration) * dt);
  car.steer = approach(car.steer, controls.steer, CAR.steerResponse * dt);
  const grip = ground.isOnMud ? CAR.mudGrip : 1;
  car.heading += car.steer * turnRateAt(car.speed) * grip * dt;
  car.x -= Math.sin(car.heading) * car.speed * dt;
  car.z -= Math.cos(car.heading) * car.speed * dt;
  if (ground.isOnMud) {
    // the car's left is (-cos, +sin) of the heading
    car.x -= Math.cos(car.heading) * CAR.mudSlide * dt;
    car.z += Math.sin(car.heading) * CAR.mudSlide * dt;
  }
}

/**
 * A knock that is not a crash into a prop: a pothole under the wheels, an animal running into the car.
 * knock: { damage, slowdown (m/s) }. Returns how hard it shakes the driver.
 */
export function takeKnock(car, knock) {
  car.damage = Math.min(CAR.maxDamage, car.damage + knock.damage);
  // a knock slows the car, but not below brake speed (unless it was slower already)
  car.speed = Math.max(Math.min(car.speed, CAR.brakeSpeed), car.speed - knock.slowdown);
  return knock.slowdown * CAR.knockJolt;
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
  car.speed = -Math.sign(car.speed) * impact * CAR.bounce; // rolls back the way it came, forwards after reversing into a wall
  return impact;
}

// rad/s at full steer: speed / turning radius, capped; reversing turns the other way
function turnRateAt(speed) {
  const rate = Math.max(CAR.minTurnRate, Math.min(CAR.turnRate, Math.abs(speed) / CAR.minTurnRadius));
  return speed < 0 ? -rate : rate;
}

function targetSpeed(car, controls, { isOffRoad, isStalled }) {
  if (isEngineDead(car) || isStalled) return 0; // it coasts to a stop (at the acceleration rate: no brake held)
  if (controls.isReversing) return -CAR.reverseSpeed;
  const share = 1 - CAR.damageSlowdown * (car.damage / CAR.maxDamage);
  if (controls.isBraking) return Math.min(CAR.brakeSpeed, CAR.cruiseSpeed * share);
  if (isOffRoad) return CAR.offRoadSpeed * share;
  if (controls.isBoosting) return CAR.boostSpeed * share;
  return CAR.cruiseSpeed * share;
}

function approach(value, target, maxChange) {
  if (value < target) return Math.min(target, value + maxChange);
  return Math.max(target, value - maxChange);
}
