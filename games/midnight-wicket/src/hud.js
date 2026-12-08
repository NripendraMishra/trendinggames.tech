// Words on the screen during play: the score, the ball count, the swing hint and a call for each ball
// ("SIX!", "BOWLED!"), the bowler of each over and the end of the match. Drawing only.
import { COL, TXT } from './theme.js';
import { overOf, runsNeeded, ballsLeft, BALLS_PER_OVER } from './match.js';

const CALL_TIME = 1.6; // seconds a call stays up
const BIG_CALLS = new Set(['six', 'four', 'bowled', 'caught']);

/** A call for one ball, from a sim 'result' event. */
export function callFor(event) {
  const color = event.isOut ? COL.blood : event.runs >= 4 ? COL.boundary : COL.text;
  return { text: TXT.shot[event.kind], color, isBig: BIG_CALLS.has(event.kind), age: 0 };
}

/** Ages the calls and drops the old ones. */
export function updateCalls(calls, dt) {
  for (const call of calls) call.age += dt;
  return calls.filter((call) => call.age < CALL_TIME);
}

export function drawHud(ctx, width, height, match, calls, showHint) {
  const { innings } = match;
  const unit = Math.min(width, height) / 100;
  ctx.textBaseline = 'top';
  // score: runs/wickets, the overs bowled, the target and what is still needed
  ctx.textAlign = 'left';
  text(ctx, `${innings.runs}/${innings.wickets}`, unit * 3, unit * 3, unit * 7, COL.text);
  text(ctx, `${TXT.overs} ${Math.floor(innings.balls / BALLS_PER_OVER)}.${innings.balls % BALLS_PER_OVER} / ${match.format.overs}`, unit * 3, unit * 11, unit * 3.2, COL.textDim);
  ctx.textAlign = 'right';
  text(ctx, fill(TXT.target, { n: match.target }), width - unit * 3, unit * 3, unit * 4.2, COL.text);
  if (match.status === 'play') {
    text(ctx, fill(TXT.need, { runs: runsNeeded(match), balls: ballsLeft(match) }), width - unit * 3, unit * 8.5, unit * 3.2, COL.textDim);
  }
  if (match.status === 'play' && isNewOver(innings)) drawOverCard(ctx, width, unit, innings);
  if (showHint) {
    ctx.textAlign = 'center';
    text(ctx, TXT.tapHint, width / 2, height - unit * 7, unit * 3.2, COL.textDim);
  }
  for (const call of calls) drawCall(ctx, width, height, unit, call);
}

/** The first ball of an over: who is bowling it. */
function isNewOver(innings) {
  return innings.balls % BALLS_PER_OVER === 0 && (innings.phase === 'wait' || innings.phase === 'runup');
}

function drawOverCard(ctx, width, unit, innings) {
  const { bowler } = innings.bowling;
  ctx.textAlign = 'center';
  text(ctx, fill(TXT.over, { n: overOf(innings) + 1 }), width / 2, unit * 3, unit * 3.4, COL.textDim);
  text(ctx, `${bowler.name}, ${bowler.title}`, width / 2, unit * 7.5, unit * 5, bowler.look.eyes);
}

/** The end of the match: won or lost, why, and how to start again. */
export function drawEnd(ctx, width, height, match) {
  const unit = Math.min(width, height) / 100;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const hasWon = match.status === 'won';
  text(ctx, hasWon ? TXT.won : TXT.lost, width / 2, height * 0.4, unit * 13, hasWon ? COL.win : COL.blood);
  if (!hasWon) text(ctx, TXT[match.reason], width / 2, height * 0.4 + unit * 11, unit * 4, COL.text);
  text(ctx, TXT.again, width / 2, height * 0.4 + unit * 20, unit * 3.4, COL.textDim);
  ctx.textBaseline = 'top';
}

function fill(template, values) {
  return template.replace(/\{(\w+)\}/g, (_, key) => values[key]);
}

function drawCall(ctx, width, height, unit, call) {
  const k = call.age / CALL_TIME;
  const pop = Math.min(1, call.age / 0.12); // it pops in, holds, then fades
  const size = unit * (call.isBig ? 11 : 6) * (0.7 + 0.3 * pop);
  ctx.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  text(ctx, call.text, width / 2, height * 0.3 - k * unit * 3, size, call.color);
  ctx.globalAlpha = 1;
  ctx.textBaseline = 'top';
}

function text(ctx, words, x, y, size, color) {
  ctx.font = `800 ${Math.round(size)}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
  ctx.fillStyle = COL.textShadow;
  ctx.fillText(words, x + size * 0.05, y + size * 0.06);
  ctx.fillStyle = color;
  ctx.fillText(words, x, y);
}
