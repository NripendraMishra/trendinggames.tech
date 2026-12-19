// One round over a match: the clock, everybody's points, and who wins. It only watches the players and what happened.
export const ROUND_TIME = 480; // seconds
export const POINTS = { hit: 10, taken: 50 }; // a ball that sticks; the ball that brings a rival into the team
const SAME = 0.001; // shares of paint nearer than this are equal

/** result: null while it runs, then that of findResult. scores[id]: { points, taken }. */
export const createRound = (playerCount) => ({
  timeLeft: ROUND_TIME,
  scores: Array.from({ length: playerCount }, () => ({ points: 0, taken: 0 })),
  result: null,
});

/** How many players each colour has. */
export function countTeams(players) {
  const counts = Array(players[0].paint.shares.length).fill(0);
  for (const { paint } of players) counts[paint.team]++;
  return counts;
}

/**
 * Who would win right now: { team, size, isTie }. The most players win; of equally large teams the one whose colour
 * covers more of all bodies (isTie: that decided it). team is null if even that is equal.
 */
export function findResult(players) {
  const counts = countTeams(players);
  const size = Math.max(...counts);
  const largest = counts.flatMap((count, team) => (count === size ? [team] : []));
  const paintOf = (team) => players.reduce((sum, { paint }) => sum + paint.shares[team], 0);
  const most = Math.max(...largest.map(paintOf));
  const best = largest.filter((team) => most - paintOf(team) < SAME);
  return { team: best.length === 1 ? best[0] : null, size, isTie: largest.length > 1 };
}

/**
 * What the result means for a player: 'won' with the colour it began with, 'joined' when it ended in the winning team
 * but began in another, 'lost', or 'draw'. A player begins with the colour of its own number.
 */
export function judge({ team }, { id, paint }) {
  if (team === null) return 'draw';
  if (paint.team !== team) return 'lost';
  return id === team ? 'won' : 'joined';
}

/** One step on, after that of the match: events are the ones it returned. */
export function stepRound(round, players, events, dt) {
  for (const { kind, shooter, isStuck } of events) {
    if (kind === 'splash' && isStuck) round.scores[shooter].points += POINTS.hit;
    if (kind !== 'joined') continue;
    round.scores[shooter].points += POINTS.taken;
    round.scores[shooter].taken++;
  }
  round.timeLeft = Math.max(0, round.timeLeft - dt);
  if (round.timeLeft < 1e-6) round.timeLeft = 0; // the steps do not add up exactly
  const isOneColour = players.every(({ paint }) => paint.team === players[0].paint.team);
  if (isOneColour || round.timeLeft === 0) round.result = findResult(players);
}
