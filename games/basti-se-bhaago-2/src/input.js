// The keys and the touch buttons held down, turned into the car's controls.
const KEYS = {
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  brake: ['KeyS', 'ArrowDown'],
  boost: ['KeyW', 'ArrowUp'],
  reverse: ['KeyR'],
};
const DRIVING_KEYS = Object.values(KEYS).flat();

/** onDrive: called when a driving key or button goes down. Returns { read(), hold(action, isDown): a touch button, letGo(): of all of those }. */
export function createInput(onDrive) {
  const held = new Set();
  const touched = new Set(); // actions, by finger
  addEventListener('keydown', (event) => {
    if (!DRIVING_KEYS.includes(event.code) || event.ctrlKey || event.metaKey || event.target.type === 'range') return; // Ctrl+R reloads the page; a slider is moved by the arrows
    event.preventDefault();
    held.add(event.code);
    if (!event.repeat) onDrive();
  });
  addEventListener('keyup', (event) => held.delete(event.code));
  addEventListener('blur', () => [held, touched].forEach((set) => set.clear())); // a key let go in another window would stay held

  function hold(action, isDown) {
    if (isDown) {
      touched.add(action);
      onDrive();
    } else touched.delete(action);
  }

  const isHeld = (action) => touched.has(action) || KEYS[action].some((code) => held.has(code));
  const read = () => ({
    steer: isHeld('left') - isHeld('right'),
    isBraking: isHeld('brake'),
    isBoosting: isHeld('boost'),
    isReversing: isHeld('reverse'),
  });
  return { read, hold, letGo: () => touched.clear() };
}
