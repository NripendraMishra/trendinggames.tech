// The page's side of a 2 Player online duel: its copy of the duel and the ball being played, kept in step with the
// server's messages. No DOM and no socket: messages come in through receive(), messages to send pile up in `outbox`,
// and things the view should show pile up in `events`. `now` is in seconds (the page's clock).
//
// Lag: both pages start a ball when its 'ball' message arrives. The batter's page judges the tap itself (the ball and
// the finger are on the same screen) and sends the swing at once. The bowler's page plays the ball BOWLER_DELAY later,
// so the batter's swing has usually arrived before the bat comes down; if it has not, the ball holds just before the
// stumps until the server's verdict comes. The server's verdict is what counts on both pages.
import { createDuel, createBall, recordBall, leave, batterOf, bowlerOf, overOf } from './duel.js';
import { DT, step, swing, swingCode, presetSwing, timesOf } from './sim.js';

export const BOWLER_DELAY = 0.5; // seconds
const MAX_STEPS = 30; // a frame after a long stall (a hidden tab) never runs more than this many sim steps

export function createOnlineDuel() {
  return {
    phase: 'idle', // idle | waiting | playing | over | gone
    code: null, // a private room's code, while waiting for the friend
    you: null, // 0 or 1
    duel: null,
    ball: null, // the ball on screen: { no, innings, startAt, steps, verdict, isSent, isCounted }
    nextBall: null, // a 'ball' that came while the last one is still on screen
    isPickSent: false,
    isOpponentGone: false,
    now: 0,
    outbox: [],
    events: [],
  };
}

// ---------- what the player does ----------

export const quickMatch = (od) => ask(od, ['quick']);
export const createRoom = (od) => ask(od, ['create']);
export const joinRoom = (od, code) => ask(od, ['join', code]);

/** Stop waiting for an opponent (the page then offers the computer ghost). */
export function cancelWaiting(od) {
  if (od.phase !== 'waiting') return;
  od.outbox.push(['cancel']);
  od.phase = 'idle';
}

export const isBatting = (od) => od.phase === 'playing' && batterOf(od.duel) === od.you;
export const isBowling = (od) => od.phase === 'playing' && bowlerOf(od.duel) === od.you;

/** Is the bowler's pick screen up? (Only between balls, once the last ball has finished on this screen.) */
export function canPick(od) {
  return isBowling(od) && !od.isPickSent && !od.ball && !od.nextBall;
}

export function pick(od, trick, length) {
  if (!canPick(od)) return;
  od.outbox.push(['bowl', trick, length]);
  od.isPickSent = true;
}

/** The batter taps. The swing goes to the server at once, so the bowler's page can show it. */
export function tap(od) {
  const ball = od.ball;
  if (!isBatting(od) || !ball || ball.isSent || od.now < ball.startAt) return;
  swing(ball.innings);
  const code = swingCode(ball.innings);
  if (code === null) return; // too late or not yet: the sim ignored the tap
  od.outbox.push(['swing', ball.no, code]);
  ball.isSent = true;
}

/** Rematch: the duel starts again once both players have asked. */
export function askAgain(od) {
  if (od.phase === 'over' && !od.isOpponentGone) od.outbox.push(['again']);
}

// ---------- what the server says ----------

export function receive(od, msg, now) {
  const [type, a, b, c, d, e] = msg;
  if (type === 'waiting') return waiting(od, a);
  if (type === 'nocode' || type === 'full') return notMatched(od, type);
  if (type === 'start') return start(od, a, b);
  if (type === 'ball') return queueBall(od, { no: a, seed: b, choice: { trick: c, length: d } }, now);
  if (type === 'result') return takeVerdict(od, a, { code: b, kind: c, runs: d, isOut: e });
  if (type === 'left') return opponentLeft(od);
}

/** The socket closed (the network, or the server dropped this page). */
export function connectionLost(od) {
  if (od.phase === 'gone' || od.phase === 'idle') return;
  if (od.phase === 'playing') leave(od.duel, od.you);
  od.phase = 'gone';
  od.events.push({ type: 'lost' });
}

// ---------- the clock ----------

