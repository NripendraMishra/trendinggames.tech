// The car's own rules: speed, steering, slopes, and what a hit does to it. Plain logic, no Three.js or DOM.
// As in the first game it always drives forward: the player steers, brakes, boosts, and holds reverse to back off a
// wall. New here: tyres have only so much grip, so a car that comes into a hairpin too fast runs wide; and slopes.
// Heading 0 = towards -z; a positive heading turns left.

export const CAR = {
  cruiseSpeed: 12, // m/s (43 km/h), with no button held
  boostSpeed: 18, // m/s (65 km/h)
  brakeSpeed: 5, // m/s: braking slows to this, never to a stop (the chase)
  reverseSpeed: 4,
  runawaySpeed: 25, // m/s: without brakes, downhill, it gets no faster than this
  runaway: 2.4, // share of the slope's pull that such a car gains by; the rest goes into the engine and the air
  pullingUp: 6, // m/s²: gently, to a stop (the petrol pump)
  acceleration: 5, // m/s²
  braking: 12,
  slopePull: 1.5, // share of its speed the car loses on a climb of 100%, and gains on the way down
  gravity: 9.8, // m/s²: takes from the brakes on the way down
  turnRate: 0.9, // rad/s at most
  grip: 7, // m/s² sideways: a 15 m hairpin holds up to 10 m/s, so cruise speed runs wide there
  minTurnRadius: 5, // metres
  minTurnRate: 0.3, // rad/s at any speed: after a crash the car must still be able to turn away
  steerResponse: 5, // per second: how fast the wheel follows the key
  // hits
  scrapeSpeed: 1.5, // m/s into the wall: less does no damage
  glancing: 0.6, // share of the speed that goes into the wall (a sine): above it the car bounces back, below it slides along
  bounce: 0.3, // share of the impact it rolls back with
  slideTurnRate: 3, // rad/s: how fast a wall turns a sliding car along it
  slideLoss: 0.5, // share of the impact lost as a slide begins
  slideFriction: 3, // m/s² while it scrapes along
  sameHit: 0.3, // seconds: touching again within this is still the same hit
  damagePerImpact: 1.3, // points per m/s
  maxDamage: 100, // the engine dies
  damageSlowdown: 0.4, // share of its speed lost at maxDamage
};

export const createCar = () => ({ x: 0, z: 0, heading: 0, speed: 0, steer: 0, damage: 0, fuel: 1, sinceTouch: Infinity });

export const isEngineDead = (car) => car.damage >= CAR.maxDamage;

/** controls: { steer: -1..1 (+ = left), isBraking, isBoosting, isReversing, isHeld (it pulls up and stays), hasNoBrakes }. climb: the slope the way the car faces. */
export function stepCar(car, controls, climb, dt) {
  const isSlowing = controls.isBraking || controls.isReversing;
  const rate = controls.isHeld ? CAR.pullingUp : isSlowing ? CAR.braking + CAR.gravity * climb : CAR.acceleration;
  if (controls.hasNoBrakes && car.speed > 0 && !isEngineDead(car)) runAway(car, controls, climb, dt);
  else car.speed = approach(car.speed, targetSpeed(car, controls, climb), rate * dt);
  car.steer = approach(car.steer, controls.steer, CAR.steerResponse * dt);
  car.heading += car.steer * turnRateAt(car.speed) * dt;
  car.x -= Math.sin(car.heading) * car.speed * dt;
  car.z -= Math.cos(car.heading) * car.speed * dt;
  car.sinceTouch += dt;
}

/**
 * The car touches something solid. normal: { x, z }, away from it. Steep hits bounce, shallow ones slide along.
 * Returns the impact in m/s (0 for a scrape).
 */
export function applyHit(car, normal, dt) {
  const into = (Math.sin(car.heading) * normal.x + Math.cos(car.heading) * normal.z) * car.speed;
  if (into <= 0) return 0; // already on its way out
  const isNewHit = car.sinceTouch > CAR.sameHit;
  car.sinceTouch = 0;
  const impact = isNewHit && into > CAR.scrapeSpeed ? into : 0;
  car.damage = Math.min(CAR.maxDamage, car.damage + impact * CAR.damagePerImpact);
  const share = into / Math.abs(car.speed);
  const way = Math.sign(car.speed);
  if (share > CAR.glancing) {
    car.speed = into > CAR.scrapeSpeed ? -way * into * CAR.bounce : 0;
    return impact;
  }
  // turn the way that takes the car along the wall, and no further
  const turnsOut = Math.sign((Math.sin(car.heading) * normal.z - Math.cos(car.heading) * normal.x) * way);
  car.heading += turnsOut * Math.min(CAR.slideTurnRate * dt, Math.asin(share));
  car.speed = approach(car.speed, 0, impact * CAR.slideLoss + CAR.slideFriction * dt);
  return impact;
}

// rad/s at full steer: the tightest circle, the cap, and the grip that is left at this speed; backwards it turns the other way
function turnRateAt(speed) {
  const pace = Math.abs(speed);
  const rate = Math.max(CAR.minTurnRate, Math.min(CAR.turnRate, pace / CAR.minTurnRadius, CAR.grip / Math.max(pace, 1)));
  return speed < 0 ? -rate : rate;
}

// No pedal slows it: over its usual speed it takes whatever the slope gives. Reverse only bites when it hardly moves.
function runAway(car, { isBoosting, isReversing }, climb, dt) {
  if (isReversing && car.speed < CAR.reverseSpeed) car.speed = approach(car.speed, -CAR.reverseSpeed, CAR.acceleration * dt);
  else if (car.speed < (isBoosting ? CAR.boostSpeed : CAR.cruiseSpeed)) car.speed += CAR.acceleration * dt;
  else car.speed = Math.min(CAR.runawaySpeed, car.speed - CAR.runaway * CAR.gravity * climb * dt);
}

function targetSpeed(car, controls, climb) {
  if (isEngineDead(car) || car.fuel <= 0 || controls.isHeld) return 0;
  if (controls.isReversing) return -CAR.reverseSpeed;
  const share = (1 - CAR.damageSlowdown * (car.damage / CAR.maxDamage)) * (1 - CAR.slopePull * climb);
  if (controls.isBraking) return Math.min(CAR.brakeSpeed, CAR.cruiseSpeed * share);
  return (controls.isBoosting ? CAR.boostSpeed : CAR.cruiseSpeed) * share;
}

function approach(value, target, maxChange) {
  return value < target ? Math.min(target, value + maxChange) : Math.max(target, value - maxChange);
}
