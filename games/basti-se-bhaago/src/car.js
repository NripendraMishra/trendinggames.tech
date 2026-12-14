// The car: plain logic, no Three.js or DOM (the view and the Node checks both use it).
// It always drives forward; the player steers, brakes for tight turns and boosts.
// Heading 0 = driving towards -z (into the screen); a positive heading turns left.

export const CAR = {
  cruiseSpeed: 14, // m/s (~50 km/h), the speed with no button held
  boostSpeed: 22, // m/s (~80 km/h)
  brakeSpeed: 5, // m/s: braking slows the car to this, never to a stop (the car must keep moving: the chase)
  acceleration: 6, // m/s², speeding up and easing back from a boost
  braking: 14, // m/s², slowing down with the brake held
  turnRate: 1.3, // rad/s at cruise speed or faster
  steerResponse: 6, // per second: how fast the wheel follows the key, so a key press is not a jerk
};

export function createCar(x, z) {
  return { x, z, heading: 0, speed: CAR.cruiseSpeed, steer: 0 };
}

/** controls: { steer: -1..1 (+1 = left), isBraking, isBoosting }. dt in seconds. */
export function stepCar(car, controls, dt) {
  car.speed = approach(car.speed, targetSpeed(controls), (controls.isBraking ? CAR.braking : CAR.acceleration) * dt);
  car.steer = approach(car.steer, controls.steer, CAR.steerResponse * dt);
  // slower = turns less, like a real car's turning circle at low speed
  car.heading += car.steer * CAR.turnRate * Math.min(1, car.speed / CAR.cruiseSpeed) * dt;
  car.x -= Math.sin(car.heading) * car.speed * dt;
  car.z -= Math.cos(car.heading) * car.speed * dt;
}

function targetSpeed(controls) {
  if (controls.isBraking) return CAR.brakeSpeed;
  if (controls.isBoosting) return CAR.boostSpeed;
  return CAR.cruiseSpeed;
}

function approach(value, target, maxChange) {
  if (value < target) return Math.min(target, value + maxChange);
  return Math.max(target, value - maxChange);
}
