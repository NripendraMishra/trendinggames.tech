// The whole fight, without a screen: players who run, shoot and paint each other. It only needs everybody's controls.
import { createBodyPaint, paintBody } from './body-paint.js';
import { createMedicines, stepMedicines } from './medicine.js';
import { GUN, flyBall, shootBall } from './paint-gun.js';
import { PLAYER, createPlayer, leaveWalls, stepPlayer } from './player.js';

export const SAFE_TIME = 2; // seconds after joining a new team in which no paint sticks

/** So many start spots, spread all round the yard. */
export const pickStarts = ({ starts }, count) => Array.from({ length: count }, (_, i) => starts[Math.floor((i * starts.length) / count)]);

/** starts: one { x, z, yaw } per player; each gets the colour of its place in the list. */
export function createMatch(arena, starts) {
  return {
    arena,
    players: starts.map((start, id) => ({
      ...createPlayer(start), id,
      paint: createBodyPaint(id, starts.length),
      reload: 0, // seconds until the gun can fire again
      safe: 0, // seconds in which no paint sticks
      hurtBy: null, // who painted this player last,
      hurtAgo: Infinity, // and how many seconds ago
    })),
    balls: [],
    medicines: createMedicines(arena.medicines),
  };
}

/** Nobody stands inside somebody else: both give way. */
function partPlayers({ arena, players }) {
  players.forEach((a, i) => {
    for (const b of players.slice(i + 1)) {
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const distance = Math.hypot(dx, dz);
      const overlap = PLAYER.radius * 2 - distance;
      if (overlap <= 0 || Math.abs(a.y - b.y) >= PLAYER.height) continue;
      const way = distance > 0 ? { x: dx / distance, z: dz / distance } : { x: 1, z: 0 };
      a.x -= (way.x * overlap) / 2;
      a.z -= (way.z * overlap) / 2;
      b.x += (way.x * overlap) / 2;
      b.z += (way.z * overlap) / 2;
      leaveWalls(a, arena);
      leaveWalls(b, arena);
    }
  });
}

// The parts of a step that a page online also does by itself, ahead of the server's word: see predict.js.

export function movePlayers(match, controls, dt) {
  for (const player of match.players) {
    stepPlayer(player, controls[player.id], match.arena, dt);
    player.safe = Math.max(0, player.safe - dt);
    player.hurtAgo += dt;
  }
  partPlayers(match);
}

/** Returns the shot events. */
export function fireGuns(match, controls, dt) {
  return match.players.flatMap((player) => {
    const { isFiring, aim } = controls[player.id];
    player.reload = Math.max(0, player.reload - dt);
    if (!isFiring || player.reload > 1e-9) return []; // not 0: the steps do not add up exactly
    player.reload = GUN.interval;
    match.balls.push({ ...shootBall(player, aim), shooter: player.id });
    return [{ kind: 'shot', player: player.id }];
  });
}

/** Returns the balls that have burst, as { ball, end }; end: see flyBall. */
export function flyBalls(match, dt) {
  const burst = [];
  match.balls = match.balls.filter((ball) => {
    const end = flyBall(ball, match.arena, match.players, dt);
    if (end) burst.push({ ball, end });
    return !end;
  });
  return burst;
}

export const createSplash = ({ ball, end: { body, ...point } }) => ({
  kind: 'splash', colour: ball.colour, shooter: ball.shooter, target: body ? body.id : null, isStuck: Boolean(body) && body.safe === 0, ...point,
});

/** A ball bursts, and paints whoever it has hit. Two balls may hit the same player in one step. */
function land(burst) {
  const { ball, end: { body } } = burst;
  const splash = createSplash(burst);
  if (!splash.isStuck || ball.colour === body.paint.team) return [{ ...splash, isStuck: false }];
  body.hurtBy = ball.shooter;
  body.hurtAgo = 0;
  const before = body.paint.team;
  if (!paintBody(body.paint, ball.colour, GUN.damage)) return [splash];
  body.safe = SAFE_TIME;
  return [splash, { kind: 'joined', player: body.id, from: before, to: ball.colour, shooter: ball.shooter }];
}

/**
 * One step on. controls[id]: those of stepPlayer, with isFiring and aim: the point to shoot at.
 * Returns what happened, for the screen and the ears: shot, splash (isStuck: it painted somebody), joined, healed.
 */
export function stepMatch(match, controls, dt) {
  movePlayers(match, controls, dt);
  return [
    ...stepMedicines(match.medicines, match.players, dt),
    ...fireGuns(match, controls, dt),
    ...flyBalls(match, dt).flatMap(land),
  ];
}
