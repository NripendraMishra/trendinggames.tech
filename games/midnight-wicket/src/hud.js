// Words on the screen during play: the score, the ball count, the swing hint, a call for each ball
// ("SIX!", "BOWLED!"), the bowler of each over and the pause icon. Drawing only.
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

/** show = { hint, pauseIcon }: the swing hint words or null (until the first swing) and the pause icon (during play). */
export function drawHud(ctx, width, height, match, calls, show) {
  const { innings } = match;
  const unit = Math.min(width, height) / 100;
  ctx.textBaseline = 'top';
  // score: runs/wickets, the overs bowled, the target and what is still needed
  ctx.textAlign = 'left';
  text(ctx, `${innings.runs}/${innings.wickets}`, unit * 3, unit * 3, unit * 7, COL.text);
  text(ctx, `${TXT.overs} ${Math.floor(innings.balls / BALLS_PER_OVER)}.${innings.balls % BALLS_PER_OVER} / ${match.format.overs}`, unit * 3, unit * 11, unit * 3.2, COL.textDim);
  // target and need sit left of the pause icon
  const icon = pauseIconRect(width, height);
  const right = icon.x - unit * 2;
  ctx.textAlign = 'right';
  text(ctx, fill(TXT.target, { n: match.target }), right, unit * 3, unit * 4.2, COL.text);
  if (match.status === 'play') {
    text(ctx, fill(TXT.need, { runs: runsNeeded(match), balls: ballsLeft(match) }), right, unit * 8.5, unit * 3.2, COL.textDim);
  }
  if (match.status === 'play' && isNewOver(innings)) drawOverCard(ctx, width, height, unit, innings);
  if (show.pauseIcon) drawPauseIcon(ctx, icon);
  if (show.hint) {
    ctx.textAlign = 'center';
    text(ctx, show.hint, width / 2, height - unit * 7, unit * 3.2, COL.textDim);
  }
  drawCalls(ctx, width, height, calls);
}

/** The call of the last ball ("SIX!"), popping in and fading. */
export function drawCalls(ctx, width, height, calls) {
  const unit = Math.min(width, height) / 100;
  for (const call of calls) drawCall(ctx, width, height, unit, call);
}

/** Where the pause icon sits: the top-right corner. */
export function pauseIconRect(width, height) {
  const unit = Math.min(width, height) / 100;
  const size = unit * 6;
  return { x: width - unit * 3 - size, y: unit * 3, w: size, h: size };
}

export function drawPauseIcon(ctx, icon) {
  ctx.fillStyle = COL.button;
  ctx.strokeStyle = COL.buttonEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(icon.x, icon.y, icon.w, icon.h, icon.w * 0.2);
  ctx.fill();
  ctx.stroke();
  const bar = icon.w * 0.14;
  ctx.fillStyle = COL.text;
  ctx.fillRect(icon.x + icon.w * 0.3, icon.y + icon.h * 0.28, bar, icon.h * 0.44);
  ctx.fillRect(icon.x + icon.w * 0.7 - bar, icon.y + icon.h * 0.28, bar, icon.h * 0.44);
}

/** The first ball of an over: who is bowling it. */
function isNewOver(innings) {
  return innings.balls % BALLS_PER_OVER === 0 && (innings.phase === 'wait' || innings.phase === 'runup');
}

function drawOverCard(ctx, width, height, unit, innings) {
  const { bowler } = innings.bowling;
  // upright phones have no room between the score and the target, so the card goes under them
  const top = width < height ? unit * 17 : unit * 3;
  ctx.textAlign = 'center';
  text(ctx, fill(TXT.over, { n: overOf(innings) + 1 }), width / 2, top, unit * 3.4, COL.textDim);
  text(ctx, `${bowler.name}, ${bowler.title}`, width / 2, top + unit * 4.5, unit * 5, bowler.look.eyes);
}

export function fill(template, values) {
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

export function text(ctx, words, x, y, size, color) {
  ctx.font = fontOf(size);
  ctx.fillStyle = COL.textShadow;
  ctx.fillText(words, x + size * 0.05, y + size * 0.06);
  ctx.fillStyle = color;
  ctx.fillText(words, x, y);
}

/** text(), made smaller when the words would be wider than maxWidth (long words on a narrow phone). */
export function fitText(ctx, words, x, y, size, color, maxWidth) {
  ctx.font = fontOf(size);
  const width = ctx.measureText(words).width;
  text(ctx, words, x, y, width > maxWidth ? size * (maxWidth / width) : size, color);
}

function fontOf(size) {
  return `800 ${Math.round(size)}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
}
