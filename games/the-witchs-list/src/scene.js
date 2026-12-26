// A scene at the main door, or in the dark, that plays by itself: what happens when, and where everybody is. No picture and no words.
// What is in it say deaths.js and endings.js; the opening has a clock of its own.
import { START } from './plan.js';
import { valuesAt } from './tracks.js';

export const RISES = 7; // seconds that the music needs to its highest point, where it breaks off: the piece of that name in art/music.py

const turned = (from, to, share) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * share;

/**
 * lasts: seconds. cues: [second, what, detail]. talks: from when to when the witch speaks. tracks: see tracks.js; the thief's own are there (how far they are at the main
 * door, from where they stood), nearer (metres that they lean out to the witch) and pitch. from: where they stand, { x, z, yaw }. more(second): what else belongs to the scene.
 * Returns { seconds, isOver, isTalking, isTaken and back (the candle is the thief's, see opening.js), eyes (a place for the thief, or null: they may look round), all other
 * tracks and what more tells, step(dt) }. step returns the cues that came, as [what, detail].
 */
export function createScene({ lasts, cues, talks, tracks }, { x, z, yaw }, more = () => ({})) {
  const scene = { step, isTaken: true, back: 1 };
  moveTo(0);

  function moveTo(second) {
    const { there, nearer, pitch, ...shown } = valuesAt(tracks, second);
    Object.assign(scene, shown, {
      seconds: second, isOver: second >= lasts,
      isTalking: talks.some(([from, to]) => second >= from && second < to),
      eyes: there === undefined ? null : { x: x + (START.x - x) * there, z: z + (START.z + nearer - z) * there, yaw: turned(yaw, START.yaw + Math.PI, there), pitch },
    }, more(second));
  }

  function step(dt) {
    const before = scene.seconds;
    moveTo(before + dt);
    return cues.filter(([second]) => before < second && scene.seconds >= second).map(([, ...happened]) => happened);
  }

  return scene;
}
