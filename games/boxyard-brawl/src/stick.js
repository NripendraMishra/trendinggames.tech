// The thumb stick → gas and steering. Numbers only, so a check can prove what each push does.
const IDLE_BELOW = 0.25; // of the stick's full way: a resting thumb does nothing
const REVERSE_BELOW = -0.45; // pulled down this far brakes and reverses; sideways still means gas
const STEER = { from: 0.12, full: 0.8 }; // a thumb never pushes quite straight up, nor quite to the rim

/** push: { x, y } in -1..1, right and up, or null without a thumb on it. Returns { throttle, steer } as car.js wants them. */
export function readStick(push) {
  if (!push || Math.hypot(push.x, push.y) < IDLE_BELOW) return { throttle: 0, steer: 0 };
  const amount = Math.max(0, Math.min(1, (Math.abs(push.x) - STEER.from) / (STEER.full - STEER.from)));
  return { throttle: push.y < REVERSE_BELOW ? -1 : 1, steer: amount === 0 ? 0 : -Math.sign(push.x) * amount };
}
