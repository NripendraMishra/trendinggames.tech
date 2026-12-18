// The car going over the edge: it tips towards the gorge, drops, and tumbles down the slope. Plain logic, no Three.js.
const GRAVITY = 9.8;
const TIP = { roll: 0.55, pitch: 0.4 }; // rad/s as it goes over
const CLEARANCE = 1.25; // metres from the car's middle to the ground, so the driver's eyes stay above it
const BOUNCE = 0.3; // share of the downward speed it springs back with
const SLIDE_KEPT = 0.75; // share of its speed along the ground it keeps at each knock
const SPIN_PER_KNOCK = 0.16; // rad/s for each m/s of a knock
const SPIN_MOST = 3.2; // rad/s: faster is only dizzying
export const MIDDLE = 0.75; // metres above the wheels: the point it turns about

/** car: with x, y, z, heading, pitch, roll, speed. side: where the gorge is, 0 straight ahead. heightAt(x, z): the ground there. */
export function createFall(car, side, heightAt) {
  const velocity = { x: -Math.sin(car.heading) * car.speed, y: 0, z: -Math.cos(car.heading) * car.speed };
  const spin = { roll: -side * TIP.roll, pitch: -TIP.pitch };

  /** Moves the car; returns how hard it struck the ground this step (m/s, 0 = it did not). */
  function step(dt) {
    velocity.y -= GRAVITY * dt;
    car.x += velocity.x * dt;
    car.y += velocity.y * dt;
    car.z += velocity.z * dt;
    car.roll += spin.roll * dt;
    car.pitch += spin.pitch * dt;
    const lowest = heightAt(car.x, car.z) + CLEARANCE - MIDDLE;
    if (car.y >= lowest) return 0;
    car.y = lowest;
    const knock = Math.max(0, -velocity.y);
    velocity.y = knock * BOUNCE;
    velocity.x *= SLIDE_KEPT;
    velocity.z *= SLIDE_KEPT;
    spin.roll = Math.max(-SPIN_MOST, Math.min(SPIN_MOST, spin.roll - side * knock * SPIN_PER_KNOCK));
    spin.pitch *= 0.5;
    return knock;
  }
  return { step };
}
