// The build for the game portal GamePix (vite build --mode gamepix, see scripts/build-gamepix.mjs): what the portal is told,
// when it may show an ad, and when it holds or silences the game. In every other build there is no sdk, and nothing here does anything.
// Plain logic: the sdk and the clock are given to it.
export const IS_GAMEPIX = import.meta.env?.MODE === 'gamepix';

const AD_GAP = 60; // seconds from one ad to the next, and before the first: GamePix marks a game down for too many

/** sdk: window.GamePix, or nothing (another build, or a browser that blocks it). clock(): seconds. */
export function createPortal(sdk, clock) {
  let lastAdAt = clock();
  let isNightOn = false;
  let isAdDue = false; // a night has ended since the last ad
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
    if (!sdk) return;
    sdk.events.on('pause', () => onHold(true));
    sdk.events.on('resume', () => onHold(false));
    sdk.soundOff = () => onSilence(true); // not with events.on: the SDK calls that too, but warns that these two are missing
    sdk.soundOn = () => onSilence(false);
    loading(1);
    sdk.lifecycle.loaded();
  }

  /** The player has the controls: of a new night, or of one that goes on. */
  function nightGoesOn() {
    if (isNightOn) return; // it was only paused
    isNightOn = true;
    sdk?.lifecycle.gameStart();
  }

  function nightEnds(isWon) {
    isNightOn = false;
    isAdDue = true;
    if (isWon) sdk?.happyMoment('level_complete');
    else sdk?.sadMoment('level_failed');
  }

  /** Before a new night: next() comes at once, or after an ad if one is due. Returns what next() does. */
  async function beforeNight(next) {
    if (isAdOpen) return; // pressed again while the ad is on its way
    if (sdk && isAdDue && clock() - lastAdAt >= AD_GAP) {
      isAdOpen = true;
      try {
        await sdk.ads.interstitial();
      } catch (error) {
        console.warn(`No ad: ${error?.message}`); // the player goes on without it
      }
      isAdOpen = false;
      isAdDue = false;
      lastAdAt = clock();
    }
    await next();
  }

  return { loading, ready, nightGoesOn, nightEnds, beforeNight };
}
