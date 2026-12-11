// 2 Player online: one player bats, the other bowls the ghost; two innings, roles swap, more runs wins
// (docs/MIDNIGHT_WICKET_2P_DESIGN.md). Plain logic, no DOM: the server and both pages run this same code.
// Players are 0 and 1. Each ball has its own seed, so the server and both pages build the very same ball.
import { createInnings, step, presetSwing, LENGTHS } from './sim.js';
import { BOWLERS } from './bowlers.js';
import { BALLS_PER_OVER } from './match.js';

export const DUEL = { overs: 3, wickets: 3 };
export const TRICK_NAMES = BOWLERS.map((bowler) => bowler.trick);
export const LENGTH_NAMES = Object.keys(LENGTHS).filter((name) => name !== 'any');
const BALL_LIMIT = 20; // seconds: a ball always settles long before this; a replay that does not is a bug

/** A new duel; firstBatter (0 or 1) won the toss. */
export function createDuel(firstBatter) {
  return { innings: [newInnings(firstBatter)], status: 'play', winner: null, reason: null }; // status: play | over
}

/** The innings being played (or the last one, once the duel is over). */
export const currentInnings = (duel) => duel.innings[duel.innings.length - 1];
export const batterOf = (duel) => currentInnings(duel).batter;
export const bowlerOf = (duel) => 1 - batterOf(duel);
export const overOf = (duel) => Math.floor(currentInnings(duel).balls / BALLS_PER_OVER);

/** Runs the side batting second needs to win, or null in the first innings. */
export function targetOf(duel) {
  return duel.innings.length < 2 ? null : duel.innings[0].runs + 1;
}

/** Is this a choice a bowler may send: { trick, length } with known names? */
export function isChoice(choice) {
  return !!choice && TRICK_NAMES.includes(choice.trick) && LENGTH_NAMES.includes(choice.length);
}

/** A swing as sent by a page (see swingCode in sim.js): null, 'early' or a flight second. */
export function isSwingCode(code) {
  return code === null || code === 'early' || (Number.isFinite(code) && code >= 0 && code < BALL_LIMIT);
}

/**
 * One ball, ready to play (an innings object, so the solo view draws it as it is): the ghost whose trick was picked
 * bowls it at the pace of the over, as in the solo first spell.
 */
export function createBall(seed, choice, over) {
  const bowler = BOWLERS.find((b) => b.trick === choice.trick);
  return createInnings(seed, { bowler, power: 1, pace: 19.5 + over * 0.55, length: choice.length });
}

/** Plays a ball through with a known swing and gives what it did: { kind, runs, isOut }. The server's verdict. */
export function resolveBall(seed, choice, over, swing) {
  const ball = createBall(seed, choice, over);
  for (let t = 0; t < BALL_LIMIT && !ball.result; t += 1 / 120) {
    step(ball);
    presetSwing(ball, swing);
  }
  if (!ball.result) throw new Error(`ball ${seed} never settled`);
  return ball.result;
}

/** Counts a ball's result; ends the innings or the duel when it should. */
export function recordBall(duel, result) {
  if (duel.status !== 'play') return;
  const innings = currentInnings(duel);
  innings.runs += result.runs;
  innings.balls += 1;
  if (result.isOut) innings.wickets += 1;
  if (!isInningsDone(duel, innings)) return;
  if (duel.innings.length === 1) duel.innings.push(newInnings(bowlerOf(duel)));
  else endByRuns(duel);
}

/** Would this ball's result end the duel? (A page asks before counting it: the last wicket gets the finale or the
 *  result card, not a short death scare.) */
export function endsDuel(duel, result) {
  const copy = structuredClone(duel);
  recordBall(copy, result);
  return copy.status === 'over';
}

/** A player left (or dropped) mid-duel: the one who stays wins (design Q3). */
export function leave(duel, player) {
  if (duel.status !== 'play') return;
  finish(duel, 1 - player, 'left');
}

function newInnings(batter) {
  return { batter, runs: 0, wickets: 0, balls: 0 };
}

function isInningsDone(duel, innings) {
  const target = targetOf(duel);
  const isChased = target !== null && innings.runs >= target;
  return isChased || innings.wickets >= DUEL.wickets || innings.balls >= DUEL.overs * BALLS_PER_OVER;
}

function endByRuns(duel) {
  const [first, second] = duel.innings;
  if (first.runs === second.runs) finish(duel, null, 'tie');
  else finish(duel, first.runs > second.runs ? first.batter : second.batter, 'runs');
}

function finish(duel, winner, reason) {
  Object.assign(duel, { status: 'over', winner, reason });
}
