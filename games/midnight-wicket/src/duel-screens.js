// The 2 Player screens drawn over the ground: the menu, the code to type, waiting for an opponent, a notice, the duel
// (score, toss card, innings break, the bowler's pick screen, the leave menu) and the result. Drawing only: each
// draws the words and buttons of tp (two-player.js) and returns the buttons with their places for main.js.
import { COL, TXT } from './theme.js';
import { text, fitText, fill, pauseIconRect, drawPauseIcon } from './hud.js';
import { veil, drawButtons, columnHeight } from './screens.js';
import { roomLink, duelItems, pickItems, letterPad } from './two-player.js';
import { isBatting, isBowling } from './online-duel.js';
import { currentInnings, targetOf, DUEL } from './duel.js';
import { BOWLERS } from './bowlers.js';
import { BALLS_PER_OVER } from './match.js';
import { CODE_LENGTH } from './protocol.js';

const W = TXT.duel;

/** The 2 Player screen on show. show = { isTouch }. */
export function drawDuel(ctx, width, height, tp, show) {
  const unit = Math.min(width, height) / 100;
  const items = duelItems(tp);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let buttons = [];
  if (tp.screen === 'menu') buttons = drawMenu(ctx, width, height, unit, tp, items);
  else if (tp.screen === 'code') buttons = drawCode(ctx, width, height, unit, tp, items, show);
  else if (tp.screen === 'waiting') buttons = drawWaiting(ctx, width, height, unit, tp, items);
  else if (tp.screen === 'notice') buttons = drawNotice(ctx, width, height, unit, tp, items);
  else if (tp.screen === 'play') buttons = drawPlay(ctx, width, height, unit, tp, items, show);
  else if (tp.screen === 'result') buttons = drawResult(ctx, width, height, unit, tp, items);
  ctx.textBaseline = 'top';
  return buttons;
}

// ---------- before the duel ----------

function drawMenu(ctx, width, height, unit, tp, items) {
  veil(ctx, 0.5);
  let y = height * 0.18;
  text(ctx, TXT.title.toUpperCase(), width / 2, y, unit * 7, COL.text);
  y += unit * 10;
  text(ctx, W.title, width / 2, y, unit * 12, COL.blood);
  y += unit * 10;
  fitText(ctx, W.tagline, width / 2, y, unit * 3.2, COL.textDim, width * 0.94);
  if (tp.progress.duelPlayed > 0) text(ctx, fill(W.record, tp.progress), width / 2, y + unit * 6, unit * 3.4, COL.text);
  return column(ctx, width, height, unit, items, height * 0.55);
}

/** The code boxes; on a phone (no keys to type) the letter pad under them. */
function drawCode(ctx, width, height, unit, tp, items, show) {
  veil(ctx, 0.6);
  const titleY = show.isTouch ? height * 0.14 : height * 0.22;
  fitText(ctx, W.enterCode, width / 2, titleY, unit * 6, COL.text, width * 0.94);
  const box = unit * 12;
  const gap = unit * 3;
  const left = width / 2 - (CODE_LENGTH * box + (CODE_LENGTH - 1) * gap) / 2;
  const top = show.isTouch ? titleY + unit * 6 : height * 0.32;
  for (let i = 0; i < CODE_LENGTH; i++) {
    const x = left + i * (box + gap);
    const isNext = i === tp.codeText.length;
    roundBox(ctx, { x, y: top, w: box, h: box }, COL.button, isNext ? COL.text : COL.buttonEdge);
    text(ctx, tp.codeText[i] ?? '', x + box / 2, top + box / 2, unit * 8, COL.text);
  }
  if (!show.isTouch) {
    text(ctx, W.codeKeys, width / 2, top + box + unit * 6, unit * 2.8, COL.textDim);
    return column(ctx, width, height, unit, items, top + box + unit * 12);
  }
  const pad = drawLetterPad(ctx, width, height, unit, top + box + unit * 4);
  return [...pad.keys, ...column(ctx, width, height, unit, items, pad.bottom + unit * 4)];
}

