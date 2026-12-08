// One match = one run chase: the ghosts set a target, the player has a number of overs and wickets to reach it.
// A new ghost bowler each over. Plain logic, no DOM.
import { createInnings, step } from './sim.js';
import { bowlingFor } from './bowlers.js';

export const BALLS_PER_OVER = 6;
export const FORMATS = {
  full: { overs: 10, wickets: 5, target: [112, 132] }, // the website
  short: { overs: 4, wickets: 3, target: [48, 58] }, // the itch.io build
};

/** A new chase. format = a FORMATS entry; seed fixes the target and every ball (tests, demo). */
export function createMatch(format = FORMATS.full, seed = 1) {
  const innings = createInnings(seed, bowlingFor(0));
  const [low, high] = format.target;
  const target = low + Math.floor(innings.rng() * (high - low + 1));
  return { format, target, innings, status: 'play', reason: null }; // status: play | won | lost
}

/** Moves the match on by one sim step. Nothing moves once it is won or lost. */
export function stepMatch(match) {
  if (match.status !== 'play') return;
  const { innings } = match;
  // the bowler for the next ball is picked before his run-up starts
  if (innings.phase === 'wait') innings.bowling = bowlingFor(overOf(innings));
  step(innings);
  // the result is decided once the last ball has settled, so its call and journey are seen first
  if (innings.phase === 'wait') decide(match);
}

/** The over being bowled now (0-based). */
export function overOf(innings) {
  return Math.floor(innings.balls / BALLS_PER_OVER);
}

export function runsNeeded(match) {
  return Math.max(0, match.target - match.innings.runs);
}

export function ballsLeft(match) {
  return match.format.overs * BALLS_PER_OVER - match.innings.balls;
}

function decide(match) {
  const { innings, format } = match;
  if (innings.runs >= match.target) end(match, 'won', 'chased');
  else if (innings.wickets >= format.wickets) end(match, 'lost', 'allOut');
  else if (ballsLeft(match) <= 0) end(match, 'lost', 'oversDone');
}

function end(match, status, reason) {
  match.status = status;
  match.reason = reason;
  match.innings.events.push({ type: 'matchEnd', status, reason });
}
