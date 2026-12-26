// The fingers on a phone or tablet: a stick for the left thumb, the rest of the picture to look round, and buttons.
// What they do goes to input.js; index.html shows them only to who plays with fingers.
const REACH = 56; // pixels from the middle of the stick to a full push

/** One finger at a time: onDown(event), onMove(event, { x, y }: moved since the last one), onUp(). */
function listenToFinger(element, { onDown = () => {}, onMove = () => {}, onUp = () => {} }) {
  let finger = null;
  let last;
  element.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' || finger !== null) return;
    event.preventDefault(); // no mouse events after the touch
    finger = event.pointerId;
    last = { x: event.clientX, y: event.clientY };
    element.setPointerCapture(finger); // a finger that slides off still belongs to this element
    element.classList.add('is-pressed');
    onDown(event);
  });
  element.addEventListener('pointermove', (event) => {
    if (event.pointerId !== finger) return;
    const { clientX: x, clientY: y } = event;
    onMove(event, { x: x - last.x, y: y - last.y });
    last = { x, y };
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) { // the last: the element went away under the finger
    element.addEventListener(type, ({ pointerId }) => {
      if (pointerId !== finger) return;
      finger = null;
      element.classList.remove('is-pressed');
      onUp();
    });
  }
}

/** hold(push): { x, y } in -1..1, right and up, or null when the thumb is gone; returns whether the thief runs now. */
function listenToStick(zone, hold) {
  const base = zone.querySelector('.stick');
  const knob = base.querySelector('i');
  let middle;

  function follow({ clientX, clientY }) {
    let x = clientX - middle.x;
    let y = clientY - middle.y;
    const far = Math.hypot(x, y) / REACH;
    if (far > 1) { // the stick comes along, so that turning back works at once
      middle = { x: clientX - x / far, y: clientY - y / far };
      x /= far;
      y /= far;
    }
    const { left, top } = zone.getBoundingClientRect();
    Object.assign(base.style, { left: `${middle.x - left}px`, top: `${middle.y - top}px`, bottom: 'auto' });
    knob.style.transform = `translate(${x}px, ${y}px)`;
    base.classList.toggle('is-running', hold({ x: x / REACH, y: -y / REACH }));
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
      base.classList.remove('is-running');
      hold(null);
    },
  });
}

/** input: see input.js. Returns { show(names, words, isUseful) }: which of 'stick', 'hand', 'candle', 'throw', 'skip', 'give' and 'burn' are there now, what stands on the last three, and whether the hand would do anything. */
export function createTouch(input) {
  const find = (id) => document.getElementById(id);
  const onMove = (event, moved) => input.fingers.turn(moved);
  const parts = Object.fromEntries(['stick', 'hand', 'candle', 'throw', 'skip', 'give', 'burn'].map((name) => [name, find(`${name}-part`)]));
  listenToStick(parts.stick, input.fingers.hold);
  listenToFinger(find('look-part'), { onMove });
  for (const name of ['hand', 'candle', 'throw']) listenToFinger(parts[name], { onDown: () => input.fingers.press(name), onMove }); // the thumb on a button goes on looking
  // Only when the finger lifts again: what these do cannot be taken back.
  for (const [name, action] of [['skip', 'skip'], ['give', 'give'], ['burn', 'candle']]) parts[name].addEventListener('click', () => input.fingers.press(action));
  find('pause-part').addEventListener('click', input.stop);
  find('fingers').addEventListener('contextmenu', (event) => event.preventDefault()); // a long press

  return {
    show(names, words, isUseful) {
      for (const [name, part] of Object.entries(parts)) {
        const isHidden = !names.includes(name);
        if (part.hidden !== isHidden) part.hidden = isHidden;
        if (words[name] !== undefined && part.textContent !== words[name]) part.textContent = words[name];
      }
      parts.hand.classList.toggle('is-useful', isUseful);
    },
  };
}
