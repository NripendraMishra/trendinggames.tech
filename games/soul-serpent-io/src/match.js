// The match rules, with no DOM. Solo: one life, 3 minutes; die = lost, alive at the end = ranked by length
// (top 3 = won, else survived). Party (2 to 4 players on one device): rounds of 2 minutes; a round goes to the last
// player alive, or to the longest living one when time runs out (a tie at the top, or the last ones dying at once,
// is a draw that scores nothing); the first to win 2 rounds wins.

export const SOLO_TIME = 180; // seconds
export const TOP_WIN = 3; // a rank this good or better wins a solo match
export const ROUND_TIME = 120; // seconds
export const ROUNDS_TO_WIN = 2; // best of 3

export const createSolo = () => ({ mode: 'solo', timeLeft: SOLO_TIME, over: false, outcome: null, rank: null });

/** After each world step: has the player died, or has the clock run out? */
export function updateSolo(match, world, player, dt) {
  if (match.over) return;
  if (!player.alive) return endSolo(match, 'lost', null);
  match.timeLeft = Math.max(0, match.timeLeft - dt);
  if (match.timeLeft > 0) return;
  const rank = rankOf(world, player);
  endSolo(match, rank <= TOP_WIN ? 'won' : 'survived', rank);
}

function endSolo(match, outcome, rank) {
  Object.assign(match, { over: true, outcome, rank });
}

/** 1 = the longest living snake. Dead snakes (bots waiting to come back) do not count. */
export function rankOf(world, snake) {
  let rank = 1;
  for (const s of world.snakes) if (s !== snake && s.alive && s.mass > snake.mass) rank++;
  return rank;
}

/** count = how many players (2 to 4). */
export const createParty = (count) => ({ mode: 'party', round: 1, wins: Array(count).fill(0), timeLeft: ROUND_TIME, roundResult: null, over: false, winner: null });

/** After each world step: does the round end (one player or none left, or time ran out)? */
export function updateParty(party, players, dt) {
  if (party.roundResult) return;
  const alive = players.filter((p) => p.alive);
  if (alive.length <= 1) return endRound(party, alive.length ? players.indexOf(alive[0]) : null, 'death');
  party.timeLeft = Math.max(0, party.timeLeft - dt);
  if (party.timeLeft > 0) return;
  // the longest living player, as the HUD shows the lengths; a tie at the top is a draw
  const lengths = alive.map((p) => Math.round(p.mass));
  const top = Math.max(...lengths);
  const leaders = alive.filter((p, i) => lengths[i] === top);
  endRound(party, leaders.length === 1 ? players.indexOf(leaders[0]) : null, 'time');
}

/** winner = player index, or null for a draw. */
function endRound(party, winner, why) {
  party.roundResult = { winner, why };
  if (winner === null) return;
  party.wins[winner]++;
  if (party.wins[winner] >= ROUNDS_TO_WIN) Object.assign(party, { over: true, winner });
}

/** Clears the last round's result for the next one. */
export function nextRound(party) {
  Object.assign(party, { round: party.round + 1, timeLeft: ROUND_TIME, roundResult: null });
}
