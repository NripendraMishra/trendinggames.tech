// Desktop controls. Solo: the snake heads toward the mouse pointer, or A/D and the arrow keys turn it (whichever
// was used last wins); hold the left mouse button or Space to boost. Party (2 to 4 on one device): each player has
// three keys (turn left, turn right, boost), and gamepad N also drives player N: the left stick points the way, the
// d-pad turns, A or the right trigger boosts. Touch screens add the controls of touch.js on top.
import * as Touch from './touch.js';

// radians the wanted heading leads the snake by while a turn key is held; must stay under pi, or the
// shortest turn to it would go the other way
const KEY_TURN = 1.5;

const SOLO_LEFT = ['KeyA', 'ArrowLeft'];
const SOLO_RIGHT = ['KeyD', 'ArrowRight'];
/** Each party player's keys, and how the HUD names them. */
export const PARTY_KEYS = [
  { left: 'KeyA', right: 'KeyD', boost: 'KeyW', label: 'A D, W' },
  { left: 'ArrowLeft', right: 'ArrowRight', boost: 'ArrowUp', label: '← →, ↑' },
  { left: 'KeyJ', right: 'KeyL', boost: 'KeyI', label: 'J L, I' },
  { left: 'Numpad4', right: 'Numpad6', boost: 'Numpad8', label: 'Num4 Num6, Num8' },
];
const TURN_KEYS = new Set([...SOLO_LEFT, ...SOLO_RIGHT]);
// keys the game owns: the page must not scroll on them
const GAME_KEYS = new Set([...TURN_KEYS, 'Space', 'ArrowDown', ...PARTY_KEYS.flatMap((k) => [k.left, k.right, k.boost])]);
const STICK_DEAD = 0.45; // a stick pushed less than this far does not steer
const PAD = { boost: [0, 7], left: 14, right: 15 }; // standard gamepad buttons: A, right trigger; d-pad left / right

export function createInput(canvas) {
  const input = { pointer: null, keys: new Set(), mode: 'pointer', mouseDown: false, touch: Touch.createTouch() };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') Touch.down(input.touch, e.pointerId, e.clientX, e.clientY);
    else if (e.button === 0) input.mouseDown = true;
  });
  addEventListener('pointerup', (e) => {
    if (e.pointerType === 'touch') Touch.up(input.touch, e.pointerId);
    else input.mouseDown = false;
  });
  addEventListener('pointercancel', (e) => Touch.up(input.touch, e.pointerId));
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return Touch.move(input.touch, e.pointerId, e.clientX, e.clientY);
    input.pointer = { x: e.clientX, y: e.clientY };
    input.mode = 'pointer';
  });
  addEventListener('keydown', (e) => {
    if (!GAME_KEYS.has(e.code)) return;
    if (e.target instanceof HTMLInputElement) return; // a letter typed into the name box is not a turn or a boost
    input.keys.add(e.code);
    if (TURN_KEYS.has(e.code)) input.mode = 'keys';
    e.preventDefault();
  });
  addEventListener('keyup', (e) => input.keys.delete(e.code));
  addEventListener('blur', () => {
    input.keys.clear();
    input.mouseDown = false;
    Touch.release(input.touch);
  });
  return input;
}

/**
 * Solo controls: { angle, boost }. angle = the heading wanted, or null to keep going straight.
 * head = the snake head's position on screen, angle = its current heading; ui = the screen size (for touch).
 */
export function soloControl(input, head, angle, ui) {
  const touched = Touch.soloTouch(input.touch, ui);
  if (touched) return touched;
  const boost = input.mouseDown || input.keys.has('Space');
  if (input.mode === 'keys') return { angle: angle + turnOf(input, SOLO_LEFT, SOLO_RIGHT) * KEY_TURN, boost };
  if (!input.pointer) return { angle: null, boost };
  const dx = input.pointer.x - head.x;
  const dy = input.pointer.y - head.y;
  if (dx * dx + dy * dy < 16 * 16) return { angle: null, boost }; // pointer on the head: no clear direction
  return { angle: Math.atan2(dy, dx), boost };
}

/**
 * Party controls for player index 0 to 3 of count: { angle, boost }, from that player's keys, gamepad and
 * touch zone.
 */
export function partyControl(input, index, count, angle, ui) {
  const k = PARTY_KEYS[index];
  const touched = Touch.partyTouch(input.touch, index, count, ui);
  let turn = turnOf(input, [k.left], [k.right]) || touched.turn;
  let boost = input.keys.has(k.boost) || touched.boost;
  const pad = gamepadOf(index);
  if (pad) {
    boost ||= PAD.boost.some((b) => pad.buttons[b]?.pressed);
    turn ||= (pad.buttons[PAD.right]?.pressed ? 1 : 0) - (pad.buttons[PAD.left]?.pressed ? 1 : 0);
    const [sx, sy] = pad.axes;
    if (Math.hypot(sx, sy) > STICK_DEAD) return { angle: Math.atan2(sy, sx), boost }; // the screen is not rotated
  }
  return { angle: angle + turn * KEY_TURN, boost };
}

/** The index-th connected gamepad, or null. */
function gamepadOf(index) {
  if (!navigator.getGamepads) return null;
  return [...navigator.getGamepads()].filter(Boolean)[index] ?? null;
}

/** -1 turning left, 1 right, 0 neither (or both). */
const turnOf = (input, left, right) => (right.some((c) => input.keys.has(c)) ? 1 : 0) - (left.some((c) => input.keys.has(c)) ? 1 : 0);
