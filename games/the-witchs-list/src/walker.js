// How the thief walks: speed, sliding along walls, steps. No picture, no keys.
import { wayOut } from './solids.js';

export const RADIUS = 0.27;
export const EYES = 1.62; // metres above the floor
export const PACE = { walk: 1.65, run: 3.4 }; // metres a second
const SLOWER = { back: 0.7, aside: 0.85 };
const QUICKNESS = 9; // how fast the feet follow: higher is sooner
const STRIDE = { walk: 0.72, run: 1.15 }; // metres a step
const TOUCH = 0.005; // metres that do not count as standing in something
const LONGEST_MOVE = 0.1; // metres at a time, or thin doors would be jumped over

/** Returns { x, z, yaw, pitch, height (of the eyes), speed, stride, steps, step(dt, controls, solids), standAt(place) }. stride: 0 to 1, how far the foot is; steps: made so far. */
export function createWalker({ x, z, yaw }) {
  const walker = { x, z, yaw, pitch: 0, height: EYES, speed: 0, stride: 0, steps: 0, step, standAt };
  let [pushX, pushZ] = [0, 0]; // where the feet want to go, metres a second

  function standAt(place) {
    Object.assign(walker, { x: place.x, z: place.z, yaw: place.yaw, pitch: 0, height: EYES, speed: 0 });
    [pushX, pushZ] = [0, 0];
  }

  /** controls: { ahead, aside: -1 to 1, isRunning, yaw, pitch }. */
  function step(dt, controls, solids) {
    walker.yaw = controls.yaw;
    walker.pitch = controls.pitch;
    const share = Math.max(1, Math.hypot(controls.ahead, controls.aside));
    const pace = controls.isRunning && controls.ahead > 0 ? PACE.run : PACE.walk;
    const ahead = (controls.ahead / share) * pace * (controls.ahead < 0 ? SLOWER.back : 1);
    const aside = (controls.aside / share) * pace * SLOWER.aside;
    const [sin, cos] = [Math.sin(walker.yaw), Math.cos(walker.yaw)];
    const follow = 1 - Math.exp(-QUICKNESS * dt);
    pushX += (-sin * ahead + cos * aside - pushX) * follow;
    pushZ += (-cos * ahead - sin * aside - pushZ) * follow;

    const before = { x: walker.x, z: walker.z };
    const parts = Math.max(1, Math.ceil((Math.hypot(pushX, pushZ) * dt) / LONGEST_MOVE));
    for (let i = 0; i < parts; i++) {
      const { x, z } = walker;
      walker.x += (pushX * dt) / parts;
      walker.z += (pushZ * dt) / parts;
      if (!getClear(solids) && isClear(solids, x, z)) Object.assign(walker, { x, z }); // a gap too narrow for a body
    }
    const moved = Math.hypot(walker.x - before.x, walker.z - before.z);
    walker.speed = dt > 0 ? moved / dt : 0;
    count(moved);
  }

  /** A few times: out of one thing one may slip into its neighbour. Returns whether it worked. */
  function getClear(solids) {
    for (let round = 0; round < 4; round++) {
      let wasClear = true;
      for (const box of solids) {
        const out = wayOut(box, walker.x, walker.z, RADIUS);
        if (!out) continue;
        walker.x += out.x;
        walker.z += out.z;
        wasClear = false;
      }
      if (wasClear) return true;
    }
    return isClear(solids, walker.x, walker.z);
  }

  const isClear = (solids, x, z) => !solids.some((box) => wayOut(box, x, z, RADIUS - TOUCH));

  function count(moved) {
    const long = walker.speed > (PACE.walk + PACE.run) / 2 ? STRIDE.run : STRIDE.walk;
    walker.stride += moved / long;
    while (walker.stride >= 1) {
      walker.stride -= 1;
      walker.steps += 1;
    }
  }

  return walker;
}
