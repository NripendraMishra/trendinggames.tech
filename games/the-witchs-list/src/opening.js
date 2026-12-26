// The opening: the witch stands in the main door, gives the thief her candle and says what she wants; then the door falls shut
// behind them. What happens when, and where everybody is; no picture and no words.
import { START } from './plan.js';

const LINES = [[0.7, 4.2], [5.3, 9], [10.2, 13.6], [14.6, 17.7]]; // seconds: from when to when she says each of them, see words.js
const TAKEN = 4.3; // the thief's hand is at the candle
const SHUTS = { from: 17.9, to: 18.9 };
const END = 21;
// How things change: [second, value]. Between two of them it goes smoothly, before the first and after the last it stays.
const TRACKS = {
  away: [[0.6, 0.95], [2.9, 0.28], [5.8, 0.28], [7.4, 0.66]], // metres from the door to her, outside
  grin: [[4.4, 0], [5.6, 0.2], [7, 0.05], [16.6, 0.05], [17.9, 0.42]], // of her widest laugh
  hand: [[3.2, 0], [TAKEN, 1]], // the thief's: from below to the candle that she holds out
  back: [[TAKEN + 0.1, 0], [5.6, 1]], // and to its own place
  nearer: [[0, 0], [3.2, 0.12], [6, 0.12], [17, 0.4], [18.2, -0.3], [19.4, -0.3], [21, 0]], // metres that the thief leans out to her; then they step back from the door
  pitch: [[0, -0.26], [2.6, -0.36], [3.6, -0.44], [4.8, -0.44], [6.6, -0.34], [17, -0.36], [18.2, -0.2], [SHUTS.to, -0.18], [19, -0.23], [19.5, -0.08], [20.9, 0]], // her eyes in the upper third
  turn: [[19.5, Math.PI], [20.9, 0]], // from the main door round to the hall
};

function valueAt(track, second) {
  const next = track.findIndex(([when]) => when > second);
  if (next <= 0) return track.at(next)[1];
  const [[from, a], [to, b]] = [track[next - 1], track[next]];
  const t = (second - from) / (to - from);
  return a + (b - a) * t * t * (3 - 2 * t);
}

/**
 * Returns { seconds, isOver, isTaken (the thief has the candle), isTalking, door (1 open, 0 shut), away, grin, hand, back (see TRACKS), eyes (a place for the thief:
 * { x, z, yaw, pitch }), step(dt, isSkipped), renew() }. step returns what happened: ['line', which], ['taken'], ['slam'].
 */
export function createOpening() {
  const opening = { step, renew };
  renew();

  function renew() {
    moveTo(0);
  }

  function moveTo(second) {
    const { away, grin, hand, back, nearer, pitch, turn } = Object.fromEntries(Object.entries(TRACKS).map(([name, track]) => [name, valueAt(track, second)]));
    const falls = Math.max(0, Math.min(1, (second - SHUTS.from) / (SHUTS.to - SHUTS.from)));
    Object.assign(opening, {
      seconds: second, isOver: second >= END, isTaken: second >= TAKEN, isTalking: LINES.some(([from, to]) => second >= from && second < to),
      door: 1 - falls ** 1.5, away, grin, hand, back, // faster and faster
      eyes: { x: START.x, z: START.z + nearer, yaw: START.yaw + turn, pitch },
    });
  }

  function step(dt, isSkipped = false) {
    const before = opening.seconds;
    moveTo(isSkipped ? END : Math.min(END, before + dt));
    const isNow = (second) => before < second && opening.seconds >= second;
    if (isSkipped) return isNow(SHUTS.to) ? [['slam']] : [];
    return [...LINES.flatMap(([from], i) => (isNow(from) ? [['line', i]] : [])), ...(isNow(TAKEN) ? [['taken']] : []), ...(isNow(SHUTS.to) ? [['slam']] : [])];
  }

  return opening;
}
