// What an over remembers: how many balls count, how many were short or yorkers, and how often the same ball came in a row. No drawing here.
export const BALLS_IN_OVER = 6;
/** So many of these an over may have. Without it a bowler who bowls only yorkers halves the runs of any batter (check-match.js). */
const MOST = { short: 2, yorker: 2 };
const READS = 0.1; // the batter's timing window grows by this for every same ball in a row
const READS_AT_MOST = 0.3;

/** An over is never changed; afterBall gives the next state. */
export const newOver = (style) => ({ style, balls: 0, used: { short: 0, yorker: 0 }, last: null, same: 0 });

export const isOver = (over) => over.balls >= BALLS_IN_OVER;
export const leftOf = (over, length) => (length in MOST ? MOST[length] - over.used[length] : Infinity);
export const canBowl = (over, { length }) => leftOf(over, length) > 0;

const isSame = ({ last }, { line, length }) => last?.length === length && last.line === line;

/** How much better the batter times this ball because he has just had the same one. */
export const readingOf = (over, picks) => (isSame(over, picks) ? Math.min(READS_AT_MOST, READS * over.same) : 0);

/** ball: as made by makeDelivery. A wide or a no-ball does not count as one of the six. What was aimed is what the batter gets to know. */
export function afterBall(over, ball) {
  const { length } = ball.aimed;
  return {
    ...over,
    balls: over.balls + (ball.isWide || ball.isNoBall ? 0 : 1),
    used: length in MOST ? { ...over.used, [length]: over.used[length] + 1 } : over.used,
    same: isSame(over, ball.aimed) ? over.same + 1 : 1,
    last: ball.aimed,
  };
}
