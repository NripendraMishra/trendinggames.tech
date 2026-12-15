// Keyboard, mouse and touch → the fighter's controls. The bots make the same controls object without a keyboard.
import { readStick } from './stick.js';

const KEYS = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  drift: ['Space'],
  swap: ['KeyQ'],
  reset: ['KeyR'],
};

let isOnTouch = matchMedia('(pointer: coarse)').matches; // what the player uses now; a touch laptop has both
let isListening = false; // only while the player drives; the menus need the same keys
const held = new Set();
// presses, not held keys: kept until they are taken
let wasResetPressed = false;
let wasUsePressed = false;
let wasSwapPressed = false;
let stick = null; // { x, y } in -1..1 while a thumb is on it
let isDriftTouched = false;
const pointer = { x: 0, y: 0.1 }; // -1..1 across and up the screen; a little ahead of the car until the mouse moves

addEventListener('keydown', (event) => {
  if (!isListening || event.ctrlKey || event.metaKey) return; // leave Ctrl+R and friends to the browser
  if (Object.values(KEYS).flat().includes(event.code)) event.preventDefault(); // no page scroll on arrows / Space
  if (KEYS.reset.includes(event.code) && !event.repeat) wasResetPressed = true;
  if (KEYS.swap.includes(event.code) && !event.repeat) wasSwapPressed = true;
  held.add(event.code);
});
addEventListener('keyup', (event) => held.delete(event.code));

function setTouch(isOn) {
  isOnTouch = isOn;
  document.body.classList.toggle('touch', isOn); // swaps the key hints for touch ones and shows the buttons
}
setTouch(isOnTouch);
addEventListener('pointerdown', ({ pointerType }) => setTouch(pointerType === 'touch'), true);
addEventListener('pointermove', (event) => {
  if (event.pointerType === 'touch') return; // a thumb on the stick is no aim
  if (isOnTouch && event.pointerType === 'mouse') setTouch(false);
  pointer.x = (event.clientX / innerWidth) * 2 - 1;
  pointer.y = 1 - (event.clientY / innerHeight) * 2;
});
addEventListener('pointerdown', (event) => {
  if (!isListening || event.target.id !== 'game' || event.pointerType === 'touch') return; // a click on a button is no throw
  if (event.button === 0) wasUsePressed = true;
  if (event.button === 2) wasSwapPressed = true;
});
addEventListener('contextmenu', (event) => { if (isListening) event.preventDefault(); }); // the right button swaps
addEventListener('blur', () => held.clear()); // a key let go in another window would stay held

/** Turns the player's keys and clicks on or off; what was held or pressed is forgotten. */
export function listen(isOn) {
  isListening = isOn;
  held.clear();
  stick = null;
  isDriftTouched = false;
  wasResetPressed = wasUsePressed = wasSwapPressed = false;
}

const isHeld = (action) => KEYS[action].some((code) => held.has(code));

// For the buttons on a touch screen (touch.js).
export function holdStick(push) { if (isListening) stick = push; }
export function holdDrift(isDown) { isDriftTouched = isDown && isListening; }
export function pressUse() { if (isListening) wasUsePressed = true; }
export function pressSwap() { if (isListening) wasSwapPressed = true; }
export function pressReset() { if (isListening) wasResetPressed = true; }

/** Is the player on a touch screen, so without a mouse to aim with? */
export const isTouch = () => isOnTouch;

export function readControls() {
  if (stick) return { ...readStick(stick), isDrifting: isDriftTouched };
  return {
    throttle: (isHeld('forward') ? 1 : 0) - (isHeld('back') ? 1 : 0),
    steer: (isHeld('left') ? 1 : 0) - (isHeld('right') ? 1 : 0),
    isDrifting: isHeld('drift'),
  };
}

/** Where the mouse is: { x, y } in -1..1. */
export const readPointer = () => pointer;

/** { isUsing, isSwapping }: each true once per press. */
export function takeItemPresses() {
  const presses = { isUsing: wasUsePressed, isSwapping: wasSwapPressed };
  wasUsePressed = false;
  wasSwapPressed = false;
  return presses;
}

/** True once per press of the reset key. */
export function takeResetPress() {
  const wasPressed = wasResetPressed;
  wasResetPressed = false;
  return wasPressed;
}
