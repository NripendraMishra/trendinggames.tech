// Touch buttons for phones and tablets (DOM), and the "turn the phone" message. The buttons show only on a touch
// screen (marked on <body> as .touch, which also swaps the screens' key hints for touch ones) and only while
// playing; the starter button only while the engine has stalled. Presses go to input.js, so the car reads touch and
// keys the same way.
import { holdAction, tapAction } from './input.js';

// held while the finger stays on them; the others are taps
const HELD_BUTTONS = [
  { action: 'left', label: '◀', place: 'left' },
  { action: 'right', label: '▶', place: 'right' },
  { action: 'brake', label: 'BRAKE', place: 'brake' },
  { action: 'boost', label: 'BOOST', place: 'boost' },
  { action: 'reverse', label: 'REVERSE', place: 'reverse' },
];
const isTouchScreen = matchMedia('(pointer: coarse)');
const isPortraitTouch = matchMedia('(orientation: portrait) and (pointer: coarse)'); // a phone held upright

function markTouch() {
  document.body.classList.add('touch');
}
if (isTouchScreen.matches) markTouch();
addEventListener('pointerdown', (event) => { // a touch laptop: its screen counts once it is touched
  if (event.pointerType === 'touch') markTouch();
});

/** isNight: the horror version (it has the headlights button). Returns { update(isPlaying, isStalled), isTurnShown() }. */
export function createTouchControls(isNight) {
  const panel = document.createElement('div');
  panel.className = 'touch-controls';
  for (const { action, label, place } of HELD_BUTTONS) {
    panel.append(button(label, place, (isDown) => holdAction(action, isDown)));
  }
  if (isNight) panel.append(button('LIGHTS', 'lights', (isDown) => isDown && tapAction('lights')));
  const starter = button('START ×3', 'starter', (isDown) => isDown && tapAction('starter'));
  panel.append(starter);

  const turnMessage = document.createElement('div');
  turnMessage.className = 'turn-phone';
  turnMessage.innerHTML = '<div class="phone-icon"></div><p>Phone ko tircha karo</p>';
  document.body.append(panel, turnMessage);

  function update(isPlaying, isStalled) {
    panel.hidden = !isPlaying;
    starter.hidden = !isStalled;
    turnMessage.hidden = !isPortraitTouch.matches;
  }

  /** The "turn the phone" message is up: the game waits. */
  function isTurnShown() {
    return isPortraitTouch.matches;
  }

  update(false, false);
  return { update, isTurnShown };
}

/** A button that calls onPress(true) when a finger lands on it and onPress(false) when it leaves or lifts. */
function button(label, place, onPress) {
  const element = document.createElement('button');
  element.className = `touch-button touch-${place}`;
  element.textContent = label;
  element.addEventListener('pointerdown', (event) => {
    event.preventDefault(); // no focus, no mouse events after the touch
    element.setPointerCapture(event.pointerId); // a finger sliding off still lets go of this button, not another
    element.classList.add('pressed');
    onPress(true);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    element.addEventListener(type, () => {
      element.classList.remove('pressed');
      onPress(false);
    });
  }
  return element;
}
