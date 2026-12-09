// What shows over the arena while a match runs: length, kills, the clock and the live rank (solo); each player's
// length and rounds in their own colour, a label over each player's snake, and the round result card (party).
import { COL, TXT } from './theme.js';
import { radiusOf } from './sim.js';
import { rankOf } from './match.js';
import { PARTY_KEYS } from './input.js';
import { zoneOf, faceZone, zoneLabelY } from './touch.js';
import { text } from './ui.js';

export const HUD_TOP = 60; // screen px the party HUD lines take at the top
const PAUSE_ROOM = 100; // screen px at the top right kept for the pause and sound buttons

const clock = (t) => `${Math.floor(Math.ceil(t) / 60)}:${String(Math.ceil(t) % 60).padStart(2, '0')}`;

/** A player's own colour (its snake's head colour), so the HUD and the label match the snake. */
export const colorOf = (look) => COL.snakes[look % COL.snakes.length][2];

/** toScreen(x, y) = a world point on screen; zoom = screen px per world px; touchOn = touch controls show. */
export function drawHud(ctx, ui, game, toScreen, zoom, touchOn) {
  if (game.mode === 'solo') drawSoloHud(ctx, ui, game);
  else drawPartyHud(ctx, ui, game, toScreen, zoom, touchOn);
}

function drawSoloHud(ctx, ui, { match, players, world }) {
  const p = players[0];
  const { top, left } = ui.safe;
  // two short lines, so they stay clear of the clock on a narrow phone
  text(ctx, `${TXT.length}: ${Math.round(p.mass)}`, left + 14, top + 22, 17, COL.hud, 'left', 700);
  const rank = p.alive ? `   Rank ${rankOf(world, p)} / ${world.snakes.length}` : '';
  text(ctx, `Kills: ${p.kills}${rank}`, left + 14, top + 46, 15, COL.hud, 'left', 600);
  text(ctx, clock(match.timeLeft), ui.w / 2, top + 24, 24, COL.hud, 'center', 800);
}

/**
 * Online: your length, kills and rank on the left, the room's top players under the corner buttons on the right,
 * and every other snake's name over its head (bots have names too, so a room never looks empty).
 * board = [{ name, mass, isYou }] longest first.
 */
export function drawOnlineHud(ctx, ui, world, you, board, nameOf, toScreen, zoom) {
  const { top, left, right } = ui.safe;
  text(ctx, `${TXT.length}: ${Math.round(you.mass)}`, left + 14, top + 22, 17, COL.hud, 'left', 700);
  const rank = you.alive ? `   Rank ${rankOf(world, you)} / ${world.snakes.length}` : '';
  text(ctx, `Kills: ${you.kills}${rank}`, left + 14, top + 46, 15, COL.hud, 'left', 600);
  const rows = ui.h < 520 ? 5 : 10;
  const x = ui.w - right - 14;
  let y = top + PAUSE_ROOM * 0.6;
  text(ctx, 'Top', x, y, 14, COL.hud, 'right', 800);
  board.slice(0, rows).forEach((e, i) => {
    y += 19;
    text(ctx, `${i + 1}. ${e.name}  ${e.mass}`, x, y, 13, e.isYou ? colorOf(0) : COL.hud, 'right', e.isYou ? 900 : 600);
  });
  ctx.globalAlpha = 0.8;
  for (const s of world.snakes) {
    if (s === you || !s.alive) continue;
    const at = toScreen(s.x, s.y);
    if (at.x < -60 || at.x > ui.w + 60 || at.y < -40 || at.y > ui.h + 40) continue;
    text(ctx, nameOf(s.id), at.x, at.y - radiusOf(s.mass) * zoom - 12, 12, COL.hud, 'center', 700);
  }
  ctx.globalAlpha = 1;
}

/** On a phone each player's numbers sit in their own touch zone, facing them (a shared top row would not fit). */
function drawZoneScore(ctx, zone, str, color) {
  ctx.save();
  faceZone(ctx, zone);
  text(ctx, str, 0, zoneLabelY(zone) - 30, 15, color, 'center', 800);
  ctx.restore();
}

function drawPartyHud(ctx, ui, { match, players }, toScreen, zoom, touchOn) {
  const n = players.length;
  const { top, left, right } = ui.safe;
  const width = ui.w - PAUSE_ROOM - left - right;
  // on a phone the top of the screen belongs to the far players' zones: the clock sits on the line between zones
  text(ctx, `Round ${match.round}   ${clock(match.timeLeft)}`, ui.w / 2, touchOn ? ui.h / 2 : top + 18, 20, COL.hud, 'center', 800);
  players.forEach((p, i) => {
    const color = colorOf(p.look);
    const length = p.alive ? Math.round(p.mass) : 'out';
    if (touchOn) drawZoneScore(ctx, zoneOf(i, n, ui), `${length}   ·   wins ${match.wins[i]}`, color);
    else text(ctx, `P${p.player} (${PARTY_KEYS[i].label})  ${length}   wins ${match.wins[i]}`, left + (width * (i + 0.5)) / n, top + 44, 15, color, 'center', 700);
    if (!p.alive) return;
    const s = toScreen(p.x, p.y);
    text(ctx, `P${p.player}`, s.x, s.y - radiusOf(p.mass) * zoom - 16, 15, color, 'center', 900);
  });
  const r = match.roundResult;
  if (!r || match.over) return;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, ui.h / 2 - 56, ui.w, 112);
  const who = r.winner === null ? 'Draw: nobody scores' : `Player ${r.winner + 1} takes round ${match.round}`;
  text(ctx, who, ui.w / 2, ui.h / 2 - 14, 34, r.winner === null ? '#fff' : colorOf(players[r.winner].look), 'center', 900);
  if (r.why === 'time') text(ctx, 'Time up: the longest snake wins', ui.w / 2, ui.h / 2 + 26, 17, '#fff', 'center', 600);
}