/** The 24 keys in rows: 6 to a row on a tall phone, 12 on a wide one. Returns the keys and the pad's bottom. */
function drawLetterPad(ctx, width, height, unit, top) {
  const keys = letterPad();
  const perRow = width < height ? 6 : 12;
  const gap = unit * 1.5;
  const padW = Math.min(width * 0.94, unit * (perRow === 6 ? 90 : 150));
  const keyW = (padW - gap * (perRow - 1)) / perRow;
  const keyH = unit * (perRow === 6 ? 11 : 10);
  const left = (width - padW) / 2;
  const placed = keys.map((key, i) => {
    const place = { x: left + (i % perRow) * (keyW + gap), y: top + Math.floor(i / perRow) * (keyH + gap), w: keyW, h: keyH };
    roundBox(ctx, place, COL.button, COL.buttonEdge);
    fitText(ctx, key.label, place.x + keyW / 2, place.y + keyH / 2, unit * 4.6, COL.text, keyW * 0.85);
    return { ...key, ...place };
  });
  const rows = Math.ceil(keys.length / perRow);
  return { keys: placed, bottom: top + rows * keyH + (rows - 1) * gap };
}

function drawWaiting(ctx, width, height, unit, tp, items) {
  veil(ctx, 0.6);
  const code = tp.od?.code;
  if (code) {
    text(ctx, W.roomCode, width / 2, height * 0.14, unit * 4, COL.textDim);
    text(ctx, code.split('').join(' '), width / 2, height * 0.14 + unit * 11, unit * 13, COL.boundary);
    fitText(ctx, W.sendLink, width / 2, height * 0.14 + unit * 22, unit * 3.2, COL.textDim, width * 0.94);
    fitText(ctx, roomLink(code), width / 2, height * 0.14 + unit * 28, unit * 3.2, COL.text, width * 0.94);
    text(ctx, W.friendWait, width / 2, height * 0.14 + unit * 36, unit * 3.6, COL.text);
    return column(ctx, width, height, unit, items, height * 0.14 + unit * 44);
  }
  text(ctx, W.looking, width / 2, height * 0.25, unit * 7, COL.text);
  text(ctx, fill(W.waited, { s: Math.floor(tp.waitedFor) }), width / 2, height * 0.25 + unit * 9, unit * 3.4, COL.textDim);
  return column(ctx, width, height, unit, items, height * 0.45);
}

function drawNotice(ctx, width, height, unit, tp, items) {
  veil(ctx, 0.6);
  text(ctx, tp.notice, width / 2, height * 0.3, unit * 5, COL.text);
  return column(ctx, width, height, unit, items, height * 0.45);
}

// ---------- the duel ----------

function drawPlay(ctx, width, height, unit, tp, items, show) {
  const { od } = tp;
  const icon = pauseIconRect(width, height);
  drawScore(ctx, unit, tp, icon.x - unit * 2);
  drawPauseIcon(ctx, icon);
  const buttons = [{ ...icon, action: 'duel:leaveAsk' }];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (!tp.isLeaveAsked) drawMiddleCard(ctx, width, height, unit, tp); // the leave menu's words go there
  if (isBatting(od) && od.ball && !tp.hasSwung) {
    text(ctx, show.isTouch ? TXT.touchHint : TXT.tapHint, width / 2, height - unit * 7, unit * 3.2, COL.textDim);
  }
  const pick = pickItems(tp);
  if (pick) buttons.push(...drawPick(ctx, width, height, unit, pick, show));
  if (tp.isLeaveAsked) {
    veil(ctx, 0.6);
    text(ctx, W.leaveTitle, width / 2, height * 0.3, unit * 7, COL.text);
    return column(ctx, width, height, unit, items, height * 0.42);
  }
  return buttons;
}

/** The card in the middle of the duel: the toss, the innings break, who bowls, or the bowler still choosing. */
function drawMiddleCard(ctx, width, height, unit, tp) {
  const { od } = tp;
  if (tp.toss) {
    text(ctx, W.toss, width / 2, height * 0.3, unit * 4, COL.textDim);
    text(ctx, tp.toss === 'bat' ? W.batFirst : W.bowlFirst, width / 2, height * 0.3 + unit * 8, unit * 8, COL.text);
  } else if (tp.breakTarget) {
    const y = unit * 18; // under the score, clear of the bowler's pick screen below
    text(ctx, W.inningsBreak, width / 2, y, unit * 4, COL.textDim);
    text(ctx, fill(W.targetIs, { n: tp.breakTarget }), width / 2, y + unit * 9, unit * 10, COL.boundary);
    text(ctx, isBatting(od) ? W.nowBat : W.nowBowl, width / 2, y + unit * 18, unit * 4.2, COL.text);
  } else if (od.ball) {
    drawBowlerCard(ctx, width, height, unit, tp);
  } else if (isBatting(od)) {
    text(ctx, W.choosing, width / 2, height * 0.3, unit * 4, COL.textDim);
  }
}

