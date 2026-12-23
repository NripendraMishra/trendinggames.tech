// What is heard of a ball, and when: nothing is played here (sounds.js does that). Seconds count from the release, as in ball-in-play.js.
import { NEAR_STUMPS, STUMP_HEIGHT } from './field.js';

const HARD_HIT = 17; // metres a second off the bat
const QUICK = 0.8; // seconds from an edge to the catch in which nobody has time to gasp
const CLOSE = 0.35; // metres from the stumps at which a ball that beats the bat makes them gasp
const CALLS = { bowled: 1.1, caught: 1.2, lbw: 1.5 }; // seconds the umpire takes; after a leg before he hears the appeal first
const SINGLE = 0.5; // of the clapping for two or three runs

const hasHit = ({ isHit, result }, kind) => isHit && result.kind === kind;

/** What the ball, the bat and the people round it do: [{ name, at, loudness }], as far as it is known. Changes when the batter plays. */
export function playCues(inPlay) {
  const { ball, path, result, fate, play, playsAt, isHit, knownAt } = inPlay;
  const cues = [];
  const add = (name, at, loudness = 1) => cues.push({ name, at, loudness });
  if (path.landsAt < playsAt) add('bounce', path.landsAt);
  if (hasHit(inPlay, 'edge')) {
    add('edge', playsAt);
    if (knownAt > playsAt + QUICK) add('ohhh', playsAt + 0.3);
  } else if (isHit) add(result.speed > HARD_HIT ? 'bat-hard' : 'bat-soft', playsAt);
  else if (fate.kind === 'bowled') add('stumps', playsAt);
  else if (fate.kind !== 'past') add('pads', playsAt, fate.kind === 'pads' ? 1 : 0.6);
  else if (result && !ball.isWide) {
    const { x, y } = path.at(path.timeAt(NEAR_STUMPS));
    if (Math.abs(x) < CLOSE && y < STUMP_HEIGHT + CLOSE) add('ohhh', playsAt + 0.15);
  }
  if (play?.kind === 'caught') add('catch', playsAt + play.take.at);
  else if (play?.drop) add('ohhh', playsAt + play.drop.at);
  else if (!isHit && play?.take) add('catch', playsAt + play.take.at, 0.5); // the keeper takes it
  return cues;
}

/** What the umpire and the crowd make of it, once the ball is decided. */
export function verdictCues({ ball, decision, play, result, knownAt }) {
  const { out, wouldBeOut, lbw, runs } = decision;
  const cues = [];
  const add = (name, at, loudness = 1) => cues.push({ name, at, loudness });
  if (lbw && lbw !== 'landed outside leg') add('appeal', knownAt + 0.2);
  if (out) {
    add('out', knownAt + CALLS[out]);
    add('wicket', knownAt + (out === 'lbw' ? CALLS.lbw + 0.3 : 0.1));
  } else if (wouldBeOut) add('ohhh', knownAt + 0.1);
  else if (runs >= 4) add(runs === 6 ? 'six' : 'four', knownAt);
  else if (runs && !play.drop && result.kind !== 'edge') add('applause', knownAt, runs > 1 ? 1 : SINGLE);
  if (ball.isNoBall) add('no-ball', knownAt + 0.5);
  else if (ball.isWide) add('wide', knownAt + 0.4);
  return cues;
}
