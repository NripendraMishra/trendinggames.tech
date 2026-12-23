// The Bowl meter: a mark runs to and fro over a bar from 0 to 1, green in the middle, then yellow, red at both ends. The bowler
// stops it. No drawing here.
export const MIDDLE_OF_METER = 0.5;
export const RED_FROM = 0.4; // from the middle
export const SWEEP = 0.62; // seconds from one end to the other
const SWEEPS = 5; // so often it runs, then the ball is bowled without him
export const NOT_STOPPED = 0.76; // the place that counts then: yellow
const GREEN = 0.13; // from the middle, for an ordinary ball
const HARDER = { yorker: 0.6, quicker: 0.75, moving: 0.85 };

/** How far the green reaches on either side of the middle: hard balls have less. */
export function greenOf({ length, speed, move }) {
  return GREEN * (length === 'yorker' ? HARDER.yorker : 1) * (speed === 'quicker' ? HARDER.quicker : 1) * (move === 'straight' || move === 'armBall' ? 1 : HARDER.moving);
}

/** Where the mark is so many seconds after the start. */
export function meterAt(seconds) {
  const u = (Math.max(0, seconds) / SWEEP) % 2;
  return u < 1 ? u : 2 - u;
}

/** The place it counts at when it was stopped after so many seconds, or null while it still runs. */
export const ranOut = (seconds) => (seconds >= SWEEP * SWEEPS ? NOT_STOPPED : null);

/** 'green', 'yellow' or 'red'. */
export function zoneOf(place, picks) {
  const off = Math.abs(place - MIDDLE_OF_METER);
  return off >= RED_FROM ? 'red' : off <= greenOf(picks) ? 'green' : 'yellow';
}
