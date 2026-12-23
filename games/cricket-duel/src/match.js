// A whole match: two innings, the target, the winner. No drawing here. A match is never changed; each function gives the next state.
import { BALLS_IN_OVER } from './over.js';
import { afterDecision, isDone, newInnings } from './innings.js';
import { SHOTS } from './shots.js';

/** sides: the names of the two, the one who bats first comes first. */
export const newMatch = ({ overs, sides }) => ({ overs, sides, innings: [newInnings(overs)], best: null });

export const inningsOf = ({ innings }) => innings.at(-1);
export const battingSide = ({ sides, innings }) => sides[innings.length - 1];
export const isInningsOver = (match) => isDone(inningsOf(match));
export const isMatchOver = (match) => match.innings.length === 2 && isInningsOver(match);

/** The better of two shots: more runs, then the cleaner hit. */
const better = (a, b) => (!a || b.runs > a.runs || (b.runs === a.runs && Math.abs(b.offset) < Math.abs(a.offset)) ? b : a);

/** What the match remembers of a shot, also to show it again: bowled goes into bowlFrom (room.js), and swing is the press. batters: who were in. */
const shotOf = (match, { decision, result, bowled }) => ({
  side: battingSide(match), batters: inningsOf(match).batters, shot: result.shot.name, isEdge: result.kind === 'edge', runs: decision.runs, offset: result.offset,
  bowled, swing: { shot: SHOTS.indexOf(result.shot), foot: result.foot, second: result.second },
});

/** inPlay: a ball that is over (ball-in-play.js), made by bowlFrom. */
export function afterBall(match, inPlay) {
  const { ball, decision } = inPlay;
  const innings = [...match.innings.slice(0, -1), afterDecision(inningsOf(match), { ball, decision })];
  const best = decision.runs ? better(match.best, shotOf(match, inPlay)) : match.best;
  return { ...match, innings, best };
}

/** The sides change over; the second needs one run more than the first made. */
export const nextInnings = (match) => ({ ...match, innings: [...match.innings, newInnings(match.overs, inningsOf(match).runs + 1)] });

/** How far the chase is: { runs, balls } still to go. */
export const needOf = ({ target, runs, overs, balls }) => ({ runs: Math.max(0, target - runs), balls: overs * BALLS_IN_OVER - balls });

/** Of a match that is over: { winner: a side, or null for a tie, by: 'runs' | 'wickets', margin, ballsLeft }. */
export function resultOf({ overs, sides, innings: [first, second] }) {
  if (second.runs === first.runs) return { winner: null, by: null, margin: 0, ballsLeft: 0 };
  if (second.runs > first.runs) return { winner: sides[1], by: 'wickets', margin: overs - second.wickets, ballsLeft: needOf(second).balls };
  return { winner: sides[0], by: 'runs', margin: first.runs - second.runs, ballsLeft: 0 };
}
