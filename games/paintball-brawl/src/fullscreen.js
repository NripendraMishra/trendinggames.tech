// Full screen, held sideways, on a phone or tablet. A browser allows it only during a tap, so the first tap anywhere
// asks for it, and each new match asks again. Whoever leaves it is left alone until then.
const isPhone = matchMedia('(pointer: coarse)');

/** Call it during a tap. Where the browser has no full screen (an iPhone) the game simply goes on in the page. */
export async function goFullScreen() {
  if (!isPhone.matches || !document.fullscreenEnabled || document.fullscreenElement) return;
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await screen.orientation.lock('landscape');
  } catch {
    // refused, or the screen cannot be locked: style.css still asks to turn an upright phone
  }
}

export function goFullScreenOnFirstTap() {
  const onTap = ({ target }) => {
    if (!target.closest('.screen') || target.matches('input')) return; // the site's text; a change of size would close the keyboard
    removeEventListener('click', onTap);
    goFullScreen();
  };
  addEventListener('click', onTap);
  // Upright again after leaving: with the phone's own rotation switched off there is no other way back.
  document.getElementById('turn-phone').addEventListener('click', goFullScreen);
}
