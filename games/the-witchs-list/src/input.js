// Keyboard and mouse → what the thief is to do. The walker and the doors know nothing of keys. Fingers come with step 10.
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
const TURN = 0.0021; // radians a pixel
const LARGEST_MOVE = 250; // pixels: Chrome now and then reports one huge leap of a captured mouse
const PITCH = 1.35; // radians, up and down
const ASKING = { times: 8, every: 250 }; // milliseconds: just after Esc the browser refuses the mouse for a good second

/** onChange(isOn): the player took the controls, or let them go. Returns { start(): did they get the mouse?, read(), look(yaw, pitch), turnBy(speed): of the mouse, 1 is the usual one }. read tells one press of hand, candle, throw, skip or give once. */
export function createInput(canvas, yaw, onChange) {
  const held = new Set();
  const look = { yaw, pitch: 0 };
  let isOn = false;
  let speed = 1;
  const pressed = new Set(); // kept until they are taken

  function setOn(on) {
    isOn = on;
    held.clear();
    pressed.clear();
    onChange(on);
  }

  document.addEventListener('pointerlockchange', () => setOn(document.pointerLockElement === canvas));
  addEventListener('keydown', (event) => {
    if (!isOn || event.metaKey) return;
    if (Object.values(KEYS).flat().includes(event.code)) event.preventDefault(); // no page scroll
    held.add(event.code);
    for (const action of PRESSED) if (KEYS[action].includes(event.code) && !event.repeat) pressed.add(action);
  });
  addEventListener('keyup', ({ code }) => held.delete(code));
  addEventListener('blur', () => held.clear()); // a key let go in another window would stay held
  addEventListener('mousedown', ({ button }) => { if (isOn && button === 0) pressed.add('hand'); });
  addEventListener('mousemove', ({ movementX, movementY }) => {
    if (!isOn || Math.abs(movementX) > LARGEST_MOVE || Math.abs(movementY) > LARGEST_MOVE) return;
    look.yaw -= movementX * TURN * speed;
    look.pitch = Math.max(-PITCH, Math.min(PITCH, look.pitch - movementY * TURN * speed));
  });

  const isHeld = (action) => KEYS[action].some((code) => held.has(code));

  async function start() {
    for (let i = 0; i < ASKING.times; i++) {
      try {
        await canvas.requestPointerLock();
        return true;
      } catch { await new Promise((done) => { setTimeout(done, ASKING.every); }); }
    }
    return false;
  }

  return {
    start,
    turnBy: (wanted) => { speed = wanted; },
    read: () => ({ ahead: isHeld('ahead') - isHeld('back'), aside: isHeld('right') - isHeld('left'), isRunning: isHeld('run'), hand: pressed.delete('hand'), candle: pressed.delete('candle'), throw: pressed.delete('throw'), skip: pressed.delete('skip'), give: pressed.delete('give'), ...look }),
    look: (towards, up = 0) => Object.assign(look, { yaw: towards, pitch: up }),
  };
}
