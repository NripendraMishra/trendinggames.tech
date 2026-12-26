// How the witch comes for the thief: in the dark, when her candle has burned down, or in the main door, to who comes out with less
// than all four things. Both end with her face. What happens when, and where everybody is; no picture and no words.
import { START } from './plan.js';
import { valuesAt } from './tracks.js';

export const FACE = { bites: 1.35, dark: 1.62, over: 3 }; // seconds after it came out of the dark
const FACE_TRACKS = {
  light: [[0, 0], [0.07, 1]],
  near: [[0, 0.44], [1.3, 0.36], [FACE.bites, 0.36], [1.55, 0.14]], // metres from the eyes
  mouth: [[0, 0.3], [0.5, 0.55], [FACE.bites, 0.45], [1.5, 1]], // of her widest laugh
};
/**
 * comes: seconds until her face. cues: [second, what, detail]: 'threat' (which of her lines, see words.js), 'laugh' ({ near: 0 far away to 1, side: -1 left to 1 }),
 * 'opens' (the main door), 'flares', 'blows' (what happens to the candle). talks: from when to when. tracks: see opening.js; there: how far the thief is
 * at the main door, from where they stood.
 */
const DEATHS = {
  candle: {
    comes: 7.6,
    cues: [[1, 'laugh', { near: 0.1, side: -0.8 }], [2.1, 'threat', 0], [4, 'laugh', { near: 0.4, side: 0.85 }], [5, 'threat', 1]],
    talks: [],
    tracks: { door: [[0, 0]], away: [[0, 1]], grin: [[0, 0]] },
  },
  list: {
    comes: 14,
    cues: [[0.4, 'opens'], [2.6, 'flares'], [3.2, 'threat', 0], [6.1, 'threat', 1], [10.3, 'threat', 2], [12.2, 'blows'], [12.4, 'laugh', { near: 0.7, side: 0 }]],
    talks: [[3.2, 5.3], [6.1, 9.3], [10.3, 11.8]],
    tracks: {
      there: [[0, 0], [1.1, 1]],
      door: [[0.8, 0], [2.4, 1]],
      away: [[2.2, 0.95], [4.6, 0.3], [10, 0.3], [12.2, 0.02], [13.6, -0.45]], // at last, in the dark, she is over the threshold
      grin: [[5.2, 0.05], [6, 0.2], [9.6, 0.05], [11.6, 0.1], [12.2, 0.75]],
      nearer: [[1.1, -0.3], [2.6, -0.3], [5, 0.05], [10, 0.05], [12, -0.3]], // metres that the thief leans out to her
      pitch: [[0, -0.1], [2.4, -0.22], [4.6, -0.34], [10, -0.34], [12.2, -0.42]], // her eyes in the upper third
    },
  },
};

const turned = (from, to, share) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * share;

/**
 * how: 'candle' or 'list', from: where the thief stands: { x, z, yaw }. Returns { seconds, isOver, door, away, grin, isTalking, isTaken and back (the candle is the thief's): see opening.js,
 * eyes (a place for the thief, or null: they may look round), face: null, or { light: 0 to 1, near: metres, mouth, seconds, isDark }, step(dt) }.
 * step returns the cues that came, as [what, detail], and at her face ['face'] and ['bites'].
 */
export function createDeath(how, { x, z, yaw }) {
  const { comes, cues, talks, tracks } = DEATHS[how];
  const all = [...cues, [comes, 'face'], [comes + FACE.bites, 'bites']];
  const death = { step, isTaken: true, back: 1 };
  moveTo(0);

  function moveTo(second) {
    const { door, away, grin, there, nearer, pitch } = valuesAt(tracks, second);
    Object.assign(death, {
      seconds: second, isOver: second >= comes + FACE.over, door, away, grin,
      isTalking: talks.some(([from, to]) => second >= from && second < to),
      eyes: there === undefined ? null : { x: x + (START.x - x) * there, z: z + (START.z + nearer - z) * there, yaw: turned(yaw, START.yaw + Math.PI, there), pitch },
      face: second < comes ? null : { ...valuesAt(FACE_TRACKS, second - comes), seconds: second - comes, isDark: second >= comes + FACE.dark },
    });
  }

  function step(dt) {
    const before = death.seconds;
    moveTo(before + dt);
    return all.filter(([second]) => before < second && death.seconds >= second).map(([, ...happened]) => happened);
  }

  return death;
}
