// The controls on a phone or tablet: the thumb stick, and the item slots and DRIFT as buttons. Presses go to
// input.js, so the car reads a thumb and a key the same way. style.css shows them only while <body> is .touch.
import { holdDrift, holdStick, pressSwap, pressUse } from './input.js';

const REACH = 52; // pixels from the stick's middle to a full push

/** Calls onPress(true) when a finger lands on the element and onPress(false) when it lifts. */
function listenToFinger(element, onPress) {
  element.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse') return;
    event.preventDefault(); // no mouse events after the touch
    element.setPointerCapture(event.pointerId); // a finger sliding off still lets go of this button, not of another
    element.classList.add('pressed');
    onPress(true);
  });
  for (const type of ['pointerup', 'pointercancel']) {
    element.addEventListener(type, () => {
      element.classList.remove('pressed');
      onPress(false);
    });
  }
}

function createStick(zone) {
  const base = zone.querySelector('.stick');
  const knob = base.querySelector('i');
  let finger = null; // the pointer on the stick
  let middle = { x: 0, y: 0 };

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

  function letGo(event) {
    if (event.pointerId !== finger) return;
    finger = null;
    base.removeAttribute('style'); // back to its place
    knob.removeAttribute('style');
    zone.classList.remove('pressed');
    holdStick(null);
  }

  zone.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' || finger !== null) return;
    event.preventDefault();
    finger = event.pointerId;
    zone.setPointerCapture(finger);
    zone.classList.add('pressed');
    middle = { x: event.clientX, y: event.clientY }; // wherever the thumb lands
    follow(event);
  });
  zone.addEventListener('pointermove', (event) => { if (event.pointerId === finger) follow(event); });
  zone.addEventListener('pointerup', letGo);
  zone.addEventListener('pointercancel', letGo);
}

export function createTouchControls() {
  const [hand, reserve] = document.querySelectorAll('.slot');
  createStick(document.getElementById('stick-zone'));
  listenToFinger(document.getElementById('drift'), holdDrift);
  listenToFinger(hand, (isDown) => { if (isDown) pressUse(); });
  listenToFinger(reserve, (isDown) => { if (isDown) pressSwap(); });
}
