// Words on the screen during play: the score, the ball count, the swing hint and a call for each ball
// ("SIX!", "BOWLED!"). Drawing only; main.js feeds it the innings and the calls.
import { COL, TXT } from './theme.js';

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

export function drawHud(ctx, width, height, innings, calls, showHint) {
  const unit = Math.min(width, height) / 100;
  ctx.textBaseline = 'top';
  // score: runs/wickets, and the overs bowled
  ctx.textAlign = 'left';
  text(ctx, `${innings.runs}/${innings.wickets}`, unit * 3, unit * 3, unit * 7, COL.text);
  text(ctx, `${TXT.overs} ${Math.floor(innings.balls / 6)}.${innings.balls % 6}`, unit * 3, unit * 11, unit * 3.2, COL.textDim);
  if (showHint) {
    ctx.textAlign = 'center';
    text(ctx, TXT.tapHint, width / 2, height - unit * 7, unit * 3.2, COL.textDim);
  }
  for (const call of calls) drawCall(ctx, width, height, unit, call);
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