/** The score of the innings on show, counting the ball on screen once its result is seen. right = the right edge of
 *  the target words (left of the leave icon). */
function drawScore(ctx, unit, tp, right) {
  const { od } = tp;
  const innings = currentInnings(od.duel);
  const seen = od.ball?.innings.result;
  const runs = innings.runs + (seen ? seen.runs : 0);
  const wickets = innings.wickets + (seen?.isOut ? 1 : 0);
  const balls = innings.balls + (seen ? 1 : 0);
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  text(ctx, `${runs}/${wickets}`, unit * 3, unit * 3, unit * 7, COL.text);
  text(ctx, `${TXT.overs} ${Math.floor(balls / BALLS_PER_OVER)}.${balls % BALLS_PER_OVER} / ${DUEL.overs}`, unit * 3, unit * 11, unit * 3.2, COL.textDim);
  const isBat = isBatting(od);
  text(ctx, isBat ? W.youBat : W.youBowl, unit * 3, unit * 15.5, unit * 3.4, isBat ? COL.boundary : COL.blood);
  ctx.textAlign = 'right';
  const target = targetOf(od.duel);
  if (target === null) {
    text(ctx, W.firstInnings, right, unit * 3, unit * 4.2, COL.text);
  } else {
    text(ctx, fill(TXT.target, { n: target }), right, unit * 3, unit * 4.2, COL.text);
    const need = Math.max(0, target - runs);
    text(ctx, fill(TXT.need, { runs: need, balls: DUEL.overs * BALLS_PER_OVER - balls }), right, unit * 8.5, unit * 3.2, COL.textDim);
  }
}

/** Who bowls this ball (and, on the bowler's own screen, the length picked), during the wait and the run-up. */
function drawBowlerCard(ctx, width, height, unit, tp) {
  const ball = tp.od.ball;
  if (ball.innings.phase !== 'wait' && ball.innings.phase !== 'runup') return;
  const { bowler } = ball.innings.bowling;
  const top = width < height ? unit * 24 : unit * 5;
  const length = isBowling(tp.od) ? `  ·  ${W.lengths[ball.choice.length]}` : '';
  text(ctx, `${bowler.name}, ${bowler.title}${length}`, width / 2, top, unit * 5, bowler.look.eyes);
}

/** The bowler's pick screen along the bottom: five ghost cards (one row, or 3 + 2 on a tall phone, where one row
 *  leaves the cards too narrow for their words), three lengths, the Bowl button. */
