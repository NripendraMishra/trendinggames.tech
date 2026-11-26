// Keyboard + on-screen touch buttons, merged into one input state.
//   input.left / input.right / input.jump  → held right now
//   input.consumeJump()                    → true once per new jump press (for jump buffering)

const KEYS = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  jump: ['Space', 'ArrowUp', 'KeyW'],
};

export function createInput(canvas, getButtons) {
  const keys = { left: false, right: false, jump: false };
  const touch = new Map(); // pointerId → button name
  let jumpQueued = false;

  const input = {
    // show touch buttons on touch devices, or as soon as a finger touches the screen
    touchMode: window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window,
    get left() {
      return keys.left || [...touch.values()].includes('left');
    },
    get right() {
      return keys.right || [...touch.values()].includes('right');
    },
    get jump() {
      return keys.jump || [...touch.values()].includes('jump');
    },
    consumeJump() {
      const j = jumpQueued;
      jumpQueued = false;
      return j;
    },
    onTap: null, // (x, y) → handled? — for UI taps outside the buttons
  };

  const actionFor = (code) => Object.keys(KEYS).find((a) => KEYS[a].includes(code));

  window.addEventListener('keydown', (e) => {
    const a = actionFor(e.code);
    if (!a) return;
    e.preventDefault();
    if (a === 'jump' && !keys.jump && !e.repeat) jumpQueued = true;
    keys[a] = true;
  });
  window.addEventListener('keyup', (e) => {
    const a = actionFor(e.code);
    if (a) keys[a] = false;
  });
  window.addEventListener('blur', () => {
    keys.left = keys.right = keys.jump = false;
    touch.clear();
  });

  function buttonAt(x, y) {
    if (!input.touchMode) return null;
    const b = getButtons().find((btn) => Math.hypot(x - btn.x, y - btn.y) <= btn.r * 1.25);
    return b ? b.name : null;
  }

  canvas.addEventListener('contextmenu', (e) => e.preventDefault()); // long press on Android

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' && !input.touchMode) input.touchMode = true;
    const name = buttonAt(e.clientX, e.clientY);
    if (name) {
      try {
        canvas.setPointerCapture(e.pointerId); // keep getting moves/ups even if the thumb slides off
      } catch {
        // pointer already gone — the button still works without capture
      }
      if (name === 'jump' && ![...touch.values()].includes('jump')) jumpQueued = true;
      touch.set(e.pointerId, name);
    } else {
      input.onTap?.(e.clientX, e.clientY);
    }
  });
  // sliding a finger from ← to → switches direction without lifting
  canvas.addEventListener('pointermove', (e) => {
    if (!touch.has(e.pointerId)) return;
    const name = buttonAt(e.clientX, e.clientY);
    const prev = touch.get(e.pointerId);
    if (prev === 'jump') return; // keep jump held even if the thumb drifts
    if (name === 'left' || name === 'right') touch.set(e.pointerId, name);
  });
  const release = (e) => touch.delete(e.pointerId);
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  return input;
}
