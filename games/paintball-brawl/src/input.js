// Keyboard, mouse and touch → the player's controls. The bots make the same controls object without a keyboard.
import { readStick } from './stick.js';

const KEYS = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  jump: ['Space'],
};
const TURN = { mouse: 0.0022, finger: 0.006 }; // radians per pixel
const LARGEST_MOVE = 250; // pixels: Chrome now and then reports one huge leap of a captured mouse
const PITCH = { least: -1.1, most: 0.9 }; // radians

const held = new Set();
const look = { yaw: 0, pitch: 0 };
let wasJumpPressed = false; // kept until it is taken
let isTriggerHeld = false;
let isZoomHeld = false;
let stick = null; // { x, y } in -1..1 while a thumb is on it
let turnPace = 1; // share of the usual turning for the same hand movement
let hasTouched = false; // a key or the mouse since the last step
let isListening = false; // only while the player plays: the page has the mouse, or the fingers
let isOnTouch = matchMedia('(pointer: coarse)').matches; // what the player uses now; a touch laptop has both
let tellChange = () => {};

const isHeld = (action) => KEYS[action].some((code) => held.has(code));
const limit = (value, least, most) => Math.max(least, Math.min(most, value));

function letGo() {
  held.clear();
  isTriggerHeld = false;
  isZoomHeld = false;
  stick = null;
}

function setListening(isOn) {
  if (isOn === isListening) return;
  isListening = isOn;
  letGo();
  wasJumpPressed = false;
  tellChange(isOn);
}

function setTouch(isOn) {
  isOnTouch = isOn;
  document.body.classList.toggle('touch', isOn); // swaps the key hints for touch ones and shows the buttons
}

function turnBy(x, y, radians) {
  hasTouched = true;
  look.yaw -= x * radians * turnPace;
  look.pitch = limit(look.pitch - y * radians * turnPace, PITCH.least, PITCH.most);
}

/** Is the player on a touch screen, so without a mouse? */
export const isTouch = () => isOnTouch;

/** With a mouse only right after a click; just after Esc the browser refuses, then the next click works. */
export function startControl(canvas) {
  if (isOnTouch) setListening(true);
  else canvas.requestPointerLock()?.catch(() => {});
}

export function stopControl() {
  if (isOnTouch) setListening(false);
  else document.exitPointerLock?.();
}

/** onChange(isOn): the player took the controls, or let them go. */
export function listen(canvas, onChange) {
  tellChange = onChange;
  setTouch(isOnTouch);
  addEventListener('pointerdown', ({ pointerType }) => { if (!isListening) setTouch(pointerType !== 'mouse'); }, true);
  document.addEventListener('pointerlockchange', () => setListening(document.pointerLockElement === canvas));
  addEventListener('keydown', (event) => {
    if (!isListening || event.ctrlKey || event.metaKey) return; // leave Ctrl+R and friends to the browser
    if (Object.values(KEYS).flat().includes(event.code)) event.preventDefault(); // no page scroll on arrows / Space
    if (KEYS.jump.includes(event.code) && !event.repeat) wasJumpPressed = true;
    held.add(event.code);
    hasTouched = true;
  });
  addEventListener('keyup', ({ code }) => held.delete(code));
  addEventListener('blur', letGo); // a key let go in another window would stay held
  addEventListener('mousedown', ({ button }) => {
    if (!isListening || isOnTouch) return;
    if (button === 0) isTriggerHeld = true;
    if (button === 2) isZoomHeld = true;
    hasTouched = true;
  });
  addEventListener('mouseup', ({ button }) => {
    if (button === 0) isTriggerHeld = false;
    if (button === 2) isZoomHeld = false;
  });
  addEventListener('contextmenu', (event) => { if (isListening) event.preventDefault(); }); // the right button zooms
  addEventListener('mousemove', ({ movementX, movementY }) => {
    if (!isListening || isOnTouch || Math.abs(movementX) > LARGEST_MOVE || Math.abs(movementY) > LARGEST_MOVE) return;
    turnBy(movementX, movementY, TURN.mouse);
  });
}

// For the fingers on a touch screen (touch.js).
export function holdStick(push) { if (isListening) stick = push; }
export function holdFire(isDown) { isTriggerHeld = isDown && isListening; }
export function pressJump() { if (isListening) wasJumpPressed = hasTouched = true; }
export function toggleZoom() { if (isListening) isZoomHeld = !isZoomHeld; }
/** moved: { x, y } in pixels. */
export function turnLook({ x, y }) { if (isListening) turnBy(x, y, TURN.finger); }

/** A key that works at any time, not only while the page has the mouse. */
export function onKey(code, act) {
  addEventListener('keydown', (event) => {
    if (event.code === code && !event.repeat && !event.ctrlKey && !event.metaKey) act();
  });
}

/** Turns the player's look, to { yaw, pitch }. */
export function lookTo({ yaw, pitch }) {
  Object.assign(look, { yaw, pitch });
}

/** Does the player zoom in? Only this screen's view asks: the zoom is no part of the simulation. */
export const isZooming = () => isZoomHeld;

/** share: how far the look turns for the same hand movement; less for a fine aim. */
export function setTurnPace(share) {
  turnPace = share;
}

/** Where the mouse points right now: { yaw, pitch }. */
export const readLook = () => ({ ...look });

/** The controls for one step, with isAwake: does the player do anything? A jump is reported once per press. */
export function takeControls() {
  const controls = {
    ...(stick ? readStick(stick) : {
      ahead: (isHeld('forward') ? 1 : 0) - (isHeld('back') ? 1 : 0),
      aside: (isHeld('right') ? 1 : 0) - (isHeld('left') ? 1 : 0),
    }),
    isJumping: wasJumpPressed,
    isFiring: isTriggerHeld,
    ...look,
  };
  controls.isAwake = hasTouched || controls.ahead !== 0 || controls.aside !== 0 || controls.isFiring; // online: else a bot stands in
  hasTouched = false;
  wasJumpPressed = false;
  return controls;
}
