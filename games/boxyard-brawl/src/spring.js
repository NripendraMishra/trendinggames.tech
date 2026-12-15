// A damped spring: moves a value to a target with a little overshoot, the way a car's body settles.
const LONGEST_STEP = 1 / 60; // a slow frame is cut up, or a stiff spring would blow up

export function createSpring(stiffness, damping) {
  return {
    value: 0,
    speed: 0,
    step(target, dt) {
      for (let left = dt; left > 1e-6; left -= LONGEST_STEP) {
        const slice = Math.min(left, LONGEST_STEP);
        this.speed += ((target - this.value) * stiffness - this.speed * damping) * slice;
        this.value += this.speed * slice;
      }
      return this.value;
    },
  };
}
