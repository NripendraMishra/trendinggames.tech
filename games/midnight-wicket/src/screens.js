// The menu screens drawn over the ground: title, pause and the result of a match. Each one draws its words and
// its buttons and returns the buttons with their places, so main.js can tell which one was tapped. Drawing only.
import { COL, TXT } from './theme.js';
import { text, fitText, fill } from './hud.js';
import { runsNeeded, ballsLeft } from './match.js';

/** items = [{ label, action }], the first is the main one. keys = the controls line at the bottom. */
export function drawTitle(ctx, width, height, progress, items, keys) {
  const unit = Math.min(width, height) / 100;
  veil(ctx, 0.45);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const [first, second] = TXT.title.toUpperCase().split(' ');
  text(ctx, first, width / 2, height * 0.2, unit * 13, COL.text);
  text(ctx, second, width / 2, height * 0.2 + unit * 13, unit * 13, COL.blood);
  text(ctx, TXT.tagline, width / 2, height * 0.2 + unit * 24, unit * 3.4, COL.textDim);
  if (progress.played > 0) {
    const record = `${fill(TXT.best, { n: progress.best })}  ·  ${fill(TXT.record, progress)}`;
    text(ctx, record, width / 2, height * 0.2 + unit * 31, unit * 3.4, COL.text);
  }
  if (progress.duelPlayed > 0) {
    const y = height * 0.2 + unit * (progress.played > 0 ? 36 : 31);
    text(ctx, fill(TXT.duel.record, progress), width / 2, y, unit * 3, COL.textDim);
  }
  // a third button (the itch.io build's link) moves the column up, so it never covers the controls line
  const keysY = height - unit * 5;
  const buttonsTop = Math.min(height * 0.62, keysY - unit * 4 - columnHeight(unit, items.length));
  const buttons = drawButtons(ctx, width, buttonsTop, unit, items);
  text(ctx, keys, width / 2, keysY, unit * 2.8, COL.textDim);
  ctx.textBaseline = 'top';
  return buttons;
}

export function drawPause(ctx, width, height, items) {
  const unit = Math.min(width, height) / 100;
  veil(ctx, 0.6);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  text(ctx, TXT.paused, width / 2, height * 0.28, unit * 10, COL.text);
  const buttons = drawButtons(ctx, width, height * 0.45, unit, items);
  ctx.textBaseline = 'top';
  return buttons;
}

/** result = { isNewBest } from recordMatch. */
export function drawResult(ctx, width, height, match, result, progress, items) {
  const unit = Math.min(width, height) / 100;
  const { innings } = match;
  const hasWon = match.status === 'won';
  veil(ctx, 0.62);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let y = height * 0.2;
  text(ctx, hasWon ? TXT.won : TXT.lost, width / 2, y, unit * 13, hasWon ? COL.win : COL.blood);
  y += unit * 11;
  const why = hasWon
    ? fill(TXT.chased, { target: match.target, balls: ballsLeft(match) })
    : `${TXT[match.reason]}  ·  ${fill(TXT.short, { runs: runsNeeded(match) })}`;
  text(ctx, why, width / 2, y, unit * 4, COL.text);
  y += unit * 7;
  text(ctx, fill(TXT.scored, innings), width / 2, y, unit * 3.4, COL.textDim);
  y += unit * 6;
  const best = result.isNewBest ? TXT.newBest : fill(TXT.best, { n: progress.best });
  text(ctx, best, width / 2, y, unit * 4, result.isNewBest ? COL.boundary : COL.text);
  y += unit * 5.5;
  text(ctx, fill(TXT.record, progress), width / 2, y, unit * 3.2, COL.textDim);
  const buttons = drawButtons(ctx, width, y + unit * 9, unit, items);
  ctx.textBaseline = 'top';
  return buttons;
}

/** Darkens the whole canvas, the strips outside the safe area too. */
export function veil(ctx, alpha) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = `rgba(0,0,0,${alpha})`;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}

const BUTTON_HEIGHT = 9; // in units
const BUTTON_GAP = 2.5;

/** How tall a column of count buttons is. */
export function columnHeight(unit, count) {
  return unit * (count * BUTTON_HEIGHT + (count - 1) * BUTTON_GAP);
}

/** A column of buttons, centred, starting at top. */
export function drawButtons(ctx, width, top, unit, items) {
  const w = Math.min(width * 0.7, unit * 46);
  const h = unit * BUTTON_HEIGHT;
  const gap = unit * BUTTON_GAP;
  return items.map((item, i) => {
    const button = { ...item, x: (width - w) / 2, y: top + i * (h + gap), w, h };
    ctx.fillStyle = i === 0 ? COL.buttonPrimary : COL.button;
    ctx.strokeStyle = COL.buttonEdge;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(button.x, button.y, w, h, h * 0.22);
    ctx.fill();
    ctx.stroke();
    fitText(ctx, item.label, width / 2, button.y + h / 2, unit * 4, COL.text, w * 0.9);
    return button;
  });
}