/** Moves the ball on screen to `now` in fixed sim steps; counts it once it is over on screen and judged. */
export function frame(od, now) {
  od.now = now;
  if (!od.ball && od.nextBall) startBall(od, od.nextBall, now);
  const ball = od.ball;
  if (!ball || now < ball.startAt) return;
  const owed = Math.floor((now - ball.startAt) / DT) - ball.steps;
  for (let i = 0; i < Math.min(owed, MAX_STEPS) && !isBallDone(ball); i++) {
    if (mustHold(od, ball)) break;
    // the swing goes in before the step: a ball held at the stumps must meet the bat before it can pass it
    if (ball.verdict) presetSwing(ball.innings, ball.verdict.code);
    step(ball.innings);
    ball.steps++;
    sendNoSwing(od, ball);
  }
  // time spent holding, or lost to a stall, is not made up later: the ball carries on from where it stood
  if (mustHold(od, ball) || owed > MAX_STEPS) ball.startAt = now - ball.steps * DT;
  if (isBallDone(ball) && ball.verdict) countBall(od, ball);
}

// ---------- inside ----------

/** Matching starts only from the menu: a finished duel's page makes a fresh createOnlineDuel() first. */
function ask(od, msg) {
  if (od.phase !== 'idle') return;
  od.outbox.push(msg);
  od.phase = 'waiting';
}

function waiting(od, code) {
  Object.assign(od, { phase: 'waiting', code });
  od.events.push({ type: 'waiting', code });
}

function notMatched(od, type) {
  od.phase = 'idle';
  od.events.push({ type });
}

function start(od, you, firstBatter) {
  Object.assign(od, { phase: 'playing', code: null, you, duel: createDuel(firstBatter), ball: null, nextBall: null, isPickSent: false, isOpponentGone: false });
  od.events.push({ type: 'start', you, firstBatter });
}

function queueBall(od, ball, now) {
  if (od.phase !== 'playing') return;
  od.isPickSent = false;
  if (od.ball) od.nextBall = ball;
  else startBall(od, ball, now);
}

function startBall(od, { no, seed, choice }, now) {
  const delay = isBowling(od) ? BOWLER_DELAY : 0;
  const innings = createBall(seed, choice, overOf(od.duel));
  od.ball = { no, choice, innings, startAt: now + delay, steps: 0, verdict: null, isSent: false, isCounted: false };
  od.nextBall = null;
  od.events.push({ type: 'ball', no, choice });
}

function takeVerdict(od, no, verdict) {
  if (od.ball?.no === no) od.ball.verdict = verdict;
  else if (od.nextBall?.no === no) od.nextBall.verdict = verdict; // cannot normally happen: a ball is judged before the next
}

/** The bowler's page must not let the ball reach the stumps before it knows the batter's swing. */
function mustHold(od, ball) {
  if (ball.verdict || isBatting(od) || ball.innings.phase !== 'flight') return false;
  return ball.innings.t + DT >= timesOf(ball.innings.delivery).stumps;
}

/** The batter's page tells the server once a ball has gone past with no swing. */
function sendNoSwing(od, ball) {
  if (!isBatting(od) || ball.isSent || !ball.innings.result) return;
  od.outbox.push(['swing', ball.no, null]);
  ball.isSent = true;
}

/** Over on screen: back in the wait phase after its journey (the sim would start another run-up from there). */
function isBallDone(ball) {
  return ball.innings.result !== null && ball.innings.phase === 'wait';
}

function countBall(od, ball) {
  const { kind, runs, isOut } = ball.verdict;
  const seen = ball.innings.result;
  if (seen.kind !== kind) od.events.push({ type: 'corrected', no: ball.no, seen: seen.kind, kind });
  const inningsBefore = od.duel.innings.length;
  recordBall(od.duel, { kind, runs, isOut });
  od.ball = null;
  od.events.push({ type: 'counted', no: ball.no, kind, runs, isOut });
  if (od.duel.status === 'over') {
    od.phase = 'over';
    od.events.push({ type: 'duelOver', winner: od.duel.winner, reason: od.duel.reason });
  } else if (od.duel.innings.length !== inningsBefore) {
    od.events.push({ type: 'inningsBreak', target: od.duel.innings[0].runs + 1 });
  }
}

function opponentLeft(od) {
  od.isOpponentGone = true;
  if (od.phase !== 'playing') return;
  leave(od.duel, 1 - od.you);
  od.ball = null;
  od.nextBall = null;
  od.phase = 'over';
  od.events.push({ type: 'left' });
  od.events.push({ type: 'duelOver', winner: od.duel.winner, reason: 'left' });
}
