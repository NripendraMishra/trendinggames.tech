// Keyboard + pointer input. Touch drive buttons come in the mobile step.
//   input.gas / input.brake → held right now
//   onKey(code)             → every new key press
//   input.onTap(x, y)       → click / tap (CSS px)
//   input.onHover(x, y)     → mouse moves (CSS px), for button highlights
const GAS = ['ArrowRight', 'KeyD'];
const BRAKE = ['ArrowLeft', 'KeyA'];

export function createInput(canvas, onKey) {
  const down = new Set();
  const input = {
    get gas() {
      return GAS.some((k) => down.has(k));
    },
    get brake() {
      return BRAKE.some((k) => down.has(k));
    },
    onTap: null,
    onHover: null,
  };
  addEventListener('keydown', (e) => {
    if ([...GAS, ...BRAKE, 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) onKey?.(e.code);
    down.add(e.code);
  });
  addEventListener('keyup', (e) => down.delete(e.code));
  addEventListener('blur', () => down.clear());

  canvas.addEventListener('contextmenu', (e) => e.preventDefault()); // long press on Android
  canvas.addEventListener('pointerdown', (e) => input.onTap?.(e.clientX, e.clientY));
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') input.onHover?.(e.clientX, e.clientY);
  });
  return input;
}
