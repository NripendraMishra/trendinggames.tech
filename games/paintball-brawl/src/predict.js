// One step of a match as a page guesses it while the server's word is still on its way. Everything moves by the real
// rules; who is painted, joins or heals is left to the server.
import { createSplash, fireGuns, flyBalls, movePlayers } from './match.js';

/** controls: for each player. Returns the guessed shots and splashes. */
export function predictStep(match, round, controls, dt) {
  movePlayers(match, controls, dt);
  for (const pack of match.medicines) if (pack.wait > 0) pack.wait = Math.max(dt, pack.wait - dt); // the server says when it is there
  round.timeLeft = Math.max(0, round.timeLeft - dt);
  return [...fireGuns(match, controls, dt), ...flyBalls(match, dt).map(createSplash)];
}