function drawPick(ctx, width, height, unit, pick, show) {
  const gap = unit * 1.5;
  const panelW = Math.min(width * 0.94, unit * 150);
  const left = (width - panelW) / 2;
  const perRow = width < height ? 3 : 5;
  const cardRows = Math.ceil(pick.tricks.length / perRow);
  const cardW = (panelW - gap * (perRow - 1)) / perRow;
  const cardH = unit * 15;
  const cardsH = cardRows * cardH + (cardRows - 1) * gap;
  const lengthH = unit * 10;
  const bowlH = unit * 9;
  const keysH = show.isTouch ? 0 : unit * 5;
  const top = height - unit * 3 - keysH - bowlH - gap - lengthH - gap - cardsH - unit * 7;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, top - unit * 2, width, height - top + unit * 2);
  text(ctx, W.pickTitle, width / 2, top + unit * 2.5, unit * 3.6, COL.text);
  const buttons = [];
  let y = top + unit * 7;
  pick.tricks.forEach((item, i) => {
    const bowler = BOWLERS.find((b) => b.trick === item.trick);
    const row = Math.floor(i / perRow);
    const inRow = Math.min(perRow, pick.tricks.length - row * perRow); // the last row is centred
    const rowLeft = left + (panelW - (inRow * cardW + (inRow - 1) * gap)) / 2;
    const box = { x: rowLeft + (i % perRow) * (cardW + gap), y: y + row * (cardH + gap), w: cardW, h: cardH };
    roundBox(ctx, box, item.isPicked ? COL.buttonPrimary : COL.button, item.isPicked ? COL.text : COL.buttonEdge);
    drawEyes(ctx, box.x + cardW / 2, box.y + cardH * 0.24, unit, bowler.look.eyes);
    const middle = box.x + cardW / 2;
    fitText(ctx, `${i + 1}. ${bowler.name}`, middle, box.y + cardH * 0.52, unit * 3.4, COL.text, cardW * 0.9);
    fitText(ctx, W.tricks[item.trick], middle, box.y + cardH * 0.78, unit * 2.5, COL.textDim, cardW * 0.9);
    buttons.push({ ...box, action: item.action });
  });
  y += cardsH + gap;
  const lengthW = (panelW - gap * 2) / 3;
  pick.lengths.forEach((item, i) => {
    const box = { x: left + i * (lengthW + gap), y, w: lengthW, h: lengthH };
    roundBox(ctx, box, item.isPicked ? COL.buttonPrimary : COL.button, item.isPicked ? COL.text : COL.buttonEdge);
    text(ctx, W.lengths[item.length], box.x + lengthW / 2, y + lengthH * 0.36, unit * 3.8, COL.text);
    fitText(ctx, W.lengthTips[item.length], box.x + lengthW / 2, y + lengthH * 0.74, unit * 2.4, COL.textDim, lengthW * 0.9);
    buttons.push({ ...box, action: item.action });
  });
  y += lengthH + gap;
  const bowlW = Math.min(width * 0.6, unit * 46);
  const bowl = { x: (width - bowlW) / 2, y, w: bowlW, h: bowlH };
  roundBox(ctx, bowl, COL.buttonPrimary, COL.buttonEdge);
  text(ctx, pick.bowl.label, width / 2, y + bowlH / 2, unit * 4, COL.text);
  buttons.push({ ...bowl, action: pick.bowl.action });
  if (!show.isTouch) text(ctx, W.pickKeys, width / 2, y + bowlH + unit * 3.5, unit * 2.6, COL.textDim);
  return buttons;
}

function drawEyes(ctx, x, y, unit, color) {
  ctx.fillStyle = color;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x + side * unit * 1.6, y, unit * 0.9, unit * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------- after the duel ----------

function drawResult(ctx, width, height, unit, tp, items) {
  const { od, outcome } = tp;
  veil(ctx, 0.62);
  let y = height * 0.17;
  const heading = outcome.isTie ? W.tie : outcome.hasWon ? W.won : W.lost;
  text(ctx, heading, width / 2, y, unit * 13, outcome.isTie ? COL.text : outcome.hasWon ? COL.win : COL.blood);
  y += unit * 11;
  text(ctx, resultLine(od.duel, outcome), width / 2, y, unit * 4, COL.text);
  y += unit * 7;
  const them = tp.isComputer ? W.computer : W.them;
  for (const innings of od.duel.innings) {
    const who = innings.batter === od.you ? W.you : them;
    text(ctx, fill(W.score, { who, runs: innings.runs, wickets: innings.wickets }), width / 2, y, unit * 3.6, COL.textDim);
    y += unit * 5;
  }
  if (!tp.isComputer) text(ctx, fill(W.record, tp.progress), width / 2, y + unit * 1, unit * 3.2, COL.text);
  if (od.isOpponentGone && outcome.reason !== 'left') text(ctx, W.opponentGone, width / 2, y + unit * 6, unit * 3, COL.textDim);
  return column(ctx, width, height, unit, items, y + unit * 10);
}

/** Why it ended: by how many runs or balls, a tie, a leaver, a lost connection. */
function resultLine(duel, outcome) {
  if (outcome.reason === 'left') return W.left;
  if (outcome.reason === 'lost') return W.lostLine;
  const [first, second] = duel.innings;
  if (outcome.isTie) return fill(W.tied, { n: first.runs });
  if (first.runs > second.runs) return fill(W.byRuns, { n: first.runs - second.runs });
  return fill(W.byBalls, { n: DUEL.overs * BALLS_PER_OVER - second.balls });
}

// ---------- pieces ----------

/** A column of buttons from `top`, moved up if it would run off the bottom. */
function column(ctx, width, height, unit, items, top) {
  const fitTop = Math.min(top, height - unit * 3 - columnHeight(unit, items.length));
  return drawButtons(ctx, width, fitTop, unit, items);
}

function roundBox(ctx, box, fillColor, edgeColor) {
  ctx.fillStyle = fillColor;
  ctx.strokeStyle = edgeColor;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, Math.min(box.w, box.h) * 0.18);
  ctx.fill();
  ctx.stroke();
}
