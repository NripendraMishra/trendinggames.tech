// Looking round: the mouse or a finger drags the view. The mouse leaves it where it is, until a double click. A finger
// has a car to steer too: once it is lifted, the eyes go back to the road by themselves.
const PER_PIXEL = 0.003; // radians
const MOST = { left: -2.4, right: 2.4, up: -0.7, down: 0.6 };
const BACK_TO_ROAD = 0.15; // seconds
const clamp = (value, least, most) => Math.min(most, Math.max(least, value));

/** Returns { yaw, pitch (radians, 0 at the road), reset(), step(dt) }. */
export function createLook(canvas) {
  const look = { yaw: 0, pitch: 0, reset, step };
  let finger = null; // the pointer that drags, and where it was last: { id, x, y }
  let isGoingBack = false;

  function reset() {
    look.yaw = look.pitch = 0;
    isGoingBack = false;
  }

  function step(dt) {
    if (!isGoingBack) return;
    const share = Math.exp(-dt / BACK_TO_ROAD);
    look.yaw *= share;
    look.pitch *= share;
    if (Math.abs(look.yaw) + Math.abs(look.pitch) < 0.01) reset(); // exactly at the road: stare.js asks for that
  }

  canvas.addEventListener('pointerdown', ({ pointerId, clientX, clientY }) => {
    if (finger) return;
    canvas.setPointerCapture(pointerId);
    finger = { id: pointerId, x: clientX, y: clientY };
    isGoingBack = false;
  });
  canvas.addEventListener('pointermove', ({ pointerId, clientX, clientY }) => {
    if (finger?.id !== pointerId) return;
    look.yaw = clamp(look.yaw + (clientX - finger.x) * PER_PIXEL, MOST.left, MOST.right);
    look.pitch = clamp(look.pitch + (clientY - finger.y) * PER_PIXEL, MOST.up, MOST.down);
    [finger.x, finger.y] = [clientX, clientY];
  });
  for (const type of ['pointerup', 'pointercancel']) {
    canvas.addEventListener(type, ({ pointerId, pointerType }) => {
      if (finger?.id !== pointerId) return;
      finger = null;
      isGoingBack = pointerType === 'touch';
    });
  }
  canvas.addEventListener('dblclick', reset);
  return look;
}
