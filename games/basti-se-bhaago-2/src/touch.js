// The buttons for fingers (DOM), shown only on a touch screen. In index.html, data-hold names what a button does while
// it is held (see input.js) and data-tap what it does once.
const hasTouch = matchMedia('(pointer: coarse)');
const isUpright = matchMedia('(orientation: portrait) and (pointer: coarse)');

const markTouch = () => document.body.classList.add('touch');

/** hold(action, isDown), letGo(): see input.js. taps: { name: what it does }. Returns { update(mode), isUpright(), isUsed(): the words are for fingers, not for keys }. */
export function createTouch({ hold, letGo, taps }) {
  const panel = document.getElementById('touch');
  if (hasTouch.matches) markTouch();
  addEventListener('pointerdown', ({ pointerType }) => pointerType === 'touch' && markTouch()); // a laptop with a touch screen: from the first touch on
  for (const one of panel.querySelectorAll('[data-hold]')) listen(one, (isDown) => hold(one.dataset.hold, isDown));
  for (const one of document.querySelectorAll('[data-tap]')) listen(one, (isDown) => isDown && taps[one.dataset.tap]());

  /** mode: 'driving', 'ending' (only the pause button) or null: none. */
  function update(mode) {
    if ((panel.dataset.mode || null) === mode) return;
    panel.dataset.mode = mode ?? '';
    panel.hidden = !mode;
    if (mode !== 'driving') letGo(); // a button that vanishes under the finger does not say that it was let go
  }

  return { update, isUpright: () => isUpright.matches, isUsed: () => document.body.classList.contains('touch') };
}

function listen(button, onPress) {
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault(); // no focus, and no mouse events after the touch
    button.setPointerCapture(event.pointerId); // a finger that slides off still lets go of this button
    button.classList.add('pressed');
    onPress(true);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(type, () => {
      button.classList.remove('pressed');
      onPress(false);
    });
  }
}
