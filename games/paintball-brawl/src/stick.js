// The thumb stick → running. Numbers only, so a check can prove what each push does.
const IDLE_BELOW = 0.2; // of the stick's full way: a resting thumb does nothing
const FULL_FROM = 0.75; // a thumb seldom gets right to the rim
const STRAIGHT = 0.2; // a thumb never pushes quite straight; a hair backwards would also cost running speed

const straighten = (value) => (Math.abs(value) < STRAIGHT ? 0 : value);

/** push: { x, y } in -1..1, right and up. Returns { ahead, aside } as player.js wants them. */
export function readStick({ x, y }) {
  const way = Math.hypot(x, y);
  if (way < IDLE_BELOW) return { ahead: 0, aside: 0 };
  const speed = Math.min(1, (way - IDLE_BELOW) / (FULL_FROM - IDLE_BELOW));
  const ahead = straighten(y / way);
  const aside = straighten(x / way);
  const length = Math.hypot(ahead, aside);
  return { ahead: (ahead / length) * speed, aside: (aside / length) * speed };
}
