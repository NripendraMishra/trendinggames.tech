// Keyboard controls (desktop; touch comes in the mobile step). Turns held keys into the car's controls.
//   steer: A / ← left, D / → right     brake: S / ↓     boost: W / ↑     reverse (held): R
//   headlights on / off: L
const KEYS = {
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  brake: ['KeyS', 'ArrowDown'],
  boost: ['KeyW', 'ArrowUp'],
  reverse: ['KeyR'],
  lights: ['KeyL'],
};

const held = new Set();
let lightPresses = 0; // a switch, not a held key: counted at the press and taken by readControls

addEventListener('keydown', (event) => {
  if (Object.values(KEYS).flat().includes(event.code)) event.preventDefault(); // no page scroll on arrows
  if (KEYS.lights.includes(event.code) && !event.repeat) lightPresses++;
  held.add(event.code);
});
addEventListener('keyup', (event) => held.delete(event.code));
addEventListener('blur', () => held.clear()); // a key let go in another window would stay held

const isHeld = (action) => KEYS[action].some((code) => held.has(code));

/** The car's controls from the keys held now. switchLights: the light key was pressed since the last call. */
export function readControls() {
  const switchLights = lightPresses % 2 === 1; // pressed twice in one frame = no change
  lightPresses = 0;
  return {
    steer: (isHeld('left') ? 1 : 0) - (isHeld('right') ? 1 : 0),
    isBraking: isHeld('brake'),
    isBoosting: isHeld('boost'),
    isReversing: isHeld('reverse'),
    switchLights,
  };
}
