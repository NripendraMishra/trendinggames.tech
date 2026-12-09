// The screens, drawn in the canvas (CSS px) over the running arena: title, party setup, pause and results, plus the
// pause button in the HUD. Buttons are plain rects { id, x, y, w, h }; every draw function returns the buttons it
// drew and main.js hit-tests them. hot = the id of the button under the pointer.
import { COL, TXT, HORROR } from './theme.js';
import * as Scare from './scare.js';
import { TOP_WIN } from './match.js';
import { MAX_PLAYERS } from './game.js';
import { PARTY_KEYS } from './input.js';

const FONT = 'system-ui, "Segoe UI", sans-serif';
/** The size unit of the screens: grows with the window, within limits. */
const unit = (ui) => Math.max(14, Math.min(24, Math.min(ui.w, ui.h) * 0.032));
export const hitButton = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

export function text(ctx, str, x, y, size, color, align = 'center', weight = 700) {
  ctx.font = `${weight} ${Math.round(size)}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

/** kind 'main' (the colour button) or 'soft'. */
function drawButton(ctx, b, label, kind, hot) {
  const main = kind === 'main';
  const r = b.h * 0.3;
  ctx.fillStyle = main ? COL.buttonLine : COL.buttonSoftLine;
  ctx.beginPath();
  ctx.roundRect(b.x, b.y + b.h * 0.08, b.w, b.h, r);
  ctx.fill();
  ctx.fillStyle = main ? COL.button : COL.buttonSoft;
  ctx.beginPath();
  ctx.roundRect(b.x, b.y + (hot ? b.h * 0.05 : 0), b.w, b.h, r);
  ctx.fill();
  if (hot) {
    ctx.strokeStyle = main ? COL.buttonText : COL.panelText;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  text(ctx, label, b.x + b.w / 2, b.y + b.h / 2 + (hot ? b.h * 0.05 : 0), b.h * 0.4, main ? COL.buttonText : COL.buttonSoftText, 'center', 800);
}

/** Buttons stacked down the middle from y; returns them. items = [{ id, label, kind }]. */
// buttons never get smaller than a thumb, so on a small screen they are taller than the unit alone would say
const buttonHeight = (ui) => Math.round(Math.max(40, Math.min(54, unit(ui) * 2.3)));
/** How tall a column of `count` buttons is: a panel around one adds this to its own content. */
const columnHeight = (ui, count) => buttonHeight(ui) * (1.3 * count - 0.3);

function buttonColumn(ctx, ui, items, y, hot) {
  const h = buttonHeight(ui);
  const w = Math.min(320, ui.w * 0.8);
  return items.map((it, i) => {
    const b = { id: it.id, x: ui.w / 2 - w / 2, y: y + i * (h * 1.3), w, h };
    drawButton(ctx, b, it.label, it.kind, hot === it.id);
    return b;
  });
}

function dim(ctx, ui) {
  ctx.fillStyle = COL.dim;
  ctx.fillRect(0, 0, ui.w, ui.h);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COL.panel;
  ctx.strokeStyle = COL.panelLine;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fill();
  ctx.stroke();
}

function bigTitle(ctx, str, x, y, size, color = COL.title) {
  text(ctx, str, x + size * 0.05, y + size * 0.07, size, COL.titleShadow, 'center', 900);
  text(ctx, str, x, y, size, color, 'center', 900);
}

// ---------- title ----------
/** touchOn = a touch screen: the hints name the touch controls. */
export function drawTitle(ctx, ui, progress, touchOn, hot) {
  dim(ctx, ui);
  const u = unit(ui);
  const cx = ui.w / 2;
  let y = ui.h * 0.22;
  bigTitle(ctx, TXT.name, cx, y, Math.min(u * 3.4, ui.w / 9));
  y += u * 2.6;
  text(ctx, TXT.tagline, cx, y, u * 0.95, COL.panelText, 'center', 600);
  y += u * 2.4;
  const buttons = buttonColumn(ctx, ui, [
    { id: 'online', label: 'Play Online', kind: 'main' },
    { id: 'solo', label: 'Play Solo', kind: 'soft' },
    { id: 'party', label: `Party: 2–${MAX_PLAYERS} players`, kind: 'soft' },
  ], y, hot);
  y = buttons.at(-1).y + buttons.at(-1).h + u * 1.8;
  if (progress.played > 0) {
    text(ctx, `Best length ${progress.best}   ·   Played ${progress.played}   ·   Top ${TOP_WIN}: ${progress.top3}`, cx, y, u * 0.85, COL.panelText, 'center', 700);
    y += u * 1.6;
  }
  if (touchOn) {
    text(ctx, 'Drag anywhere to steer · hold BOOST to speed up', cx, y, u * 0.75, COL.hint, 'center', 600);
    return buttons;
  }
  text(ctx, 'Mouse steers · hold click or Space to boost · A D or ← → turn too', cx, y, u * 0.75, COL.hint, 'center', 600);
  text(ctx, 'O: online   ·   Enter: solo   ·   P: party   ·   M: sound on / off', cx, y + u * 1.3, u * 0.7, COL.hint, 'center', 500);
  return buttons;
}

// ---------- online ----------
/** The online start: a name and Play. Returns { buttons, nameRect } (the name box goes over nameRect). */
export function drawOnlineSetup(ctx, ui, hot) {
  dim(ctx, ui);
  const u = unit(ui);
  const cx = ui.w / 2;
  const w = Math.min(460, ui.w * 0.92);
  const nh = Math.round(Math.max(40, Math.min(52, u * 2.2)));
  const h = u * 7.8 + nh + columnHeight(ui, 2) + u * 1.4; // the rows below, then the buttons and a margin
  const top = Math.max(12, Math.min(ui.h * 0.12, (ui.h - h) / 2));
  panel(ctx, cx - w / 2, top, w, h);
  let y = top + u * 2.2;
  bigTitle(ctx, 'Play Online', cx, y, u * 2);
  y += u * 1.9;
  text(ctx, 'Real players from anywhere. Bots fill the room until they come.', cx, y, u * 0.7, COL.soft, 'center', 600);
  y += u * 1.6;
  text(ctx, 'Your name, as others see it', cx, y, u * 0.75, COL.panelText, 'center', 700);
  y += u * 0.9;
  const nameRect = { x: cx - Math.min(300, w * 0.8) / 2, y, w: Math.min(300, w * 0.8), h: nh };
  y += nh + u * 1.2;
  const buttons = buttonColumn(ctx, ui, [
    { id: 'join', label: 'Play', kind: 'main' },
    { id: 'back', label: 'Back', kind: 'soft' },
  ], y, hot);
  return { buttons, nameRect };
}

/** While the page gets into a room. */
export function drawConnecting(ctx, ui, hot) {
  dim(ctx, ui);
  const u = unit(ui);
  const dots = '.'.repeat(1 + (Math.floor(performance.now() / 400) % 3));
  bigTitle(ctx, `Finding a room${dots}`, ui.w / 2, ui.h * 0.38, u * 1.7);
  return buttonColumn(ctx, ui, [{ id: 'back', label: 'Back', kind: 'soft' }], ui.h * 0.38 + u * 2.4, hot);
}

/**
 * The online result. r = { isLinkLost, cause, killerName, length, kills, bestRank, of, time }:
 * either your snake died (play again in the same room), or the link to the server broke (reconnect, or play solo).
 */
export function drawOnlineResult(ctx, ui, r, hot) {
  dim(ctx, ui);
  const u = unit(ui);
  const cx = ui.w / 2;
  const w = Math.min(440, ui.w * 0.9);
  const isDeath = !r.isLinkLost;
  const isDripping = HORROR && isDeath;
  const choices = isDeath
    ? [{ id: 'again', label: 'Play again', kind: 'main' }]
    : [{ id: 'reconnect', label: 'Reconnect', kind: 'main' }, { id: 'solo', label: 'Play Solo', kind: 'soft' }];
  const titleGap = isDripping ? 3.4 : 2.1; // room under the title for the drips
  const h = u * (2.4 + titleGap + 1.9 + 4 * 1.5 + 0.6) + columnHeight(ui, choices.length + 1) + u * 1.4; // rows, buttons, margin
  const top = Math.max(12, (ui.h - h) / 2);
  panel(ctx, cx - w / 2, top, w, h);
  let y = top + u * 2.4;
  const title = isDeath ? TXT.lost : 'DISCONNECTED';
  bigTitle(ctx, title, cx, y, u * (isDeath ? 2.6 : 2), COL.bad);
  if (isDripping) Scare.drips(ctx, title, cx, y, u * 2.6);
  y += u * titleGap;
  const why = !isDeath ? 'The link to the server broke.' : r.killerName ? `${r.killerName} got you.` : TXT.deathWords[r.cause] ?? '';
  text(ctx, why, cx, y, u * 0.8, COL.panelText, 'center', 600);
  y += u * 1.9;
  const rows = [
    ['Length', `${r.length}`],
    ['Best rank', r.bestRank ? `${r.bestRank} of ${r.of}` : '–'],
    ['Kills', `${r.kills}`],
    ['Time', `${Math.floor(r.time / 60)}:${String(Math.floor(r.time % 60)).padStart(2, '0')}`],
  ];
  for (const [k, v] of rows) {
    text(ctx, k, cx - w * 0.32, y, u * 0.85, COL.soft, 'left', 600);
    text(ctx, v, cx + w * 0.32, y, u * 0.95, COL.panelText, 'right', 800);
    y += u * 1.5;
  }
  return buttonColumn(ctx, ui, [...choices, { id: 'menu', label: 'Menu', kind: 'soft' }], y + u * 0.6, hot);
}

/** A short message over the bottom of the screen (e.g. why the game went offline). */
export function drawNotice(ctx, ui, str) {
  const u = unit(ui);
  const y = ui.h - ui.safe.bottom - u * 5;
  ctx.font = `700 ${Math.round(u * 0.8)}px ${FONT}`;
  const w = Math.min(ui.w - 24, ctx.measureText(str).width + u * 2);
  ctx.fillStyle = COL.panel;
  ctx.beginPath();
  ctx.roundRect(ui.w / 2 - w / 2, y - u * 1.1, w, u * 2.2, 12);
  ctx.fill();
  text(ctx, str, ui.w / 2, y, u * 0.8, COL.panelText, 'center', 700);
}

// ---------- party setup ----------
/** count = players picked (2 to MAX_PLAYERS); colorOf(i) = player i's colour; touchOn = a touch screen. */
export function drawPartySetup(ctx, ui, count, colorOf, touchOn, hot) {
  dim(ctx, ui);
  const u = unit(ui);
  const cx = ui.w / 2;
  const w = Math.min(560, ui.w * 0.92);
  const top = Math.max(16, ui.h * 0.08);
  const h = Math.min(ui.h - top * 2, u * 25);
  panel(ctx, cx - w / 2, top, w, h);
  let y = top + u * 2;
  bigTitle(ctx, 'Party', cx, y, u * 2);
  y += u * 1.9;
  const device = touchOn ? 'phone' : 'keyboard';
  text(ctx, `2 to ${MAX_PLAYERS} players on one ${device}, plus 4 bots. First to win 2 rounds wins.`, cx, y, u * 0.72, COL.soft, 'center', 600);
  y += u * 1.7;
  // how many players: one button each
  const buttons = [];
  const bw = Math.min(110, (w - u * 4) / 3);
  const bh = Math.round(Math.max(40, Math.min(52, u * 2.2)));
  for (let n = 2; n <= MAX_PLAYERS; n++) {
    const b = { id: `n${n}`, x: cx + (n - 3) * (bw + u) - bw / 2, y, w: bw, h: bh };
    drawButton(ctx, b, `${n} players`, n === count ? 'main' : 'soft', hot === b.id);
    buttons.push(b);
  }
  y += bh + u * 1.6;
  // each player's keys, in their snake's colour
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colorOf(i);
    ctx.beginPath();
    ctx.arc(cx - w * 0.3, y, u * 0.5, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, `P${i + 1}`, cx - w * 0.22, y, u * 0.9, colorOf(i), 'left', 900);
    text(ctx, touchOn ? zoneWords(i, count) : keyWords(PARTY_KEYS[i]), cx - w * 0.1, y, u * 0.8, COL.panelText, 'left', 600);
    y += u * 1.6;
  }
  const how = touchOn ? 'Touch the left or right of your part to turn, both to boost.' : 'Gamepads work too: one per player, in order.';
  text(ctx, how, cx, y + u * 0.2, u * 0.7, COL.soft, 'center', 500);
  const col = buttonColumn(ctx, ui, [
    { id: 'start', label: 'Start', kind: 'main' },
    { id: 'back', label: 'Back', kind: 'soft' },
  ], top + h - u * 6.2, hot);
  return [...buttons, ...col];
}

// where each player's touch zone is (touch.js): halves for 2, corners for 3 and 4; P1 and P2 sit across
const ZONE_WORDS = [['bottom half', 'top half'], ['bottom-left corner', 'top-right corner', 'bottom-right corner', 'top-left corner']];
const zoneWords = (i, count) => ZONE_WORDS[count === 2 ? 0 : 1][i];

const keyWords = (k) => `${k.label.split(',')[0]} turn,${k.label.split(',')[1]} boost`;

// ---------- pause ----------
export function drawPause(ctx, ui, hot) {
  dim(ctx, ui);
  const u = unit(ui);
  bigTitle(ctx, 'Paused', ui.w / 2, ui.h * 0.3, u * 2.4);
  return buttonColumn(ctx, ui, [
    { id: 'resume', label: 'Resume', kind: 'main' },
    { id: 'restart', label: 'Restart', kind: 'soft' },
    { id: 'menu', label: 'Menu', kind: 'soft' },
  ], ui.h * 0.3 + u * 2.6, hot);
}

const CORNER = 36; // px of the round buttons at the top right

/** The small pause button at the top right of the HUD, left of the sound button. */
export function drawPauseButton(ctx, ui, hot) {
  const s = CORNER;
  const b = { id: 'pause', x: ui.w - ui.safe.right - s * 2 - 18, y: ui.safe.top + 8, w: s, h: s };
  ctx.fillStyle = COL.buttonSoft;
  ctx.globalAlpha = hot === 'pause' ? 1 : 0.8;
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, s, s, 10);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = COL.buttonSoftText;
  ctx.fillRect(b.x + s * 0.32, b.y + s * 0.27, s * 0.12, s * 0.46);
  ctx.fillRect(b.x + s * 0.56, b.y + s * 0.27, s * 0.12, s * 0.46);
  return [b];
}

/** The sound on / off button in the top right corner. */
export function drawSoundButton(ctx, ui, muted, hot) {
  const s = CORNER;
  const b = { id: 'sound', x: ui.w - ui.safe.right - s - 10, y: ui.safe.top + 8, w: s, h: s };
  ctx.fillStyle = COL.buttonSoft;
  ctx.globalAlpha = hot === 'sound' ? 1 : 0.8;
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, s, s, 10);
  ctx.fill();
  ctx.globalAlpha = 1;
  const x = b.x + s * 0.28;
  const y = b.y + s / 2;
  ctx.fillStyle = COL.buttonSoftText;
  ctx.beginPath(); // a speaker
  ctx.moveTo(x - s * 0.08, y - s * 0.09);
  ctx.lineTo(x + s * 0.06, y - s * 0.09);
  ctx.lineTo(x + s * 0.22, y - s * 0.24);
  ctx.lineTo(x + s * 0.22, y + s * 0.24);
  ctx.lineTo(x + s * 0.06, y + s * 0.09);
  ctx.lineTo(x - s * 0.08, y + s * 0.09);
  ctx.fill();
  ctx.strokeStyle = COL.buttonSoftText;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (muted) {
    ctx.moveTo(x + s * 0.34, y - s * 0.12);
    ctx.lineTo(x + s * 0.56, y + s * 0.12);
    ctx.moveTo(x + s * 0.56, y - s * 0.12);
    ctx.lineTo(x + s * 0.34, y + s * 0.12);
  } else {
    ctx.arc(x + s * 0.24, y, s * 0.16, -0.8, 0.8);
    ctx.moveTo(x + s * 0.24 + s * 0.28 * Math.cos(-0.8), y + s * 0.28 * Math.sin(-0.8));
    ctx.arc(x + s * 0.24, y, s * 0.28, -0.8, 0.8);
  }
  ctx.stroke();
  return [b];
}

// ---------- results ----------
/** r = { outcome, rank, of, length, kills, time, isNewBest, cause } (cause = how the snake died, if it did). */
export function drawSoloResult(ctx, ui, r, hot) {
  dim(ctx, ui);
  const u = unit(ui);
  const cx = ui.w / 2;
  const w = Math.min(440, ui.w * 0.9);
  const h = u * (HORROR && r.outcome === 'lost' ? 21.8 : 21);
  const top = Math.max(12, (ui.h - h) / 2);
  panel(ctx, cx - w / 2, top, w, h);
  let y = top + u * 2.4;
  const title = r.outcome === 'lost' ? TXT.lost : r.outcome === 'won' ? `TOP ${TOP_WIN}!` : 'SURVIVED';
  bigTitle(ctx, title, cx, y, u * 2.6, r.outcome === 'lost' ? COL.bad : r.outcome === 'won' ? COL.good : COL.title);
  if (HORROR && r.outcome === 'lost') Scare.drips(ctx, title, cx, y, u * 2.6);
  y += u * (HORROR && r.outcome === 'lost' ? 2.9 : 2.1); // room for the drips
  const why = r.outcome === 'lost' ? TXT.deathWords[r.cause] : r.outcome === 'won' ? 'You finished in the top 3. You win!' : `Alive at the end, but not in the top ${TOP_WIN}.`;
  text(ctx, why, cx, y, u * 0.8, COL.panelText, 'center', 600);
  y += u * 1.9;
  const rows = [
    ['Length', `${r.length}${r.isNewBest ? '   NEW BEST!' : ''}`],
    ['Rank', r.rank ? `${r.rank} of ${r.of}` : '–'],
    ['Kills', `${r.kills}`],
    ['Time', `${Math.floor(r.time / 60)}:${String(Math.floor(r.time % 60)).padStart(2, '0')}`],
  ];
  for (const [k, v] of rows) {
    text(ctx, k, cx - w * 0.32, y, u * 0.85, COL.soft, 'left', 600);
    text(ctx, v, cx + w * 0.32, y, u * 0.95, k === 'Length' && r.isNewBest ? COL.good : COL.panelText, 'right', 800);
    y += u * 1.5;
  }
  return buttonColumn(ctx, ui, [
    { id: 'again', label: 'Play again', kind: 'main' },
    { id: 'menu', label: 'Menu', kind: 'soft' },
  ], y + u * 0.6, hot);
}

/** match = the finished party match; colorOf(i) = player i's colour. */
export function drawPartyResult(ctx, ui, match, colorOf, hot) {
  dim(ctx, ui);
  const u = unit(ui);
  const cx = ui.w / 2;
  const w = Math.min(440, ui.w * 0.9);
  const h = u * (12 + match.wins.length * 1.5);
  const top = Math.max(12, (ui.h - h) / 2);
  panel(ctx, cx - w / 2, top, w, h);
  let y = top + u * 2.4;
  bigTitle(ctx, `PLAYER ${match.winner + 1} WINS!`, cx, y, u * 2.2, colorOf(match.winner));
  y += u * 2.4;
  match.wins.forEach((wins, i) => {
    text(ctx, `P${i + 1}`, cx - w * 0.3, y, u * 0.95, colorOf(i), 'left', 900);
    text(ctx, `${wins} ${wins === 1 ? 'round' : 'rounds'}`, cx + w * 0.3, y, u * 0.9, COL.panelText, 'right', 700);
    y += u * 1.5;
  });
  return buttonColumn(ctx, ui, [
    { id: 'again', label: 'Play again', kind: 'main' },
    { id: 'menu', label: 'Menu', kind: 'soft' },
  ], y + u * 0.6, hot);
}
