// Keeps a phone's screen on during a match: whoever waits for a friend or an opponent touches nothing, and a phone that goes dark drops the line.
export function makeWakeLock() {
  let isWanted = false;
  let lock = null;

  async function ask() {
    if (!isWanted || lock || document.hidden || !navigator.wakeLock) return;
    try {
      const given = await navigator.wakeLock.request('screen');
      given.addEventListener('release', () => { if (lock === given) lock = null; });
      lock = given;
      if (!isWanted) letGo(); // the match ended while the browser thought about it
    } catch {
      // a low battery, for one: then the screen goes dark as always
    }
  }
  function letGo() {
    isWanted = false;
    lock?.release();
  }
  document.addEventListener('visibilitychange', ask); // the browser takes it away from a page out of sight

  return {
    hold() {
      isWanted = true;
      ask();
    },
    letGo,
  };
}
