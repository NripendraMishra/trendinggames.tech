// Keyboard input. Touch buttons come in the mobile step.
const GAS = ['ArrowRight', 'KeyD', 'ArrowUp', 'KeyW'];
const BRAKE = ['ArrowLeft', 'KeyA', 'ArrowDown', 'KeyS'];

export function createInput(onKey) {
  const down = new Set();
  const state = {
    get gas() {
      return GAS.some((k) => down.has(k));
    },
    get brake() {
      return BRAKE.some((k) => down.has(k));
    },
  };
  addEventListener('keydown', (e) => {
    if ([...GAS, ...BRAKE, 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) onKey?.(e.code);
    down.add(e.code);
  });
  addEventListener('keyup', (e) => down.delete(e.code));
  addEventListener('blur', () => down.clear());
  return state;
}
