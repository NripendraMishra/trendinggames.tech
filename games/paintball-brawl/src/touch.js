// The controls on a phone or tablet: a thumb stick to run, the rest of the screen to look around, and buttons. What the
// fingers do goes to input.js, so the player reads a thumb and a key the same way. style.css shows them only in a match.
import { holdFire, holdStick, pressJump, stopControl, toggleZoom, turnLook } from './input.js';

const REACH = 52; // pixels from the stick's middle to a full push

/** One finger at a time: onDown(event), onMove(event, { x, y } moved since the last one), onUp(). */
function listenToFinger(element, { onDown = () => {}, onMove = () => {}, onUp = () => {} }) {
  let finger = null;
  let last;
  element.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' || finger !== null) return;
    event.preventDefault(); // no mouse events after the touch
    finger = event.pointerId;
    last = { x: event.clientX, y: event.clientY };
    element.setPointerCapture(finger); // a finger that slides off still belongs to this element
    element.classList.add('pressed');
    onDown(event);
  });
  element.addEventListener('pointermove', (event) => {
    if (event.pointerId !== finger) return;
    const { clientX: x, clientY: y } = event;
    onMove(event, { x: x - last.x, y: y - last.y });
    last = { x, y };
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) { // the last: the match ended under the finger
    element.addEventListener(type, ({ pointerId }) => {
      if (pointerId !== finger) return;
      finger = null;
      element.classList.remove('pressed');
      onUp();
    });
  }
}

function createStick(zone) {
  const base = zone.querySelector('.stick');
  const knob = base.querySelector('i');
  let middle;

  function follow({ clientX, clientY }) {
    let x = clientX - middle.x;
    let y = clientY - middle.y;
    const far = Math.hypot(x, y) / REACH;
    if (far > 1) { // the stick comes along, so turning back works at once
      middle = { x: clientX - x / far, y: clientY - y / far };
      x /= far;
      y /= far;
    }
    const { left, top } = zone.getBoundingClientRect();
    base.style.left = `${middle.x - left}px`;
    base.style.top = `${middle.y - top}px`;
    knob.style.transform = `translate(${x}px, ${y}px)`;
    holdStick({ x: x / REACH, y: -y / REACH });
  }

  listenToFinger(zone, {
    onDown(event) {
      middle = { x: event.clientX, y: event.clientY }; // wherever the thumb lands
      follow(event);
    },
    onMove: follow,
    onUp() {
      base.removeAttribute('style'); // back to its place
      knob.removeAttribute('style');
      holdStick(null);
    },
  });
}

export function createTouchControls() {
  const find = (id) => document.getElementById(id);
  const onMove = (event, moved) => turnLook(moved);
  createStick(find('stick-zone'));
  listenToFinger(find('look-zone'), { onMove });
  // the thumb that shoots or jumps goes on aiming
  listenToFinger(find('fire'), { onDown: () => holdFire(true), onMove, onUp: () => holdFire(false) });
  listenToFinger(find('jump'), { onDown: pressJump, onMove });
  listenToFinger(find('zoom'), { onDown: toggleZoom, onMove }); // a tap, no holding: both thumbs are busy
  find('pause-button').addEventListener('click', stopControl);
}
