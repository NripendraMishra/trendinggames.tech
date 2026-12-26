// Keyboard, mouse and fingers → what the thief is to do. The walker and the doors know nothing of keys.
import { readStick } from './stick.js';

const KEYS = {
  ahead: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  run: ['ShiftLeft', 'ShiftRight'],
  hand: ['KeyE'],
  candle: ['KeyF'],
  throw: ['KeyG'],
  skip: ['KeyE'],
  give: ['KeyE'],
};
const PRESSED = ['hand', 'candle', 'throw', 'skip', 'give']; // not held
const TURN = { mouse: 0.0021, finger: 0.0055, stick: 2.4 }; // radians a pixel; the stick: radians a second at a full push
const LARGEST_MOVE = 250; // pixels: Chrome now and then reports one huge leap of a captured mouse
const PITCH = 1.35; // radians, up and down
const ASKING = { times: 8, every: 250 }; // milliseconds: just after Esc the browser refuses the mouse for a good second

/**
 * onChange(isOn): the player took the controls, or let them go. Returns { isTouch: they play with their fingers, start(): did they get the mouse?, stop(), read(dt), look(yaw, pitch), turnBy(speed): of mouse and fingers, 1 is the usual one,
 * fingers: what touch.js tells: hold(push): see stick.js, null when the thumb is gone, returns whether that is running; turn({ x, y }): pixels; press(action) }.
 * read tells one press of hand, candle, throw, skip or give once.
 */
export function createInput(canvas, yaw, onChange) {
  const held = new Set();
  const look = { yaw, pitch: 0 };
  let isOn = false;
  let isTouch = matchMedia('(pointer: coarse)').matches; // what they use now: a laptop may have both
  let push = null; // of the stick
  let isRunning = false; // by the stick
  let speed = 1;
  const pressed = new Set(); // kept until they are taken

  function setOn(on) {
    isOn = on;
    held.clear();
    hold(null);
    pressed.clear();
    onChange(on);
  }

  function setTouch(isIt) {
    isTouch = isIt;
    document.body.classList.toggle('is-touch', isIt);
  }

  function hold(wanted) {
    push = isOn ? wanted : null;
    isRunning = push !== null && readStick(push, isRunning).isRunning;
    return isRunning;
  }

  function turn(x, y, radians) {
    look.yaw -= x * radians * speed;
    look.pitch = Math.max(-PITCH, Math.min(PITCH, look.pitch - y * radians * speed));
  }

  setTouch(isTouch);
  addEventListener('pointerdown', ({ pointerType }) => { if (!isOn) setTouch(pointerType !== 'mouse'); }, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden && isOn && isTouch) setOn(false); }); // another app; a mouse the browser takes away by itself
  document.addEventListener('pointerlockchange', () => setOn(document.pointerLockElement === canvas));
  addEventListener('keydown', (event) => {
    if (!isOn || event.metaKey) return;
    if (Object.values(KEYS).flat().includes(event.code)) event.preventDefault(); // no page scroll
    held.add(event.code);
    for (const action of PRESSED) if (KEYS[action].includes(event.code) && !event.repeat) pressed.add(action);
  });
  addEventListener('keyup', ({ code }) => held.delete(code));
  addEventListener('blur', () => held.clear()); // a key let go in another window would stay held
  addEventListener('mousedown', ({ button }) => { if (isOn && !isTouch && button === 0) pressed.add('hand'); });
  addEventListener('mousemove', ({ movementX, movementY }) => {
    if (!isOn || isTouch || Math.abs(movementX) > LARGEST_MOVE || Math.abs(movementY) > LARGEST_MOVE) return;
    turn(movementX, movementY, TURN.mouse);
  });

  const isHeld = (action) => KEYS[action].some((code) => held.has(code));

  async function start() {
    if (isTouch) {
      setOn(true);
      return true;
    }
    for (let i = 0; i < ASKING.times; i++) {
      try {
        await canvas.requestPointerLock();
        return true;
      } catch { await new Promise((done) => { setTimeout(done, ASKING.every); }); }
    }
    return false;
  }

  /** Like the browser with the mouse, a moment later: the night may be in the middle of a step. */
  function stop() {
    if (isTouch) queueMicrotask(() => { if (isOn) setOn(false); });
    else document.exitPointerLock();
  }

  /** dt: seconds since the last time. */
  function read(dt) {
    const thumb = push && readStick(push, isRunning);
    if (thumb) turn(thumb.turn * dt, 0, TURN.stick);
    const feet = thumb ? { ahead: thumb.ahead, aside: 0, isRunning } : { ahead: isHeld('ahead') - isHeld('back'), aside: isHeld('right') - isHeld('left'), isRunning: isHeld('run') };
    return { ...feet, hand: pressed.delete('hand'), candle: pressed.delete('candle'), throw: pressed.delete('throw'), skip: pressed.delete('skip'), give: pressed.delete('give'), ...look };
  }

  return {
    get isTouch() { return isTouch; },
    start,
    stop,
    read,
    turnBy: (wanted) => { speed = wanted; },
    fingers: {
      hold,
      turn: ({ x, y }) => { if (isOn) turn(x, y, TURN.finger); },
      press: (action) => { if (isOn) pressed.add(action); },
    },
    look: (towards, up = 0) => Object.assign(look, { yaw: towards, pitch: up }),
  };
}
