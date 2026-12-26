// The two good ends. With all four things the thief stands before the witch, who holds out her hand, and behind them the mistress asks
// for something else. Then they give the things to the witch, or burn them in her candle. What happens when, and where everybody is; no picture and no words.
import { WANTED } from './chain.js';
import { START } from './plan.js';
import { createScene, RISES } from './scene.js';
import { valuesAt } from './tracks.js';

export const ASKS = 16; // seconds: from here on the thief may answer
const [PASSES, OUTSIDE] = [START.x + 0.62, START.x + 0.78]; // where the mistress comes past the thief, on the side without the candle; and where she stands then
const AT_THE_DOOR = { there: [[0, 1]], door: [[0, 1]] };
/** From when to when each of the four is on its way out of the thief's bag. */
const oneByOne = (first, every, needs) => Object.fromEntries(WANTED.map((id, i) => [id, [first + i * every, first + i * every + needs]]));
const GIVES = oneByOne(0.3, 0.8, 0.75);
const BURNS = oneByOne(0.3, 1.05, 1.3);
const TAKES = 9.1; // the mistress has her sister
const arrivals = (when, what) => Object.entries(when).map(([id, [, to]]) => [to, what, id]);

/**
 * cues: 'opens' (the main door), 'says' (which words, see words.js), 'near' (the mistress stands behind the thief), 'given' and 'burns' (id of a thing), 'passes' (she glides past), 'laugh', 'blows' and 'flares': see deaths.js, 'takes' (the mistress takes the witch), 'music' (which, see score.js).
 * tracks: see scene.js and witch-view.js; dread: how the flame feels the mistress, blaze: how much higher than else it burns.
 * things: { to: 'hand' or 'flame', when }: where the four things go, see gifts-view.js. her: where the mistress is, tracks as mistress-view.js wants them. alone: from when on the witch is gone. dark: from when to when nothing is seen.
 */
