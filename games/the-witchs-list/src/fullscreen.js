// Full screen, held sideways, on a phone or tablet, and the picture that asks to turn an upright one.
import { IS_GAMEPIX } from './portal.js';
import { WORDS } from './words.js';

const isPhone = matchMedia('(pointer: coarse)');
const isUpright = matchMedia('(pointer: coarse) and (orientation: portrait)'); // the same as in index.html

/** onUpright(): the phone was turned so that the picture is covered now. Returns { enter(): call it during a tap, write(): the language is another now }. */
export function createFullScreen(onUpright) {
  if (IS_GAMEPIX) return { enter() {}, write() {} }; // it has a button of its own, shows the game either way up, and forbids a sign that asks to turn the phone
  const turnPhone = document.getElementById('turn-phone');
  isUpright.addEventListener('change', ({ matches }) => { if (matches) onUpright(); });
  turnPhone.addEventListener('click', enter); // with the phone's own rotation switched off there is no other way

  /** Where the browser has no full screen (an iPhone) the game simply goes on in the page. */
  async function enter() {
    if (!isPhone.matches || !document.fullscreenEnabled || document.fullscreenElement) return;
    try {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      await screen.orientation.lock('landscape');
    } catch {
      // refused, or the screen cannot be locked: then the player turns the phone
    }
  }

  return { enter, write: () => { turnPhone.querySelector('p').textContent = WORDS.turnPhone; } };
}
