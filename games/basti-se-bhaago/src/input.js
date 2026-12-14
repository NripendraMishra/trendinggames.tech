// Keyboard controls (desktop; touch comes in the mobile step). Turns held keys into the car's controls.
//   steer: A / ← left, D / → right     brake: S / ↓     boost: W / ↑
const KEYS = {
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  brake: ['KeyS', 'ArrowDown'],
  boost: ['KeyW', 'ArrowUp'],
};

const held = new Set();

addEventListener('keydown', (event) => {
  if (Object.values(KEYS).flat().includes(event.code)) event.preventDefault(); // no page scroll on arrows
  held.add(event.code);
});
addEventListener('keyup', (event) => held.delete(event.code));
addEventListener('blur', () => held.clear()); // a key let go in another window would stay held

const isHeld = (action) => KEYS[action].some((code) => held.has(code));

/** The car's controls from the keys held now. */
export function readControls() {
  return {
    steer: (isHeld('left') ? 1 : 0) - (isHeld('right') ? 1 : 0),
    isBraking: isHeld('brake'),
    isBoosting: isHeld('boost'),
  };
}
