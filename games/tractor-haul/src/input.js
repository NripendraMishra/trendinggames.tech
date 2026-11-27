// Keyboard + pointer input, with touch pedals merged into the same gas / brake state.
//   input.gas / input.brake → held right now (keys or a finger on a pedal)
//   input.touchMode         → touch device (or a finger has touched the screen): pedals are shown
//   input.pedals            → pedal zones [{ name: 'gas' | 'brake', x, y, w, h }] in CSS px, set by main
//                             while driving (empty on menus, so taps go to the menu buttons)
//   onKey(code)             → every new key press
//   input.onTap(x, y)       → click / tap that is not on a pedal (CSS px)
//   input.onHover(x, y)     → mouse moves (CSS px), for button highlights
const GAS = ['ArrowRight', 'KeyD'];
const BRAKE = ['ArrowLeft', 'KeyA'];

export function createInput(canvas, onKey) {
  const down = new Set();
  const fingers = new Map(); // pointerId → pedal name
  const held = (name) => [...fingers.values()].includes(name);
  const input = {
    get gas() {
      return GAS.some((k) => down.has(k)) || held('gas');
    },
    get brake() {
      return BRAKE.some((k) => down.has(k)) || held('brake');
    },
    touchMode: window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window,
    pedals: [],
    onTap: null,
    onHover: null,
  };
  const pedalAt = (x, y) => input.pedals.find((p) => x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h)?.name;

  addEventListener('keydown', (e) => {
    if ([...GAS, ...BRAKE, 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) onKey?.(e.code);
    down.add(e.code);
  });
  addEventListener('keyup', (e) => down.delete(e.code));
  addEventListener('blur', () => {
    down.clear();
    fingers.clear();
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault()); // long press on Android
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' && !input.touchMode) input.touchMode = true;
    const name = e.pointerType === 'mouse' && !input.touchMode ? null : pedalAt(e.clientX, e.clientY);
    if (name) {
      fingers.set(e.pointerId, name);
      try {
        canvas.setPointerCapture(e.pointerId); // keep the pedal while the thumb slides off the canvas
      } catch {
        // synthetic or already-ended pointer: nothing to capture
      }
    } else input.onTap?.(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (fingers.has(e.pointerId)) {
      // sliding a thumb from one pedal to the other switches pedals
      const name = pedalAt(e.clientX, e.clientY);
      if (name) fingers.set(e.pointerId, name);
    } else if (e.pointerType === 'mouse') input.onHover?.(e.clientX, e.clientY);
  });
  const release = (e) => fingers.delete(e.pointerId);
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('lostpointercapture', release);
  input.releaseAll = () => fingers.clear();
  return input;
}
