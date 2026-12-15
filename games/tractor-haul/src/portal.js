// GamePix portal SDK: loading signals, ads between runs, pause / resume. Only in the GamePix build
// (vite build --mode gamepix, see scripts/build-gamepix.mjs); in every other build these functions do nothing
// and the game runs exactly as before. The SDK script in the page sets window.GamePix before the game starts.
export const GAMEPIX = import.meta.env.MODE === 'gamepix';

// GamePix marks games down for ads that come too often, and a run here can last only a few seconds.
const AD_GAP = 60; // seconds between two ads, and before the first one
const sdk = GAMEPIX ? window.GamePix : undefined; // undefined too when the SDK script was blocked
const seconds = () => performance.now() / 1000;
let lastAdAt = 0;
let adOpen = false;

/** The game is ready to show. onPause / onResume may be called several times in a row. */
export function start({ onPause, onResume }) {
  if (!sdk) return;
  sdk.events.on('pause', onPause);
  sdk.events.on('resume', onResume);
  sdk.lifecycle.loading(100); // one script and no other files: once this runs, everything is loaded
  sdk.lifecycle.loaded();
}

export function gameStart() {
  sdk?.lifecycle.gameStart();
}

export function runEnded(won) {
  if (won) sdk?.happyMoment('level_complete');
  else sdk?.sadMoment('level_failed');
}

/** Between two runs: shows an ad when one is due, then calls next. Without an ad, next runs at once. */
export async function adBreak(next) {
  if (adOpen) return; // a second press while the ad is loading
  if (sdk && seconds() - lastAdAt >= AD_GAP) {
    adOpen = true;
    try {
      await sdk.ads.interstitial();
    } catch (err) {
      console.warn('GamePix ad failed', err); // the player still goes on to the next run
    }
    adOpen = false;
    lastAdAt = seconds();
  }
  next();
}