const SCENES = {
  asks: {
    lasts: Infinity,
    cues: [[0.4, 'opens'], [3.2, 'says', 'welcome'], [6.9, 'says', 'wants'], [11.7, 'near'], [12, 'says', 'begs'], [14, 'says', 'forbids']],
    talks: [[3.2, 6.7], [6.9, 11.6], [14, 15.7]],
    tracks: {
      there: [[0, 0], [1.1, 1]],
      door: [[0.8, 0], [2.4, 1]],
      away: [[2.2, 0.95], [4.6, 0.3]],
      grin: [[2.6, 0], [3.2, 0.12], [6.3, 0.25], [11, 0.3], [12, 0], [15.8, 0.05]],
      nearer: [[1.1, -0.3], [2.6, -0.3], [5, 0.05]],
      pitch: [[0, -0.1], [2.4, -0.22], [4.6, -0.36]],
      dread: [[11.1, 0], [12.1, 1], [15.2, 0.45]],
    },
  },
  gave: {
    lasts: 17.4,
    cues: [...arrivals(GIVES, 'given'), [3.6, 'laugh', { near: 0.55, side: 0 }], [4.8, 'says', 'mine'], [7, 'music', 'bound'], [7.6, 'passes'], [8, 'says', 'come'], [11.6, 'says', 'keep']],
    talks: [[4.8, 7.5], [8, 9.1], [11.6, 13]],
    things: { to: 'hand', when: GIVES },
    dark: [[15.4, Infinity]],
    her: { x: [[7, PASSES], [9.4, PASSES], [10.6, OUTSIDE]], z: [[7, START.z - 1.6], [10.6, START.z + 2]], yaw: [[0, Math.PI]], bows: [[8.6, 0], [10.6, 0.42]] }, // sister, and slave
    tracks: {
      ...AT_THE_DOOR,
      away: [[10.6, 0.3], [11.4, 0.42], [12.8, 0.42], [16.4, 1.75]],
      turn: [[12.7, 0], [14, Math.PI]],
      grin: [[0.4, 0.05], [3.4, 0.5], [4.2, 0.7], [4.9, 0.2], [7, 0.15]],
      nearer: [[0, 0.05], [7, 0.05], [8.4, -0.2]],
      pitch: [[0, -0.36], [7, -0.36], [9, -0.26], [16, -0.2]],
      dread: [[0, 0.45], [6.8, 0.4], [8, 1], [11, 0.5], [16, 0]],
    },
  },
  burned: {
    lasts: 21.2,
    cues: [...arrivals(BURNS, 'burns'), [TAKES - RISES, 'music', 'rises'], [1.5, 'says', 'what'], [3.5, 'says', 'no'], [6.6, 'passes'], [7, 'says', 'sister'], [8.9, 'blows'], [TAKES, 'takes'], [13, 'flares'], [13, 'music', 'free'], [15.6, 'says', 'go']],
    talks: [[1.5, 2.6], [3.5, 6.2], [7, 8.5]],
    things: { to: 'flame', when: BURNS },
    dark: [[9.6, 12.6], [19.2, Infinity]],
    alone: 9.8,
    her: { x: [[5.8, PASSES], [7.6, PASSES], [8.9, START.x + 0.25], [9.9, START.x + 0.25], [10, START.x]], z: [[5.8, START.z - 1.6], [8.9, START.z + 1.45], [9.9, START.z + 1.45], [10, START.z + 2.1]], yaw: [[7.6, Math.PI], [8.9, Math.PI + 0.35], [9.9, Math.PI + 0.35], [10, Math.PI], [13.4, Math.PI], [15.2, 2 * Math.PI]], bows: [[16.6, 0], [17.8, 0.16]], hunts: [5.8, 9.9] },
    tracks: {
      ...AT_THE_DOOR,
      away: [[1.4, 0.3], [2.2, 0.5], [4.4, 0.55], [6.8, 0.8], [8.4, 1.15]], // back from the flame, and then from her sister
      grin: [[0, 0.05], [1.4, 0.12], [4.6, 0.2], [7, 0.05], [8.2, 0.1], [9.1, 1]],
      nearer: [[0, 0.05], [5.8, 0.05], [7.2, -0.25], [13, 0]],
      pitch: [[0, -0.36], [5, -0.36], [7.6, -0.24], [9, -0.22], [13, -0.13]],
      dread: [[0, 0.45], [5.4, 0.3], [6.4, 1], [8.9, 1], [13, 0], [14, 0]],
      blaze: [[1.2, 0], [1.5, 0.6], [2, 0.3], [2.3, 0.3], [2.6, 0.9], [3.1, 0.4], [3.4, 0.4], [3.7, 1.2], [4.2, 0.6], [4.4, 0.6], [4.7, 1.7], [5.5, 1.2], [6.4, 0], [13, 0], [14.5, 0.5]],
    },
  },
};

/**
 * which: 'asks', or how it ends then: 'gave' or 'burned'. from: where the thief stands. Returns what scene.js returns, with the tracks above, and
 * { holdsOut: her hand is open, isAlone: the witch is gone, isDark, things: null or { to, shares: { id: 0 to 1 } }, her: null or what mistress-view.js wants to know of the mistress }.
 */
export function createEnding(which, from) {
  const { things, dark = [], alone = Infinity, her, ...plan } = SCENES[which];
  const { hunts, ...herTracks } = her ?? {};

  return createScene(plan, from, (second) => ({
    holdsOut: true,
    isAlone: second >= alone,
    isDark: dark.some(([start, end]) => second >= start && second < end),
    things: things ? { to: things.to, shares: sharesAt(things.when, second) } : null,
    her: her && second > her.z[0][0] ? herAt(second) : null,
  }));

  function herAt(second) {
    const [now, before] = [valuesAt(herTracks, second), valuesAt(herTracks, second - 0.1)];
    const isHunting = hunts !== undefined && second >= hunts[0] && second < hunts[1];
    return { ...now, floor: 0, speed: Math.min(3, Math.hypot(now.x - before.x, now.z - before.z) / 0.1), mood: isHunting ? 'hunts' : 'roams', certainty: 0 };
  }
}

const sharesAt = (when, second) => Object.fromEntries(Object.entries(when).map(([id, [from, to]]) => [id, Math.max(0, Math.min(1, (second - from) / (to - from)))]));
