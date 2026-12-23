// Full screen, held sideways, on a phone or tablet. A browser allows it only during a tap, so the first tap anywhere
// asks for it, and each new match asks again. Whoever leaves it is left alone until then. Much the same as in Paintball Brawl.
export const isPhone = matchMedia('(pointer: coarse)').matches; // or a tablet: it is played with fingers

/** The website's text under the game is read in the page. */
export const isSiteText = (element) => Boolean(element.closest?.('.tg-info, .tg-hint'));

/** Call it during a tap. Where the browser has no full screen (an iPhone) the game simply goes on in the page. */
export async function goFullScreen() {
  if (!isPhone || !document.fullscreenEnabled || document.fullscreenElement) return;
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await screen.orientation.lock('landscape');
  } catch {
    // refused, or the screen cannot be locked: style.css still asks to turn an upright phone
  }
}

/** turnSign: what covers an upright phone. */
export function goFullScreenOnFirstTap(turnSign) {
  const onTap = ({ target }) => {
    if (target.matches('input[type=text]')) return; // the change of size would close the keyboard
    if (isSiteText(target)) return;
    removeEventListener('click', onTap);
    goFullScreen();
  };
  addEventListener('click', onTap);
  // Upright again after leaving: with the phone's own rotation switched off there is no other way back.
  turnSign.addEventListener('click', goFullScreen);
}
