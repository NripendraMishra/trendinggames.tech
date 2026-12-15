// Keyboard controls, and the touch buttons' presses (touch.js). Turns what is held into the car's controls.
//   steer: A / ← left, D / → right     brake: S / ↓     boost: W / ↑     reverse (held): R
//   headlights on / off: L     starter (the engine has stalled): Space, tapped
const KEYS = {
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  brake: ['KeyS', 'ArrowDown'],
  boost: ['KeyW', 'ArrowUp'],
  reverse: ['KeyR'],
  lights: ['KeyL'],
  starter: ['Space'],
};

const held = new Set();
const touchHeld = new Set(); // actions held down by a finger on a touch button
let lightPresses = 0; // a switch, not a held key: counted at the press and taken by readControls
let starterTaps = 0; // the same: each tap of the starter counts

addEventListener('keydown', (event) => {
  if (Object.values(KEYS).flat().includes(event.code)) event.preventDefault(); // no page scroll on arrows
  if (KEYS.lights.includes(event.code) && !event.repeat) lightPresses++;
  if (KEYS.starter.includes(event.code) && !event.repeat) starterTaps++;
  held.add(event.code);
});
addEventListener('keyup', (event) => held.delete(event.code));
addEventListener('blur', () => { // a key let go in another window would stay held
  held.clear();
  touchHeld.clear();
});

/** A touch button for a held action (steering, brake, boost, reverse) pressed (isDown) or let go. */
export function holdAction(action, isDown) {
  if (isDown) touchHeld.add(action);
  else touchHeld.delete(action);
}

/** A touch button for a switch tapped: 'lights' or 'starter', counted like their keys. */
export function tapAction(action) {
  if (action === 'lights') lightPresses++;
  if (action === 'starter') starterTaps++;
}

const isHeld = (action) => touchHeld.has(action) || KEYS[action].some((code) => held.has(code));

/**
 * The car's controls from the keys held now. switchLights: the light key was pressed since the last call;
 * starterTaps: times Space was tapped since the last call.
 */
export function readControls() {
  const switchLights = lightPresses % 2 === 1; // pressed twice in one frame = no change
  lightPresses = 0;
  const taps = starterTaps;
  starterTaps = 0;
  return {
    steer: (isHeld('left') ? 1 : 0) - (isHeld('right') ? 1 : 0),
    isBraking: isHeld('brake'),
    isBoosting: isHeld('boost'),
    isReversing: isHeld('reverse'),
    switchLights,
    starterTaps: taps,
  };
}
