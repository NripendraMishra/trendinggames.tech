// How the witch comes for the thief: in the dark, when her candle has burned down, or in the main door, to who comes out with less
// than all four things. Both end with her face. What happens when, and where everybody is; no picture and no words.
import { createScene, RISES } from './scene.js';
import { valuesAt } from './tracks.js';

export const FACE = { bites: 1.35, dark: 1.62, over: 3 }; // seconds after it came out of the dark
const FACE_TRACKS = {
  light: [[0, 0], [0.07, 1]],
  near: [[0, 0.44], [1.3, 0.36], [FACE.bites, 0.36], [1.55, 0.14]], // metres from the eyes
  mouth: [[0, 0.3], [0.5, 0.55], [FACE.bites, 0.45], [1.5, 1]], // of her widest laugh
};
/**
 * comes: seconds until her face. cues: [second, what, detail]: 'threat' (which of her lines, see words.js), 'laugh' ({ near: 0 far away to 1, side: -1 left to 1 }),
 * 'opens' (the main door), 'flares', 'blows' (what happens to the candle). talks, tracks: see scene.js and opening.js.
 */
const DEATHS = {
  candle: {
    comes: 7.6,
    cues: [[1, 'laugh', { near: 0.1, side: -0.8 }], [2.1, 'threat', 0], [4.3, 'laugh', { near: 0.4, side: 0.85 }], [5.7, 'threat', 1]],
    talks: [],
    tracks: { door: [[0, 0]], away: [[0, 1]], grin: [[0, 0]] },
  },
  list: {
    comes: 14.7,
    cues: [[0.4, 'opens'], [2.6, 'flares'], [3.2, 'threat', 0], [5.8, 'threat', 1], [10.6, 'threat', 2], [12.9, 'blows'], [13.1, 'laugh', { near: 0.7, side: 0 }]],
    talks: [[3.2, 5.4], [5.8, 10.4], [10.6, 12.7]],
    tracks: {
      there: [[0, 0], [1.1, 1]],
      door: [[0.8, 0], [2.4, 1]],
      away: [[2.2, 0.95], [4.6, 0.3], [10.3, 0.3], [12.9, 0.02], [14.3, -0.45]], // at last, in the dark, she is over the threshold
      grin: [[5.2, 0.05], [5.8, 0.2], [10, 0.05], [12.3, 0.1], [12.9, 0.75]],
      nearer: [[1.1, -0.3], [2.6, -0.3], [5, 0.05], [10.3, 0.05], [12.7, -0.3]], // metres that the thief leans out to her
      pitch: [[0, -0.1], [2.4, -0.22], [4.6, -0.34], [10.3, -0.34], [12.9, -0.42]], // her eyes in the upper third
    },
  },
};

/**
 * how: 'candle' or 'list', from: where the thief stands: { x, z, yaw }. Returns what scene.js returns, with door, away and grin (see opening.js), and
 * face: null, or { light: 0 to 1, near: metres, mouth, seconds }, and isDark. step returns the cues that came, at her face ['face'] and ['bites'], and ['music', which], see score.js.
 */
export function createDeath(how, from) {
  const { comes, cues, talks, tracks } = DEATHS[how];
  const all = [...cues, [comes - RISES, 'music', 'rises'], [comes, 'face'], [comes + FACE.bites, 'bites']];
  return createScene({ lasts: comes + FACE.over, cues: all, talks, tracks }, from, (second) => ({
    face: second < comes ? null : { ...valuesAt(FACE_TRACKS, second - comes), seconds: second - comes },
    isDark: second >= comes + FACE.dark,
  }));
}
