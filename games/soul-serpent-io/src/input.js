// Player 1 steering on desktop: the snake heads toward the mouse pointer, or A/D and the arrow keys turn it.
// Whichever was used last wins. (Touch and the 2 Player keys come in later steps.)

// radians the wanted heading leads the snake by while a turn key is held; must stay under pi, or the
// shortest turn to it would go the other way
const KEY_TURN = 1.5;

export function createInput(canvas) {
  const input = { pointer: null, keys: new Set(), mode: 'pointer' };
  canvas.addEventListener('pointermove', (e) => {
    input.pointer = { x: e.clientX, y: e.clientY };
    input.mode = 'pointer';
  });
  addEventListener('keydown', (e) => {
    if (TURN_KEYS.has(e.code)) {
      input.keys.add(e.code);
      input.mode = 'keys';
      e.preventDefault();
    }
  });
  addEventListener('keyup', (e) => input.keys.delete(e.code));
  addEventListener('blur', () => input.keys.clear());
  return input;
}

const LEFT = ['KeyA', 'ArrowLeft'];
const RIGHT = ['KeyD', 'ArrowRight'];
const TURN_KEYS = new Set([...LEFT, ...RIGHT]);

/**
 * The heading player 1 wants, or null to keep going straight.
 * head = the snake head's position on screen, angle = its current heading.
 */
export function wantedAngle(input, head, angle) {
  if (input.mode === 'keys') {
    const turn = (RIGHT.some((k) => input.keys.has(k)) ? 1 : 0) - (LEFT.some((k) => input.keys.has(k)) ? 1 : 0);
    return turn ? angle + turn * KEY_TURN : angle;
  }
  if (!input.pointer) return null;
  const dx = input.pointer.x - head.x;
  const dy = input.pointer.y - head.y;
  if (dx * dx + dy * dy < 16 * 16) return null; // pointer on the head: no clear direction
  return Math.atan2(dy, dx);
}
