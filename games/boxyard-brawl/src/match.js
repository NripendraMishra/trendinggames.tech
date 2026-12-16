// A match: the countdown, three minutes of fighting, a point for each wreck, and who won.
import { resetWorld, stepWorld } from './world.js';

export const MATCH = { countdown: 3, length: 180 }; // seconds

export const createMatch = (world) => ({
  world,
  phase: 'countdown', // → 'running' → ('sudden' while the top is shared) → 'over'
  time: MATCH.countdown, // seconds left in the phase; counts up in 'sudden' and 'over'
  scores: world.fighters.map(() => 0),
  wrecks: world.fighters.map(() => 0), // times each was wrecked
  winner: null,
  events: [], // of the last step: { type: 'wrecked', fighter, by, isPoint } or { type: 'phase', phase }
});

export const isFighting = ({ phase }) => phase === 'running' || phase === 'sudden';

/** The fighters, best first. Equal points: the one wrecked less often is listed first. */
export const ranking = ({ world, scores, wrecks }) =>
  [...world.fighters].sort((a, b) => scores[b.id] - scores[a.id] || wrecks[a.id] - wrecks[b.id]);

/** Seconds until it can be over; 0 in sudden death, which takes as long as it takes. */
export const timeLeft = ({ phase, time }) => (phase === 'countdown' ? time + MATCH.length : phase === 'running' ? time : 0);

function setPhase(match, phase, time) {
  Object.assign(match, { phase, time });
  match.events.push({ type: 'phase', phase });
}

function countWrecks(match) {
  for (const { type, fighter, by } of match.world.events) {
    if (type !== 'wreck') continue;
    const isPoint = by !== fighter; // wrecking yourself earns nobody anything
    match.wrecks[fighter.id]++;
    if (isPoint) match.scores[by.id]++;
    match.events.push({ type: 'wrecked', fighter, by, isPoint });
  }
}

/** Ends the match if one fighter alone is at the top; if not, it goes on until one is. */
function decide(match) {
  const most = Math.max(...match.scores);
  const leaders = match.world.fighters.filter(({ id }) => match.scores[id] === most);
  if (leaders.length === 1) {
    [match.winner] = leaders;
    setPhase(match, 'over', 0);
  } else if (match.phase === 'running') {
    setPhase(match, 'sudden', 0);
  }
}

/** One fixed step. getControls() is asked only while the cars may move. */
export function stepMatch(match, getControls, dt) {
  match.events = [];
  stepWorld(match.world, isFighting(match) ? getControls() : [], dt);
  if (isFighting(match)) countWrecks(match);
  const isCountingDown = match.phase === 'countdown' || match.phase === 'running';
  match.time += isCountingDown ? -dt : dt;
  const isTimeUp = isCountingDown && match.time <= 0;
  if (match.phase === 'countdown' && isTimeUp) setPhase(match, 'running', MATCH.length);
  else if (match.phase === 'sudden' || (match.phase === 'running' && isTimeUp)) decide(match);
}

/** The same cars again, from the start. */
export function restartMatch(match) {
  resetWorld(match.world);
  Object.assign(match, createMatch(match.world));
}
