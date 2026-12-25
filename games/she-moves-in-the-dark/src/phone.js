// What only a phone or a tablet needs: the whole screen, held sideways, that does not go dark while nobody touches it.
// GamePix shows the game either way up and forbids a sign that asks to turn the phone: there upright.css makes room instead.
import { IS_GAMEPIX } from './portal.js';
import { WORDS } from './words.js';

export const isPhone = matchMedia('(pointer: coarse)').matches;
const upright = matchMedia('(pointer: coarse) and (orientation: portrait)'); // the same as in phone.css

/** Call it during a tap: a browser allows it only then. Where there is no full screen (an iPhone) the game goes on in the page. */
async function goFullScreen() {
  if (!isPhone || IS_GAMEPIX || !document.fullscreenEnabled || document.fullscreenElement) return;
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await screen.orientation.lock('landscape');
  } catch {
    // refused, or the screen cannot be locked: the sign still asks to turn an upright phone
  }
}

async function stayAwake() {
  if (!isPhone || document.hidden) return;
  try {
    await navigator.wakeLock?.request('screen'); // the browser ends it whenever the page is out of sight
  } catch {
    // refused, as with a low battery
  }
}

/** Tells the styles which ways the game may be held, and with that puts up the sign that covers an upright phone. A tap on it asks again: with the phone's own rotation switched off there is no other way back. */
export function putUpTurnSign() {
  document.documentElement.dataset.held = IS_GAMEPIX ? 'either-way' : 'sideways';
  writeTurnSign();
  document.getElementById('turn-phone').addEventListener('click', goFullScreen);
}

export function writeTurnSign() {
  document.getElementById('turn-words').textContent = WORDS.turn;
}

/** onAway: called when the player can no longer see the room, as the phone is upright or shows something else. */
export function carePhone(onAway) {
  if (!isPhone) return;
  document.addEventListener('click', ({ target }) => {
    if (!target.closest('#choices button, #nights button')) return; // whoever left the full screen is asked again at the next card
    goFullScreen();
    stayAwake();
  }, true); // before the button acts: it may take itself off the card
  upright.addEventListener('change', () => isCovered() && onAway());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) onAway();
    else stayAwake();
  });
}

/** By the sign. */
export const isCovered = () => !IS_GAMEPIX && upright.matches;
