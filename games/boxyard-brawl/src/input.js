// Keyboard → the car's controls. The bots make the same controls object without a keyboard.
const KEYS = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  drift: ['Space'],
  reset: ['KeyR'],
};

const held = new Set();
let wasResetPressed = false; // a press, not a held key: kept until readControls takes it

addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey) return; // leave Ctrl+R and friends to the browser
  if (Object.values(KEYS).flat().includes(event.code)) event.preventDefault(); // no page scroll on arrows / Space
  if (KEYS.reset.includes(event.code) && !event.repeat) wasResetPressed = true;
  held.add(event.code);
});
addEventListener('keyup', (event) => held.delete(event.code));
addEventListener('blur', () => held.clear()); // a key let go in another window would stay held

const isHeld = (action) => KEYS[action].some((code) => held.has(code));

export function readControls() {
  return {
    throttle: (isHeld('forward') ? 1 : 0) - (isHeld('back') ? 1 : 0),
    steer: (isHeld('left') ? 1 : 0) - (isHeld('right') ? 1 : 0),
    isDrifting: isHeld('drift'),
  };
}

/** True once per press of the reset key. */
export function takeResetPress() {
  const wasPressed = wasResetPressed;
  wasResetPressed = false;
  return wasPressed;
}
