// The score of one innings. No drawing here.
import { BALLS_IN_OVER } from './over.js';

const newScore = () => ({ runs: 0, balls: 0, fours: 0, sixes: 0, out: null, by: '' });

/** A match of so many overs has as many wickets. target: the runs that win the match, or null for the side that bats first. batters: the numbers of the
 *  two who are in; scores: what each has made, by his number. An innings is never changed; afterDecision gives the next state. */
export const newInnings = (overs, target = null) => ({ overs, target, runs: 0, wickets: 0, balls: 0, isFreeHit: false, thisOver: [], batters: [0, 1], scores: [newScore(), newScore()] });

export const isDone = ({ overs, wickets, balls, runs, target }) => wickets >= overs || balls >= overs * BALLS_IN_OVER || (target !== null && runs >= target);
export const oversOf = ({ balls }) => `${Math.floor(balls / BALLS_IN_OVER)}.${balls % BALLS_IN_OVER}`;

/** What stands in the row of this over: '4', 'W', 'Wd', '1+Nb'. */
function signOf({ ball, decision }) {
  const runs = decision.runs ? String(decision.runs) : '';
  if (decision.out) return 'W';
  if (ball.isWide) return 'Wd';
  return ball.isNoBall ? `${runs}Nb` : runs || '0';
}

/** The scores of all batters after one of them has faced a ball. A wide does not count as one he has faced. */
const afterFacing = (scores, striker, { ball, decision: { runs, out, by } }) => scores.map((score, number) => (number !== striker ? score : {
  runs: score.runs + runs,
  balls: score.balls + (ball.isWide ? 0 : 1),
  fours: score.fours + (runs === 4 ? 1 : 0),
  sixes: score.sixes + (runs === 6 ? 1 : 0),
  out,
  by: out === 'caught' ? by : '',
}));

/** decision: from decide. batters: the one who faces the next ball comes first. */
export function afterDecision(innings, { ball, decision }) {
  const counts = !ball.isWide && !ball.isNoBall;
  const isNewOver = innings.balls % BALLS_IN_OVER === 0 && (innings.thisOver.length === 0 || innings.overIsFull);
  const balls = innings.balls + (counts ? 1 : 0);
  const overIsFull = counts && balls % BALLS_IN_OVER === 0;
  const wickets = innings.wickets + (decision.out ? 1 : 0);
  let [striker, other] = innings.batters;
  const scores = afterFacing(innings.scores, striker, { ball, decision });
  if (decision.runs % 2) [striker, other] = [other, striker];
  if (decision.out) {
    striker = Math.max(striker, other) + 1;
    if (wickets < innings.overs) scores.push(newScore()); // after the last wicket nobody comes in any more
  }
  if (overIsFull) [striker, other] = [other, striker]; // the next over comes from the other end
  return {
    ...innings, balls, wickets, overIsFull, scores,
    runs: innings.runs + decision.runs + decision.extras,
    isFreeHit: ball.isNoBall || (innings.isFreeHit && ball.isWide),
    thisOver: [...(isNewOver ? [] : innings.thisOver), signOf({ ball, decision })],
    batters: [striker, other],
  };
}
