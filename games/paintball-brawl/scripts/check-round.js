// npm run check-round: proves how a round ends, how points are counted and what medicine does, without a browser.
import { createArena } from '../src/arena.js';
import { FULL, createBodyPaint, paintBody } from '../src/body-paint.js';
import { findBlockers, groundHeightAt } from '../src/collisions.js';
import { createMatch, pickStarts, stepMatch } from '../src/match.js';
import { MEDICINE } from '../src/medicine.js';
import { PLAYER } from '../src/player.js';
import { POINTS, ROUND_TIME, createRound, findResult, judge, stepRound } from '../src/round.js';
import { finish, report } from './report.js';

const DT = 1 / 60;
const RED = 0;
const GREEN = 2;
const BLUE = 3;
const arena = createArena();
const still = ({ yaw, pitch }) => ({ ahead: 0, aside: 0, isJumping: false, yaw, pitch, isFiring: false, aim: null });

/** Players of these teams; a player's number is the colour it began with. */
const playersOf = (teams) => teams.map((team, id) => ({ id, paint: createBodyPaint(team, 10) }));

function playOut(players) {
  const round = createRound(players.length);
  let steps = 0;
  for (; !round.result && steps < (ROUND_TIME + 5) / DT; steps++) stepRound(round, players, [], DT);
  return { result: round.result, steps };
}

function checkEnd() {
  const alone = playOut(playersOf(Array(10).fill(RED)));
  report('one colour ends it at once', alone.steps === 1 && alone.result.team === RED && alone.result.size === 10, `after ${alone.steps} step`);

  const mixed = playOut(playersOf([0, 0, 0, 0, 3, 3, 3, 2, 2, 9]));
  report('else the clock does, and most players win', mixed.steps === ROUND_TIME / DT && mixed.result.team === RED && !mixed.result.isTie, `after ${(mixed.steps * DT).toFixed(1)} s, red with ${mixed.result.size}`);

  const tied = playersOf([0, 0, 0, 0, 3, 3, 3, 3, 2, 2]);
  const equal = findResult(tied);
  paintBody(tied[8].paint, BLUE, 30);
  const byPaint = findResult(tied);
  report('equal teams: more paint wins', equal.team === null && byPaint.team === BLUE && byPaint.isTie, 'a draw only if the paint is equal too');

  const players = playersOf([0, 0, 2, 3]);
  report('what it means for a player', ['won', 'joined', 'lost', 'lost'].every((outcome, i) => judge({ team: RED }, players[i]) === outcome), 'won with the first colour, joined the winners, or lost');
}

function checkPoints() {
  const round = createRound(4);
  const hit = { kind: 'splash', shooter: 0, isStuck: true };
  stepRound(round, playersOf([0, 0, 2, 3]), [...Array(10).fill(hit), { ...hit, isStuck: false }, { kind: 'joined', shooter: 0 }, { kind: 'shot', player: 1 }], DT);
  const { points, taken } = round.scores[0];
  report('points', points === 10 * POINTS.hit + POINTS.taken && taken === 1 && round.scores[1].points === 0, `${points} for ten hits and the take-over; a ball that does not stick gives none`);
}

function checkMedicine() {
  const bad = arena.medicines.filter((pack) => findBlockers(arena, { ...PLAYER, ...pack }).length > 0 || groundHeightAt(arena, pack.x, pack.z, 0, pack.y + 0.1) !== pack.y);
  report('packs lie on a floor with room around', bad.length === 0, `${arena.medicines.length - bad.length} of ${arena.medicines.length}`);

  const match = createMatch(arena, pickStarts(arena, 10));
  const [player] = match.players;
  const [pack] = match.medicines;
  Object.assign(player, { x: pack.x, y: pack.y, z: pack.z });
  const countHealed = (seconds) => Array.from({ length: Math.round(seconds / DT) }, () => stepMatch(match, match.players.map(still), DT)).flat().filter(({ kind }) => kind === 'healed').length;
  report('a clean player leaves it', countHealed(1) === 0 && pack.wait === 0, 'it still lies there');

  paintBody(player.paint, GREEN, 60);
  paintBody(player.paint, BLUE, 40);
  const { shares } = player.paint;
  const before = shares[RED];
  const healed = countHealed(1);
  const total = shares.reduce((a, b) => a + b);
  report('it gives half a body back', healed === 1 && shares[RED] === before + MEDICINE.heal && Math.abs(total - FULL) < 1e-6, `own colour ${before} → ${shares[RED]}, green ${shares[GREEN]}, blue ${shares[BLUE]}`);
  report('the next pack takes its time', countHealed(MEDICINE.wait - 1.5) === 0 && countHealed(1) === 1, `${MEDICINE.wait} s`);

  for (let i = 0; i < 10; i++) paintBody(player.paint, GREEN, 10);
  countHealed(MEDICINE.wait + 1);
  report('too late once taken', player.paint.team === GREEN && player.paint.shares[GREEN] === FULL, 'it does not bring the old colour back');
}

checkEnd();
checkPoints();
checkMedicine();
finish();
