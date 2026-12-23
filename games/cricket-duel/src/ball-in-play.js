// One ball from the hand to where it ends: takes the batter's press, asks the rules what it does, lets the fielders play it and
// gives the ball's place at every second. It draws nothing; `meet` tells it where the bat of a move can reach the ball. Seconds
// count from the release.
import { groundShot, led } from './ball-path.js';
import { LEAD, judge, shotPath, whatStopsIt } from './batting.js';
import { pathOf } from './bowling.js';
import { playField } from './fielding.js';
import { moveOf } from './shots.js';
import { decide } from './umpire.js';

export const LAST_PRESS = 0.35; // after the perfect moment; a later press does nothing
const DEAD_AFTER = 1.7; // seconds shown of a ball that ends at the batter

export function makeBallInPlay({ ball, release, fielders, isFreeHit = false, random, meet }) {
  const path = pathOf(ball, release);
  const perfectAt = path.timeAt(0) - LEAD;
  let result = null; // what the press did
  let fate = null; // where it ends if he does not hit it
  let place = path.at;
  let after = null; // { at, ballAt }: its way off the bat, a pad or the stumps, or past them all
  let play = null; // what the fielders do with it
  let settled = null; // the decision, once somebody else has the last word

  const isHit = () => Boolean(result) && result.kind !== 'miss';
  function letGo(shot, foot) { // not hit
    fate = whatStopsIt({ path, shot, foot });
    const { kind, at, place: from } = fate;
    if (kind === 'past') {
      play = playField({ hit: { at, path: { landsAt: Math.max(0, path.landsAgain - at), at: (t) => path.at(at + t) } }, fielders, random, canRun: false });
      after = { at, ballAt: play.ballAt };
      return;
    }
    const [angle, speed] = kind === 'bowled' ? [180 + (random() - 0.5) * 50, 5] : [(random() - 0.5) * 120, 1.6];
    play = null;
    after = { at, ballAt: groundShot({ from, angle, speed, slowing: 1.2 }).at };
  }
  letGo();

  return {
    ball,
    path,
    perfectAt,
    fielders,
    isFreeHit,
    get result() { return result; },
    get fate() { return isHit() ? null : fate; },
    get play() { return play; },
    /** The second at which it meets the bat, a pad, the stumps, or passes them: the play begins there. */
    get playsAt() { return after.at; },
    get isHit() { return isHit(); },
    /** The second at which it is known what the ball counts for. */
    get knownAt() { return after.at + (isHit() ? play.decidedAt : 0); },
    get endsAt() { return after.at + (isHit() ? play.endsAt : DEAD_AFTER); },
    get decision() { return settled ?? decide({ ball, path, fate: isHit() ? null : fate, result, play: isHit() ? play : null, fielders, isFreeHit }); },
    /** The room's word on this ball counts, whatever is worked out here. */
    settle(decision) { settled = decision; },
    /** He goes forward or back at this second. Returns how he has to swing, or null if the press does not count. */
    press({ second, shot, foot }) {
      if (result || second < 0 || second > perfectAt + LAST_PRESS) return null;
      const offset = second - perfectAt;
      result = { ...judge({ shot, foot, ball, offset, random }), shot, foot, offset, second };
      const move = moveOf(shot, foot);
      const { at, place: from, step } = meet(move, path);
      if (!isHit()) {
        if (second < after.at) letGo(shot, foot);
        return { move, meetsAt: second + LEAD, step: step * 0.3 };
      }
      place = led(path, { place: from, from: second, at });
      play = playField({ hit: { at, path: shotPath({ from, ...result }) }, fielders, random });
      after = { at, ballAt: play.ballAt };
      return { move, meetsAt: at, step };
    },
    at: (second) => (second >= after.at ? after.ballAt(second - after.at) : place(second)),
  };
}
