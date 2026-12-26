// The witch's candle: it is the thief's light and their time. It burns only while it is lit; blown out, the time stands still, and
// every new flame costs a match. Rules only, no picture.
const FULL = { seconds: 15 * 60, matches: 8 };
export const STRIKE = 1.1; // seconds from the match box to the burning wick
const LAST_BIT = 45; // seconds that shorten() never takes

/** state: 'lit', 'out', 'striking' or 'gone' (burned down, for good). share: what is left of it, 1 to 0. striking: 0 to 1. */
export function createCandle({ seconds = FULL.seconds, matches = FULL.matches } = {}) {
  let left = seconds;
  const candle = {
    state: 'lit',
    matches,
    striking: 0,
    get share() { return left / seconds; },
    get secondsLeft() { return left; },
    get isLit() { return candle.state === 'lit'; },
    use,
    blowOut,
    flare,
    step,
    shorten,
    gain: (more) => { candle.matches += more; },
    renew,
  };

  /** Blows it out, or strikes a match. Returns what happened: 'blown', 'struck' or ''. */
  function use() {
    if (candle.isLit) return blowOut();
    if (candle.state !== 'out' || candle.matches === 0) return '';
    candle.matches -= 1;
    candle.striking = 0;
    candle.state = 'striking';
    return 'struck';
  }

  /** Also a match that is still on its way to the wick. Returns 'blown', or '' when nothing burned. */
  function blowOut() {
    if (!candle.isLit && candle.state !== 'striking') return '';
    candle.state = 'out';
    return 'blown';
  }

  /** The witch lights it, without a match. Returns 'caught', or '' when it burned already. */
  function flare() {
    if (candle.isLit) return '';
    candle.state = 'lit';
    return 'caught';
  }

  /** Takes seconds away, but leaves a last bit, and gives it back burning: a price, not an end. */
  function shorten(less) {
    if (candle.state === 'gone') return;
    left = Math.min(left, Math.max(LAST_BIT, left - less));
    candle.state = 'lit';
  }

  /** For a new night, or with what was left of it. It burns. */
  function renew(kept = { secondsLeft: seconds, matches }) {
    left = kept.secondsLeft;
    Object.assign(candle, { state: 'lit', matches: kept.matches, striking: 0 });
  }

  /** Returns what happened: 'caught', 'gone' or ''. */
  function step(dt) {
    if (candle.state === 'striking') {
      candle.striking = Math.min(1, candle.striking + dt / STRIKE);
      if (candle.striking < 1) return '';
      candle.state = 'lit';
      return 'caught';
    }
    if (!candle.isLit) return '';
    left = Math.max(0, left - dt);
    if (left > 0) return '';
    candle.state = 'gone';
    return 'gone';
  }

  return candle;
}
