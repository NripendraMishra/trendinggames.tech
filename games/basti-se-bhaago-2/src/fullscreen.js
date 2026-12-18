// Full screen, held sideways, on a phone or tablet. A browser allows it only during a tap, so the first tap on the game
// asks for it, and each new level asks again. Whoever leaves it is left alone until then.
const isPhone = matchMedia('(pointer: coarse)');
let isAsking = false; // the first tap may be on a button that asks too: one tap is good for one request only

/** Call it during a tap. Where the browser has no full screen (an iPhone) the game simply goes on in the page. */
export async function goFullScreen() {
  if (!isPhone.matches || !document.fullscreenEnabled || document.fullscreenElement || isAsking) return;
  isAsking = true;
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await screen.orientation.lock('landscape');
  } catch {
    // refused, or the screen cannot be locked: touch.css still asks to turn an upright phone
  } finally {
    isAsking = false;
  }
}

export function goFullScreenOnFirstTap() {
  const onTap = ({ target }) => {
    if (target.closest('.tg-info, .tg-hint') && !target.closest('.tg-play')) return; // the website's text under the game is read in the page
    removeEventListener('click', onTap);
    goFullScreen();
  };
  addEventListener('click', onTap);
  // Upright again after leaving: with the phone's own rotation switched off there is no other way back.
  document.getElementById('turn-phone').addEventListener('click', goFullScreen);
}
