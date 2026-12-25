// The build for the game portal GamePix (vite build --mode gamepix, see scripts/build-gamepix.mjs): what the portal is told,
// when it may show an ad, and when it holds the game. In every other build there is no sdk, and nothing here does anything.
// Plain logic: the sdk and the clock are given to it.
export const IS_GAMEPIX = import.meta.env?.MODE === 'gamepix';

const AD_GAP = 60; // seconds from one ad to the next, and before the first: a night can be lost in less, and GamePix marks a game down for too many

/** sdk: window.GamePix, or nothing (another build, or a browser that blocks it). clock(): seconds. */
export function createPortal(sdk, clock) {
  let lastAdAt = clock();
  let isNightOver = false; // since the last ad
  let isAdOpen = false;

  /** share: of the files that have come, from 0 to 1. */
  function loading(share) {
    sdk?.lifecycle.loading(Math.round(share * 100));
  }

  /**
   * The menu can be seen. onHold(isHeld): the portal stops the game, as under an ad, or lets it go on; it may say so twice.
   * onSilence(isSilent): it wants no sound, or allows it again, while the game itself goes on.
   */
  function ready(onHold, onSilence) {
    sdk?.events.on('pause', () => onHold(true));
    sdk?.events.on('resume', () => onHold(false));
    if (sdk) { // not with events.on: the SDK calls that too, but warns that these two are missing
      sdk.soundOff = () => onSilence(true);
      sdk.soundOn = () => onSilence(false);
    }
    loading(1);
    sdk?.lifecycle.loaded();
  }

  function nightStarts() {
    sdk?.lifecycle.gameStart();
  }

  function nightEnds(isWon) {
    isNightOver = true;
    if (isWon) sdk?.happyMoment('level_complete');
    else sdk?.sadMoment('level_failed');
  }

  /** Before a night: next() comes at once, or after an ad if one is due. */
  async function beforeNight(next) {
    if (isAdOpen) return; // pressed again while the ad is on its way
    if (sdk && isNightOver && clock() - lastAdAt >= AD_GAP) {
      isAdOpen = true;
      try {
        await sdk.ads.interstitial();
      } catch (error) {
        console.warn(`No ad: ${error.message}`); // the player goes on without it
      }
      isAdOpen = false;
      isNightOver = false;
      lastAdAt = clock();
    }
    next();
  }

  return { loading, ready, nightStarts, nightEnds, beforeNight };
}
